import { beforeEach, describe, expect, it } from 'vitest';
import {
  SEED_COMPONENTS,
  SEED_ENGINES,
  SEED_FAULTS,
  SEED_PERSONNEL,
  SEED_SYSTEMS,
  SEED_WORK_ORDERS,
} from '../data/seedData';
import {
  applyStatusTransition,
  canPersonnelHandleFault,
  getEligibleDispatchPersonnel,
  validateStatusTransition,
} from '../utils/stateMachine';
import { canAccessMenu, hasPermission } from '../utils/rbac';
import { computeDashboardKPIs } from '../utils/kpi';
import {
  UTF8_BOM,
  decodeBufferSmart,
  exportEquipmentTreeToCsv,
  exportFaultsToCsv,
  exportPersonnelToCsv,
  exportWorkOrdersToCsv,
  importFaultsFromCsv,
  importPersonnelFromCsv,
  importWorkOrdersFromCsv,
  parseCsvText,
  validateBackupJson,
} from '../utils/csvHelper';
import {
  APP_STORAGE_KEY,
  buildBackupPayload,
  createSeedAppState,
  loadPersistedState,
  savePersistedState,
} from '../utils/storage';
import type { WorkOrder, WorkOrderStatus } from '../types';

describe('船用柴油机维修工单系统 F1-F9 全流程自动化验收测试', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
        setItem: (key: string, val: string) => {
          store.set(key, String(val));
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
        clear: () => {
          store.clear();
        },
      },
    });
  });

  // ================= F1: 设备管理 =================
  describe('F1 设备管理：三型机台账与整机→一级系统→二级部件三级结构完整性', () => {
    it('应包含三型船用柴油机整机台账、15个一级系统与45个二级部件且树路径完整闭合', () => {
      expect(SEED_ENGINES).toHaveLength(3);
      expect(SEED_SYSTEMS).toHaveLength(15);
      expect(SEED_COMPONENTS).toHaveLength(45);

      const engineIds = new Set(SEED_ENGINES.map((e) => e.id));
      const systemMap = new Map(SEED_SYSTEMS.map((s) => [s.id, s]));

      for (const sys of SEED_SYSTEMS) {
        expect(engineIds.has(sys.engineId)).toBe(true);
      }
      for (const cmp of SEED_COMPONENTS) {
        const sys = systemMap.get(cmp.systemId);
        expect(sys).toBeDefined();
        expect(sys?.engineId).toBe(cmp.engineId);
      }
    });
  });

  // ================= F2: 故障管理 =================
  describe('F2 故障管理：四级联动关联、故障等级与备件提示完整性', () => {
    it('36条标准故障库条目全部准确关联到三级设备节点并含故障等级与备件提示', () => {
      expect(SEED_FAULTS.length).toBe(36);
      const cmpMap = new Map(SEED_COMPONENTS.map((c) => [c.id, c]));

      for (const flt of SEED_FAULTS) {
        const cmp = cmpMap.get(flt.componentId);
        expect(cmp).toBeDefined();
        expect(cmp?.systemId).toBe(flt.systemId);
        expect(cmp?.engineId).toBe(flt.engineId);
        expect(['初级', '中级', '高级']).toContain(flt.faultLevel);
        expect(flt.spareParts.length).toBeGreaterThan(0);
      }

      // 初/中/高三级故障均均衡覆盖
      expect(SEED_FAULTS.filter((f) => f.faultLevel === '初级').length).toBe(12);
      expect(SEED_FAULTS.filter((f) => f.faultLevel === '中级').length).toBe(12);
      expect(SEED_FAULTS.filter((f) => f.faultLevel === '高级').length).toBe(12);
    });
  });

  // ================= F4: 按等级派工 =================
  describe('F4 按等级派工过滤与越级拦截规则', () => {
    it('初级故障应允许初/中/高全部6名维修人员，中级仅允许中/高4名，高级仅允许高级2名', () => {
      const lowPool = getEligibleDispatchPersonnel(SEED_PERSONNEL, '初级');
      expect(lowPool.eligible).toHaveLength(6);
      expect(lowPool.filteredOut).toHaveLength(0);

      const midPool = getEligibleDispatchPersonnel(SEED_PERSONNEL, '中级');
      expect(midPool.eligible).toHaveLength(4);
      expect(
        midPool.eligible.every(
          (p) => p.skillLevel === '中级' || p.skillLevel === '高级'
        )
      ).toBe(true);
      expect(midPool.filteredOut).toHaveLength(2);

      const highPool = getEligibleDispatchPersonnel(SEED_PERSONNEL, '高级');
      expect(highPool.eligible).toHaveLength(2);
      expect(highPool.eligible.every((p) => p.skillLevel === '高级')).toBe(true);
      expect(highPool.filteredOut).toHaveLength(4);
    });

    it('底层状态机应硬性拦截越级派工（如将高级故障派给初级或中级人员）', () => {
      const highOrder = SEED_WORK_ORDERS.find(
        (w) => w.status === '待派单' && w.faultLevel === '高级'
      )!;
      const supervisor = SEED_PERSONNEL.find((p) => p.role === 'supervisor')!;
      const juniorTech = SEED_PERSONNEL.find(
        (p) => p.role === 'technician' && p.skillLevel === '初级'
      )!;
      const midTech = SEED_PERSONNEL.find(
        (p) => p.role === 'technician' && p.skillLevel === '中级'
      )!;
      const seniorTech = SEED_PERSONNEL.find(
        (p) => p.role === 'technician' && p.skillLevel === '高级'
      )!;

      expect(canPersonnelHandleFault('初级', '高级')).toBe(false);
      expect(canPersonnelHandleFault('中级', '高级')).toBe(false);
      expect(canPersonnelHandleFault('高级', '高级')).toBe(true);

      const res1 = applyStatusTransition(highOrder, '已派单', {
        operator: supervisor,
        assignee: juniorTech,
      });
      expect(res1.success).toBe(false);

      const res2 = applyStatusTransition(highOrder, '已派单', {
        operator: supervisor,
        assignee: midTech,
      });
      expect(res2.success).toBe(false);

      const res3 = applyStatusTransition(highOrder, '已派单', {
        operator: supervisor,
        assignee: seniorTech,
      });
      expect(res3.success).toBe(true);
    });
  });

  // ================= F5: 工单状态机流转与非法跳步拦截 =================
  describe('F5 工单状态机：全流程流转、试车不通过回退与非法跳步自动拦截', () => {
    it('应完整走通 待派单→已派单→维修中→试车中→(回退)维修中→试车中→已验收 全生命周期', () => {
      const baseOrder: WorkOrder = structuredClone(
        SEED_WORK_ORDERS.find((w) => w.status === '待派单' && w.faultLevel === '中级')!
      );
      const supervisor = SEED_PERSONNEL.find((p) => p.role === 'supervisor')!;
      const midTech = SEED_PERSONNEL.find(
        (p) => p.role === 'technician' && p.skillLevel === '中级'
      )!;

      // 1. 待派单 -> 已派单
      const step1 = applyStatusTransition(baseOrder, '已派单', {
        operator: supervisor,
        assignee: midTech,
      });
      expect(step1.success).toBe(true);
      if (!step1.success) return;
      expect(step1.order.status).toBe('已派单');

      // 2. 已派单 -> 维修中
      const step2 = applyStatusTransition(step1.order, '维修中', {
        operator: midTech,
      });
      expect(step2.success).toBe(true);
      if (!step2.success) return;
      expect(step2.order.status).toBe('维修中');

      // 3. 维修中 -> 试车中
      const step3 = applyStatusTransition(step2.order, '试车中', {
        operator: midTech,
        repairRecord: '更换喷油器针阀偶件并复校启阀压力至32MPa',
        repairHours: 4.5,
      });
      expect(step3.success).toBe(true);
      if (!step3.success) return;
      expect(step3.order.status).toBe('试车中');

      // 4. 试车不通过回退（缺原因时应拦截）
      const badRollback = applyStatusTransition(step3.order, '维修中', {
        operator: supervisor,
        rollbackReason: '',
      });
      expect(badRollback.success).toBe(false);

      // 4b. 填写原因后成功回退至维修中
      const step4 = applyStatusTransition(step3.order, '维修中', {
        operator: supervisor,
        rollbackReason: '负荷试车单缸排温仍高30度，退回复检紫铜垫片密封',
      });
      expect(step4.success).toBe(true);
      if (!step4.success) return;
      expect(step4.order.status).toBe('维修中');
      expect(step4.order.rollbackCount).toBe(1);

      // 5. 二次提请试车
      const step5 = applyStatusTransition(step4.order, '试车中', {
        operator: midTech,
        repairRecord: '更换紫铜垫片并重新按力矩紧固压板',
        repairHours: 6.0,
      });
      expect(step5.success).toBe(true);
      if (!step5.success) return;

      // 6. 试车验收通过 -> 已验收
      const step6 = applyStatusTransition(step5.order, '已验收', {
        operator: supervisor,
        repairHours: 6.0,
        satisfactionScore: 5,
        acceptanceComment: '二次试车排温完全均衡，验收通过',
      });
      expect(step6.success).toBe(true);
      if (!step6.success) return;
      expect(step6.order.status).toBe('已验收');
      expect(step6.order.satisfactionScore).toBe(5);
      expect(step6.order.repairHours).toBe(6.0);
    });

    it('应自动拦截全部非法跳步及终态修改', () => {
      const pendingOrder = SEED_WORK_ORDERS.find((w) => w.status === '待派单')!;
      const dispatchedOrder = SEED_WORK_ORDERS.find((w) => w.status === '已派单')!;
      const repairingOrder = SEED_WORK_ORDERS.find((w) => w.status === '维修中')!;
      const acceptedOrder = SEED_WORK_ORDERS.find((w) => w.status === '已验收')!;

      const illegalCases: Array<[WorkOrder, WorkOrderStatus]> = [
        [pendingOrder, '维修中'],
        [pendingOrder, '试车中'],
        [pendingOrder, '已验收'],
        [dispatchedOrder, '待派单'],
        [dispatchedOrder, '试车中'],
        [dispatchedOrder, '已验收'],
        [repairingOrder, '待派单'],
        [repairingOrder, '已派单'],
        [repairingOrder, '已验收'],
        [acceptedOrder, '待派单'],
        [acceptedOrder, '维修中'],
        [acceptedOrder, '试车中'],
      ];

      for (const [order, target] of illegalCases) {
        const res = validateStatusTransition(order, target);
        expect(res.allowed).toBe(false);
        expect(res.reason).toContain('拦截');
      }
    });
  });

  // ================= F6: 数据看板 KPI 同源一致性 =================
  describe('F6 数据看板：4项核心KPI数值与工单列表严格一致', () => {
    it('种子数据看板KPI计算精确无误（总14单、待处理10单、均修6.0h、满意度4.8分）', () => {
      const kpis = computeDashboardKPIs(SEED_WORK_ORDERS);
      expect(kpis.totalOrders).toBe(14);
      expect(kpis.acceptedOrders).toBe(4);
      expect(kpis.pendingOrders).toBe(10);
      expect(
        kpis.statusCounts['待派单'] +
          kpis.statusCounts['已派单'] +
          kpis.statusCounts['维修中'] +
          kpis.statusCounts['试车中']
      ).toBe(kpis.pendingOrders);
      // (11.5 + 3.5 + 1.5 + 7.5) / 4 = 24 / 4 = 6.0
      expect(kpis.avgRepairHours).toBe(6.0);
      // (5 + 5 + 4 + 5) / 4 = 19 / 4 = 4.75 -> 4.8
      expect(kpis.avgSatisfaction).toBe(4.8);
      expect(kpis.satisfactionRatePercent).toBe(100);
    });

    it('清空工单后 4 项 KPI 全部实时归零无 NaN', () => {
      const emptyKpis = computeDashboardKPIs([]);
      expect(emptyKpis.totalOrders).toBe(0);
      expect(emptyKpis.pendingOrders).toBe(0);
      expect(emptyKpis.avgRepairHours).toBe(0);
      expect(emptyKpis.avgSatisfaction).toBe(0);
    });
  });

  // ================= F7: CSV/JSON 导入导出与中文零乱码 =================
  describe('F7 数据导入导出：UTF-8 BOM、GB18030中文解码与双向无损往返', () => {
    it('导出的 CSV 均携带 UTF-8 BOM 并支持工单/故障/人员无损回导', () => {
      const woCsv = exportWorkOrdersToCsv(
        SEED_WORK_ORDERS,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS,
        SEED_FAULTS
      );
      expect(woCsv.startsWith(UTF8_BOM)).toBe(true);
      const parsedWo = parseCsvText(woCsv);
      expect(parsedWo.records).toHaveLength(SEED_WORK_ORDERS.length);
      const reimportedWo = importWorkOrdersFromCsv(
        parsedWo.records,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS,
        SEED_FAULTS,
        SEED_PERSONNEL
      );
      expect(reimportedWo.errors).toHaveLength(0);
      expect(reimportedWo.imported).toHaveLength(SEED_WORK_ORDERS.length);
      expect(reimportedWo.imported[0].orderNo).toBe(SEED_WORK_ORDERS[0].orderNo);
      expect(reimportedWo.imported[0].faultDescription).toContain('深蓝勘探号');

      const faultCsv = exportFaultsToCsv(
        SEED_FAULTS,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS
      );
      expect(faultCsv.startsWith(UTF8_BOM)).toBe(true);
      const reimportedFaults = importFaultsFromCsv(
        parseCsvText(faultCsv).records,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS
      );
      expect(reimportedFaults.imported).toHaveLength(SEED_FAULTS.length);

      const personnelCsv = exportPersonnelToCsv(SEED_PERSONNEL);
      expect(personnelCsv.startsWith(UTF8_BOM)).toBe(true);
      const reimportedPersonnel = importPersonnelFromCsv(
        parseCsvText(personnelCsv).records
      );
      expect(reimportedPersonnel.imported).toHaveLength(SEED_PERSONNEL.length);

      const equipCsv = exportEquipmentTreeToCsv(
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS
      );
      expect(parseCsvText(equipCsv).records).toHaveLength(SEED_COMPONENTS.length);
    });

    it('智能解码器可自动识别 UTF-8 BOM、无BOM UTF-8 及 GBK/GB18030 中文编码无乱码', () => {
      // 1. UTF-8 BOM
      const utf8BomBuf = new TextEncoder().encode(
        '\uFEFF工单编号,故障等级\r\nWO-1,高级'
      ).buffer;
      const d1 = decodeBufferSmart(utf8BomBuf);
      expect(d1.encoding).toBe('UTF-8 (BOM)');
      expect(d1.text).toContain('工单编号,故障等级');

      // 2. Plain UTF-8
      const utf8Buf = new TextEncoder().encode('船用柴油机,高压共轨').buffer;
      const d2 = decodeBufferSmart(utf8Buf);
      expect(d2.encoding).toBe('UTF-8');
      expect(d2.text).toBe('船用柴油机,高压共轨');

      // 3. GBK/GB18030 字节流（"工单" = B9 A4 B5 A5，"高级" = B8 DF BC B6）
      const gbkBytes = new Uint8Array([
        0xb9, 0xa4, 0xb5, 0xa5, 0x2c, 0xb8, 0xdf, 0xbc, 0xb6,
      ]);
      const d3 = decodeBufferSmart(gbkBytes.buffer);
      expect(d3.encoding).toBe('GB18030/GBK');
      expect(d3.text).toBe('工单,高级');
    });

    it('JSON 全量备份导出与恢复结构校验', () => {
      const seedState = createSeedAppState();
      const payload = buildBackupPayload(seedState, '单元测试快照');
      const checked = validateBackupJson(JSON.stringify(payload));
      expect(checked.valid).toBe(true);

      const bad = validateBackupJson('{"broken": true}');
      expect(bad.valid).toBe(false);
    });
  });

  // ================= F8: 用户切换与三类角色 RBAC 权限控制 =================
  describe('F8 角色权限控制：菜单显隐与关键操作按钮权限隔离', () => {
    const admin = SEED_PERSONNEL.find((p) => p.role === 'admin')!;
    const supervisor = SEED_PERSONNEL.find((p) => p.role === 'supervisor')!;
    const tech = SEED_PERSONNEL.find((p) => p.role === 'technician')!;

    it('菜单动态显隐应严格隔离管理员、维修主管与维修人员', () => {
      expect(canAccessMenu(admin, 'settings')).toBe(true);
      expect(canAccessMenu(admin, 'data_io')).toBe(true);

      expect(canAccessMenu(supervisor, 'settings')).toBe(false);
      expect(canAccessMenu(supervisor, 'data_io')).toBe(true);

      expect(canAccessMenu(tech, 'settings')).toBe(false);
      expect(canAccessMenu(tech, 'data_io')).toBe(false);
      expect(canAccessMenu(tech, 'workorders')).toBe(true);
    });

    it('派工、验收、系统设置与清空数据按钮权限应严格拦截越权角色', () => {
      // 维修人员禁止派工、验收、试车回退、系统设置、清空数据
      expect(hasPermission(tech, 'dispatch_workorder')).toBe(false);
      expect(hasPermission(tech, 'accept_workorder')).toBe(false);
      expect(hasPermission(tech, 'reject_test')).toBe(false);
      expect(hasPermission(tech, 'access_settings')).toBe(false);
      expect(hasPermission(tech, 'clear_data')).toBe(false);
      // 维修人员允许报修、开工、提请试车
      expect(hasPermission(tech, 'create_workorder')).toBe(true);
      expect(hasPermission(tech, 'start_repair')).toBe(true);
      expect(hasPermission(tech, 'submit_test')).toBe(true);

      // 维修主管允许派工与验收，但禁止系统设置与清空数据
      expect(hasPermission(supervisor, 'dispatch_workorder')).toBe(true);
      expect(hasPermission(supervisor, 'accept_workorder')).toBe(true);
      expect(hasPermission(supervisor, 'access_settings')).toBe(false);
      expect(hasPermission(supervisor, 'clear_data')).toBe(false);

      // 管理员拥有全部权限
      expect(hasPermission(admin, 'access_settings')).toBe(true);
      expect(hasPermission(admin, 'backup_restore')).toBe(true);
      expect(hasPermission(admin, 'clear_data')).toBe(true);
    });
  });

  // ================= 本地持久化存储 =================
  describe('本地持久化存储层：模拟页面刷新后业务数据零丢失', () => {
    it('修改后的工单与当前登录用户写入 localStorage 后重新载入完全一致', () => {
      const state = createSeedAppState();
      state.currentUserId = 'USR-002';
      state.workOrders = state.workOrders.slice(0, 5);
      expect(savePersistedState(state)).toBe(true);
      expect(window.localStorage.getItem(APP_STORAGE_KEY)).toBeTruthy();

      const reloaded = loadPersistedState();
      expect(reloaded.currentUserId).toBe('USR-002');
      expect(reloaded.workOrders).toHaveLength(5);
      expect(reloaded.engines).toHaveLength(3);
    });
  });
});
