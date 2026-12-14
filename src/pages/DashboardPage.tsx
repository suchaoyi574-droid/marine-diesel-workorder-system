import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Anchor,
  Archive,
  ArrowUpRight,
  BellRing,
  ChevronDown,
  ChevronUp,
  Clock,
  ClipboardCheck,
  Gauge,
  GitBranch,
  GraduationCap,
  Hourglass,
  Plus,
  RotateCcw,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  computeDashboardKPIs,
  computeEngineBreakdown,
  computeTechnicianWorkload,
} from '../utils/kpi';
import type { WorkOrderStatus } from '../types';
import {
  FaultLevelBadge,
  PriorityBadge,
  SkillLevelBadge,
  StatusBadge,
} from '../components/Badges';
import { WorkOrderFlowchart } from '../components/WorkOrderFlowchart';
import {
  getRelevantWorkOrdersForUser,
  getUserOrderRelations,
  type UserRelationBadge,
} from '../utils/flowchart';
import { hasPermission } from '../utils/rbac';

type PersonalFlowTab = 'assigned_pending' | 'approval' | 'reported' | 'all_mine';

const RELATION_CHIP_CLASS: Record<UserRelationBadge['tone'], string> = {
  sky: 'bg-sky-600 text-white',
  amber: 'bg-amber-100 text-amber-900 border border-amber-300',
  purple: 'bg-purple-100 text-purple-900 border border-purple-300',
  emerald: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
  slate: 'bg-slate-100 text-slate-700 border border-slate-200',
};

const STATUS_BAR_COLORS: Record<WorkOrderStatus, string> = {
  待派单: '#f59e0b',
  已派单: '#0284c7',
  维修中: '#4f46e5',
  试车中: '#9333ea',
  已验收: '#10b981',
};

const LEVEL_COLORS = ['#0d9488', '#f97316', '#e11d48'];

