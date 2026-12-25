import type { Request, Response, NextFunction } from 'express';
import { verifySupabaseAccessToken } from '../authVerification';
import {
  getAdminAllowlistEmails,
  getConfiguredAdminKey,
} from '../config/envConfig';
import { authLockoutTracker, safeCompare } from '../security';
import {
  appendAdminAuditLog,
  getAdminStore,
  getProvisionedAdminByEmail,
  persistAdminStore,
} from './adminStore';
import {
  ROLE_PERMISSIONS_MATRIX,
  type AdminPermission,
  type AdminRole,
} from './adminTypes';

export interface AuthenticatedAdminContext {
  adminId: string;
  email: string;
  displayName: string;
  role: AdminRole;
  permissions: AdminPermission[];
  authSource: 'api_key' | 'supabase_allowlist' | 'supabase_provisioned';
  sessionIssuedAt?: number;
  sessionExpiresAt?: number;
}

declare global {
  namespace Express {
    interface Request {
      adminContext?: AuthenticatedAdminContext;
    }
  }
}

export function extractAdminTokenFromRequest(req: Request): {
  token: string;
  source: 'bearer' | 'x-admin-key' | 'none';
} {
  const xAdminKey = req.headers['x-admin-key'];
  if (typeof xAdminKey === 'string' && xAdminKey.trim()) {
    return { token: xAdminKey.trim(), source: 'x-admin-key' };
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, source: 'bearer' };
  }
  return { token: '', source: 'none' };
}

export function getAdminDisplayNameFromEmail(email: string): string {
  const lower = email.toLowerCase();
  if (lower.startsWith('aditya') || lower.includes('vizra')) return 'Aditya';
  const local = email.split('@')[0] || 'Administrator';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
    .slice(0, 60);
}

/**
 * Resolves and verifies an administrator session strictly on the server.
 * Never trusts frontend roles, localStorage flags, or unverified JWT claims.
 * Regular VIZRA users do NOT automatically receive administrative access.
 */
