import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Gauge, Package, ShieldCheck, X } from 'lucide-react';
import { useApp, type QuickCreateDraft } from '../context/AppContext';
import type { Priority } from '../types';
import { FaultLevelBadge } from './Badges';
import { formatSparePartsText } from '../utils/csvHelper';
import {
  generateNextWorkOrderNo,
  getCylinderUnitOptions,
  validatePlanCompleteTime,
} from '../utils/stateMachine';
import { hasPermission } from '../utils/rbac';
import { SimilarCaseRecommendationPanel } from './SimilarCaseRecommendationPanel';
import { InspectionField, RepairPlanPanel } from './RepairPlanPanel';
import { generateRepairPlan } from '../utils/repairKnowledge';
import type { FaultDefinition } from '../types';
import type { SimilarWorkOrderMatch } from '../utils/similarCaseEngine';

interface Props {
  open: boolean;
  initialDraft?: QuickCreateDraft | null;
  onClose: () => void;
}

export const CreateWorkOrderModal: React.FC<Props> = ({
  open,
  initialDraft,
  onClose,
}) => {
  const { state, currentUser, createWorkOrder } = useApp();
  const canCreateOrder = hasPermission(currentUser, 'create_workorder');

  const [engineId, setEngineId] = useState('');
  const [systemId, setSystemId] = useState('');
  const [componentId, setComponentId] = useState('');
  const [cylinderUnit, setCylinderUnit] = useState('');
  const [engineRunningHours, setEngineRunningHours] = useState('');
  const [faultId, setFaultId] = useState('');
  const [sparePartsHint, setSparePartsHint] = useState('');
  const [faultDescription, setFaultDescription] = useState('');
  const [inspection, setInspection] = useState('');
  const [priority, setPriority] = useState<Priority>('紧急');
  const [reportedBy, setReportedBy] = useState('');
  const [planCompleteTime, setPlanCompleteTime] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const lastAutoDescRef = useRef<string>('');
  const [pendingDescReplace, setPendingDescReplace] = useState<{
    faultName: string;
    nextDesc: string;
  } | null>(null);

  // Esc 快捷键关闭 + 锁定背景滚动 + 关闭后焦点归位
  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  // 打开弹窗时初始化默认值或快捷草稿
  useEffect(() => {
    if (!open) return;
    setErrors({});
    const initEngineId = initialDraft?.engineId || '';
    const initSysId = initialDraft?.systemId || '';
    const initCompId = initialDraft?.componentId || '';
    setEngineId(initEngineId);
    setSystemId(initSysId);
    setComponentId(initCompId);
    setFaultId(initialDraft?.faultId || '');
    setInspection(initialDraft?.inspection || '');
    setPriority('紧急');
    setReportedBy(`${currentUser.department} - ${currentUser.name}`);

    const eng = state.engines.find((e) => e.id === initEngineId);
    const sys = state.systems.find((s) => s.id === initSysId);
    const cmp = state.components.find((c) => c.id === initCompId);
    setEngineRunningHours(eng ? String(eng.runningHours) : '');
    const defaultUnits = getCylinderUnitOptions(eng, sys?.name, cmp?.name);
    setCylinderUnit(initEngineId ? defaultUnits[0] || '#1 缸' : '');

    const tomorrow = new Date(Date.now() + 48 * 3600 * 1000);
    const defaultPlan = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')} 18:00`;
    setPlanCompleteTime(defaultPlan);

    setPendingDescReplace(null);
    if (initialDraft?.faultId) {
      const flt = state.faults.find((f) => f.id === initialDraft.faultId);
      setSparePartsHint(flt ? formatSparePartsText(flt.spareParts) : '');
      const autoDesc = flt?.symptomSummary || '';
      setFaultDescription(initialDraft.faultDescription || autoDesc);
      lastAutoDescRef.current = autoDesc;
    } else {
      setSparePartsHint('');
      setFaultDescription('');
      lastAutoDescRef.current = '';
    }
    // 仅在弹窗打开或草稿变更时初始化表单，避免实时同步冲掉用户输入
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDraft]);

  const selectedEngine = useMemo(
    () => state.engines.find((e) => e.id === engineId),
    [state.engines, engineId]
  );

  const systems = useMemo(
    () => state.systems.filter((s) => s.engineId === engineId),
    [state.systems, engineId]
  );

  const selectedSystem = useMemo(
    () => state.systems.find((s) => s.id === systemId),
    [state.systems, systemId]
  );

  const components = useMemo(
    () => state.components.filter((c) => c.systemId === systemId),
    [state.components, systemId]
  );

  const selectedComponent = useMemo(
    () => state.components.find((c) => c.id === componentId),
    [state.components, componentId]
  );

  const cylinderOptions = useMemo(
    () =>
      getCylinderUnitOptions(
        selectedEngine,
        selectedSystem?.name,
        selectedComponent?.name
      ),
    [selectedEngine, selectedSystem?.name, selectedComponent?.name]
  );

  const faults = useMemo(
    () => state.faults.filter((f) => f.componentId === componentId),
    [state.faults, componentId]
  );

  const matchedFault = useMemo(
    () => state.faults.find((f) => f.id === faultId) || null,
    [state.faults, faultId]
  );

  // 预览工单编号与后端/Context 落库编号 100% 同源一致
  const previewOrderNo = useMemo(
    () => generateNextWorkOrderNo(state.workOrders),
    [state.workOrders]
  );

  if (!open || !canCreateOrder) return null;

  const plan = matchedFault && generateRepairPlan(state, currentUser, {
    engineId, systemId, componentId, faultId, cylinderUnit, faultDescription, inspection,
  });

  const handleEngineChange = (val: string) => {
    setInspection('');
    setEngineId(val);
    setSystemId('');
    setComponentId('');
    setFaultId('');
    setSparePartsHint('');
    const eng = state.engines.find((e) => e.id === val);
    setEngineRunningHours(eng ? String(eng.runningHours) : '');
    const opts = getCylinderUnitOptions(eng);
    setCylinderUnit(val ? opts[0] || '#1 缸' : '');
    setErrors((prev) => ({ ...prev, engineId: '', engineRunningHours: '' }));
  };

  const handleSystemChange = (val: string) => {
    setInspection('');
    setSystemId(val);
    setComponentId('');
    setFaultId('');
    setSparePartsHint('');
    const sys = state.systems.find((s) => s.id === val);
    const opts = getCylinderUnitOptions(selectedEngine, sys?.name);
    setCylinderUnit(opts[0] || '#1 缸');
    setErrors((prev) => ({ ...prev, systemId: '' }));
  };

  const handleComponentChange = (val: string) => {
    setInspection('');
    setComponentId(val);
    setFaultId('');
    setSparePartsHint('');
    const cmp = state.components.find((c) => c.id === val);
    const opts = getCylinderUnitOptions(
      selectedEngine,
      selectedSystem?.name,
      cmp?.name
    );
    setCylinderUnit(opts[0] || '#1 缸');
    setErrors((prev) => ({ ...prev, componentId: '' }));
  };

  const handleFaultChange = (val: string) => {
    setFaultId(val);
    const flt = state.faults.find((f) => f.id === val);
    if (flt) {
      setSparePartsHint(formatSparePartsText(flt.spareParts));
      const trimmedCurrent = faultDescription.trim();
      // 若当前描述为空，或等于上次系统自动填充的描述，则自动跟随新故障切换，彻底避免残留上一条故障描述
      if (!trimmedCurrent || trimmedCurrent === lastAutoDescRef.current.trim()) {
        setFaultDescription(flt.symptomSummary);
        lastAutoDescRef.current = flt.symptomSummary;
        setPendingDescReplace(null);
      } else {
        // 用户已手工改写描述：弹出不侵入提示询问是否替换为新故障描述
        setPendingDescReplace({
          faultName: flt.faultName,
          nextDesc: flt.symptomSummary,
        });
      }
    } else {
      setSparePartsHint('');
      setPendingDescReplace(null);
    }
    setErrors((prev) => ({ ...prev, faultId: '' }));
  };

  // F3 必填项与业务边界严格校验（含完成时限不早于当前时间、运行小时非负）
  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (!engineId) nextErrors.engineId = '请选择整机型号（第1级）';
    if (!systemId) nextErrors.systemId = '请选择一级系统（第2级）';
    if (!componentId) nextErrors.componentId = '请选择二级部件（第3级）';
    if (!faultId) nextErrors.faultId = '请选择标准故障条目（第4级）';
    if (engineRunningHours.trim()) {
      const rh = Number(engineRunningHours);
      if (Number.isNaN(rh) || rh < 0) {
        nextErrors.engineRunningHours = '主机当前运转小时数必须为非负数';
      }
    }
    if (!faultDescription.trim() || faultDescription.trim().length < 5) {
      nextErrors.faultDescription = '请填写不少于5字的故障现象详细描述与工况参数';
    }
    if (!reportedBy.trim()) nextErrors.reportedBy = '请填写报修人或报修班组';
    const timeCheck = validatePlanCompleteTime(planCompleteTime);
    if (!timeCheck.valid) {
      nextErrors.planCompleteTime =
        timeCheck.reason || '要求完成时间不可早于当前时间';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const rhVal = engineRunningHours.trim()
      ? Number(engineRunningHours)
      : undefined;
    const res = createWorkOrder({
      engineId,
      systemId,
      componentId,
      cylinderUnit: cylinderUnit.trim() || undefined,
      engineRunningHours: rhVal,
      faultId,
      sparePartsHint,
      faultDescription,
      inspection,
      priority,
      reportedBy,
      planCompleteTime,
    });
    if (res.ok) {
      onClose();
    } else {
      setErrors((prev) => ({ ...prev, submit: res.message }));
    }
  };

  const handleAdoptFault = (flt: FaultDefinition) => {
    if (flt.componentId !== componentId || flt.engineId !== engineId) setInspection('');
    setEngineId(flt.engineId);
    setSystemId(flt.systemId);
    setComponentId(flt.componentId);
    setFaultId(flt.id);
    setSparePartsHint(formatSparePartsText(flt.spareParts));
    const eng = state.engines.find((e) => e.id === flt.engineId);
    const sys = state.systems.find((s) => s.id === flt.systemId);
    const cmp = state.components.find((c) => c.id === flt.componentId);
    if (eng) setEngineRunningHours(String(eng.runningHours));
    const opts = getCylinderUnitOptions(eng, sys?.name, cmp?.name);
    if (!opts.includes(cylinderUnit)) setCylinderUnit(opts[0] || '#1 缸');
    if (!faultDescription.trim() || faultDescription === lastAutoDescRef.current) {
      setFaultDescription(flt.symptomSummary);
      lastAutoDescRef.current = flt.symptomSummary;
    }
    setErrors((prev) => ({
      ...prev,
      engineId: '',
      systemId: '',
      componentId: '',
      faultId: '',
    }));
  };

  const handleAdoptHistoricalCase = (match: SimilarWorkOrderMatch) => {
    const wo = match.order;
    const flt = state.faults.find((f) => f.id === wo.faultId);
    if (flt) {
      handleAdoptFault(flt);
    } else {
      setEngineId(wo.engineId);
      setSystemId(wo.systemId);
      setComponentId(wo.componentId);
    }
    if (wo.cylinderUnit) setCylinderUnit(wo.cylinderUnit);
    if (wo.sparePartsHint) setSparePartsHint(wo.sparePartsHint);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-2 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-wo-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-w-[calc(100vw-1rem)] overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-navy-950 to-navy-800 text-white flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <h3 id="create-wo-title" className="text-sm font-bold truncate">
              新增船用柴油机维修工单
            </h3>
            <p className="text-[11px] text-sky-200 mt-0.5 truncate">
              选择标准故障后自动提炼维修知识，提交时随工单保存修理方案草案
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 shrink-0"
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto flex-1 min-h-0">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 p-4 sm:p-5 space-y-4 text-xs overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200"
        >
          {errors.submit && (
            <div
              role="alert"
              className="rounded-lg bg-rose-50 border border-rose-300 px-3 py-2 text-rose-700 font-medium"
            >
              {errors.submit}
            </div>
          )}

          {/* 字段1 & 字段9：工单编号 + 紧急程度 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                1. 工单编号（与落库编号严格一致）
              </label>
              <input
                readOnly
                data-testid="preview-order-no"
                value={previewOrderNo}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-mono font-semibold text-navy-800"
              />
            </div>
            <div>
              <label
                htmlFor="wo-priority"
                className="block font-semibold text-slate-700 mb-1"
              >
                9. 紧急程度 <span className="text-rose-500">*</span>
              </label>
              <select
                id="wo-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="一般">一般（计划性排故/保养）</option>
                <option value="紧急">紧急（影响工况需尽快处理）</option>
                <option value="特急">特急（停机/主推进受限立即抢修）</option>
              </select>
            </div>
          </div>

          {/* 字段2~5：四级联动区域 + 缸号/单元号 + 主机运行小时 */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="font-semibold text-navy-900 flex flex-wrap items-center justify-between gap-2">
              <span>设备定位与标准故障四级联动（字段 2 ~ 5）</span>
              <span className="text-[11px] font-normal text-slate-500">
                逐级过滤，精确到缸号 / 单元号
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="wo-engine"
                  className="block font-medium text-slate-700 mb-1"
                >
                  2. 整机型号 <span className="text-rose-500">*</span>
                </label>
                <select
                  id="wo-engine"
                  value={engineId}
                  onChange={(e) => handleEngineChange(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg bg-white border ${
                    errors.engineId
                      ? 'border-rose-500 ring-1 ring-rose-500/30'
                      : 'border-slate-300'
                  }`}
                >
                  <option value="">-- 请选择整机型号 --</option>
                  {state.engines.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}（{e.vesselName}）
                    </option>
                  ))}
                </select>
                {errors.engineId && (
                  <p className="text-rose-600 mt-1">{errors.engineId}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="wo-system"
                  className="block font-medium text-slate-700 mb-1"
                >
                  3. 一级系统 <span className="text-rose-500">*</span>
                </label>
                <select
                  id="wo-system"
                  disabled={!engineId}
                  value={systemId}
                  onChange={(e) => handleSystemChange(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg bg-white border disabled:bg-slate-100 disabled:text-slate-400 ${
                    errors.systemId
                      ? 'border-rose-500 ring-1 ring-rose-500/30'
                      : 'border-slate-300'
                  }`}
                >
                  <option value="">
                    {engineId ? '-- 请选择一级系统 --' : '请先选择整机'}
                  </option>
                  {systems.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {errors.systemId && (
                  <p className="text-rose-600 mt-1">{errors.systemId}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="wo-component"
                  className="block font-medium text-slate-700 mb-1"
                >
                  4. 二级部件 <span className="text-rose-500">*</span>
                </label>
                <select
                  id="wo-component"
                  disabled={!systemId}
                  value={componentId}
                  onChange={(e) => handleComponentChange(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg bg-white border disabled:bg-slate-100 disabled:text-slate-400 ${
                    errors.componentId
                      ? 'border-rose-500 ring-1 ring-rose-500/30'
                      : 'border-slate-300'
                  }`}
                >
                  <option value="">
                    {systemId ? '-- 请选择二级部件 --' : '请先选择一级系统'}
                  </option>
                  {components.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
                {errors.componentId && (
                  <p className="text-rose-600 mt-1">{errors.componentId}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="wo-fault"
                  className="block font-medium text-slate-700 mb-1"
                >
                  5. 标准故障条目 <span className="text-rose-500">*</span>
                </label>
                <select
                  id="wo-fault"
                  disabled={!componentId}
                  value={faultId}
                  onChange={(e) => handleFaultChange(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg bg-white border disabled:bg-slate-100 disabled:text-slate-400 ${
                    errors.faultId
                      ? 'border-rose-500 ring-1 ring-rose-500/30'
                      : 'border-slate-300'
                  }`}
                >
                  <option value="">
                    {componentId
                      ? faults.length > 0
                        ? '-- 请选择标准故障现象 --'
                        : '该部件暂无关联故障条目'
                      : '请先选择二级部件'}
                  </option>
                  {faults.map((f) => (
                    <option key={f.id} value={f.id}>
                      [{f.faultLevel}] {f.faultName}
                    </option>
                  ))}
                </select>
                {errors.faultId && (
                  <p className="text-rose-600 mt-1">{errors.faultId}</p>
                )}
              </div>

              {/* 船机专业维度：缸号 / 单元号 + 当前运转小时 (RH) */}
              <div>
                <label
                  htmlFor="wo-cylinder-unit"
                  className="block font-medium text-slate-700 mb-1"
                >
                  缸号 / 单元定位（Cylinder / Unit No.）
                </label>
                <select
                  id="wo-cylinder-unit"
                  disabled={!engineId}
                  value={cylinderUnit}
                  onChange={(e) => setCylinderUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 disabled:bg-slate-100"
                >
                  <option value="">-- 自动按机型定位 --</option>
                  {cylinderOptions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="wo-running-hours"
                  className="flex items-center gap-1 font-medium text-slate-700 mb-1"
                >
                  <Gauge className="w-3.5 h-3.5 text-sky-600" />
                  报修时主机运转小时 (RH / h)
                </label>
                <input
                  id="wo-running-hours"
                  type="number"
                  min="0"
                  step="1"
                  disabled={!engineId}
                  value={engineRunningHours}
                  onChange={(e) => {
                    setEngineRunningHours(e.target.value);
                    setErrors((prev) => ({ ...prev, engineRunningHours: '' }));
                  }}
                  placeholder="自动带出主机当前运转小时"
                  className={`w-full px-3 py-2 rounded-lg bg-white border disabled:bg-slate-100 font-mono ${
                    errors.engineRunningHours
                      ? 'border-rose-500'
                      : 'border-slate-300'
                  }`}
                />
                {errors.engineRunningHours && (
                  <p className="text-rose-600 mt-1">
                    {errors.engineRunningHours}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 字段6 & 字段7：自动匹配故障等级 + 备件提示 */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-4">
              <label className="block font-semibold text-slate-700 mb-1">
                6. 故障等级（自动匹配）
              </label>
              <div className="min-h-[38px] px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                {matchedFault ? (
                  <>
                    <FaultLevelBadge level={matchedFault.faultLevel} />
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      已锁定
                    </span>
                  </>
                ) : (
                  <span className="text-slate-400">选择故障后自动匹配</span>
                )}
              </div>
            </div>

            <div className="sm:col-span-8">
              <label
                htmlFor="wo-spares"
                className="flex items-center gap-1 font-semibold text-slate-700 mb-1"
              >
                <Package className="w-3.5 h-3.5 text-sky-600" />
                7. 对应备件提示（自动带出，支持现场补充）
              </label>
              <input
                id="wo-spares"
                value={sparePartsHint}
                onChange={(e) => setSparePartsHint(e.target.value)}
                placeholder="选中标准故障后自动带出建议备件型号与数量..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
            </div>
          </div>

          {/* 字段8：故障现象详细描述 */}
          <div>
            <label
              htmlFor="wo-desc"
              className="block font-semibold text-slate-700 mb-1"
            >
              8. 故障现象详细描述与工况参数 <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="wo-desc"
              rows={3}
              value={faultDescription}
              onChange={(e) => {
                setFaultDescription(e.target.value);
                setPendingDescReplace(null);
                setErrors((prev) => ({ ...prev, faultDescription: '' }));
              }}
              placeholder="请详细记录报警代码、排温/滑油压力/轨压/振动实测数值及发生工况..."
              className={`w-full px-3 py-2 rounded-lg border ${
                errors.faultDescription
                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                  : 'border-slate-300'
              }`}
            />
            {pendingDescReplace && (
              <div
                data-testid="fault-desc-sync-prompt"
                className="mt-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950"
              >
                <span>
                  已切换至故障<strong>「{pendingDescReplace.faultName}」</strong>，检测到您手工编辑过描述，是否替换为新故障标准描述？
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="btn-replace-fault-desc"
                    onClick={() => {
                      setFaultDescription(pendingDescReplace.nextDesc);
                      lastAutoDescRef.current = pendingDescReplace.nextDesc;
                      setPendingDescReplace(null);
                    }}
                    className="px-2.5 py-1 rounded bg-amber-600 text-white font-semibold hover:bg-amber-700"
                  >
                    替换为新描述
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDescReplace(null)}
                    className="px-2.5 py-1 rounded border border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                  >
                    保留当前手动内容
                  </button>
                </div>
              </div>
            )}
            {errors.faultDescription && (
              <p className="text-rose-600 mt-1 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {errors.faultDescription}
              </p>
            )}
          </div>

          <InspectionField value={inspection} onChange={setInspection} />
          {plan && <details className="rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
            <summary className="cursor-pointer text-navy-800 font-semibold">知识提炼与生成 · 预览随单保存的修理方案草案</summary>
            <div className="mt-3"><RepairPlanPanel plan={plan} compact /></div>
          </details>}

          {/* 字段10：报修人 + 要求完成时间 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="wo-reporter"
                className="block font-semibold text-slate-700 mb-1"
              >
                10a. 报修人 / 船方班组 <span className="text-rose-500">*</span>
              </label>
              <input
                id="wo-reporter"
                value={reportedBy}
                onChange={(e) => {
                  setReportedBy(e.target.value);
                  setErrors((prev) => ({ ...prev, reportedBy: '' }));
                }}
                placeholder="如：远洋轮 A · 大管轮-马骏"
                className={`w-full px-3 py-2 rounded-lg border ${
                  errors.reportedBy ? 'border-rose-500' : 'border-slate-300'
                }`}
              />
              {errors.reportedBy && (
                <p className="text-rose-600 mt-1">{errors.reportedBy}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="wo-plan-time"
                className="block font-semibold text-slate-700 mb-1"
              >
                10b. 要求完成时间（不得早于当前时间）{' '}
                <span className="text-rose-500">*</span>
              </label>
              <input
                id="wo-plan-time"
                data-testid="input-plan-time"
                type="datetime-local"
                value={
                  /^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/.test(planCompleteTime)
                    ? planCompleteTime.replace(' ', 'T').slice(0, 16)
                    : planCompleteTime
                }
                onChange={(e) => {
                  setPlanCompleteTime(e.target.value.replace('T', ' '));
                  setErrors((prev) => ({ ...prev, planCompleteTime: '' }));
                }}
                className={`w-full px-3 py-2 rounded-lg border font-mono ${
                  errors.planCompleteTime
                    ? 'border-rose-500 ring-1 ring-rose-500/30'
                    : 'border-slate-300'
                }`}
              />
              {errors.planCompleteTime && (
                <p
                  data-testid="plan-time-error"
                  className="text-rose-600 mt-1 flex items-center gap-1"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {errors.planCompleteTime}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              data-testid="btn-submit-create-wo"
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-navy-800 to-sky-700 text-white font-semibold hover:from-navy-700 hover:to-sky-600 shadow-sm"
            >
              确认提交维修工单
            </button>
          </div>
        </form>

        {/* 右侧：实时 AI 智能故障相似案例推荐面板 */}
        <div className="lg:col-span-5 p-3.5 sm:p-4 bg-slate-50/90 flex flex-col min-h-[380px]">
          <SimilarCaseRecommendationPanel
            queryText={faultDescription}
            engineId={engineId}
            systemId={systemId}
            componentId={componentId}
            faultId={faultId}
            onAdoptFault={handleAdoptFault}
            onAdoptHistoricalCase={handleAdoptHistoricalCase}
            compact
          />
        </div>
        </div>
      </div>
    </div>
  );
};
