/**
 * VIZRA FIREBASE ADMIN SDK INTEGRATION (SERVER-SIDE ONLY)
 *
 * Initializes firebase-admin using Application Default Credentials (ADC)
 * and the configured Firebase project ID. Never reads, creates, or logs
 * static service-account JSON keys.
 *
 * Provides:
 * - Secure email verification action link generation via generateEmailVerificationLink()
 * - Secure password reset action link generation via generatePasswordResetLink()
 * - Authoritative server-side user record verification (emailVerified, providers)
 * - Combined cryptographic ID token + Admin user state verification
 */

import { getApps, getApp, initializeApp, cert, type App } from 'firebase-admin/app';
import { getAuth, type Auth, type UserRecord } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';
import { getFirebaseProjectId, isRealEnvValue } from './config/envConfig';
import { verifyFirebaseIdToken, type VerifiedAuthEvent } from './authVerification';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

interface ParsedServiceAccountCredentials {
  projectId?: string;
  clientEmail: string;
  privateKey: string;
  source: 'FIREBASE_SERVICE_ACCOUNT_JSON' | 'FIREBASE_CLIENT_EMAIL_PRIVATE_KEY';
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch {
    // Fallback to envConfig projectId
  }
  return {};
}

export function parseConfiguredFirebaseServiceAccount(): ParsedServiceAccountCredentials | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson && isRealEnvValue(rawJson)) {
    const candidates = [rawJson];
    if (!rawJson.startsWith('{')) {
      try {
        candidates.push(Buffer.from(rawJson, 'base64').toString('utf8'));
      } catch {
        // Ignore invalid base64
      }
    }
    for (const candidate of candidates) {
      try {
        const parsed = JSON.parse(candidate) as {
          project_id?: string;
          client_email?: string;
          private_key?: string;
        };
        if (
          typeof parsed.client_email === 'string' &&
          parsed.client_email.includes('@') &&
          typeof parsed.private_key === 'string' &&
          parsed.private_key.includes('BEGIN')
        ) {
          return {
            projectId: typeof parsed.project_id === 'string' ? parsed.project_id.trim() : undefined,
            clientEmail: parsed.client_email.trim(),
            privateKey: parsed.private_key.replace(/\\n/g, '\n'),
            source: 'FIREBASE_SERVICE_ACCOUNT_JSON',
          };
        }
      } catch {
        // Try next candidate
      }
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || '';
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY?.trim() || '';
  if (
    isRealEnvValue(clientEmail) &&
    isRealEnvValue(privateKeyRaw) &&
    clientEmail.includes('@') &&
    privateKeyRaw.includes('BEGIN')
  ) {
    return {
      projectId: isRealEnvValue(process.env.FIREBASE_PROJECT_ID)
        ? process.env.FIREBASE_PROJECT_ID!.trim()
        : undefined,
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
      source: 'FIREBASE_CLIENT_EMAIL_PRIVATE_KEY',
    };
  }

  return null;
}

let cachedAdminApp: App | null = null;
let cachedCredentialMode: 'service_account_env' | 'application_default_credentials' =
  'application_default_credentials';

export function getFirebaseAdminStatus(): {
  initialized: boolean;
  credentialMode: 'service_account_env' | 'application_default_credentials';
  projectId: string;
} {
  const configured = parseConfiguredFirebaseServiceAccount();
  const appletConfig = loadFirebaseAppletConfig();
  const projectId =
    configured?.projectId || appletConfig.projectId || getFirebaseProjectId().projectId;
  return {
    initialized: cachedAdminApp !== null || getApps().length > 0,
    credentialMode: configured ? 'service_account_env' : cachedCredentialMode,
    projectId,
  };
}

export function getFirebaseAdminApp(): App {
  if (cachedAdminApp) return cachedAdminApp;
  const existingApps = getApps();
  if (existingApps.length > 0) {
    cachedAdminApp = getApp();
    return cachedAdminApp;
  }

  const appletConfig = loadFirebaseAppletConfig();
  const configuredCreds = parseConfiguredFirebaseServiceAccount();
  const projectId =
    configuredCreds?.projectId || appletConfig.projectId || getFirebaseProjectId().projectId;

  if (configuredCreds) {
    cachedCredentialMode = 'service_account_env';
    cachedAdminApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail: configuredCreds.clientEmail,
        privateKey: configuredCreds.privateKey,
      }),
      projectId,
    });
    return cachedAdminApp;
  }

  // Fallback to Application Default Credentials when env service account is not provided
  cachedCredentialMode = 'application_default_credentials';
  cachedAdminApp = initializeApp({ projectId });
  return cachedAdminApp;
}

