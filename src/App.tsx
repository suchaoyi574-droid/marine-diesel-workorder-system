import React, { useMemo, useState } from 'react';
import {
  Activity,
  Anchor,
  BookOpenCheck,
  ClipboardList,
  Database,
  FolderTree,
  HardDrive,
  KeyRound,
  LogOut,
  Menu,
  Plus,
  Settings,
  UserCircle2,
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
    activeMenu,
    setActiveMenu,
    openQuickCreateWorkOrder,
    toasts,
    dismissToast,
  } = useApp();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showChangePwd, setShowChangePwd] = useState(false);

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
      case 'data_io':
        return <DataIOPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  const renderNavLinks = () => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="主导航菜单">
      <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        核心功能模块（已按角色权限过滤）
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
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition ${
              active
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium leading-tight">
                {item.label}
              </div>
              <div
                className={`text-[10px] truncate mt-0.5 ${
                  active ? 'text-sky-100' : 'text-slate-400'
                }`}
              >
                {item.desc}
              </div>
            </div>
            {item.key === 'workorders' && kpis.pendingOrders > 0 && (
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-500/20 text-amber-300'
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
    <div className="min-h-screen flex bg-steel-50 text-slate-800">
      {/* 桌面端深海蓝工业侧边栏（固定吸顶全高） */}
      <aside className="hidden lg:flex lg:flex-col w-64 sticky top-0 h-screen bg-navy-900 text-white shrink-0 border-r border-navy-800">
        <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
            <Anchor className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight leading-tight">
              船用柴油机工单系统
            </div>
            <div className="text-[10px] text-sky-300 font-mono mt-0.5">
              MD-WOMS · FINAL v2.1
            </div>
          </div>
        </div>

        {renderNavLinks()}

        {/* 底部当前存储/数据库状态 */}
        <div className="p-3.5 border-t border-white/10 bg-navy-950/60 space-y-1.5 text-[11px]">
          <div className="flex items-center gap-2 text-slate-200">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                dbStatus.mode === 'sqlite'
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-sky-400'
              }`}
            />
            <HardDrive className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate font-medium" data-testid="storage-mode-badge">
              {dbStatus.mode === 'sqlite'
                ? 'SQLite 关系数据库已连接'
                : '本地存储模式 · 刷新不丢失'}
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
        {/* 顶部工具栏（含当前已认证用户信息、修改密码与安全登出） */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-3 shadow-sm">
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
                <span className="text-sm font-bold text-navy-900 truncate">
                  {activeNavMeta?.label || '数据看板'}
                </span>
                <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                  {activeNavMeta?.desc}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* 快捷报修按钮 */}
            <button
              type="button"
              onClick={() => openQuickCreateWorkOrder()}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              快速建单
            </button>

            {/* 当前已登录身份芯片（防越权：普通角色不可自行切换管理员） */}
            <div
              data-testid="current-user-chip"
              className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
            >
              <UserCircle2 className="w-4 h-4 text-navy-700 shrink-0" />
              <div className="text-xs leading-tight">
                <span className="font-bold text-slate-800">
                  {currentUser.name}
                </span>
                <span className="hidden md:inline text-slate-400 ml-1">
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <KeyRound className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden md:inline">改密</span>
            </button>

            {/* 退出登录 / 切换账号 */}
            <button
              type="button"
              data-testid="btn-logout"
              onClick={() => void logout()}
              title="安全退出登录并切换账号"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>退出/切换</span>
            </button>
          </div>
        </header>

        {/* 页面内容画布 */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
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
