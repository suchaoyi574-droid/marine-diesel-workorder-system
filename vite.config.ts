import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_INDEX_PATH = path.resolve(__dirname, 'index.html').replace(/\\/g, '/');

const VITE_ENTRY_HTML = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0c1b33" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <link rel="manifest" href="./manifest.webmanifest" />
    <title>船用柴油机维修工单管理系统</title>
  </head>
  <body class="bg-steel-50 text-slate-800 antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

/**
 * 虚拟 Vite 入口插件：
 * 让根目录 index.html 始终保持为「下载 ZIP 后可直接双击打开的完整离线单文件版」，
 * 同时保证 npm run dev（热更新）与 npm run build（分包构建）依然从标准源码入口工作！
 */
function virtualEntryHtmlPlugin(): Plugin {
  return {
    name: 'virtual-entry-html',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl === '/' || cleanUrl === '/index.html') {
          try {
            const transformed = await server.transformIndexHtml(
              req.url || '/',
              VITE_ENTRY_HTML
            );
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(transformed);
            return;
          } catch (err) {
            next(err);
            return;
          }
        }
        next();
      });
    },
    load(id) {
      const normalized = id.split('?')[0].replace(/\\/g, '/');
      if (normalized === ROOT_INDEX_PATH) {
        return VITE_ENTRY_HTML;
      }
      return null;
    },
  };
}

/**
 * 远洋真·离线 PWA Service Worker 生成插件：
 * 在 vite build 完成后自动扫描 dist/ 下全部构建产物（HTML、JS、CSS、Manifest、SVG 图标），
 * 生成 dist/sw.js 并在船舶海上断网时提供完整的静态资源离线缓存与页面重开能力。
 */
function pwaOfflineServiceWorkerPlugin(): Plugin {
  return {
    name: 'pwa-offline-sw-generator',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distDir)) return;

      const precacheSet = new Set<string>([
        './',
        './index.html',
        './manifest.webmanifest',
        './favicon.svg',
      ]);

      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        for (const file of fs.readdirSync(assetsDir)) {
          precacheSet.add(`./assets/${file}`);
        }
      }

      const cacheVersion = `md-woms-offline-${Date.now().toString(36)}`;
      const precacheList = JSON.stringify(Array.from(precacheSet), null, 2);

      const swSource = `/* Auto-generated Marine Diesel WOMS Offline Service Worker */
const CACHE_NAME = '${cacheVersion}';
const PRECACHE_URLS = ${precacheList};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('md-woms-offline-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(req, res.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
`;

      fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [virtualEntryHtmlPlugin(), react(), pwaOfflineServiceWorkerPlugin()],
  base: './',
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // 结构化种子与练习库被工单、知识提炼和练习页面共享。
          if (id.includes('/src/data/')) return 'maintenance-data';
          if (id.includes('node_modules')) {
            if (id.includes('three')) {
              return 'vendor-three';
            }
            if (id.includes('recharts') || id.includes('d3-')) {
              return 'vendor-charts';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            return 'vendor-core';
          }
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
