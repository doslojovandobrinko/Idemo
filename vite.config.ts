import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

import crypto from 'crypto';

function pruneAiStudioUploadsPlugin() {
  return {
    name: 'prune-aistudio-uploads-plugin',
    closeBundle() {
      // Never ship temporary chat attachments uploaded to public/assets/aistudio in dist/
      const tempUploadsDir = path.join(process.cwd(), 'dist/assets/aistudio');
      if (fs.existsSync(tempUploadsDir)) {
        fs.rmSync(tempUploadsDir, { recursive: true, force: true });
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
      if (!fs.existsSync(swPath)) return;

      const precacheUrls = new Set<string>([
        '/',
        '/index.html',
        '/manifest.json',
        '/idemo_app_store_icon.svg',
      ]);

      // Include protected hero emblem if present so landing screen renders immediately offline
      if (fs.existsSync(path.join(distDir, 'idemo_hero_custom.png'))) {
        precacheUrls.add('/idemo_hero_custom.png');
        precacheUrls.add('/idemo_hero_custom.png?v=2');
      }

      // Scan built Vite JS & CSS bundles (including lazy chunks like PlanCard)
      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        const entries = fs.readdirSync(assetsDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isFile() && /\.(js|css)$/i.test(entry.name)) {
            precacheUrls.add(`/assets/${entry.name}`);
          }
        }
      }

      const sortedAssets = Array.from(precacheUrls).sort();
      const buildHash = crypto
        .createHash('sha256')
        .update(sortedAssets.join('|'))
        .digest('hex')
        .slice(0, 10);

      const originalSw = fs.readFileSync(swPath, 'utf8');
      const updatedSw = originalSw
        .replace(/'__IDEMO_BUILD_HASH__'/g, JSON.stringify(buildHash))
        .replace(/'__IDEMO_PRECACHE_ASSETS__'/g, JSON.stringify(sortedAssets));

      fs.writeFileSync(swPath, updatedSw, 'utf8');
    }
  };
}

export default defineConfig({
  plugins: [
    pruneAiStudioUploadsPlugin(),
    injectSwPrecacheManifestPlugin(),
    react(),
    tailwindcss(),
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

