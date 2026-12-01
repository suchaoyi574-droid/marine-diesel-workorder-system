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
  FaultDefinition,
  LocalSnapshotRecord,
  LoginAuditLog,
  MenuKey,
  Personnel,
  Priority,
  SystemBackupPayload,
  ToastMessage,
  UserAccountMeta,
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

export type WorkOrderScopeFilter = 'ALL' | 'MINE_ASSIGNED' | 'MINE_REPORTED';

interface AppContextValue {
  state: AppDataState;
  dbStatus: DbStatusInfo;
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
  myAssignedOrders: WorkOrder[];
  myPendingAssignedOrders: WorkOrder[];
  newlyAssignedOrderIds: string[];
  acknowledgeAssignedOrder: (orderId: string) => void;
  activeMenu: MenuKey;
  setActiveMenu: (menu: MenuKey) => void;
  workOrderStatusPreset: WorkOrderStatus | 'ALL';
  setWorkOrderStatusPreset: (status: WorkOrderStatus | 'ALL') => void;
  workOrderScopePreset: WorkOrderScopeFilter;
  setWorkOrderScopePreset: (scope: WorkOrderScopeFilter) => void;
  focusedWorkOrderId: string | null;
  openWorkOrderDirectly: (orderId: string) => void;
  clearFocusedWorkOrderId: () => void;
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

  const [activeMenu, setActiveMenuRaw] = useState<MenuKey>('dashboard');
  const [workOrderStatusPreset, setWorkOrderStatusPreset] = useState<
    WorkOrderStatus | 'ALL'
  >('ALL');
  const [workOrderScopePreset, setWorkOrderScopePreset] =
    useState<WorkOrderScopeFilter>('ALL');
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

  const myAssignedOrders = useMemo(
    () => state.workOrders.filter((w) => w.assigneeId === currentUser.id),
    [state.workOrders, currentUser.id]
  );

  const myPendingAssignedOrders = useMemo(
    () => myAssignedOrders.filter((w) => w.status !== '已验收'),
    [myAssignedOrders]
  );

  const acknowledgeAssignedOrder = useCallback((orderId: string) => {
    setNewlyAssignedOrderIds((prev) => prev.filter((id) => id !== orderId));
  }, []);

  const openWorkOrderDirectly = useCallback((orderId: string) => {
    setNewlyAssignedOrderIds((prev) => prev.filter((id) => id !== orderId));
    setFocusedWorkOrderId(orderId);
    setActiveMenuRaw('workorders');
  }, []);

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
            skipNextSyncRef.current = true;
            setState({ ...res.state, currentUserId: res.user.id });
          } else {
            setState((prev) => ({ ...prev, currentUserId: res.user!.id }));
          }
          if (res.snapshots) setSnapshots(res.snapshots);
          if (res.accountsMeta) setAccountsMeta(res.accountsMeta);
          if (res.dbStats) setDbStatus(res.dbStats);
          setActiveMenuRaw('dashboard');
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

  // 每次本地主动状态变更：写入 localStorage + 广播同浏览器其他标签页 + 实时写入 SQLite 推送给全部客户端
  // 远程/跨页同步而来的状态严格跳过回写与二次广播，彻底杜绝跨标签页乒乓循环
  useEffect(() => {
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    savePersistedState(state);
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
      void syncStateToBackend(state, tabClientIdRef.current).then((stats) => {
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
    focusedWorkOrderId,
    openWorkOrderDirectly,
    clearFocusedWorkOrderId,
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
