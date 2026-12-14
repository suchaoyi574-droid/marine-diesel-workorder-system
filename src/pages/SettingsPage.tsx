import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  BookMarked,
  Check,
  Database,
  Download,
  Edit3,
  HardDrive,
  History,
  KeyRound,
  RefreshCw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  UserCog,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchDbTablePreview } from '../utils/apiClient';
import type {
  FaultDefinition,
  FaultLevel,
  PermissionKey,
  SkillLevel,
  UserRole,
} from '../types';
import {
  FaultLevelBadge,
  RoleBadge,
  SkillLevelBadge,
} from '../components/Badges';
import {
  PERMISSION_LABELS,
  ROLE_MENU_ACCESS,
  ROLE_META,
  ROLE_PERMISSIONS,
  hasPermission,
} from '../utils/rbac';
import { buildBackupPayload, getStorageUsageBytes } from '../utils/storage';
import {
  decodeBufferSmart,
  triggerBrowserDownload,
  validateBackupJson,
} from '../utils/csvHelper';

type SettingsTab = 'database' | 'rbac' | 'fault_dict' | 'backup' | 'danger';

const DB_TABLE_LABELS: Record<string, string> = {
  engines: 'engines（整机台账）',
  systems: 'systems（一级系统）',
  components: 'components（二级部件）',
  spare_parts: 'spare_parts（备件库存）',
  faults: 'faults（标准故障库）',
  personnel: 'personnel（人员角色）',
  user_accounts: 'user_accounts（登录账号密码）',
  auth_sessions: 'auth_sessions（在线会话令牌）',
  login_logs: 'login_logs（登录审计日志）',
  work_orders: 'work_orders（维修工单）',
  work_order_logs: 'work_order_logs（流转审计日志）',
  db_snapshots: 'db_snapshots（备份快照）',
};

const MENU_NAMES: Record<string, string> = {
  dashboard: '数据看板',
  workorders: '工单管理',
  equipment: '设备管理',
  faults: '故障管理',
  practice: '维修练习',
  data_io: '数据导入导出',
  settings: '系统设置',
};

