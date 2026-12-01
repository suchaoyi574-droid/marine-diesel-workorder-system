import React, { useMemo } from 'react';
import {
  Activity,
  ArrowUpRight,
  BellRing,
  Clock,
  ClipboardCheck,
  ClipboardList,
  Hourglass,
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
    myPendingAssignedOrders,
    newlyAssignedOrderIds,
    openWorkOrderDirectly,
    setActiveMenu,
    setWorkOrderStatusPreset,
    setWorkOrderScopePreset,
  } = useApp();

  const kpis = useMemo(
    () => computeDashboardKPIs(state.workOrders),
    [state.workOrders]
  );

  const engineData = useMemo(
    () => computeEngineBreakdown(state.engines, state.workOrders),
    [state.engines, state.workOrders]
  );

  const techWorkload = useMemo(
    () => computeTechnicianWorkload(state.personnel, state.workOrders),
    [state.personnel, state.workOrders]
  );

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

  const urgentPendingOrders = useMemo(
    () =>
      state.workOrders
        .filter((w) => w.status !== '已验收')
        .slice(0, 6),
    [state.workOrders]
  );

  const jumpToOrders = (status: WorkOrderStatus | 'ALL') => {
    setWorkOrderStatusPreset(status);
    setActiveMenu('workorders');
  };

  return (
    <div className="space-y-5">
      {/* 标题行 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-navy-700" />
            船用柴油机运维监控数据看板
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            所有 KPI 指标与图表由本地业务台账同源实时计算，与工单列表统计结果保持 100% 严格一致
          </p>
        </div>
        <div className="text-xs text-slate-500 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-sm">
          三型在管柴油机：<strong className="text-navy-800">{state.engines.length}</strong> 台 ·
          二级部件 <strong className="text-navy-800">{state.components.length}</strong> 个 ·
          故障库 <strong className="text-navy-800">{state.faults.length}</strong> 条
        </div>
      </div>

      {/* 专属置顶区：指派给当前登录人的待办工单（属于我） */}
      {myPendingAssignedOrders.length > 0 && (
        <div
          data-testid="my-assigned-dashboard-card"
          className="rounded-xl border-2 border-sky-300 bg-gradient-to-r from-sky-50 via-white to-indigo-50/40 shadow-sm overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-sky-200/80 flex flex-wrap items-center justify-between gap-2 bg-sky-600 text-white">
            <div className="flex items-center gap-2">
              {newlyAssignedOrderIds.length > 0 ? (
                <BellRing className="w-4 h-4 text-amber-300 animate-bounce" />
              ) : (
                <UserCheck className="w-4 h-4 text-sky-100" />
              )}
              <span className="text-sm font-bold">
                指派给【{currentUser.name}】的专属工单（属于我 · 共 {myPendingAssignedOrders.length} 单待处理）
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
                setWorkOrderStatusPreset('ALL');
                setWorkOrderScopePreset('MINE_ASSIGNED');
                setActiveMenu('workorders');
              }}
              className="text-xs font-semibold text-sky-100 hover:text-white hover:underline"
            >
              进入「指派给我的」全部任务 →
            </button>
          </div>
          <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {myPendingAssignedOrders.map((wo) => {
              const isNew = newlyAssignedOrderIds.includes(wo.id);
              const eng = state.engines.find((e) => e.id === wo.engineId);
              const flt = state.faults.find((f) => f.id === wo.faultId);
              return (
                <div
                  key={wo.id}
                  onClick={() => openWorkOrderDirectly(wo.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 bg-white transition hover:shadow-md ${
                    isNew
                      ? 'border-amber-400 ring-2 ring-amber-400/30'
                      : 'border-sky-200 hover:border-sky-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                        属于我
                      </span>
                      {isNew && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold animate-pulse">
                          NEW 新指派
                        </span>
                      )}
                      <span className="font-mono text-xs font-bold text-navy-900">
                        {wo.orderNo}
                      </span>
                    </div>
                    <StatusBadge status={wo.status} />
                  </div>
                  <div className="text-xs font-semibold text-slate-800 mt-2 line-clamp-1">
                    {eng?.name} · {flt?.faultName || wo.faultId}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <FaultLevelBadge level={wo.faultLevel} />
                      <PriorityBadge priority={wo.priority} />
                    </div>
                    <span className="text-sky-700 font-semibold">
                      {wo.status === '已派单'
                        ? '立即接单开工 →'
                        : wo.status === '维修中'
                          ? '填报提请试车 →'
                          : '查看进度 →'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4 项核心 KPI 实时统计卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: 工单总数 */}
        <div
          onClick={() => jumpToOrders('ALL')}
          className="cursor-pointer bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-navy-300 transition relative overflow-hidden"
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">工单总数</div>
              <div
                data-testid="kpi-total-orders"
                className="text-3xl font-bold font-mono text-navy-900 mt-1.5"
              >
                {kpis.totalOrders}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-navy-800/10 text-navy-800 flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              已验收闭环 <strong className="text-emerald-700">{kpis.acceptedOrders}</strong> 单
            </span>
            <span className="inline-flex items-center text-navy-700 font-medium">
              查看全部 <ArrowUpRight className="w-3 h-3 ml-0.5" />
            </span>
          </div>
        </div>

        {/* KPI 2: 待处理工单数量 */}
        <div
          onClick={() => jumpToOrders('待派单')}
          className="cursor-pointer bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-amber-300 transition"
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                待处理工单数量
              </div>
              <div
                data-testid="kpi-pending-orders"
                className="text-3xl font-bold font-mono text-amber-600 mt-1.5"
              >
                {kpis.pendingOrders}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Hourglass className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap gap-x-2">
            <span>待派 {kpis.statusCounts['待派单']}</span>
            <span>·</span>
            <span>已派 {kpis.statusCounts['已派单']}</span>
            <span>·</span>
            <span>维修 {kpis.statusCounts['维修中']}</span>
            <span>·</span>
            <span>试车 {kpis.statusCounts['试车中']}</span>
          </div>
        </div>

        {/* KPI 3: 平均修复时间 (MTTR) */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                平均修复时间 (MTTR)
              </div>
              <div className="flex items-baseline gap-1 mt-1.5">
                <span
                  data-testid="kpi-avg-repair-hours"
                  className="text-3xl font-bold font-mono text-sky-700"
                >
                  {kpis.avgRepairHours.toFixed(1)}
                </span>
                <span className="text-sm text-slate-500 font-medium">小时</span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>统计样本：{kpis.repairHoursSampleCount} 单已验收工单</span>
            {kpis.totalRollbacks > 0 && (
              <span className="text-rose-600 inline-flex items-center gap-0.5">
                <RotateCcw className="w-3 h-3" />
                回退 {kpis.totalRollbacks} 次
              </span>
            )}
          </div>
        </div>

        {/* KPI 4: 客户满意度 */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                客户满意度评分
              </div>
              <div className="flex items-baseline gap-1.5 mt-1.5">
                <span
                  data-testid="kpi-avg-satisfaction"
                  className="text-3xl font-bold font-mono text-emerald-600"
                >
                  {kpis.avgSatisfaction.toFixed(1)}
                </span>
                <span className="text-sm text-slate-400 font-medium">/ 5.0</span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Star className="w-5 h-5 fill-emerald-500" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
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

      {/* 图表第一行：工单状态流转分布 + 故障等级占比 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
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
              onClick={() => jumpToOrders('ALL')}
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

        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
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
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={levelPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={4}
                    label={({ name, value }) =>
                      value > 0 ? `${name} ${value}` : ''
                    }
                  >
                    {levelPieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={LEVEL_COLORS[idx]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [`${value} 单`, '数量']}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 第二行：三型机故障对比 + 维修人员负荷绩效 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-800">
              三型船用柴油机维修工单对比
            </h3>
            <p className="text-[11px] text-slate-400">
              按整机型号对比待处理工单与已验收闭环工单数量
            </p>
          </div>
          <div className="h-60 w-full">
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

        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-navy-700" />
              维修团队资质负荷与完工绩效
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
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
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-amber-600" />
            待处理工单实时跟踪（共 {kpis.pendingOrders} 单未闭环）
          </h3>
          <button
            type="button"
            onClick={() => jumpToOrders('ALL')}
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
                  onClick={() => jumpToOrders(wo.status)}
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