export const DashboardPage: React.FC = () => {
  const {
    state,
    currentUser,
    visibleWorkOrders,
    myPendingAssignedOrders,
    newlyAssignedOrderIds,
    openWorkOrderDirectly,
    openQuickCreateWorkOrder,
    setActiveMenu,
    jumpToWorkOrdersView,
  } = useApp();

  const isGlobalManager =
    currentUser.role === 'admin' || currentUser.role === 'supervisor';
  const canCreateOrder = hasPermission(currentUser, 'create_workorder');

  const kpis = useMemo(
    () => computeDashboardKPIs(visibleWorkOrders),
    [visibleWorkOrders]
  );

  const engineData = useMemo(
    () => computeEngineBreakdown(state.engines, visibleWorkOrders),
    [state.engines, visibleWorkOrders]
  );

  const techWorkload = useMemo(() => {
    const scopeStaff = isGlobalManager
      ? state.personnel
      : state.personnel.filter((p) => p.id === currentUser.id);
    return computeTechnicianWorkload(scopeStaff, visibleWorkOrders);
  }, [state.personnel, visibleWorkOrders, isGlobalManager, currentUser.id]);

  const statusChartData = useMemo(
    () =>
      (
        ['待派单', '已派单', '维修中', '试车中', '已验收'] as WorkOrderStatus[]
      ).map((st) => ({
        status: st,
        count: kpis.statusCounts[st],
        color: STATUS_BAR_COLORS[st],
      })),
    [kpis.statusCounts]
  );

  const levelPieData = useMemo(
    () => [
      { name: '初级故障', value: kpis.levelCounts['初级'] },
      { name: '中级故障', value: kpis.levelCounts['中级'] },
      { name: '高级故障', value: kpis.levelCounts['高级'] },
    ],
    [kpis.levelCounts]
  );

  const urgentPendingOrders = useMemo(() => {
    const priorityRank = { 特急: 3, 紧急: 2, 一般: 1 } as const;
    return visibleWorkOrders
      .filter((w) => w.status !== '已验收')
      .sort((a, b) => {
        const diff =
          (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
        if (diff !== 0) return diff;
        return a.planCompleteTime.localeCompare(b.planCompleteTime);
      })
      .slice(0, 6);
  }, [visibleWorkOrders]);

  // 与当前登录人对应的维修事件（指派给我 / 待我派工验收 / 我报修的 / 全部与我相关）
  const relevantOrders = useMemo(
    () =>
      getRelevantWorkOrdersForUser(
        visibleWorkOrders,
        currentUser,
        newlyAssignedOrderIds
      ),
    [visibleWorkOrders, currentUser, newlyAssignedOrderIds]
  );

  const canApprove =
    hasPermission(currentUser, 'dispatch_workorder') ||
    hasPermission(currentUser, 'accept_workorder');

  const [personalTab, setPersonalTab] =
    useState<PersonalFlowTab>('assigned_pending');
  const [expandedFlowOrderId, setExpandedFlowOrderId] = useState<string | null>(
    null
  );
  const lastUserIdRef = useRef<string | null>(null);
  const lastNewlyAssignedKeyRef = useRef<string>('');

  // 切换登录账号时自动定位到最有价值的默认视角（避免干扰用户手动切换标签）
  useEffect(() => {
    if (lastUserIdRef.current === currentUser.id) return;
    lastUserIdRef.current = currentUser.id;
    if (relevantOrders.assignedPending.length > 0) {
      setPersonalTab('assigned_pending');
    } else if (canApprove && relevantOrders.approvalPending.length > 0) {
      setPersonalTab('approval');
    } else if (relevantOrders.reportedAll.length > 0) {
      setPersonalTab('reported');
    } else {
      setPersonalTab('all_mine');
    }
    setExpandedFlowOrderId(null);
  }, [
    currentUser.id,
    canApprove,
    relevantOrders.assignedPending.length,
    relevantOrders.approvalPending.length,
    relevantOrders.reportedAll.length,
  ]);

  // 实时收到新派工时，立即切回「指派给我待办」并原地展开最新指派工单的完整流程图
  useEffect(() => {
    const key = newlyAssignedOrderIds.join(',');
    if (key && key !== lastNewlyAssignedKeyRef.current) {
      lastNewlyAssignedKeyRef.current = key;
      setPersonalTab('assigned_pending');
      setExpandedFlowOrderId(newlyAssignedOrderIds[0]);
    } else if (!key) {
      lastNewlyAssignedKeyRef.current = '';
    }
  }, [newlyAssignedOrderIds]);

  const displayedPersonalOrders = useMemo(() => {
    switch (personalTab) {
      case 'assigned_pending':
        return relevantOrders.assignedPending;
      case 'approval':
        return relevantOrders.approvalPending;
      case 'reported':
        return relevantOrders.reportedAll;
      case 'all_mine':
      default:
        return relevantOrders.allRelevant;
    }
  }, [personalTab, relevantOrders]);

  const expandedOrder = useMemo(
    () =>
      expandedFlowOrderId
        ? visibleWorkOrders.find((w) => w.id === expandedFlowOrderId) || null
        : null,
    [visibleWorkOrders, expandedFlowOrderId]
  );

  const jumpToOrders = (status: 'ALL' | 'UNACCEPTED' | WorkOrderStatus) => {
    jumpToWorkOrdersView({ status, scope: 'ALL', due: 'ALL' });
  };

  return (
    <div className="space-y-6">
      {/* 深海智维驾驶舱个性化欢迎与舰船总览横幅 */}
      <div className="rounded-2xl bg-gradient-to-r from-[#061327] via-[#0c2345] to-[#113663] text-white p-5 sm:p-6 shadow-xl shadow-navy-900/15 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 marine-hero-grid opacity-90" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-sky-300/25 text-[11px] text-sky-200 backdrop-blur-sm">
              <Anchor className="w-3.5 h-3.5 text-cyan-300" />
              <span>
                你好，<strong>{currentUser.name}</strong>（{currentUser.jobTitle} · {currentUser.skillLevel}资质）
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-cyan-300" />
              船用柴油机智能运维数据看板
            </h2>
            <p className="text-xs text-sky-100/80 max-w-2xl">
              {isGlobalManager ? (
                <>
                  全局运维调度视图 · 在管主机{' '}
                  <strong className="text-white">{state.engines.length}</strong> 台 · 二级部件{' '}
                  <strong className="text-white">{state.components.length}</strong> 个 · 标准故障库{' '}
                  <strong className="text-white">{state.faults.length}</strong> 条
                </>
              ) : (
                <>
                  个人专属运维视图（数据权限隔离：仅统计与{' '}
                  <strong className="text-white">{currentUser.name}</strong>{' '}
                  相关的工单，不展示无关他人工单）
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canCreateOrder && (
              <button
                type="button"
                onClick={() => openQuickCreateWorkOrder()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-400 to-cyan-400 text-navy-950 hover:from-sky-300 hover:to-cyan-300 shadow-lg shadow-sky-950/30 transition hover:-translate-y-0.5"
              >
                <Plus className="w-4 h-4" />
                快速报修建单
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveMenu('practice')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/20 text-white backdrop-blur-sm transition"
            >
              <GraduationCap className="w-4 h-4 text-cyan-300" />
              进入维修练习
            </button>
          </div>
        </div>
      </div>

      {/* 专属置顶区：对应人员的维修事件与实时可视化流程图 */}
      <div
        data-testid="my-flowcharts-section"
        className={`rounded-2xl border overflow-hidden transition ${
          myPendingAssignedOrders.length > 0
            ? 'border-sky-300/90 bg-gradient-to-b from-sky-50/60 via-white to-white shadow-lg shadow-sky-900/10'
            : 'surface-card'
        }`}
      >
        <div
          data-testid={
            myPendingAssignedOrders.length > 0
              ? 'my-assigned-dashboard-card'
              : undefined
          }
          className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2 ${
            myPendingAssignedOrders.length > 0
              ? 'bg-gradient-to-r from-sky-600 via-sky-600 to-indigo-600 text-white border-sky-500/30'
              : 'bg-gradient-to-r from-navy-900 via-navy-800 to-sky-900 text-white border-navy-800'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {newlyAssignedOrderIds.length > 0 ? (
              <BellRing className="w-4 h-4 text-amber-300 animate-bounce" />
            ) : myPendingAssignedOrders.length > 0 ? (
              <UserCheck className="w-4 h-4 text-sky-100" />
            ) : (
              <GitBranch className="w-4 h-4 text-sky-300" />
            )}
            <span className="text-sm font-bold">
              {myPendingAssignedOrders.length > 0
                ? `指派给【${currentUser.name}】的专属工单与维修流程图（属于我 · 共 ${myPendingAssignedOrders.length} 单待处理）`
                : `【${currentUser.name}】的专属维修事件与实时流程图（共 ${relevantOrders.allRelevant.length} 条关联事件）`}
            </span>
            {newlyAssignedOrderIds.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-bold">
                刚刚新指派 {newlyAssignedOrderIds.length} 单
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              jumpToWorkOrdersView({
                status: 'UNACCEPTED',
                scope:
                  myPendingAssignedOrders.length > 0 ? 'MINE_ASSIGNED' : 'ALL',
                due: 'ALL',
              });
            }}
            className="text-xs font-semibold text-sky-100 hover:text-white hover:underline"
          >
            {myPendingAssignedOrders.length > 0
              ? '进入「指派给我的」全部任务 →'
              : '前往工单中心查看全部流程图 →'}
          </button>
        </div>

        {/* 对应人员视角快速切换条 */}
        <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="flow-tab-assigned"
              onClick={() => setPersonalTab('assigned_pending')}
              className={`px-3 py-1.5 rounded-lg font-semibold border transition ${
                personalTab === 'assigned_pending'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-sky-50'
              }`}
            >
              指派给我待办 ({relevantOrders.assignedPending.length})
            </button>
            {canApprove && (
              <button
                type="button"
                data-testid="flow-tab-approval"
                onClick={() => setPersonalTab('approval')}
                className={`px-3 py-1.5 rounded-lg font-semibold border transition ${
                  personalTab === 'approval'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                }`}
              >
                待我派工 / 验收 ({relevantOrders.approvalPending.length})
              </button>
            )}
            <button
              type="button"
              data-testid="flow-tab-reported"
              onClick={() => setPersonalTab('reported')}
              className={`px-3 py-1.5 rounded-lg font-semibold border transition ${
                personalTab === 'reported'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
              }`}
            >
              我报修的 ({relevantOrders.reportedAll.length})
            </button>
            <button
              type="button"
              data-testid="flow-tab-all"
              onClick={() => setPersonalTab('all_mine')}
              className={`px-3 py-1.5 rounded-lg font-semibold border transition ${
                personalTab === 'all_mine'
                  ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              全部与我相关 ({relevantOrders.allRelevant.length})
            </button>
          </div>
          <span className="text-[11px] text-slate-500">
            每个维修事件均自动生成专属流程图，点击「展开完整流程图」可查看决策分支与回退回路
          </span>
        </div>

        {/* 对应人员维修事件卡片列表（直接内嵌实时流程图） */}
        <div className="p-4 space-y-4">
          {displayedPersonalOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-7 px-4 text-center space-y-1.5">
              <GitBranch className="w-6 h-6 text-slate-300 mx-auto" />
              <div className="text-xs font-semibold text-slate-600">
                当前视角下暂无与【{currentUser.name}】对应的维修事件
              </div>
              <div className="text-[11px] text-slate-400">
                一旦有新工单指派给您或由您报修，系统将在此处无需刷新实时展示该事件及其完整维修流程图。
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {displayedPersonalOrders.slice(0, 6).map((wo) => {
                const isNew = newlyAssignedOrderIds.includes(wo.id);
                const isMine = wo.assigneeId === currentUser.id;
                const isExpanded = expandedFlowOrderId === wo.id;
                const eng = state.engines.find((e) => e.id === wo.engineId);
                const flt = state.faults.find((f) => f.id === wo.faultId);
                const rels = getUserOrderRelations(wo, currentUser);

                return (
                  <div
                    key={wo.id}
                    data-testid={`personal-flow-card-${wo.orderNo}`}
                    className={`rounded-xl border p-3.5 bg-white transition flex flex-col justify-between gap-3 ${
                      isNew
                        ? 'border-amber-400 ring-2 ring-amber-400/35 shadow-sm'
                        : isExpanded
                          ? 'border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
                          : isMine
                            ? 'border-sky-200 hover:border-sky-400 hover:shadow-sm'
                            : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                    }`}
                  >
                    <div className="space-y-2.5">
                      {/* 顶部编号与归属徽标 */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isMine && (
                            <span className="px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                              属于我
                            </span>
                          )}
                          {isNew && (
                            <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold animate-pulse">
                              NEW 新指派
                            </span>
                          )}
                          {rels
                            .filter((r) => r.type !== 'assigned')
                            .map((r) => (
                              <span
                                key={r.type}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${RELATION_CHIP_CLASS[r.tone]}`}
                              >
                                {r.label}
                              </span>
                            ))}
                          <span className="font-mono text-xs font-bold text-navy-900">
                            {wo.orderNo}
                          </span>
                        </div>
                        <StatusBadge status={wo.status} />
                      </div>

                      {/* 设备与故障摘要 */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-800 line-clamp-1">
                          {eng?.name} · {flt?.faultName || wo.faultId}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <FaultLevelBadge level={wo.faultLevel} />
                          <PriorityBadge priority={wo.priority} />
                        </div>
                      </div>

                      {/* 直接内嵌该维修事件的紧凑可视化流程图 */}
                      <WorkOrderFlowchart
                        order={wo}
                        currentUser={currentUser}
                        engines={state.engines}
                        systems={state.systems}
                        components={state.components}
                        faults={state.faults}
                        variant="compact"
                      />
                    </div>

                    {/* 卡片底部操作条：原地展开完整流程图 / 直接处理 */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <button
                        type="button"
                        data-testid={`btn-expand-flow-${wo.orderNo}`}
                        onClick={() =>
                          setExpandedFlowOrderId((prev) =>
                            prev === wo.id ? null : wo.id
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold border transition ${
                          isExpanded
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                        }`}
                      >
                        <GitBranch className="w-3 h-3" />
                        {isExpanded ? '收起完整流程图' : '展开完整流程图'}
                        {isExpanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openWorkOrderDirectly(wo.id)}
                        className="text-sky-700 hover:text-navy-900 font-semibold hover:underline"
                      >
                        {wo.status === '待派单'
                          ? '去按等级派工 →'
                          : wo.status === '已派单' && isMine
                            ? '立即接单开工 →'
                            : wo.status === '维修中' && isMine
                              ? '填报提请试车 →'
                              : wo.status === '试车中' && canApprove
                                ? '主持试车验收 →'
                                : '查看工单详情 →'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 原地展开选中事件的完整 SVG 决策 + SOP 工艺流程图 */}
          {expandedOrder && (
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                  <GitBranch className="w-4 h-4 text-sky-600" />
                  正在查看完整维修流程图：{expandedOrder.orderNo}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedFlowOrderId(null)}
                  className="text-xs text-slate-500 hover:text-slate-800 hover:underline"
                >
                  收起大图
                </button>
              </div>
              <WorkOrderFlowchart
                order={expandedOrder}
                currentUser={currentUser}
                engines={state.engines}
                systems={state.systems}
                components={state.components}
                faults={state.faults}
                variant="full"
                onOpenDetail={(id) => openWorkOrderDirectly(id)}
              />
            </div>
          )}
        </div>
      </div>

      {/* 4 项核心 KPI 实时遥测统计卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: 当前待办工单总数（仅统计目前需处理工单，不含已验收） */}
        <div
          data-testid="kpi-pending-orders-card"
          onClick={() => jumpToOrders('UNACCEPTED')}
          className="cursor-pointer rounded-2xl surface-card surface-card-hover p-5 relative overflow-hidden"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 to-orange-400" />
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                {isGlobalManager
                  ? '当前在办工单（不含已验收）'
                  : '我的在办工单（不含已验收）'}
              </div>
              <div
                data-testid="kpi-pending-orders"
                className="text-3xl font-extrabold font-mono text-amber-600 mt-2 tracking-tight"
              >
                {kpis.pendingOrders}
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-50 text-amber-600 border border-amber-200/60 flex items-center justify-center">
              <Hourglass className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap gap-x-2">
            <span>待派 <strong className="text-slate-700">{kpis.statusCounts['待派单']}</strong></span>
            <span>·</span>
            <span>已派 <strong className="text-slate-700">{kpis.statusCounts['已派单']}</strong></span>
            <span>·</span>
            <span>维修 <strong className="text-slate-700">{kpis.statusCounts['维修中']}</strong></span>
            <span>·</span>
            <span>试车 <strong className="text-slate-700">{kpis.statusCounts['试车中']}</strong></span>
          </div>
        </div>

        {/* KPI 2: 历史工单（已验收归档总数，独立记录） */}
        <div
          data-testid="kpi-history-orders-card"
          onClick={() => jumpToOrders('已验收')}
          className="cursor-pointer rounded-2xl surface-card surface-card-hover p-5 relative overflow-hidden"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                {isGlobalManager
                  ? '历史工单（已验收）'
                  : '我的历史工单（已验收）'}
              </div>
              <div
                data-testid="kpi-history-orders"
                className="text-3xl font-extrabold font-mono text-emerald-700 mt-2 tracking-tight"
              >
                {kpis.acceptedOrders}
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center">
              <Archive className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              累计总建档{' '}
              <strong data-testid="kpi-total-orders" className="text-slate-700">
                {kpis.totalOrders}
              </strong>{' '}
              单
            </span>
            <span className="inline-flex items-center text-emerald-700 font-semibold">
              查看历史 <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </span>
          </div>
        </div>

        {/* KPI 3: 平均修复时间 (MTTR) */}
        <div className="rounded-2xl surface-card surface-card-hover p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-cyan-400" />
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                平均修复时间 (MTTR)
              </div>
              <div className="flex items-baseline gap-1 mt-2">
                <span
                  data-testid="kpi-avg-repair-hours"
                  className="text-3xl font-extrabold font-mono text-sky-700 tracking-tight"
                >
                  {kpis.avgRepairHours.toFixed(1)}
                </span>
                <span className="text-sm text-slate-500 font-semibold">小时</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-100 to-cyan-50 text-sky-600 border border-sky-200/60 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>样本：{kpis.repairHoursSampleCount} 单已验收</span>
            {kpis.totalRollbacks > 0 && (
              <span className="text-rose-600 font-semibold inline-flex items-center gap-0.5">
                <RotateCcw className="w-3 h-3" />
                回退 {kpis.totalRollbacks} 次
              </span>
            )}
          </div>
        </div>

        {/* KPI 4: 客户满意度 */}
        <div className="rounded-2xl surface-card surface-card-hover p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                客户满意度评分
              </div>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span
                  data-testid="kpi-avg-satisfaction"
                  className="text-3xl font-extrabold font-mono text-emerald-600 tracking-tight"
                >
                  {kpis.avgSatisfaction.toFixed(1)}
                </span>
                <span className="text-sm text-slate-400 font-medium">/ 5.0</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center">
              <Star className="w-5 h-5 fill-emerald-500" />
            </div>
          </div>
          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              满意率(≥4星)：
              <strong className="text-emerald-700">
                {kpis.satisfactionRatePercent}%
              </strong>
            </span>
            <span>样本 {kpis.satisfactionSampleCount} 单</span>
          </div>
        </div>
      </div>

      {/* PMS 运转小时 (RH) 预防性维保预警条 */}
      {state.engines.some(
        (e) =>
          (e.nextOverhaulHours ?? e.runningHours + 1000) - e.runningHours <= 300
      ) && (
        <div
          data-testid="pms-overhaul-alerts"
          className="rounded-2xl border border-amber-300/90 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/50 p-4 shadow-sm space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-amber-600" />
              PMS 运转小时数 (RH) 预防性保养预警（距下次大修 &lt; 200h 自动高亮）
            </span>
            <button
              type="button"
              onClick={() => setActiveMenu('equipment')}
              className="text-amber-800 hover:underline font-semibold"
            >
              进入设备台账查看全部 RH →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {state.engines.map((eng) => {
              const target = eng.nextOverhaulHours ?? eng.runningHours + 1000;
              const remaining = Math.round(target - eng.runningHours);
              const isUrgent = remaining <= 200;
              return (
                <div
                  key={eng.id}
                  className={`rounded-xl border p-3 bg-white flex items-center justify-between gap-2.5 text-xs ${
                    isUrgent
                      ? 'border-amber-400 ring-1 ring-amber-400/30'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate flex items-center gap-1">
                      {isUrgent && (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <span className="truncate">{eng.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      当前 RH {eng.runningHours}h / 计划 {target}h ·{' '}
                      <strong
                        className={
                          isUrgent ? 'text-rose-600' : 'text-emerald-700'
                        }
                      >
                        {remaining <= 0
                          ? `已超期 ${Math.abs(remaining)}h`
                          : `余 ${remaining}h`}
                      </strong>
                    </div>
                  </div>
                  {isUrgent && canCreateOrder && (
                    <button
                      type="button"
                      onClick={() =>
                        openQuickCreateWorkOrder({ engineId: eng.id })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                    >
                      转保养工单
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 图表第一行：工单状态流转分布 + 故障等级占比 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl surface-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                工单状态机分布统计
              </h3>
              <p className="text-[11px] text-slate-400">
                待派单 → 已派单 → 维修中 → 试车中 → 已验收 全流程实时分布
              </p>
            </div>
            <button
              type="button"
              onClick={() => jumpToOrders('UNACCEPTED')}
              className="text-xs text-sky-700 hover:underline font-medium"
            >
              进入工单列表 →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusChartData}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value: number) => [`${value} 单`, '工单数量']}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    borderColor: '#cbd5e1',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {statusChartData.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl surface-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-800">
              工单故障等级分布占比
            </h3>
            <p className="text-[11px] text-slate-400">
              对应派工资质分级需求（初级 / 中级 / 高级）
            </p>
          </div>
          {kpis.totalOrders === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              暂无工单统计数据
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={levelPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={4}
                    >
                      {levelPieData.map((entry, idx) => (
                        <Cell key={entry.name} fill={LEVEL_COLORS[idx]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => [
                        `${value} 单 (${Math.round((value / kpis.totalOrders) * 100)}%)`,
                        '数量',
                      ]}
                      contentStyle={{
                        fontSize: '12px',
                        borderRadius: '8px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {levelPieData.map((entry, idx) => {
                  const pct =
                    kpis.totalOrders > 0
                      ? Math.round((entry.value / kpis.totalOrders) * 100)
                      : 0;
                  return (
                    <div
                      key={entry.name}
                      className="rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5 text-center"
                    >
                      <div className="flex items-center justify-center gap-1 text-[11px] text-slate-600">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: LEVEL_COLORS[idx] }}
                        />
                        {entry.name}
                      </div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {entry.value} 单{' '}
                        <span className="text-[10px] font-normal text-slate-400">
                          ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 第二行：在管船用柴油机维修工单对比 + 维修人员负荷绩效（双栏严格等高，杜绝大块空白） */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-6 rounded-2xl surface-card p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-800">
              在管船用柴油机维修工单对比（{state.engines.length} 台主机）
            </h3>
            <p className="text-[11px] text-slate-400">
              按整机型号对比待处理工单与已验收闭环工单数量
            </p>
          </div>
          <div className="h-64 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={engineData}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="pending"
                  name="待处理工单"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="accepted"
                  name="已验收工单"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl surface-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-navy-700" />
              {isGlobalManager
                ? `维修团队资质负荷与完工绩效（${techWorkload.length} 人）`
                : `个人维修负荷与完工绩效（${currentUser.name}）`}
            </h3>
          </div>
          <div className="overflow-auto max-h-[268px] border border-slate-100 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="py-2 px-3">维修人员</th>
                  <th className="py-2 px-2">派工资质</th>
                  <th className="py-2 px-2 text-center">在办工单</th>
                  <th className="py-2 px-2 text-center">已验收</th>
                  <th className="py-2 px-2 text-right">均耗时 / 满意度</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {techWorkload.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-800">
                        {t.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.department}
                      </div>
                    </td>
                    <td className="py-2 px-2">
                      <SkillLevelBadge level={t.skillLevel} />
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-amber-700">
                      {t.inProgress}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-emerald-700">
                      {t.completedCount}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-600">
                      {t.completedCount > 0
                        ? `${t.avgHours}h · ★${t.avgSat}`
                        : '--'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 待办跟踪列表 */}
      <div className="rounded-2xl surface-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-amber-600" />
            {isGlobalManager
              ? `待处理工单实时跟踪（共 ${kpis.pendingOrders} 单未闭环）`
              : `与我相关的待办实时跟踪（共 ${kpis.pendingOrders} 单未闭环）`}
          </h3>
          <button
            type="button"
            onClick={() => jumpToOrders('UNACCEPTED')}
            className="text-xs text-sky-700 hover:underline font-medium"
          >
            前往工单中心处理 →
          </button>
        </div>
        {urgentPendingOrders.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            当前所有维修工单均已验收闭环
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {urgentPendingOrders.map((wo) => {
              const eng = state.engines.find((e) => e.id === wo.engineId);
              const flt = state.faults.find((f) => f.id === wo.faultId);
              return (
                <div
                  key={wo.id}
                  onClick={() => openWorkOrderDirectly(wo.id)}
                  className="px-5 py-3 hover:bg-sky-50/40 cursor-pointer flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-bold text-navy-800">
                      {wo.orderNo}
                    </span>
                    <PriorityBadge priority={wo.priority} />
                    <FaultLevelBadge level={wo.faultLevel} />
                    <span className="font-medium text-slate-800 truncate max-w-md">
                      {eng?.name.split(' ')[0]} · {flt?.faultName || wo.faultId}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-slate-500">
                      承修：{wo.assigneeName || '待派工'}
                    </span>
                    <StatusBadge status={wo.status} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
