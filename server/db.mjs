import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DB_PATH = path.join(ROOT, 'data', 'marine_diesel.db');

export const ALLOWED_PREVIEW_TABLES = [
  'engines',
  'systems',
  'components',
  'spare_parts',
  'faults',
  'personnel',
  'user_accounts',
  'auth_sessions',
  'login_logs',
  'work_orders',
  'work_order_logs',
  'db_snapshots',
];

function hashPasswordScrypt(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 32).toString('hex');
}

function verifyPasswordScrypt(password, salt, expectedHex) {
  const actual = crypto.scryptSync(String(password), String(salt), 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function getDefaultUsernameForStaff(p) {
  if (p.id === 'ST-01' || p.role === 'admin') return 'admin';
  return p.employeeNo || p.id;
}

function getDefaultPasswordForStaff(p) {
  return p.id === 'ST-01' || p.role === 'admin' ? 'admin123' : '123456';
}

let cachedSeedData = null;

export async function loadAuthoritativeSeed() {
  if (cachedSeedData) return cachedSeedData;

  // 优先读取同源 JSON 快照，若不存在则实时编译 src/data/seedData.ts
  const snapPath = path.join(ROOT, 'seed-data', '06_系统全量初始化快照.json');
  if (fs.existsSync(snapPath)) {
    const parsed = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
    if (
      Array.isArray(parsed.engines) &&
      Array.isArray(parsed.spareCatalog) &&
      parsed.faults?.length >= 100
    ) {
      cachedSeedData = parsed;
      return cachedSeedData;
    }
  }

  const tmpFile = path.join(ROOT, 'server', '.tmp-seed-loader.mjs');
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'src', 'data', 'seedData.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: tmpFile,
  });
  const mod = await import(`${pathToFileURL(tmpFile).href}?t=${Date.now()}`);
  fs.unlinkSync(tmpFile);

  cachedSeedData = {
    schemaVersion: '2.0.0',
    currentUserId: mod.SEED_PERSONNEL[0]?.id || 'ST-01',
    engines: mod.SEED_ENGINES,
    systems: mod.SEED_SYSTEMS,
    components: mod.SEED_COMPONENTS,
    spareCatalog: mod.SEED_SPARE_CATALOG,
    faults: mod.SEED_FAULTS,
    personnel: mod.SEED_PERSONNEL,
    workOrders: mod.SEED_WORK_ORDERS,
    lastModifiedAt: nowTimestamp(),
  };
  return cachedSeedData;
}

