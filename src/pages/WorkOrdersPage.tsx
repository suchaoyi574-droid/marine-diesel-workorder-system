import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  Filter,
  GitBranch,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  CheckCircle2,
  Play,
  Send,
} from 'lucide-react';
import {
  useApp,
  type WorkOrderDueFilter,
  type WorkOrderStatusFilter,
} from '../context/AppContext';
import type { FaultLevel, WorkOrder } from '../types';
import {
  FaultLevelBadge,
  PriorityBadge,
  SkillLevelBadge,
  StatusBadge,
} from '../components/Badges';
import { CreateWorkOrderModal } from '../components/CreateWorkOrderModal';
import { WorkOrderDetailModal } from '../components/WorkOrderDetailModal';
import { WorkOrderFlowchart } from '../components/WorkOrderFlowchart';
import { computeDashboardKPIs } from '../utils/kpi';
import { getPermissionDenyReason, hasPermission } from '../utils/rbac';

const STATUS_OPTIONS: Array<WorkOrderStatusFilter> = [
  'UNACCEPTED',
  '待派单',
  '已派单',
  '维修中',
  '试车中',
  '已验收',
];

const STATUS_TILE_ACCENTS: Record<WorkOrderStatusFilter, string> = {
  ALL: 'from-navy-800 to-sky-600',
  UNACCEPTED: 'from-navy-800 to-sky-600',
  待派单: 'from-amber-500 to-orange-400',
  已派单: 'from-sky-500 to-cyan-400',
  维修中: 'from-indigo-600 to-blue-500',
  试车中: 'from-purple-600 to-fuchsia-500',
  已验收: 'from-emerald-500 to-teal-400',
};

