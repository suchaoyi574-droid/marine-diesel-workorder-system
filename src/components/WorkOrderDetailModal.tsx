import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  Edit3,
  Gauge,
  History,
  Lock,
  Package,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Star,
  Thermometer,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Priority, TrialThermalMetrics, WorkOrder, WorkOrderStatus } from '../types';
import {
  FaultLevelBadge,
  PriorityBadge,
  SkillLevelBadge,
  StatusBadge,
} from './Badges';
import { WorkOrderFlowchart } from './WorkOrderFlowchart';
import { InspectionField, OrderKnowledge } from './RepairPlanPanel';
import {
  STANDARD_LOTO_CHECKLIST,
  getCylinderUnitOptions,
  getEligibleDispatchPersonnel,
} from '../utils/stateMachine';
import {
  canUserViewWorkOrder,
  getPermissionDenyReason,
  hasPermission,
} from '../utils/rbac';

interface Props {
  orderId: string | null;
  onClose: () => void;
}

export const WorkOrderDetailModal: React.FC<Props> = ({ orderId, onClose }) => {
  const {
    state,
    currentUser,
    updateWorkOrder,
    deleteWorkOrder,
    dispatchWorkOrder,
    reassignWorkOrder,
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

  // 编辑 / 删除状态
  const [editMode, setEditMode] = useState(false);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [editPriority, setEditPriority] = useState<Priority>('紧急');
  const [editCylinder, setEditCylinder] = useState('');
  const [editRunningHours, setEditRunningHours] = useState('');
  const [editPlanTime, setEditPlanTime] = useState('');
  const [editReporter, setEditReporter] = useState('');
  const [editSpareHint, setEditSpareHint] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editInspection, setEditInspection] = useState('');

  // 派工与改派表单状态
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [dispatchComment, setDispatchComment] = useState('');
  const [showReassign, setShowReassign] = useState(false);
  const [reassignTargetId, setReassignTargetId] = useState('');
  const [reassignReason, setReassignReason] = useState('');

  // 开工 LOTO 检查清单 + 提请试车表单状态
  const [lotoChecked, setLotoChecked] = useState<string[]>([]);
  const [startComment, setStartComment] = useState('');
  const [repairRecord, setRepairRecord] = useState('');
  const [repairHours, setRepairHours] = useState<string>('2');

  // 试车验收（按工单ID隔离、初始留空不默认通过或默认5分）
  const [acceptHours, setAcceptHours] = useState<string>('4');
  const [satisfactionScore, setSatisfactionScore] = useState<number>(0);
  const [acceptanceComment, setAcceptanceComment] = useState('');
  const [signatureText, setSignatureText] = useState('');
  const [exhaustTempC, setExhaustTempC] = useState('');
  const [pmaxBar, setPmaxBar] = useState('');
  const [pcompBar, setPcompBar] = useState('');
  const [scavengePressureBar, setScavengePressureBar] = useState('');
  const [lubeOilPressureBar, setLubeOilPressureBar] = useState('');
  const [lubeOilTempC, setLubeOilTempC] = useState('');
  const [consumedQtyMap, setConsumedQtyMap] = useState<Record<string, number>>(
    {}
  );
  const [rollbackReason, setRollbackReason] = useState('');

  // 非法跳步拦截横幅提示
  const [guardBanner, setGuardBanner] = useState<string | null>(null);

  // Esc 关闭弹窗 + 锁定背景滚动 + 关闭后焦点归位
  useEffect(() => {
    if (!orderId) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (prevFocused && typeof prevFocused.focus === 'function') {
        prevFocused.focus();
      }
    };
  }, [orderId, onClose]);

  useEffect(() => {
    if (!order) return;
    setEditMode(false);
    setConfirmVoid(false);
    setSelectedAssigneeId('');
    setDispatchComment('');
    setShowReassign(false);
    setReassignTargetId('');
    setReassignReason('');
    setLotoChecked([]);
    setStartComment('');
    // 若为试车回退返修新一轮，清空输入框以便录入本轮新措施，避免重复覆盖第一轮
    setRepairRecord(order.rollbackCount > 0 ? '' : order.repairRecord || '');
    const estH =
      state.faults.find((f) => f.id === order.faultId)?.estimatedHours || 4;
    const roundDefaultH = order.rollbackCount > 0 ? 1.5 : order.repairHours || estH;
    setRepairHours(String(roundDefaultH));
    setAcceptHours(String(order.repairHours || estH));
    // 严格按工单 ID + 状态隔离：切换工单立即清空评分与验收意见，杜绝串单与默认合格
    setSatisfactionScore(0);
    setAcceptanceComment('');
    setSignatureText(`${currentUser.name} · ${currentUser.jobTitle}`);
    setExhaustTempC('');
    setPmaxBar('');
    setPcompBar('');
    setScavengePressureBar('');
    setLubeOilPressureBar('');
    setLubeOilTempC('');
    const initConsumed: Record<string, number> = {};
    for (const sp of order.spareParts || []) {
      initConsumed[sp.partCode] = sp.quantity || 1;
    }
    setConsumedQtyMap(initConsumed);
    setRollbackReason('');
    setGuardBanner(null);
    // 仅在切换工单或工单状态流转时重置表单，避免后台实时同步清空用户输入
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, order?.status, currentUser.id]);

  if (!orderId || !order || !canUserViewWorkOrder(order, currentUser)) {
    return null;
  }

  const engine = state.engines.find((e) => e.id === order.engineId);
  const system = state.systems.find((s) => s.id === order.systemId);
  const component = state.components.find((c) => c.id === order.componentId);
  const fault = state.faults.find((f) => f.id === order.faultId);

  const dispatchPool = getEligibleDispatchPersonnel(
    state.personnel,
    order.faultLevel
  );

  const canDispatch = hasPermission(currentUser, 'dispatch_workorder');
  const canStart = hasPermission(currentUser, 'start_repair');
  const canSubmitTest = hasPermission(currentUser, 'submit_test');
  const canAccept = hasPermission(currentUser, 'accept_workorder');
  const canRejectTest = hasPermission(currentUser, 'reject_test');

  const isNotAssignedOwner =
    currentUser.role !== 'admin' &&
    Boolean(order.assigneeId) &&
    order.assigneeId !== currentUser.id;

  const isSelfAcceptance =
    Boolean(order.assigneeId) && order.assigneeId === currentUser.id;

  const isCreator =
    order.createdByUserId === currentUser.id ||
    order.logs[0]?.operatorId === currentUser.id ||
    order.reportedBy.includes(currentUser.name);

  const priorRounds =
    order.repairRounds && order.repairRounds.length > 0
      ? order.repairRounds
      : order.repairRecord && order.repairHours
        ? [
            {
              round: 1,
              recordedAt: order.submittedForTestAt || order.updatedAt,
              operatorId: order.assigneeId || '',
              operatorName: order.assigneeName || '维修人员',
              hours: order.repairHours,
              record: order.repairRecord,
            },
          ]
        : [];
  const priorTotalHours = Number(
    priorRounds.reduce((s, r) => s + (Number(r.hours) || 0), 0).toFixed(1)
  );

  const canEditOrder =
    order.status !== '已验收' &&
    (currentUser.role === 'admin' ||
      currentUser.role === 'supervisor' ||
      (order.status === '待派单' && isCreator));

  const canVoidOrder =
    currentUser.role === 'admin' ||
    (currentUser.role === 'supervisor' && order.status !== '已验收') ||
    (order.status === '待派单' && isCreator);

  const cylinderOptions = getCylinderUnitOptions(
    engine,
    system?.name,
    component?.name
  );

  const openEditForm = () => {
    setEditPriority(order.priority);
    setEditCylinder(order.cylinderUnit || '');
    setEditRunningHours(
      order.engineRunningHours !== undefined
        ? String(order.engineRunningHours)
        : ''
    );
    setEditPlanTime(order.planCompleteTime);
    setEditReporter(order.reportedBy);
    setEditSpareHint(order.sparePartsHint);
    setEditDesc(order.faultDescription);
    setEditInspection(order.inspection || '');
    setEditMode(true);
    setGuardBanner(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateWorkOrder(order.id, {
      priority: editPriority,
      cylinderUnit: editCylinder,
      engineRunningHours: editRunningHours.trim()
        ? Number(editRunningHours)
        : undefined,
      planCompleteTime: editPlanTime,
      reportedBy: editReporter,
      sparePartsHint: editSpareHint,
      faultDescription: editDesc,
      inspection: editInspection,
    });
    if (!res.ok) {
      setGuardBanner(res.message);
    } else {
      setEditMode(false);
      setGuardBanner(null);
    }
  };

  const handleConfirmVoid = () => {
    const res = deleteWorkOrder(order.id);
    if (res.ok) {
      onClose();
    } else {
      setGuardBanner(res.message);
      setConfirmVoid(false);
    }
  };

  const handlePrintA4 = () => {
    document.body.classList.add('printing-workorder');
    const cleanup = () => {
      document.body.classList.remove('printing-workorder');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const handleStepClick = (targetStatus: WorkOrderStatus) => {
    if (targetStatus === order.status) {
      setGuardBanner(null);
      return;
    }
    const res = attemptDirectTransition(order.id, targetStatus);
    setGuardBanner(res.message);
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

  const handleReassign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignTargetId) {
      setGuardBanner('请选择改派后的目标承修人员。');
      return;
    }
    if (reassignReason.trim().length < 2) {
      setGuardBanner('请填写改派原因（如换班、误派或负荷调整）。');
      return;
    }
    const res = reassignWorkOrder(order.id, reassignTargetId, reassignReason);
    if (!res.ok) {
      setGuardBanner(res.message);
    } else {
      setShowReassign(false);
      setReassignTargetId('');
      setReassignReason('');
      setGuardBanner(null);
    }
  };

  const toggleLotoItem = (item: string) => {
    setLotoChecked((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const allLotoChecked = lotoChecked.length === STANDARD_LOTO_CHECKLIST.length;

  const handleStartRepair = () => {
    const res = startRepairWorkOrder(order.id, startComment, lotoChecked);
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
    if (!acceptanceComment.trim()) {
      setGuardBanner('请人工填写本工单的实际试车验收意见，避免空白或误操作验收。');
      return;
    }
    const trialMetrics: TrialThermalMetrics = {};
    if (exhaustTempC.trim()) trialMetrics.exhaustTempC = Number(exhaustTempC);
    if (pmaxBar.trim()) trialMetrics.pmaxBar = Number(pmaxBar);
    if (pcompBar.trim()) trialMetrics.pcompBar = Number(pcompBar);
    if (scavengePressureBar.trim())
      trialMetrics.scavengePressureBar = Number(scavengePressureBar);
    if (lubeOilPressureBar.trim())
      trialMetrics.lubeOilPressureBar = Number(lubeOilPressureBar);
    if (lubeOilTempC.trim()) trialMetrics.lubeOilTempC = Number(lubeOilTempC);

    const consumedSpares = Object.entries(consumedQtyMap)
      .filter(([, qty]) => qty > 0)
      .map(([partCode, quantity]) => ({ partCode, quantity }));

    const res = acceptWorkOrder(
      order.id,
      hours,
      satisfactionScore > 0 ? satisfactionScore : undefined,
      acceptanceComment.trim(),
      {
        trialMetrics,
        acceptedBySignature:
          signatureText.trim() || `${currentUser.name} · ${currentUser.jobTitle}`,
        consumedSpares,
      }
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
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-2 sm:p-4 no-print"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wo-detail-title"
      >
        <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90dvh] overflow-hidden flex flex-col">
          {/* 顶栏 */}
          <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-navy-950 to-navy-800 text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h3 id="wo-detail-title" className="text-sm font-bold font-mono">
                {order.orderNo}
              </h3>
              {order.cylinderUnit && (
                <span className="px-2 py-0.5 rounded bg-white/15 border border-white/20 text-[11px] font-mono font-semibold text-cyan-200">
                  {order.cylinderUnit}
                </span>
              )}
              {order.assigneeId === currentUser.id && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500 text-white">
                  <UserCheck className="w-3 h-3" />
                  属于我 · 已指派给您
                </span>
              )}
              <StatusBadge status={order.status} />
              <FaultLevelBadge level={order.faultLevel} />
              <PriorityBadge priority={order.priority} />
              {order.rollbackCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-200 border border-rose-400/40">
                  <RotateCcw className="w-3 h-3" />
                  曾试车回退 {order.rollbackCount} 次
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="btn-print-workorder"
                onClick={handlePrintA4}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-semibold text-sky-100"
                title="打印标准 A4 纸质维修记录表"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">打印 A4</span>
              </button>
              {canEditOrder && !editMode && (
                <button
                  type="button"
                  data-testid="btn-edit-workorder"
                  onClick={openEditForm}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-semibold text-sky-100"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">编辑</span>
                </button>
              )}
              {canVoidOrder && (
                <button
                  type="button"
                  data-testid="btn-void-workorder"
                  onClick={() => setConfirmVoid((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-[11px] font-semibold text-rose-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">作废</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="text-slate-300 hover:text-white p-1"
                aria-label="关闭详情"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 内容滚动区 */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-5 text-xs min-w-0">
            {/* 作废删除二次确认条 */}
            {confirmVoid && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border-2 border-rose-300 p-3.5 flex flex-wrap items-center justify-between gap-3 text-rose-900"
              >
                <div className="font-semibold">
                  确认作废并永久删除工单 <span className="font-mono">{order.orderNo}</span>？删除后将同步更新看板 KPI。
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmVoid(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    data-testid="btn-confirm-void-workorder"
                    onClick={handleConfirmVoid}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700"
                  >
                    确认作废删除
                  </button>
                </div>
              </div>
            )}

            {/* 编辑工单表单面板 */}
            {editMode && (
              <form
                onSubmit={handleSaveEdit}
                className="rounded-xl border-2 border-amber-300 bg-amber-50/40 p-4 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                  <span className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Edit3 className="w-4 h-4 text-amber-600" />
                    编辑工单基础参数（{order.orderNo}）
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditMode(false)}
                    className="text-slate-500 hover:text-slate-800"
                  >
                    取消编辑
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      紧急程度
                    </label>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as Priority)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="一般">一般</option>
                      <option value="紧急">紧急</option>
                      <option value="特急">特急</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      缸号 / 单元位置
                    </label>
                    <select
                      value={editCylinder}
                      onChange={(e) => setEditCylinder(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">-- 未指定 --</option>
                      {cylinderOptions.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      主机运转小时 (RH)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editRunningHours}
                      onChange={(e) => setEditRunningHours(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      要求完成时间
                    </label>
                    <input
                      value={editPlanTime}
                      onChange={(e) => setEditPlanTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      报修人
                    </label>
                    <input
                      value={editReporter}
                      onChange={(e) => setEditReporter(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      备件提示
                    </label>
                    <input
                      value={editSpareHint}
                      onChange={(e) => setEditSpareHint(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    故障现象详细描述
                  </label>
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                <InspectionField value={editInspection} onChange={setEditInspection} />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditMode(false)}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    data-testid="btn-save-edit-workorder"
                    className="px-4 py-1.5 rounded-lg bg-navy-800 text-white font-semibold hover:bg-navy-700"
                  >
                    保存工单修改
                  </button>
                </div>
              </form>
            )}

            {/* 完整维修事件动态流程图 */}
            <div className="space-y-3">
              <WorkOrderFlowchart
                order={order}
                currentUser={currentUser}
                engines={state.engines}
                systems={state.systems}
                components={state.components}
                faults={state.faults}
                variant="full"
                onSelectStep={handleStepClick}
              />

              {guardBanner && (
                <div
                  role="alert"
                  className="rounded-lg bg-rose-50 border border-rose-300 px-3.5 py-2.5 flex items-start gap-2.5 text-rose-800"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div className="flex-1 leading-relaxed font-medium break-words [overflow-wrap:anywhere]">
                    {guardBanner}
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuardBanner(null)}
                    className="text-rose-400 hover:text-rose-700"
                    aria-label="关闭提示"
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
                <div className="min-w-0">
                  <div className="font-semibold">
                    试车不通过回退重修说明（累计回退 {order.rollbackCount} 次）
                  </div>
                  <p className="mt-0.5 leading-relaxed break-words [overflow-wrap:anywhere]">
                    {order.lastRollbackReason}
                  </p>
                </div>
              </div>
            )}

            {!editMode && <OrderKnowledge key={order.id} order={order} />}

            {/* 核心业务操作区 */}
            <div className="rounded-xl border-2 border-sky-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <h4 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-sky-600" />
                  当前阶段业务操作（{order.status}）
                </h4>
                <span className="text-[11px] text-slate-500">
                  当前操作账号：{currentUser.name}（{currentUser.roleLabel} /{' '}
                  {currentUser.skillLevel}）
                </span>
              </div>

              {/* 状态 1：待派单 */}
              {order.status === '待派单' && (
                <form onSubmit={handleDispatch} className="space-y-3">
                  <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-sky-900 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-sky-600" />
                      F4 按故障等级自动过滤规则已启用
                    </div>
                    <div>{dispatchPool.ruleSummary}</div>
                    <div className="text-[11px] text-sky-700 break-words">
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

                  {!canDispatch ? (
                    <div className="rounded-lg bg-slate-100 border border-slate-200 p-3 text-slate-600 flex items-center gap-2">
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      {getPermissionDenyReason(currentUser, 'dispatch_workorder')}
                    </div>
                  ) : (
                    <>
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
                            value={selectedAssigneeId}
                            onChange={(e) => setSelectedAssigneeId(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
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
                            value={dispatchComment}
                            onChange={(e) => setDispatchComment(e.target.value)}
                            placeholder="如：请领齐备件于明日上午登船抢修"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-navy-800 text-white hover:bg-navy-700"
                        >
                          确认派工（待派单 → 已派单）
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </form>
              )}

              {/* 状态 2：已派单 -> 开工前 ISM / LOTO 安全许可强制确认 + 改派入口 */}
              {order.status === '已派单' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>已派承修人：</span>
                      <strong className="text-navy-900">{order.assigneeName}</strong>
                      {order.assigneeSkillLevel && (
                        <SkillLevelBadge level={order.assigneeSkillLevel} />
                      )}
                      <span className="text-slate-400">
                        （派工时间：{order.dispatchedAt}）
                      </span>
                    </div>
                    {canDispatch && (
                      <button
                        type="button"
                        data-testid="btn-toggle-reassign"
                        onClick={() => setShowReassign((v) => !v)}
                        className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 text-[11px] font-semibold"
                      >
                        {showReassign ? '收起改派' : '改派承修人'}
                      </button>
                    )}
                  </div>

                  {showReassign && canDispatch && (
                    <form
                      onSubmit={handleReassign}
                      data-testid="reassign-form"
                      className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 space-y-2.5"
                    >
                      <div className="font-semibold text-sky-900">
                        改派承修人（换班 / 误派纠偏 · 记录完整审计日志）
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <select
                          aria-label="选择改派承修人"
                          value={reassignTargetId}
                          onChange={(e) => setReassignTargetId(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">-- 选择新承修人 --</option>
                          {dispatchPool.eligible
                            .filter((p) => p.id !== order.assigneeId)
                            .map((tech) => (
                              <option key={tech.id} value={tech.id}>
                                {tech.name}【{tech.skillLevel}·{tech.jobTitle}】
                              </option>
                            ))}
                        </select>
                        <input
                          value={reassignReason}
                          onChange={(e) => setReassignReason(e.target.value)}
                          placeholder="改派原因 *（如：原承修人交接班 / 误派）"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowReassign(false)}
                          className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-600"
                        >
                          取消
                        </button>
                        <button
                          type="submit"
                          data-testid="btn-confirm-reassign"
                          className="px-3.5 py-1 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-600"
                        >
                          确认改派
                        </button>
                      </div>
                    </form>
                  )}

                  {(!canStart || isNotAssignedOwner) && (
                    <div className="rounded-lg bg-slate-100 border border-slate-200 p-2.5 text-slate-600 flex items-center gap-2">
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      {!canStart
                        ? getPermissionDenyReason(currentUser, 'start_repair')
                        : `当前工单已派发给【${order.assigneeName}】，仅承修人本人或系统管理员可执行接单开工。`}
                    </div>
                  )}

                  {/* ISM / LOTO 挂牌上锁强制安全核查清单 */}
                  <div
                    data-testid="loto-checklist-box"
                    className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2"
                  >
                    <div className="font-bold text-amber-950 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                        ISM 开工前安全许可 / 挂牌上锁（LOTO）强制核查清单 *
                      </span>
                      <span className="font-mono text-[11px] text-amber-800">
                        已确认 {lotoChecked.length} / {STANDARD_LOTO_CHECKLIST.length}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {STANDARD_LOTO_CHECKLIST.map((item, idx) => {
                        const checked = lotoChecked.includes(item);
                        return (
                          <label
                            key={item}
                            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${
                              checked
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium'
                                : 'bg-white border-amber-200/80 text-slate-700 hover:bg-amber-50/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              data-testid={`loto-check-${idx}`}
                              disabled={!canStart || isNotAssignedOwner}
                              checked={checked}
                              onChange={() => toggleLotoItem(item)}
                              className="rounded border-slate-300 text-emerald-600"
                            />
                            <span>{item}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <input
                    disabled={!canStart || isNotAssignedOwner}
                    value={startComment}
                    onChange={(e) => setStartComment(e.target.value)}
                    placeholder="开工备注（选填）：如已抵达主机舱并完成吊缸工具准备"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-amber-700">
                      {allLotoChecked
                        ? '✓ 全部 3 项 LOTO 安全隔离已确认，准予开工'
                        : '须先勾选完成全部 3 项 LOTO 安全核查方可接单开工'}
                    </span>
                    <button
                      type="button"
                      data-testid="btn-start-repair"
                      disabled={!canStart || isNotAssignedOwner || !allLotoChecked}
                      onClick={handleStartRepair}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold ${
                        canStart && !isNotAssignedOwner && allLotoChecked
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

              {/* 状态 3：维修中 -> 完工提请试车（保留多轮返修记录与累计工时 + 改派入口） */}
              {order.status === '维修中' && (
                <div className="space-y-3">
                  {canDispatch && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">
                        当前承修人：<strong>{order.assigneeName}</strong>
                      </span>
                      <button
                        type="button"
                        data-testid="btn-toggle-reassign"
                        onClick={() => setShowReassign((v) => !v)}
                        className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 text-[11px] font-semibold"
                      >
                        {showReassign ? '收起改派' : '换班改派承修人'}
                      </button>
                    </div>
                  )}

                  {showReassign && canDispatch && (
                    <form
                      onSubmit={handleReassign}
                      data-testid="reassign-form"
                      className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 space-y-2.5"
                    >
                      <div className="font-semibold text-sky-900">
                        维修中换班改派承修人
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <select
                          aria-label="选择改派承修人"
                          value={reassignTargetId}
                          onChange={(e) => setReassignTargetId(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="">-- 选择接班承修人 --</option>
                          {dispatchPool.eligible
                            .filter((p) => p.id !== order.assigneeId)
                            .map((tech) => (
                              <option key={tech.id} value={tech.id}>
                                {tech.name}【{tech.skillLevel}·{tech.jobTitle}】
                              </option>
                            ))}
                        </select>
                        <input
                          value={reassignReason}
                          onChange={(e) => setReassignReason(e.target.value)}
                          placeholder="改派原因 *（如：班组换班交接）"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowReassign(false)}
                          className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-600"
                        >
                          取消
                        </button>
                        <button
                          type="submit"
                          data-testid="btn-confirm-reassign"
                          className="px-3.5 py-1 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-600"
                        >
                          确认改派
                        </button>
                      </div>
                    </form>
                  )}

                  {priorRounds.length > 0 && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-1.5 text-[11px] text-indigo-950">
                      <div className="font-bold flex items-center justify-between">
                        <span>
                          历史维修轮次档案（前 {priorRounds.length} 轮累计{' '}
                          {priorTotalHours} h，本轮工时将自动累加）
                        </span>
                        <span className="font-mono text-indigo-700">
                          预计提交后总计：
                          {(
                            priorTotalHours +
                            (Number(repairHours) > 0 ? Number(repairHours) : 0)
                          ).toFixed(1)}{' '}
                          h
                        </span>
                      </div>
                      {priorRounds.map((r) => (
                        <div
                          key={r.round}
                          className="bg-white/80 rounded px-2.5 py-1.5 border border-indigo-100 break-words"
                        >
                          <strong>
                            第 {r.round} 轮（{r.hours}h · {r.operatorName} ·{' '}
                            {r.recordedAt}）：
                          </strong>
                          {r.record}
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleSubmitTest} className="space-y-3">
                    {(!canSubmitTest || isNotAssignedOwner) && (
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
                          {priorRounds.length > 0
                            ? `第 ${priorRounds.length + 1} 轮返修过程记录与整改说明 *`
                            : '维修过程记录与换件说明 *'}
                        </label>
                        <textarea
                          id="repair-record"
                          rows={2}
                          disabled={!canSubmitTest || isNotAssignedOwner}
                          value={repairRecord}
                          onChange={(e) => setRepairRecord(e.target.value)}
                          placeholder="记录本轮拆检发现、更换备件编号及复装静态校验数据..."
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="repair-hours"
                          className="block font-semibold text-slate-700 mb-1"
                        >
                          {priorRounds.length > 0
                            ? '本轮新增工时 (h) *'
                            : '本轮实际工时 (h) *'}
                        </label>
                        <input
                          id="repair-hours"
                          type="number"
                          step="0.5"
                          min="0.5"
                          disabled={!canSubmitTest || isNotAssignedOwner}
                          value={repairHours}
                          onChange={(e) => setRepairHours(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={!canSubmitTest || isNotAssignedOwner}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold ${
                          canSubmitTest && !isNotAssignedOwner
                            ? 'bg-purple-700 text-white hover:bg-purple-600'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        完工提请试车（维修中 → 试车中）
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* 状态 4：试车中 -> 职责分离 + 结构化热工参数 + 备件联动扣减 + 电子签字 */}
              {order.status === '试车中' && (
                <div className="space-y-4">
                  {!canAccept && (
                    <div className="rounded-lg bg-slate-100 border border-slate-200 p-2.5 text-slate-600 flex items-center gap-2">
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      {getPermissionDenyReason(currentUser, 'accept_workorder')}
                    </div>
                  )}

                  {canAccept && isSelfAcceptance && (
                    <div
                      role="alert"
                      data-testid="self-acceptance-blocked-banner"
                      className="rounded-xl bg-amber-50 border-2 border-amber-300 p-3 flex items-start gap-2.5 text-amber-950"
                    >
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <strong>职责分离防“自修自验”拦截已触发：</strong>
                        本工单承修人为【{order.assigneeName}（本人）】，为符合船舶 ISM 质量复核规范，禁止自行验收本人承修工单，请由其他维修主管或轮机长审核签验！
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* 分支 A：试车通过验收 */}
                    <form
                      onSubmit={handleAccept}
                      className="lg:col-span-7 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-3"
                    >
                      <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        分支 A：试车合格 · 热工参数归档与电子签验
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="accept-hours"
                            className="block font-medium text-slate-700 mb-1"
                          >
                            累计核定修复时长 (h) *
                          </label>
                          <input
                            id="accept-hours"
                            type="number"
                            step="0.5"
                            min="0.5"
                            disabled={!canAccept || isSelfAcceptance}
                            value={acceptHours}
                            onChange={(e) => setAcceptHours(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                          />
                          {priorTotalHours > 0 &&
                            Number(acceptHours) > 0 &&
                            Number(acceptHours) < priorTotalHours && (
                              <div className="text-[10px] text-amber-700 mt-0.5">
                                提示：低于历轮累计申报工时（{priorTotalHours}h），请核对是否漏计返修工时
                              </div>
                            )}
                        </div>
                        <div>
                          <label className="block font-medium text-slate-700 mb-1">
                            客户/船方满意度评分（选填 · 初始留空）
                          </label>
                          <div className="flex items-center gap-1 py-1 flex-wrap">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                data-testid={`accept-star-${star}`}
                                disabled={!canAccept || isSelfAcceptance}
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
                              {satisfactionScore > 0
                                ? `${satisfactionScore} 分`
                                : '未评价'}
                            </span>
                            {satisfactionScore > 0 &&
                              canAccept &&
                              !isSelfAcceptance && (
                                <button
                                  type="button"
                                  onClick={() => setSatisfactionScore(0)}
                                  className="text-[10px] text-slate-400 hover:text-slate-700 underline ml-1"
                                >
                                  清除
                                </button>
                              )}
                          </div>
                        </div>
                      </div>

                      {/* 结构化热工试车实测参数 */}
                      <div className="rounded-lg bg-white/90 border border-emerald-200/80 p-2.5 space-y-2">
                        <div className="text-[11px] font-bold text-navy-900 flex items-center gap-1">
                          <Thermometer className="w-3.5 h-3.5 text-emerald-600" />
                          试车热工实测参数记录（选填 · 自动归档至 A4 纸质验收表）
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          <input
                            type="number"
                            step="1"
                            min="0"
                            disabled={!canAccept || isSelfAcceptance}
                            value={exhaustTempC}
                            onChange={(e) => setExhaustTempC(e.target.value)}
                            placeholder="排温 °C (如350)"
                            className="px-2 py-1 border border-slate-200 rounded font-mono disabled:bg-slate-100"
                          />
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            disabled={!canAccept || isSelfAcceptance}
                            value={pmaxBar}
                            onChange={(e) => setPmaxBar(e.target.value)}
                            placeholder="Pmax bar (如170)"
                            className="px-2 py-1 border border-slate-200 rounded font-mono disabled:bg-slate-100"
                          />
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            disabled={!canAccept || isSelfAcceptance}
                            value={pcompBar}
                            onChange={(e) => setPcompBar(e.target.value)}
                            placeholder="Pcomp bar (如135)"
                            className="px-2 py-1 border border-slate-200 rounded font-mono disabled:bg-slate-100"
                          />
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            disabled={!canAccept || isSelfAcceptance}
                            value={scavengePressureBar}
                            onChange={(e) => setScavengePressureBar(e.target.value)}
                            placeholder="扫气压 bar"
                            className="px-2 py-1 border border-slate-200 rounded font-mono disabled:bg-slate-100"
                          />
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            disabled={!canAccept || isSelfAcceptance}
                            value={lubeOilPressureBar}
                            onChange={(e) => setLubeOilPressureBar(e.target.value)}
                            placeholder="滑油压 bar"
                            className="px-2 py-1 border border-slate-200 rounded font-mono disabled:bg-slate-100"
                          />
                          <input
                            type="number"
                            step="1"
                            min="0"
                            disabled={!canAccept || isSelfAcceptance}
                            value={lubeOilTempC}
                            onChange={(e) => setLubeOilTempC(e.target.value)}
                            placeholder="滑油温 °C"
                            className="px-2 py-1 border border-slate-200 rounded font-mono disabled:bg-slate-100"
                          />
                        </div>
                      </div>

                      {/* 实际领用备件扣减联动 */}
                      {order.spareParts && order.spareParts.length > 0 && (
                        <div className="rounded-lg bg-white/90 border border-sky-200/80 p-2.5 space-y-1.5">
                          <div className="text-[11px] font-bold text-sky-900 flex items-center gap-1">
                            <Package className="w-3.5 h-3.5 text-sky-600" />
                            实际消耗备件核销（验收通过后自动扣减备件库库存）
                          </div>
                          {order.spareParts.map((sp) => {
                            const catItem = state.spareCatalog.find(
                              (c) => c.partCode === sp.partCode
                            );
                            return (
                              <div
                                key={sp.partCode}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="text-slate-700 truncate">
                                  {sp.partName} ({sp.partCode})
                                  {catItem ? (
                                    <span className="text-slate-400 ml-1">
                                      当前库存 {catItem.stockQuantity}{' '}
                                      {catItem.unit}
                                    </span>
                                  ) : (
                                    <span className="ml-1 px-1 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                                      待核实（台账外编码）
                                    </span>
                                  )}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-slate-500">实耗:</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    disabled={!canAccept || isSelfAcceptance}
                                    value={consumedQtyMap[sp.partCode] ?? sp.quantity}
                                    onChange={(e) =>
                                      setConsumedQtyMap((prev) => ({
                                        ...prev,
                                        [sp.partCode]: Math.max(
                                          0,
                                          Number(e.target.value) || 0
                                        ),
                                      }))
                                    }
                                    className="w-14 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-center bg-white"
                                  />
                                  <span>{sp.unit}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-medium text-slate-700 mb-1">
                            轮机长 / 主管电子签验人 *
                          </label>
                          <input
                            disabled={!canAccept || isSelfAcceptance}
                            value={signatureText}
                            onChange={(e) => setSignatureText(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="acceptance-comment-input"
                            className="block font-medium text-slate-700 mb-1"
                          >
                            试车验收意见 *（逐单核实填写）
                          </label>
                          <input
                            id="acceptance-comment-input"
                            data-testid="input-acceptance-comment"
                            disabled={!canAccept || isSelfAcceptance}
                            value={acceptanceComment}
                            onChange={(e) => setAcceptanceComment(e.target.value)}
                            placeholder="如：负荷试车各缸排温与滑油压达标，同意验收闭环"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        data-testid="btn-confirm-accept-wo"
                        disabled={!canAccept || isSelfAcceptance}
                        className={`w-full py-2 rounded-lg font-semibold ${
                          canAccept && !isSelfAcceptance
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        确认试车通过并电子签验（试车中 → 已验收）
                      </button>
                    </form>

                    {/* 分支 B：试车不通过回退维修中 */}
                    <form
                      onSubmit={handleRejectTest}
                      className="lg:col-span-5 rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-3 flex flex-col justify-between"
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
                            rows={6}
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
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-3 text-emerald-950">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="text-emerald-700 text-[11px]">最终核定修复时长</div>
                      <div className="text-lg font-bold font-mono mt-0.5">
                        {order.repairHours ?? 0} 小时
                      </div>
                    </div>
                    <div>
                      <div className="text-emerald-700 text-[11px]">船方/客户满意度</div>
                      <div className="text-lg font-bold font-mono mt-0.5">
                        {order.satisfactionScore
                          ? `${order.satisfactionScore} / 5.0 分`
                          : '未评价'}
                      </div>
                    </div>
                    <div>
                      <div className="text-emerald-700 text-[11px]">验收闭环时间</div>
                      <div className="font-semibold font-mono mt-1">{order.acceptedAt}</div>
                    </div>
                  </div>
                  {order.trialMetrics &&
                    Object.keys(order.trialMetrics).length > 0 && (
                      <div className="rounded-lg bg-white/85 border border-emerald-200/80 p-2.5 flex flex-wrap gap-3 text-[11px]">
                        <span className="font-bold text-emerald-900 flex items-center gap-1">
                          <Thermometer className="w-3.5 h-3.5 text-emerald-600" />
                          试车热工参数：
                        </span>
                        {order.trialMetrics.exhaustTempC !== undefined && (
                          <span>排温 <strong>{order.trialMetrics.exhaustTempC}°C</strong></span>
                        )}
                        {order.trialMetrics.pmaxBar !== undefined && (
                          <span>Pmax <strong>{order.trialMetrics.pmaxBar} bar</strong></span>
                        )}
                        {order.trialMetrics.pcompBar !== undefined && (
                          <span>Pcomp <strong>{order.trialMetrics.pcompBar} bar</strong></span>
                        )}
                        {order.trialMetrics.scavengePressureBar !== undefined && (
                          <span>扫气压 <strong>{order.trialMetrics.scavengePressureBar} bar</strong></span>
                        )}
                        {order.trialMetrics.lubeOilPressureBar !== undefined && (
                          <span>滑油压 <strong>{order.trialMetrics.lubeOilPressureBar} bar</strong></span>
                        )}
                        {order.trialMetrics.lubeOilTempC !== undefined && (
                          <span>滑油温 <strong>{order.trialMetrics.lubeOilTempC}°C</strong></span>
                        )}
                      </div>
                    )}
                  <div className="border-t border-emerald-200 pt-2 space-y-1 break-words [overflow-wrap:anywhere]">
                    <div>
                      <span className="font-semibold">验收结论：</span>
                      {order.acceptanceComment || '验收合格闭环'}
                    </div>
                    {order.acceptedBySignature && (
                      <div className="text-[11px] text-emerald-800 font-semibold">
                        电子签验归档：{order.acceptedBySignature}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 工单完整档案（所有长文本严格强制换行，防撑破弹窗） */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2.5 min-w-0">
                <h4 className="font-bold text-slate-800">设备定位与故障信息</h4>
                <dl className="grid grid-cols-3 gap-y-2 text-xs">
                  <dt className="text-slate-400">整机型号</dt>
                  <dd className="col-span-2 font-semibold text-slate-800 break-words">
                    {engine?.name || order.engineId}
                  </dd>
                  <dt className="text-slate-400">一级系统</dt>
                  <dd className="col-span-2 text-slate-700 break-words">
                    {system?.name || order.systemId}
                  </dd>
                  <dt className="text-slate-400">二级部件</dt>
                  <dd className="col-span-2 text-slate-700 break-words">
                    {component?.name || order.componentId}
                  </dd>
                  <dt className="text-slate-400">缸号 / 单元</dt>
                  <dd className="col-span-2 font-mono font-semibold text-sky-800">
                    {order.cylinderUnit || '全机通用'}
                  </dd>
                  <dt className="text-slate-400">运转小时 (RH)</dt>
                  <dd className="col-span-2 font-mono text-slate-700 flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-sky-600" />
                    {order.engineRunningHours ?? engine?.runningHours ?? '--'} h
                  </dd>
                  <dt className="text-slate-400">标准故障</dt>
                  <dd className="col-span-2 font-semibold text-navy-800 break-words">
                    {fault?.faultName || order.faultId}
                  </dd>
                  <dt className="text-slate-400">报修人/班组</dt>
                  <dd className="col-span-2 text-slate-700 break-words">
                    {order.reportedBy}
                  </dd>
                  <dt className="text-slate-400">要求完成时间</dt>
                  <dd className="col-span-2 font-mono text-slate-700">
                    {order.planCompleteTime}
                  </dd>
                  <dt className="text-slate-400">当前承修人</dt>
                  <dd className="col-span-2 text-slate-800 font-medium">
                    {order.assigneeName ? (
                      <span className="inline-flex items-center gap-1.5 flex-wrap">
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

              <div className="rounded-xl border border-slate-200 p-4 space-y-2.5 min-w-0">
                <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-sky-600" />
                  故障工况详述、备件提示与安全核验
                </h4>
                <div className="bg-slate-50 rounded-lg p-2.5 text-slate-700 leading-relaxed break-words [overflow-wrap:anywhere]">
                  {order.faultDescription}
                  {order.inspection && <span className="block whitespace-pre-line mt-1">现场检测　{order.inspection}</span>}
                </div>
                <div className="bg-sky-50/70 border border-sky-100 rounded-lg p-2.5">
                  <div className="text-[11px] font-semibold text-sky-900">
                    建议领用备件提示
                  </div>
                  <div className="text-slate-700 mt-0.5 break-words [overflow-wrap:anywhere]">
                    {order.sparePartsHint}
                  </div>
                </div>
                {order.lotoChecklist && order.lotoChecklist.length > 0 && (
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-2.5 space-y-1">
                    <div className="text-[11px] font-semibold text-emerald-900 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      已确认 ISM 开工安全许可 / LOTO 核查（{order.lotoChecklist.length} 项）
                    </div>
                    <ul className="text-[11px] text-emerald-800 space-y-0.5">
                      {order.lotoChecklist.map((item) => (
                        <li key={item}>✓ {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {order.repairRecord && (
                  <div className="bg-indigo-50/60 border border-indigo-100 rounded-lg p-2.5">
                    <div className="text-[11px] font-semibold text-indigo-900">
                      现场维修过程记录
                    </div>
                    <div className="text-slate-700 mt-0.5 break-words [overflow-wrap:anywhere]">
                      {order.repairRecord}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 状态流转审计日志时间线 */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3 min-w-0">
              <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                <History className="w-4 h-4 text-navy-700" />
                全流程状态流转审计日志 ({order.logs.length})
              </h4>
              <ol className="relative border-l-2 border-slate-200 ml-2 space-y-3.5">
                {order.logs.map((log) => (
                  <li key={log.id} className="ml-4 min-w-0">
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
                    <p className="text-slate-600 mt-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                      {log.comment}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== 标准 A4 船用柴油机纸质维修记录与验收签字表（仅打印可见） ==================== */}
      <div className="print-only print-workorder-sheet">
        <div className="border-b-2 border-black pb-3 mb-4 flex items-end justify-between">
          <div>
            <div className="text-lg font-bold tracking-wide">
              船用柴油机维修工单与试车验收记录表 (ISM / PMS)
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              Marine Diesel Engine Maintenance Work Order &amp; Sea Trial Acceptance Record
            </div>
          </div>
          <div className="text-right font-mono text-xs">
            <div>工单编号：{order.orderNo}</div>
            <div>当前状态：{order.status}</div>
          </div>
        </div>

        <table className="w-full border-collapse border border-black text-xs mb-4">
          <tbody>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold w-28">所属船舶</td>
              <td className="border border-black p-2">{engine?.vesselName || '--'}</td>
              <td className="border border-black p-2 bg-slate-100 font-bold w-28">整机型号</td>
              <td className="border border-black p-2">{engine?.name || order.engineId}</td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">系统 / 部件</td>
              <td className="border border-black p-2">
                {system?.name} → {component?.name}
              </td>
              <td className="border border-black p-2 bg-slate-100 font-bold">缸号 / 运行小时</td>
              <td className="border border-black p-2 font-mono">
                {order.cylinderUnit || '全机通用'} ｜ RH {order.engineRunningHours ?? engine?.runningHours ?? '--'} h
              </td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">故障条目 / 等级</td>
              <td className="border border-black p-2">
                {fault?.faultName || order.faultId}（{order.faultLevel}故障 · {order.priority}）
              </td>
              <td className="border border-black p-2 bg-slate-100 font-bold">报修人 / 限期</td>
              <td className="border border-black p-2">
                {order.reportedBy} ｜ 限 {order.planCompleteTime}
              </td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">承修工程师</td>
              <td className="border border-black p-2">
                {order.assigneeName ? `${order.assigneeName}（${order.assigneeSkillLevel}）` : '待派工'}
              </td>
              <td className="border border-black p-2 bg-slate-100 font-bold">备件清单</td>
              <td className="border border-black p-2">{order.sparePartsHint}</td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">故障现象详述</td>
              <td colSpan={3} className="border border-black p-2">
                {order.faultDescription}
                {order.inspection && <div className="whitespace-pre-line mt-1">现场检测　{order.inspection}</div>}
              </td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">LOTO 安全许可</td>
              <td colSpan={3} className="border border-black p-2">
                {order.lotoChecklist && order.lotoChecklist.length > 0
                  ? order.lotoChecklist.map((i) => `☑ ${i}`).join('； ')
                  : '☐ 盘车机合上挂牌  ☐ 起动空气隔离泄压  ☐ 燃油/滑油/冷却水隔离'}
              </td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">维修工艺记录</td>
              <td colSpan={3} className="border border-black p-2">
                {order.repairRecord || '待现场填报'}
              </td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">试车热工参数</td>
              <td colSpan={3} className="border border-black p-2 font-mono">
                {order.trialMetrics
                  ? `排温: ${order.trialMetrics.exhaustTempC ?? '--'}°C | Pmax: ${order.trialMetrics.pmaxBar ?? '--'} bar | Pcomp: ${order.trialMetrics.pcompBar ?? '--'} bar | 扫气压: ${order.trialMetrics.scavengePressureBar ?? '--'} bar | 滑油压: ${order.trialMetrics.lubeOilPressureBar ?? '--'} bar | 滑油温: ${order.trialMetrics.lubeOilTempC ?? '--'}°C`
                  : '排温: _____°C | Pmax: _____ bar | Pcomp: _____ bar | 扫气压: _____ bar | 滑油压: _____ bar'}
              </td>
            </tr>
            <tr>
              <td className="border border-black p-2 bg-slate-100 font-bold">验收意见与评分</td>
              <td colSpan={3} className="border border-black p-2">
                {order.acceptanceComment || '待验收'}（实际工时：{order.repairHours ?? '___'} h ｜ 满意度：{order.satisfactionScore ?? '___'} / 5 分）
              </td>
            </tr>
          </tbody>
        </table>

        <div className="grid grid-cols-3 gap-4 mt-6 pt-3 text-xs print-break-inside-avoid">
          <div className="border border-black p-3 space-y-4">
            <div className="font-bold">承修工程师签字：</div>
            <div>{order.assigneeName || '________________'}</div>
            <div className="text-[10px] text-slate-500">日期：{order.submittedForTestAt || '____-__-__'}</div>
          </div>
          <div className="border border-black p-3 space-y-4">
            <div className="font-bold">机务主管 / 大管轮 (2/E) 复核：</div>
            <div>{order.acceptedBySignature || '________________'}</div>
            <div className="text-[10px] text-slate-500">日期：{order.acceptedAt || '____-__-__'}</div>
          </div>
          <div className="border border-black p-3 space-y-4">
            <div className="font-bold">轮机长 (C/E) 批准归档：</div>
            <div>________________</div>
            <div className="text-[10px] text-slate-500">日期：____-__-__</div>
          </div>
        </div>
      </div>
    </>
  );
};
