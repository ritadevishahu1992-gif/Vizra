import { getVercelApp } from './_server.mjs';

/**
 * Canonical Vercel Serverless Function entry point for all /api/* routes.
 *
 * Imports the pre-bundled native ESM server module (./_server.mjs) so Node ESM
 * never fails with ERR_MODULE_NOT_FOUND on extensionless local TypeScript imports.
 */
export default async function handler(req: any, res: any) {
  res.setHeader('X-Vizra-Origin', 'vercel-serverless');

  try {
    // Restore original path forwarded via __vizra_path rewrite or Vercel proxy headers
    const rawUrlStr = typeof req.url === 'string' ? req.url : '/api/index';
    const qIdx = rawUrlStr.indexOf('?');
    const searchStr = qIdx !== -1 ? rawUrlStr.slice(qIdx + 1) : '';
    const params = new URLSearchParams(searchStr);
    const rewrittenPath = params.get('__vizra_path');

    if (rewrittenPath && rewrittenPath.startsWith('/')) {
      params.delete('__vizra_path');
      const remainingQuery = params.toString();
      req.url = `${rewrittenPath}${remainingQuery ? `?${remainingQuery}` : ''}`;
    } else {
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
        const querySuffix = qIdx !== -1 ? rawUrlStr.slice(qIdx) : '';
        req.url = `${originalHeaderPath}${querySuffix}`;
      }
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
              "Omnia couldn't complete your request. The backend API service failed to initialize — please retry shortly.",
            retryable: true,
          },
        })
      );
    }
  }
}
