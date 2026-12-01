import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Eye,
  Filter,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  CheckCircle2,
  Play,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FaultLevel, WorkOrderStatus } from '../types';
import {
  FaultLevelBadge,
  PriorityBadge,
  SkillLevelBadge,
  StatusBadge,
} from '../components/Badges';
import { CreateWorkOrderModal } from '../components/CreateWorkOrderModal';
import { WorkOrderDetailModal } from '../components/WorkOrderDetailModal';
import { computeDashboardKPIs } from '../utils/kpi';
import { getPermissionDenyReason, hasPermission } from '../utils/rbac';

const STATUS_OPTIONS: Array<'ALL' | WorkOrderStatus> = [
  'ALL',
  '待派单',
  '已派单',
  '维修中',
  '试车中',
  '已验收',
];

export const WorkOrdersPage: React.FC = () => {
  const {
    state,
    currentUser,
    workOrderStatusPreset,
    setWorkOrderStatusPreset,
    quickCreateDraft,
    clearQuickCreateDraft,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'ALL' | WorkOrderStatus>(
    workOrderStatusPreset
  );
  const [engineFilter, setEngineFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<'ALL' | FaultLevel>('ALL');
  const [keyword, setKeyword] = useState<string>('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);

  // 同步来自数据看板点击跳转的状态预设
  useEffect(() => {
    setStatusFilter(workOrderStatusPreset);
  }, [workOrderStatusPreset]);

  // 同步来自设备/故障页的一键报修草稿
  useEffect(() => {
    if (quickCreateDraft) {
      setShowCreateModal(true);
    }
  }, [quickCreateDraft]);

  const kpis = useMemo(
    () => computeDashboardKPIs(state.workOrders),
    [state.workOrders]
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

  const filteredOrders = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return state.workOrders.filter((wo) => {
      if (statusFilter !== 'ALL' && wo.status !== statusFilter) return false;
      if (engineFilter !== 'ALL' && wo.engineId !== engineFilter) return false;
      if (levelFilter !== 'ALL' && wo.faultLevel !== levelFilter) return false;
      if (!kw) return true;
      const engName = engineMap.get(wo.engineId)?.name || '';
      const sysName = systemMap.get(wo.systemId)?.name || '';
      const cmpName = componentMap.get(wo.componentId)?.name || '';
      const fltName = faultMap.get(wo.faultId)?.faultName || '';
      return (
        wo.orderNo.toLowerCase().includes(kw) ||
        engName.toLowerCase().includes(kw) ||
        sysName.toLowerCase().includes(kw) ||
        cmpName.toLowerCase().includes(kw) ||
        fltName.toLowerCase().includes(kw) ||
        wo.faultDescription.toLowerCase().includes(kw) ||
        wo.reportedBy.toLowerCase().includes(kw) ||
        (wo.assigneeName || '').toLowerCase().includes(kw)
      );
    });
  }, [
    state.workOrders,
    statusFilter,
    engineFilter,
    levelFilter,
    keyword,
    engineMap,
    systemMap,
    componentMap,
    faultMap,
  ]);

  const canDispatch = hasPermission(currentUser, 'dispatch_workorder');
  const canStart = hasPermission(currentUser, 'start_repair');
  const canSubmitTest = hasPermission(currentUser, 'submit_test');
  const canAccept = hasPermission(currentUser, 'accept_workorder');

  const handleResetFilters = () => {
    setStatusFilter('ALL');
    setWorkOrderStatusPreset('ALL');
    setEngineFilter('ALL');
    setLevelFilter('ALL');
    setKeyword('');
  };

  return (
    <div className="space-y-4">
      {/* 页头 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-navy-700" />
            维修工单管理与全流程流转中心
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            覆盖10字段建档、按故障等级自动过滤派工、五态状态机流转、试车不通过回退与非法跳步拦截
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-navy-800 text-white hover:bg-navy-700 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          新增维修工单
        </button>
      </div>

      {/* 状态快捷筛选与同源统计条（与数据看板严格一致） */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {STATUS_OPTIONS.map((st) => {
          const count =
            st === 'ALL' ? kpis.totalOrders : kpis.statusCounts[st];
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setWorkOrderStatusPreset(st);
              }}
              className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                active
                  ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div
                className={`text-xs ${active ? 'text-sky-200' : 'text-slate-500'}`}
              >
                {st === 'ALL' ? '全部工单' : st}
              </div>
              <div className="text-xl font-bold font-mono mt-0.5">{count}</div>
            </button>
          );
        })}
      </div>

      {/* 多维度条件筛选与关键词模糊搜索栏 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 text-slate-500 font-medium">
          <Filter className="w-3.5 h-3.5" />
          筛选条件：
        </div>

        <select
          aria-label="按工单状态筛选"
          value={statusFilter}
          onChange={(e) => {
            const val = e.target.value as 'ALL' | WorkOrderStatus;
            setStatusFilter(val);
            setWorkOrderStatusPreset(val);
          }}
          className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">全部状态 ({kpis.totalOrders})</option>
          <option value="待派单">待派单 ({kpis.statusCounts['待派单']})</option>
          <option value="已派单">已派单 ({kpis.statusCounts['已派单']})</option>
          <option value="维修中">维修中 ({kpis.statusCounts['维修中']})</option>
          <option value="试车中">试车中 ({kpis.statusCounts['试车中']})</option>
          <option value="已验收">已验收 ({kpis.statusCounts['已验收']})</option>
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

        {(statusFilter !== 'ALL' ||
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
          显示 <strong className="text-slate-700">{filteredOrders.length}</strong> /{' '}
          {state.workOrders.length} 条 · 待处理{' '}
          <strong className="text-amber-700">{kpis.pendingOrders}</strong> 条
        </span>
      </div>

      {/* 工单主列表 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">工单编号 / 优先级</th>
                <th className="py-3 px-3">整机与三级设备定位</th>
                <th className="py-3 px-3">故障现象与等级</th>
                <th className="py-3 px-3">报修人 / 要求时限</th>
                <th className="py-3 px-3">承修人员</th>
                <th className="py-3 px-3">当前状态</th>
                <th className="py-3 px-4 text-right">流转与详情操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-14 text-center text-slate-400 text-sm"
                  >
                    当前筛选条件下暂无工单记录
                  </td>
                </tr>
              ) : (
                filteredOrders.map((wo) => {
                  const eng = engineMap.get(wo.engineId);
                  const sys = systemMap.get(wo.systemId);
                  const cmp = componentMap.get(wo.componentId);
                  const flt = faultMap.get(wo.faultId);

                  return (
                    <tr
                      key={wo.id}
                      className="hover:bg-sky-50/35 transition align-top"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailOrderId(wo.id)}
                          className="font-mono font-bold text-navy-800 hover:text-sky-700 hover:underline block"
                        >
                          {wo.orderNo}
                        </button>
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

                      <td className="py-3 px-3 min-w-[180px]">
                        <div className="font-semibold text-slate-800">
                          {eng?.name.split(' ')[0] || wo.engineId}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {sys?.name || wo.systemId} → {cmp?.name || wo.componentId}
                        </div>
                      </td>

                      <td className="py-3 px-3 max-w-xs">
                        <div className="flex items-center gap-1.5 mb-1">
                          <FaultLevelBadge level={wo.faultLevel} />
                          <span className="font-semibold text-slate-800 line-clamp-1">
                            {flt?.faultName || wo.faultId}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-2">
                          {wo.faultDescription}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-slate-700">{wo.reportedBy}</div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          限：{wo.planCompleteTime}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {wo.assigneeName ? (
                          <div className="space-y-1">
                            <div className="font-medium text-slate-800">
                              {wo.assigneeName}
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

                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge status={wo.status} />
                        {wo.status === '已验收' && (
                          <div className="text-[11px] text-emerald-700 mt-1 font-mono">
                            {wo.repairHours}h · ★{wo.satisfactionScore}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right">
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
                              onClick={() => setDetailOrderId(wo.id)}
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
                              onClick={() => setDetailOrderId(wo.id)}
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
                              onClick={() => setDetailOrderId(wo.id)}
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
                              onClick={() => setDetailOrderId(wo.id)}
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
                            onClick={() => setDetailOrderId(wo.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            详情
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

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
