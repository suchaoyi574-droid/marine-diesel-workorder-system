import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Package, ShieldCheck, X } from 'lucide-react';
import { useApp, type QuickCreateDraft } from '../context/AppContext';
import type { Priority } from '../types';
import { FaultLevelBadge } from './Badges';
import { formatSparePartsText } from '../utils/csvHelper';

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

  const [engineId, setEngineId] = useState('');
  const [systemId, setSystemId] = useState('');
  const [componentId, setComponentId] = useState('');
  const [faultId, setFaultId] = useState('');
  const [sparePartsHint, setSparePartsHint] = useState('');
  const [faultDescription, setFaultDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('紧急');
  const [reportedBy, setReportedBy] = useState('');
  const [planCompleteTime, setPlanCompleteTime] = useState('2026-12-05 18:00');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // 打开弹窗时初始化默认值或快捷草稿
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setEngineId(initialDraft?.engineId || '');
    setSystemId(initialDraft?.systemId || '');
    setComponentId(initialDraft?.componentId || '');
    setFaultId(initialDraft?.faultId || '');
    setPriority('紧急');
    setReportedBy(`${currentUser.department} - ${currentUser.name}`);

    const tomorrow = new Date(Date.now() + 48 * 3600 * 1000);
    const defaultPlan = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')} 18:00`;
    setPlanCompleteTime(defaultPlan);

    if (initialDraft?.faultId) {
      const flt = state.faults.find((f) => f.id === initialDraft.faultId);
      setSparePartsHint(flt ? formatSparePartsText(flt.spareParts) : '');
      setFaultDescription(flt?.symptomSummary || '');
    } else {
      setSparePartsHint('');
      setFaultDescription('');
    }
    // 仅在弹窗打开或草稿变更时初始化表单，避免实时同步冲掉用户输入
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDraft]);

  const systems = useMemo(
    () => state.systems.filter((s) => s.engineId === engineId),
    [state.systems, engineId]
  );

  const components = useMemo(
    () => state.components.filter((c) => c.systemId === systemId),
    [state.components, systemId]
  );

  const faults = useMemo(
    () => state.faults.filter((f) => f.componentId === componentId),
    [state.faults, componentId]
  );

  const matchedFault = useMemo(
    () => state.faults.find((f) => f.id === faultId) || null,
    [state.faults, faultId]
  );

  // 预览工单编号（字段1）
  const previewOrderNo = useMemo(() => {
    const now = new Date();
    const d = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    return `WO-${d}-${String(state.workOrders.length + 1).padStart(3, '0')}`;
  }, [state.workOrders.length]);

  if (!open) return null;

  const handleEngineChange = (val: string) => {
    setEngineId(val);
    setSystemId('');
    setComponentId('');
    setFaultId('');
    setSparePartsHint('');
    setErrors((prev) => ({ ...prev, engineId: '' }));
  };

  const handleSystemChange = (val: string) => {
    setSystemId(val);
    setComponentId('');
    setFaultId('');
    setSparePartsHint('');
    setErrors((prev) => ({ ...prev, systemId: '' }));
  };

  const handleComponentChange = (val: string) => {
    setComponentId(val);
    setFaultId('');
    setSparePartsHint('');
    setErrors((prev) => ({ ...prev, componentId: '' }));
  };

  const handleFaultChange = (val: string) => {
    setFaultId(val);
    const flt = state.faults.find((f) => f.id === val);
    if (flt) {
      setSparePartsHint(formatSparePartsText(flt.spareParts));
      if (!faultDescription.trim()) {
        setFaultDescription(flt.symptomSummary);
      }
    } else {
      setSparePartsHint('');
    }
    setErrors((prev) => ({ ...prev, faultId: '' }));
  };

  // F3 必填项严格校验
  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (!engineId) nextErrors.engineId = '请选择整机型号（第1级）';
    if (!systemId) nextErrors.systemId = '请选择一级系统（第2级）';
    if (!componentId) nextErrors.componentId = '请选择二级部件（第3级）';
    if (!faultId) nextErrors.faultId = '请选择标准故障条目（第4级）';
    if (!faultDescription.trim() || faultDescription.trim().length < 5) {
      nextErrors.faultDescription = '请填写不少于5字的故障现象详细描述与工况参数';
    }
    if (!reportedBy.trim()) nextErrors.reportedBy = '请填写报修人或报修班组';
    if (!planCompleteTime.trim())
      nextErrors.planCompleteTime = '请填写要求完成时间';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const res = createWorkOrder({
      engineId,
      systemId,
      componentId,
      faultId,
      sparePartsHint,
      faultDescription,
      priority,
      reportedBy,
      planCompleteTime,
    });
    if (res.ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-wo-title"
    >
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 bg-navy-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 id="create-wo-title" className="text-sm font-semibold">
              新增船用柴油机维修工单（10字段标准建档）
            </h3>
            <p className="text-[11px] text-sky-200 mt-0.5">
              内置「整机→系统→部件→故障」四级联动，自动匹配故障等级及建议备件清单
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1"
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-5 space-y-4 text-xs overflow-y-auto"
        >
          {/* 字段1 & 字段9：工单编号 + 紧急程度 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                1. 工单编号（系统自动生成）
              </label>
              <input
                readOnly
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

          {/* 字段2~5：四级联动区域 */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="font-semibold text-navy-900 flex items-center justify-between">
              <span>设备定位与标准故障四级联动（字段 2 ~ 5）</span>
              <span className="text-[11px] font-normal text-slate-500">
                逐级过滤，防止跨机型错配
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                    errors.engineId ? 'border-rose-500 ring-1 ring-rose-500/30' : 'border-slate-300'
                  }`}
                >
                  <option value="">-- 请选择整机型号 --</option>
                  {state.engines.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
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
                    errors.systemId ? 'border-rose-500 ring-1 ring-rose-500/30' : 'border-slate-300'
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
                    errors.componentId ? 'border-rose-500 ring-1 ring-rose-500/30' : 'border-slate-300'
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
                    errors.faultId ? 'border-rose-500 ring-1 ring-rose-500/30' : 'border-slate-300'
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
            </div>
          </div>

          {/* 字段6 & 字段7：自动匹配故障等级 + 备件提示 */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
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
                setErrors((prev) => ({ ...prev, faultDescription: '' }));
              }}
              placeholder="请详细记录报警代码、排温/滑油压力/轨压/振动实测数值及发生工况..."
              className={`w-full px-3 py-2 rounded-lg border ${
                errors.faultDescription
                  ? 'border-rose-500 ring-1 ring-rose-500/30'
                  : 'border-slate-300'
              }`}
            />
            {errors.faultDescription && (
              <p className="text-rose-600 mt-1 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {errors.faultDescription}
              </p>
            )}
          </div>

          {/* 字段10：报修人 + 要求完成时间 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                placeholder="如：海巡018号 大管轮-马骏"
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
                10b. 要求完成时间 <span className="text-rose-500">*</span>
              </label>
              <input
                id="wo-plan-time"
                value={planCompleteTime}
                onChange={(e) => {
                  setPlanCompleteTime(e.target.value);
                  setErrors((prev) => ({ ...prev, planCompleteTime: '' }));
                }}
                placeholder="YYYY-MM-DD HH:mm"
                className={`w-full px-3 py-2 rounded-lg border ${
                  errors.planCompleteTime ? 'border-rose-500' : 'border-slate-300'
                }`}
              />
              {errors.planCompleteTime && (
                <p className="text-rose-600 mt-1">{errors.planCompleteTime}</p>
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
              className="px-5 py-2 rounded-lg bg-navy-800 text-white font-semibold hover:bg-navy-700 shadow-sm"
            >
              确认提交维修工单
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
