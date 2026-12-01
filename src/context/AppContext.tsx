import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AppDataState,
  DbStatusInfo,
  EngineModel,
  EquipmentComponent,
  FaultDefinition,
  LocalSnapshotRecord,
  MenuKey,
  Personnel,
  Priority,
  SystemBackupPayload,
  ToastMessage,
  WorkOrder,
  WorkOrderStatus,
} from '../types';
import {
  applyStatusTransition,
  formatTimestamp,
  validateStatusTransition,
} from '../utils/stateMachine';
import {
  canAccessMenu,
  getPermissionDenyReason,
  hasPermission,
} from '../utils/rbac';
import {
  buildBackupPayload,
  createSeedAppState,
  loadLocalSnapshots,
  loadPersistedState,
  saveLocalSnapshots,
  savePersistedState,
} from '../utils/storage';
import {
  deleteSnapshotFromBackend,
  fetchBackendBootstrap,
  saveSnapshotToBackend,
  syncStateToBackend,
} from '../utils/apiClient';
import { formatSparePartsText } from '../utils/csvHelper';

export interface CreateWorkOrderInput {
  engineId: string;
  systemId: string;
  componentId: string;
  faultId: string;
  sparePartsHint?: string;
  faultDescription: string;
  priority: Priority;
  reportedBy: string;
  planCompleteTime: string;
}

export interface QuickCreateDraft {
  engineId?: string;
  systemId?: string;
  componentId?: string;
  faultId?: string;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

interface AppContextValue {
  state: AppDataState;
  dbStatus: DbStatusInfo;
  refreshFromDatabase: () => Promise<void>;
  currentUser: Personnel;
  activeMenu: MenuKey;
  setActiveMenu: (menu: MenuKey) => void;
  workOrderStatusPreset: WorkOrderStatus | 'ALL';
  setWorkOrderStatusPreset: (status: WorkOrderStatus | 'ALL') => void;
  quickCreateDraft: QuickCreateDraft | null;
  openQuickCreateWorkOrder: (draft?: QuickCreateDraft) => void;
  clearQuickCreateDraft: () => void;
  switchUser: (userId: string) => void;

  // F1 Equipment
  addEngine: (engine: Omit<EngineModel, 'id'>) => ActionResult<EngineModel>;
  updateEngine: (engine: EngineModel) => ActionResult;
  addComponent: (
    comp: Omit<EquipmentComponent, 'id'>
  ) => ActionResult<EquipmentComponent>;
  updateComponent: (comp: EquipmentComponent) => ActionResult;

  // F2 / F9 Fault dictionary
  addFault: (fault: Omit<FaultDefinition, 'id'>) => ActionResult<FaultDefinition>;
  updateFault: (fault: FaultDefinition) => ActionResult;
  deleteFault: (faultId: string) => ActionResult;

  // F3 / F4 / F5 Work orders
  createWorkOrder: (input: CreateWorkOrderInput) => ActionResult<WorkOrder>;
  dispatchWorkOrder: (
    orderId: string,
    assigneeId: string,
    comment?: string
  ) => ActionResult<WorkOrder>;
  startRepairWorkOrder: (
    orderId: string,
    comment?: string
  ) => ActionResult<WorkOrder>;
  submitWorkOrderForTest: (
    orderId: string,
    repairRecord: string,
    repairHours: number
  ) => ActionResult<WorkOrder>;
  acceptWorkOrder: (
    orderId: string,
    repairHours: number,
    satisfactionScore: number,
    acceptanceComment: string
  ) => ActionResult<WorkOrder>;
  rejectTestWorkOrder: (
    orderId: string,
    rollbackReason: string
  ) => ActionResult<WorkOrder>;
  attemptDirectTransition: (
    orderId: string,
    targetStatus: WorkOrderStatus
  ) => ActionResult;

  // F7 Import/Export helpers
  importWorkOrdersBatch: (
    orders: WorkOrder[],
    mode: 'append' | 'replace'
  ) => ActionResult;
  importFaultsBatch: (
    faults: FaultDefinition[],
    mode: 'append' | 'replace'
  ) => ActionResult;
  importPersonnelBatch: (
    personnel: Personnel[],
    mode: 'append' | 'replace'
  ) => ActionResult;
  restoreFromBackupPayload: (payload: SystemBackupPayload) => ActionResult;