export async function resolveAdminContext(req: Request): Promise<{
  ok: true;
  context: AuthenticatedAdminContext;
} | {
  ok: false;
  status: 401 | 403 | 429;
  code: string;
  message: string;
  retryAfterSeconds?: number;
}> {
  const lockKey = `admin_cc:${authLockoutTracker.resolveIp(req)}`;
  const lockStatus = await authLockoutTracker.checkLockedAsync(lockKey);
  if (lockStatus.locked) {
    return {
      ok: false,
      status: 429,
      code: 'AUTH_LOCKED_OUT',
      message: `Too many failed administrator authentication attempts. Try again in ${lockStatus.retryAfterSeconds} seconds.`,
      retryAfterSeconds: lockStatus.retryAfterSeconds,
    };
  }

  const { token, source } = extractAdminTokenFromRequest(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED_ADMIN',
      message: 'Administrator authentication is required.',
    };
  }

  const { key: configuredAdminKey } = getConfiguredAdminKey();
  const settings = getAdminStore().platformSettings;
  const sessionTtlSec = Math.max(15, Math.min(480, settings.sessionTimeoutMinutes || 60)) * 60;
  const nowSec = Math.floor(Date.now() / 1000);

  // 1. Server-configured ADMIN_API_KEY (constant-time check)
  if (configuredAdminKey && safeCompare(token, configuredAdminKey)) {
    await authLockoutTracker.recordSuccessAsync(lockKey);
    const allowlist = getAdminAllowlistEmails();
    const displayEmail = allowlist[0] || 'admin@vizra.ai';
    return {
      ok: true,
      context: {
        adminId: 'admin_api_key',
        email: displayEmail,
        displayName: 'Aditya',
        role: 'super_admin',
        permissions: ROLE_PERMISSIONS_MATRIX.super_admin,
        authSource: 'api_key',
        sessionIssuedAt: nowSec,
        sessionExpiresAt: nowSec + sessionTtlSec,
      },
    };
  }

  // Reject invalid X-Admin-Key immediately
  if (source === 'x-admin-key') {
    await authLockoutTracker.recordFailureAsync(lockKey);
    appendAdminAuditLog({
      adminId: 'unknown',
      adminEmail: 'unknown',
      role: 'analyst',
      action: 'admin_login_failed',
      resourceType: 'auth',
      resourceId: 'x-admin-key',
      result: 'failed',
      reason: 'Invalid administrator passkey supplied.',
      metadata: { ip: authLockoutTracker.resolveIp(req) },
    });
    return {
      ok: false,
      status: 401,
      code: 'INVALID_ADMIN_KEY',
      message: 'Invalid administrator passkey.',
    };
  }

  // 2. Cryptographically verify Supabase JWT
  const verified = await verifySupabaseAccessToken(token);
  if (!verified.valid || !verified.uid || !verified.email) {
    await authLockoutTracker.recordFailureAsync(lockKey);
    return {
      ok: false,
      status: 401,
      code: 'INVALID_SESSION_TOKEN',
      message: 'Invalid or expired authentication token.',
    };
  }

  if (verified.emailVerified !== true) {
    await authLockoutTracker.recordFailureAsync(lockKey);
    appendAdminAuditLog({
      adminId: verified.uid,
      adminEmail: verified.email,
      role: 'analyst',
      action: 'admin_access_denied',
      resourceType: 'auth',
      resourceId: verified.uid,
      result: 'denied',
      reason: 'Administrator access requires a verified email address.',
    });
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'A verified email address is required for administrator access.',
    };
  }

  const emailLower = verified.email.trim().toLowerCase();
  const allowedEmails = getAdminAllowlistEmails();
  const provisioned = getProvisionedAdminByEmail(emailLower);

  let role: AdminRole | null = null;
  let authSource: AuthenticatedAdminContext['authSource'] = 'supabase_provisioned';
  let displayName = verified.displayName || getAdminDisplayNameFromEmail(emailLower);

  if (allowedEmails.includes(emailLower)) {
    role = provisioned?.role || 'super_admin';
    authSource = 'supabase_allowlist';
    if (provisioned?.displayName) displayName = provisioned.displayName;
  } else if (provisioned && provisioned.status === 'active') {
    role = provisioned.role;
    authSource = 'supabase_provisioned';
    displayName = provisioned.displayName || displayName;
  }

  if (!role || !settings.allowedAdminRoles.includes(role)) {
    await authLockoutTracker.recordFailureAsync(lockKey);
    appendAdminAuditLog({
      adminId: verified.uid,
      adminEmail: emailLower,
      role: 'analyst',
      action: 'admin_access_denied',
      resourceType: 'auth',
      resourceId: verified.uid,
      result: 'denied',
      reason: 'Account is not explicitly provisioned as a VIZRA administrator.',
    });
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ADMIN',
      message: 'Your account does not have VIZRA administrator privileges.',
    };
  }

  await authLockoutTracker.recordSuccessAsync(lockKey);

  // Update lastActiveAt lazily for provisioned records
  if (provisioned) {
    const prev = provisioned.lastActiveAt ? Date.parse(provisioned.lastActiveAt) : 0;
    if (Date.now() - prev > 5 * 60 * 1000) {
      provisioned.lastActiveAt = new Date().toISOString();
      persistAdminStore();
    }
  }

  return {
    ok: true,
    context: {
      adminId: verified.uid,
      email: emailLower,
      displayName,
      role,
      permissions: ROLE_PERMISSIONS_MATRIX[role],
      authSource,
      sessionIssuedAt: verified.tokenIssuedAt || nowSec,
      sessionExpiresAt: verified.tokenExpiresAt || nowSec + sessionTtlSec,
    },
  };
}

export async function requireAdminSession(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const result = await resolveAdminContext(req);
  if (!result.ok) {
    if (result.retryAfterSeconds) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
    }
    res.status(result.status).json({
      error: {
        code: result.code,
        message: result.message,
        ...(result.retryAfterSeconds ? { retryAfterSeconds: result.retryAfterSeconds } : {}),
      },
    });
    return;
  }
  req.adminContext = result.context;
  (req as any).adminActor = result.context.email;
  next();
}

export function requirePermission(permission: AdminPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ctx = req.adminContext;
    if (!ctx) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED_ADMIN',
          message: 'Administrator session required.',
        },
      });
      return;
    }
    if (!ctx.permissions.includes(permission)) {
      appendAdminAuditLog({
        adminId: ctx.adminId,
        adminEmail: ctx.email,
        role: ctx.role,
        action: `permission_denied:${permission}`,
        resourceType: 'route',
        resourceId: `${req.method} ${req.path}`,
        result: 'denied',
        reason: `Role ${ctx.role} lacks required permission ${permission}.`,
      });
      res.status(403).json({
        error: {
          code: 'INSUFFICIENT_PERMISSION',
          message: `Your role (${ctx.role}) does not have permission for this action (${permission}).`,
        },
      });
      return;
    }
    next();
  };
}