function getOrderDueState(wo: WorkOrder): 'overdue' | 'today' | 'normal' {
  if (wo.status === '已验收' || !wo.planCompleteTime) return 'normal';
  const normalized = wo.planCompleteTime
    .trim()
    .replace(/\//g, '-')
    .replace(' ', 'T');
  const dueDate = new Date(
    normalized.length === 16 ? `${normalized}:00` : normalized
  );
  if (Number.isNaN(dueDate.getTime())) return 'normal';
  const now = new Date();
  if (dueDate.getTime() < now.getTime()) return 'overdue';
  if (
    dueDate.getFullYear() === now.getFullYear() &&
    dueDate.getMonth() === now.getMonth() &&
    dueDate.getDate() === now.getDate()
  ) {
    return 'today';
  }
  return 'normal';
}

export const WorkOrdersPage: React.FC = () => {
  const {
    state,
    currentUser,
    visibleWorkOrders,
    myPendingAssignedOrders,
    newlyAssignedOrderIds,
    acknowledgeAssignedOrder,
    workOrderStatusPreset,
    setWorkOrderStatusPreset,
    workOrderScopePreset,
    setWorkOrderScopePreset,
    workOrderDuePreset,
    setWorkOrderDuePreset,
    workOrderFilterResetSeq,
    focusedWorkOrderId,
    clearFocusedWorkOrderId,
    quickCreateDraft,
    clearQuickCreateDraft,
  } = useApp();

  const isGlobalManager =
    currentUser.role === 'admin' || currentUser.role === 'supervisor';

  // 直接以 Context 中的筛选状态作为单一数据源，彻底杜绝双状态不同步问题
  const statusFilter = workOrderStatusPreset;
  const setStatusFilter = setWorkOrderStatusPreset;
  const scopeFilter = workOrderScopePreset;
  const setScopeFilter = setWorkOrderScopePreset;
  const dueFilter = workOrderDuePreset;
  const setDueFilter = setWorkOrderDuePreset;

  const [engineFilter, setEngineFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<'ALL' | FaultLevel>('ALL');
  const [keyword, setKeyword] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // 从看板卡片跳转过来时自动清空本地旧筛选条件，确保列表数与卡片数字 100% 一致
  useEffect(() => {
    if (workOrderFilterResetSeq === 0) return;
    setEngineFilter('ALL');
    setLevelFilter('ALL');
    setKeyword('');
    setPage(1);
  }, [workOrderFilterResetSeq]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [expandedFlowIds, setExpandedFlowIds] = useState<string[]>([]);

  const toggleRowFlowchart = (orderId: string) => {
    setExpandedFlowIds((prev) =>
      prev.includes(orderId)
        ? prev.filter((id) => id !== orderId)
        : [...prev, orderId]
    );
  };

  // 切换到「指派给我的」或收到新指派时，自动展开首条待办工单的完整流程图，进入页面即可看见
  useEffect(() => {
    if (scopeFilter === 'MINE_ASSIGNED' && myPendingAssignedOrders.length > 0) {
      const targetId =
        newlyAssignedOrderIds.find((id) =>
          myPendingAssignedOrders.some((w) => w.id === id)
        ) || myPendingAssignedOrders[0].id;
      setExpandedFlowIds((prev) =>
        prev.includes(targetId) ? prev : [targetId, ...prev]
      );
    }
  }, [scopeFilter, myPendingAssignedOrders, newlyAssignedOrderIds]);

  // 筛选条件变化时回到第 1 页
  useEffect(() => {
    setPage(1);
  }, [
    scopeFilter,
    statusFilter,
    dueFilter,
    engineFilter,
    levelFilter,
    keyword,
    pageSize,
  ]);

  useEffect(() => {
    if (focusedWorkOrderId) {
      setDetailOrderId(focusedWorkOrderId);
      acknowledgeAssignedOrder(focusedWorkOrderId);
      clearFocusedWorkOrderId();
    }
  }, [focusedWorkOrderId, acknowledgeAssignedOrder, clearFocusedWorkOrderId]);

  // 同步来自设备/故障页的一键报修草稿
  useEffect(() => {
    if (quickCreateDraft) {
      setShowCreateModal(true);
    }
  }, [quickCreateDraft]);

  const kpis = useMemo(
    () => computeDashboardKPIs(visibleWorkOrders),
    [visibleWorkOrders]
  );

  const engineMap = useMemo(
    () => new Map(state.engines.map((e) => [e.id, e])),
    [state.engines]
  );
  const systemMap = useMemo(
    () => new Map(state.systems.map((s) => [s.id, s])),
    [state.systems]
  );
  const componentMap = useMemo(
    () => new Map(state.components.map((c) => [c.id, c])),
    [state.components]
  );
  const faultMap = useMemo(
    () => new Map(state.faults.map((f) => [f.id, f])),
    [state.faults]
  );

  const isReportedByMe = (wo: (typeof state.workOrders)[number]) => {
    if (wo.createdByUserId) return wo.createdByUserId === currentUser.id;
    return (
      wo.logs[0]?.operatorId === currentUser.id ||
      wo.reportedBy.includes(currentUser.name)
    );
  };

  // 按顶部「归属视角」先裁剪出当前视角内的工单集，使下方 6 格状态统计条与列表 100% 同源，避免出现「瓷砖显示 1、点进去列表为 0」的错位
  const scopedWorkOrders = useMemo(() => {
    if (scopeFilter === 'MINE_ASSIGNED') {
      return visibleWorkOrders.filter((w) => w.assigneeId === currentUser.id);
    }
    if (scopeFilter === 'MINE_REPORTED') {
      return visibleWorkOrders.filter((w) => isReportedByMe(w));
    }
    return visibleWorkOrders;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleWorkOrders, scopeFilter, currentUser.id, currentUser.name]);

  const scopedKpis = useMemo(
    () => computeDashboardKPIs(scopedWorkOrders),
    [scopedWorkOrders]
  );

  const scopeShortLabel =
    scopeFilter === 'MINE_ASSIGNED'
      ? '指派给我的'
      : scopeFilter === 'MINE_REPORTED'
        ? '我报修的'
        : isGlobalManager
          ? '全部工单'
          : '与我相关';

  const scopeActiveLabel =
    scopeFilter === 'MINE_ASSIGNED'
      ? '指派给我的在办'
      : scopeFilter === 'MINE_REPORTED'
        ? '我报修的在办'
        : isGlobalManager
          ? '全部在办工单'
          : '我的在办工单';

  const scopeHistoryLabel =
    scopeFilter === 'MINE_ASSIGNED'
      ? '指派给我的历史'
      : scopeFilter === 'MINE_REPORTED'
        ? '我报修的历史'
        : isGlobalManager
          ? '历史工单（已验收）'
          : '我的历史工单';

  // 我报修的在办工单数（已验收工单归入历史工单，不计入当前待办）
  const myActiveReportedCount = useMemo(
    () =>
      visibleWorkOrders.filter(
        (w) => w.status !== '已验收' && isReportedByMe(w)
      ).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleWorkOrders, currentUser.id, currentUser.name]
  );

  const isViewingHistory = statusFilter === '已验收';

  const overdueCount = useMemo(
    () =>
      scopedWorkOrders.filter((w) => getOrderDueState(w) === 'overdue').length,
    [scopedWorkOrders]
  );

  const dueTodayCount = useMemo(
    () =>
      scopedWorkOrders.filter((w) => getOrderDueState(w) === 'today').length,
    [scopedWorkOrders]
  );

  const filteredOrders = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const list = scopedWorkOrders.filter((wo) => {
      if (statusFilter === 'UNACCEPTED') {
        if (wo.status === '已验收') return false;
      } else if (statusFilter !== 'ALL' && wo.status !== statusFilter) {
        return false;
      }
      if (dueFilter === 'OVERDUE' && getOrderDueState(wo) !== 'overdue')
        return false;
      if (dueFilter === 'DUE_TODAY' && getOrderDueState(wo) !== 'today')
        return false;
      if (engineFilter !== 'ALL' && wo.engineId !== engineFilter) return false;
      if (levelFilter !== 'ALL' && wo.faultLevel !== levelFilter) return false;
      if (!kw) return true;
      const engName = engineMap.get(wo.engineId)?.name || '';
      const sysName = systemMap.get(wo.systemId)?.name || '';
      const cmpName = componentMap.get(wo.componentId)?.name || '';
      const fltName = faultMap.get(wo.faultId)?.faultName || '';
      return (
        wo.orderNo.toLowerCase().includes(kw) ||
        (wo.cylinderUnit || '').toLowerCase().includes(kw) ||
        engName.toLowerCase().includes(kw) ||
        sysName.toLowerCase().includes(kw) ||
        cmpName.toLowerCase().includes(kw) ||
        fltName.toLowerCase().includes(kw) ||
        wo.faultDescription.toLowerCase().includes(kw) ||
        wo.reportedBy.toLowerCase().includes(kw) ||
        (wo.assigneeName || '').toLowerCase().includes(kw)
      );
    });

    // 把刚刚新指派给本人的工单自动置顶，其次按紧急程度与截止时间排序
    const priorityRank = { 特急: 3, 紧急: 2, 一般: 1 } as const;
    return [...list].sort((a, b) => {
      const aNew = newlyAssignedOrderIds.includes(a.id)
        ? 2
        : a.assigneeId === currentUser.id && a.status !== '已验收'
          ? 1
          : 0;
      const bNew = newlyAssignedOrderIds.includes(b.id)
        ? 2
        : b.assigneeId === currentUser.id && b.status !== '已验收'
          ? 1
          : 0;
      if (bNew !== aNew) return bNew - aNew;
      if (a.status !== '已验收' && b.status === '已验收') return -1;
      if (a.status === '已验收' && b.status !== '已验收') return 1;
      const pDiff =
        (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
      if (pDiff !== 0) return pDiff;
      return b.createdAt.localeCompare(a.createdAt);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    scopedWorkOrders,
    currentUser.id,
    newlyAssignedOrderIds,
    statusFilter,
    dueFilter,
    engineFilter,
    levelFilter,
    keyword,
    engineMap,
    systemMap,
    componentMap,
    faultMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(
    () =>
      filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredOrders, safePage, pageSize]
  );

  const canDispatch = hasPermission(currentUser, 'dispatch_workorder');
  const canStart = hasPermission(currentUser, 'start_repair');
  const canSubmitTest = hasPermission(currentUser, 'submit_test');
  const canAccept = hasPermission(currentUser, 'accept_workorder');

  const handleResetFilters = () => {
    setScopeFilter('ALL');
    setWorkOrderScopePreset('ALL');
    setStatusFilter('UNACCEPTED');
    setWorkOrderStatusPreset('UNACCEPTED');
    setDueFilter('ALL');
    setWorkOrderDuePreset('ALL');
    setEngineFilter('ALL');
    setLevelFilter('ALL');
    setKeyword('');
  };

  const openDetail = (orderId: string) => {
    acknowledgeAssignedOrder(orderId);
    setDetailOrderId(orderId);
  };

  return (
    <div className="space-y-4">
      {/* 页头 */}
      <div className="rounded-2xl surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2 tracking-tight">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-navy-800 to-sky-700 text-white flex items-center justify-center shadow-sm">
              <ClipboardList className="w-4 h-4" />
            </span>
            维修工单管理与全流程流转中心
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {isGlobalManager
              ? '覆盖10字段建档、按故障等级自动过滤派工、五态状态机流转、每单专属 SVG 流程图与非法跳步拦截'
              : `数据权限隔离已开启：仅展示指派给【${currentUser.name}】、由您报修或曾参与流转的相关工单，无关他人工单已自动隐藏`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-navy-800 to-sky-700 text-white hover:from-navy-700 hover:to-sky-600 shadow-md shadow-navy-900/15 hover:-translate-y-0.5 transition-all"
        >
          <Plus className="w-4 h-4" />
          新增维修工单
        </button>
      </div>

      {/* 个人归属视角快捷切换条（当前待办与已验收历史工单清晰分离，切换归属自动回到该视角的全部在办） */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          data-testid="scope-all"
          onClick={() => {
            setScopeFilter('ALL');
            setStatusFilter('UNACCEPTED');
            setDueFilter('ALL');
          }}
          className={`px-3.5 py-2 rounded-lg font-semibold border transition ${
            scopeFilter === 'ALL' && !isViewingHistory
              ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          {isGlobalManager ? '全部待办工单' : '与我相关的待办'} ({kpis.pendingOrders})
        </button>
        <button
          type="button"
          data-testid="scope-mine-assigned"
          onClick={() => {
            setScopeFilter('MINE_ASSIGNED');
            setStatusFilter('UNACCEPTED');
            setDueFilter('ALL');
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold border transition ${
            scopeFilter === 'MINE_ASSIGNED'
              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
              : newlyAssignedOrderIds.length > 0
                ? 'bg-amber-50 text-amber-900 border-amber-300 ring-2 ring-amber-400/30'
                : 'bg-sky-50/70 text-sky-800 border-sky-200 hover:bg-sky-100'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          指派给我的（属于我）
          <span
            className={`font-mono px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
              scopeFilter === 'MINE_ASSIGNED'
                ? 'bg-white/20 text-white'
                : 'bg-sky-600 text-white'
            }`}
          >
            {myPendingAssignedOrders.length}
          </span>
        </button>
        <button
          type="button"
          data-testid="scope-mine-reported"
          onClick={() => {
            setScopeFilter('MINE_REPORTED');
            setStatusFilter('UNACCEPTED');
            setDueFilter('ALL');
          }}
          className={`px-3.5 py-2 rounded-lg font-semibold border transition ${
            scopeFilter === 'MINE_REPORTED'
              ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          我报修的 ({myActiveReportedCount})
        </button>
        <button
          type="button"
          data-testid="scope-history"
          onClick={() => {
            setScopeFilter('ALL');
            setStatusFilter('已验收');
            setDueFilter('ALL');
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold border transition ${
            scopeFilter === 'ALL' && isViewingHistory
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
              : 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
          }`}
        >
          <Archive className="w-3.5 h-3.5" />
          {isGlobalManager ? '历史工单（已验收）' : '我的历史工单（已验收）'}
          <span
            className={`font-mono px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
              scopeFilter === 'ALL' && isViewingHistory
                ? 'bg-white/20 text-white'
                : 'bg-emerald-600 text-white'
            }`}
          >
            {kpis.acceptedOrders}
          </span>
        </button>
        {myPendingAssignedOrders.length > 0 &&
          scopeFilter === 'ALL' &&
          !isViewingHistory && (
            <span className="text-[11px] text-sky-700 bg-sky-50 border border-sky-200 rounded-lg px-2.5 py-1.5">
              提示：带有蓝色左边框与「属于我」标识的待办工单已自动置顶；已验收工单统一归入右侧「历史工单」
            </span>
          )}
        {filteredOrders.length > 0 && (
          <button
            type="button"
            data-testid="btn-toggle-all-flowcharts"
            onClick={() => {
              const visibleIds = filteredOrders.map((w) => w.id);
              const allOpen = visibleIds.every((id) =>
                expandedFlowIds.includes(id)
              );
              setExpandedFlowIds(allOpen ? [] : visibleIds);
            }}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-white text-sky-800 hover:bg-sky-50 font-semibold"
          >
            <GitBranch className="w-3.5 h-3.5" />
            {filteredOrders.every((w) => expandedFlowIds.includes(w.id))
              ? '收起全部流程图'
              : '展开当前列表流程图'}
          </button>
        )}
      </div>

      {/* 状态快捷筛选与同源统计条（严格随上方归属视角联动，前 5 格只统计当前待办，第 6 格独立归档已验收历史） */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {STATUS_OPTIONS.map((st) => {
          const isHistoryTile = st === '已验收';
          const count =
            st === 'UNACCEPTED'
              ? scopedKpis.pendingOrders
              : st === 'ALL'
                ? scopedKpis.totalOrders
                : scopedKpis.statusCounts[st];
          const label =
            st === 'UNACCEPTED'
              ? scopeActiveLabel
              : isHistoryTile
                ? scopeHistoryLabel
                : st;
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              data-testid={`status-tile-${st}`}
              onClick={() => {
                setStatusFilter(st);
                setWorkOrderStatusPreset(st);
              }}
              className={`relative overflow-hidden rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                active
                  ? isHistoryTile
                    ? 'bg-gradient-to-br from-emerald-800 to-teal-700 text-white border-emerald-700 shadow-lg shadow-emerald-900/15 -translate-y-0.5'
                    : 'bg-gradient-to-br from-navy-900 to-navy-800 text-white border-navy-800 shadow-lg shadow-navy-900/15 -translate-y-0.5'
                  : isHistoryTile
                    ? 'bg-emerald-50/55 border-emerald-200 hover:bg-emerald-50 text-emerald-900 shadow-sm'
                    : 'surface-card surface-card-hover text-slate-700'
              }`}
            >
              <span
                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${STATUS_TILE_ACCENTS[st]}`}
              />
              <div
                className={`text-[11px] font-medium truncate flex items-center gap-1 ${
                  active
                    ? isHistoryTile
                      ? 'text-emerald-100'
                      : 'text-sky-200'
                    : isHistoryTile
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                }`}
              >
                {isHistoryTile && <Archive className="w-3 h-3 shrink-0" />}
                <span>{label}</span>
              </div>
              <div className="text-xl sm:text-2xl font-extrabold font-mono mt-0.5">
                {count}
              </div>
            </button>
          );
        })}
      </div>

      {/* 多维度条件筛选与关键词模糊搜索栏（含逾期 / 今日到期筛选） */}
      <div className="rounded-2xl surface-card p-3.5 flex flex-wrap items-center gap-2.5 text-xs">
        <div className="flex items-center gap-1.5 text-slate-500 font-medium">
          <Filter className="w-3.5 h-3.5" />
          筛选：
        </div>

        <select
          aria-label="按工单状态筛选"
          value={statusFilter}
          onChange={(e) => {
            const val = e.target.value as WorkOrderStatusFilter;
            setStatusFilter(val);
            setWorkOrderStatusPreset(val);
          }}
          className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="UNACCEPTED">
            {scopeActiveLabel} ({scopedKpis.pendingOrders})
          </option>
          <option value="待派单">待派单 ({scopedKpis.statusCounts['待派单']})</option>
          <option value="已派单">已派单 ({scopedKpis.statusCounts['已派单']})</option>
          <option value="维修中">维修中 ({scopedKpis.statusCounts['维修中']})</option>
          <option value="试车中">试车中 ({scopedKpis.statusCounts['试车中']})</option>
          <option value="已验收">
            {scopeHistoryLabel} ({scopedKpis.acceptedOrders})
          </option>
          <option value="ALL">
            {scopeFilter === 'MINE_ASSIGNED'
              ? '指派给我的全部记录'
              : scopeFilter === 'MINE_REPORTED'
                ? '我报修的全部记录'
                : isGlobalManager
                  ? '含历史全部记录'
                  : '与我相关全部记录'}{' '}
            ({scopedKpis.totalOrders})
          </option>
        </select>

        <select
          aria-label="按截止时限筛选"
          data-testid="select-due-filter"
          value={dueFilter}
          onChange={(e) =>
            setDueFilter(e.target.value as WorkOrderDueFilter)
          }
          className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">全部时限</option>
          <option value="OVERDUE">已逾期 ({overdueCount})</option>
          <option value="DUE_TODAY">今日到期 ({dueTodayCount})</option>
        </select>

        <select
          aria-label="按机型筛选"
          value={engineFilter}
          onChange={(e) => setEngineFilter(e.target.value)}
          className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">全部机型</option>
          {state.engines.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name.split(' ')[0]}
            </option>
          ))}
        </select>

        <select
          aria-label="按故障等级筛选"
          value={levelFilter}
          onChange={(e) =>
            setLevelFilter(e.target.value as 'ALL' | FaultLevel)
          }
          className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">全部故障等级</option>
          <option value="初级">初级故障</option>
          <option value="中级">中级故障</option>
          <option value="高级">高级故障</option>
        </select>

        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="模糊查询：工单号 / 机型 / 部件 / 故障描述 / 报修人 / 承修人..."
            className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600"
          />
        </div>

        {(scopeFilter !== 'ALL' ||
          statusFilter !== 'UNACCEPTED' ||
          dueFilter !== 'ALL' ||
          engineFilter !== 'ALL' ||
          levelFilter !== 'ALL' ||
          keyword.trim()) && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            重置筛选
          </button>
        )}

        <span className="text-slate-400 ml-auto">
          {isViewingHistory ? (
            <>
              {scopeHistoryLabel}：显示{' '}
              <strong className="text-emerald-700">{filteredOrders.length}</strong> /{' '}
              {scopedKpis.acceptedOrders} 条已验收
            </>
          ) : (
            <>
              显示 <strong className="text-slate-700">{filteredOrders.length}</strong> /{' '}
              {scopedKpis.pendingOrders} 条在办 · 已验收{' '}
              <strong className="text-emerald-700">{scopedKpis.acceptedOrders}</strong> 条
            </>
          )}
        </span>
      </div>

      {/* 移动端单列卡片视图（< 768px 零横向滚动，保留单号、故障、时限、状态与核心操作） */}
      <div
        data-testid="mobile-workorder-cards"
        className="md:hidden space-y-3"
      >
        {paginatedOrders.length === 0 ? (
          <div className="rounded-2xl surface-card py-12 px-4 text-center text-slate-400 text-xs space-y-2.5">
            <div>
              当前筛选条件（{scopeShortLabel} ·{' '}
              {statusFilter === 'UNACCEPTED'
                ? '在办'
                : statusFilter === 'ALL'
                  ? '全部状态'
                  : statusFilter}
              ）下暂无工单记录
            </div>
            {(scopeFilter !== 'ALL' ||
              statusFilter !== 'UNACCEPTED' ||
              dueFilter !== 'ALL' ||
              engineFilter !== 'ALL' ||
              levelFilter !== 'ALL' ||
              keyword.trim()) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 font-semibold hover:bg-sky-100"
              >
                重置筛选查看全部在办
              </button>
            )}
          </div>
        ) : (
          paginatedOrders.map((wo) => {
            const eng = engineMap.get(wo.engineId);
            const cmp = componentMap.get(wo.componentId);
            const flt = faultMap.get(wo.faultId);
            const isMine = wo.assigneeId === currentUser.id;
            const dueState = getOrderDueState(wo);
            const actionText =
              wo.status === '待派单'
                ? '按等级派工'
                : wo.status === '已派单'
                  ? '接单开工'
                  : wo.status === '维修中'
                    ? '提请试车'
                    : wo.status === '试车中'
                      ? '试车验收'
                      : '查看档案';
            return (
              <div
                key={wo.id}
                className={`rounded-2xl surface-card p-3.5 space-y-2.5 text-xs ${
                  isMine ? 'border-l-4 border-l-sky-600 bg-sky-50/35' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="font-mono font-bold text-navy-900">
                      {wo.orderNo}
                    </span>
                    {isMine && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                        属于我
                      </span>
                    )}
                    <PriorityBadge priority={wo.priority} />
                  </div>
                  <StatusBadge status={wo.status} />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <FaultLevelBadge level={wo.faultLevel} />
                    <span className="font-semibold text-slate-900 break-words">
                      {flt?.faultName || wo.faultId}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {eng?.name.split(' ')[0]} · {cmp?.name}
                    {wo.cylinderUnit ? `（${wo.cylinderUnit}）` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>{wo.planCompleteTime}</span>
                    {dueState === 'overdue' && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-sans font-bold text-[10px]">
                        已逾期
                      </span>
                    )}
                    {dueState === 'today' && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-sans font-bold text-[10px]">
                        今日到期
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openDetail(wo.id)}
                    className="px-3 py-1.5 rounded-lg bg-navy-800 text-white font-semibold hover:bg-navy-700"
                  >
                    {actionText}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 桌面/平板工单主列表（最右侧操作列 sticky right-0 固定，1280px 常规屏无需横向拖拉即可一键操作） */}
      <div className="hidden md:block rounded-2xl surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">工单编号 / 优先级</th>
                <th className="py-3 px-2.5">整机与部件 / 缸号</th>
                <th className="py-3 px-2.5">故障现象与等级</th>
                <th className="py-3 px-2.5">报修人 / 时限</th>
                <th className="py-3 px-2.5">承修人员</th>
                <th className="py-3 px-2.5">当前状态</th>
                <th className="py-3 px-3 text-right sticky right-0 z-10 bg-slate-50 shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.12)] whitespace-nowrap">
                  流转与详情操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-14 text-center text-slate-400 text-sm"
                  >
                    <div className="space-y-2.5">
                      <div>
                        当前筛选条件（{scopeShortLabel} ·{' '}
                        {statusFilter === 'UNACCEPTED'
                          ? '在办'
                          : statusFilter === 'ALL'
                            ? '全部状态'
                            : statusFilter}
                        ）下暂无工单记录
                      </div>
                      {(scopeFilter !== 'ALL' ||
                        statusFilter !== 'UNACCEPTED' ||
                        dueFilter !== 'ALL' ||
                        engineFilter !== 'ALL' ||
                        levelFilter !== 'ALL' ||
                        keyword.trim()) && (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs bg-sky-50 text-sky-700 border border-sky-200 font-semibold hover:bg-sky-100"
                        >
                          重置筛选查看全部在办
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((wo) => {
                  const eng = engineMap.get(wo.engineId);
                  const sys = systemMap.get(wo.systemId);
                  const cmp = componentMap.get(wo.componentId);
                  const flt = faultMap.get(wo.faultId);
                  const isMine = wo.assigneeId === currentUser.id;
                  const isNewlyAssigned = newlyAssignedOrderIds.includes(wo.id);
                  const isFlowExpanded = expandedFlowIds.includes(wo.id);
                  const stickyBg = isNewlyAssigned
                    ? 'bg-amber-50'
                    : isMine
                      ? 'bg-sky-50'
                      : 'bg-white';

                  return (
                    <React.Fragment key={wo.id}>
                      <tr
                        data-testid={isMine ? `my-order-row-${wo.orderNo}` : undefined}
                        className={`transition align-top ${
                          isNewlyAssigned
                            ? 'bg-amber-50/75 border-l-4 border-l-amber-500 hover:bg-amber-50'
                            : isMine
                              ? 'bg-sky-50/55 border-l-4 border-l-sky-600 hover:bg-sky-50'
                              : 'hover:bg-sky-50/35'
                        }`}
                      >
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => openDetail(wo.id)}
                              className="font-mono font-bold text-navy-800 hover:text-sky-700 hover:underline"
                            >
                              {wo.orderNo}
                            </button>
                            {isMine && (
                              <span
                                data-testid={`badge-belongs-to-me-${wo.orderNo}`}
                                className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold whitespace-nowrap"
                              >
                                属于我
                              </span>
                            )}
                            {isNewlyAssigned && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold whitespace-nowrap animate-pulse">
                                刚刚派给您
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <PriorityBadge priority={wo.priority} />
                            {wo.rollbackCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-medium">
                                <RotateCcw className="w-2.5 h-2.5" />
                                回退{wo.rollbackCount}次
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-2.5 min-w-[140px] max-w-[190px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-800">
                              {eng?.name.split(' ')[0] || wo.engineId}
                            </span>
                            {wo.cylinderUnit && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-100/90 text-sky-900 font-mono text-[10px] font-semibold">
                                {wo.cylinderUnit}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {sys?.name || wo.systemId} → {cmp?.name || wo.componentId}
                          </div>
                        </td>

                        <td className="py-3 px-2.5 max-w-[220px]">
                          <div className="flex items-center gap-1.5 mb-1">
                            <FaultLevelBadge level={wo.faultLevel} />
                            <span className="font-semibold text-slate-800 line-clamp-1">
                              {flt?.faultName || wo.faultId}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 line-clamp-2 break-words [overflow-wrap:anywhere]">
                            {wo.faultDescription}
                          </div>
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="text-slate-700 truncate max-w-[130px]">
                            {wo.reportedBy}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5 flex items-center gap-1">
                            <span>限：{wo.planCompleteTime}</span>
                            {getOrderDueState(wo) === 'overdue' && (
                              <span
                                title="已超过要求完成时限"
                                className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-rose-100 text-rose-700 font-sans font-bold text-[10px]"
                              >
                                <AlertTriangle className="w-2.5 h-2.5" />
                                逾期
                              </span>
                            )}
                            {getOrderDueState(wo) === 'today' && (
                              <span className="px-1 py-0.5 rounded bg-amber-100 text-amber-800 font-sans font-bold text-[10px]">
                                今日
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap">
                          {wo.assigneeName ? (
                            <div className="space-y-1">
                              <div className="font-medium text-slate-800 flex items-center gap-1">
                                <span>{wo.assigneeName}</span>
                                {isMine && (
                                  <span className="text-[10px] text-sky-700 font-bold">
                                    (本人)
                                  </span>
                                )}
                              </div>
                              {wo.assigneeSkillLevel && (
                                <SkillLevelBadge level={wo.assigneeSkillLevel} />
                              )}
                            </div>
                          ) : (
                            <span className="text-amber-600 font-medium">
                              未派工
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <StatusBadge status={wo.status} />
                          <WorkOrderFlowchart
                            order={wo}
                            currentUser={currentUser}
                            engines={state.engines}
                            systems={state.systems}
                            components={state.components}
                            faults={state.faults}
                            variant="mini"
                          />
                          {wo.status === '已验收' && (
                            <div className="text-[11px] text-emerald-700 mt-1 font-mono">
                              {wo.repairHours}h · ★{wo.satisfactionScore}
                            </div>
                          )}
                        </td>

                        <td
                          className={`py-3 px-3 whitespace-nowrap text-right sticky right-0 z-10 ${stickyBg} shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.12)]`}
                        >
                        <div className="inline-flex items-center gap-1.5">
                          {/* 状态敏感动作按钮（带角色权限禁用态） */}
                          {wo.status === '待派单' && (
                            <button
                              type="button"
                              disabled={!canDispatch}
                              title={
                                !canDispatch
                                  ? getPermissionDenyReason(
                                      currentUser,
                                      'dispatch_workorder'
                                    )
                                  : '按故障等级派工'
                              }
                              onClick={() => openDetail(wo.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium ${
                                canDispatch
                                  ? 'bg-sky-600 text-white hover:bg-sky-700'
                                  : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              }`}
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              派工
                            </button>
                          )}

                          {wo.status === '已派单' && (
                            <button
                              type="button"
                              disabled={!canStart}
                              title={
                                !canStart
                                  ? getPermissionDenyReason(
                                      currentUser,
                                      'start_repair'
                                    )
                                  : '接单开工'
                              }
                              onClick={() => openDetail(wo.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium ${
                                canStart
                                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                  : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5" />
                              开工
                            </button>
                          )}

                          {wo.status === '维修中' && (
                            <button
                              type="button"
                              disabled={!canSubmitTest}
                              title={
                                !canSubmitTest
                                  ? getPermissionDenyReason(
                                      currentUser,
                                      'submit_test'
                                    )
                                  : '完工提请试车'
                              }
                              onClick={() => openDetail(wo.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium ${
                                canSubmitTest
                                  ? 'bg-purple-600 text-white hover:bg-purple-700'
                                  : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              }`}
                            >
                              <Send className="w-3.5 h-3.5" />
                              提请试车
                            </button>
                          )}

                          {wo.status === '试车中' && (
                            <button
                              type="button"
                              disabled={!canAccept}
                              title={
                                !canAccept
                                  ? getPermissionDenyReason(
                                      currentUser,
                                      'accept_workorder'
                                    )
                                  : '试车验收或回退'
                              }
                              onClick={() => openDetail(wo.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium ${
                                canAccept
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              验收
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid={`btn-row-flowchart-${wo.orderNo}`}
                            onClick={() => toggleRowFlowchart(wo.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border font-medium transition ${
                              isFlowExpanded
                                ? 'bg-sky-600 text-white border-sky-600'
                                : 'border-sky-200 bg-sky-50/70 text-sky-800 hover:bg-sky-100'
                            }`}
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                            {isFlowExpanded ? '收起图' : '流程图'}
                          </button>

                          <button
                            type="button"
                            onClick={() => openDetail(wo.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            详情
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isFlowExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={7} className="px-4 py-3.5">
                          <WorkOrderFlowchart
                            order={wo}
                            currentUser={currentUser}
                            engines={state.engines}
                            systems={state.systems}
                            components={state.components}
                            faults={state.faults}
                            variant="full"
                            onOpenDetail={(id) => openDetail(id)}
                          />
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 工单列表分页栏（桌面端与手机卡片端共用） */}
      {filteredOrders.length > 0 && (
        <div className="rounded-2xl surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>
              第 <strong className="font-mono">{safePage}</strong> /{' '}
              <strong className="font-mono">{totalPages}</strong> 页（共{' '}
              <strong className="font-mono">{filteredOrders.length}</strong> 条）
            </span>
            <select
              aria-label="每页显示条数"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2 py-1 border border-slate-200 rounded bg-white text-[11px]"
            >
              <option value={10}>10 条/页</option>
              <option value={20}>20 条/页</option>
              <option value={50}>50 条/页</option>
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              上一页
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              下一页
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 新增工单 10 字段弹窗 */}
      <CreateWorkOrderModal
        open={showCreateModal}
        initialDraft={quickCreateDraft}
        onClose={() => {
          setShowCreateModal(false);
          clearQuickCreateDraft();
        }}
      />

      {/* 工单详情与状态机流转弹窗 */}
      <WorkOrderDetailModal
        orderId={detailOrderId}
        onClose={() => setDetailOrderId(null)}
      />
    </div>
  );
};
