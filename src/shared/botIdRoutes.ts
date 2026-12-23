export interface BotIdProtectedRoute {
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | '*';
  advancedOptions?: {
    checkLevel?: 'basic' | 'deepAnalysis';
  };
}

/**
 * Shared route allowlist protected by Vercel BotID (Basic check level).
 * Both client (`initBotId`) and server (`checkBotId`) stay strictly aligned.
 * Excludes HMAC webhooks (/api/billing/webhook), cron routes, and health checks.
 */
export const BOT_ID_PROTECTED_ROUTES: BotIdProtectedRoute[] = [
  { path: '/api/chat', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/chat/stream', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/chat/enqueue', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/blog/agent', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/blog/newsletter', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/research', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/music/generate', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/projects/submit', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/contact', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/early-access', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/safety/report', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/omnia/intent', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/omnia/plan', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/omnia/plans', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/omnia/executions', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
  { path: '/api/brand-profiles', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
];
