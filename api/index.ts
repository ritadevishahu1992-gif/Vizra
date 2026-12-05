import { getVercelApp } from '../server';

/**
 * Canonical Vercel Serverless Function entry point for all /api/* routes.
 *
 * Ensures:
 * 1. Original /api/* URL paths and query strings are preserved across Vercel rewrites.
 * 2. Every error returns structured JSON (never raw HTML or a silent 500 page)
 *    with an explicit X-Vizra-Origin header to distinguish Vercel runtime issues
 *    from upstream AI provider errors.
 */
export default async function handler(req: any, res: any) {
  res.setHeader('X-Vizra-Origin', 'vercel-serverless');

  try {
    // Restore original /api/... path if Vercel rewrite forwarded the path via headers or query
    const originalHeaderPath =
      (typeof req.headers?.['x-vercel-original-path'] === 'string' &&
        req.headers['x-vercel-original-path']) ||
      (typeof req.headers?.['x-matched-path'] === 'string' &&
        req.headers['x-matched-path'].startsWith('/api/') &&
        req.headers['x-matched-path'] !== '/api/index' &&
        req.headers['x-matched-path'] !== '/api/[...path]'
          ? req.headers['x-matched-path']
          : '');

    if (
      originalHeaderPath &&
      (req.url === '/api/index' ||
        req.url === '/api' ||
        req.url?.startsWith('/api/index?'))
    ) {
      const qIdx = typeof req.url === 'string' ? req.url.indexOf('?') : -1;
      const querySuffix = qIdx !== -1 ? req.url.slice(qIdx) : '';
      req.url = `${originalHeaderPath}${querySuffix}`;
    }

    const app = await getVercelApp();
    return app(req, res);
  } catch (err: any) {
    console.error('[Vercel API Handler] Fatal initialization error:', err?.message || err);
    if (!res.headersSent) {
      res.status(503).setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: {
            code: 'VERCEL_FUNCTION_INIT_FAILED',
            category: 'API_UNAVAILABLE',
            origin: 'vercel_serverless',
            message:
              'Backend serverless function failed to initialize. Check Vercel function logs and environment configuration.',
            retryable: true,
          },
        })
      );
    }
  }
}