  // F9 Settings / Snapshots / Clear & Reset
  snapshots: LocalSnapshotRecord[];
  createLocalSnapshot: (label: string) => ActionResult<LocalSnapshotRecord>;
  restoreLocalSnapshot: (snapshotId: string) => ActionResult;
  deleteLocalSnapshot: (snapshotId: string) => ActionResult;
  clearDemoWorkOrders: () => ActionResult;
  resetAllToSeedData: () => ActionResult;
  updatePersonnelSkill: (
    userId: string,
    skillLevel: Personnel['skillLevel']
  ) => ActionResult;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (
    type: ToastMessage['type'],
    title: string,
    description?: string
  ) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<AppDataState>(() => loadPersistedState());
  const [snapshots, setSnapshots] = useState<LocalSnapshotRecord[]>(() =>
    loadLocalSnapshots()
  );
  const [dbStatus, setDbStatus] = useState<DbStatusInfo>({
    mode: 'local',
    database: '浏览器本地存储 (localStorage 离线模式)',
  });
  const sqliteConnectedRef = useRef(false);
  const skipNextSyncRef = useRef(false);

  const [activeMenu, setActiveMenuRaw] = useState<MenuKey>('dashboard');
  const [workOrderStatusPreset, setWorkOrderStatusPreset] = useState<
    WorkOrderStatus | 'ALL'
  >('ALL');
  const [quickCreateDraft, setQuickCreateDraft] =
    useState<QuickCreateDraft | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentUser = useMemo(() => {
    return (
      state.personnel.find((p) => p.id === state.currentUserId) ||
      state.personnel[0]
    );
  }, [state.personnel, state.currentUserId]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `TOAST-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setToasts((prev) => [...prev.slice(-4), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // 启动时自动探测 SQLite 后端数据库：连通则切换为真实 SQLite 持久化模式，否则自动保持离线本地模式
  const refreshFromDatabase = useCallback(async () => {
    const boot = await fetchBackendBootstrap();
    if (boot.connected && boot.state) {
      sqliteConnectedRef.current = true;
      skipNextSyncRef.current = true;
      setState(boot.state);
      if (boot.snapshots) setSnapshots(boot.snapshots);
      if (boot.dbStats) setDbStatus(boot.dbStats);
    }
  }, []);

  useEffect(() => {
    void refreshFromDatabase();
  }, [refreshFromDatabase]);

  // 每次状态变更：双写本地 localStorage + 若已连接 SQLite 后端则实时事务写入 marine_diesel.db
  useEffect(() => {
    savePersistedState(state);
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    if (sqliteConnectedRef.current) {
      void syncStateToBackend(state).then((stats) => {
        if (stats) setDbStatus(stats);
      });
    }
  }, [state]);

  useEffect(() => {
    saveLocalSnapshots(snapshots);
  }, [snapshots]);

  const setActiveMenu = useCallback(
    (menu: MenuKey) => {
      if (!canAccessMenu(currentUser, menu)) {
        pushToast(
          'error',
          '菜单访问受限（RBAC 权限拦截）',
          `当前角色【${currentUser.roleLabel}】无权访问该模块，请切换具备相应权限的角色账号。`
        );
        return;
      }
      setActiveMenuRaw(menu);
    },
    [currentUser, pushToast]
  );

  const switchUser = useCallback(
    (userId: string) => {
      const target = state.personnel.find((p) => p.id === userId);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        currentUserId: target.id,
        lastModifiedAt: formatTimestamp(),
      }));
      setActiveMenuRaw((curr) =>
        canAccessMenu(target, curr) ? curr : 'dashboard'
      );
      pushToast(
        'info',
        `已切换登录用户：${target.name}（${target.jobTitle}）`,
        `当前角色【${target.roleLabel}】｜资质等级【${target.skillLevel}】｜菜单与操作权限已实时刷新`
      );
    },
    [state.personnel, pushToast]
  );

  const openQuickCreateWorkOrder = useCallback(
    (draft?: QuickCreateDraft) => {
      setQuickCreateDraft(draft || {});
      setActiveMenuRaw('workorders');
    },
    []
  );

  const clearQuickCreateDraft = useCallback(() => {
    setQuickCreateDraft(null);
  }, []);

  // ============ F1 设备管理 ============
  const addEngine = useCallback(
    (engine: Omit<EngineModel, 'id'>): ActionResult<EngineModel> => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const created: EngineModel = {
        ...engine,
        id: `EQ-NEW-${String(state.engines.length + 1).padStart(3, '0')}`,
      };
      setState((prev) => ({
        ...prev,
        engines: [...prev.engines, created],
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '整机台账新增成功', `${created.name} 已写入数据库`);
      return { ok: true, message: '新增成功', data: created };
    },
    [currentUser, state.engines.length, pushToast]
  );

  const updateEngine = useCallback(
    (engine: EngineModel): ActionResult => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        engines: prev.engines.map((e) => (e.id === engine.id ? engine : e)),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '整机台账已更新', engine.name);
      return { ok: true, message: '更新成功' };
    },
    [currentUser, pushToast]
  );

  const addComponent = useCallback(
    (comp: Omit<EquipmentComponent, 'id'>): ActionResult<EquipmentComponent> => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const created: EquipmentComponent = {
        ...comp,
        id: `CP-NEW-${Date.now().toString().slice(-4)}`,
      };
      setState((prev) => ({
        ...prev,
        components: [...prev.components, created],
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '二级部件新增成功', created.name);
      return { ok: true, message: '新增成功', data: created };
    },
    [currentUser, pushToast]
  );

  const updateComponent = useCallback(
    (comp: EquipmentComponent): ActionResult => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        components: prev.components.map((c) => (c.id === comp.id ? comp : c)),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '二级部件已更新', comp.name);
      return { ok: true, message: '更新成功' };
    },
    [currentUser, pushToast]
  );

  // ============ F2 / F9 故障字典管理 ============
  const addFault = useCallback(
    (fault: Omit<FaultDefinition, 'id'>): ActionResult<FaultDefinition> => {
      if (!hasPermission(currentUser, 'manage_faults')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_faults');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const created: FaultDefinition = {
        ...fault,
        id: `FT-CUS-${Date.now().toString().slice(-4)}`,
      };
      setState((prev) => ({
        ...prev,
        faults: [created, ...prev.faults],
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        '故障字典新增成功',
        `【${created.faultLevel}】${created.faultName}`
      );
      return { ok: true, message: '故障字典新增成功', data: created };
    },
    [currentUser, pushToast]
  );

  const updateFault = useCallback(
    (fault: FaultDefinition): ActionResult => {
      if (!hasPermission(currentUser, 'manage_faults')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_faults');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        faults: prev.faults.map((f) => (f.id === fault.id ? fault : f)),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '故障字典已更新', fault.faultName);
      return { ok: true, message: '更新成功' };
    },
    [currentUser, pushToast]
  );

  const deleteFault = useCallback(
    (faultId: string): ActionResult => {
      if (!hasPermission(currentUser, 'manage_faults')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_faults');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const inUse = state.workOrders.some((w) => w.faultId === faultId);
      if (inUse) {
        const msg = '该故障条目已被历史工单引用，为保证台账溯源完整，禁止删除。';
        pushToast('warning', '无法删除故障字典', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        faults: prev.faults.filter((f) => f.id !== faultId),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '已删除故障字典条目');
      return { ok: true, message: '删除成功' };
    },
    [currentUser, state.workOrders, pushToast]
  );

  // ============ F3 / F4 / F5 工单生命周期 ============
  const createWorkOrder = useCallback(
    (input: CreateWorkOrderInput): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'create_workorder')) {
        const msg = getPermissionDenyReason(currentUser, 'create_workorder');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }

      const fault = state.faults.find((f) => f.id === input.faultId);
      if (!fault) {
        return { ok: false, message: '请选择有效的四级联动标准故障条目。' };
      }
      if (
        fault.engineId !== input.engineId ||
        fault.systemId !== input.systemId ||
        fault.componentId !== input.componentId
      ) {
        return {
          ok: false,
          message: '四级设备-故障关联不一致，请重新选择整机→系统→部件→故障。',
        };
      }

      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
      const seq = String(state.workOrders.length + 27).padStart(3, '0');
      const timestamp = formatTimestamp(now);
      const orderNo = `WO-${dateStr}-${seq}`;

      const newOrder: WorkOrder = {
        id: `WO-${Date.now()}`,
        orderNo,
        engineId: input.engineId,
        systemId: input.systemId,
        componentId: input.componentId,
        faultId: fault.id,
        faultLevel: fault.faultLevel,
        sparePartsHint:
          input.sparePartsHint?.trim() || formatSparePartsText(fault.spareParts),
        spareParts: fault.spareParts,
        faultDescription: input.faultDescription.trim(),
        priority: input.priority,
        reportedBy: input.reportedBy.trim(),
        planCompleteTime: input.planCompleteTime.trim(),
        status: '待派单',
        createdAt: timestamp,
        updatedAt: timestamp,
        rollbackCount: 0,
        logs: [
          {
            id: `LOG-${Date.now()}`,
            timestamp,
            fromStatus: '新建',
            toStatus: '待派单',
            operatorId: currentUser.id,
            operatorName: currentUser.name,
            operatorRole: currentUser.roleLabel,
            actionLabel: '创建维修工单',
            comment: `新建【${fault.faultLevel}】故障工单，备件提示已自动关联，待派工。`,
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        workOrders: [newOrder, ...prev.workOrders],
        lastModifiedAt: timestamp,
      }));
      pushToast(
        'success',
        `工单创建成功：${newOrder.orderNo}`,
        `已自动匹配【${newOrder.faultLevel}】故障等级及备件清单，状态：待派单`
      );
      return { ok: true, message: '创建成功', data: newOrder };
    },
    [currentUser, state.faults, state.workOrders.length, pushToast]
  );

  const dispatchWorkOrder = useCallback(
    (
      orderId: string,
      assigneeId: string,
      comment?: string
    ): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'dispatch_workorder')) {
        const msg = getPermissionDenyReason(currentUser, 'dispatch_workorder');
        pushToast('error', '派工权限拦截', msg);
        return { ok: false, message: msg };
      }
      const order = state.workOrders.find((w) => w.id === orderId);
      const assignee = state.personnel.find((p) => p.id === assigneeId);
      if (!order) return { ok: false, message: '未找到指定工单。' };

      const result = applyStatusTransition(order, '已派单', {
        operator: currentUser,
        assignee,
        comment,
      });
      if (!result.success) {
        pushToast('error', '派工拦截', result.reason);
        return { ok: false, message: result.reason };
      }

      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) =>
          w.id === orderId ? result.order : w
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        `派工成功：${order.orderNo}`,
        `已指派给【${assignee?.name}（${assignee?.skillLevel}）】，状态流转至【已派单】`
      );
      return { ok: true, message: '派工成功', data: result.order };
    },
    [currentUser, state.workOrders, state.personnel, pushToast]
  );

  const startRepairWorkOrder = useCallback(
    (orderId: string, comment?: string): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'start_repair')) {
        const msg = getPermissionDenyReason(currentUser, 'start_repair');
        pushToast('error', '操作权限拦截', msg);
        return { ok: false, message: msg };
      }
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '未找到指定工单。' };

      if (
        currentUser.role === 'technician' &&
        order.assigneeId &&
        order.assigneeId !== currentUser.id
      ) {
        const msg = `仅承接人【${order.assigneeName}】或管理员可对该工单执行接单开工操作。`;
        pushToast('warning', '非本人承接工单', msg);
        return { ok: false, message: msg };
      }

      const result = applyStatusTransition(order, '维修中', {
        operator: currentUser,
        comment,
      });
      if (!result.success) {
        pushToast('error', '状态机拦截', result.reason);
        return { ok: false, message: result.reason };
      }

      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) =>
          w.id === orderId ? result.order : w
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        `已接单开工：${order.orderNo}`,
        '工单状态已流转：已派单 → 维修中'
      );
      return { ok: true, message: '开工成功', data: result.order };
    },
    [currentUser, state.workOrders, pushToast]
  );

  const submitWorkOrderForTest = useCallback(
    (
      orderId: string,
      repairRecord: string,
      repairHours: number
    ): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'submit_test')) {
        const msg = getPermissionDenyReason(currentUser, 'submit_test');
        pushToast('error', '操作权限拦截', msg);
        return { ok: false, message: msg };
      }
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '未找到指定工单。' };

      if (
        currentUser.role === 'technician' &&
        order.assigneeId &&
        order.assigneeId !== currentUser.id
      ) {
        const msg = `仅承接人【${order.assigneeName}】或管理员可提请试车。`;
        pushToast('warning', '非本人承接工单', msg);
        return { ok: false, message: msg };
      }

      const result = applyStatusTransition(order, '试车中', {
        operator: currentUser,
        repairRecord,
        repairHours,
      });
      if (!result.success) {
        pushToast('error', '状态机拦截', result.reason);
        return { ok: false, message: result.reason };
      }

      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) =>
          w.id === orderId ? result.order : w
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        `已提请试车：${order.orderNo}`,
        '工单状态已流转：维修中 → 试车中，等待主管验收'
      );
      return { ok: true, message: '提请试车成功', data: result.order };
    },
    [currentUser, state.workOrders, pushToast]
  );

  const acceptWorkOrder = useCallback(
    (
      orderId: string,
      repairHours: number,
      satisfactionScore: number,
      acceptanceComment: string
    ): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'accept_workorder')) {
        const msg = getPermissionDenyReason(currentUser, 'accept_workorder');
        pushToast('error', '验收权限拦截', msg);
        return { ok: false, message: msg };
      }
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '未找到指定工单。' };

      const result = applyStatusTransition(order, '已验收', {
        operator: currentUser,
        repairHours,
        satisfactionScore,
        acceptanceComment,
      });
      if (!result.success) {
        pushToast('error', '验收校验拦截', result.reason);
        return { ok: false, message: result.reason };
      }

      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) =>
          w.id === orderId ? result.order : w
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        `工单验收通过：${order.orderNo}`,
        `实际耗时 ${repairHours}h｜满意度 ${satisfactionScore} 分｜看板 KPI 已同步刷新`
      );
      return { ok: true, message: '验收通过', data: result.order };
    },
    [currentUser, state.workOrders, pushToast]
  );

  const rejectTestWorkOrder = useCallback(
    (orderId: string, rollbackReason: string): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'reject_test')) {
        const msg = getPermissionDenyReason(currentUser, 'reject_test');
        pushToast('error', '试车回退权限拦截', msg);
        return { ok: false, message: msg };
      }
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '未找到指定工单。' };

      const result = applyStatusTransition(order, '维修中', {
        operator: currentUser,
        rollbackReason,
      });
      if (!result.success) {
        pushToast('error', '状态机拦截', result.reason);
        return { ok: false, message: result.reason };
      }

      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) =>
          w.id === orderId ? result.order : w
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'warning',
        `试车不通过已回退：${order.orderNo}`,
        `工单已回退至【维修中】重修（累计回退 ${result.order.rollbackCount} 次）`
      );
      return { ok: true, message: '已回退维修中', data: result.order };
    },
    [currentUser, state.workOrders, pushToast]
  );

  const attemptDirectTransition = useCallback(
    (orderId: string, targetStatus: WorkOrderStatus): ActionResult => {
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '工单不存在' };
      const check = validateStatusTransition(order, targetStatus);
      if (!check.allowed) {
        pushToast('error', '状态机非法跳步拦截', check.reason);
        return { ok: false, message: check.reason || '非法流转' };
      }
      return {
        ok: true,
        message: `状态【${order.status}】→【${targetStatus}】属于合法下一步，请使用下方对应业务按钮填写流转信息。`,
      };
    },
    [state.workOrders, pushToast]
  );

  // ============ F7 数据导入 ============
  const importWorkOrdersBatch = useCallback(
    (orders: WorkOrder[], mode: 'append' | 'replace'): ActionResult => {
      if (!hasPermission(currentUser, 'import_export')) {
        const msg = getPermissionDenyReason(currentUser, 'import_export');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => {
        const existingNos = new Set(prev.workOrders.map((w) => w.orderNo));
        const deduped = orders.filter((o) => !existingNos.has(o.orderNo));
        const nextOrders =
          mode === 'replace' ? orders : [...deduped, ...prev.workOrders];
        return {
          ...prev,
          workOrders: nextOrders,
          lastModifiedAt: formatTimestamp(),
        };
      });
      pushToast(
        'success',
        '工单 CSV 导入成功',
        `已${mode === 'replace' ? '覆盖替换' : '增量追加'}导入 ${orders.length} 条工单记录，看板指标已刷新`
      );
      return { ok: true, message: `成功导入 ${orders.length} 条工单` };
    },
    [currentUser, pushToast]
  );

  const importFaultsBatch = useCallback(
    (faults: FaultDefinition[], mode: 'append' | 'replace'): ActionResult => {
      if (!hasPermission(currentUser, 'import_export')) {
        const msg = getPermissionDenyReason(currentUser, 'import_export');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => {
        const existingCodes = new Set(prev.faults.map((f) => f.code));
        const deduped = faults.filter((f) => !existingCodes.has(f.code));
        return {
          ...prev,
          faults: mode === 'replace' ? faults : [...deduped, ...prev.faults],
          lastModifiedAt: formatTimestamp(),
        };
      });
      pushToast(
        'success',
        '故障库 CSV 导入成功',
        `已${mode === 'replace' ? '覆盖替换' : '增量追加'} ${faults.length} 条标准故障记录`
      );
      return { ok: true, message: `成功导入 ${faults.length} 条故障记录` };
    },
    [currentUser, pushToast]
  );

  const importPersonnelBatch = useCallback(
    (personnel: Personnel[], mode: 'append' | 'replace'): ActionResult => {
      if (!hasPermission(currentUser, 'import_export')) {
        const msg = getPermissionDenyReason(currentUser, 'import_export');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => {
        const existingIds = new Set(prev.personnel.map((p) => p.employeeNo));
        const deduped = personnel.filter(
          (p) => !existingIds.has(p.employeeNo)
        );
        const nextList =
          mode === 'replace' && personnel.length > 0
            ? personnel
            : [...prev.personnel, ...deduped];
        const stillHasCurr = nextList.some((p) => p.id === prev.currentUserId);
        return {
          ...prev,
          personnel: nextList,
          currentUserId: stillHasCurr ? prev.currentUserId : nextList[0].id,
          lastModifiedAt: formatTimestamp(),
        };
      });
      pushToast(
        'success',
        '人员名单 CSV 导入成功',
        `已载入 ${personnel.length} 名运维人员信息`
      );
      return { ok: true, message: `成功导入 ${personnel.length} 名人员` };
    },
    [currentUser, pushToast]
  );

  const restoreFromBackupPayload = useCallback(
    (payload: SystemBackupPayload): ActionResult => {
      if (
        !hasPermission(currentUser, 'backup_restore') &&
        !hasPermission(currentUser, 'import_export')
      ) {
        const msg = getPermissionDenyReason(currentUser, 'backup_restore');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => {
        const validUser = payload.personnel.find(
          (p) => p.id === prev.currentUserId
        );
        return {
          schemaVersion: payload.schemaVersion || '2.0.0',
          currentUserId:
            validUser?.id || payload.personnel[0]?.id || prev.currentUserId,
          engines: payload.engines,
          systems: payload.systems,
          components: payload.components,
          spareCatalog: payload.spareCatalog || prev.spareCatalog,
          faults: payload.faults,
          personnel: payload.personnel,
          workOrders: payload.workOrders,
          lastModifiedAt: formatTimestamp(),
        };
      });
      pushToast(
        'success',
        '全量业务数据恢复成功',
        `已恢复 ${payload.engines.length} 型整机、${payload.faults.length} 条故障库及 ${payload.workOrders.length} 条工单`
      );
      return { ok: true, message: '数据恢复成功' };
    },
    [currentUser, pushToast]
  );

  // ============ F9 系统设置：本地/SQLite快照、清空与重置 ============
  const createLocalSnapshot = useCallback(
    (label: string): ActionResult<LocalSnapshotRecord> => {
      if (!hasPermission(currentUser, 'backup_restore')) {
        const msg = getPermissionDenyReason(currentUser, 'backup_restore');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const payload = buildBackupPayload(state, label);
      const record: LocalSnapshotRecord = {
        id: `SNAP-${Date.now()}`,
        createdAt: formatTimestamp(),
        label: label.trim() || '手动系统快照',
        operatorName: currentUser.name,
        summary: {
          engines: state.engines.length,
          systems: state.systems.length,
          components: state.components.length,
          faults: state.faults.length,
          personnel: state.personnel.length,
          workOrders: state.workOrders.length,
        },
        payload,
      };
      setSnapshots((prev) => [record, ...prev].slice(0, 10));
      if (sqliteConnectedRef.current) {
        void saveSnapshotToBackend(record).then((stats) => {
          if (stats) setDbStatus(stats);
        });
      }
      pushToast(
        'success',
        '系统快照创建成功',
        `${record.label}（工单 ${record.summary.workOrders} 条，已同步持久化）`
      );
      return { ok: true, message: '快照创建成功', data: record };
    },
    [currentUser, state, pushToast]
  );

  const restoreLocalSnapshot = useCallback(
    (snapshotId: string): ActionResult => {
      if (!hasPermission(currentUser, 'backup_restore')) {
        const msg = getPermissionDenyReason(currentUser, 'backup_restore');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const snap = snapshots.find((s) => s.id === snapshotId);
      if (!snap) return { ok: false, message: '未找到指定备份快照。' };
      return restoreFromBackupPayload(snap.payload);
    },
    [currentUser, snapshots, restoreFromBackupPayload, pushToast]
  );

  const deleteLocalSnapshot = useCallback(
    (snapshotId: string): ActionResult => {
      if (!hasPermission(currentUser, 'backup_restore')) {
        const msg = getPermissionDenyReason(currentUser, 'backup_restore');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
      if (sqliteConnectedRef.current) {
        void deleteSnapshotFromBackend(snapshotId).then((stats) => {
          if (stats) setDbStatus(stats);
        });
      }
      pushToast('info', '已删除历史备份快照');
      return { ok: true, message: '已删除' };
    },
    [currentUser, pushToast]
  );

  const clearDemoWorkOrders = useCallback((): ActionResult => {
    if (!hasPermission(currentUser, 'clear_data')) {
      const msg = getPermissionDenyReason(currentUser, 'clear_data');
      pushToast('error', '权限拦截', msg);
      return { ok: false, message: msg };
    }
    setState((prev) => ({
      ...prev,
      workOrders: [],
      lastModifiedAt: formatTimestamp(),
    }));
    pushToast(
      'warning',
      '演示工单已清空',
      '保留基础设备树、故障字典与人员台账，全部工单记录已清空并持久化保存'
    );
    return { ok: true, message: '演示工单已清空' };
  }, [currentUser, pushToast]);

  const resetAllToSeedData = useCallback((): ActionResult => {
    if (!hasPermission(currentUser, 'clear_data')) {
      const msg = getPermissionDenyReason(currentUser, 'clear_data');
      pushToast('error', '权限拦截', msg);
      return { ok: false, message: msg };
    }
    const seed = createSeedAppState();
    setState({
      ...seed,
      currentUserId: currentUser.id,
    });
    pushToast(
      'success',
      '已恢复出厂全量演示数据',
      '三型主机（MAN/Wärtsilä/MTU）、36部件、108故障库、15名人员与20条演示工单已重新载入'
    );
    return { ok: true, message: '已恢复出厂演示数据' };
  }, [currentUser, pushToast]);

  const updatePersonnelSkill = useCallback(
    (userId: string, skillLevel: Personnel['skillLevel']): ActionResult => {
      if (!hasPermission(currentUser, 'access_settings')) {
        const msg = getPermissionDenyReason(currentUser, 'access_settings');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        personnel: prev.personnel.map((p) =>
          p.id === userId ? { ...p, skillLevel } : p
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        '人员派工资质已更新',
        `资质等级已调整为【${skillLevel}】`
      );
      return { ok: true, message: '更新成功' };
    },
    [currentUser, pushToast]
  );

  const value: AppContextValue = {
    state,
    dbStatus,
    refreshFromDatabase,
    currentUser,
    activeMenu,
    setActiveMenu,
    workOrderStatusPreset,
    setWorkOrderStatusPreset,
    quickCreateDraft,
    openQuickCreateWorkOrder,
    clearQuickCreateDraft,
    switchUser,
    addEngine,
    updateEngine,
    addComponent,
    updateComponent,
    addFault,
    updateFault,
    deleteFault,
    createWorkOrder,
    dispatchWorkOrder,
    startRepairWorkOrder,
    submitWorkOrderForTest,
    acceptWorkOrder,
    rejectTestWorkOrder,
    attemptDirectTransition,
    importWorkOrdersBatch,
    importFaultsBatch,
    importPersonnelBatch,
    restoreFromBackupPayload,
    snapshots,
    createLocalSnapshot,
    restoreLocalSnapshot,
    deleteLocalSnapshot,
    clearDemoWorkOrders,
    resetAllToSeedData,
    updatePersonnelSkill,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp 必须在 AppProvider 内调用');
  }
  return ctx;
}
