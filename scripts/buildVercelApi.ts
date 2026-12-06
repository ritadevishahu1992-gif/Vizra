import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT_DIR = process.cwd();
const ENTRY_FILE = path.resolve(ROOT_DIR, 'server.ts');
const OUT_FILE = path.resolve(ROOT_DIR, 'api', '_server.mjs');
const DTS_FILE = path.resolve(ROOT_DIR, 'api', '_server.d.ts');
const ESBUILD_BIN = path.resolve(
  ROOT_DIR,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'esbuild.cmd' : 'esbuild'
);

/**
 * Bundles server.ts into a single self-contained native Node ESM module (api/_server.mjs)
 * with all local TypeScript modules inlined and npm dependencies kept external.
 *
 * Why this is critical for Vercel production:
 * package.json sets "type": "module", while server.ts imports 30+ local TypeScript files
 * without explicit extensions. In Vercel's Node ESM runtime, extensionless local imports
 * crash at cold start with ERR_MODULE_NOT_FOUND (500 FUNCTION_INVOCATION_FAILED) before
 * api/index.ts even runs. Pre-bundling all local TS modules into api/_server.mjs guarantees
 * zero ESM resolution failures on Vercel while keeping cold-start bundle size small.
 */
function buildVercelApiBundle() {
  if (!fs.existsSync(ESBUILD_BIN)) {
    throw new Error(`esbuild binary not found at ${ESBUILD_BIN}. Run npm install first.`);
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });

  execFileSync(
    ESBUILD_BIN,
    [
      ENTRY_FILE,
      '--bundle',
      '--platform=node',
      '--format=esm',
      '--target=node20',
      '--packages=external',
      '--log-level=warning',
      `--outfile=${OUT_FILE}`,
    ],
    {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    }
  );

  // Provide strict TypeScript declaration for api/index.ts & api/[...path].ts
  const dtsContent = `import type { Express } from 'express';

export declare function getVercelApp(): Promise<Express>;
export declare function startServer(): Promise<void>;
`;
  fs.writeFileSync(DTS_FILE, dtsContent, 'utf-8');

  const stat = fs.statSync(OUT_FILE);
  console.log(
    `[buildVercelApi] Bundled server.ts -> api/_server.mjs (${(stat.size / 1024).toFixed(1)} KB)`
  );
}

buildVercelApiBundle();
