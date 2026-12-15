import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALLOWED_PREVIEW_TABLES, MarineDieselDB } from './db.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';

// 自动加载本地 .env 配置文件（如 DEEPSEEK_API_KEY），不覆盖已有环境变量且绝不入库
function loadLocalEnvFile() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore malformed .env
  }
}
loadLocalEnvFile();

const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';

function maskSecretKey(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 10) return 'sk-****';
  return `${s.slice(0, 7)}...${s.slice(-4)}`;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Id, X-Base-Version, X-DeepSeek-Key',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 20 * 1024 * 1024) {
        reject(new Error('请求体超过 20MB 限制'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(new Error(`无效 JSON 请求体：${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

export async function createAppServer({ dbPath } = {}) {
  const db = new MarineDieselDB(dbPath);
  await db.ensureSeeded();

  // 实时 SSE 订阅客户端池（任一端保存/派工后秒级通知所有在线页面）
  const sseClients = new Set();
  function broadcastDbUpdate(eventType, meta = {}) {
    const payload = `event: ${eventType}\ndata: ${JSON.stringify({
      type: eventType,
      timestamp: Date.now(),
      ...meta,
    })}\n\n`;
    for (const clientRes of sseClients) {
      try {
        clientRes.write(payload);
      } catch {
        sseClients.delete(clientRes);
      }
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = urlObj.pathname;

      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Id, X-Base-Version, X-DeepSeek-Key',
        });
        res.end();
        return;
      }

      // ================= AUTH REST API =================
      if (pathname === '/api/auth/login' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const result = db.authenticateUser(
          body?.username,
          body?.password,
          body?.rememberMe !== false
        );
        if (!result.ok) {
          return sendJson(res, 401, {
            ok: false,
            message: result.message,
            loginLogs: db.getLoginLogs(50),
          });
        }
        return sendJson(res, 200, {
          ok: true,
          user: result.user,
          session: result.session,
          state: db.getFullState(),
          snapshots: db.getSnapshots(),
          loginLogs: db.getLoginLogs(50),
          accountsMeta: db.getAccountsMeta(),
          dbStats: db.getDbStats(),
        });
      }

      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const validated = db.validateSession(token);
        if (!validated) {
          return sendJson(res, 401, { authenticated: false });
        }
        return sendJson(res, 200, {
          authenticated: true,
          user: validated.user,
          session: validated.session,
          loginLogs: db.getLoginLogs(50),
          accountsMeta: db.getAccountsMeta(),
          dbStats: db.getDbStats(),
        });
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const token = extractBearerToken(req);
        db.logoutSession(token);
        return sendJson(res, 200, {
          ok: true,
          loginLogs: db.getLoginLogs(50),
          dbStats: db.getDbStats(),
        });
      }

      if (pathname === '/api/auth/change-password' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const validated = db.validateSession(token);
        if (!validated) {
          return sendJson(res, 401, { ok: false, message: '登录会话已失效，请重新登录。' });
        }
        const body = await readJsonBody(req);
        const resPwd = db.changeUserPassword(
          validated.user.id,
          body?.oldPassword || '',
          body?.newPassword || ''
        );
        return sendJson(res, resPwd.ok ? 200 : 400, {
          ...resPwd,
          loginLogs: db.getLoginLogs(50),
        });
      }

      if (pathname === '/api/auth/admin/reset-password' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const validated = db.validateSession(token);
        if (!validated || validated.user.role !== 'admin') {
          return sendJson(res, 403, { ok: false, message: '仅系统管理员有权重置员工密码。' });
        }
        const body = await readJsonBody(req);
        const resReset = db.adminResetPassword(
          body?.targetUserId,
          validated.user.name
        );
        return sendJson(res, resReset.ok ? 200 : 400, {
          ...resReset,
          loginLogs: db.getLoginLogs(50),
          accountsMeta: db.getAccountsMeta(),
        });
      }

      if (pathname === '/api/auth/logs' && req.method === 'GET') {
        return sendJson(res, 200, {
          loginLogs: db.getLoginLogs(50),
          accountsMeta: db.getAccountsMeta(),
        });
      }

      // ================= 实时推送 SSE 通道 =================
      if (pathname === '/api/events' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
        sseClients.add(res);
        const keepAlive = setInterval(() => {
          try {
            res.write(': ping\n\n');
          } catch {
            clearInterval(keepAlive);
            sseClients.delete(res);
          }
        }, 25000);
        req.on('close', () => {
          clearInterval(keepAlive);
          sseClients.delete(res);
        });
        return;
      }

      // ================= DeepSeek AI 智能故障相似案例推荐安全代理 =================
      if (pathname === '/api/ai/status' && req.method === 'GET') {
        const key = (process.env.DEEPSEEK_API_KEY || '').trim();
        const model = (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();
        return sendJson(res, 200, {
          configured: Boolean(key),
          provider: 'deepseek',
          model,
          maskedKey: maskSecretKey(key),
        });
      }

      if (pathname === '/api/ai/test' && req.method === 'POST') {
        const headerKey = String(req.headers['x-deepseek-key'] || '').trim();
        const apiKey = headerKey || (process.env.DEEPSEEK_API_KEY || '').trim();
        const model = (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();
        if (!apiKey) {
          return sendJson(res, 400, {
            ok: false,
            message: '服务端未配置 DEEPSEEK_API_KEY，请在 .env 或界面中填入 API Key。',
          });
        }
        try {
          const dsResp = await fetch(DEEPSEEK_API_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: 'Strictly reply JSON: {"ok":true}' },
                { role: 'user', content: 'ping' },
              ],
              response_format: { type: 'json_object' },
              max_tokens: 24,
              temperature: 0,
            }),
          });
          if (!dsResp.ok) {
            const errTxt = await dsResp.text().catch(() => '');
            return sendJson(res, dsResp.status, {
              ok: false,
              message: `DeepSeek 返回 HTTP ${dsResp.status}${errTxt ? `：${errTxt.slice(0, 120)}` : ''}`,
            });
          }
          const dsJson = await dsResp.json();
          return sendJson(res, 200, {
            ok: true,
            model: dsJson.model || model,
          });
        } catch (err) {
          return sendJson(res, 502, {
            ok: false,
            message: err instanceof Error ? err.message : '连接 DeepSeek 接口失败',
          });
        }
      }

      if (pathname === '/api/ai/similar-cases' && req.method === 'POST') {
        const headerKey = String(req.headers['x-deepseek-key'] || '').trim();
        const apiKey = headerKey || (process.env.DEEPSEEK_API_KEY || '').trim();
        const model = (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();
        if (!apiKey) {
          return sendJson(res, 400, {
            ok: false,
            message: '未配置 DeepSeek API Key。',
          });
        }
        const body = await readJsonBody(req);
        if (!body?.queryText || !String(body.queryText).trim()) {
          return sendJson(res, 400, {
            ok: false,
            message: '缺少待分析的故障现象描述。',
          });
        }

        const systemPrompt = [
          '你是拥有 20 年远洋轮机长经验的船用柴油机智能故障诊断专家。',
          '请根据用户输入的故障现象描述和设备上下文，从给定的「历史维修工单列表（ordersDigest）」和「标准故障知识库候选集（kbDigest）」中找出最相似的案例并计算精准相似度（0~99 的整数）。',
          '规则：',
          '1. 只能返回候选集中真实存在的 orderNo 和 code，绝对不能编造单号或编码；',
          '2. 结合轮机热工机理进行语义理解（例如：排烟温度高/冒黑烟↔喷油器雾化不良/增压器积垢/排气阀卡滞；油压低↔机油泵磨损/滤器压差大；异响敲缸↔活塞环/连杆轴承）；',
          '3. 严禁输出任何多余解释，严格输出合法 JSON 对象，字段如下：',
          '{"aiSummary":"2句以内的核心根因判断与优先排查建议（中文）","workOrderMatches":[{"orderNo":"必须来自ordersDigest","similarity":95,"reason":"20字以内相似原因","keyTakeaway":"25字以内历史维修借鉴/防返修提醒"}],"faultMatches":[{"code":"必须来自kbDigest","similarity":94,"reason":"18字以内匹配依据"}]}',
        ].join('\n');

        try {
          const dsResp = await fetch(DEEPSEEK_API_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: JSON.stringify(body) },
              ],
              response_format: { type: 'json_object' },
              temperature: 0.15,
              max_tokens: 900,
            }),
          });
          if (!dsResp.ok) {
            const errTxt = await dsResp.text().catch(() => '');
            return sendJson(res, dsResp.status, {
              ok: false,
              message: `DeepSeek 返回 HTTP ${dsResp.status}${errTxt ? `：${errTxt.slice(0, 120)}` : ''}`,
            });
          }
          const dsJson = await dsResp.json();
          const rawContent = dsJson?.choices?.[0]?.message?.content || '{}';
          const parsed = JSON.parse(rawContent);
          return sendJson(res, 200, {
            ok: true,
            model: dsJson.model || model,
            result: parsed,
          });
        } catch (err) {
          return sendJson(res, 502, {
            ok: false,
            message: err instanceof Error ? err.message : 'DeepSeek 语义分析调用失败',
          });
        }
      }

      // ================= REST API =================
      if (pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, { status: 'ok', ...db.getDbStats() });
      }

      if (pathname === '/api/state' && req.method === 'GET') {
        return sendJson(res, 200, {
          state: db.getFullState(),
          snapshots: db.getSnapshots(),
          loginLogs: db.getLoginLogs(50),
          accountsMeta: db.getAccountsMeta(),
          dbStats: db.getDbStats(),
        });
      }

      if (pathname === '/api/state' && req.method === 'PUT') {
        const body = await readJsonBody(req);
        if (!body || !Array.isArray(body.engines)) {
          return sendJson(res, 400, { error: '缺少完整的业务状态数据' });
        }
        const baseLastModifiedAt =
          req.headers['x-base-version'] || body._baseLastModifiedAt || undefined;
        const result = db.saveFullStateWithConcurrency(body, baseLastModifiedAt);
        if (result.conflict) {
          return sendJson(res, 409, {
            ok: false,
            conflict: true,
            conflictedOrderNos: result.conflictedOrderNos,
            message: result.message,
            serverState: result.serverState,
            dbStats: db.getDbStats(),
          });
        }
        broadcastDbUpdate('state_updated', {
          lastModifiedAt: result.lastModifiedAt,
          clientId: req.headers['x-client-id'] || '',
        });
        return sendJson(res, 200, {
          ok: true,
          merged: Boolean(result.merged),
          lastModifiedAt: result.lastModifiedAt,
          ...(result.merged ? { state: result.state } : {}),
          dbStats: db.getDbStats(),
        });
      }

      if (pathname === '/api/db/stats' && req.method === 'GET') {
        return sendJson(res, 200, db.getDbStats());
      }

      if (pathname.startsWith('/api/db/table/') && req.method === 'GET') {
        const tableName = decodeURIComponent(
          pathname.replace('/api/db/table/', '')
        );
        if (!ALLOWED_PREVIEW_TABLES.includes(tableName)) {
          return sendJson(res, 400, { error: `非法表名：${tableName}` });
        }
        const limit = Number(urlObj.searchParams.get('limit') || 50);
        const rows = db.previewTable(tableName, limit);
        return sendJson(res, 200, { table: tableName, count: rows.length, rows });
      }

      if (pathname === '/api/db/download' && req.method === 'GET') {
        if (!fs.existsSync(db.dbPath)) {
          return sendJson(res, 404, { error: '数据库文件尚未生成' });
        }
        // 使用 SQLite 一致性备份接口（VACUUM INTO），保证 WAL 模式下下载的副本完整自包含最新写入
        const buf = db.createConsistentBackupBuffer();
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment; filename="marine_diesel.db"',
          'Content-Length': buf.length,
          'Cache-Control': 'no-store',
        });
        res.end(buf);
        return;
      }

      if (pathname === '/api/snapshots' && req.method === 'POST') {
        const record = await readJsonBody(req);
        if (!record?.id || !record?.payload) {
          return sendJson(res, 400, { error: '快照数据格式无效' });
        }
        db.saveSnapshot(record);
        return sendJson(res, 200, {
          ok: true,
          snapshots: db.getSnapshots(),
          dbStats: db.getDbStats(),
        });
      }

      if (pathname.startsWith('/api/snapshots/') && req.method === 'DELETE') {
        const id = decodeURIComponent(pathname.replace('/api/snapshots/', ''));
        db.deleteSnapshot(id);
        return sendJson(res, 200, {
          ok: true,
          snapshots: db.getSnapshots(),
          dbStats: db.getDbStats(),
        });
      }

      if (pathname === '/api/clear-orders' && req.method === 'POST') {
        const ts = db.clearWorkOrders();
        return sendJson(res, 200, {
          ok: true,
          lastModifiedAt: ts,
          dbStats: db.getDbStats(),
        });
      }

      if (pathname === '/api/reset' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const state = await db.resetToSeed(body?.currentUserId);
        return sendJson(res, 200, {
          ok: true,
          state,
          dbStats: db.getDbStats(),
        });
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: `未找到 API 路由：${pathname}` });
      }

      // ================= 静态托管构建产物 (dist/) =================
      const safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      let filePath = path.join(DIST_DIR, safeRel);
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('请先运行 npm run build 生成 dist/ 静态页面。');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      });
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : '服务器内部错误',
      });
    }
  });

  return { server, db };
}

// 直接作为入口启动
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const { server, db } = await createAppServer();
  const stats = db.getDbStats();
  server.listen(PORT, HOST, () => {
    console.log(`\n=============================================================`);
    console.log(`  船用柴油机维修工单管理系统 · SQLite 数据库后端服务已启动`);
    console.log(`  Web 访问地址: http://${HOST}:${PORT}`);
    console.log(`  API 健康检查: http://${HOST}:${PORT}/api/health`);
    console.log(`  SQLite 文件 : ${stats.dbPath} (${stats.dbSizeKB} KB)`);
    console.log(`  数据表统计  : 整机 ${stats.tables.engines} | 系统 ${stats.tables.systems} | 部件 ${stats.tables.components} | 备件 ${stats.tables.spare_parts} | 故障 ${stats.tables.faults} | 人员 ${stats.tables.personnel} | 工单 ${stats.tables.work_orders}`);
    console.log(`=============================================================\n`);
  });
}
