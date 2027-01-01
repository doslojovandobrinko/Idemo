import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

import crypto from 'crypto';
import zlib from 'zlib';

function pruneAiStudioUploadsPlugin() {
  return {
    name: 'prune-aistudio-uploads-plugin',
    closeBundle() {
      // Never ship temporary chat attachments uploaded to public/assets/aistudio in dist/
      const tempUploadsDir = path.join(process.cwd(), 'dist/assets/aistudio');
      if (fs.existsSync(tempUploadsDir)) {
        fs.rmSync(tempUploadsDir, { recursive: true, force: true });
      }
      // Never ship temporary Gate 3B visual review screenshots or demo photos in dist/
      const tempReviewDir = path.join(process.cwd(), 'dist/_review');
      if (fs.existsSync(tempReviewDir)) {
        fs.rmSync(tempReviewDir, { recursive: true, force: true });
      }
    }
  };
}

function injectSwPrecacheManifestPlugin() {
  return {
    name: 'inject-sw-precache-manifest-plugin',
    closeBundle() {
      const distDir = path.join(process.cwd(), 'dist');
      const swPath = path.join(distDir, 'sw.js');
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(swPath)) return;

      const precacheAssets = new Set<string>([
        '/',
        '/index.html',
        '/manifest.json',
        '/idemo_app_store_icon.svg',
      ]);

      for (const iconFile of ['idemo_icon_180.png', 'idemo_icon_192.png', 'idemo_icon_512.png']) {
        if (fs.existsSync(path.join(distDir, iconFile))) {
          precacheAssets.add(`/${iconFile}`);
        }
      }

      if (fs.existsSync(path.join(distDir, 'idemo_hero_custom.png'))) {
        precacheAssets.add('/idemo_hero_custom.png?v=2');
      }

      const NON_TRAVELER_LAZY_CHUNK_RE = /^(?:IdemoStudio|StudioIntelligence|jspdf\.es\.min|html2canvas\.esm|index\.es|QRScanner|draft_expansion|MadeInSerbiaCandidateReview|SignatureOpeningReviewSpace)-.*\.js$/i;
      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        const entries = fs.readdirSync(assetsDir, { withFileTypes: true });
        for (const entry of entries) {
          if (
            entry.isFile() &&
            /\.(?:js|css)$/i.test(entry.name) &&
            !NON_TRAVELER_LAZY_CHUNK_RE.test(entry.name)
          ) {
            precacheAssets.add(`/assets/${entry.name}`);
          }
        }
      }

      const indexHtmlContent = fs.existsSync(indexHtmlPath)
        ? fs.readFileSync(indexHtmlPath, 'utf8')
        : '';
      const sortedPrecacheAssets = Array.from(precacheAssets).sort();

      const buildHash = crypto
        .createHash('sha256')
        .update(indexHtmlContent)
        .update('|')
        .update(sortedPrecacheAssets.join('|'))
        .digest('hex')
        .slice(0, 10);

      const originalSw = fs.readFileSync(swPath, 'utf8');
      const updatedSw = originalSw
        .replace(/'__IDEMO_BUILD_HASH__'/g, JSON.stringify(buildHash))
        .replace(/'__IDEMO_PRECACHE_ASSETS__'/g, JSON.stringify(sortedPrecacheAssets));

      fs.writeFileSync(swPath, updatedSw, 'utf8');
    }
  };
}

function precompressStaticAssetsPlugin() {
  const COMPRESSIBLE_RE = /\.(js|mjs|css|html|json|svg|txt|xml|webmanifest)$/i;
  const MIN_SIZE_BYTES = 512;

  const walkAndCompress = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkAndCompress(fullPath);
      } else if (entry.isFile() && COMPRESSIBLE_RE.test(entry.name)) {
        const raw = fs.readFileSync(fullPath);
        if (raw.length < MIN_SIZE_BYTES) continue;

        const br = zlib.brotliCompressSync(raw, {
          params: {
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
            [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
            [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
          },
        });
        if (br.length < raw.length) {
          fs.writeFileSync(`${fullPath}.br`, br);
        }

        const gz = zlib.gzipSync(raw, { level: 9 });
        if (gz.length < raw.length) {
          fs.writeFileSync(`${fullPath}.gz`, gz);
        }
      }
    }
  };

  return {
    name: 'precompress-static-assets-plugin',
    closeBundle() {
      const distDir = path.join(process.cwd(), 'dist');
      walkAndCompress(distDir);
    },
  };
}

export default defineConfig({
  plugins: [
    pruneAiStudioUploadsPlugin(),
    injectSwPrecacheManifestPlugin(),
    precompressStaticAssetsPlugin(),
    react(),
    tailwindcss(),
    {
      name: 'block-private-recovery-archives',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const pathname = (req.url || '').split('?')[0].toLowerCase();
          if (
            pathname.startsWith('/.aistudio') ||
            pathname.includes('/private_escapes_gate4_recovery') ||
            pathname.includes('/recovery/') ||
            pathname.endsWith('.zip') ||
            pathname.endsWith('.tar.gz') ||
            pathname.endsWith('.tgz')
          ) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Forbidden');
            return;
          }
          next();
        });
      }
    },
    {
      name: 'gemini-api-middleware',
      configureServer(server) {
        server.middlewares.use('/api/gemini', async (req, res) => {
          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const { prompt, systemInstruction } = JSON.parse(body || '{}');
                const apiKey = process.env.GEMINI_API_KEY;
                if (!apiKey) {
                  res.statusCode = 500;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: 'GEMINI_API_KEY environment variable missing' }));
                  return;
                }
                const ai = new GoogleGenAI({
                  apiKey,
                  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
                });
                const response = await ai.models.generateContent({
                  model: 'gemini-3.8-flash',
                  contents: prompt,
                  config: {
                    systemInstruction: systemInstruction || 'You are IDEMO, an ultra-compact, minimalistic private travel concierge for Serbia and EXPO 2027 Belgrade. Provide tailored, highly specific, authentic local insights without fluff. Suggest exact venues, timeframes, and practical tips.',
                  }
                });
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ text: response.text }));
              } catch (err: any) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: err.message || 'Error processing AI query' }));
              }
            });
          } else {
            res.statusCode = 404;
            res.end();
          }
        });
      }
    }
  ],
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
    hmr: false,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.aistudio/**',
        '**/private_escapes_gate4_recovery/**',
        '**/*.zip',
        '**/*.tar.gz',
        '**/*.tgz',
      ],
    },
    watch: {
      ignored: [
        '**/dist/**',
        '**/docs/**',
        '**/governance/**',
        '**/supabase/**',
        '**/public/**',
        '**/scripts/**',
      ],
    },
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/framer-motion/')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          if (id.includes('node_modules/@supabase/')) {
            return 'vendor-supabase';
          }
        }
      }
    }
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'framer-motion',
      'lucide-react',
      '@supabase/supabase-js',
      'clsx',
      'tailwind-merge'
    ]
  }
});

