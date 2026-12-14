import React, { useMemo, useState } from 'react';
import {
  Activity,
  Anchor,
  Bell,
  BookOpenCheck,
  ClipboardList,
  Database,
  FolderTree,
  GraduationCap,
  HardDrive,
  KeyRound,
  LogOut,
  Menu,
  Plus,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import type { MenuKey } from './types';
import { canAccessMenu } from './utils/rbac';
import { computeDashboardKPIs } from './utils/kpi';
import { RoleBadge, SkillLevelBadge, ToastContainer } from './components/Badges';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { WorkOrdersPage } from './pages/WorkOrdersPage';
import { EquipmentPage } from './pages/EquipmentPage';
import { FaultsPage } from './pages/FaultsPage';
import { PracticePage } from './pages/PracticePage';
import { DataIOPage } from './pages/DataIOPage';
import { SettingsPage } from './pages/SettingsPage';

interface NavItem {
  key: MenuKey;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: '数据看板',
    desc: 'F6 实时KPI与图表',
    icon: Activity,
  },
  {
    key: 'workorders',
    label: '工单管理',
    desc: 'F3/F4/F5 派工与状态机',
    icon: ClipboardList,
  },
  {
    key: 'equipment',
    label: '设备管理',
    desc: 'F1 三型机三级树台账',
    icon: FolderTree,
  },
  {
    key: 'faults',
    label: '故障管理',
    desc: 'F2 四级联动与备件提示',
    icon: BookOpenCheck,
  },
  {
    key: 'practice',
    label: '维修练习',
    desc: '5本权威教材与在线刷题',
    icon: GraduationCap,
  },
  {
    key: 'data_io',
    label: '数据导入导出',
    desc: 'F7 CSV/JSON 防乱码',
    icon: Database,
  },
  {
    key: 'settings',
    label: '系统设置',
    desc: 'F8/F9 数据库与权限安全',
    icon: Settings,
  },
];