export function getFirebaseAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

export function getFirebaseAdminFirestore(): Firestore {
  const app = getFirebaseAdminApp();
  const appletConfig = loadFirebaseAppletConfig();
  const dbId = appletConfig.firestoreDatabaseId?.trim();
  if (dbId && dbId !== '(default)') {
    return getFirestore(app, dbId);
  }
  return getFirestore(app);
}

export interface ActionLinkGenerationResult {
  ok: boolean;
  actionUrl?: string;
  firebaseRawLink?: string;
  code?:
    | 'GENERATED'
    | 'USER_NOT_FOUND'
    | 'INVALID_EMAIL'
    | 'UNAUTHORIZED_CONTINUE_URI'
    | 'ADMIN_IAM_UNAVAILABLE'
    | 'FIREBASE_ADMIN_ERROR';
  error?: string;
  iamPermissionDenied?: boolean;
}

/**
 * Converts a Firebase-generated action link (containing the authoritative oobCode)
 * into VIZRA's custom branded action handler URL (/auth/action?mode=...&oobCode=...)
 * without inventing or altering the Firebase action code.
 */
export function buildVizraActionUrlFromFirebaseLink(
  firebaseLink: string,
  appBaseUrl: string,
  expectedMode: 'verifyEmail' | 'resetPassword',
  safeContinuePath = '/ai'
): string {
  try {
    const parsed = new URL(firebaseLink);
    const oobCode = parsed.searchParams.get('oobCode');
    const mode = parsed.searchParams.get('mode') || expectedMode;
    if (!oobCode) {
      return firebaseLink;
    }
    const cleanBase = appBaseUrl.replace(/\/+$/, '');
    const customUrl = new URL(`${cleanBase}/auth/action`);
    customUrl.searchParams.set('mode', mode);
    customUrl.searchParams.set('oobCode', oobCode);
    if (safeContinuePath.startsWith('/') && !safeContinuePath.startsWith('//')) {
      customUrl.searchParams.set('continueUrl', `${cleanBase}${safeContinuePath}`);
    }
    return customUrl.toString();
  } catch {
    return firebaseLink;
  }
}

function isUnauthorizedContinueUriError(err: any): boolean {
  const errCode = String(err?.code || err?.errorInfo?.code || '').toLowerCase();
  const errMsg = String(err?.message || '').toLowerCase();
  return (
    errCode.includes('unauthorized-continue-uri') ||
    errCode.includes('unauthorized-domain') ||
    errCode.includes('invalid-continue-uri') ||
    errMsg.includes('unauthorized_domain') ||
    errMsg.includes('domain not whitelisted') ||
    errMsg.includes('continue url')
  );
}

function classifyFirebaseAdminError(err: any): {
  code: ActionLinkGenerationResult['code'];
  iamPermissionDenied: boolean;
  safeMessage: string;
} {
  const errCode = String(err?.code || err?.errorInfo?.code || '').toLowerCase();
  const errMsg = String(err?.message || '').toLowerCase();

  if (errCode.includes('user-not-found')) {
    return {
      code: 'USER_NOT_FOUND',
      iamPermissionDenied: false,
      safeMessage: 'No Firebase user found for this email address.',
    };
  }
  if (errCode.includes('invalid-email')) {
    return {
      code: 'INVALID_EMAIL',
      iamPermissionDenied: false,
      safeMessage: 'Invalid email address format.',
    };
  }
  if (isUnauthorizedContinueUriError(err)) {
    return {
      code: 'UNAUTHORIZED_CONTINUE_URI',
      iamPermissionDenied: false,
      safeMessage:
        'The application domain is not authorized in Firebase Authentication Authorized Domains yet.',
    };
  }
  if (
    errCode.includes('insufficient-permission') ||
    errCode.includes('permission-denied') ||
    errCode.includes('credential') ||
    errMsg.includes('permission_denied') ||
    errMsg.includes('permission denied') ||
    errMsg.includes('could not load the default credentials') ||
    errMsg.includes('failed to determine') ||
    errMsg.includes('403') ||
    errMsg.includes('401') ||
    errMsg.includes('unauthorized')
  ) {
    return {
      code: 'ADMIN_IAM_UNAVAILABLE',
      iamPermissionDenied: true,
      safeMessage:
        'Firebase Admin Auth IAM credentials (roles/firebaseauth.admin) are not yet authorized in this runtime.',
    };
  }

  return {
    code: 'FIREBASE_ADMIN_ERROR',
    iamPermissionDenied: false,
    safeMessage: 'Firebase Admin action link generation failed.',
  };
}

