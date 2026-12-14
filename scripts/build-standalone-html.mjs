import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_ASSETS = path.join(ROOT, 'dist', 'assets');
const OUT_FILE = path.join(ROOT, 'index.html');

// 1. 读取 Vite 构建生成的完整 Tailwind CSS
if (!fs.existsSync(DIST_ASSETS)) {
  throw new Error('未找到 dist/assets，请先执行 vite build');
}

const cssFiles = fs
  .readdirSync(DIST_ASSETS)
  .filter((f) => f.endsWith('.css'))
  .sort();

if (cssFiles.length === 0) {
  throw new Error('未在 dist/assets 中找到编译后的 CSS 文件');
}

const cssContent = cssFiles
  .map((f) => fs.readFileSync(path.join(DIST_ASSETS, f), 'utf8'))
  .join('\n')
  .replace(/<\/style>/gi, '<\\/style>');

// 2. 使用 esbuild 将整个 React + Recharts + 业务代码打包为经典 IIFE 单文件脚本（完全兼容 file:// 双击无 CORS 限制）
const result = await esbuild.build({
  entryPoints: [path.join(ROOT, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  jsx: 'automatic',
  loader: {
    '.css': 'empty',
  },
  define: {
    'process.env.NODE_ENV': '"production"',
    'import.meta.env': '{"DEV":false,"VITE_STATIC_DEMO":"true"}',
  },
  write: false,
});

const jsContent = result.outputFiles[0].text.replace(
  /<\/script>/gi,
  '<\\/script>'
);

// 3. 输出至根目录 index.html：无论是 GitHub 下载 ZIP 直接双击，还是本地直接双击，均 100% 秒开
const faviconSvgPath = path.join(ROOT, 'public', 'favicon.svg');
const faviconHref = fs.existsSync(faviconSvgPath)
  ? `data:image/svg+xml;base64,${fs.readFileSync(faviconSvgPath).toString('base64')}`
  : '';

const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0c1b33" />
    ${faviconHref ? `<link rel="icon" type="image/svg+xml" href="${faviconHref}" />` : ''}
    <title>船用柴油机维修工单管理系统（MD-WOMS v1.0）</title>
    <style>${cssContent}</style>
  </head>
  <body class="bg-steel-50 text-slate-800 antialiased">
    <div id="root"></div>
    <script>${jsContent}</script>
  </body>
</html>
`;

fs.writeFileSync(OUT_FILE, html, 'utf8');
const sizeKB = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`✓ 已生成根目录双击即开版 index.html (${sizeKB} KB)`);