const AppShell: React.FC = () => {
  const {
    state,
    dbStatus,
    authReady,
    isAuthenticated,
    logout,
    currentUser,
    myPendingAssignedOrders,
    newlyAssignedOrderIds,
    openWorkOrderDirectly,
    setWorkOrderScopePreset,
    setWorkOrderStatusPreset,
    activeMenu,
    setActiveMenu,
    openQuickCreateWorkOrder,
    toasts,
    dismissToast,
  } = useApp();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [showMyInbox, setShowMyInbox] = useState(false);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => canAccessMenu(currentUser, item.key)),
    [currentUser]
  );

  const kpis = useMemo(
    () => computeDashboardKPIs(state.workOrders),
    [state.workOrders]
  );

  const activeNavMeta = NAV_ITEMS.find((n) => n.key === activeMenu);

  // 认证状态初始化中
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950 text-white">
        <div className="text-center space-y-3">
          <Anchor className="w-9 h-9 text-sky-400 mx-auto animate-pulse" />
          <div className="text-sm font-medium text-sky-100">
            正在校验身份会话与数据库连接...
          </div>
        </div>
      </div>
    );
  }

  // 未登录拦截：进入统一登录系统
  if (!isAuthenticated) {
    return (
      <>
        <LoginPage />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const renderPage = () => {
    switch (activeMenu) {
      case 'dashboard':
        return <DashboardPage />;
      case 'workorders':
        return <WorkOrdersPage />;
      case 'equipment':
        return <EquipmentPage />;
      case 'faults':
        return <FaultsPage />;
      case 'practice':
        return <PracticePage />;
      case 'data_io':
        return <DataIOPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  const renderNavLinks = () => (
    <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto" aria-label="主导航菜单">
      <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400/80">
        核心功能模块
      </div>
      {visibleNavItems.map((item) => {
        const Icon = item.icon;
        const active = activeMenu === item.key;
        return (
          <button
            key={item.key}
            type="button"
            data-testid={`nav-${item.key}`}
            onClick={() => {
              setActiveMenu(item.key);
              setMobileNavOpen(false);
            }}
            className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
              active
                ? 'bg-gradient-to-r from-sky-500/25 via-sky-500/15 to-cyan-500/5 text-white border border-sky-400/35 shadow-md shadow-sky-950/30'
                : 'text-slate-300/90 border border-transparent hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {active && (
              <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-cyan-300 to-sky-500 shadow-[0_0_8px_#38bdf8]" />
            )}
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition ${
                active
                  ? 'bg-sky-500/30 text-cyan-200 ring-1 ring-sky-300/40'
                  : 'bg-white/[0.05] text-slate-400 group-hover:bg-white/[0.1] group-hover:text-sky-200'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-semibold leading-tight tracking-tight">
                {item.label}
              </div>
              <div
                className={`text-[10px] truncate mt-0.5 ${
                  active ? 'text-sky-200/90' : 'text-slate-400/90'
                }`}
              >
                {item.desc}
              </div>
            </div>
            {item.key === 'workorders' && kpis.pendingOrders > 0 && (
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                  active
                    ? 'bg-sky-400/30 text-white border border-sky-300/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/25'
                }`}
              >
                {kpis.pendingOrders}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex marine-canvas text-slate-800">
      {/* 桌面端深海蓝渐变工业侧边栏（固定吸顶全高） */}
      <aside className="hidden lg:flex lg:flex-col w-64 sticky top-0 h-screen bg-gradient-to-b from-[#061124] via-[#0b1c38] to-[#08152b] text-white shrink-0 border-r border-sky-950/60 shadow-xl relative overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -left-16 w-52 h-52 rounded-full bg-sky-500/15 blur-3xl" />
        <div className="relative z-10 px-4 py-4 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400/30 to-cyan-500/10 border border-sky-300/35 flex items-center justify-center text-cyan-200 shrink-0 shadow-lg shadow-sky-950/50">
            <Anchor className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight leading-tight text-white">
              船用柴油机工单系统
            </div>
            <div className="text-[10px] text-cyan-300/90 font-mono mt-0.5 tracking-wide">
              MD-WOMS · PRO v2.3
            </div>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex flex-col min-h-0">
          {renderNavLinks()}
        </div>

        {/* 底部当前存储/数据库状态 */}
        <div className="relative z-10 m-3 rounded-xl p-3 border border-white/10 bg-white/[0.04] backdrop-blur-sm space-y-1.5 text-[11px]">
          <div className="flex items-center gap-2 text-slate-100">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                dbStatus.mode === 'sqlite'
                  ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]'
                  : 'bg-sky-400'
              }`}
            />
            <HardDrive className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate font-medium" data-testid="storage-mode-badge">
              {dbStatus.mode === 'sqlite'
                ? 'SQLite 数据库已连接'
                : '本地存储 · 离线可用'}
            </span>
          </div>
          {dbStatus.mode === 'sqlite' && (
            <div className="text-emerald-300/90 font-mono text-[10px] truncate">
              marine_diesel.db · {dbStatus.dbSizeKB ?? 0} KB
            </div>
          )}
          <div className="text-slate-400 font-mono text-[10px]">
            最近同步：{state.lastModifiedAt}
          </div>
        </div>
      </aside>

      {/* 移动端抽屉侧边栏 */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 bg-navy-900 text-white flex flex-col z-10 shadow-2xl">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Anchor className="w-5 h-5 text-sky-400" />
                <span className="text-sm font-bold">船用柴油机工单系统</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks()}
          </aside>
        </div>
      )}

      {/* 主内容区域 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 顶部磨砂玻璃工具栏 */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 h-16 flex items-center justify-between gap-3 shadow-[0_1px_12px_-4px_rgba(12,27,51,0.08)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="展开导航菜单"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-navy-900 whitespace-nowrap">
                  {activeNavMeta?.label || '数据看板'}
                </span>
                <span className="hidden xl:inline-block text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-500 whitespace-nowrap">
                  {activeNavMeta?.desc}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* 我的派单实时提醒铃铛（指派给当前用户的未闭环工单） */}
            <div className="relative shrink-0">
              <button
                type="button"
                data-testid="btn-my-assigned-bell"
                onClick={() => setShowMyInbox((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition whitespace-nowrap ${
                  newlyAssignedOrderIds.length > 0
                    ? 'bg-amber-50 border-amber-300 text-amber-800 ring-2 ring-amber-400/40 animate-pulse'
                    : myPendingAssignedOrders.length > 0
                      ? 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
                title="查看指派给我的工单"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">指派给我</span>
                <span
                  data-testid="my-assigned-count"
                  className={`font-mono px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    newlyAssignedOrderIds.length > 0
                      ? 'bg-rose-600 text-white'
                      : myPendingAssignedOrders.length > 0
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {myPendingAssignedOrders.length}
                </span>
              </button>

              {showMyInbox && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-navy-900 text-white flex items-center justify-between">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-sky-300" />
                      指派给【{currentUser.name}】的待办工单 ({myPendingAssignedOrders.length})
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMyInbox(false)}
                      className="text-slate-300 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {myPendingAssignedOrders.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        当前暂无指派给您的未闭环工单
                      </div>
                    ) : (
                      myPendingAssignedOrders.map((wo) => {
                        const isNew = newlyAssignedOrderIds.includes(wo.id);
                        const eng = state.engines.find((e) => e.id === wo.engineId);
                        const flt = state.faults.find((f) => f.id === wo.faultId);
                        return (
                          <button
                            key={wo.id}
                            type="button"
                            onClick={() => {
                              setShowMyInbox(false);
                              openWorkOrderDirectly(wo.id);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-sky-50/70 transition ${
                              isNew ? 'bg-amber-50/70' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-navy-900">
                                {wo.orderNo}
                              </span>
                              <div className="flex items-center gap-1">
                                {isNew && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                                    NEW 新指派
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-semibold">
                                  属于我 · {wo.status}
                                </span>
                              </div>
                            </div>
                            <div className="text-xs text-slate-700 mt-1 truncate font-medium">
                              {eng?.name} · {flt?.faultName || wo.faultId}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {wo.faultLevel}故障 · 要求完成：{wo.planCompleteTime}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMyInbox(false);
                        setWorkOrderStatusPreset('ALL');
                        setWorkOrderScopePreset('MINE_ASSIGNED');
                        setActiveMenu('workorders');
                      }}
                      className="text-xs font-semibold text-sky-700 hover:underline"
                    >
                      在工单管理中查看全部「属于我」的工单 →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 快捷报修按钮 */}
            <button
              type="button"
              onClick={() => openQuickCreateWorkOrder()}
              className="hidden md:inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-navy-800 to-sky-700 text-white hover:from-navy-700 hover:to-sky-600 shadow-sm hover:shadow transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              快速建单
            </button>

            {/* 当前已登录身份芯片（带渐变首字头像） */}
            <div
              data-testid="current-user-chip"
              className="flex items-center gap-2 bg-white/90 border border-slate-200/90 rounded-xl px-2.5 py-1 shadow-xs whitespace-nowrap shrink-0"
            >
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-navy-800 to-sky-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 shadow-sm">
                {currentUser.name.slice(0, 1)}
              </span>
              <div className="text-xs leading-tight whitespace-nowrap">
                <span className="font-bold text-slate-800">
                  {currentUser.name}
                </span>
                <span className="hidden lg:inline text-slate-400 ml-1">
                  ({currentUser.jobTitle})
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-1 border-l border-slate-200 pl-2">
                <RoleBadge role={currentUser.role} />
                <SkillLevelBadge level={currentUser.skillLevel} />
              </div>
            </div>

            {/* 自助修改密码 */}
            <button
              type="button"
              data-testid="btn-change-password"
              onClick={() => setShowChangePwd(true)}
              title="修改登录密码"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="hidden md:inline">改密</span>
            </button>

            {/* 退出登录 / 切换账号 */}
            <button
              type="button"
              data-testid="btn-logout"
              onClick={() => void logout()}
              title="安全退出登录并切换账号"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>退出/切换</span>
            </button>
          </div>
        </header>

        {/* 页面内容画布 */}
        <main
          key={activeMenu}
          className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto animate-fade-up"
        >
          {renderPage()}
        </main>
      </div>

      {/* 修改密码弹窗 */}
      <ChangePasswordModal
        open={showChangePwd}
        onClose={() => setShowChangePwd(false)}
      />

      {/* 全局 Toast 提示容器 */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
