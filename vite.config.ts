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

export default defineConfig({
  plugins: [virtualEntryHtmlPlugin(), react()],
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
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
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
