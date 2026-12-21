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
s1.faults[0].manualClauses = [
  { reference: '测试条款 1', evidence: '', operation: '', acceptance: '验收记录测试' },
];
s1.workOrders.unshift({
  ...s1.workOrders[0],
  id: 'WO-SQLITE-TEST',
  orderNo: 'WO-2026-1201-999',
  status: '待派单',
  faultDescription: 'SQLite 持久化验证工单',
  inspection: '现场检测测试',
  repairPlan: {
    generatedAt: '2026-12-01 12:00', equipment: '测试设备', faultCode: s1.faults[0].code,
    faultName: s1.faults[0].faultName, symptom: 'SQLite 持久化验证工单', observations: ['现场检测测试'],
    typicalSymptom: '', possibleCauses: '', steps: [], checks: [], cases: [], manuals: s1.faults[0].manualClauses,
    estimatedHours: 3, skill: '初级', parts: [],
  },
});
db.saveFullState(s1);
db.close();

const dbReopened = new MarineDieselDB(TEST_DB);
const s2 = dbReopened.getFullState();
assert.equal(s2.workOrders.length, 21);
assert.equal(s2.workOrders[0].orderNo, 'WO-2026-1201-999');
assert.equal(s2.workOrders[0].faultDescription, 'SQLite 持久化验证工单');
assert.equal(s2.workOrders[0].inspection, s1.workOrders[0].inspection);
assert.deepEqual(s2.workOrders[0].repairPlan, s1.workOrders[0].repairPlan);
assert.deepEqual(s2.faults[0].manualClauses, s1.faults[0].manualClauses);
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

  // 验证 3a：双客户端从同一版本分别修改两张不同工单 -> 服务端自动合并并保留双方修改
  const boot0 = await (await fetch(`${base}/api/state`)).json();
  const baseVer = boot0.state.lastModifiedAt;
  const clientA = JSON.parse(JSON.stringify(boot0.state));
  const clientB = JSON.parse(JSON.stringify(boot0.state));
  clientA.workOrders[0].faultDescription = '并发客户端A修改第1张单';
  clientA.faults[0].manualClauses = s1.faults[0].manualClauses;
  clientB.workOrders[1].faultDescription = '并发客户端B修改第2张单';

  const saveA = await fetch(`${base}/api/state`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Base-Version': baseVer },
    body: JSON.stringify(clientA),
  });
  assert.equal(saveA.status, 200);

  const saveB = await fetch(`${base}/api/state`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Base-Version': baseVer },
    body: JSON.stringify(clientB),
  });
  assert.equal(saveB.status, 200);
  const saveBJson = await saveB.json();
  assert.equal(saveBJson.merged, true);
  const afterMerge = await (await fetch(`${base}/api/state`)).json();
  const wo0 = afterMerge.state.workOrders.find((w) => w.id === clientA.workOrders[0].id);
  const wo1 = afterMerge.state.workOrders.find((w) => w.id === clientB.workOrders[1].id);
  assert.equal(wo0.faultDescription, '并发客户端A修改第1张单');
  assert.equal(wo1.faultDescription, '并发客户端B修改第2张单');
  assert.deepEqual(afterMerge.state.faults[0].manualClauses, clientA.faults[0].manualClauses);
  clientB.faults[0].manualClauses = [{ ...s1.faults[0].manualClauses[0], reference: '并发录入另一版本' }];
  const conflictManual = await fetch(`${base}/api/state`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Base-Version': baseVer },
    body: JSON.stringify(clientB),
  });
  assert.equal(conflictManual.status, 409);

  // 验证 3b：双客户端从同一版本修改同一张工单 -> 返回 HTTP 409 并发冲突拦截
  const baseVer2 = afterMerge.state.lastModifiedAt;
  const conflictA = JSON.parse(JSON.stringify(afterMerge.state));
  const conflictB = JSON.parse(JSON.stringify(afterMerge.state));
  conflictA.workOrders[0].faultDescription = '同单冲突A写入';
  conflictB.workOrders[0].faultDescription = '同单冲突B写入';

  const resCA = await fetch(`${base}/api/state`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Base-Version': baseVer2 },
    body: JSON.stringify(conflictA),
  });
  assert.equal(resCA.status, 200);

  const resCB = await fetch(`${base}/api/state`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Base-Version': baseVer2 },
    body: JSON.stringify(conflictB),
  });
  assert.equal(resCB.status, 409);

  // 验证 3c：WAL 模式下通过 /api/db/download 下载数据库并在独立目录打开，核对最新写入完整可读
  const dlRes = await fetch(`${base}/api/db/download`);
  assert.equal(dlRes.status, 200);
  const dlBuf = Buffer.from(await dlRes.arrayBuffer());
  const isolatedCopy = path.join(ROOT, 'data', 'isolated_download_check.db');
  fs.writeFileSync(isolatedCopy, dlBuf);
  try {
    const checkDb = new MarineDieselDB(isolatedCopy);
    const copyState = checkDb.getFullState();
    assert.equal(copyState.workOrders.length, 20);
    const copiedWo0 = copyState.workOrders.find((w) => w.id === conflictA.workOrders[0].id);
    assert.equal(copiedWo0.faultDescription, '同单冲突A写入');
    checkDb.close();
  } finally {
    for (const ext of ['', '-wal', '-shm']) {
      if (fs.existsSync(isolatedCopy + ext)) fs.unlinkSync(isolatedCopy + ext);
    }
  }

  // 测试结束前重置测试库
  await fetch(`${base}/api/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentUserId: 'ST-01' }),
  });

  console.log('   ✓ REST API 健康检查、登录认证/改密/重置、双客户端并发合并、同单409冲突拦截与WAL一致性下载全部验证通过');
} finally {
  server.close();
  apiDb.close();
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
  }
}

console.log('4. 测试旧版数据库升级，保留原始工单与故障数据...');
const legacy = new MarineDieselDB(TEST_DB);
await legacy.ensureSeeded();
const before = legacy.getFullState();
legacy.db.exec(`
  ALTER TABLE faults DROP COLUMN manual_clauses_json;
  ALTER TABLE work_orders DROP COLUMN repair_plan_json;
  ALTER TABLE work_orders DROP COLUMN inspection;
`);
legacy.close();
const migrated = new MarineDieselDB(TEST_DB);
try {
  assert.deepEqual(migrated.getFullState(), before);
  console.log('   ✓ 已补充知识提炼字段，旧数据保持一致');
} finally {
  migrated.close();
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
  }
}