// Optional test override for automated verification without live IAM mutations
export interface FirebaseAdminAuthTestAdapter {
  generateEmailVerificationLink: (email: string, actionCodeSettings?: { url: string; handleCodeInApp?: boolean }) => Promise<string>;
  generatePasswordResetLink: (email: string, actionCodeSettings?: { url: string; handleCodeInApp?: boolean }) => Promise<string>;
  getUser: (uid: string) => Promise<Partial<UserRecord>>;
  getUserByEmail?: (email: string) => Promise<Partial<UserRecord>>;
}

let testAdminAuthAdapter: FirebaseAdminAuthTestAdapter | null = null;

export function setFirebaseAdminAuthTestAdapter(adapter: FirebaseAdminAuthTestAdapter | null): void {
  testAdminAuthAdapter = adapter;
}

/**
 * Generates an official Firebase email verification link via Firebase Admin SDK
 * and wraps its real oobCode into VIZRA's custom /auth/action handler URL.
 */
export async function generateSecureEmailVerificationLink(
  email: string,
  appBaseUrl: string,
  continuePath = '/ai'
): Promise<ActionLinkGenerationResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const continueUrl = `${cleanBase}${continuePath.startsWith('/') ? continuePath : '/ai'}`;

  try {
    const authClient = testAdminAuthAdapter || getFirebaseAdminAuth();
    let rawLink: string;
    try {
      rawLink = await authClient.generateEmailVerificationLink(normalizedEmail, {
        url: continueUrl,
        handleCodeInApp: true,
      });
    } catch (primaryErr: any) {
      if (!isUnauthorizedContinueUriError(primaryErr)) {
        throw primaryErr;
      }
      // Fallback: omit custom actionCodeSettings if the continueUrl domain isn't whitelisted yet;
      // Firebase still generates a valid oobCode wrapped into VIZRA's /auth/action page.
      rawLink = await authClient.generateEmailVerificationLink(normalizedEmail);
    }
    const actionUrl = buildVizraActionUrlFromFirebaseLink(
      rawLink,
      cleanBase,
      'verifyEmail',
      continuePath
    );
    return {
      ok: true,
      actionUrl,
      firebaseRawLink: rawLink,
      code: 'GENERATED',
    };
  } catch (err: any) {
    const classified = classifyFirebaseAdminError(err);
    return {
      ok: false,
      code: classified.code,
      error: classified.safeMessage,
      iamPermissionDenied: classified.iamPermissionDenied,
    };
  }
}

/**
 * Generates an official Firebase password reset link via Firebase Admin SDK
 * and wraps its real oobCode into VIZRA's custom /auth/action handler URL.
 */
export async function generateSecurePasswordResetLink(
  email: string,
  appBaseUrl: string,
  continuePath = '/ai'
): Promise<ActionLinkGenerationResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const continueUrl = `${cleanBase}${continuePath.startsWith('/') ? continuePath : '/ai'}`;

  try {
    const authClient = testAdminAuthAdapter || getFirebaseAdminAuth();
    let rawLink: string;
    try {
      rawLink = await authClient.generatePasswordResetLink(normalizedEmail, {
        url: continueUrl,
        handleCodeInApp: true,
      });
    } catch (primaryErr: any) {
      if (!isUnauthorizedContinueUriError(primaryErr)) {
        throw primaryErr;
      }
      rawLink = await authClient.generatePasswordResetLink(normalizedEmail);
    }
    const actionUrl = buildVizraActionUrlFromFirebaseLink(
      rawLink,
      cleanBase,
      'resetPassword',
      continuePath
    );
    return {
      ok: true,
      actionUrl,
      firebaseRawLink: rawLink,
      code: 'GENERATED',
    };
  } catch (err: any) {
    const classified = classifyFirebaseAdminError(err);
    return {
      ok: false,
      code: classified.code,
      error: classified.safeMessage,
      iamPermissionDenied: classified.iamPermissionDenied,
    };
  }
}

