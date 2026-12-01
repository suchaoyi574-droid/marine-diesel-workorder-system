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
  'work_orders',
  'work_order_logs',
  'db_snapshots',
];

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
    this.initSchema();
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
        fault_id TEXT NOT NULL,
        fault_level TEXT NOT NULL,
        spare_parts_hint TEXT NOT NULL,
        spare_parts_json TEXT NOT NULL,
        fault_description TEXT NOT NULL,
        priority TEXT NOT NULL,
        reported_by TEXT NOT NULL,
        plan_complete_time TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        assignee_id TEXT,
        assignee_name TEXT,
        assignee_skill_level TEXT,
        dispatched_at TEXT,
        started_at TEXT,
        submitted_for_test_at TEXT,
        accepted_at TEXT,
        repair_record TEXT,
        repair_hours REAL,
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

      CREATE INDEX IF NOT EXISTS idx_systems_engine ON systems(engine_id);
      CREATE INDEX IF NOT EXISTS idx_components_system ON components(system_id);
      CREATE INDEX IF NOT EXISTS idx_faults_component ON faults(component_id);
      CREATE INDEX IF NOT EXISTS idx_work_orders_status ON work_orders(status);
      CREATE INDEX IF NOT EXISTS idx_work_order_logs_wo ON work_order_logs(work_order_id, seq);
    `);
  }

  async ensureSeeded() {
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM engines').get();
    if (row.cnt === 0) {
      const seed = await loadAuthoritativeSeed();
      this.saveFullState({
        schemaVersion: '2.0.0',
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
  }

  saveFullState(state) {
    const now = state.lastModifiedAt || nowTimestamp();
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
          commission_date, running_hours, last_overhaul_date, next_maintenance_date,
          status, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          spare_parts_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          JSON.stringify(f.spareParts || [])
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
          id, order_no, engine_id, system_id, component_id, fault_id, fault_level,
          spare_parts_hint, spare_parts_json, fault_description, priority,
          reported_by, plan_complete_time, status, created_at, updated_at,
          assignee_id, assignee_name, assignee_skill_level, dispatched_at,
          started_at, submitted_for_test_at, accepted_at, repair_record,
          repair_hours, satisfaction_score, acceptance_comment, reviewed,
          rollback_count, last_rollback_reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          w.faultId,
          w.faultLevel,
          w.sparePartsHint || '',
          JSON.stringify(w.spareParts || []),
          w.faultDescription || '',
          w.priority || '一般',
          w.reportedBy || '',
          w.planCompleteTime || '',
          w.status,
          w.createdAt,
          w.updatedAt,
          w.assigneeId ?? null,
          w.assigneeName ?? null,
          w.assigneeSkillLevel ?? null,
          w.dispatchedAt ?? null,
          w.startedAt ?? null,
          w.submittedForTestAt ?? null,
          w.acceptedAt ?? null,
          w.repairRecord ?? null,
          w.repairHours ?? null,
          w.satisfactionScore ?? null,
          w.acceptanceComment ?? null,
          w.reviewed ? 1 : 0,
          Number(w.rollbackCount) || 0,
          w.lastRollbackReason ?? null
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
      return { ok: true, lastModifiedAt: now };
    } catch (err) {
      this.db.exec('ROLLBACK; PRAGMA foreign_keys = ON;');
      throw err;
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
        faultId: r.fault_id,
        faultLevel: r.fault_level,
        sparePartsHint: r.spare_parts_hint,
        spareParts: JSON.parse(r.spare_parts_json || '[]'),
        faultDescription: r.fault_description,
        priority: r.priority,
        reportedBy: r.reported_by,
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
        ...(r.submitted_for_test_at
          ? { submittedForTestAt: r.submitted_for_test_at }
          : {}),
        ...(r.accepted_at ? { acceptedAt: r.accepted_at } : {}),
        ...(r.repair_record ? { repairRecord: r.repair_record } : {}),
        ...(r.repair_hours !== null && r.repair_hours !== undefined
          ? { repairHours: r.repair_hours }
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

  previewTable(tableName, limit = 50) {
    if (!ALLOWED_PREVIEW_TABLES.includes(tableName)) {
      throw new Error(`不允许查询的数据表：${tableName}`);
    }
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    const rows = this.db
      .prepare(`SELECT * FROM ${tableName} LIMIT ?`)
      .all(safeLimit);
    return rows.map((r) => ({ ...r }));
  }

  close() {
    this.db.close();
  }
}
