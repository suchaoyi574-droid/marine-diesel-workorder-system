import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_ASSETS = path.join(ROOT, 'dist', 'assets');
const OUT_FILE = path.join(ROOT, '船用柴油机维修工单系统_双击直接打开.html');

// 1. 读取 Vite 构建生成的完整 Tailwind CSS
if (!fs.existsSync(DIST_ASSETS)) {
  throw new Error('未找到 dist/assets，请先执行 npm run build');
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

// 2. 使用 esbuild 将整个 React + Recharts + 业务代码打包为单文件 IIFE（经典脚本，绕开 file:// CORS 模块限制）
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
  },
  write: false,
});

const jsContent = result.outputFiles[0].text.replace(
  /<\/script>/gi,
  '<\\/script>'
);

// 3. 拼装真正双击即用的单文件离线 HTML（零外部依赖、零 CORS 限制）
const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>船用柴油机维修工单管理系统（MD-WOMS v1.0 离线双击版）</title>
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
console.log(`✓ 已生成单文件离线双击版：${path.basename(OUT_FILE)} (${sizeKB} KB)`);