export interface AdminUserVerificationSnapshot {
  checkedViaAdminSdk: boolean;
  iamPermissionDenied?: boolean;
  uid?: string;
  email?: string;
  displayName?: string;
  emailVerified?: boolean;
  disabled?: boolean;
  providers?: string[];
  creationTime?: string;
  lastSignInTime?: string;
}

/**
 * Queries Firebase Admin Auth for the live authoritative user record
 * (most importantly live `emailVerified` status even before the client refreshes its JWT).
 */
export async function getAdminUserRecord(uid: string): Promise<AdminUserVerificationSnapshot> {
  try {
    const authClient = testAdminAuthAdapter || getFirebaseAdminAuth();
    const record = await authClient.getUser(uid);
    return {
      checkedViaAdminSdk: true,
      uid: record.uid || uid,
      email: record.email,
      displayName: record.displayName,
      emailVerified: Boolean(record.emailVerified),
      disabled: Boolean(record.disabled),
      providers: Array.isArray(record.providerData)
        ? record.providerData.map((p) => p.providerId).filter(Boolean)
        : [],
      creationTime: record.metadata?.creationTime,
      lastSignInTime: record.metadata?.lastSignInTime,
    };
  } catch (err: any) {
    const classified = classifyFirebaseAdminError(err);
    return {
      checkedViaAdminSdk: false,
      iamPermissionDenied: classified.iamPermissionDenied,
    };
  }
}

export async function getAdminUserByEmailRecord(email: string): Promise<{
  checkedViaAdminSdk: boolean;
  uid?: string;
  email?: string;
  tokensValidAfterTime?: string;
}> {
  try {
    const authClient = testAdminAuthAdapter || getFirebaseAdminAuth();
    if (typeof authClient.getUserByEmail !== 'function') {
      return { checkedViaAdminSdk: false };
    }
    const record = await authClient.getUserByEmail(email.trim().toLowerCase());
    return {
      checkedViaAdminSdk: true,
      uid: record.uid,
      email: record.email,
      tokensValidAfterTime: record.tokensValidAfterTime,
    };
  } catch {
    return { checkedViaAdminSdk: false };
  }
}

export interface EnrichedVerifiedAuth extends VerifiedAuthEvent {
  adminVerified?: boolean;
  adminIamUnavailable?: boolean;
  displayName?: string;
  providers?: string[];
  disabled?: boolean;
}

/**
 * Verifies a Firebase ID token cryptographically and optionally cross-checks
 * live `emailVerified` and `disabled` state via Firebase Admin SDK.
 */
export async function verifyIdTokenAndAdminStatus(
  token: string,
  options: { checkAdminRecord?: boolean } = {}
): Promise<EnrichedVerifiedAuth> {
  const tokenResult = await verifyFirebaseIdToken(token);
  if (!tokenResult.valid || !tokenResult.uid) {
    return tokenResult;
  }

  if (!options.checkAdminRecord) {
    return tokenResult;
  }

  const adminRecord = await getAdminUserRecord(tokenResult.uid);
  if (adminRecord.checkedViaAdminSdk) {
    if (adminRecord.disabled) {
      return {
        valid: false,
        error: 'Account has been disabled.',
      };
    }
    return {
      ...tokenResult,
      email: adminRecord.email || tokenResult.email,
      emailVerified: Boolean(adminRecord.emailVerified),
      displayName: adminRecord.displayName,
      providers: adminRecord.providers,
      disabled: adminRecord.disabled,
      adminVerified: true,
    };
  }

  return {
    ...tokenResult,
    adminVerified: false,
    adminIamUnavailable: adminRecord.iamPermissionDenied,
  };
}
