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
  AuthSessionInfo,
  DbStatusInfo,
  EngineModel,
  EquipmentComponent,
  EquipmentSystem,
  FaultDefinition,
  LocalSnapshotRecord,
  LoginAuditLog,
  MenuKey,
  Personnel,
  Priority,
  SystemBackupPayload,
  ToastMessage,
  TrialThermalMetrics,
  UserAccountMeta,
  WorkOrder,
  WorkOrderStatus,
} from '../types';
import {
  applyReassignWorkOrder,
  applyStatusTransition,
  formatTimestamp,
  generateNextWorkOrderNo,
  validatePlanCompleteTime,
  validateStatusTransition,
} from '../utils/stateMachine';
import {
  canAccessMenu,
  canUserViewWorkOrder,
  filterVisibleWorkOrders,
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
  apiAdminResetPassword,
  apiChangePassword,
  apiLogin,
  apiLogout,
  apiValidateSession,
  deleteSnapshotFromBackend,
  fetchBackendBootstrap,
  saveSnapshotToBackend,
  subscribeBackendEvents,
  syncStateToBackend,
} from '../utils/apiClient';
import {
  appendLocalLoginLog,
  changeLocalPassword,
  clearStoredSession,
  loadLocalLoginLogs,
  loadStoredSession,
  resetLocalPassword,
  saveStoredSession,
  verifyLocalLogin,
} from '../utils/auth';
import { formatSparePartsText, triggerBrowserDownload } from '../utils/csvHelper';
import { generateRepairPlan } from '../utils/repairKnowledge';

export interface CreateWorkOrderInput {
  inspection?: string;
  engineId: string;
  systemId: string;
  componentId: string;
  cylinderUnit?: string;
  engineRunningHours?: number;
  faultId: string;
  sparePartsHint?: string;
  faultDescription: string;
  priority: Priority;
  reportedBy: string;
  planCompleteTime: string;
}

export interface UpdateWorkOrderInput {
  inspection?: string;
  priority: Priority;
  cylinderUnit?: string;
  engineRunningHours?: number;
  sparePartsHint: string;
  faultDescription: string;
  reportedBy: string;
  planCompleteTime: string;
}

export interface AcceptWorkOrderExtra {
  trialMetrics?: TrialThermalMetrics;
  acceptedBySignature?: string;
  consumedSpares?: Array<{ partCode: string; quantity: number }>;
}

const VALID_MENU_KEYS: MenuKey[] = [
  'dashboard',
  'workorders',
  'equipment',
  'faults',
  'knowledge',
  'practice',
  'data_io',
  'settings',
];

function readMenuFromHash(): MenuKey {
  if (typeof window === 'undefined') return 'dashboard';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim();
  return VALID_MENU_KEYS.includes(raw as MenuKey)
    ? (raw as MenuKey)
    : 'dashboard';
}

function writeMenuToHash(menu: MenuKey) {
  if (typeof window === 'undefined') return;
  const target = `#/${menu}`;
  if (window.location.hash !== target) {
    try {
      window.history.replaceState(null, '', target);
    } catch {
      window.location.hash = target;
    }
  }
}

export interface QuickCreateDraft {
  faultDescription?: string;
  inspection?: string;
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

export type WorkOrderScopeFilter = 'ALL' | 'MINE_ASSIGNED' | 'MINE_REPORTED';
export type WorkOrderStatusFilter = 'ALL' | 'UNACCEPTED' | WorkOrderStatus;
export type WorkOrderDueFilter = 'ALL' | 'OVERDUE' | 'DUE_TODAY';

export interface ImportBatchStats {
  addedCount: number;
  skippedCount: number;
  removedCount: number;
  preservedLogsCount?: number;
}

interface AppContextValue {
  state: AppDataState;
  dbStatus: DbStatusInfo;
  storageWriteError: string | null;
  lastSavedAt: string | null;
  retryLocalSave: () => boolean;
  exportEmergencyBackupJson: () => void;
  refreshFromDatabase: () => Promise<void>;
  authReady: boolean;
  isAuthenticated: boolean;
  authSession: AuthSessionInfo | null;
  loginLogs: LoginAuditLog[];
  accountsMeta: UserAccountMeta[];
  login: (
    username: string,
    password: string,
    rememberMe: boolean
  ) => Promise<ActionResult<Personnel>>;
  logout: () => Promise<void>;
  changePassword: (
    oldPassword: string,
    newPassword: string
  ) => Promise<ActionResult>;
  adminResetUserPassword: (targetUserId: string) => Promise<ActionResult>;
  togglePersonnelActive: (targetUserId: string) => ActionResult;
  currentUser: Personnel;
  visibleWorkOrders: WorkOrder[];
  myAssignedOrders: WorkOrder[];
  myPendingAssignedOrders: WorkOrder[];
  newlyAssignedOrderIds: string[];
  acknowledgeAssignedOrder: (orderId: string) => void;
  activeMenu: MenuKey;
  setActiveMenu: (menu: MenuKey) => void;
  workOrderStatusPreset: WorkOrderStatusFilter;
  setWorkOrderStatusPreset: (status: WorkOrderStatusFilter) => void;
  workOrderScopePreset: WorkOrderScopeFilter;
  setWorkOrderScopePreset: (scope: WorkOrderScopeFilter) => void;
  workOrderDuePreset: WorkOrderDueFilter;
  setWorkOrderDuePreset: (due: WorkOrderDueFilter) => void;
  workOrderFilterResetSeq: number;
  jumpToWorkOrdersView: (preset?: {
    status?: WorkOrderStatusFilter;
    scope?: WorkOrderScopeFilter;
    due?: WorkOrderDueFilter;
  }) => void;
  focusedWorkOrderId: string | null;
  openWorkOrderDirectly: (orderId: string) => void;
  clearFocusedWorkOrderId: () => void;
  quickCreateDraft: QuickCreateDraft | null;
  openQuickCreateWorkOrder: (draft?: QuickCreateDraft) => void;
  clearQuickCreateDraft: () => void;
  switchUser: (userId: string) => void;

  // F1 Equipment
  addEngine: (
    engine: Omit<EngineModel, 'id'>,
    templateEngineId?: string
  ) => ActionResult<EngineModel>;
  updateEngine: (engine: EngineModel) => ActionResult;
  deleteEngine: (engineId: string) => ActionResult;
  addSystem: (sys: Omit<EquipmentSystem, 'id'>) => ActionResult<EquipmentSystem>;
  deleteSystem: (systemId: string) => ActionResult;
  addComponent: (
    comp: Omit<EquipmentComponent, 'id'>
  ) => ActionResult<EquipmentComponent>;
  updateComponent: (comp: EquipmentComponent) => ActionResult;
  deleteComponent: (componentId: string) => ActionResult;

  // F2 / F9 Fault dictionary
  addFault: (fault: Omit<FaultDefinition, 'id'>) => ActionResult<FaultDefinition>;
  updateFault: (fault: FaultDefinition) => ActionResult;
  deleteFault: (faultId: string) => ActionResult;

