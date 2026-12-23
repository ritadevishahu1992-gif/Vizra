import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveConfiguredSiteUrl(): string {
  const raw = (process.env.VITE_SITE_URL || process.env.SITE_URL || 'https://vizra.vercel.app')
    .trim()
    .replace(/\/+$/, '');
  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // Fallback to default origin
  }
  return 'https://vizra.vercel.app';
}

const vizraSiteUrlHtmlPlugin = () => ({
  name: 'vizra-site-url-html-transform',
  transformIndexHtml(html: string) {
    const siteUrl = resolveConfiguredSiteUrl();
    if (siteUrl === 'https://vizra.vercel.app') return html;
    return html.replace(/https:\/\/vizra\.vercel\.app/g, siteUrl);
  },
});

export default defineConfig(() => {
  return {
    envPrefix: [
      'VITE_',
      'NEXT_PUBLIC_SUPABASE_',
      'SUPABASE_URL',
      'SUPABASE_PUBLISHABLE_KEY',
      'SUPABASE_ANON_KEY',
    ],
    plugins: [react(), tailwindcss(), vizraSiteUrlHtmlPlugin()],
    resolve: {
      alias: {
        '@/components': path.resolve(__dirname, 'src/components'),
        '@/lib': path.resolve(__dirname, 'src/lib'),
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      entries: ['src/main.tsx'],
    },
    build: {
      sourcemap: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                priority: 100,
                test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)([\\/]|$)/,
              },
              {
                name: 'vendor-lucide',
                priority: 40,
                test: /node_modules[\\/]lucide-react([\\/]|$)/,
              },
              {
                name: 'vendor-motion',
                priority: 30,
                test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)([\\/]|$)/,
              },
              {
                name: 'vendor-firebase',
                priority: 30,
                test: /node_modules[\\/](firebase|@firebase)([\\/]|$)/,
              },
              {
                name: 'vendor-supabase',
                priority: 30,
                test: /node_modules[\\/]@supabase([\\/]|$)/,
              },
              {
                name: 'vendor-d3',
                priority: 20,
                test: /node_modules[\\/](d3|d3-.*|internmap)([\\/]|$)/,
              },
              {
                name: 'vendor-genai',
                priority: 20,
                test: /node_modules[\\/]@google[\\/]genai([\\/]|$)/,
              },
              {
                name: 'vendor-katex',
                priority: 20,
                test: /node_modules[\\/]katex([\\/]|$)/,
              },
              {
                name: 'vendor-dompurify',
                priority: 20,
                test: /node_modules[\\/]dompurify([\\/]|$)/,
              },
            ],
          },
        },
      },
    },
    server: {
      // Allow local and Cloud Run preview hosts
      allowedHosts: ['.run.app', 'localhost', '127.0.0.1'],
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      ws: process.env.DISABLE_HMR === 'true' ? (false as const) : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      fs: {
        deny: [
          '.env',
          '.env.*',
          '.git',
          '.git/**',
          '.backups',
          '.backups/**',
          'data',
          'data/**',
          'server.ts',
          'src/server/**',
        ],
      },
    },
  };
});