export function nowTimestamp() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export class MarineDieselDB {
  constructor(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.versionSnapshots = new Map();
    this.initSchema();
    this.recordCurrentVersionSnapshot();
  }

  nextUniqueVersionTs(prevVersion) {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    const ms = String(d.getMilliseconds()).padStart(3, '0');
    let candidate = `${y}-${m}-${day} ${hh}:${mm}:${ss}.${ms}`;
    if (candidate === prevVersion) {
      candidate = `${candidate}-${Math.random().toString(36).slice(2, 5)}`;
    }
    return candidate;
  }

  recordCurrentVersionSnapshot() {
    try {
      const curr = this.getFullState();
      if (!curr?.lastModifiedAt) return;
      this.versionSnapshots.set(curr.lastModifiedAt, {
        orders: new Map(curr.workOrders.map(w => [w.id, JSON.stringify(w)])),
        faults: JSON.stringify(curr.faults),
      });
      if (this.versionSnapshots.size > 30) {
        const oldestKey = this.versionSnapshots.keys().next().value;
        this.versionSnapshots.delete(oldestKey);
      }
    } catch {
      // ignore during initial empty schema setup
    }
  }

  initSchema() {
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS engines (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        model_series TEXT NOT NULL,
        power_kw REAL NOT NULL,
        rated_rpm REAL NOT NULL,
        cylinders TEXT NOT NULL,
        bore_stroke_mm TEXT NOT NULL,
        vessel_name TEXT NOT NULL,
        cabin_location TEXT NOT NULL,
        serial_no TEXT NOT NULL,
        manufacturer TEXT NOT NULL,
        commission_date TEXT NOT NULL,
        running_hours REAL NOT NULL,
        next_overhaul_hours REAL,
        last_overhaul_date TEXT NOT NULL,
        next_maintenance_date TEXT NOT NULL,
        status TEXT NOT NULL,
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS systems (
        id TEXT PRIMARY KEY,
        engine_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        maintainer_team TEXT NOT NULL,
        inspection_cycle_days INTEGER NOT NULL,
        status TEXT NOT NULL,
        specs TEXT NOT NULL,
        description TEXT NOT NULL,
        FOREIGN KEY (engine_id) REFERENCES engines(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS components (
        id TEXT PRIMARY KEY,
        engine_id TEXT NOT NULL,
        system_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        part_number TEXT NOT NULL,
        material_or_spec TEXT NOT NULL,
        unit_quantity INTEGER NOT NULL DEFAULT 1,
        service_life_hours REAL NOT NULL,
        current_hours REAL NOT NULL,
        criticality TEXT NOT NULL,
        status TEXT NOT NULL,
        recommended_spare_code TEXT NOT NULL,
        description TEXT NOT NULL,
        FOREIGN KEY (engine_id) REFERENCES engines(id) ON DELETE CASCADE,
        FOREIGN KEY (system_id) REFERENCES systems(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS spare_parts (
        part_code TEXT PRIMARY KEY,
        part_name TEXT NOT NULL,
        applicable_engine TEXT NOT NULL,
        spec TEXT NOT NULL,
        stock_quantity INTEGER NOT NULL,
        unit TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS faults (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        engine_id TEXT NOT NULL,
        system_id TEXT NOT NULL,
        component_id TEXT NOT NULL,
        fault_name TEXT NOT NULL,
        fault_level TEXT NOT NULL,
        symptom_summary TEXT NOT NULL,
        possible_causes TEXT NOT NULL,
        troubleshooting_steps TEXT NOT NULL,
        estimated_hours REAL NOT NULL,
        spare_parts_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS personnel (
        id TEXT PRIMARY KEY,
        employee_no TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        role_label TEXT NOT NULL,
        job_title TEXT NOT NULL,
        skill_level TEXT NOT NULL,
        department TEXT NOT NULL,
        phone TEXT NOT NULL,
        specialty TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS work_orders (
        id TEXT PRIMARY KEY,
        order_no TEXT NOT NULL,
        engine_id TEXT NOT NULL,
        system_id TEXT NOT NULL,
        component_id TEXT NOT NULL,
        cylinder_unit TEXT,
        engine_running_hours REAL,
        fault_id TEXT NOT NULL,
        fault_level TEXT NOT NULL,
        spare_parts_hint TEXT NOT NULL,
        spare_parts_json TEXT NOT NULL,
        fault_description TEXT NOT NULL,
        priority TEXT NOT NULL,
        reported_by TEXT NOT NULL,
        created_by_user_id TEXT,
        plan_complete_time TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        assignee_id TEXT,
        assignee_name TEXT,
        assignee_skill_level TEXT,
        dispatched_at TEXT,
        started_at TEXT,
        loto_checklist_json TEXT,
        submitted_for_test_at TEXT,
        accepted_at TEXT,
        repair_record TEXT,
        repair_rounds_json TEXT,
        repair_hours REAL,
        trial_metrics_json TEXT,
        accepted_by_signature TEXT,
        satisfaction_score INTEGER,
        acceptance_comment TEXT,
        reviewed INTEGER NOT NULL DEFAULT 0,
        rollback_count INTEGER NOT NULL DEFAULT 0,
        last_rollback_reason TEXT
      );

      CREATE TABLE IF NOT EXISTS work_order_logs (
        id TEXT PRIMARY KEY,
        work_order_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        timestamp TEXT NOT NULL,
        from_status TEXT NOT NULL,
        to_status TEXT NOT NULL,
        operator_id TEXT NOT NULL,
        operator_name TEXT NOT NULL,
        operator_role TEXT NOT NULL,
        action_label TEXT NOT NULL,
        comment TEXT NOT NULL,
        is_rollback INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (work_order_id) REFERENCES work_orders(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS db_snapshots (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        label TEXT NOT NULL,
        operator_name TEXT NOT NULL,
        summary_json TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_accounts (
        user_id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until TEXT,
        last_login_at TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auth_sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        remember_me INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS login_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        username TEXT NOT NULL,
        user_id TEXT,
        user_name TEXT,
        role_label TEXT,
        success INTEGER NOT NULL,
        message TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_systems_engine ON systems(engine_id);
      CREATE INDEX IF NOT EXISTS idx_components_system ON components(system_id);
      CREATE INDEX IF NOT EXISTS idx_faults_component ON faults(component_id);
      CREATE INDEX IF NOT EXISTS idx_work_orders_status ON work_orders(status);
      CREATE INDEX IF NOT EXISTS idx_work_order_logs_wo ON work_order_logs(work_order_id, seq);
      CREATE INDEX IF NOT EXISTS idx_login_logs_ts ON login_logs(timestamp DESC);
    `);

    // 兼容既有数据库文件的增量字段迁移
    const ensureColumn = (table, colDef) => {
      const colName = colDef.split(/\s+/)[0];
      const existing = this.db.prepare(`PRAGMA table_info(${table})`).all();
      if (!existing.some((c) => c.name === colName)) {
        this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${colDef}`);
      }
    };
    ensureColumn('engines', 'next_overhaul_hours REAL');
    ensureColumn('work_orders', 'cylinder_unit TEXT');
    ensureColumn('work_orders', 'engine_running_hours REAL');
    ensureColumn('work_orders', 'created_by_user_id TEXT');
    ensureColumn('work_orders', 'loto_checklist_json TEXT');
    ensureColumn('work_orders', 'repair_rounds_json TEXT');
    ensureColumn('work_orders', 'trial_metrics_json TEXT');
    ensureColumn('work_orders', 'accepted_by_signature TEXT');
    ensureColumn('faults', 'manual_clauses_json TEXT');
    ensureColumn('work_orders', 'inspection TEXT');
    ensureColumn('work_orders', 'repair_plan_json TEXT');
  }

  ensureAuthAccountsSynced() {
    const staffRows = this.db.prepare('SELECT * FROM personnel').all();
    const checkAcc = this.db.prepare(
      'SELECT user_id FROM user_accounts WHERE user_id = ?'
    );
    const insAcc = this.db.prepare(`
      INSERT INTO user_accounts (
        user_id, username, password_hash, password_salt, failed_attempts, updated_at
      ) VALUES (?, ?, ?, ?, 0, ?)
    `);
    const now = nowTimestamp();
    for (const s of staffRows) {
      if (!checkAcc.get(s.id)) {
        const personObj = { id: s.id, employeeNo: s.employee_no, role: s.role };
        const baseUser = getDefaultUsernameForStaff(personObj);
        // 避免重复 username 冲突
        const existsName = this.db
          .prepare('SELECT user_id FROM user_accounts WHERE LOWER(username) = LOWER(?)')
          .get(baseUser);
        const finalUsername = existsName ? s.employee_no || s.id : baseUser;
        const salt = crypto.randomBytes(16).toString('hex');
        const hash = hashPasswordScrypt(
          getDefaultPasswordForStaff(personObj),
          salt
        );
        insAcc.run(s.id, finalUsername, hash, salt, now);
      }
    }
  }

  async ensureSeeded() {
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM engines').get();
    if (row.cnt === 0) {
      const seed = await loadAuthoritativeSeed();
      this.saveFullState({
        schemaVersion: '2.1.0',
        currentUserId: seed.personnel[0]?.id || 'ST-01',
        engines: seed.engines,
        systems: seed.systems,
        components: seed.components,
        spareCatalog: seed.spareCatalog || [],
        faults: seed.faults,
        personnel: seed.personnel,
        workOrders: seed.workOrders,
        lastModifiedAt: nowTimestamp(),
      });
    }
    this.ensureAuthAccountsSynced();
  }

  saveFullState(state) {
    const prevMeta = this.db
      .prepare("SELECT value FROM app_meta WHERE key = 'lastModifiedAt'")
      .get();
    const now = this.nextUniqueVersionTs(prevMeta?.value);
    this.db.exec('PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;');
    try {
      this.db.exec(`
        DELETE FROM work_order_logs;
        DELETE FROM work_orders;
        DELETE FROM faults;
        DELETE FROM components;
        DELETE FROM systems;
        DELETE FROM engines;
        DELETE FROM spare_parts;
        DELETE FROM personnel;
      `);

      const insMeta = this.db.prepare(
        'INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)'
      );
      insMeta.run('schemaVersion', state.schemaVersion || '2.0.0');
      insMeta.run(
        'currentUserId',
        state.currentUserId || state.personnel?.[0]?.id || 'ST-01'
      );
      insMeta.run('lastModifiedAt', now);

      const insEng = this.db.prepare(`
        INSERT INTO engines (
          id, code, name, model_series, power_kw, rated_rpm, cylinders,
          bore_stroke_mm, vessel_name, cabin_location, serial_no, manufacturer,
          commission_date, running_hours, next_overhaul_hours, last_overhaul_date, next_maintenance_date,
          status, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const e of state.engines || []) {
        insEng.run(
          e.id,
          e.code,
          e.name,
          e.modelSeries || '',
          Number(e.powerKw) || 0,
          Number(e.ratedRpm) || 0,
          e.cylinders || '',
          e.boreStrokeMm || '',
          e.vesselName || '',
          e.cabinLocation || '',
          e.serialNo || '',
          e.manufacturer || '',
          e.commissionDate || '',
          Number(e.runningHours) || 0,
          e.nextOverhaulHours !== undefined ? Number(e.nextOverhaulHours) : null,
          e.lastOverhaulDate || '',
          e.nextMaintenanceDate || '',
          e.status || '运行中',
          e.description || ''
        );
      }

      const insSys = this.db.prepare(`
        INSERT INTO systems (
          id, engine_id, code, name, category, maintainer_team,
          inspection_cycle_days, status, specs, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of state.systems || []) {
        insSys.run(
          s.id,
          s.engineId,
          s.code,
          s.name,
          s.category || '',
          s.maintainerTeam || '',
          Number(s.inspectionCycleDays) || 30,
          s.status || '运行中',
          s.specs || '',
          s.description || ''
        );
      }

      const insCmp = this.db.prepare(`
        INSERT INTO components (
          id, engine_id, system_id, code, name, part_number, material_or_spec,
          unit_quantity, service_life_hours, current_hours, criticality,
          status, recommended_spare_code, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const c of state.components || []) {
        insCmp.run(
          c.id,
          c.engineId,
          c.systemId,
          c.code,
          c.name,
          c.partNumber || '',
          c.materialOrSpec || '',
          Number(c.unitQuantity) || 1,
          Number(c.serviceLifeHours) || 10000,
          Number(c.currentHours) || 0,
          c.criticality || '关键',
          c.status || '运行中',
          c.recommendedSpareCode || '',
          c.description || ''
        );
      }

      const insSpare = this.db.prepare(`
        INSERT INTO spare_parts (
          part_code, part_name, applicable_engine, spec, stock_quantity, unit
        ) VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const sp of state.spareCatalog || []) {
        insSpare.run(
          sp.partCode,
          sp.partName,
          sp.applicableEngine || '三型通用',
          sp.spec || '',
          Number(sp.stockQuantity) || 0,
          sp.unit || '套'
        );
      }

      const insFault = this.db.prepare(`
        INSERT INTO faults (
          id, code, engine_id, system_id, component_id, fault_name, fault_level,
          symptom_summary, possible_causes, troubleshooting_steps, estimated_hours,
          spare_parts_json, manual_clauses_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const f of state.faults || []) {
        insFault.run(
          f.id,
          f.code,
          f.engineId,
          f.systemId,
          f.componentId,
          f.faultName,
          f.faultLevel,
          f.symptomSummary || '',
          f.possibleCauses || '',
          f.troubleshootingSteps || '',
          Number(f.estimatedHours) || 2,
          JSON.stringify(f.spareParts || []),
          f.manualClauses ? JSON.stringify(f.manualClauses) : null
        );
      }

      const insStaff = this.db.prepare(`
        INSERT INTO personnel (
          id, employee_no, name, role, role_label, job_title, skill_level,
          department, phone, specialty, active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const p of state.personnel || []) {
        insStaff.run(
          p.id,
          p.employeeNo,
          p.name,
          p.role,
          p.roleLabel,
          p.jobTitle || p.roleLabel,
          p.skillLevel,
          p.department || '',
          p.phone || '',
          p.specialty || '',
          p.active === false ? 0 : 1
        );
      }

      const insWo = this.db.prepare(`
        INSERT INTO work_orders (
          id, order_no, engine_id, system_id, component_id, cylinder_unit, engine_running_hours,
          fault_id, fault_level,
          spare_parts_hint, spare_parts_json, fault_description, priority,
          reported_by, created_by_user_id, plan_complete_time, status, created_at, updated_at,
          assignee_id, assignee_name, assignee_skill_level, dispatched_at,
          started_at, loto_checklist_json, submitted_for_test_at, accepted_at, repair_record,
          repair_rounds_json, repair_hours, trial_metrics_json, accepted_by_signature, satisfaction_score, acceptance_comment, reviewed,
          rollback_count, last_rollback_reason, inspection, repair_plan_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insLog = this.db.prepare(`
        INSERT INTO work_order_logs (
          id, work_order_id, seq, timestamp, from_status, to_status,
          operator_id, operator_name, operator_role, action_label, comment, is_rollback
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const seenLogIds = new Set();
      for (const w of state.workOrders || []) {
        insWo.run(
          w.id,
          w.orderNo,
          w.engineId,
          w.systemId,
          w.componentId,
          w.cylinderUnit ?? null,
          w.engineRunningHours !== undefined ? Number(w.engineRunningHours) : null,
          w.faultId,
          w.faultLevel,
          w.sparePartsHint || '',
          JSON.stringify(w.spareParts || []),
          w.faultDescription || '',
          w.priority || '一般',
          w.reportedBy || '',
          w.createdByUserId ?? null,
          w.planCompleteTime || '',
          w.status,
          w.createdAt,
          w.updatedAt,
          w.assigneeId ?? null,
          w.assigneeName ?? null,
          w.assigneeSkillLevel ?? null,
          w.dispatchedAt ?? null,
          w.startedAt ?? null,
          w.lotoChecklist ? JSON.stringify(w.lotoChecklist) : null,
          w.submittedForTestAt ?? null,
          w.acceptedAt ?? null,
          w.repairRecord ?? null,
          w.repairRounds ? JSON.stringify(w.repairRounds) : null,
          w.repairHours ?? null,
          w.trialMetrics ? JSON.stringify(w.trialMetrics) : null,
          w.acceptedBySignature ?? null,
          w.satisfactionScore ?? null,
          w.acceptanceComment ?? null,
          w.reviewed ? 1 : 0,
          Number(w.rollbackCount) || 0,
          w.lastRollbackReason ?? null,
          w.inspection ?? null,
          w.repairPlan ? JSON.stringify(w.repairPlan) : null
        );
        (w.logs || []).forEach((log, idx) => {
          let lid = log.id || `LOG-${w.id}-${idx + 1}`;
          if (seenLogIds.has(lid)) {
            lid = `${lid}-${w.id}-${idx + 1}`;
          }
          seenLogIds.add(lid);
          insLog.run(
            lid,
            w.id,
            idx + 1,
            log.timestamp,
            log.fromStatus,
            log.toStatus,
            log.operatorId,
            log.operatorName,
            log.operatorRole,
            log.actionLabel,
            log.comment || '',
            log.isRollback ? 1 : 0
          );
        });
      }

      this.db.exec('COMMIT; PRAGMA foreign_keys = ON;');
      this.ensureAuthAccountsSynced();
      this.recordCurrentVersionSnapshot();
      return { ok: true, lastModifiedAt: now };
    } catch (err) {
      this.db.exec('ROLLBACK; PRAGMA foreign_keys = ON;');
      throw err;
    }
  }

  /**
   * 带乐观并发版本检查与按单三方合并的保存接口：
   * - 若客户端基于最新服务端版本提交：直接落库
   * - 若 A/B 从同一旧版本分别修改了不同工单：自动执行按单三方合并，无损保留双方修改
   * - 若 A/B 同时修改了同一张工单：返回 conflict=true (HTTP 409) 及冲突工单号，杜绝静默覆盖
   */
  saveFullStateWithConcurrency(incomingState, baseLastModifiedAt) {
    const serverState = this.getFullState();
    const serverVersion = serverState.lastModifiedAt;

    if (!baseLastModifiedAt || baseLastModifiedAt === serverVersion) {
      const saved = this.saveFullState(incomingState);
      return { ok: true, merged: false, lastModifiedAt: saved.lastModifiedAt };
    }

    const base = this.versionSnapshots.get(baseLastModifiedAt);
    if (!base) {
      return {
        ok: false,
        conflict: true,
        conflictedOrderNos: [],
        serverState,
        message: '版本基线已过期，服务端数据已被其他终端更新，已刷新至最新版本，请核对后重试。',
      };
    }

    // 旧终端只改工单时，不能用旧故障库覆盖另一终端新录入的手册条款。
    const baseOrdersMap = base.orders;
    const serverFaults = JSON.stringify(serverState.faults);
    const clientFaults = JSON.stringify(incomingState.faults);
    if (serverFaults !== base.faults && clientFaults !== base.faults && clientFaults !== serverFaults) {
      return {
        ok: false, conflict: true, conflictedOrderNos: [], serverState,
        message: '故障库或手册条款已被其他终端修改，请核对最新内容后重试。',
      };
    }
    const serverMap = new Map((serverState.workOrders || []).map((w) => [w.id, w]));
    const incomingMap = new Map((incomingState.workOrders || []).map((w) => [w.id, w]));
    const allIds = new Set([
      ...baseOrdersMap.keys(),
      ...serverMap.keys(),
      ...incomingMap.keys(),
    ]);

    const mergedOrders = [];
    const conflictedOrderNos = [];

    for (const id of allIds) {
      const baseJson = baseOrdersMap.get(id) ?? null;
      const srv = serverMap.get(id);
      const inc = incomingMap.get(id);
      const srvJson = srv ? JSON.stringify(srv) : null;
      const incJson = inc ? JSON.stringify(inc) : null;

      const changedByServer = srvJson !== baseJson;
      const changedByClient = incJson !== baseJson;

      if (changedByServer && changedByClient && srvJson !== incJson) {
        conflictedOrderNos.push(inc?.orderNo || srv?.orderNo || id);
        continue;
      }

      if (changedByClient) {
        if (inc) mergedOrders.push(inc);
      } else if (changedByServer) {
        if (srv) mergedOrders.push(srv);
      } else if (srv) {
        mergedOrders.push(srv);
      }
    }

    if (conflictedOrderNos.length > 0) {
      return {
        ok: false,
        conflict: true,
        conflictedOrderNos,
        serverState,
        message: `检测到同单并发冲突：工单 ${conflictedOrderNos.join('、')} 已被其他终端更新，已拦截覆盖并拉取最新数据。`,
      };
    }

    const mergedState = {
      ...serverState,
      ...incomingState,
      faults: clientFaults === base.faults ? serverState.faults : incomingState.faults,
      workOrders: mergedOrders,
    };
    const saved = this.saveFullState(mergedState);
    return {
      ok: true,
      merged: true,
      lastModifiedAt: saved.lastModifiedAt,
      state: this.getFullState(),
    };
  }

  /**
   * SQLite WAL 模式下的一致性备份导出：
   * 使用 SQLite 原生 VACUUM INTO 输出原子、自包含、已完全检查点的 .db 副本，
   * 确保在独立目录打开该副本时 100% 完整包含全部表与最新一笔写入。
   */
  createConsistentBackupBuffer() {
    const tmpBackupPath = path.join(
      path.dirname(this.dbPath),
      `.consistent_backup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.db`
    );
    try {
      const escaped = tmpBackupPath.replace(/'/g, "''");
      this.db.exec(`VACUUM INTO '${escaped}'`);
      return fs.readFileSync(tmpBackupPath);
    } finally {
      try {
        if (fs.existsSync(tmpBackupPath)) fs.unlinkSync(tmpBackupPath);
      } catch {
        // ignore
      }
    }
  }

  getFullState() {
    const metaRows = this.db.prepare('SELECT key, value FROM app_meta').all();
    const meta = Object.fromEntries(metaRows.map((r) => [r.key, r.value]));

    const engines = this.db
      .prepare('SELECT * FROM engines ORDER BY rowid ASC')
      .all()
      .map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        modelSeries: r.model_series,
        powerKw: r.power_kw,
        ratedRpm: r.rated_rpm,
        cylinders: r.cylinders,
        boreStrokeMm: r.bore_stroke_mm,
        vesselName: r.vessel_name,
        cabinLocation: r.cabin_location,
        serialNo: r.serial_no,
        manufacturer: r.manufacturer,
        commissionDate: r.commission_date,
        runningHours: r.running_hours,
        ...(r.next_overhaul_hours !== null && r.next_overhaul_hours !== undefined
          ? { nextOverhaulHours: r.next_overhaul_hours }
          : {}),
        lastOverhaulDate: r.last_overhaul_date,
        nextMaintenanceDate: r.next_maintenance_date,
        status: r.status,
        description: r.description,
      }));

    const systems = this.db
      .prepare('SELECT * FROM systems ORDER BY rowid ASC')
      .all()
      .map((r) => ({
        id: r.id,
        engineId: r.engine_id,
        code: r.code,
        name: r.name,
        category: r.category,
        maintainerTeam: r.maintainer_team,
        inspectionCycleDays: r.inspection_cycle_days,
        status: r.status,
        specs: r.specs,
        description: r.description,
      }));

    const components = this.db
      .prepare('SELECT * FROM components ORDER BY rowid ASC')
      .all()
      .map((r) => ({
        id: r.id,
        engineId: r.engine_id,
        systemId: r.system_id,
        code: r.code,
        name: r.name,
        partNumber: r.part_number,
        materialOrSpec: r.material_or_spec,
        unitQuantity: r.unit_quantity,
        serviceLifeHours: r.service_life_hours,
        currentHours: r.current_hours,
        criticality: r.criticality,
        status: r.status,
        recommendedSpareCode: r.recommended_spare_code,
        description: r.description,
      }));

    const spareCatalog = this.db
      .prepare('SELECT * FROM spare_parts ORDER BY rowid ASC')
      .all()
      .map((r) => ({
        partCode: r.part_code,
        partName: r.part_name,
        applicableEngine: r.applicable_engine,
        spec: r.spec,
        stockQuantity: r.stock_quantity,
        unit: r.unit,
      }));

    const faults = this.db
      .prepare('SELECT * FROM faults ORDER BY rowid ASC')
      .all()
      .map((r) => ({
        id: r.id,
        code: r.code,
        engineId: r.engine_id,
        systemId: r.system_id,
        componentId: r.component_id,
        faultName: r.fault_name,
        faultLevel: r.fault_level,
        symptomSummary: r.symptom_summary,
        possibleCauses: r.possible_causes,
        troubleshootingSteps: r.troubleshooting_steps,
        estimatedHours: r.estimated_hours,
        spareParts: JSON.parse(r.spare_parts_json || '[]'),
        ...(r.manual_clauses_json ? { manualClauses: JSON.parse(r.manual_clauses_json) } : {}),
      }));

    const personnel = this.db
      .prepare('SELECT * FROM personnel ORDER BY rowid ASC')
      .all()
      .map((r) => ({
        id: r.id,
        employeeNo: r.employee_no,
        name: r.name,
        role: r.role,
        roleLabel: r.role_label,
        jobTitle: r.job_title,
        skillLevel: r.skill_level,
        department: r.department,
        phone: r.phone,
        specialty: r.specialty,
        active: Boolean(r.active),
      }));

    const logsRows = this.db
      .prepare('SELECT * FROM work_order_logs ORDER BY work_order_id, seq ASC')
      .all();
    const logsByWo = new Map();
    for (const lr of logsRows) {
      if (!logsByWo.has(lr.work_order_id)) logsByWo.set(lr.work_order_id, []);
      logsByWo.get(lr.work_order_id).push({
        id: lr.id,
        timestamp: lr.timestamp,
        fromStatus: lr.from_status,
        toStatus: lr.to_status,
        operatorId: lr.operator_id,
        operatorName: lr.operator_name,
        operatorRole: lr.operator_role,
        actionLabel: lr.action_label,
        comment: lr.comment,
        ...(lr.is_rollback ? { isRollback: true } : {}),
      });
    }

    const workOrders = this.db
      .prepare('SELECT * FROM work_orders ORDER BY rowid ASC')
      .all()
      .map((r) => ({
        id: r.id,
        orderNo: r.order_no,
        engineId: r.engine_id,
        systemId: r.system_id,
        componentId: r.component_id,
        ...(r.cylinder_unit ? { cylinderUnit: r.cylinder_unit } : {}),
        ...(r.engine_running_hours !== null && r.engine_running_hours !== undefined
          ? { engineRunningHours: r.engine_running_hours }
          : {}),
        faultId: r.fault_id,
        faultLevel: r.fault_level,
        sparePartsHint: r.spare_parts_hint,
        spareParts: JSON.parse(r.spare_parts_json || '[]'),
        faultDescription: r.fault_description,
        priority: r.priority,
        reportedBy: r.reported_by,
        ...(r.created_by_user_id ? { createdByUserId: r.created_by_user_id } : {}),
        planCompleteTime: r.plan_complete_time,
        status: r.status,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        ...(r.assignee_id ? { assigneeId: r.assignee_id } : {}),
        ...(r.assignee_name ? { assigneeName: r.assignee_name } : {}),
        ...(r.assignee_skill_level
          ? { assigneeSkillLevel: r.assignee_skill_level }
          : {}),
        ...(r.dispatched_at ? { dispatchedAt: r.dispatched_at } : {}),
        ...(r.started_at ? { startedAt: r.started_at } : {}),
        ...(r.loto_checklist_json
          ? { lotoChecklist: JSON.parse(r.loto_checklist_json) }
          : {}),
        ...(r.submitted_for_test_at
          ? { submittedForTestAt: r.submitted_for_test_at }
          : {}),
        ...(r.accepted_at ? { acceptedAt: r.accepted_at } : {}),
        ...(r.repair_record ? { repairRecord: r.repair_record } : {}),
        ...(r.repair_rounds_json
          ? { repairRounds: JSON.parse(r.repair_rounds_json) }
          : {}),
        ...(r.repair_hours !== null && r.repair_hours !== undefined
          ? { repairHours: r.repair_hours }
          : {}),
        ...(r.trial_metrics_json
          ? { trialMetrics: JSON.parse(r.trial_metrics_json) }
          : {}),
        ...(r.accepted_by_signature
          ? { acceptedBySignature: r.accepted_by_signature }
          : {}),
        ...(r.satisfaction_score !== null && r.satisfaction_score !== undefined
          ? { satisfactionScore: r.satisfaction_score }
          : {}),
        ...(r.acceptance_comment
          ? { acceptanceComment: r.acceptance_comment }
          : {}),
        ...(r.reviewed ? { reviewed: true } : {}),
        rollbackCount: r.rollback_count || 0,
        ...(r.last_rollback_reason
          ? { lastRollbackReason: r.last_rollback_reason }
          : {}),
        ...(r.inspection ? { inspection: r.inspection } : {}),
        ...(r.repair_plan_json ? { repairPlan: JSON.parse(r.repair_plan_json) } : {}),
        logs: logsByWo.get(r.id) || [],
      }));

    return {
      schemaVersion: meta.schemaVersion || '2.0.0',
      currentUserId: meta.currentUserId || personnel[0]?.id || 'ST-01',
      engines,
      systems,
      components,
      spareCatalog,
      faults,
      personnel,
      workOrders,
      lastModifiedAt: meta.lastModifiedAt || nowTimestamp(),
    };
  }

  getSnapshots() {
    return this.db
      .prepare('SELECT * FROM db_snapshots ORDER BY rowid DESC LIMIT 10')
      .all()
      .map((r) => ({
        id: r.id,
        createdAt: r.created_at,
        label: r.label,
        operatorName: r.operator_name,
        summary: JSON.parse(r.summary_json),
        payload: JSON.parse(r.payload_json),
      }));
  }

  saveSnapshot(record) {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO db_snapshots (id, created_at, label, operator_name, summary_json, payload_json)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.createdAt,
        record.label,
        record.operatorName,
        JSON.stringify(record.summary),
        JSON.stringify(record.payload)
      );
  }

  deleteSnapshot(id) {
    this.db.prepare('DELETE FROM db_snapshots WHERE id = ?').run(id);
  }

  clearWorkOrders() {
    const now = nowTimestamp();
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db.exec('DELETE FROM work_order_logs; DELETE FROM work_orders;');
      this.db
        .prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)')
        .run('lastModifiedAt', now);
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
    return now;
  }

  async resetToSeed(keepCurrentUserId) {
    const seed = await loadAuthoritativeSeed();
    const state = {
      schemaVersion: '2.0.0',
      currentUserId:
        keepCurrentUserId || seed.personnel[0]?.id || 'ST-01',
      engines: seed.engines,
      systems: seed.systems,
      components: seed.components,
      spareCatalog: seed.spareCatalog || [],
      faults: seed.faults,
      personnel: seed.personnel,
      workOrders: seed.workOrders,
      lastModifiedAt: nowTimestamp(),
    };
    this.saveFullState(state);
    return state;
  }

  getDbStats() {
    const tables = {};
    for (const tbl of ALLOWED_PREVIEW_TABLES) {
      const row = this.db.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).get();
      tables[tbl] = row.cnt;
    }
    let dbSizeKB = 0;
    if (this.dbPath !== ':memory:' && fs.existsSync(this.dbPath)) {
      dbSizeKB = Number((fs.statSync(this.dbPath).size / 1024).toFixed(1));
    }
    return {
      mode: 'sqlite',
      database: 'SQLite 3 (Node.js 原生持久化关系数据库)',
      dbPath: this.dbPath,
      dbSizeKB,
      tables,
      lastSyncedAt: nowTimestamp(),
    };
  }

  recordLoginLog({ username, userId, userName, roleLabel, success, message }) {
    const entry = {
      id: `AUTHLOG-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: nowTimestamp(),
      username: username || '(空)',
      userId: userId || null,
      userName: userName || null,
      roleLabel: roleLabel || null,
      success: success ? 1 : 0,
      message,
    };
    this.db
      .prepare(
        `INSERT INTO login_logs (id, timestamp, username, user_id, user_name, role_label, success, message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.id,
        entry.timestamp,
        entry.username,
        entry.userId,
        entry.userName,
        entry.roleLabel,
        entry.success,
        entry.message
      );
    return {
      id: entry.id,
      timestamp: entry.timestamp,
      username: entry.username,
      userId: entry.userId || undefined,
      userName: entry.userName || undefined,
      roleLabel: entry.roleLabel || undefined,
      success: Boolean(entry.success),
      message: entry.message,
    };
  }

  getLoginLogs(limit = 50) {
    return this.db
      .prepare('SELECT * FROM login_logs ORDER BY rowid DESC LIMIT ?')
      .all(limit)
      .map((r) => ({
        id: r.id,
        timestamp: r.timestamp,
        username: r.username,
        userId: r.user_id || undefined,
        userName: r.user_name || undefined,
        roleLabel: r.role_label || undefined,
        success: Boolean(r.success),
        message: r.message,
      }));
  }

  getAccountsMeta() {
    return this.db
      .prepare(
        'SELECT user_id, username, last_login_at, failed_attempts, locked_until FROM user_accounts'
      )
      .all()
      .map((r) => ({
        userId: r.user_id,
        username: r.username,
        lastLoginAt: r.last_login_at || undefined,
        failedAttempts: r.failed_attempts || 0,
        lockedUntil: r.locked_until || undefined,
      }));
  }

  authenticateUser(identifier, password, rememberMe = true) {
    this.ensureAuthAccountsSynced();
    const kw = String(identifier || '').trim();
    if (!kw || !password) {
      return { ok: false, message: '请输入登录账号与密码。' };
    }

    // 支持按 username(如 admin)、工号(ST-02)、姓名(李工) 匹配
    const row = this.db
      .prepare(
        `SELECT p.*, a.username, a.password_hash, a.password_salt, a.failed_attempts, a.locked_until
         FROM personnel p
         JOIN user_accounts a ON a.user_id = p.id
         WHERE LOWER(a.username) = LOWER(?) OR LOWER(p.employee_no) = LOWER(?) OR LOWER(p.name) = LOWER(?)
         LIMIT 1`
      )
      .get(kw, kw, kw);

    if (!row) {
      this.recordLoginLog({
        username: kw,
        success: false,
        message: '账号不存在（未匹配工号/姓名/快捷账号）',
      });
      return {
        ok: false,
        message: '账号不存在，请核对工号（如 ST-02）、姓名或快捷账号（如 admin）。',
      };
    }

    if (!row.active) {
      this.recordLoginLog({
        username: kw,
        userId: row.id,
        userName: row.name,
        roleLabel: row.role_label,
        success: false,
        message: '账号已被系统管理员停用，拒绝登录',
      });
      return {
        ok: false,
        message: `账号【${row.name}】已被系统管理员停用，请联系管理员启用后再登录。`,
      };
    }

    if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
      const remainSec = Math.ceil(
        (new Date(row.locked_until).getTime() - Date.now()) / 1000
      );
      this.recordLoginLog({
        username: kw,
        userId: row.id,
        userName: row.name,
        roleLabel: row.role_label,
        success: false,
        message: `账号处于安全锁定中（剩余 ${remainSec} 秒）`,
      });
      return {
        ok: false,
        message: `密码连续错误过多，账号已临时锁定，请 ${remainSec} 秒后再试或联系管理员重置密码。`,
      };
    }

    const valid = verifyPasswordScrypt(
      password,
      row.password_salt,
      row.password_hash
    );

    if (!valid) {
      const nextFails = (row.failed_attempts || 0) + 1;
      const shouldLock = nextFails >= 5;
      const lockUntil = shouldLock
        ? new Date(Date.now() + 2 * 60 * 1000).toISOString()
        : null;
      this.db
        .prepare(
          'UPDATE user_accounts SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE user_id = ?'
        )
        .run(nextFails, lockUntil, nowTimestamp(), row.id);

      const msg = shouldLock
        ? '密码连续错误 5 次，账号已安全锁定 2 分钟。'
        : `密码错误（已输错 ${nextFails}/5 次，默认管理员 admin123，员工 123456）。`;

      this.recordLoginLog({
        username: kw,
        userId: row.id,
        userName: row.name,
        roleLabel: row.role_label,
        success: false,
        message: msg,
      });
      return { ok: false, message: msg };
    }

    // 登录成功：清空失败计数、创建高熵会话 Token 写入 auth_sessions
    const now = nowTimestamp();
    const token = crypto.randomBytes(32).toString('hex');
    const ttlMs = (rememberMe ? 7 * 24 : 24) * 3600 * 1000;
    const expiresAt = new Date(Date.now() + ttlMs).toISOString();

    this.db
      .prepare(
        'UPDATE user_accounts SET failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE user_id = ?'
      )
      .run(now, now, row.id);

    this.db
      .prepare(
        `INSERT INTO auth_sessions (token, user_id, username, role, created_at, expires_at, remember_me)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(token, row.id, row.username, row.role, now, expiresAt, rememberMe ? 1 : 0);

    this.db
      .prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)')
      .run('currentUserId', row.id);

    this.recordLoginLog({
      username: row.username,
      userId: row.id,
      userName: row.name,
      roleLabel: row.role_label,
      success: true,
      message: `SQLite 身份认证成功（${rememberMe ? '7天记住登录' : '单次会话'}）`,
    });

    const user = {
      id: row.id,
      employeeNo: row.employee_no,
      name: row.name,
      role: row.role,
      roleLabel: row.role_label,
      jobTitle: row.job_title,
      skillLevel: row.skill_level,
      department: row.department,
      phone: row.phone,
      specialty: row.specialty,
      active: Boolean(row.active),
    };

    const session = {
      token,
      userId: row.id,
      username: row.username,
      expiresAt,
      rememberMe: Boolean(rememberMe),
      authSource: 'sqlite',
    };

    return { ok: true, user, session };
  }

  validateSession(token) {
    if (!token) return null;
    const row = this.db
      .prepare(
        `SELECT s.token, s.username, s.expires_at, s.remember_me, p.*
         FROM auth_sessions s
         JOIN personnel p ON p.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token);

    if (!row) return null;
    if (!row.active || new Date(row.expires_at).getTime() < Date.now()) {
      this.db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
      return null;
    }

    return {
      user: {
        id: row.id,
        employeeNo: row.employee_no,
        name: row.name,
        role: row.role,
        roleLabel: row.role_label,
        jobTitle: row.job_title,
        skillLevel: row.skill_level,
        department: row.department,
        phone: row.phone,
        specialty: row.specialty,
        active: Boolean(row.active),
      },
      session: {
        token: row.token,
        userId: row.id,
        username: row.username,
        expiresAt: row.expires_at,
        rememberMe: Boolean(row.remember_me),
        authSource: 'sqlite',
      },
    };
  }

  logoutSession(token) {
    const info = this.validateSession(token);
    if (token) {
      this.db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
    }
    if (info) {
      this.recordLoginLog({
        username: info.session.username,
        userId: info.user.id,
        userName: info.user.name,
        roleLabel: info.user.roleLabel,
        success: true,
        message: '主动安全退出登录并注销服务端会话',
      });
    }
  }

  changeUserPassword(userId, oldPassword, newPassword) {
    if (!newPassword || String(newPassword).length < 6) {
      return { ok: false, message: '新密码长度不能少于 6 位。' };
    }
    const acc = this.db
      .prepare(
        `SELECT a.*, p.name, p.role_label FROM user_accounts a
         JOIN personnel p ON p.id = a.user_id WHERE a.user_id = ?`
      )
      .get(userId);
    if (!acc) return { ok: false, message: '账号不存在。' };

    if (!verifyPasswordScrypt(oldPassword, acc.password_salt, acc.password_hash)) {
      return { ok: false, message: '当前原密码输入不正确。' };
    }

    const newSalt = crypto.randomBytes(16).toString('hex');
    const newHash = hashPasswordScrypt(newPassword, newSalt);
    this.db
      .prepare(
        'UPDATE user_accounts SET password_hash = ?, password_salt = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE user_id = ?'
      )
      .run(newHash, newSalt, nowTimestamp(), userId);

    this.recordLoginLog({
      username: acc.username,
      userId,
      userName: acc.name,
      roleLabel: acc.role_label,
      success: true,
      message: '用户自助修改登录密码（已加盐哈希更新至 SQLite）',
    });
    return { ok: true, message: '密码已成功更新至 SQLite 数据库！' };
  }

  adminResetPassword(targetUserId, operatorName) {
    const p = this.db
      .prepare('SELECT * FROM personnel WHERE id = ?')
      .get(targetUserId);
    if (!p) return { ok: false, message: '未找到目标人员账号。' };

    const defaultPwd = getDefaultPasswordForStaff({
      id: p.id,
      employeeNo: p.employee_no,
      role: p.role,
    });
    const newSalt = crypto.randomBytes(16).toString('hex');
    const newHash = hashPasswordScrypt(defaultPwd, newSalt);
    this.db
      .prepare(
        'UPDATE user_accounts SET password_hash = ?, password_salt = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE user_id = ?'
      )
      .run(newHash, newSalt, nowTimestamp(), targetUserId);
    this.db
      .prepare('DELETE FROM auth_sessions WHERE user_id = ?')
      .run(targetUserId);

    this.recordLoginLog({
      username: p.employee_no,
      userId: p.id,
      userName: p.name,
      roleLabel: p.role_label,
      success: true,
      message: `管理员【${operatorName}】重置密码为默认密码并解除锁定`,
    });
    return {
      ok: true,
      message: `已将【${p.name}】密码重置为默认密码：${defaultPwd}`,
    };
  }

  previewTable(tableName, limit = 50) {
    if (!ALLOWED_PREVIEW_TABLES.includes(tableName)) {
      throw new Error(`不允许查询的数据表：${tableName}`);
    }
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    const rows = this.db
      .prepare(`SELECT * FROM ${tableName} LIMIT ?`)
      .all(safeLimit);
    // 检视 user_accounts / auth_sessions 时对敏感凭据脱敏展示
    return rows.map((r) => {
      const obj = { ...r };
      if (tableName === 'user_accounts') {
        if (obj.password_hash) obj.password_hash = `${String(obj.password_hash).slice(0, 14)}…(scrypt脱敏)`;
        if (obj.password_salt) obj.password_salt = `${String(obj.password_salt).slice(0, 8)}…`;
      }
      if (tableName === 'auth_sessions' && obj.token) {
        obj.token = `${String(obj.token).slice(0, 12)}…(会话令牌)`;
      }
      return obj;
    });
  }

  close() {
    this.db.close();
  }
}