export const SettingsPage: React.FC = () => {
  const {
    state,
    dbStatus,
    refreshFromDatabase,
    authSession,
    loginLogs,
    accountsMeta,
    adminResetUserPassword,
    togglePersonnelActive,
    currentUser,
    updatePersonnelSkill,
    updateFault,
    deleteFault,
    snapshots,
    createLocalSnapshot,
    restoreLocalSnapshot,
    deleteLocalSnapshot,
    restoreFromBackupPayload,
    clearDemoWorkOrders,
    resetAllToSeedData,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<SettingsTab>('database');
  const [selectedDbTable, setSelectedDbTable] = useState<string>('work_orders');
  const [tablePreview, setTablePreview] = useState<{
    table: string;
    count: number;
    rows: Record<string, unknown>[];
  } | null>(null);
  const [loadingTable, setLoadingTable] = useState(false);

  const buildLocalTablePreview = useCallback(
    (tbl: string): { table: string; count: number; rows: Record<string, unknown>[] } => {
      switch (tbl) {
        case 'engines':
          return {
            table: tbl,
            count: state.engines.length,
            rows: state.engines.slice(0, 30).map((e) => ({
              id: e.id,
              code: e.code,
              name: e.name,
              power_kw: e.powerKw,
              running_hours: e.runningHours,
              next_overhaul_hours: e.nextOverhaulHours ?? '',
              vessel: e.vesselName,
              status: e.status,
            })),
          };
        case 'systems':
          return {
            table: tbl,
            count: state.systems.length,
            rows: state.systems.slice(0, 30).map((s) => ({
              id: s.id,
              engine_id: s.engineId,
              code: s.code,
              name: s.name,
              category: s.category,
              team: s.maintainerTeam,
              cycle_days: s.inspectionCycleDays,
              status: s.status,
            })),
          };
        case 'components':
          return {
            table: tbl,
            count: state.components.length,
            rows: state.components.slice(0, 30).map((c) => ({
              id: c.id,
              system_id: c.systemId,
              code: c.code,
              name: c.name,
              criticality: c.criticality,
              current_hours: c.currentHours,
              life_hours: c.serviceLifeHours,
              status: c.status,
            })),
          };
        case 'spare_parts':
          return {
            table: tbl,
            count: state.spareCatalog.length,
            rows: state.spareCatalog.slice(0, 30).map((sp) => ({
              part_code: sp.partCode,
              part_name: sp.partName,
              spec: sp.spec,
              applicable_engine: sp.applicableEngine,
              stock_quantity: sp.stockQuantity,
              unit: sp.unit,
              stock_status:
                sp.stockQuantity <= 0
                  ? '缺货'
                  : sp.stockQuantity <= 3
                    ? '偏低'
                    : '充足',
            })),
          };
        case 'faults':
          return {
            table: tbl,
            count: state.faults.length,
            rows: state.faults.slice(0, 30).map((f) => ({
              id: f.id,
              code: f.code,
              engine_id: f.engineId,
              fault_name: f.faultName,
              fault_level: f.faultLevel,
              est_hours: f.estimatedHours,
            })),
          };
        case 'personnel':
          return {
            table: tbl,
            count: state.personnel.length,
            rows: state.personnel.slice(0, 30).map((p) => ({
              id: p.id,
              employee_no: p.employeeNo,
              name: p.name,
              role: p.roleLabel,
              skill_level: p.skillLevel,
              department: p.department,
              active: p.active ? '在岗' : '停用',
            })),
          };
        case 'user_accounts': {
          const list =
            accountsMeta.length > 0
              ? accountsMeta.map((a) => {
                  const person = state.personnel.find((p) => p.id === a.userId);
                  return {
                    user_id: a.userId,
                    username: a.username,
                    name: person?.name || '-',
                    role: person?.roleLabel || '-',
                    failed_attempts: a.failedAttempts,
                    last_login_at: a.lastLoginAt || '-',
                  };
                })
              : state.personnel.map((p) => ({
                  user_id: p.id,
                  username: p.employeeNo,
                  name: p.name,
                  role: p.roleLabel,
                  active: p.active ? '启用' : '停用',
                }));
          return { table: tbl, count: list.length, rows: list.slice(0, 30) };
        }
        case 'auth_sessions':
          return {
            table: tbl,
            count: authSession ? 1 : 0,
            rows: authSession
              ? [
                  {
                    user_id: authSession.userId,
                    username: authSession.username,
                    auth_source: authSession.authSource,
                    remember_me: authSession.rememberMe ? '是' : '否',
                    expires_at: authSession.expiresAt,
                  },
                ]
              : [],
          };
        case 'login_logs':
          return {
            table: tbl,
            count: loginLogs.length,
            rows: loginLogs.slice(0, 30).map((l) => ({
              id: l.id,
              username: l.username,
              user_name: l.userName || '-',
              role: l.roleLabel || '-',
              success: l.success ? '成功' : '失败',
              message: l.message,
              timestamp: l.timestamp,
            })),
          };
        case 'work_order_logs': {
          const allLogs = state.workOrders.flatMap((w) =>
            w.logs.map((lg) => ({
              order_no: w.orderNo,
              timestamp: lg.timestamp,
              operator: lg.operatorName,
              action: lg.actionLabel,
              from_status: lg.fromStatus || '-',
              to_status: lg.toStatus,
              comment: lg.comment,
            }))
          );
          return {
            table: tbl,
            count: allLogs.length,
            rows: allLogs.slice(0, 30),
          };
        }
        case 'db_snapshots':
          return {
            table: tbl,
            count: snapshots.length,
            rows: snapshots.slice(0, 30).map((s) => ({
              id: s.id,
              label: s.label,
              created_at: s.createdAt,
              operator: s.operatorName,
              engines: s.summary.engines,
              faults: s.summary.faults,
              work_orders: s.summary.workOrders,
            })),
          };
        case 'work_orders':
        default:
          return {
            table: 'work_orders',
            count: state.workOrders.length,
            rows: state.workOrders.slice(0, 30).map((w) => ({
              order_no: w.orderNo,
              engine_id: w.engineId,
              cylinder_unit: w.cylinderUnit || '-',
              fault_level: w.faultLevel,
              priority: w.priority,
              status: w.status,
              assignee: w.assigneeName || '待派单',
              reported_by: w.reportedBy,
              created_at: w.createdAt,
            })),
          };
      }
    },
    [
      state,
      accountsMeta,
      authSession,
      loginLogs,
      snapshots,
    ]
  );

  const handleLoadTablePreview = useCallback(
    async (tbl: string) => {
      setSelectedDbTable(tbl);
      if (dbStatus.mode !== 'sqlite') {
        setTablePreview(buildLocalTablePreview(tbl));
        return;
      }
      setLoadingTable(true);
      const res = await fetchDbTablePreview(tbl, 30);
      setTablePreview(res ?? buildLocalTablePreview(tbl));
      setLoadingTable(false);
    },
    [dbStatus.mode, buildLocalTablePreview]
  );

  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [editingFault, setEditingFault] = useState<FaultDefinition | null>(
    null
  );
  const [confirmAction, setConfirmAction] = useState<
    null | 'clear_orders' | 'reset_seed'
  >(null);
  const [pendingBackupPreview, setPendingBackupPreview] = useState<{
    filename: string;
    warnings: string[];
    payload: NonNullable<
      Extract<ReturnType<typeof validateBackupJson>, { valid: true }>['payload']
    >;
  } | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // 打开“存储引擎状态”页签时自动加载当前选中表的预览
  useEffect(() => {
    if (tab === 'database') {
      void handleLoadTablePreview(selectedDbTable);
    }
  }, [tab, selectedDbTable, handleLoadTablePreview]);

  // Esc 快捷关闭设置页弹窗
  useEffect(() => {
    if (!editingFault && !confirmAction && !pendingBackupPreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingBackupPreview) setPendingBackupPreview(null);
      else if (confirmAction) setConfirmAction(null);
      else if (editingFault) setEditingFault(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingFault, confirmAction, pendingBackupPreview]);

  if (!hasPermission(currentUser, 'access_settings')) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-10 text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">
          系统设置访问受限（RBAC 权限拦截）
        </h3>
        <p className="text-xs text-slate-500">
          当前登录角色为【{currentUser.roleLabel}】，仅【系统管理员】可访问系统设置、备份恢复与数据清空功能。
        </p>
      </div>
    );
  }

  const storageInfo = getStorageUsageBytes();

  const handleSaveFaultEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFault) return;
    const res = updateFault(editingFault);
    if (res.ok) setEditingFault(null);
  };

  const handleExportBackupFile = () => {
    const payload = buildBackupPayload(state, '系统设置手动备份');
    triggerBrowserDownload(
      JSON.stringify(payload, null, 2),
      `marine_diesel_backup_${Date.now()}.json`,
      'application/json;charset=utf-8'
    );
    pushToast('success', '已导出全量 JSON 备份文件');
  };

  const handleImportBackupFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const { text } = decodeBufferSmart(buf);
    const checked = validateBackupJson(text);
    if (!checked.valid) {
      pushToast('error', '备份恢复校验失败', checked.error);
    } else {
      setPendingBackupPreview({
        filename: file.name,
        warnings: checked.warnings,
        payload: checked.payload,
      });
    }
    if (backupInputRef.current) backupInputRef.current.value = '';
  };

  const roles: UserRole[] = ['admin', 'supervisor', 'technician'];
  const allPerms = Object.keys(PERMISSION_LABELS) as PermissionKey[];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl surface-card p-4 sm:p-5">
        <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5 tracking-tight">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-navy-800 to-sky-700 text-white flex items-center justify-center shadow-sm">
            <Settings className="w-4 h-4" />
          </span>
          系统设置与运维管理中心
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          支持 SQLite 数据库表检视、用户切换与角色权限矩阵管理、故障字典维护、本地/文件双模式系统备份恢复及演示数据清空重置
        </p>
      </div>

      {/* 页签导航 */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 text-xs">
        {[
          {
            key: 'database' as const,
            label:
              dbStatus.mode === 'sqlite'
                ? 'SQLite 数据库状态（已连接）'
                : '存储引擎状态（离线模式）',
            icon: Database,
          },
          { key: 'rbac' as const, label: '用户切换与角色权限', icon: UserCog },
          {
            key: 'fault_dict' as const,
            label: `故障字典维护 (${state.faults.length})`,
            icon: BookMarked,
          },
          {
            key: 'backup' as const,
            label: `系统数据备份与恢复 (${snapshots.length})`,
            icon: ArchiveRestore,
          },
          {
            key: 'danger' as const,
            label: '演示数据清空与出厂重置',
            icon: AlertTriangle,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                if (item.key === 'database') {
                  void handleLoadTablePreview(selectedDbTable);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold transition ${
                active
                  ? 'bg-navy-800 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB 0: SQLite 关系型数据库状态与表检视 ================= */}
      {tab === 'database' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                      dbStatus.mode === 'sqlite'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-sky-50 text-sky-800 border border-sky-200'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        dbStatus.mode === 'sqlite'
                          ? 'bg-emerald-500 animate-pulse'
                          : 'bg-sky-500'
                      }`}
                    />
                    {dbStatus.database}
                  </span>
                  {dbStatus.mode === 'sqlite' && (
                    <span className="font-mono text-slate-500">
                      文件大小：{dbStatus.dbSizeKB ?? 0} KB
                    </span>
                  )}
                </div>
                <p className="text-slate-600 mt-2 leading-relaxed">
                  {dbStatus.mode === 'sqlite' ? (
                    <>
                      当前已连接本地真实 SQLite 关系型数据库文件{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-navy-800">
                        {dbStatus.dbPath}
                      </code>
                      ，所有工单新增、派工、状态机流转、验收、字典维护与快照备份均通过 ACID 事务实时写入磁盘 `.db` 文件。
                    </>
                  ) : (
                    <>
                      当前处于离线/静态页面访问模式，业务数据自动持久化于浏览器{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">
                        localStorage
                      </code>
                      （占用 {storageInfo.totalKB} KB）。若需启用真实 SQLite 关系型数据库，请在项目目录运行{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">
                        npm start
                      </code>{' '}
                      后访问{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">
                        http://127.0.0.1:3001
                      </code>
                      。
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshFromDatabase()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  刷新同步状态
                </button>
                {dbStatus.mode === 'sqlite' && (
                  <a
                    href="/api/db/download"
                    download="marine_diesel.db"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-navy-800 text-white hover:bg-navy-700 font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    下载 marine_diesel.db
                  </a>
                )}
              </div>
            </div>

            {/* 12 张关系表行数实时统计 */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[
                ['engines', state.engines.length],
                ['systems', state.systems.length],
                ['components', state.components.length],
                ['spare_parts', state.spareCatalog.length],
                ['faults', state.faults.length],
                ['personnel', state.personnel.length],
                ['user_accounts', accountsMeta.length || state.personnel.length],
                ['auth_sessions', dbStatus.tables?.auth_sessions ?? 1],
                ['login_logs', dbStatus.tables?.login_logs ?? loginLogs.length],
                ['work_orders', state.workOrders.length],
                [
                  'work_order_logs',
                  dbStatus.tables?.work_order_logs ??
                    state.workOrders.reduce((s, w) => s + w.logs.length, 0),
                ],
                ['db_snapshots', dbStatus.tables?.db_snapshots ?? snapshots.length],
              ].map(([tblName, fallbackCount]) => {
                const name = String(tblName);
                const count = dbStatus.tables?.[name] ?? Number(fallbackCount);
                const active = selectedDbTable === name;
                return (
                  <button
                    key={name}
                    type="button"
                    data-testid={`db-table-card-${name}`}
                    onClick={() => void handleLoadTablePreview(name)}
                    className={`rounded-lg border p-3 text-left transition ${
                      active
                        ? 'border-navy-600 bg-sky-50/70 ring-1 ring-navy-600/20'
                        : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/80'
                    }`}
                  >
                    <div className="font-mono text-[11px] text-slate-500 truncate">
                      {name}
                    </div>
                    <div className="text-lg font-bold font-mono text-navy-900 mt-0.5">
                      {count}{' '}
                      <span className="text-[11px] font-normal text-slate-400">
                        行
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 truncate mt-0.5">
                      {DB_TABLE_LABELS[name]?.split('（')[1]?.replace('）', '') || name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 实时数据表内容浏览器（SQLite 与本地离线模式均支持即时预览） */}
          <div
            data-testid="settings-table-preview"
            className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Table2 className="w-4 h-4 text-sky-600" />
                {dbStatus.mode === 'sqlite'
                  ? 'SQLite 实时表记录浏览：'
                  : '本地离线存储表数据预览：'}
                {DB_TABLE_LABELS[selectedDbTable] || selectedDbTable}
                {tablePreview && (
                  <span className="text-[11px] font-mono font-normal text-slate-500 ml-1">
                    （共 {tablePreview.count} 行，展示前 {tablePreview.rows.length} 行）
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void handleLoadTablePreview(selectedDbTable)}
                className="px-2.5 py-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium"
              >
                {loadingTable
                  ? '查询中...'
                  : dbStatus.mode === 'sqlite'
                    ? '执行 SELECT 查询'
                    : '刷新当前表预览'}
              </button>
            </div>
            {tablePreview && tablePreview.rows.length > 0 ? (
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                    <tr>
                      {Object.keys(tablePreview.rows[0])
                        .slice(0, 9)
                        .map((col) => (
                          <th
                            key={col}
                            className="py-2 px-3 font-mono whitespace-nowrap"
                          >
                            {col}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tablePreview.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        {Object.keys(tablePreview.rows[0])
                          .slice(0, 9)
                          .map((col) => (
                            <td
                              key={col}
                              className="py-1.5 px-3 max-w-[180px] truncate text-slate-700"
                            >
                              {String(row[col] ?? '')}
                            </td>
                          ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400">
                当前数据表暂无记录（共 0 行）
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 1: 账号安全管理、角色权限与登录审计 ================= */}
      {tab === 'rbac' && (
        <div className="space-y-5 text-xs">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  全员登录账号安全管理与派工资质配置（共 {state.personnel.length} 个账号）
                </h3>
                <p className="text-slate-500 mt-0.5">
                  支持重置员工密码、启停账号登录权限（停用后立即拦截登录）及调整派工资质等级；切换角色请点击右上角「退出/切换」重新安全认证
                </p>
              </div>
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                <span className="text-slate-500">当前登录：</span>
                <strong className="text-navy-900">{currentUser.name}</strong>
                <RoleBadge role={currentUser.role} />
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">工号 / 姓名 / 登录名</th>
                    <th className="py-2.5 px-3">角色与岗位</th>
                    <th className="py-2.5 px-3">派工资质等级</th>
                    <th className="py-2.5 px-3">账号状态 / 最近登录</th>
                    <th className="py-2.5 px-3 text-right">账号安全操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.personnel.map((p) => {
                    const isSelf = p.id === currentUser.id;
                    const meta = accountsMeta.find((a) => a.userId === p.id);
                    const loginName =
                      meta?.username || (p.id === 'ST-01' ? 'admin' : p.employeeNo);
                    return (
                      <tr
                        key={p.id}
                        className={
                          isSelf
                            ? 'bg-sky-50/60'
                            : !p.active
                              ? 'bg-rose-50/30 opacity-80'
                              : 'hover:bg-slate-50'
                        }
                      >
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-800">
                            {p.name}
                            {isSelf && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-sky-600 text-white">
                                当前
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {p.employeeNo} · 登录名：{loginName}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <RoleBadge role={p.role} />
                            <span className="text-slate-500">{p.jobTitle}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <SkillLevelBadge level={p.skillLevel} />
                            <select
                              aria-label={`调整${p.name}的资质等级`}
                              value={p.skillLevel}
                              onChange={(e) =>
                                updatePersonnelSkill(
                                  p.id,
                                  e.target.value as SkillLevel
                                )
                              }
                              className="px-2 py-1 border border-slate-200 rounded bg-white text-[11px]"
                            >
                              <option value="初级">初级</option>
                              <option value="中级">中级</option>
                              <option value="高级">高级</option>
                            </select>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              p.active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {p.active ? '正常启用' : '已停用'}
                          </span>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {meta?.lastLoginAt
                              ? `最近登录：${meta.lastLoginAt}`
                              : '尚未记录登录'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => void adminResetUserPassword(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
                          >
                            <KeyRound className="w-3 h-3 text-sky-600" />
                            重置密码
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => togglePersonnelActive(p.id)}
                            className={`px-2.5 py-1.5 rounded-lg font-medium ${
                              isSelf
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : p.active
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            {p.active ? '停用' : '启用'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 登录安全审计日志 */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <History className="w-4 h-4 text-sky-600" />
                登录与身份认证安全审计日志（最近 {loginLogs.length} 条）
              </h3>
              <span className="text-[11px] text-slate-400">
                实时记录登录成功、密码错误拦截、停用拒绝及安全登出事件
              </span>
            </div>
            {loginLogs.length === 0 ? (
              <div className="py-6 text-center text-slate-400">
                暂无登录审计日志
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-60">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="py-2 px-3">时间</th>
                      <th className="py-2 px-3">登录账号</th>
                      <th className="py-2 px-3">用户 / 角色</th>
                      <th className="py-2 px-3">结果</th>
                      <th className="py-2 px-3">审计详情</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loginLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">
                          {log.timestamp}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-navy-800">
                          {log.username}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {log.userName ? `${log.userName} (${log.roleLabel})` : '--'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              log.success
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {log.success ? '通过' : '拦截'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {log.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 3类角色权限矩阵对照表 */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              三类角色 RBAC 菜单与操作按钮权限矩阵
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">权限项 / 菜单范围</th>
                    {roles.map((r) => (
                      <th key={r} className="py-2.5 px-4 text-center">
                        <RoleBadge role={r} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/50">
                    <td className="py-2.5 px-4 font-semibold text-slate-700">
                      可见导航菜单
                    </td>
                    {roles.map((r) => (
                      <td key={r} className="py-2.5 px-4 text-center text-[11px]">
                        {ROLE_MENU_ACCESS[r]
                          .map((m) => MENU_NAMES[m])
                          .join('、')}
                      </td>
                    ))}
                  </tr>
                  {allPerms.map((perm) => (
                    <tr key={perm} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 text-slate-700">
                        {PERMISSION_LABELS[perm]}
                      </td>
                      {roles.map((r) => {
                        const allowed = ROLE_PERMISSIONS[r].includes(perm);
                        return (
                          <td key={r} className="py-2 px-4 text-center">
                            {allowed ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <Check className="w-3.5 h-3.5" />
                                允许
                              </span>
                            ) : (
                              <span className="text-rose-500 font-medium">
                                禁用 / 拦截
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {roles.map((r) => (
                <div
                  key={r}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <RoleBadge role={r} />
                  <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                    {ROLE_META[r].description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: 故障字典维护 ================= */}
      {tab === 'fault_dict' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                标准故障字典维护（实时同步至 F2 四级联动与 F3 工单新增）
              </h3>
              <p className="text-slate-500 mt-0.5">
                可直接编辑各条故障的名称、故障等级、参考工时与排查工艺；未被引用的条目支持删除
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">编码</th>
                  <th className="py-2.5 px-3">故障名称</th>
                  <th className="py-2.5 px-3">故障等级</th>
                  <th className="py-2.5 px-3">参考工时</th>
                  <th className="py-2.5 px-3">备件数量</th>
                  <th className="py-2.5 px-4 text-right">维护操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.faults.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-slate-500">
                      {f.code}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 max-w-md">
                      {f.faultName}
                    </td>
                    <td className="py-2.5 px-3">
                      <FaultLevelBadge level={f.faultLevel} />
                    </td>
                    <td className="py-2.5 px-3 font-mono">{f.estimatedHours}h</td>
                    <td className="py-2.5 px-3">{f.spareParts.length} 项</td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingFault({ ...f })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-50 text-sky-700 hover:bg-sky-100 font-medium"
                      >
                        <Edit3 className="w-3 h-3" />
                        编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFault(f.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 font-medium"
                      >
                        <Trash2 className="w-3 h-3" />
                        删除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 3: 系统数据备份与恢复 ================= */}
      {tab === 'backup' && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 本地快照创建 */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-sky-600" />
                  浏览器本地备份快照点
                </h3>
                <span className="font-mono text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  本地存储占用：{storageInfo.totalKB} KB
                </span>
              </div>
              <p className="text-slate-500">
                在执行批量导入、清空演示数据或大版本测试前，可先创建一个本地还原点，支持一键无损回滚。
              </p>
              <div className="flex gap-2">
                <input
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder="输入快照备注（如：12月验收演示前基线备份）"
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    createLocalSnapshot(snapshotLabel || '手动系统备份快照');
                    setSnapshotLabel('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 text-white font-semibold hover:bg-navy-700 shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  立即创建快照
                </button>
              </div>
            </div>

            {/* JSON 文件级备份恢复 */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3.5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ArchiveRestore className="w-4 h-4 text-emerald-600" />
                离线 JSON 文件级备份与恢复
              </h3>
              <p className="text-slate-500">
                将全量业务数据下载为本地 JSON 归档文件，或直接上传 JSON 备份文件覆盖恢复整个系统。
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleExportBackupFile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  下载离线备份 JSON
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportBackupFile}
                  className="hidden"
                  id="settings-backup-upload"
                />
                <label
                  htmlFor="settings-backup-upload"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  从 JSON 文件恢复
                </label>
              </div>
            </div>
          </div>

          {/* 历史快照列表 */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 font-bold text-slate-800">
              历史本地快照记录（最多保留最近 10 个）
            </div>
            {snapshots.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                尚未创建本地快照点，点击上方「立即创建快照」即可生成还原点
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div>
                      <div className="font-bold text-slate-800">
                        {snap.label}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        创建时间：{snap.createdAt} · 操作人：{snap.operatorName} ·
                        整机 {snap.summary.engines} 台 / 故障库 {snap.summary.faults} 条 /
                        工单 {snap.summary.workOrders} 条
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => restoreLocalSnapshot(snap.id)}
                        className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-medium hover:bg-sky-700"
                      >
                        恢复此快照
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteLocalSnapshot(snap.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        aria-label="删除快照"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 4: 演示数据清空与重置 ================= */}
      {tab === 'danger' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-xl border border-rose-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
              <Trash2 className="w-4 h-4" />
              清空全部工单数据（含演示、手工新建与导入）
            </div>
            <p className="text-slate-600 leading-relaxed">
              将清空当前系统内<strong>全部 {state.workOrders.length} 条工单</strong>（包括出厂演示工单、手工新建工单以及 CSV 导入工单），保留当前 {state.engines.length} 台柴油机三级设备树、备件库存、标准故障库及人员名单。清空后数据看板 4 项 KPI 实时归零且刷新页面后保持清空状态。
            </p>
            <button
              type="button"
              data-testid="btn-clear-demo-orders"
              onClick={() => setConfirmAction('clear_orders')}
              className="px-4 py-2 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
            >
              清空全部工单 ({state.workOrders.length} 条)
            </button>
          </div>

          <div className="bg-white rounded-xl border border-sky-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center gap-2 text-navy-900 font-bold text-sm">
              <RefreshCw className="w-4 h-4 text-sky-600" />
              恢复出厂全量演示种子数据
            </div>
            <p className="text-slate-600 leading-relaxed">
              一键重新载入标准 3 型主机（MAN B&amp;W 6G60ME-C9.2 / Wärtsilä 6L46F / MTU 20V 4000 M93L）、18个一级系统、36个二级部件、15项备件库存、108条标准故障库、15名运维人员与20条全流程演示工单，便于重复演示与回归验收。
            </p>
            <button
              type="button"
              data-testid="btn-reset-seed-data"
              onClick={() => setConfirmAction('reset_seed')}
              className="px-4 py-2 rounded-lg bg-navy-800 text-white font-semibold hover:bg-navy-700"
            >
              恢复出厂演示数据
            </button>
          </div>
        </div>
      )}

      {/* 故障编辑弹窗 */}
      {editingFault && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="编辑故障字典"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-navy-900 text-white flex items-center justify-between shrink-0">
              <h3 className="text-sm font-semibold">
                编辑故障字典：{editingFault.code}
              </h3>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setEditingFault(null)}
                className="text-slate-300 hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleSaveFaultEdit}
              className="p-5 space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  故障名称
                </label>
                <input
                  required
                  value={editingFault.faultName}
                  onChange={(e) =>
                    setEditingFault({
                      ...editingFault,
                      faultName: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    故障等级
                  </label>
                  <select
                    value={editingFault.faultLevel}
                    onChange={(e) =>
                      setEditingFault({
                        ...editingFault,
                        faultLevel: e.target.value as FaultLevel,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="初级">初级</option>
                    <option value="中级">中级</option>
                    <option value="高级">高级</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    参考修复工时 (h)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={editingFault.estimatedHours}
                    onChange={(e) =>
                      setEditingFault({
                        ...editingFault,
                        estimatedHours: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  标准排查与维修步骤 (SOP)
                </label>
                <textarea
                  rows={3}
                  value={editingFault.troubleshootingSteps}
                  onChange={(e) =>
                    setEditingFault({
                      ...editingFault,
                      troubleshootingSteps: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingFault(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-800 text-white font-semibold"
                >
                  保存修改
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 高危操作二次确认弹窗 */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="高危操作二次确认"
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {confirmAction === 'clear_orders'
                    ? '确认清空当前全部工单（含演示、手工新建与导入）？'
                    : '确认恢复出厂全量演示种子数据？'}
                </h4>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {confirmAction === 'clear_orders'
                    ? `清空范围：当前全部 ${state.workOrders.length} 条工单（包含所有手工新建、导入和演示记录，建议操作前先创建本地快照）。基础设备台账、备件库存与故障字典不受影响。`
                    : '该操作将使用标准 3 型主机（MAN / Wärtsilä / MTU）、36个二级部件、15项备件库存、108条故障库、15名人员与20条全流程演示工单覆盖当前数据。'}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs text-slate-600"
              >
                取消
              </button>
              <button
                type="button"
                data-testid="btn-confirm-danger-action"
                onClick={() => {
                  if (confirmAction === 'clear_orders') {
                    clearDemoWorkOrders();
                  } else {
                    resetAllToSeedData();
                  }
                  setConfirmAction(null);
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${
                  confirmAction === 'clear_orders'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-navy-800 hover:bg-navy-700'
                }`}
              >
                确认执行
              </button>
            </div>
          </div>
        </div>
      )}
      {/* JSON 备份恢复差异预览确认弹窗（与数据中心统一流程） */}
      {pendingBackupPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="确认恢复 JSON 备份"
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  确认从 JSON 备份文件恢复全量数据？
                </h4>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  文件：{pendingBackupPreview.filename} · 导出于{' '}
                  {pendingBackupPreview.payload.exportedAt}
                </div>
              </div>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setPendingBackupPreview(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                整机：{state.engines.length} →{' '}
                <strong className="text-navy-900">
                  {pendingBackupPreview.payload.engines.length}
                </strong>{' '}
                台
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                备件库存：{state.spareCatalog.length} →{' '}
                <strong className="text-navy-900">
                  {pendingBackupPreview.payload.spareCatalog
                    ? pendingBackupPreview.payload.spareCatalog.length
                    : state.spareCatalog.length}
                </strong>{' '}
                项
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                故障库：{state.faults.length} →{' '}
                <strong className="text-navy-900">
                  {pendingBackupPreview.payload.faults.length}
                </strong>{' '}
                条
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                人员：{state.personnel.length} →{' '}
                <strong className="text-navy-900">
                  {pendingBackupPreview.payload.personnel.length}
                </strong>{' '}
                人
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                工单：{state.workOrders.length} →{' '}
                <strong className="text-navy-900">
                  {pendingBackupPreview.payload.workOrders.length}
                </strong>{' '}
                条
              </div>
            </div>
            {pendingBackupPreview.warnings.length > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
                {pendingBackupPreview.warnings.map((w, i) => (
                  <div key={i}>⚠️ {w}</div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingBackupPreview(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600"
              >
                取消
              </button>
              <button
                type="button"
                data-testid="btn-confirm-settings-json-restore"
                onClick={() => {
                  restoreFromBackupPayload(pendingBackupPreview.payload);
                  setPendingBackupPreview(null);
                }}
                className="px-4 py-2 rounded-lg bg-navy-800 text-white font-semibold hover:bg-navy-700"
              >
                确认覆盖恢复
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
