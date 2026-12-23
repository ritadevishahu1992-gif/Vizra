import type { Request, Response, NextFunction } from 'express';
import { checkBotId } from 'botid/server';

const VERCEL_BOT_ID_CHECK_LEVEL = 'basic' as const;

function isVercelProductionRuntime(): boolean {
  return Boolean(process.env.VERCEL) && process.env.NODE_ENV === 'production';
}

/**
 * Express middleware that verifies requests via Vercel BotID (Basic).
 *
 * - On local development or non-Vercel hosts (e.g., AI Studio Cloud Run preview),
 *   skips verification cleanly so local workflows are not interrupted.
 * - On Vercel production deployments, verifies via `checkBotId()` and rejects
 *   detected automated traffic with HTTP 403.
 * - If BotID/OIDC is not yet enabled in the Vercel project settings, logs a
 *   warning and allows the request through instead of causing a 500 outage.
 */
export async function botIdProtectionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isVercelProductionRuntime()) {
    next();
    return;
  }

  try {
    const result = await checkBotId({
      advancedOptions: {
        checkLevel: VERCEL_BOT_ID_CHECK_LEVEL,
        headers: req.headers,
      },
    });

    if (result.isBot) {
      console.warn('[BotID] Blocked automated request', {
        path: req.path,
        method: req.method,
        classificationCategory: result.classificationCategory ?? null,
      });
      res.status(403).json({
        error: {
          code: 'BOT_DETECTED',
          message: 'Access denied: automated traffic detected.',
        },
      });
      return;
    }

    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isUnconfigured =
      message.includes('x-vercel-oidc-token') ||
      message.includes('VERCEL_OIDC_TOKEN') ||
      message.includes('Must be deployed on Vercel');

    if (isUnconfigured) {
      console.warn('[BotID] Skipping verification (not configured on this deployment):', message);
      next();
      return;
    }

    console.error('[BotID] Verification error:', message);
    res.status(503).json({
      error: {
        code: 'BOT_VERIFICATION_UNAVAILABLE',
        message: 'Security verification is temporarily unavailable. Please try again.',
      },
    });
  }
}
