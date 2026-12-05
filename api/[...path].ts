import handler from './index';

/**
 * Legacy catch-all bridge delegating to /api/index.ts so both Vercel routing
 * conventions share the exact same resilient Express serverless adapter.
 */
export default handler;
