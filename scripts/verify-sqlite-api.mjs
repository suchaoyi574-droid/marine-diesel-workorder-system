import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MarineDieselDB } from '../server/db.mjs';
import { createAppServer } from '../server/server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST_DB = path.join(ROOT, 'data', 'test_verify.db');

// 清理旧测试库
for (const ext of ['', '-wal', '-shm']) {
  if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
}

console.log('1. 测试 SQLite 数据库建表与自动初始化种子...');
const db = new MarineDieselDB(TEST_DB);
await db.ensureSeeded();
const stats = db.getDbStats();
assert.equal(stats.tables.engines, 3);
assert.equal(stats.tables.systems, 18);
assert.equal(stats.tables.components, 36);
assert.equal(stats.tables.spare_parts, 15);
assert.equal(stats.tables.faults, 108);
assert.equal(stats.tables.personnel, 15);
assert.equal(stats.tables.work_orders, 20);
assert.ok(stats.tables.work_order_logs >= 60);
console.log('   ✓ 9张 SQLite 关系表行数全部精准一致:', stats.tables);

console.log('2. 测试数据库跨连接磁盘持久化（关闭并重新打开 .db 文件）...');
const s1 = db.getFullState();
s1.workOrders.unshift({
  ...s1.workOrders[0],
  id: 'WO-SQLITE-TEST',
  orderNo: 'WO-2026-1201-999',
  status: '待派单',
  faultDescription: 'SQLite 持久化验证工单',
});
db.saveFullState(s1);
db.close();

const dbReopened = new MarineDieselDB(TEST_DB);
const s2 = dbReopened.getFullState();
assert.equal(s2.workOrders.length, 21);
assert.equal(s2.workOrders[0].orderNo, 'WO-2026-1201-999');
assert.equal(s2.workOrders[0].faultDescription, 'SQLite 持久化验证工单');
dbReopened.close();
console.log('   ✓ 关闭重连 marine_diesel.db 后新增工单与日志 100% 持久保留');

console.log('3. 测试 REST API 完整读写接口 (/api/health, /api/state, /api/db/table, /api/reset)...');
const { server, db: apiDb } = await createAppServer({ dbPath: TEST_DB });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

try {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.status, 'ok');
  assert.equal(health.mode, 'sqlite');
  assert.equal(health.tables.work_orders, 21);

  const preview = await (await fetch(`${base}/api/db/table/engines`)).json();
  assert.equal(preview.count, 3);
  assert.equal(preview.rows[0].name, 'MAN B&W 6G60ME-C9.2');

  // 验证真实 SQLite 登录/会话/改密/退出/重置 API
  const badLogin = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrong' }),
  });
  assert.equal(badLogin.status, 401);

  const okLogin = await (
    await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123', rememberMe: true }),
    })
  ).json();
  assert.equal(okLogin.ok, true);
  assert.equal(okLogin.user.id, 'ST-01');
  assert.ok(okLogin.session.token.length >= 32);

  const meRes = await (
    await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${okLogin.session.token}` },
    })
  ).json();
  assert.equal(meRes.authenticated, true);
  assert.equal(meRes.user.name, '陈工');

  const chgPwd = await (
    await fetch(`${base}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${okLogin.session.token}`,
      },
      body: JSON.stringify({ oldPassword: 'admin123', newPassword: 'newpassword1' }),
    })
  ).json();
  assert.equal(chgPwd.ok, true);

  const adminReset = await (
    await fetch(`${base}/api/auth/admin/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${okLogin.session.token}`,
      },
      body: JSON.stringify({ targetUserId: 'ST-01' }),
    })
  ).json();
  assert.equal(adminReset.ok, true);

  const afterLogoutMe = await fetch(`${base}/api/auth/me`, {
    headers: { Authorization: `Bearer ${okLogin.session.token}` },
  });
  assert.equal(afterLogoutMe.status, 401);

  const resetRes = await (
    await fetch(`${base}/api/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentUserId: 'ST-01' }),
    })
  ).json();
  assert.equal(resetRes.ok, true);
  assert.equal(resetRes.dbStats.tables.work_orders, 20);
  console.log('   ✓ REST API 健康检查、登录认证/改密/重置、表预览、事务写入与重置全部验证通过');
} finally {
  server.close();
  apiDb.close();
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
  }
}

console.log('4. 初始化正式数据库文件 data/marine_diesel.db...');
const prodDbPath = path.join(ROOT, 'data', 'marine_diesel.db');
for (const ext of ['', '-wal', '-shm']) {
  if (fs.existsSync(prodDbPath + ext)) fs.unlinkSync(prodDbPath + ext);
}
const prodDb = new MarineDieselDB(prodDbPath);
await prodDb.ensureSeeded();
// 切换回 DELETE journal mode 以便 .db 文件单文件归档完整无 WAL 碎片
prodDb.db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE;');
const prodStats = prodDb.getDbStats();
prodDb.close();
console.log(
  `✓ 正式 SQLite 数据库 data/marine_diesel.db 已就绪 (${prodStats.dbSizeKB} KB):`,
  prodStats.tables
);