  // F3 / F4 / F5 Work orders
  createWorkOrder: (input: CreateWorkOrderInput) => ActionResult<WorkOrder>;
  refreshRepairPlan: (orderId: string, observation?: string) => ActionResult;
  updateWorkOrder: (
    orderId: string,
    input: UpdateWorkOrderInput
  ) => ActionResult<WorkOrder>;
  deleteWorkOrder: (orderId: string) => ActionResult;
  dispatchWorkOrder: (
    orderId: string,
    assigneeId: string,
    comment?: string
  ) => ActionResult<WorkOrder>;
  reassignWorkOrder: (
    orderId: string,
    newAssigneeId: string,
    reason: string
  ) => ActionResult<WorkOrder>;
  startRepairWorkOrder: (
    orderId: string,
    comment?: string,
    lotoChecklist?: string[]
  ) => ActionResult<WorkOrder>;
  submitWorkOrderForTest: (
    orderId: string,
    repairRecord: string,
    repairHours: number
  ) => ActionResult<WorkOrder>;
  acceptWorkOrder: (
    orderId: string,
    repairHours: number,
    satisfactionScore: number | undefined,
    acceptanceComment: string,
    extra?: AcceptWorkOrderExtra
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
  ) => ActionResult<ImportBatchStats>;
  importFaultsBatch: (
    faults: FaultDefinition[],
    mode: 'append' | 'replace'
  ) => ActionResult<ImportBatchStats>;
  importPersonnelBatch: (
    personnel: Personnel[],
    mode: 'append' | 'replace'
  ) => ActionResult<ImportBatchStats>;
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
    database: '仅存本浏览器 (localStorage 离线模式)',
  });
  const [storageWriteError, setStorageWriteError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    () => state.lastModifiedAt || null
  );
  const lastSyncedServerModifiedAtRef = useRef<string | undefined>(undefined);
  const [authReady, setAuthReady] = useState(() =>
    typeof window !== 'undefined' && window.location.protocol === 'file:'
  );
  const [authSession, setAuthSession] = useState<AuthSessionInfo | null>(() => {
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      return loadStoredSession();
    }
    return null;
  });
  const [loginLogs, setLoginLogs] = useState<LoginAuditLog[]>(() =>
    loadLocalLoginLogs()
  );
  const [accountsMeta, setAccountsMeta] = useState<UserAccountMeta[]>([]);
  const sqliteConnectedRef = useRef(false);
  const skipNextSyncRef = useRef(false);
  const tabClientIdRef = useRef(
    `TAB-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const authSessionRef = useRef<AuthSessionInfo | null>(authSession);
  authSessionRef.current = authSession;
  const stateRef = useRef<AppDataState>(state);
  stateRef.current = state;

  const [activeMenu, setActiveMenuRaw] = useState<MenuKey>(() =>
    readMenuFromHash()
  );
  const [workOrderStatusPreset, setWorkOrderStatusPreset] =
    useState<WorkOrderStatusFilter>('UNACCEPTED');
  const [workOrderScopePreset, setWorkOrderScopePreset] =
    useState<WorkOrderScopeFilter>('ALL');
  const [workOrderDuePreset, setWorkOrderDuePreset] =
    useState<WorkOrderDueFilter>('ALL');
  const [workOrderFilterResetSeq, setWorkOrderFilterResetSeq] = useState(0);
  const [focusedWorkOrderId, setFocusedWorkOrderId] = useState<string | null>(
    null
  );
  const [newlyAssignedOrderIds, setNewlyAssignedOrderIds] = useState<string[]>(
    []
  );
  const [quickCreateDraft, setQuickCreateDraft] =
    useState<QuickCreateDraft | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentUser = useMemo(() => {
    return (
      state.personnel.find((p) => p.id === state.currentUserId) ||
      state.personnel[0]
    );
  }, [state.personnel, state.currentUserId]);

  const visibleWorkOrders = useMemo(
    () => filterVisibleWorkOrders(state.workOrders, currentUser),
    [state.workOrders, currentUser]
  );

  const myAssignedOrders = useMemo(
    () => visibleWorkOrders.filter((w) => w.assigneeId === currentUser.id),
    [visibleWorkOrders, currentUser.id]
  );

  const myPendingAssignedOrders = useMemo(
    () => myAssignedOrders.filter((w) => w.status !== '已验收'),
    [myAssignedOrders]
  );

  const acknowledgeAssignedOrder = useCallback((orderId: string) => {
    setNewlyAssignedOrderIds((prev) => prev.filter((id) => id !== orderId));
  }, []);

  const openWorkOrderDirectly = useCallback(
    (orderId: string) => {
      const target = stateRef.current.workOrders.find((w) => w.id === orderId);
      if (target && !canUserViewWorkOrder(target, currentUser)) {
        return;
      }
      setNewlyAssignedOrderIds((prev) => prev.filter((id) => id !== orderId));
      setFocusedWorkOrderId(orderId);
      setActiveMenuRaw('workorders');
    },
    [currentUser]
  );

  const clearFocusedWorkOrderId = useCallback(() => {
    setFocusedWorkOrderId(null);
  }, []);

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

  // 启动时自动探测 SQLite 后端数据库并恢复/校验登录会话
  const refreshFromDatabase = useCallback(async () => {
    const boot = await fetchBackendBootstrap();
    const stored = loadStoredSession();

    if (boot.connected && boot.state) {
      sqliteConnectedRef.current = true;
      lastSyncedServerModifiedAtRef.current = boot.state.lastModifiedAt;
      skipNextSyncRef.current = true;
      setState(boot.state);
      if (boot.snapshots) setSnapshots(boot.snapshots);
      if (boot.loginLogs) setLoginLogs(boot.loginLogs);
      if (boot.accountsMeta) setAccountsMeta(boot.accountsMeta);
      if (boot.dbStats) setDbStatus(boot.dbStats);

      if (stored && stored.authSource === 'sqlite') {
        const checked = await apiValidateSession(stored.token);
        if (checked.authenticated && checked.user && checked.session) {
          setAuthSession(checked.session);
          skipNextSyncRef.current = true;
          setState((prev) => ({ ...prev, currentUserId: checked.user!.id }));
          if (checked.loginLogs) setLoginLogs(checked.loginLogs);
          if (checked.accountsMeta) setAccountsMeta(checked.accountsMeta);
          setActiveMenuRaw((curr) =>
            canAccessMenu(checked.user!, curr) ? curr : 'dashboard'
          );
        } else {
          clearStoredSession();
          setAuthSession(null);
        }
      } else {
        setAuthSession(null);
      }
    } else if (stored) {
      const localState = loadPersistedState();
      const matched = localState.personnel.find(
        (p) => p.id === stored.userId && p.active
      );
      if (matched) {
        setAuthSession(stored);
        setState((prev) => ({ ...prev, currentUserId: matched.id }));
        setActiveMenuRaw((curr) =>
          canAccessMenu(matched, curr) ? curr : 'dashboard'
        );
      } else {
        clearStoredSession();
        setAuthSession(null);
      }
    }

    setAuthReady(true);
  }, []);

  useEffect(() => {
    void refreshFromDatabase();
  }, [refreshFromDatabase]);

  const login = useCallback(
    async (
      username: string,
      password: string,
      rememberMe: boolean
    ): Promise<ActionResult<Personnel>> => {
      // 优先走真实 SQLite 后端认证
      if (sqliteConnectedRef.current) {
        const res = await apiLogin(username, password, rememberMe);
        if (res.reachable) {
          if (res.loginLogs) setLoginLogs(res.loginLogs);
          if (!res.ok || !res.user || !res.session) {
            return { ok: false, message: res.message || '账号或密码错误' };
          }
          saveStoredSession(res.session);
          setAuthSession(res.session);
          if (res.state) {
            lastSyncedServerModifiedAtRef.current = res.state.lastModifiedAt;
            skipNextSyncRef.current = true;
            setState({ ...res.state, currentUserId: res.user.id });
          } else {
            setState((prev) => ({ ...prev, currentUserId: res.user!.id }));
          }
          if (res.snapshots) setSnapshots(res.snapshots);
          if (res.accountsMeta) setAccountsMeta(res.accountsMeta);
          if (res.dbStats) setDbStatus(res.dbStats);
          setActiveMenuRaw('dashboard');
          if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
          pushToast(
            'success',
            `欢迎登录：${res.user.name}（${res.user.jobTitle}）`,
            `角色【${res.user.roleLabel}】｜已通过 SQLite 安全认证`
          );
          return { ok: true, message: '登录成功', data: res.user };
        }
      }

      // 离线/静态模式兜底认证
      const localRes = verifyLocalLogin(
        state.personnel,
        username,
        password,
        rememberMe
      );
      setLoginLogs(loadLocalLoginLogs());
      if (!localRes.ok) {
        return { ok: false, message: localRes.message };
      }
      setAuthSession(localRes.session);
      setState((prev) => ({ ...prev, currentUserId: localRes.user.id }));
      setActiveMenuRaw('dashboard');
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
      pushToast(
        'success',
        `欢迎登录：${localRes.user.name}（${localRes.user.jobTitle}）`,
        `角色【${localRes.user.roleLabel}】｜资质【${localRes.user.skillLevel}】`
      );
      return { ok: true, message: '登录成功', data: localRes.user };
    },
    [state.personnel, pushToast]
  );

  const logout = useCallback(async () => {
    const token = authSession?.token;
    const prevUser = currentUser;
    if (sqliteConnectedRef.current && token) {
      const res = await apiLogout(token);
      if (res?.loginLogs) setLoginLogs(res.loginLogs);
      if (res?.dbStats) setDbStatus(res.dbStats);
    } else if (prevUser) {
      appendLocalLoginLog({
        username: authSession?.username || prevUser.employeeNo,
        userId: prevUser.id,
        userName: prevUser.name,
        roleLabel: prevUser.roleLabel,
        success: true,
        message: '主动安全退出登录',
      });
      setLoginLogs(loadLocalLoginLogs());
    }
    clearStoredSession();
    setAuthSession(null);
    setNewlyAssignedOrderIds([]);
    setWorkOrderScopePreset('ALL');
    setActiveMenuRaw('dashboard');
    pushToast('info', '已安全退出登录', '会话已销毁，请使用账号密码重新登录');
  }, [authSession, currentUser, pushToast]);

  const changePassword = useCallback(
    async (oldPassword: string, newPassword: string): Promise<ActionResult> => {
      if (sqliteConnectedRef.current && authSession?.token) {
        const res = await apiChangePassword(
          authSession.token,
          oldPassword,
          newPassword
        );
        if (res.reachable) {
          if (res.loginLogs) setLoginLogs(res.loginLogs);
          if (res.ok) pushToast('success', '密码修改成功', res.message);
          return { ok: res.ok, message: res.message };
        }
      }
      const localRes = changeLocalPassword(
        currentUser,
        oldPassword,
        newPassword
      );
      if (localRes.ok) pushToast('success', '密码修改成功', localRes.message);
      return localRes;
    },
    [authSession, currentUser, pushToast]
  );

  const adminResetUserPassword = useCallback(
    async (targetUserId: string): Promise<ActionResult> => {
      if (!hasPermission(currentUser, 'access_settings')) {
        const msg = getPermissionDenyReason(currentUser, 'access_settings');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const target = state.personnel.find((p) => p.id === targetUserId);
      if (!target) return { ok: false, message: '未找到目标账号。' };

      if (sqliteConnectedRef.current && authSession?.token) {
        const res = await apiAdminResetPassword(authSession.token, targetUserId);
        if (res.reachable) {
          if (res.loginLogs) setLoginLogs(res.loginLogs);
          if (res.accountsMeta) setAccountsMeta(res.accountsMeta);
          if (res.ok) pushToast('success', '已重置登录密码', res.message);
          else pushToast('error', '重置失败', res.message);
          return { ok: res.ok, message: res.message };
        }
      }
      const localRes = resetLocalPassword(target);
      pushToast('success', '已重置登录密码', localRes.message);
      return localRes;
    },
    [authSession, currentUser, state.personnel, pushToast]
  );

  const togglePersonnelActive = useCallback(
    (targetUserId: string): ActionResult => {
      if (!hasPermission(currentUser, 'access_settings')) {
        const msg = getPermissionDenyReason(currentUser, 'access_settings');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (targetUserId === currentUser.id) {
        const msg = '禁止停用当前正在登录的管理员自身账号。';
        pushToast('warning', '操作拦截', msg);
        return { ok: false, message: msg };
      }
      const target = state.personnel.find((p) => p.id === targetUserId);
      if (!target) return { ok: false, message: '未找到目标账号。' };
      const nextActive = !target.active;
      setState((prev) => ({
        ...prev,
        personnel: prev.personnel.map((p) =>
          p.id === targetUserId ? { ...p, active: nextActive } : p
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        nextActive ? 'success' : 'warning',
        `账号已${nextActive ? '启用' : '停用'}：${target.name}`,
        nextActive ? '该账号已恢复正常登录与派工资格' : '该账号已禁止登录并移出可派工池'
      );
      return { ok: true, message: '状态已更新' };
    },
    [currentUser, state.personnel, pushToast]
  );

  // 应用来自其他标签页或 SQLite SSE 的实时业务更新，保留当前页登录身份并检测新派给本人的工单
  const applyRemoteBusinessState = useCallback(
    (incoming: AppDataState) => {
      const prev = stateRef.current;
      const myUserId = authSessionRef.current?.userId;

      const sameBusiness =
        prev.lastModifiedAt === incoming.lastModifiedAt &&
        prev.workOrders.length === incoming.workOrders.length &&
        JSON.stringify(prev.workOrders) === JSON.stringify(incoming.workOrders) &&
        JSON.stringify(prev.faults) === JSON.stringify(incoming.faults) &&
        JSON.stringify(prev.personnel) === JSON.stringify(incoming.personnel) &&
        JSON.stringify(prev.engines) === JSON.stringify(incoming.engines);
      if (sameBusiness) {
        return;
      }

      if (myUserId) {
        const prevMap = new Map(prev.workOrders.map((w) => [w.id, w]));
        const newlyMine = incoming.workOrders.filter((w) => {
          if (w.assigneeId !== myUserId) return false;
          const old = prevMap.get(w.id);
          return !old || old.assigneeId !== myUserId;
        });
        if (newlyMine.length > 0) {
          const ids = newlyMine.map((w) => w.id);
          setNewlyAssignedOrderIds((oldIds) =>
            Array.from(new Set([...ids, ...oldIds]))
          );
          newlyMine.forEach((wo) => {
            pushToast(
              'info',
              `新派工通知：工单 ${wo.orderNo} 已指派给您！`,
              `【${wo.faultLevel}故障】请立即查看「指派给我的」任务并接单开工`
            );
          });
        }
      }

      skipNextSyncRef.current = true;
      setState({
        ...incoming,
        currentUserId: myUserId || prev.currentUserId,
      });
    },
    [pushToast]
  );

  // 实时订阅后端 SQLite SSE 推送 + 同浏览器 BroadcastChannel + localStorage storage 事件
  useEffect(() => {
    const pullLatestFromSqlite = async () => {
      const boot = await fetchBackendBootstrap();
      if (boot.connected && boot.state) {
        lastSyncedServerModifiedAtRef.current = boot.state.lastModifiedAt;
        applyRemoteBusinessState(boot.state);
        if (boot.snapshots) setSnapshots(boot.snapshots);
        if (boot.loginLogs) setLoginLogs(boot.loginLogs);
        if (boot.accountsMeta) setAccountsMeta(boot.accountsMeta);
        if (boot.dbStats) setDbStatus(boot.dbStats);
      }
    };

    const unsubSse = subscribeBackendEvents((payload) => {
      if (payload?.clientId && payload.clientId === tabClientIdRef.current) {
        return;
      }
      void pullLatestFromSqlite();
    });

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('md_woms_live_sync_v2');
      bc.onmessage = (ev: MessageEvent) => {
        const msg = ev.data;
        if (!msg || msg.clientId === tabClientIdRef.current) return;
        if (msg.type === 'state_sync' && msg.state) {
          applyRemoteBusinessState(msg.state as AppDataState);
        }
      };
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'marine_diesel_woms_state_v2' && ev.newValue) {
        try {
          const parsed = JSON.parse(ev.newValue) as AppDataState;
          if (parsed && Array.isArray(parsed.workOrders)) {
            applyRemoteBusinessState(parsed);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      unsubSse();
      if (bc) bc.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [applyRemoteBusinessState]);

  // 每次本地主动状态变更：写入 localStorage（检测写入失败）+ 广播同浏览器其他标签页 + 实时写入 SQLite
  useEffect(() => {
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const savedLocal = savePersistedState(state);
    if (!savedLocal) {
      setStorageWriteError(
        '浏览器本地存储写入失败（存储空间已满或被浏览器拦截），最新修改尚未保存！请立即重试或导出 JSON 备份。'
      );
    } else {
      setStorageWriteError(null);
      setLastSavedAt(formatTimestamp());
    }
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel('md_woms_live_sync_v2');
        bc.postMessage({
          type: 'state_sync',
          clientId: tabClientIdRef.current,
          state,
        });
        bc.close();
      } catch {
        // ignore
      }
    }
    if (sqliteConnectedRef.current) {
      const baseVersion = lastSyncedServerModifiedAtRef.current;
      void syncStateToBackend(state, tabClientIdRef.current, baseVersion).then(
        (res) => {
          if (!res) return;
          if (res.conflict) {
            pushToast(
              'warning',
              '检测到多人并发修改冲突',
              res.message || '服务端已存在更新版本，请核对最新工单数据后重新提交'
            );
            if (res.serverState) {
              lastSyncedServerModifiedAtRef.current = res.serverState.lastModifiedAt;
              applyRemoteBusinessState(res.serverState);
            }
            if (res.dbStats) setDbStatus(res.dbStats);
            return;
          }
          if (res.merged && res.state) {
            lastSyncedServerModifiedAtRef.current = res.state.lastModifiedAt;
            applyRemoteBusinessState(res.state);
            pushToast(
              'info',
              '已自动合并并发修改',
              '检测到其他终端同时修改了不同工单，服务端已无损保留双方修改。'
            );
          } else if (res.lastModifiedAt) {
            lastSyncedServerModifiedAtRef.current = res.lastModifiedAt;
          }
          if (res.dbStats) setDbStatus(res.dbStats);
        }
      );
    }
  }, [state, pushToast, applyRemoteBusinessState]);

  useEffect(() => {
    const ok = saveLocalSnapshots(snapshots);
    if (!ok && !sqliteConnectedRef.current) {
      setStorageWriteError(
        '浏览器本地快照写入失败（存储空间不足或权限受限），快照尚未持久保存！'
      );
    }
  }, [snapshots]);

  const retryLocalSave = useCallback((): boolean => {
    const okState = savePersistedState(stateRef.current);
    const okSnaps = saveLocalSnapshots(snapshots);
    if (okState && okSnaps) {
      setStorageWriteError(null);
      setLastSavedAt(formatTimestamp());
      pushToast('success', '重新保存成功', '当前全部业务数据与快照已写入本地存储');
      return true;
    }
    setStorageWriteError(
      '重试保存仍失败：浏览器拒绝写入 localStorage，请立即点击「另存为 JSON 备份」保护当前数据！'
    );
    pushToast('error', '重新保存失败', '请点击「另存为 JSON 备份」导出到本地磁盘');
    return false;
  }, [snapshots, pushToast]);

  const exportEmergencyBackupJson = useCallback(() => {
    const payload = buildBackupPayload(stateRef.current, '存储异常紧急导出备份');
    triggerBrowserDownload(
      JSON.stringify(payload, null, 2),
      `船用柴油机工单紧急备份_${Date.now()}.json`,
      'application/json;charset=utf-8'
    );
    pushToast('info', '已触发紧急 JSON 备份下载', '请妥善保存该文件用于恢复');
  }, [pushToast]);

  const jumpToWorkOrdersView = useCallback(
    (preset?: {
      status?: WorkOrderStatusFilter;
      scope?: WorkOrderScopeFilter;
      due?: WorkOrderDueFilter;
    }) => {
      setWorkOrderStatusPreset(preset?.status ?? 'UNACCEPTED');
      setWorkOrderScopePreset(preset?.scope ?? 'ALL');
      setWorkOrderDuePreset(preset?.due ?? 'ALL');
      setWorkOrderFilterResetSeq((n) => n + 1);
      setActiveMenuRaw('workorders');
      writeMenuToHash('workorders');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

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
      writeMenuToHash(menu);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [currentUser, pushToast]
  );

  // URL Hash 路由双向同步（刷新页面或前进/后退保持当前模块，不丢失视图状态）
  useEffect(() => {
    if (!authSession) return;
    if (canAccessMenu(currentUser, activeMenu)) {
      writeMenuToHash(activeMenu);
    } else {
      setActiveMenuRaw('dashboard');
      writeMenuToHash('dashboard');
    }
  }, [activeMenu, authSession, currentUser]);

  useEffect(() => {
    const onHashChange = () => {
      const target = readMenuFromHash();
      if (canAccessMenu(currentUser, target)) {
        setActiveMenuRaw(target);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [currentUser]);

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
      if (!hasPermission(currentUser, 'create_workorder')) {
        const msg = getPermissionDenyReason(currentUser, 'create_workorder');
        pushToast('error', '权限拦截', msg);
        return;
      }
      setQuickCreateDraft(draft || {});
      setActiveMenuRaw('workorders');
    },
    [currentUser, pushToast]
  );

  const clearQuickCreateDraft = useCallback(() => {
    setQuickCreateDraft(null);
  }, []);

  // ============ F1 设备管理（含完整增删改、数值校验与按机型模板克隆系统部件） ============
  const addEngine = useCallback(
    (
      engine: Omit<EngineModel, 'id'>,
      templateEngineId?: string
    ): ActionResult<EngineModel> => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (!engine.name.trim()) {
        const msg = '请填写整机名称/型号。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(engine.powerKw) || engine.powerKw <= 0) {
        const msg = '额定功率必须为大于 0 的正数（kW）。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(engine.ratedRpm) || engine.ratedRpm <= 0) {
        const msg = '额定转速必须为大于 0 的正数（rpm）。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(engine.runningHours) || engine.runningHours < 0) {
        const msg = '累计运行小时数不可为负数。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      const suffix = Date.now().toString().slice(-4);
      const created: EngineModel = {
        ...engine,
        nextOverhaulHours:
          engine.nextOverhaulHours && engine.nextOverhaulHours > engine.runningHours
            ? engine.nextOverhaulHours
            : Math.round(engine.runningHours + 1000),
        id: `EQ-NEW-${suffix}`,
      };

      const clonedSystems: EquipmentSystem[] = [];
      const clonedComponents: EquipmentComponent[] = [];
      const clonedFaults: FaultDefinition[] = [];

      if (templateEngineId) {
        const tplSystems = state.systems.filter(
          (s) => s.engineId === templateEngineId
        );
        const sysIdMap = new Map<string, string>();
        tplSystems.forEach((s, idx) => {
          const newSysId = `SYS-${suffix}-${String(idx + 1).padStart(2, '0')}`;
          sysIdMap.set(s.id, newSysId);
          clonedSystems.push({
            ...s,
            id: newSysId,
            engineId: created.id,
            code: `${created.code}-S${String(idx + 1).padStart(2, '0')}`,
          });
        });

        const cmpIdMap = new Map<string, string>();
        state.components
          .filter((c) => c.engineId === templateEngineId)
          .forEach((c, idx) => {
            const newSysId = sysIdMap.get(c.systemId);
            if (!newSysId) return;
            const newCmpId = `CMP-${suffix}-${String(idx + 1).padStart(2, '0')}`;
            cmpIdMap.set(c.id, newCmpId);
            clonedComponents.push({
              ...c,
              id: newCmpId,
              engineId: created.id,
              systemId: newSysId,
              code: `${created.code}-C${String(idx + 1).padStart(2, '0')}`,
              currentHours: Math.min(created.runningHours, c.serviceLifeHours),
            });
          });

        state.faults
          .filter((f) => f.engineId === templateEngineId)
          .forEach((f, idx) => {
            const newSysId = sysIdMap.get(f.systemId);
            const newCmpId = cmpIdMap.get(f.componentId);
            if (!newSysId || !newCmpId) return;
            clonedFaults.push({
              ...f,
              manualClauses: undefined,
              id: `FLT-${suffix}-${String(idx + 1).padStart(3, '0')}`,
              code: `FT-${suffix}-${String(idx + 1).padStart(3, '0')}`,
              engineId: created.id,
              systemId: newSysId,
              componentId: newCmpId,
            });
          });
      }

      setState((prev) => ({
        ...prev,
        engines: [...prev.engines, created],
        systems: [...prev.systems, ...clonedSystems],
        components: [...prev.components, ...clonedComponents],
        faults: [...prev.faults, ...clonedFaults],
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        '整机台账新增成功',
        clonedSystems.length > 0
          ? `${created.name} 已按模板自动初始化 ${clonedSystems.length} 个一级系统、${clonedComponents.length} 个部件与 ${clonedFaults.length} 条故障，立即可报修`
          : `${created.name} 已写入台账，可继续为其配置一级系统与二级部件`
      );
      return { ok: true, message: '新增成功', data: created };
    },
    [currentUser, state.systems, state.components, state.faults, pushToast]
  );

  const updateEngine = useCallback(
    (engine: EngineModel): ActionResult => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(engine.powerKw) || engine.powerKw <= 0) {
        const msg = '额定功率必须大于 0 kW。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(engine.ratedRpm) || engine.ratedRpm <= 0) {
        const msg = '额定转速必须大于 0 rpm。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(engine.runningHours) || engine.runningHours < 0) {
        const msg = '累计运行小时数不可为负数。';
        pushToast('error', '参数校验拦截', msg);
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

  const deleteEngine = useCallback(
    (engineId: string): ActionResult => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (state.workOrders.some((w) => w.engineId === engineId)) {
        const msg = '该整机下仍有关联维修工单，请先作废或清理相关工单后再删除整机。';
        pushToast('warning', '无法删除整机', msg);
        return { ok: false, message: msg };
      }
      const target = state.engines.find((e) => e.id === engineId);
      setState((prev) => ({
        ...prev,
        engines: prev.engines.filter((e) => e.id !== engineId),
        systems: prev.systems.filter((s) => s.engineId !== engineId),
        components: prev.components.filter((c) => c.engineId !== engineId),
        faults: prev.faults.filter((f) => f.engineId !== engineId),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '已删除整机台账', target?.name || engineId);
      return { ok: true, message: '删除成功' };
    },
    [currentUser, state.workOrders, state.engines, pushToast]
  );

  const addSystem = useCallback(
    (sys: Omit<EquipmentSystem, 'id'>): ActionResult<EquipmentSystem> => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (!sys.name.trim()) {
        const msg = '请填写一级系统名称。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(sys.inspectionCycleDays) || sys.inspectionCycleDays <= 0) {
        const msg = '巡检周期必须为大于 0 的整数天。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      const created: EquipmentSystem = {
        ...sys,
        id: `SYS-NEW-${Date.now().toString().slice(-4)}`,
      };
      setState((prev) => ({
        ...prev,
        systems: [...prev.systems, created],
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '一级系统新增成功', `${created.name}（${created.code}）`);
      return { ok: true, message: '新增成功', data: created };
    },
    [currentUser, pushToast]
  );

  const deleteSystem = useCallback(
    (systemId: string): ActionResult => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (state.workOrders.some((w) => w.systemId === systemId)) {
        const msg = '该一级系统下存在关联工单，禁止直接删除。';
        pushToast('warning', '无法删除系统', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        systems: prev.systems.filter((s) => s.id !== systemId),
        components: prev.components.filter((c) => c.systemId !== systemId),
        faults: prev.faults.filter((f) => f.systemId !== systemId),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '已删除一级系统及其空子部件');
      return { ok: true, message: '删除成功' };
    },
    [currentUser, state.workOrders, pushToast]
  );

  const addComponent = useCallback(
    (comp: Omit<EquipmentComponent, 'id'>): ActionResult<EquipmentComponent> => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (!comp.name.trim()) {
        const msg = '请填写二级部件名称。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(comp.serviceLifeHours) || comp.serviceLifeHours <= 0) {
        const msg = '部件设计寿命必须为大于 0 的小时数。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(comp.currentHours) || comp.currentHours < 0) {
        const msg = '部件已运行小时数不可为负数。';
        pushToast('error', '参数校验拦截', msg);
        return { ok: false, message: msg };
      }
      if (!Number.isFinite(comp.unitQuantity) || comp.unitQuantity < 1) {
        const msg = '单机配装数量至少为 1。';
        pushToast('error', '参数校验拦截', msg);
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
      if (!Number.isFinite(comp.serviceLifeHours) || comp.serviceLifeHours <= 0 || comp.currentHours < 0) {
        const msg = '部件寿命需大于 0 且已运行小时不可为负。';
        pushToast('error', '参数校验拦截', msg);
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

  const deleteComponent = useCallback(
    (componentId: string): ActionResult => {
      if (!hasPermission(currentUser, 'manage_equipment')) {
        const msg = getPermissionDenyReason(currentUser, 'manage_equipment');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (state.workOrders.some((w) => w.componentId === componentId)) {
        const msg = '该部件已被工单引用，禁止直接删除。';
        pushToast('warning', '无法删除部件', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        components: prev.components.filter((c) => c.id !== componentId),
        faults: prev.faults.filter((f) => f.componentId !== componentId),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('success', '已删除二级部件');
      return { ok: true, message: '删除成功' };
    },
    [currentUser, state.workOrders, pushToast]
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

      const timeCheck = validatePlanCompleteTime(input.planCompleteTime);
      if (!timeCheck.valid) {
        pushToast('error', '完成时限校验失败', timeCheck.reason);
        return { ok: false, message: timeCheck.reason || '要求完成时间无效' };
      }
      if (
        input.engineRunningHours !== undefined &&
        (!Number.isFinite(input.engineRunningHours) || input.engineRunningHours < 0)
      ) {
        const msg = '主机运转小时数不可为负数。';
        pushToast('error', '参数校验失败', msg);
        return { ok: false, message: msg };
      }

      const now = new Date();
      const timestamp = formatTimestamp(now);
      const orderNo = generateNextWorkOrderNo(state.workOrders, now);
      const targetEngine = state.engines.find((e) => e.id === input.engineId);
      const recordedRh =
        input.engineRunningHours !== undefined
          ? input.engineRunningHours
          : targetEngine?.runningHours;

      const repairPlan = generateRepairPlan(stateRef.current, currentUser, input);
      if (!repairPlan) return { ok: false, message: '设备与故障关联已失效，请重新选择。' };
      const newOrder: WorkOrder = {
        id: `WO-${Date.now()}`,
        orderNo,
        engineId: input.engineId,
        systemId: input.systemId,
        componentId: input.componentId,
        ...(input.cylinderUnit?.trim()
          ? { cylinderUnit: input.cylinderUnit.trim() }
          : {}),
        ...(recordedRh !== undefined ? { engineRunningHours: recordedRh } : {}),
        faultId: fault.id,
        faultLevel: repairPlan.skill,
        sparePartsHint:
          input.sparePartsHint?.trim() || formatSparePartsText(repairPlan.parts),
        spareParts: repairPlan.parts,
        faultDescription: input.faultDescription.trim(),
        inspection: input.inspection?.trim() || undefined,
        repairPlan,
        priority: input.priority,
        reportedBy: input.reportedBy.trim(),
        createdByUserId: currentUser.id,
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
            comment: `新建【${fault.faultLevel}】故障工单${input.cylinderUnit ? `（位置：${input.cylinderUnit}）` : ''}，已依据 ${repairPlan.faultCode} 生成修理方案草案并关联备件，待派工。`,
          },
        ],
      };

      const nextState: AppDataState = {
        ...stateRef.current,
        engines:
          recordedRh !== undefined
            ? stateRef.current.engines.map((e) =>
                e.id === input.engineId && recordedRh > e.runningHours
                  ? { ...e, runningHours: recordedRh }
                  : e
              )
            : stateRef.current.engines,
        workOrders: [newOrder, ...stateRef.current.workOrders],
        lastModifiedAt: timestamp,
      };
      const savedOk = sqliteConnectedRef.current
        ? true
        : savePersistedState(nextState);
      setState(nextState);
      if (savedOk) {
        setStorageWriteError(null);
        setLastSavedAt(timestamp);
        pushToast(
          'success',
          `工单创建成功：${newOrder.orderNo}`,
          `已自动匹配【${newOrder.faultLevel}】故障等级及备件清单，状态：待派单`
        );
      } else {
        setStorageWriteError(
          `工单 ${newOrder.orderNo} 仅写入内存，浏览器本地存储写入失败（尚未保存）！请重试或导出 JSON 备份。`
        );
        pushToast(
          'error',
          `本地写入失败（尚未保存）：${newOrder.orderNo}`,
          '浏览器拒绝写入 localStorage，刷新页面将丢失该工单，请点击顶部横幅重试或另存备份。'
        );
      }
      return { ok: true, message: savedOk ? '创建成功' : '本地写入失败（尚未保存）', data: newOrder };
    },
    [currentUser, state.faults, state.workOrders, state.engines, pushToast]
  );

  const refreshRepairPlan = useCallback((orderId: string, observation = ''): ActionResult => {
    const current = stateRef.current;
    const order = current.workOrders.find(w => w.id === orderId);
    const note = observation.trim();
    const assigned = order?.status === '维修中' && order.assigneeId === currentUser.id && !!note &&
      hasPermission(currentUser, 'start_repair');
    if (!order || order.status === '已验收' || !(hasPermission(currentUser, 'dispatch_workorder') || assigned)) {
      return { ok: false, message: '无权更新该工单的修理方案。' };
    }
    const inspection = [order.inspection, note].filter(Boolean).join('\n') || undefined;
    const repairPlan = generateRepairPlan(current, currentUser, { ...order, inspection });
    if (!repairPlan) return { ok: false, message: '设备与标准故障关联已失效，请核对故障库。' };
    const now = repairPlan.generatedAt;
    const updated: WorkOrder = {
      ...order, inspection, repairPlan, updatedAt: now,
      logs: [...order.logs, {
        id: 'LOG-PLAN-' + Date.now(), timestamp: now, fromStatus: order.status, toStatus: order.status,
        operatorId: currentUser.id, operatorName: currentUser.name, operatorRole: currentUser.roleLabel,
        actionLabel: note ? '补录现场检测并更新草案' : '生成修理方案草案',
        comment: note || '按最新维修知识更新草案 · ' + repairPlan.faultCode,
      }],
    };
    setState(prev => ({
      ...prev, lastModifiedAt: now,
      workOrders: prev.workOrders.map(w => w.id === orderId ? updated : w),
    }));
    pushToast('success', '修理方案草案已更新', order.orderNo);
    return { ok: true, message: '草案已更新' };
  }, [currentUser, pushToast]);

  const updateWorkOrder = useCallback(
    (orderId: string, input: UpdateWorkOrderInput): ActionResult<WorkOrder> => {
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '未找到指定工单。' };
      if (order.status === '已验收') {
        const msg = '已验收终态工单禁止修改档案内容。';
        pushToast('warning', '终态锁定', msg);
        return { ok: false, message: msg };
      }
      const isCreator =
        order.logs[0]?.operatorId === currentUser.id ||
        order.reportedBy.includes(currentUser.name);
      if (
        currentUser.role === 'technician' &&
        !(order.status === '待派单' && isCreator)
      ) {
        const msg = '仅管理员、维修主管或待派单状态的报修人本人可编辑工单信息。';
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const timeCheck = validatePlanCompleteTime(input.planCompleteTime);
      if (!timeCheck.valid) {
        pushToast('error', '完成时限校验失败', timeCheck.reason);
        return { ok: false, message: timeCheck.reason || '要求完成时间无效' };
      }
      const now = formatTimestamp();
      const updated: WorkOrder = {
        ...order,
        priority: input.priority,
        cylinderUnit: input.cylinderUnit?.trim() || order.cylinderUnit,
        engineRunningHours:
          input.engineRunningHours !== undefined && input.engineRunningHours >= 0
            ? input.engineRunningHours
            : order.engineRunningHours,
        sparePartsHint: input.sparePartsHint.trim() || order.sparePartsHint,
        faultDescription: input.faultDescription.trim() || order.faultDescription,
        inspection: input.inspection === undefined ? order.inspection : input.inspection.trim() || undefined,
        reportedBy: input.reportedBy.trim() || order.reportedBy,
        planCompleteTime: input.planCompleteTime.trim(),
        updatedAt: now,
        logs: [
          ...order.logs,
          {
            id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            timestamp: now,
            fromStatus: order.status,
            toStatus: order.status,
            operatorId: currentUser.id,
            operatorName: currentUser.name,
            operatorRole: currentUser.roleLabel,
            actionLabel: '编辑工单信息',
            comment: `更新工单参数（优先级：${input.priority}，要求完成：${input.planCompleteTime.trim()}${input.cylinderUnit ? `，位置：${input.cylinderUnit}` : ''}）。`,
          },
        ],
      };
      if (updated.faultDescription !== order.faultDescription || updated.inspection !== order.inspection ||
          updated.cylinderUnit !== order.cylinderUnit) {
        updated.repairPlan = generateRepairPlan(stateRef.current, currentUser, updated);
        if (updated.repairPlan) updated.logs[updated.logs.length - 1].comment += ' 已同步更新修理方案草案。';
      }
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) => (w.id === orderId ? updated : w)),
        lastModifiedAt: now,
      }));
      pushToast('success', `工单已更新：${order.orderNo}`);
      return { ok: true, message: '更新成功', data: updated };
    },
    [currentUser, state.workOrders, pushToast]
  );

  const deleteWorkOrder = useCallback(
    (orderId: string): ActionResult => {
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '未找到指定工单。' };
      const isCreator =
        order.logs[0]?.operatorId === currentUser.id ||
        order.reportedBy.includes(currentUser.name);
      const canVoid =
        currentUser.role === 'admin' ||
        (currentUser.role === 'supervisor' && order.status !== '已验收') ||
        (order.status === '待派单' && isCreator);
      if (!canVoid) {
        const msg =
          order.status === '已验收'
            ? '已验收归档工单仅管理员可删除。'
            : '权限不足：仅管理员、维修主管或待派单报修人可作废删除该工单。';
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.filter((w) => w.id !== orderId),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast('warning', `工单已作废删除：${order.orderNo}`);
      return { ok: true, message: '已删除' };
    },
    [currentUser, state.workOrders, pushToast]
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

  const reassignWorkOrder = useCallback(
    (
      orderId: string,
      newAssigneeId: string,
      reason: string
    ): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'dispatch_workorder')) {
        const msg = getPermissionDenyReason(currentUser, 'dispatch_workorder');
        pushToast('error', '改派权限拦截', msg);
        return { ok: false, message: msg };
      }
      const order = state.workOrders.find((w) => w.id === orderId);
      const newAssignee = state.personnel.find((p) => p.id === newAssigneeId);
      if (!order) return { ok: false, message: '未找到指定工单。' };
      if (!newAssignee) return { ok: false, message: '未找到目标承修人员。' };

      const result = applyReassignWorkOrder(
        order,
        newAssignee,
        currentUser,
        reason
      );
      if (!result.success) {
        pushToast('error', '改派拦截', result.reason);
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
        `改派成功：${order.orderNo}`,
        `已改派给【${newAssignee.name}（${newAssignee.skillLevel}）】，原因：${reason.trim()}`
      );
      return { ok: true, message: '改派成功', data: result.order };
    },
    [currentUser, state.workOrders, state.personnel, pushToast]
  );

  const startRepairWorkOrder = useCallback(
    (
      orderId: string,
      comment?: string,
      lotoChecklist?: string[]
    ): ActionResult<WorkOrder> => {
      if (!hasPermission(currentUser, 'start_repair')) {
        const msg = getPermissionDenyReason(currentUser, 'start_repair');
        pushToast('error', '操作权限拦截', msg);
        return { ok: false, message: msg };
      }
      const order = state.workOrders.find((w) => w.id === orderId);
      if (!order) return { ok: false, message: '未找到指定工单。' };

      if (
        currentUser.role !== 'admin' &&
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
        lotoChecklist,
        requireLotoCheck: lotoChecklist !== undefined,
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
        '已完成 LOTO 安全隔离确认，状态流转：已派单 → 维修中'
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
        currentUser.role !== 'admin' &&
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
      satisfactionScore: number | undefined,
      acceptanceComment: string,
      extra?: AcceptWorkOrderExtra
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
        trialMetrics: extra?.trialMetrics,
        acceptedBySignature: extra?.acceptedBySignature,
      });
      if (!result.success) {
        pushToast('error', '验收校验拦截', result.reason);
        return { ok: false, message: result.reason };
      }

      // 备件库存联动扣减：优先按本次登记消耗，否则按工单关联备件自动扣减
      const deductList =
        extra?.consumedSpares && extra.consumedSpares.length > 0
          ? extra.consumedSpares.filter((s) => s.quantity > 0)
          : (order.spareParts || []).map((p) => ({
              partCode: p.partCode,
              quantity: p.quantity || 1,
            }));

      const deductedSummary: string[] = [];
      const nextSpareCatalog = state.spareCatalog.map((cat) => {
        const hit = deductList.find((d) => d.partCode === cat.partCode);
        if (!hit || hit.quantity <= 0) return cat;
        const nextQty = Math.max(0, cat.stockQuantity - hit.quantity);
        deductedSummary.push(`${cat.partCode}(-${hit.quantity}→余${nextQty})`);
        return { ...cat, stockQuantity: nextQty };
      });

      const finalOrder =
        deductedSummary.length > 0
          ? {
              ...result.order,
              logs: result.order.logs.map((l, idx) =>
                idx === result.order.logs.length - 1
                  ? {
                      ...l,
                      comment: `${l.comment}｜已联动扣减备件库存：${deductedSummary.join('、')}`,
                    }
                  : l
              ),
            }
          : result.order;

      setState((prev) => ({
        ...prev,
        spareCatalog: nextSpareCatalog,
        workOrders: prev.workOrders.map((w) =>
          w.id === orderId ? finalOrder : w
        ),
        lastModifiedAt: formatTimestamp(),
      }));
      pushToast(
        'success',
        `工单验收通过：${order.orderNo}`,
        `累计耗时 ${repairHours}h｜${satisfactionScore ? `满意度 ${satisfactionScore} 分` : '未评价（不计入满意度样本）'}${deductedSummary.length > 0 ? `｜已扣减备件 ${deductedSummary.join('、')}` : ''}`
      );
      return { ok: true, message: '验收通过', data: finalOrder };
    },
    [currentUser, state.workOrders, state.spareCatalog, pushToast]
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

  // ============ F7 数据导入（严格去重计数、覆盖前自动建还原点并保留已有单据审计日志） ============
  const importWorkOrdersBatch = useCallback(
    (
      orders: WorkOrder[],
      mode: 'append' | 'replace'
    ): ActionResult<ImportBatchStats> => {
      if (!hasPermission(currentUser, 'import_export')) {
        const msg = getPermissionDenyReason(currentUser, 'import_export');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      if (orders.length === 0) {
        const msg = '无可导入的有效工单记录，未改动现有业务数据。';
        pushToast('warning', '导入已取消', msg);
        return { ok: false, message: msg };
      }

      const prevState = stateRef.current;
      const existingMap = new Map(
        prevState.workOrders.map((w) => [w.orderNo, w])
      );

      let addedCount = 0;
      let skippedCount = 0;
      let removedCount = 0;
      let preservedLogsCount = 0;
      let nextOrders: WorkOrder[];

      if (mode === 'replace') {
        // 覆盖前自动创建可验证还原点，避免误覆盖无法回滚
        const autoSnapPayload = buildBackupPayload(
          prevState,
          'CSV工单覆盖前自动还原点'
        );
        const autoSnap: LocalSnapshotRecord = {
          id: `SNAP-AUTO-${Date.now()}`,
          createdAt: formatTimestamp(),
          label: `CSV覆盖前自动安全还原点（原 ${prevState.workOrders.length} 单）`,
          operatorName: currentUser.name,
          summary: {
            engines: prevState.engines.length,
            systems: prevState.systems.length,
            components: prevState.components.length,
            faults: prevState.faults.length,
            personnel: prevState.personnel.length,
            workOrders: prevState.workOrders.length,
          },
          payload: autoSnapPayload,
        };
        setSnapshots((prevSnaps) => [autoSnap, ...prevSnaps].slice(0, 10));
        if (sqliteConnectedRef.current) {
          void saveSnapshotToBackend(autoSnap);
        }

        const incomingOrderNos = new Set(orders.map((o) => o.orderNo));
        removedCount = prevState.workOrders.filter(
          (w) => !incomingOrderNos.has(w.orderNo)
        ).length;

        // 保留同编号原工单的历史流转审计日志，杜绝 70 条日志被抹成 20 条
        nextOrders = orders.map((incoming) => {
          const old = existingMap.get(incoming.orderNo);
          if (old && old.logs && old.logs.length > 0) {
            preservedLogsCount += old.logs.length;
            return {
              ...incoming,
              id: old.id,
              createdByUserId: old.createdByUserId,
              repairRounds: old.repairRounds,
              lotoChecklist: old.lotoChecklist,
              trialMetrics: old.trialMetrics,
              repairPlan: old.faultId === incoming.faultId && old.engineId === incoming.engineId &&
                old.componentId === incoming.componentId && old.cylinderUnit === incoming.cylinderUnit &&
                old.faultDescription === incoming.faultDescription && old.inspection === incoming.inspection
                ? old.repairPlan : undefined,
              acceptedBySignature: old.acceptedBySignature,
              logs: [...old.logs],
            };
          }
          addedCount += 1;
          return incoming;
        });
      } else {
        const deduped: WorkOrder[] = [];
        for (const o of orders) {
          if (existingMap.has(o.orderNo)) {
            skippedCount += 1;
          } else {
            deduped.push(o);
            addedCount += 1;
          }
        }
        nextOrders = [...deduped, ...prevState.workOrders];
      }

      const timestamp = formatTimestamp();
      setState((prev) => ({
        ...prev,
        workOrders: nextOrders,
        lastModifiedAt: timestamp,
      }));

      const summaryMsg =
        mode === 'replace'
          ? `覆盖完成：共载入 ${nextOrders.length} 条（新增 ${addedCount}、移除 ${removedCount}、保留历史审计日志 ${preservedLogsCount} 条，并已自动生成还原点）`
          : `增量追加完成：新增 ${addedCount} 条，跳过重复 ${skippedCount} 条`;

      pushToast(
        addedCount === 0 && mode === 'append' ? 'info' : 'success',
        mode === 'replace' ? '工单 CSV 覆盖导入完成' : '工单 CSV 追加导入完成',
        summaryMsg
      );
      return {
        ok: true,
        message: summaryMsg,
        data: { addedCount, skippedCount, removedCount, preservedLogsCount },
      };
    },
    [currentUser, pushToast]
  );

  const importFaultsBatch = useCallback(
    (
      faults: FaultDefinition[],
      mode: 'append' | 'replace'
    ): ActionResult<ImportBatchStats> => {
      if (!hasPermission(currentUser, 'import_export')) {
        const msg = getPermissionDenyReason(currentUser, 'import_export');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const prevState = stateRef.current;
      const existingCodes = new Set(prevState.faults.map((f) => f.code));
      const deduped = faults.filter((f) => !existingCodes.has(f.code));
      const addedCount = mode === 'replace' ? faults.length : deduped.length;
      const skippedCount = mode === 'replace' ? 0 : faults.length - deduped.length;
      const removedCount = mode === 'replace' ? prevState.faults.length : 0;

      setState((prev) => ({
        ...prev,
        faults: mode === 'replace' ? faults : [...deduped, ...prev.faults],
        lastModifiedAt: formatTimestamp(),
      }));
      const msg =
        mode === 'replace'
          ? `已覆盖替换 ${faults.length} 条标准故障记录`
          : `新增 ${addedCount} 条，跳过重复 ${skippedCount} 条`;
      pushToast('success', '故障库 CSV 导入完成', msg);
      return {
        ok: true,
        message: msg,
        data: { addedCount, skippedCount, removedCount },
      };
    },
    [currentUser, pushToast]
  );

  const importPersonnelBatch = useCallback(
    (
      personnel: Personnel[],
      mode: 'append' | 'replace'
    ): ActionResult<ImportBatchStats> => {
      if (!hasPermission(currentUser, 'import_export')) {
        const msg = getPermissionDenyReason(currentUser, 'import_export');
        pushToast('error', '权限拦截', msg);
        return { ok: false, message: msg };
      }
      const prevState = stateRef.current;
      const existingIds = new Set(prevState.personnel.map((p) => p.employeeNo));
      const deduped = personnel.filter((p) => !existingIds.has(p.employeeNo));
      const addedCount = mode === 'replace' ? personnel.length : deduped.length;
      const skippedCount =
        mode === 'replace' ? 0 : personnel.length - deduped.length;
      const removedCount = mode === 'replace' ? prevState.personnel.length : 0;

      setState((prev) => {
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
      const msg =
        mode === 'replace'
          ? `已覆盖载入 ${personnel.length} 名运维人员`
          : `新增 ${addedCount} 名，跳过重复 ${skippedCount} 名`;
      pushToast('success', '人员名单 CSV 导入完成', msg);
      return {
        ok: true,
        message: msg,
        data: { addedCount, skippedCount, removedCount },
      };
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
      const prev = stateRef.current;
      const validUser = payload.personnel.find(
        (p) => p.id === prev.currentUserId
      );
      const restoredSpares = Array.isArray(payload.spareCatalog)
        ? payload.spareCatalog
        : prev.spareCatalog;
      const timestamp = formatTimestamp();
      const nextState: AppDataState = {
        schemaVersion: payload.schemaVersion || '2.0.0',
        currentUserId:
          validUser?.id || payload.personnel[0]?.id || prev.currentUserId,
        engines: payload.engines,
        systems: payload.systems,
        components: payload.components,
        spareCatalog: restoredSpares,
        faults: payload.faults,
        personnel: payload.personnel,
        workOrders: payload.workOrders,
        lastModifiedAt: timestamp,
      };
      const savedOk = sqliteConnectedRef.current
        ? true
        : savePersistedState(nextState);
      setState(nextState);
      if (savedOk) {
        setStorageWriteError(null);
        setLastSavedAt(timestamp);
        pushToast(
          'success',
          '全量业务数据恢复成功',
          `已恢复 ${payload.engines.length} 台整机、${restoredSpares.length} 项备件库存、${payload.faults.length} 条故障库及 ${payload.workOrders.length} 条工单`
        );
      } else {
        setStorageWriteError(
          '数据已载入内存，但写入浏览器 localStorage 失败（尚未持久保存）！请点击重试保存。'
        );
        pushToast('error', '恢复后写入本地存储失败', '当前状态尚未持久化，刷新后将丢失');
      }
      return { ok: true, message: savedOk ? '数据恢复成功' : '恢复已载入但本地写入失败' };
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
      const nextSnaps = [record, ...snapshots].slice(0, 10);
      const savedLocal = sqliteConnectedRef.current
        ? true
        : saveLocalSnapshots(nextSnaps);
      setSnapshots(nextSnaps);
      if (sqliteConnectedRef.current) {
        void saveSnapshotToBackend(record).then((stats) => {
          if (stats) setDbStatus(stats);
        });
      }
      if (savedLocal) {
        setStorageWriteError(null);
        pushToast(
          'success',
          '系统快照创建成功',
          `${record.label}（工单 ${record.summary.workOrders} 条，含 ${state.spareCatalog.length} 项备件库存，已持久化保存）`
        );
      } else {
        setStorageWriteError(
          '快照写入浏览器本地存储失败（存储空间不足或权限受限），刷新后快照将丢失！请改用「导出全量 JSON」保存到磁盘。'
        );
        pushToast(
          'error',
          '快照未能持久化（写入失败）',
          '浏览器拒绝写入 localStorage，请直接导出 JSON 文件留存备份。'
        );
      }
      return {
        ok: savedLocal,
        message: savedLocal ? '快照创建成功' : '快照写入失败（尚未保存）',
        data: record,
      };
    },
    [currentUser, state, snapshots, pushToast]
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
    storageWriteError,
    lastSavedAt,
    retryLocalSave,
    exportEmergencyBackupJson,
    refreshFromDatabase,
    authReady,
    isAuthenticated: Boolean(authSession),
    authSession,
    loginLogs,
    accountsMeta,
    login,
    logout,
    changePassword,
    adminResetUserPassword,
    togglePersonnelActive,
    currentUser,
    visibleWorkOrders,
    myAssignedOrders,
    myPendingAssignedOrders,
    newlyAssignedOrderIds,
    acknowledgeAssignedOrder,
    activeMenu,
    setActiveMenu,
    workOrderStatusPreset,
    setWorkOrderStatusPreset,
    workOrderScopePreset,
    setWorkOrderScopePreset,
    workOrderDuePreset,
    setWorkOrderDuePreset,
    workOrderFilterResetSeq,
    jumpToWorkOrdersView,
    focusedWorkOrderId,
    openWorkOrderDirectly,
    clearFocusedWorkOrderId,
    quickCreateDraft,
    openQuickCreateWorkOrder,
    clearQuickCreateDraft,
    switchUser,
    addEngine,
    updateEngine,
    deleteEngine,
    addSystem,
    deleteSystem,
    addComponent,
    updateComponent,
    deleteComponent,
    addFault,
    updateFault,
    deleteFault,
    createWorkOrder,
    refreshRepairPlan,
    updateWorkOrder,
    deleteWorkOrder,
    dispatchWorkOrder,
    reassignWorkOrder,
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
