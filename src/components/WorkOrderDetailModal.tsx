import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  History,
  Lock,
  Package,
  RotateCcw,
  ShieldAlert,
  Star,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { WorkOrder, WorkOrderStatus } from '../types';
import {
  FaultLevelBadge,
  PriorityBadge,
  SkillLevelBadge,
  StatusBadge,
} from './Badges';
import {
  ALLOWED_TRANSITIONS,
  WORK_ORDER_FLOW_STEPS,
  getEligibleDispatchPersonnel,
} from '../utils/stateMachine';
import { getPermissionDenyReason, hasPermission } from '../utils/rbac';

interface Props {
  orderId: string | null;
  onClose: () => void;
}

export const WorkOrderDetailModal: React.FC<Props> = ({ orderId, onClose }) => {
  const {
    state,
    currentUser,
    dispatchWorkOrder,
    startRepairWorkOrder,
    submitWorkOrderForTest,
    acceptWorkOrder,
    rejectTestWorkOrder,
    attemptDirectTransition,
  } = useApp();

  const order: WorkOrder | undefined = useMemo(
    () => state.workOrders.find((w) => w.id === orderId),
    [state.workOrders, orderId]
  );

  // 派工表单状态
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [dispatchComment, setDispatchComment] = useState('');

  // 开工/提请试车表单状态
  const [startComment, setStartComment] = useState('');
  const [repairRecord, setRepairRecord] = useState('');
  const [repairHours, setRepairHours] = useState<string>('4');

  // 试车验收/回退表单状态
  const [acceptHours, setAcceptHours] = useState<string>('4');
  const [satisfactionScore, setSatisfactionScore] = useState<number>(5);
  const [acceptanceComment, setAcceptanceComment] = useState(
    '码头/实船负荷试车各项参数达标，故障彻底消除，同意验收闭环。'
  );
  const [rollbackReason, setRollbackReason] = useState('');

  // 非法跳步拦截横幅提示（用于清晰演示状态机拦截效果）
  const [guardBanner, setGuardBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    setSelectedAssigneeId('');
    setDispatchComment('');
    setStartComment('');
    setRepairRecord(order.repairRecord || '');
    const defaultH =
      order.repairHours ||
      state.faults.find((f) => f.id === order.faultId)?.estimatedHours ||
      4;
    setRepairHours(String(defaultH));
    setAcceptHours(String(defaultH));
    setSatisfactionScore(5);
    setRollbackReason('');
    setGuardBanner(null);
    // 仅在切换工单或工单状态流转时重置表单，避免后台实时同步清空正在输入的内容
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, order?.status]);

  if (!orderId || !order) return null;

  const engine = state.engines.find((e) => e.id === order.engineId);
  const system = state.systems.find((s) => s.id === order.systemId);
  const component = state.components.find((c) => c.id === order.componentId);
  const fault = state.faults.find((f) => f.id === order.faultId);

  // F4 按故障等级过滤合资格派工人员
  const dispatchPool = getEligibleDispatchPersonnel(
    state.personnel,
    order.faultLevel
  );

  // F8 按钮权限校验
  const canDispatch = hasPermission(currentUser, 'dispatch_workorder');
  const canStart = hasPermission(currentUser, 'start_repair');
  const canSubmitTest = hasPermission(currentUser, 'submit_test');
  const canAccept = hasPermission(currentUser, 'accept_workorder');
  const canRejectTest = hasPermission(currentUser, 'reject_test');

  const isTechNotOwner =
    currentUser.role === 'technician' &&
    Boolean(order.assigneeId) &&
    order.assigneeId !== currentUser.id;

  const currentStepIdx = WORK_ORDER_FLOW_STEPS.indexOf(order.status);

  const handleStepClick = (targetStatus: WorkOrderStatus) => {
    if (targetStatus === order.status) {
      setGuardBanner(null);
      return;
    }
    const res = attemptDirectTransition(order.id, targetStatus);
    if (!res.ok) {
      setGuardBanner(res.message);
    } else {
      setGuardBanner(res.message);
    }
  };

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssigneeId) {
      setGuardBanner('请先在符合等级要求的维修人员下拉列表中选择承修人。');
      return;
    }
    const res = dispatchWorkOrder(order.id, selectedAssigneeId, dispatchComment);
    if (!res.ok) setGuardBanner(res.message);
    else setGuardBanner(null);
  };

  const handleStartRepair = () => {
    const res = startRepairWorkOrder(order.id, startComment);
    if (!res.ok) setGuardBanner(res.message);
    else setGuardBanner(null);
  };

  const handleSubmitTest = (e: React.FormEvent) => {
    e.preventDefault();
    const hours = Number(repairHours);
    if (!repairRecord.trim()) {
      setGuardBanner('请填写本次维修过程记录与换件说明后再提请试车。');
      return;
    }
    if (Number.isNaN(hours) || hours <= 0) {
      setGuardBanner('请填写大于 0 的实际维修工时。');
      return;
    }
    const res = submitWorkOrderForTest(order.id, repairRecord, hours);
    if (!res.ok) setGuardBanner(res.message);
    else setGuardBanner(null);
  };

  const handleAccept = (e: React.FormEvent) => {
    e.preventDefault();
    const hours = Number(acceptHours);
    const res = acceptWorkOrder(
      order.id,
      hours,
      satisfactionScore,
      acceptanceComment
    );
    if (!res.ok) setGuardBanner(res.message);
    else setGuardBanner(null);
  };

  const handleRejectTest = (e: React.FormEvent) => {
    e.preventDefault();
    const res = rejectTestWorkOrder(order.id, rollbackReason);
    if (!res.ok) setGuardBanner(res.message);
    else setGuardBanner(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wo-detail-title"
    >
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col">
        {/* 顶栏 */}
        <div className="px-5 py-3.5 bg-navy-900 text-white flex items-center justify-between shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 id="wo-detail-title" className="text-sm font-bold font-mono">
              {order.orderNo}
            </h3>
            {order.assigneeId === currentUser.id && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500 text-white">
                <UserCheck className="w-3 h-3" />
                属于我 · 已指派给您
              </span>
            )}
            <StatusBadge status={order.status} />
            <FaultLevelBadge level={order.faultLevel} />
            <PriorityBadge priority={order.priority} />
            {order.reviewed && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                已复盘归档
              </span>
            )}
            {order.rollbackCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-200 border border-rose-400/40">
                <RotateCcw className="w-3 h-3" />
                曾试车回退 {order.rollbackCount} 次
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1"
            aria-label="关闭详情"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 内容滚动区 */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {/* F5 状态机流程可视化条（支持点击任意状态节点验证非法跳步自动拦截） */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-slate-800">
                工单状态机流转控制（点击非相邻节点可验证「非法跳步自动拦截」）
              </div>
              <div className="text-[11px] text-slate-500">
                当前允许流转目标：
                {ALLOWED_TRANSITIONS[order.status].length > 0 ? (
                  <strong className="text-navy-800">
                    {ALLOWED_TRANSITIONS[order.status].join(' / ')}
                  </strong>
                ) : (
                  <strong className="text-emerald-700">终态锁定（无后续流转）</strong>
                )}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {WORK_ORDER_FLOW_STEPS.map((step, idx) => {
                const isCurrent = step === order.status;
                const isCompleted = idx < currentStepIdx;
                const isAllowedNext =
                  ALLOWED_TRANSITIONS[order.status].includes(step);

                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => handleStepClick(step)}
                    title={
                      isCurrent
                        ? '当前状态'
                        : isAllowedNext
                          ? `合法流转目标：${step}`
                          : `点击测试非法跳步拦截（${order.status} → ${step}）`
                    }
                    className={`relative rounded-lg px-2.5 py-2.5 border text-left transition ${
                      isCurrent
                        ? 'bg-navy-800 text-white border-navy-800 shadow-sm ring-2 ring-navy-600/20'
                        : isCompleted
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:border-emerald-300'
                          : isAllowedNext
                            ? 'bg-sky-50 text-sky-900 border-sky-300 border-dashed hover:bg-sky-100'
                            : 'bg-white text-slate-400 border-slate-200 hover:border-rose-300 hover:text-rose-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono opacity-75">
                        0{idx + 1}
                      </span>
                      {isCompleted && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      {!isCurrent && !isCompleted && !isAllowedNext && (
                        <Lock className="w-3 h-3 opacity-60" />
                      )}
                    </div>
                    <div className="font-semibold mt-1 text-xs">{step}</div>
                  </button>
                );
              })}
            </div>

            {guardBanner && (
              <div
                role="alert"
                className="rounded-lg bg-rose-50 border border-rose-300 px-3.5 py-2.5 flex items-start gap-2.5 text-rose-800"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <div className="flex-1 leading-relaxed font-medium">
                  {guardBanner}
                </div>
                <button
                  type="button"
                  onClick={() => setGuardBanner(null)}
                  className="text-rose-400 hover:text-rose-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* 试车回退重修告警 */}
          {order.status === '维修中' && order.lastRollbackReason && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-amber-900">
              <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <div className="font-semibold">
                  试车不通过回退重修说明（累计回退 {order.rollbackCount} 次）
                </div>
                <p className="mt-0.5 leading-relaxed">
                  {order.lastRollbackReason}
                </p>
              </div>
            </div>
          )}

          {/* 核心业务操作区（按当前状态动态呈现，按角色权限精准禁用） */}
          <div className="rounded-xl border-2 border-sky-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-sky-600" />
                当前阶段业务操作（{order.status}）
              </h4>
              <span className="text-[11px] text-slate-500">
                当前操作账号：{currentUser.name}（{currentUser.roleLabel} /{' '}
                {currentUser.skillLevel}）
              </span>
            </div>

            {/* 状态 1：待派单 -> 按故障等级过滤派工 */}
            {order.status === '待派单' && (
              <form onSubmit={handleDispatch} className="space-y-3">
                <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-sky-900 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-sky-600" />
                    F4 按故障等级自动过滤规则已启用
                  </div>
                  <div>{dispatchPool.ruleSummary}</div>
                  <div className="text-[11px] text-sky-700">
                    符合资质可选人员：<strong>{dispatchPool.eligible.length} 人</strong>
                    {dispatchPool.filteredOut.length > 0 && (
                      <span>
                        ；已自动屏蔽不满足资质的维修人员：
                        {dispatchPool.filteredOut
                          .map((p) => `${p.name}(${p.skillLevel})`)
                          .join('、')}
                      </span>
                    )}
                  </div>
                </div>

                {!canDispatch && (
                  <div className="rounded-lg bg-slate-100 border border-slate-200 p-2.5 text-slate-600 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    {getPermissionDenyReason(currentUser, 'dispatch_workorder')}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="dispatch-assignee"
                      className="block font-semibold text-slate-700 mb-1"
                    >
                      选择承修人员（仅显示符合【{order.faultLevel}】故障资质人员）*
                    </label>
                    <select
                      id="dispatch-assignee"
                      disabled={!canDispatch}
                      value={selectedAssigneeId}
                      onChange={(e) => setSelectedAssigneeId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      <option value="">-- 请选择合资格维修人员 --</option>
                      {dispatchPool.eligible.map((tech) => {
                        const workload = state.workOrders.filter(
                          (w) =>
                            w.assigneeId === tech.id && w.status !== '已验收'
                        ).length;
                        return (
                          <option key={tech.id} value={tech.id}>
                            {tech.name}【{tech.skillLevel}·{tech.jobTitle}】·{' '}
                            {tech.department}（当前在办 {workload} 单）
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="dispatch-note"
                      className="block font-semibold text-slate-700 mb-1"
                    >
                      派工指令备注（选填）
                    </label>
                    <input
                      id="dispatch-note"
                      disabled={!canDispatch}
                      value={dispatchComment}
                      onChange={(e) => setDispatchComment(e.target.value)}
                      placeholder="如：请领齐备件于明日上午登船抢修"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!canDispatch}
                    title={
                      !canDispatch
                        ? getPermissionDenyReason(
                            currentUser,
                            'dispatch_workorder'
                          )
                        : '确认派工'
                    }
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold ${
                      canDispatch
                        ? 'bg-navy-800 text-white hover:bg-navy-700'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    确认派工（待派单 → 已派单）
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            )}

            {/* 状态 2：已派单 -> 接单开工 */}
            {order.status === '已派单' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-slate-700">
                  <span>已派承修人：</span>
                  <strong className="text-navy-900">{order.assigneeName}</strong>
                  {order.assigneeSkillLevel && (
                    <SkillLevelBadge level={order.assigneeSkillLevel} />
                  )}
                  <span className="text-slate-400">
                    （派工时间：{order.dispatchedAt}）
                  </span>
                </div>
                {(!canStart || isTechNotOwner) && (
                  <div className="rounded-lg bg-slate-100 border border-slate-200 p-2.5 text-slate-600 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    {!canStart
                      ? getPermissionDenyReason(currentUser, 'start_repair')
                      : `当前工单已派发给【${order.assigneeName}】，仅承修人本人或系统管理员可执行接单开工。`}
                  </div>
                )}
                <input
                  disabled={!canStart || isTechNotOwner}
                  value={startComment}
                  onChange={(e) => setStartComment(e.target.value)}
                  placeholder="开工备注（选填）：如已抵达右主机舱并完成安全挂牌隔离"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!canStart || isTechNotOwner}
                    onClick={handleStartRepair}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold ${
                      canStart && !isTechNotOwner
                        ? 'bg-indigo-700 text-white hover:bg-indigo-600'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    接单开工（已派单 → 维修中）
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* 状态 3：维修中 -> 完工提请试车 */}
            {order.status === '维修中' && (
              <form onSubmit={handleSubmitTest} className="space-y-3">
                {(!canSubmitTest || isTechNotOwner) && (
                  <div className="rounded-lg bg-slate-100 border border-slate-200 p-2.5 text-slate-600 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    {!canSubmitTest
                      ? getPermissionDenyReason(currentUser, 'submit_test')
                      : `仅承修人【${order.assigneeName}】或系统管理员可完工提请试车。`}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="repair-record"
                      className="block font-semibold text-slate-700 mb-1"
                    >
                      维修过程记录与换件说明 *
                    </label>
                    <textarea
                      id="repair-record"
                      rows={2}
                      disabled={!canSubmitTest || isTechNotOwner}
                      value={repairRecord}
                      onChange={(e) => setRepairRecord(e.target.value)}
                      placeholder="记录拆检发现、更换备件编号及复装静态校验数据..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="repair-hours"
                      className="block font-semibold text-slate-700 mb-1"
                    >
                      实际修复工时 (小时) *
                    </label>
                    <input
                      id="repair-hours"
                      type="number"
                      step="0.5"
                      min="0.5"
                      disabled={!canSubmitTest || isTechNotOwner}
                      value={repairHours}
                      onChange={(e) => setRepairHours(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!canSubmitTest || isTechNotOwner}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold ${
                      canSubmitTest && !isTechNotOwner
                        ? 'bg-purple-700 text-white hover:bg-purple-600'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    完工提请试车（维修中 → 试车中）
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            )}

            {/* 状态 4：试车中 -> 验收通过 或 试车不通过回退维修中 */}
            {order.status === '试车中' && (
              <div className="space-y-4">
                {!canAccept && (
                  <div className="rounded-lg bg-slate-100 border border-slate-200 p-2.5 text-slate-600 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    {getPermissionDenyReason(currentUser, 'accept_workorder')}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* 分支 A：试车通过验收 */}
                  <form
                    onSubmit={handleAccept}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-3"
                  >
                    <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      分支 A：试车合格 · 验收闭环
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="accept-hours"
                          className="block font-medium text-slate-700 mb-1"
                        >
                          核定修复时长 (h) *
                        </label>
                        <input
                          id="accept-hours"
                          type="number"
                          step="0.5"
                          min="0.5"
                          disabled={!canAccept}
                          value={acceptHours}
                          onChange={(e) => setAcceptHours(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          客户/船方满意度评分 *
                        </label>
                        <div className="flex items-center gap-1 py-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              disabled={!canAccept}
                              onClick={() => setSatisfactionScore(star)}
                              className="disabled:opacity-40"
                              aria-label={`${star}分`}
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= satisfactionScore
                                    ? 'fill-amber-400 text-amber-500'
                                    : 'text-slate-300'
                                }`}
                              />
                            </button>
                          ))}
                          <span className="ml-1 font-bold text-amber-700">
                            {satisfactionScore} 分
                          </span>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        试车验收意见
                      </label>
                      <textarea
                        rows={2}
                        disabled={!canAccept}
                        value={acceptanceComment}
                        onChange={(e) => setAcceptanceComment(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!canAccept}
                      title={
                        !canAccept
                          ? getPermissionDenyReason(
                              currentUser,
                              'accept_workorder'
                            )
                          : '验收通过'
                      }
                      className={`w-full py-2 rounded-lg font-semibold ${
                        canAccept
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      确认试车通过并验收（试车中 → 已验收）
                    </button>
                  </form>

                  {/* 分支 B：试车不通过回退维修中 */}
                  <form
                    onSubmit={handleRejectTest}
                    className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="font-bold text-rose-900 flex items-center gap-1.5">
                        <RotateCcw className="w-4 h-4 text-rose-600" />
                        分支 B：试车不通过 · 回退维修中
                      </div>
                      <div>
                        <label
                          htmlFor="rollback-reason"
                          className="block font-medium text-slate-700 mb-1"
                        >
                          试车不通过原因及整改要求 *
                        </label>
                        <textarea
                          id="rollback-reason"
                          rows={4}
                          disabled={!canRejectTest}
                          value={rollbackReason}
                          onChange={(e) => setRollbackReason(e.target.value)}
                          placeholder="如：75%负荷系泊试车时排温仍偏高38°C，或泵体机械密封在0.4MPa下仍有微渗，退回重新拆检..."
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={!canRejectTest}
                      title={
                        !canRejectTest
                          ? getPermissionDenyReason(currentUser, 'reject_test')
                          : '回退维修中'
                      }
                      className={`w-full py-2 rounded-lg font-semibold ${
                        canRejectTest
                          ? 'bg-rose-600 text-white hover:bg-rose-700'
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      试车不通过 · 回退至维修中（试车中 → 维修中）
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* 状态 5：已验收结案卡片 */}
            {order.status === '已验收' && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-emerald-950">
                <div>
                  <div className="text-emerald-700 text-[11px]">最终核定修复时长</div>
                  <div className="text-lg font-bold mt-0.5">
                    {order.repairHours ?? 0} 小时
                  </div>
                </div>
                <div>
                  <div className="text-emerald-700 text-[11px]">船方/客户满意度</div>
                  <div className="text-lg font-bold mt-0.5 flex items-center gap-1">
                    {order.satisfactionScore ?? 5} / 5.0 分
                  </div>
                </div>
                <div>
                  <div className="text-emerald-700 text-[11px]">验收闭环时间</div>
                  <div className="font-semibold mt-1">{order.acceptedAt}</div>
                </div>
                <div className="sm:col-span-3 border-t border-emerald-200 pt-2">
                  <span className="font-semibold">验收结论：</span>
                  {order.acceptanceComment || '验收合格闭环'}
                </div>
              </div>
            )}
          </div>

          {/* 工单10字段完整档案 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="font-bold text-slate-800">设备定位与故障信息</h4>
              <dl className="grid grid-cols-3 gap-y-2 text-xs">
                <dt className="text-slate-400">整机型号</dt>
                <dd className="col-span-2 font-semibold text-slate-800">
                  {engine?.name || order.engineId}
                </dd>
                <dt className="text-slate-400">一级系统</dt>
                <dd className="col-span-2 text-slate-700">
                  {system?.name || order.systemId}
                </dd>
                <dt className="text-slate-400">二级部件</dt>
                <dd className="col-span-2 text-slate-700">
                  {component?.name || order.componentId}
                </dd>
                <dt className="text-slate-400">标准故障</dt>
                <dd className="col-span-2 font-semibold text-navy-800">
                  {fault?.faultName || order.faultId}
                </dd>
                <dt className="text-slate-400">报修人/班组</dt>
                <dd className="col-span-2 text-slate-700">{order.reportedBy}</dd>
                <dt className="text-slate-400">要求完成时间</dt>
                <dd className="col-span-2 font-mono text-slate-700">
                  {order.planCompleteTime}
                </dd>
                <dt className="text-slate-400">当前承修人</dt>
                <dd className="col-span-2 text-slate-800 font-medium">
                  {order.assigneeName ? (
                    <span className="inline-flex items-center gap-1.5">
                      {order.assigneeName}
                      {order.assigneeSkillLevel && (
                        <SkillLevelBadge level={order.assigneeSkillLevel} />
                      )}
                    </span>
                  ) : (
                    <span className="text-amber-700">待派工</span>
                  )}
                </dd>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-sky-600" />
                故障工况详述与备件提示
              </h4>
              <div className="bg-slate-50 rounded-lg p-2.5 text-slate-700 leading-relaxed">
                {order.faultDescription}
              </div>
              <div className="bg-sky-50/70 border border-sky-100 rounded-lg p-2.5">
                <div className="text-[11px] font-semibold text-sky-900">
                  建议领用备件提示
                </div>
                <div className="text-slate-700 mt-0.5">
                  {order.sparePartsHint}
                </div>
              </div>
              {order.repairRecord && (
                <div className="bg-indigo-50/60 border border-indigo-100 rounded-lg p-2.5">
                  <div className="text-[11px] font-semibold text-indigo-900">
                    现场维修过程记录
                  </div>
                  <div className="text-slate-700 mt-0.5">
                    {order.repairRecord}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 状态流转审计日志时间线 */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
              <History className="w-4 h-4 text-navy-700" />
              全流程状态流转审计日志 ({order.logs.length})
            </h4>
            <ol className="relative border-l-2 border-slate-200 ml-2 space-y-3.5">
              {order.logs.map((log) => (
                <li key={log.id} className="ml-4">
                  <span
                    className={`absolute -left-[7px] w-3 h-3 rounded-full border-2 border-white ${
                      log.isRollback ? 'bg-rose-500' : 'bg-navy-700'
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {log.timestamp}
                    </span>
                    <span
                      className={`font-semibold ${
                        log.isRollback ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {log.actionLabel}
                    </span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {log.fromStatus} → {log.toStatus}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      操作人：{log.operatorName}（{log.operatorRole}）
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    {log.comment}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
