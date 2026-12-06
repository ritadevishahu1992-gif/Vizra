import { getVercelApp } from './_server.mjs';

/**
 * Catch-all Vercel Serverless Function bridge sharing the exact same
 * pre-bundled native ESM Express adapter as /api/index.ts.
 */
export default async function handler(req: any, res: any) {
  res.setHeader('X-Vizra-Origin', 'vercel-serverless');
  try {
    const app = await getVercelApp();
    return app(req, res);
  } catch (err: any) {
    console.error('[Vercel API Catch-All] Fatal initialization error:', err?.message || err);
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
