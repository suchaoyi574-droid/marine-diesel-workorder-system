import { beforeEach, describe, expect, it } from 'vitest';
import {
  SEED_COMPONENTS,
  SEED_ENGINES,
  SEED_FAULTS,
  SEED_PERSONNEL,
  SEED_SPARE_CATALOG,
  SEED_SYSTEMS,
  SEED_WORK_ORDERS,
} from '../data/seedData';
import {
  STANDARD_LOTO_CHECKLIST,
  applyReassignWorkOrder,
  applyStatusTransition,
  canPersonnelHandleFault,
  generateNextWorkOrderNo,
  getCylinderUnitOptions,
  getEligibleDispatchPersonnel,
  validatePlanCompleteTime,
  validateStatusTransition,
} from '../utils/stateMachine';
import {
  canAccessMenu,
  canUserViewWorkOrder,
  filterVisibleWorkOrders,
  hasPermission,
} from '../utils/rbac';
import {
  evaluateComponentHealth,
  resolveEngineArchitecture,
} from '../utils/digitalTwinStatus';
import { buildDieselEngine3DScene } from '../utils/dieselEngine3DBuilder';
import {
  formatWorkOrderHistoryHours,
  formatWorkOrderResultMeta,
  rankSimilarCasesLocally,
} from '../utils/similarCaseEngine';
import { computeDashboardKPIs } from '../utils/kpi';
import {
  UTF8_BOM,
  decodeBufferSmart,
  exportEquipmentTreeToCsv,
  exportFaultsToCsv,
  exportPersonnelToCsv,
  exportSpareCatalogToCsv,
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
import {
  changeLocalPassword,
  clearStoredSession,
  loadStoredSession,
  resetLocalPassword,
  verifyLocalLogin,
} from '../utils/auth';
import {
  buildWorkOrderFlowchartModel,
  getRelevantWorkOrdersForUser,
  parseTroubleshootingSteps,
} from '../utils/flowchart';
import {
  PRACTICE_QUESTIONS,
  PRACTICE_TEXTBOOKS,
} from '../data/practiceBank';
import {
  buildExamPaper,
  computePracticeStats,
  createEmptyPracticeProgress,
  gradePracticeAnswer,
  loadUserPracticeProgress,
  recordPracticeAttempt,
  removeQuestionFromWrongBook,
  saveUserPracticeProgress,
  submitExamPaper,
} from '../utils/practiceStorage';
import type { WorkOrder, WorkOrderStatus } from '../types';

function makeMemoryStorage() {
  const store = new Map<string, string>();
  return {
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
  };
}

describe('船用柴油机维修工单系统 F1-F9 + 登录认证全流程自动化验收测试', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: makeMemoryStorage(),
    });
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      value: makeMemoryStorage(),
    });
  });

  // ================= 登录认证与会话安全 =================
  describe('登录认证系统：密码校验、停用拦截、修改密码、重置密码与会话销毁', () => {
    it('应验证正确账号密码登录成功、错误密码拦截、停用账号拦截，并支持改密与重置密码', () => {
      const staff = JSON.parse(JSON.stringify(SEED_PERSONNEL));

      expect(verifyLocalLogin(staff, 'admin', 'wrong999', true).ok).toBe(false);

      const goodAdmin = verifyLocalLogin(staff, 'admin', 'admin123', true);
      expect(goodAdmin.ok).toBe(true);
      if (!goodAdmin.ok) return;
      expect(goodAdmin.user.role).toBe('admin');
      expect(loadStoredSession()?.userId).toBe('ST-01');

      expect(changeLocalPassword(goodAdmin.user, 'badold', 'newpass88').ok).toBe(
        false
      );
      expect(
        changeLocalPassword(goodAdmin.user, 'admin123', 'newpass88').ok
      ).toBe(true);
      expect(verifyLocalLogin(staff, 'admin', 'admin123', true).ok).toBe(false);
      expect(verifyLocalLogin(staff, 'admin', 'newpass88', true).ok).toBe(true);

      expect(resetLocalPassword(goodAdmin.user).ok).toBe(true);
      expect(verifyLocalLogin(staff, 'admin', 'admin123', true).ok).toBe(true);

      const junior = staff.find((p: { id: string }) => p.id === 'ST-11');
      junior.active = false;
      expect(verifyLocalLogin(staff, 'ST-11', '123456', false).ok).toBe(false);

      clearStoredSession();
      expect(loadStoredSession()).toBeNull();
    });
  });

  // ================= F1: 设备管理 =================
  describe('F1 设备管理：三型机台账与整机→一级系统→二级部件三级结构完整性', () => {
    it('应包含三型船用柴油机(MAN/Wärtsilä/MTU)、18个一级系统、36个二级部件与15项备件库存', () => {
      expect(SEED_ENGINES).toHaveLength(3);
      expect(SEED_ENGINES.map((e) => e.name)).toEqual([
        'MAN B&W 6G60ME-C9.2',
        'Wärtsilä 6L46F',
        'MTU 20V 4000 M93L',
      ]);
      expect(SEED_SYSTEMS).toHaveLength(18);
      expect(SEED_COMPONENTS).toHaveLength(36);
      expect(SEED_SPARE_CATALOG).toHaveLength(15);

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
  describe('F2 故障管理：108条标准故障四级联动、故障等级与备件提示完整性', () => {
    it('108条标准故障全部闭合关联至36个部件（初/中/高各36条）并带推荐备件与SOP', () => {
      expect(SEED_FAULTS).toHaveLength(108);
      const cmpMap = new Map(SEED_COMPONENTS.map((c) => [c.id, c]));

      for (const flt of SEED_FAULTS) {
        const cmp = cmpMap.get(flt.componentId);
        expect(cmp).toBeDefined();
        expect(cmp?.systemId).toBe(flt.systemId);
        expect(cmp?.engineId).toBe(flt.engineId);
        expect(['初级', '中级', '高级']).toContain(flt.faultLevel);
        expect(flt.spareParts.length).toBeGreaterThan(0);
        expect(flt.troubleshootingSteps.length).toBeGreaterThan(5);
      }

      expect(SEED_FAULTS.filter((f) => f.faultLevel === '初级')).toHaveLength(36);
      expect(SEED_FAULTS.filter((f) => f.faultLevel === '中级')).toHaveLength(36);
      expect(SEED_FAULTS.filter((f) => f.faultLevel === '高级')).toHaveLength(36);
    });
  });

  // ================= F4: 按等级派工 =================
  describe('F4 按等级派工过滤与越级拦截规则（15名人员：高5 / 中5 / 初5）', () => {
    it('初级故障可选全部15人，中级故障仅选中/高10人（屏蔽5初级），高级故障仅选高级5人（屏蔽10人）', () => {
      const lowPool = getEligibleDispatchPersonnel(SEED_PERSONNEL, '初级');
      expect(lowPool.eligible).toHaveLength(15);
      expect(lowPool.filteredOut).toHaveLength(0);

      const midPool = getEligibleDispatchPersonnel(SEED_PERSONNEL, '中级');
      expect(midPool.eligible).toHaveLength(10);
      expect(
        midPool.eligible.every(
          (p) => p.skillLevel === '中级' || p.skillLevel === '高级'
        )
      ).toBe(true);
      expect(midPool.filteredOut).toHaveLength(5);

      const highPool = getEligibleDispatchPersonnel(SEED_PERSONNEL, '高级');
      expect(highPool.eligible).toHaveLength(5);
      expect(highPool.eligible.every((p) => p.skillLevel === '高级')).toBe(true);
      expect(highPool.filteredOut).toHaveLength(10);
    });

    it('底层状态机应硬性拦截越级派工（如将高级故障派给初级或中级人员）', () => {
      const highOrder = SEED_WORK_ORDERS.find(
        (w) => w.status === '待派单' && w.faultLevel === '高级'
      )!;
      const supervisor = SEED_PERSONNEL.find((p) => p.role === 'supervisor')!;
      const juniorTech = SEED_PERSONNEL.find((p) => p.skillLevel === '初级')!;
      const midTech = SEED_PERSONNEL.find((p) => p.skillLevel === '中级')!;
      const seniorTech = SEED_PERSONNEL.find((p) => p.skillLevel === '高级')!;

      expect(canPersonnelHandleFault('初级', '高级')).toBe(false);
      expect(canPersonnelHandleFault('中级', '高级')).toBe(false);
      expect(canPersonnelHandleFault('高级', '高级')).toBe(true);

      expect(
        applyStatusTransition(highOrder, '已派单', {
          operator: supervisor,
          assignee: juniorTech,
        }).success
      ).toBe(false);

      expect(
        applyStatusTransition(highOrder, '已派单', {
          operator: supervisor,
          assignee: midTech,
        }).success
      ).toBe(false);

      expect(
        applyStatusTransition(highOrder, '已派单', {
          operator: supervisor,
          assignee: seniorTech,
        }).success
      ).toBe(true);
    });
  });

  // ================= F5: 工单状态机流转与非法跳步拦截 =================
  describe('F5 工单状态机：全流程流转、试车不通过回退与非法跳步自动拦截', () => {
    it('应完整走通 待派单→已派单→维修中→试车中→(回退)维修中→试车中→已验收 全生命周期', () => {
      const baseOrder: WorkOrder = JSON.parse(
        JSON.stringify(
          SEED_WORK_ORDERS.find(
            (w) => w.status === '待派单' && w.faultLevel === '中级'
          )!
        )
      );
      const supervisor = SEED_PERSONNEL.find((p) => p.role === 'supervisor')!;
      const midTech = SEED_PERSONNEL.find(
        (p) => p.role === 'technician' && p.skillLevel === '中级'
      )!;

      const step1 = applyStatusTransition(baseOrder, '已派单', {
        operator: supervisor,
        assignee: midTech,
      });
      expect(step1.success).toBe(true);
      if (!step1.success) return;

      const step2 = applyStatusTransition(step1.order, '维修中', {
        operator: midTech,
      });
      expect(step2.success).toBe(true);
      if (!step2.success) return;

      const step3 = applyStatusTransition(step2.order, '试车中', {
        operator: midTech,
        repairRecord: '拆检喷油器更换磨损组件并复校启阀压力',
        repairHours: 4.5,
      });
      expect(step3.success).toBe(true);
      if (!step3.success) return;

      expect(
        applyStatusTransition(step3.order, '维修中', {
          operator: supervisor,
          rollbackReason: '',
        }).success
      ).toBe(false);

      const step4 = applyStatusTransition(step3.order, '维修中', {
        operator: supervisor,
        rollbackReason: '负荷试车雾化排温仍偏高，退回维修中复检',
      });
      expect(step4.success).toBe(true);
      if (!step4.success) return;
      expect(step4.order.status).toBe('维修中');
      expect(step4.order.rollbackCount).toBe(1);

      const step5 = applyStatusTransition(step4.order, '试车中', {
        operator: midTech,
        repairRecord: '二次精调并更换密封垫片后试压合格',
        repairHours: 6.0,
      });
      expect(step5.success).toBe(true);
      if (!step5.success) return;

      const step6 = applyStatusTransition(step5.order, '已验收', {
        operator: supervisor,
        repairHours: 6.0,
        satisfactionScore: 5,
        acceptanceComment: '二次试车参数优良，验收闭环',
      });
      expect(step6.success).toBe(true);
      if (!step6.success) return;
      expect(step6.order.status).toBe('已验收');
    });

    it('应自动拦截全部12类非法跳步及终态修改', () => {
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
    it('20条标准演示工单看板KPI计算精确（总20单、待处理13单、已验收7单、MTTR 6.0h、满意度4.9分）', () => {
      const kpis = computeDashboardKPIs(SEED_WORK_ORDERS);
      expect(kpis.totalOrders).toBe(20);
      expect(kpis.acceptedOrders).toBe(7);
      expect(kpis.pendingOrders).toBe(13);
      expect(
        kpis.statusCounts['待派单'] +
          kpis.statusCounts['已派单'] +
          kpis.statusCounts['维修中'] +
          kpis.statusCounts['试车中']
      ).toBe(13);
      expect(kpis.avgRepairHours).toBe(6.0);
      expect(kpis.avgSatisfaction).toBe(4.9);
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
      const reimportedWo = importWorkOrdersFromCsv(
        parseCsvText(woCsv).records,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS,
        SEED_FAULTS,
        SEED_PERSONNEL
      );
      expect(reimportedWo.errors).toHaveLength(0);
      expect(reimportedWo.imported).toHaveLength(20);
      expect(reimportedWo.imported[0].orderNo).toBe('WO-2026-1128-026');

      const faultCsv = exportFaultsToCsv(
        SEED_FAULTS,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS
      );
      expect(faultCsv.startsWith(UTF8_BOM)).toBe(true);
      expect(
        importFaultsFromCsv(
          parseCsvText(faultCsv).records,
          SEED_ENGINES,
          SEED_SYSTEMS,
          SEED_COMPONENTS
        ).imported
      ).toHaveLength(108);

      const personnelCsv = exportPersonnelToCsv(SEED_PERSONNEL);
      expect(personnelCsv.startsWith(UTF8_BOM)).toBe(true);
      expect(
        importPersonnelFromCsv(parseCsvText(personnelCsv).records).imported
      ).toHaveLength(15);

      const equipCsv = exportEquipmentTreeToCsv(
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS
      );
      expect(parseCsvText(equipCsv).records).toHaveLength(36);
    });

    it('智能解码器可自动识别 UTF-8 BOM、无BOM UTF-8 及 GBK/GB18030 中文编码无乱码', () => {
      const utf8BomBuf = new TextEncoder().encode(
        '\uFEFF工单编号,故障等级\r\nWO-1,高级'
      ).buffer;
      expect(decodeBufferSmart(utf8BomBuf).encoding).toBe('UTF-8 (BOM)');

      const utf8Buf = new TextEncoder().encode('船用柴油机,高压共轨').buffer;
      expect(decodeBufferSmart(utf8Buf).encoding).toBe('UTF-8');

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
      expect(validateBackupJson(JSON.stringify(payload)).valid).toBe(true);
      expect(validateBackupJson('{"broken": true}').valid).toBe(false);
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

    it('建单、派工、验收、系统设置与清空数据按钮权限应严格拦截越权角色', () => {
      expect(hasPermission(tech, 'create_workorder')).toBe(false);
      expect(hasPermission(tech, 'dispatch_workorder')).toBe(false);
      expect(hasPermission(tech, 'accept_workorder')).toBe(false);
      expect(hasPermission(tech, 'reject_test')).toBe(false);
      expect(hasPermission(tech, 'access_settings')).toBe(false);
      expect(hasPermission(tech, 'clear_data')).toBe(false);
      expect(hasPermission(tech, 'start_repair')).toBe(true);
      expect(hasPermission(tech, 'submit_test')).toBe(true);

      expect(hasPermission(supervisor, 'create_workorder')).toBe(true);
      expect(hasPermission(supervisor, 'dispatch_workorder')).toBe(true);
      expect(hasPermission(supervisor, 'accept_workorder')).toBe(true);
      expect(hasPermission(supervisor, 'access_settings')).toBe(false);
      expect(hasPermission(supervisor, 'clear_data')).toBe(false);

      expect(hasPermission(admin, 'create_workorder')).toBe(true);
      expect(hasPermission(admin, 'dispatch_workorder')).toBe(true);
      expect(hasPermission(admin, 'access_settings')).toBe(true);
      expect(hasPermission(admin, 'backup_restore')).toBe(true);
      expect(hasPermission(admin, 'clear_data')).toBe(true);
    });

    it('工单数据级权限隔离：普通维修人员仅可见与自己相关的工单，无关他人工单完全不可见', () => {
      const juniorTech = SEED_PERSONNEL.find((p) => p.id === 'ST-11')!;
      const visibleAdmin = filterVisibleWorkOrders(SEED_WORK_ORDERS, admin);
      const visibleSup = filterVisibleWorkOrders(SEED_WORK_ORDERS, supervisor);
      const visibleTech = filterVisibleWorkOrders(SEED_WORK_ORDERS, juniorTech);

      expect(visibleAdmin).toHaveLength(SEED_WORK_ORDERS.length);
      expect(visibleSup).toHaveLength(SEED_WORK_ORDERS.length);
      // 维修人员看不到全厂 20 单，且可见的每一单都必须与自己有关
      expect(visibleTech.length).toBeLessThan(SEED_WORK_ORDERS.length);
      for (const wo of visibleTech) {
        expect(canUserViewWorkOrder(wo, juniorTech)).toBe(true);
      }

      // 明确指派给 ST-01（陈工）且与 ST-11 无关的工单对 ST-11 严格不可见
      const unrelatedOrder = SEED_WORK_ORDERS.find(
        (w) =>
          w.assigneeId === 'ST-01' &&
          !w.reportedBy.includes(juniorTech.name) &&
          !w.logs.some((l) => l.operatorId === juniorTech.id)
      )!;
      expect(unrelatedOrder).toBeDefined();
      expect(canUserViewWorkOrder(unrelatedOrder, juniorTech)).toBe(false);
    });
  });

  // ================= 本地持久化存储 =================
  describe('本地持久化存储层：模拟页面刷新后业务数据零丢失', () => {
    it('修改后的工单与当前登录用户写入 localStorage 后重新载入完全一致', () => {
      const state = createSeedAppState();
      state.currentUserId = 'ST-02';
      state.workOrders = state.workOrders.slice(0, 5);
      expect(savePersistedState(state)).toBe(true);
      expect(window.localStorage.getItem(APP_STORAGE_KEY)).toBeTruthy();

      const reloaded = loadPersistedState();
      expect(reloaded.currentUserId).toBe('ST-02');
      expect(reloaded.workOrders).toHaveLength(5);
      expect(reloaded.engines).toHaveLength(3);
      expect(reloaded.spareCatalog).toHaveLength(15);
    });
  });

  // ================= 维修事件动态流程图与对应人员页面映射 =================
  describe('维修事件专属流程图与对应人员视角：五态决策图、回退回路与故障 SOP 步骤', () => {
    it('应正确解析每个故障事件专属的排故 SOP 步骤列表，并在无步骤时回退到标准流程', () => {
      const steps1 = parseTroubleshootingSteps(
        '1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能'
      );
      expect(steps1).toEqual([
        '停机拆检',
        '测量磨损量与间隙',
        '更换磨损组件',
        '复装调整间隙',
        '试车验证性能',
      ]);

      const fallback = parseTroubleshootingSteps('');
      expect(fallback.length).toBeGreaterThanOrEqual(4);
    });

    it('应对不同角色和不同状态的工单生成精准的流程图节点状态、责任归属与待处理提示', () => {
      const supervisor = SEED_PERSONNEL.find((p) => p.id === 'ST-02')!;
      const juniorTech = SEED_PERSONNEL.find((p) => p.id === 'ST-11')!;
      const pendingOrder = SEED_WORK_ORDERS.find((w) => w.status === '待派单')!;

      // 待派单：主管视角提示「待您按等级派工」，进度 20%
      const supModel = buildWorkOrderFlowchartModel({
        order: pendingOrder,
        currentUser: supervisor,
        engines: SEED_ENGINES,
        systems: SEED_SYSTEMS,
        components: SEED_COMPONENTS,
        faults: SEED_FAULTS,
      });
      expect(supModel.progressPercent).toBe(20);
      expect(supModel.needsMyActionNow).toBe(true);
      expect(supModel.primaryActionHint).toContain('派工');
      expect(supModel.relations.some((r) => r.type === 'need_dispatch')).toBe(
        true
      );
      expect(supModel.sopSteps.every((s) => s.state === 'pending')).toBe(true);

      // 派工给赵工后：赵工视角立即标记「属于我 · 承修人」且第 2 节点提示「待您接单开工」
      const dispatchedRes = applyStatusTransition(pendingOrder, '已派单', {
        operator: supervisor,
        assignee: juniorTech,
      });
      expect(dispatchedRes.success).toBe(true);
      if (!dispatchedRes.success) return;

      const techModel = buildWorkOrderFlowchartModel({
        order: dispatchedRes.order,
        currentUser: juniorTech,
        engines: SEED_ENGINES,
        systems: SEED_SYSTEMS,
        components: SEED_COMPONENTS,
        faults: SEED_FAULTS,
      });
      expect(techModel.progressPercent).toBe(40);
      expect(techModel.needsMyActionNow).toBe(true);
      expect(techModel.primaryActionHint).toContain('接单开工');
      expect(techModel.relations.some((r) => r.type === 'assigned')).toBe(true);
      expect(techModel.stages[0].state).toBe('completed');
      expect(techModel.stages[1].state).toBe('current');
      expect(techModel.stages[1].needsMyAction).toBe(true);

      // 对应人员筛选工具应将新指派工单置顶放入赵工的 assignedPending 列表
      const updatedOrders = SEED_WORK_ORDERS.map((w) =>
        w.id === pendingOrder.id ? dispatchedRes.order : w
      );
      const relevant = getRelevantWorkOrdersForUser(
        updatedOrders,
        juniorTech,
        [dispatchedRes.order.id]
      );
      expect(relevant.assignedPending[0]?.id).toBe(dispatchedRes.order.id);
      expect(relevant.allRelevant[0]?.id).toBe(dispatchedRes.order.id);

      // 已验收工单：5 个主节点全部已完成/终态，SOP 全部工序 done，进度 100%
      const acceptedOrder = SEED_WORK_ORDERS.find((w) => w.status === '已验收')!;
      const accModel = buildWorkOrderFlowchartModel({
        order: acceptedOrder,
        currentUser: supervisor,
        engines: SEED_ENGINES,
        systems: SEED_SYSTEMS,
        components: SEED_COMPONENTS,
        faults: SEED_FAULTS,
      });
      expect(accModel.progressPercent).toBe(100);
      expect(accModel.sopSteps.every((s) => s.state === 'done')).toBe(true);
    });
  });

  // ================= 船用柴油机维修教材练习与在线考核系统 =================
  describe('维修练习与考核中心：教材题库完整性、单/多/判断判分、模拟考与个人错题本隔离', () => {
    it('应包含 5 本权威教材与 36 道章节映射题库，且每道题的正确答案均合法有效、全角色可访问', () => {
      expect(PRACTICE_TEXTBOOKS).toHaveLength(5);
      expect(PRACTICE_QUESTIONS).toHaveLength(36);

      const bookIds = new Set(PRACTICE_TEXTBOOKS.map((b) => b.id));
      for (const q of PRACTICE_QUESTIONS) {
        expect(bookIds.has(q.textbookId)).toBe(true);
        const optKeys = new Set(q.options.map((o) => o.key));
        expect(q.correctKeys.length).toBeGreaterThan(0);
        for (const ck of q.correctKeys) {
          expect(optKeys.has(ck)).toBe(true);
        }
        expect(q.explanation.length).toBeGreaterThan(10);
      }

      for (const staff of SEED_PERSONNEL.slice(0, 5)) {
        expect(canAccessMenu(staff, 'practice')).toBe(true);
      }
    });

    it('应支持单选/多选/判断精准判分、自动收录与移出错题本、模拟交卷评分及分用户本地持久化', () => {
      const singleQ = PRACTICE_QUESTIONS.find((q) => q.type === 'single')!;
      const multiQ = PRACTICE_QUESTIONS.find((q) => q.type === 'multiple')!;
      const boolQ = PRACTICE_QUESTIONS.find((q) => q.type === 'boolean')!;

      expect(gradePracticeAnswer(singleQ, singleQ.correctKeys)).toBe(true);
      expect(gradePracticeAnswer(singleQ, ['Z'])).toBe(false);
      // 多选顺序无关但必须全选对
      expect(
        gradePracticeAnswer(multiQ, [...multiQ.correctKeys].reverse())
      ).toBe(true);
      expect(gradePracticeAnswer(multiQ, [multiQ.correctKeys[0]])).toBe(false);
      expect(gradePracticeAnswer(boolQ, boolQ.correctKeys)).toBe(true);

      let p1 = createEmptyPracticeProgress('ST-11');
      // 答对一题
      const r1 = recordPracticeAttempt(p1, singleQ, singleQ.correctKeys);
      expect(r1.isCorrect).toBe(true);
      p1 = r1.next;
      expect(p1.wrongIds).toHaveLength(0);

      // 答错一题自动进入错题本
      const r2 = recordPracticeAttempt(p1, multiQ, ['D']);
      expect(r2.isCorrect).toBe(false);
      p1 = r2.next;
      expect(p1.wrongIds).toContain(multiQ.id);

      // 手动移出错题本
      p1 = removeQuestionFromWrongBook(p1, multiQ.id);
      expect(p1.wrongIds).not.toContain(multiQ.id);

      // 模拟交卷评分
      const paper = buildExamPaper(PRACTICE_QUESTIONS, {
        textbookId: 'TB-01',
        count: 5,
      });
      expect(paper).toHaveLength(5);
      const ansMap: Record<string, string[]> = {};
      paper.forEach((q, idx) => {
        ansMap[q.id] = idx < 4 ? q.correctKeys : ['WRONG'];
      });
      const examRes = submitExamPaper({
        progress: p1,
        paperQuestions: paper,
        answersMap: ansMap,
        scopeLabel: '《船舶柴油机》单元测试',
        durationSeconds: 95,
      });
      expect(examRes.summary.score).toBe(80);
      expect(examRes.summary.passed).toBe(true);
      expect(examRes.summary.correctCount).toBe(4);
      expect(examRes.next.wrongIds).toContain(paper[4].id);

      // 分用户本地持久化隔离
      expect(saveUserPracticeProgress(examRes.next)).toBe(true);
      const reloadedP1 = loadUserPracticeProgress('ST-11');
      const statsP1 = computePracticeStats(
        reloadedP1,
        PRACTICE_TEXTBOOKS,
        PRACTICE_QUESTIONS
      );
      expect(statsP1.bestExamScore).toBe(80);
      expect(statsP1.examCount).toBe(1);

      const p2 = loadUserPracticeProgress('ST-10');
      expect(Object.keys(p2.attempts)).toHaveLength(0);
    });
  });

  // ================= 船舶轮机专业深化与审计回归保障 (P0/P1/P2) =================
  describe('船舶轮机专业化与审计回归保障：编号一致、时间校验、LOTO安全、防自修自验、备件CSV与知识库准确性', () => {
    it('统一工单编号生成应符合 WO-YYYY-MMDD-NNN 且严格递增', () => {
      const fixedNow = new Date('2026-12-14T10:00:00');
      const no1 = generateNextWorkOrderNo(SEED_WORK_ORDERS, fixedNow);
      expect(no1).toBe('WO-2026-1214-027');
      const no2 = generateNextWorkOrderNo(
        [...SEED_WORK_ORDERS, { ...SEED_WORK_ORDERS[0], orderNo: no1 }],
        fixedNow
      );
      expect(no2).toBe('WO-2026-1214-028');
    });

    it('要求完成时间校验应拦截 1999-01-01 等历史倒挂日期并放行未来日期', () => {
      const now = new Date('2026-12-14T10:00:00');
      const past = validatePlanCompleteTime('1999-01-01 00:00', now);
      expect(past.valid).toBe(false);
      expect(past.reason).toContain('不可早于当前时间');

      const future = validatePlanCompleteTime('2026-12-15 18:00', now);
      expect(future.valid).toBe(true);
    });

    it('开工前强制 LOTO 安全核查（3 项全选方可开工）且严禁承修人自修自验', () => {
      const baseOrder: WorkOrder = JSON.parse(
        JSON.stringify(
          SEED_WORK_ORDERS.find(
            (w) => w.status === '待派单' && w.faultLevel === '高级'
          )!
        )
      );
      const admin = SEED_PERSONNEL.find((p) => p.id === 'ST-01')!;
      const supervisor = SEED_PERSONNEL.find((p) => p.id === 'ST-02')!;

      // 派给 ST-01（陈工）
      const dispatched = applyStatusTransition(baseOrder, '已派单', {
        operator: supervisor,
        assignee: admin,
      });
      expect(dispatched.success).toBe(true);
      if (!dispatched.success) return;

      // 仅勾选 2 项 LOTO 应被安全规程拦截
      const failLoto = applyStatusTransition(dispatched.order, '维修中', {
        operator: admin,
        requireLotoCheck: true,
        lotoChecklist: STANDARD_LOTO_CHECKLIST.slice(0, 2),
      });
      expect(failLoto.success).toBe(false);
      if (!failLoto.success) {
        expect(failLoto.reason).toContain('LOTO');
      }

      // 全部 3 项 LOTO 勾选后允许开工
      const okLoto = applyStatusTransition(dispatched.order, '维修中', {
        operator: admin,
        requireLotoCheck: true,
        lotoChecklist: [...STANDARD_LOTO_CHECKLIST],
      });
      expect(okLoto.success).toBe(true);
      if (!okLoto.success) return;
      expect(okLoto.order.lotoChecklist).toHaveLength(3);

      // 提请试车
      const testing = applyStatusTransition(okLoto.order, '试车中', {
        operator: admin,
        repairRecord: '完成吊缸换环并复装间隙',
        repairHours: 8,
      });
      expect(testing.success).toBe(true);
      if (!testing.success) return;

      // 承修人自己（ST-01）点击验收应被职责分离硬性拦截
      const selfAccept = applyStatusTransition(testing.order, '已验收', {
        operator: admin,
        repairHours: 8,
        satisfactionScore: 5,
        acceptanceComment: '试图自修自验',
      });
      expect(selfAccept.success).toBe(false);
      if (!selfAccept.success) {
        expect(selfAccept.reason).toContain('职责分离');
      }

      // 另一名轮机主管（ST-02）附带热工参数与电子签字验收成功
      const chiefAccept = applyStatusTransition(testing.order, '已验收', {
        operator: supervisor,
        repairHours: 8,
        satisfactionScore: 5,
        acceptanceComment: '试车各缸排温与爆发压力均衡合格',
        acceptedBySignature: '李工（大管轮 2/E）',
        trialMetrics: {
          exhaustTempC: 348,
          pmaxBar: 162,
          pcompBar: 132,
          scavengePressureBar: 2.9,
          lubeOilTempC: 53,
          lubeOilPressureBar: 4.3,
        },
      });
      expect(chiefAccept.success).toBe(true);
      if (!chiefAccept.success) return;
      expect(chiefAccept.order.acceptedBySignature).toBe('李工（大管轮 2/E）');
      expect(chiefAccept.order.trialMetrics?.pmaxBar).toBe(162);
    });

    it('108 条标准故障库不应存在不合理故障名与重复错别字，且支持缸号定位、PMS大修小时与备件CSV导出', () => {
      for (const flt of SEED_FAULTS) {
        expect(flt.faultName).not.toContain('气缸盖卡滞');
        expect(flt.faultName).not.toContain('空冷器卡滞');
        expect(flt.faultName).not.toContain('中冷器卡滞');
        for (const sp of flt.spareParts) {
          expect(sp.partName).not.toContain('组件组件');
        }
      }

      // 三型机均配置 PMS 计划大修小时数，且缸号选项按 6 缸 / 20V 机精确匹配
      for (const eng of SEED_ENGINES) {
        expect(eng.nextOverhaulHours).toBeGreaterThan(0);
      }
      const manEngine = SEED_ENGINES[0];
      const mtuEngine = SEED_ENGINES[2];
      expect(getCylinderUnitOptions(manEngine, '曲柄连杆机构', '活塞组件')).toContain('#1 缸');
      expect(getCylinderUnitOptions(mtuEngine, '曲柄连杆机构', '活塞组件')).toContain('A10 缸');
      expect(getCylinderUnitOptions(mtuEngine, '曲柄连杆机构', '活塞组件')).toContain('B10 缸');
      expect(getCylinderUnitOptions(manEngine, '增压进排气系统', '废气涡轮增压器')).toContain('T/C #1 增压器');

      // 备件库存表导出 CSV（含 UTF-8 BOM 与 15 项完整数据）
      const spareCsv = exportSpareCatalogToCsv(SEED_SPARE_CATALOG);
      expect(spareCsv.startsWith(UTF8_BOM)).toBe(true);
      expect(parseCsvText(spareCsv).records).toHaveLength(15);
    });

    it('7页核查报告回归：主管派工后具备开工/提试权限与改派能力，返修多轮累计工时且无评价单不计入满意度样本', () => {
      const admin = SEED_PERSONNEL.find((p) => p.id === 'ST-01')!;
      const supervisor = SEED_PERSONNEL.find((p) => p.id === 'ST-02')!;
      const seniorTech = SEED_PERSONNEL.find((p) => p.id === 'ST-03')!;

      expect(hasPermission(supervisor, 'start_repair')).toBe(true);
      expect(hasPermission(supervisor, 'submit_test')).toBe(true);

      const baseOrder: WorkOrder = JSON.parse(
        JSON.stringify(
          SEED_WORK_ORDERS.find(
            (w) => w.status === '待派单' && w.faultLevel === '高级'
          )!
        )
      );

      // 管理员派高级单给维修主管李工
      const r1 = applyStatusTransition(baseOrder, '已派单', {
        operator: admin,
        assignee: supervisor,
      });
      expect(r1.success).toBe(true);
      if (!r1.success) return;

      // 支持带原因改派给其他高级人员（空原因拦截，填原因成功）
      expect(
        applyReassignWorkOrder(r1.order, seniorTech, admin, '').success
      ).toBe(false);
      const reassigned = applyReassignWorkOrder(
        r1.order,
        seniorTech,
        admin,
        '李工值班换班交接'
      );
      expect(reassigned.success).toBe(true);
      if (!reassigned.success) return;
      expect(reassigned.order.assigneeId).toBe(seniorTech.id);

      // 开工 -> 第一轮 2.5h -> 退回 -> 第二轮 1.0h -> 累计应为 3.5h 且保留两轮说明
      const r2 = applyStatusTransition(reassigned.order, '维修中', {
        operator: seniorTech,
        requireLotoCheck: true,
        lotoChecklist: [...STANDARD_LOTO_CHECKLIST],
      });
      expect(r2.success).toBe(true);
      if (!r2.success) return;

      const r3 = applyStatusTransition(r2.order, '试车中', {
        operator: seniorTech,
        repairRecord: '第一轮：拆检并更换磨损密封组件',
        repairHours: 2.5,
      });
      expect(r3.success).toBe(true);
      if (!r3.success) return;
      expect(r3.order.repairHours).toBe(2.5);

      const r4 = applyStatusTransition(r3.order, '维修中', {
        operator: supervisor,
        rollbackReason: '高负荷试车仍有渗漏，退回二次复检',
      });
      expect(r4.success).toBe(true);
      if (!r4.success) return;

      const r5 = applyStatusTransition(r4.order, '试车中', {
        operator: seniorTech,
        repairRecord: '第二轮：重新研磨结合面并复紧螺栓',
        repairHours: 1.0,
      });
      expect(r5.success).toBe(true);
      if (!r5.success) return;
      expect(r5.order.repairHours).toBe(3.5);
      expect(r5.order.repairRounds).toHaveLength(2);
      expect(r5.order.repairRecord).toContain('第一轮');
      expect(r5.order.repairRecord).toContain('第二轮');

      // 无评价验收（satisfactionScore=undefined）应允许闭环且不计入满意度统计样本
      const r6 = applyStatusTransition(r5.order, '已验收', {
        operator: supervisor,
        repairHours: 3.5,
        satisfactionScore: undefined,
        acceptanceComment: '试车合格，船方暂未打分',
      });
      expect(r6.success).toBe(true);
      if (!r6.success) return;
      expect(r6.order.satisfactionScore).toBeUndefined();
      const kpisWithUnrated = computeDashboardKPIs([r6.order]);
      expect(kpisWithUnrated.acceptedOrders).toBe(1);
      expect(kpisWithUnrated.satisfactionSampleCount).toBe(0);
      expect(kpisWithUnrated.avgSatisfaction).toBe(0);
    });

    it('7页核查报告回归：错表 CSV 零写入、文件内重号拦截、JSON 严格校验且完整恢复 spareCatalog', () => {
      // 1. 仅含“序号、备注”的错表 CSV 必须 0 行通过
      const badParsed = parseCsvText('序号,备注\r\n1,测试');
      const badRes = importWorkOrdersFromCsv(
        badParsed.records,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS,
        SEED_FAULTS,
        SEED_PERSONNEL
      );
      expect(badRes.imported).toHaveLength(0);
      expect(badRes.errors.length).toBeGreaterThan(0);

      // 2. 同一 CSV 内存在两行同编号工单应拦截重复行
      const validCsv = exportWorkOrdersToCsv(
        SEED_WORK_ORDERS.slice(0, 1),
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS,
        SEED_FAULTS
      );
      const dupCsvLines = validCsv.split('\r\n');
      const dupCsv = [dupCsvLines[0], dupCsvLines[1], dupCsvLines[1]].join('\r\n');
      const dupRes = importWorkOrdersFromCsv(
        parseCsvText(dupCsv).records,
        SEED_ENGINES,
        SEED_SYSTEMS,
        SEED_COMPONENTS,
        SEED_FAULTS,
        SEED_PERSONNEL
      );
      expect(dupRes.imported).toHaveLength(1);
      expect(dupRes.duplicateInFileCount).toBe(1);

      // 3. JSON 备份校验应拦截含空对象的工单，并完整保留修改后的 spareCatalog（如 SP-001=19）
      const seedState = createSeedAppState();
      const backup = buildBackupPayload(seedState, '备件恢复测试');
      backup.spareCatalog = (backup.spareCatalog || []).map((sp) =>
        sp.partCode === 'SP-001' ? { ...sp, stockQuantity: 19 } : sp
      );
      const checkedGood = validateBackupJson(JSON.stringify(backup));
      expect(checkedGood.valid).toBe(true);
      if (checkedGood.valid) {
        const sp001 = checkedGood.payload.spareCatalog?.find(
          (s) => s.partCode === 'SP-001'
        );
        expect(sp001?.stockQuantity).toBe(19);
      }

      const corrupted = { ...backup, workOrders: [{}] };
      expect(validateBackupJson(JSON.stringify(corrupted)).valid).toBe(false);
    });

    it('7页核查报告回归：台账外备件编码标为「待核实」，且模拟考交白卷不虚增刷题进度与错题本', () => {
      const catalogCodes = new Set(SEED_SPARE_CATALOG.map((s) => s.partCode));
      for (const flt of SEED_FAULTS) {
        for (const sp of flt.spareParts) {
          if (!catalogCodes.has(sp.partCode)) {
            expect(sp.stockStatus).toBe('待核实');
            expect(sp.partCode.startsWith('SP-EXT-')).toBe(true);
          }
        }
      }

      // 10 题综合模拟考交白卷（未答任何一题）：0 分、刷题进度保持 0、错题本保持 0
      const emptyProgress = createEmptyPracticeProgress('ST-12');
      const paper = buildExamPaper(PRACTICE_QUESTIONS, { count: 10 });
      const blankRes = submitExamPaper({
        progress: emptyProgress,
        paperQuestions: paper,
        answersMap: {},
        scopeLabel: '空白交卷测试',
        durationSeconds: 5,
      });
      expect(blankRes.summary.score).toBe(0);
      expect(blankRes.summary.answeredCount).toBe(0);
      expect(blankRes.summary.unansweredCount).toBe(10);
      expect(blankRes.summary.wrongCount).toBe(0);
      expect(Object.keys(blankRes.next.attempts)).toHaveLength(0);
      expect(blankRes.next.wrongIds).toHaveLength(0);
    });

    it('交互式三维数字孪生引擎：三型柴油机均具备专属三维构型、12个可拾取部件及红/橙/黄/绿四色健康联动', () => {
      const [g60, w46, m40] = SEED_ENGINES;
      expect(resolveEngineArchitecture(g60)).toBe('two_stroke_crosshead');
      expect(resolveEngineArchitecture(w46)).toBe('four_stroke_inline');
      expect(resolveEngineArchitecture(m40)).toBe('four_stroke_v20');

      for (const eng of SEED_ENGINES) {
        const comps = SEED_COMPONENTS.filter((c) => c.engineId === eng.id);
        const orders = SEED_WORK_ORDERS.filter((w) => w.engineId === eng.id);
        const built = buildDieselEngine3DScene(
          resolveEngineArchitecture(eng),
          comps
        );
        expect(built.componentNodes.size).toBe(12);

        const states = new Set<string>();
        for (const comp of comps) {
          const node = built.componentNodes.get(comp.id);
          expect(node).toBeDefined();
          expect(node!.interactiveMeshes.length).toBeGreaterThan(0);
          expect(node!.interactiveMeshes[0].userData.componentId).toBe(comp.id);

          const health = evaluateComponentHealth(comp, eng, orders);
          states.add(health.state);
        }
        // 每台种子柴油机均同时具备 红(fault)、橙(repairing)、黄(maintenance_due)、绿(normal) 四色状态
        expect(states.has('fault')).toBe(true);
        expect(states.has('repairing')).toBe(true);
        expect(states.has('maintenance_due')).toBe(true);
        expect(states.has('normal')).toBe(true);

        built.dispose();
      }
    });

    it('智能故障相似案例推荐引擎：根据故障现象准确检索历史工单（含已验收/曾返修）与 108 条知识库', () => {
      const res = rankSimilarCasesLocally({
        queryText: '高负荷运行涡轮增压器喘振，增压压力波动并伴随积垢效率下降',
        workOrders: SEED_WORK_ORDERS,
        faults: SEED_FAULTS,
        engines: SEED_ENGINES,
        systems: SEED_SYSTEMS,
        components: SEED_COMPONENTS,
      });

      expect(res.workOrderMatches.length).toBeGreaterThan(0);
      expect(res.faultMatches.length).toBeGreaterThan(0);
      // 应召回含返修历史的增压器案例 WO-2026-1124-018 及已验收案例 WO-2026-1122-014
      const matchedNos = res.workOrderMatches.map((m) => m.order.orderNo);
      expect(
        matchedNos.some(
          (no) => no === 'WO-2026-1124-018' || no === 'WO-2026-1122-014'
        )
      ).toBe(true);

      const reworkOrder = SEED_WORK_ORDERS.find(
        (w) => w.orderNo === 'WO-2026-1124-018'
      )!;
      const reworkMeta = formatWorkOrderResultMeta(reworkOrder);
      expect(reworkMeta.label).toContain('曾返修');
      expect(reworkMeta.tone).toBe('rework');

      const acceptedOrder = SEED_WORK_ORDERS.find(
        (w) => w.orderNo === 'WO-2026-1122-014'
      )!;
      expect(formatWorkOrderResultMeta(acceptedOrder).label).toBe('已验收');
      expect(formatWorkOrderHistoryHours(acceptedOrder)).toMatch(/h$/);
    });
  });
});
