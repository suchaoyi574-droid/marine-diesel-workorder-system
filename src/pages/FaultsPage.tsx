import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FaultLevel, SparePartItem } from '../types';
import { FaultLevelBadge } from '../components/Badges';
import { SimilarCaseRecommendationPanel } from '../components/SimilarCaseRecommendationPanel';
import { getPermissionDenyReason, hasPermission } from '../utils/rbac';

export const FaultsPage: React.FC = () => {
  const {
    state,
    currentUser,
    openQuickCreateWorkOrder,
    addFault,
    deleteFault,
  } = useApp();

  const canManageFaults = hasPermission(currentUser, 'manage_faults');
  const canCreateOrder = hasPermission(currentUser, 'create_workorder');
  const denyHint = getPermissionDenyReason(currentUser, 'manage_faults');

  // ============ AI 智能故障相似案例诊查台状态 ============
  const [aiQueryText, setAiQueryText] = useState<string>('');
  const [aiEngineScope, setAiEngineScope] = useState<string>('');

  // ============ F2 四级逐级下拉联动状态 ============
  const [cascadeEngineId, setCascadeEngineId] = useState<string>('');
  const [cascadeSystemId, setCascadeSystemId] = useState<string>('');
  const [cascadeComponentId, setCascadeComponentId] = useState<string>('');
  const [cascadeFaultId, setCascadeFaultId] = useState<string>('');

  const availableSystems = useMemo(
    () => state.systems.filter((s) => s.engineId === cascadeEngineId),
    [state.systems, cascadeEngineId]
  );

  const availableComponents = useMemo(
    () => state.components.filter((c) => c.systemId === cascadeSystemId),
    [state.components, cascadeSystemId]
  );

  const availableFaults = useMemo(
    () => state.faults.filter((f) => f.componentId === cascadeComponentId),
    [state.faults, cascadeComponentId]
  );

  const selectedFault = useMemo(
    () => state.faults.find((f) => f.id === cascadeFaultId) || null,
    [state.faults, cascadeFaultId]
  );

  // 严格级联重置：向上切换任何一级立即清空全部下级，防止脏数据错配
  const handleSelectEngine = (id: string) => {
    setCascadeEngineId(id);
    setCascadeSystemId('');
    setCascadeComponentId('');
    setCascadeFaultId('');
  };

  const handleSelectSystem = (id: string) => {
    setCascadeSystemId(id);
    setCascadeComponentId('');
    setCascadeFaultId('');
  };

  const handleSelectComponent = (id: string) => {
    setCascadeComponentId(id);
    setCascadeFaultId('');
  };

  // ============ 故障库台账筛选与分页 ============
  const [filterEngineId, setFilterEngineId] = useState('ALL');
  const [filterLevel, setFilterLevel] = useState<'ALL' | FaultLevel>('ALL');
  const [keyword, setKeyword] = useState('');
  const [faultPage, setFaultPage] = useState(1);
  const [faultPageSize, setFaultPageSize] = useState(15);

  const filteredFaults = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return state.faults.filter((f) => {
      if (filterEngineId !== 'ALL' && f.engineId !== filterEngineId)
        return false;
      if (filterLevel !== 'ALL' && f.faultLevel !== filterLevel) return false;
      if (!kw) return true;
      const cmp =
        state.components.find((c) => c.id === f.componentId)?.name || '';
      const sys = state.systems.find((s) => s.id === f.systemId)?.name || '';
      return (
        f.faultName.toLowerCase().includes(kw) ||
        f.code.toLowerCase().includes(kw) ||
        f.symptomSummary.toLowerCase().includes(kw) ||
        cmp.toLowerCase().includes(kw) ||
        sys.toLowerCase().includes(kw) ||
        f.spareParts.some((p) => p.partName.toLowerCase().includes(kw))
      );
    });
  }, [state.faults, state.components, state.systems, filterEngineId, filterLevel, keyword]);

  const totalFaultPages = Math.max(
    1,
    Math.ceil(filteredFaults.length / faultPageSize)
  );
  const safeFaultPage = Math.min(faultPage, totalFaultPages);
  const paginatedFaults = useMemo(() => {
    const start = (safeFaultPage - 1) * faultPageSize;
    return filteredFaults.slice(start, start + faultPageSize);
  }, [filteredFaults, safeFaultPage, faultPageSize]);

  useEffect(() => {
    setFaultPage(1);
  }, [filterEngineId, filterLevel, keyword, faultPageSize]);

  // ============ 新增标准故障弹窗 ============
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    if (!showAddModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal]);
  const [newForm, setNewForm] = useState({
    code: '',
    engineId: state.engines[0]?.id || '',
    systemId: '',
    componentId: '',
    faultName: '',
    faultLevel: '中级' as FaultLevel,
    symptomSummary: '',
    possibleCauses: '',
    troubleshootingSteps: '',
    estimatedHours: 4,
    spareName: '',
    spareCode: '',
    spareSpec: '',
    spareQty: 1,
    spareUnit: '套',
  });

  const modalSystems = state.systems.filter(
    (s) => s.engineId === newForm.engineId
  );
  const modalComponents = state.components.filter(
    (c) => c.systemId === newForm.systemId
  );

  const handleAddFaultSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newForm.engineId ||
      !newForm.systemId ||
      !newForm.componentId ||
      !newForm.faultName.trim()
    ) {
      return;
    }
    const spareParts: SparePartItem[] = newForm.spareName.trim()
      ? [
          {
            partCode: newForm.spareCode.trim() || `SP-CUS-${Date.now().toString().slice(-4)}`,
            partName: newForm.spareName.trim(),
            spec: newForm.spareSpec.trim() || '原厂船用标准件',
            quantity: Math.max(1, Number(newForm.spareQty) || 1),
            unit: newForm.spareUnit.trim() || '套',
            stockStatus: '充足',
          },
        ]
      : [];

    const res = addFault({
      code:
        newForm.code.trim() ||
        `F-CUS-${String(state.faults.length + 1).padStart(3, '0')}`,
      engineId: newForm.engineId,
      systemId: newForm.systemId,
      componentId: newForm.componentId,
      faultName: newForm.faultName.trim(),
      faultLevel: newForm.faultLevel,
      symptomSummary: newForm.symptomSummary.trim() || newForm.faultName.trim(),
      possibleCauses: newForm.possibleCauses.trim() || '待现场进一步拆检确认',
      troubleshootingSteps:
        newForm.troubleshootingSteps.trim() || '参照主机维修手册标准工序排故。',
      estimatedHours: Number(newForm.estimatedHours) || 2,
      spareParts,
    });
    if (res.ok) {
      setShowAddModal(false);
      setNewForm({
        ...newForm,
        code: '',
        faultName: '',
        symptomSummary: '',
        possibleCauses: '',
        troubleshootingSteps: '',
        spareName: '',
        spareCode: '',
        spareSpec: '',
      });
    }
  };

  const levelDispatchRule: Record<FaultLevel, string> = {
    初级: '派工规则匹配：初级、中级、高级资质维修人员均可承接',
    中级: '派工规则匹配：仅限中级、高级资质维修人员承接（自动屏蔽初级人员）',
    高级: '派工规则匹配：仅限高级资质维修工程师承接（自动屏蔽初、中级人员）',
  };

  return (
    <div className="space-y-5">
      {/* 页头 */}
      <div className="rounded-2xl surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5 tracking-tight">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-navy-800 to-sky-700 text-white flex items-center justify-center shadow-sm">
              <BookOpenCheck className="w-4 h-4" />
            </span>
            船用柴油机故障管理与四级联动诊断库
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            支持「整机 → 一级系统 → 二级部件 → 故障」四级逐级下拉联动过滤、自动匹配故障等级与对应备件领用提示
          </p>
        </div>
        <button
          type="button"
          disabled={!canManageFaults}
          title={!canManageFaults ? denyHint : '新增标准故障条目'}
          onClick={() => setShowAddModal(true)}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
            canManageFaults
              ? 'bg-gradient-to-r from-navy-800 to-sky-700 text-white hover:from-navy-700 hover:to-sky-600 shadow-md shadow-navy-900/15'
              : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
          }`}
        >
          <Plus className="w-4 h-4" />
          新增故障字典
        </button>
      </div>

      {/* DeepSeek AI 智能故障相似案例推荐诊查台 */}
      <div
        data-testid="faults-ai-similar-section"
        className="rounded-2xl surface-card overflow-hidden border border-sky-200/80"
      >
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#07162c] via-[#0c2345] to-[#123764] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-cyan-400/20 border border-cyan-300/40 flex items-center justify-center">
              <Bot className="w-4 h-4 text-cyan-300" />
            </span>
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                DeepSeek AI 智能故障相似案例推荐
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-400/20 text-cyan-200 border border-cyan-300/30">
                  108 条知识库 + 历史工单联合检索
                </span>
              </h3>
              <p className="text-[11px] text-sky-200/80 mt-0.5">
                输入机舱现场异常现象描述，右侧自动匹配最相似历史维修案例（含相似度、历史工时、已验收/曾返修结果），点击案例可查看维修记录、备件使用与验收详情
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* 左侧输入区 */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-3 bg-slate-50/80 rounded-xl border border-slate-200 p-4 text-xs">
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="faults-ai-engine-scope"
                  className="block font-semibold text-slate-700 mb-1"
                >
                  限定整机型号（选填，不限则跨三型主机检索）
                </label>
                <select
                  id="faults-ai-engine-scope"
                  value={aiEngineScope}
                  onChange={(e) => setAiEngineScope(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">全部在管船用柴油机（智能跨机型推荐）</option>
                  {state.engines.map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.name}（{eng.vesselName}）
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="faults-ai-symptom-input"
                  className="block font-semibold text-slate-700 mb-1"
                >
                  现场异常故障现象描述
                </label>
                <textarea
                  id="faults-ai-symptom-input"
                  data-testid="input-faults-ai-symptom"
                  rows={4}
                  value={aiQueryText}
                  onChange={(e) => setAiQueryText(e.target.value)}
                  placeholder="例如：主机高负荷运行时增压压力波动、出现轻微喘振并伴随排烟温度升高，扫气效率下降..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                  典型轮机故障现象一键填入试测：
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '高负荷切换增压器时出现喘振，增压压力波动超 8%，排烟温度偏高',
                    '共轨喷油器针阀卡滞雾化不良，单缸排温升高且主机冒黑烟',
                    '双联滑油滤器压差升高，主机滑油总管压力持续偏低',
                    '气缸盖水腔冷却不足热负荷偏高，端盖接口轻微渗漏',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setAiQueryText(sample)}
                      className="text-left px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-[11px] text-slate-700 transition"
                    >
                      {sample.slice(0, 20)}...
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {aiQueryText && (
              <div className="flex justify-end pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAiQueryText('')}
                  className="text-slate-500 hover:text-slate-800 text-[11px] underline"
                >
                  清空当前现象描述
                </button>
              </div>
            )}
          </div>

          {/* 右侧 DeepSeek AI 实时推荐结果面板 */}
          <div className="lg:col-span-7 min-h-[360px]">
            <SimilarCaseRecommendationPanel
              queryText={aiQueryText}
              engineId={aiEngineScope || undefined}
              onAdoptFault={(flt) => {
                setCascadeEngineId(flt.engineId);
                setCascadeSystemId(flt.systemId);
                setCascadeComponentId(flt.componentId);
                setCascadeFaultId(flt.id);
              }}
            />
          </div>
        </div>
      </div>

      {/* 核心演示区：四级逐级下拉联动诊断台 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-r from-navy-900 to-navy-800 text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">
              整机 → 系统 → 部件 → 故障 四级逐级联动诊断器
            </h3>
            <p className="text-[11px] text-sky-200 mt-0.5">
              切换任意上级节点将自动清空并重新过滤下级列表；选中故障后即时匹配故障等级与建议备件清单
            </p>
          </div>
          {(cascadeEngineId || cascadeFaultId) && (
            <button
              type="button"
              onClick={() => handleSelectEngine('')}
              className="text-xs px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white"
            >
              清空联动选择
            </button>
          )}
        </div>

        <div className="p-5 space-y-5">
          {/* 四个级联下拉框 */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Level 1 */}
            <div>
              <label
                htmlFor="cascade-engine"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <span className="w-5 h-5 rounded-full bg-navy-800 text-white inline-flex items-center justify-center text-[11px]">
                  1
                </span>
                整机型号
              </label>
              <select
                id="cascade-engine"
                value={cascadeEngineId}
                onChange={(e) => handleSelectEngine(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500/20 focus:border-sky-600"
              >
                <option value="">-- 请先选择整机型号 --</option>
                {state.engines.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Level 2 */}
            <div>
              <label
                htmlFor="cascade-system"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <span
                  className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] ${
                    cascadeEngineId
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  2
                </span>
                一级系统
                {cascadeEngineId && (
                  <span className="text-[11px] font-normal text-slate-400">
                    ({availableSystems.length}项可选)
                  </span>
                )}
              </label>
              <select
                id="cascade-system"
                disabled={!cascadeEngineId}
                value={cascadeSystemId}
                onChange={(e) => handleSelectSystem(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {cascadeEngineId
                    ? '-- 请选择一级系统 --'
                    : '请先选择整机型号'}
                </option>
                {availableSystems.map((sys) => (
                  <option key={sys.id} value={sys.id}>
                    {sys.name} ({sys.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Level 3 */}
            <div>
              <label
                htmlFor="cascade-component"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <span
                  className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] ${
                    cascadeSystemId
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  3
                </span>
                二级部件
                {cascadeSystemId && (
                  <span className="text-[11px] font-normal text-slate-400">
                    ({availableComponents.length}项可选)
                  </span>
                )}
              </label>
              <select
                id="cascade-component"
                disabled={!cascadeSystemId}
                value={cascadeComponentId}
                onChange={(e) => handleSelectComponent(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {cascadeSystemId
                    ? '-- 请选择二级部件 --'
                    : '请先选择一级系统'}
                </option>
                {availableComponents.map((cmp) => (
                  <option key={cmp.id} value={cmp.id}>
                    {cmp.name} ({cmp.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Level 4 */}
            <div>
              <label
                htmlFor="cascade-fault"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <span
                  className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] ${
                    cascadeComponentId
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  4
                </span>
                标准故障现象
                {cascadeComponentId && (
                  <span className="text-[11px] font-normal text-slate-400">
                    ({availableFaults.length}条匹配)
                  </span>
                )}
              </label>
              <select
                id="cascade-fault"
                disabled={!cascadeComponentId}
                value={cascadeFaultId}
                onChange={(e) => setCascadeFaultId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {cascadeComponentId
                    ? availableFaults.length > 0
                      ? '-- 请选择标准故障条目 --'
                      : '该部件暂无已建档故障'
                    : '请先选择二级部件'}
                </option>
                {availableFaults.map((flt) => (
                  <option key={flt.id} value={flt.id}>
                    [{flt.faultLevel}] {flt.faultName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 联动匹配结果展示卡片 */}
          {selectedFault ? (
            <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      已自动匹配故障等级与备件提示
                    </span>
                    <FaultLevelBadge level={selectedFault.faultLevel} />
                    <span className="text-xs font-mono text-slate-500">
                      编码：{selectedFault.code}
                    </span>
                    <span className="text-xs text-slate-500">
                      参考工时：{selectedFault.estimatedHours} 小时
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900 mt-2">
                    {selectedFault.faultName}
                  </h4>
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1 inline-block mt-1.5">
                    {levelDispatchRule[selectedFault.faultLevel]}
                  </p>
                </div>

                {canCreateOrder && (
                  <button
                    type="button"
                    onClick={() =>
                      openQuickCreateWorkOrder({
                        engineId: selectedFault.engineId,
                        systemId: selectedFault.systemId,
                        componentId: selectedFault.componentId,
                        faultId: selectedFault.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-navy-800 text-white hover:bg-navy-700 shadow-sm"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    以此故障一键新建维修工单
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 左侧：现象/原因/工艺 */}
                <div className="bg-white rounded-lg border border-slate-200 p-3.5 space-y-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700">典型运行现象</div>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {selectedFault.symptomSummary}
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">可能故障成因</div>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {selectedFault.possibleCauses}
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">标准排查与维修工艺 (SOP)</div>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {selectedFault.troubleshootingSteps}
                    </p>
                  </div>
                </div>

                {/* 右侧：对应备件提示 */}
                <div className="bg-white rounded-lg border border-slate-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-sky-600" />
                      对应备件提示与领料清单 ({selectedFault.spareParts.length})
                    </h5>
                  </div>
                  {selectedFault.spareParts.length === 0 ? (
                    <div className="text-xs text-slate-400 py-4 text-center">
                      该故障为常规调校/清洗作业，无需更换特殊备件
                    </div>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-1.5 px-2">备件编码</th>
                          <th className="py-1.5 px-2">备件名称</th>
                          <th className="py-1.5 px-2">规格型号</th>
                          <th className="py-1.5 px-2">建议数量</th>
                          <th className="py-1.5 px-2">库存参考</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedFault.spareParts.map((sp) => {
                          const catMatch = state.spareCatalog.find(
                            (c) => c.partCode === sp.partCode
                          );
                          const liveStatus = catMatch
                            ? catMatch.stockQuantity <= 0
                              ? '缺货'
                              : catMatch.stockQuantity <= 3
                                ? '偏低'
                                : '充足'
                            : '待核实';
                          return (
                            <tr key={sp.partCode}>
                              <td className="py-2 px-2 font-mono text-slate-500">
                                {sp.partCode}
                              </td>
                              <td className="py-2 px-2 font-medium text-slate-800">
                                {sp.partName}
                              </td>
                              <td className="py-2 px-2 text-slate-500">
                                {sp.spec}
                              </td>
                              <td className="py-2 px-2 font-semibold text-navy-800">
                                {sp.quantity} {sp.unit}
                              </td>
                              <td className="py-2 px-2 whitespace-nowrap">
                                <span
                                  data-testid={`spare-stock-badge-${sp.partCode}`}
                                  className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                                    liveStatus === '充足'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : liveStatus === '偏低'
                                        ? 'bg-amber-50 text-amber-700'
                                        : liveStatus === '缺货'
                                          ? 'bg-rose-50 text-rose-700'
                                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                                  }`}
                                >
                                  {catMatch
                                    ? `${liveStatus}（余 ${catMatch.stockQuantity} ${catMatch.unit}）`
                                    : '待核实（台账外）'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4 flex items-center gap-3 text-xs text-slate-500">
              <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
              请依次完成上方「1. 整机型号 → 2. 一级系统 → 3. 二级部件 → 4. 标准故障现象」四级联动选择，系统将自动匹配故障等级、派工资质要求及备件领用建议。
            </div>
          )}
        </div>
      </div>

      {/* 中部：船用核心备件库存台账（来自 spare.csv，15项实时库存参考） */}
      {state.spareCatalog.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-sky-600" />
              船用核心备件库存台账（{state.spareCatalog.length} 项标准备件）
            </h3>
            <span className="text-[11px] text-slate-500">
              联动映射至 108 条标准故障备件提示，库存 ≤ 3 项标橙预警
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 text-xs">
            {state.spareCatalog.map((sp) => {
              const isLow = sp.stockQuantity <= 3;
              return (
                <div
                  key={sp.partCode}
                  className={`rounded-lg border p-2.5 ${
                    isLow
                      ? 'border-amber-200 bg-amber-50/40'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[11px] text-slate-500">
                      {sp.partCode}
                    </span>
                    <span
                      className={`font-mono font-bold px-1.5 py-0.5 rounded text-[11px] ${
                        isLow
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      库存 {sp.stockQuantity} {sp.unit}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {sp.partName}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {sp.applicableEngine} · {sp.spec}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 下半部：标准故障知识库台账 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-800">
            标准故障知识库台账（共 {filteredFaults.length} / {state.faults.length} 条）
          </h3>
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <select
              value={filterEngineId}
              onChange={(e) => setFilterEngineId(e.target.value)}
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
              value={filterLevel}
              onChange={(e) =>
                setFilterLevel(e.target.value as 'ALL' | FaultLevel)
              }
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">全部等级</option>
              <option value="初级">初级故障</option>
              <option value="中级">中级故障</option>
              <option value="高级">高级故障</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜故障名称/部件/备件..."
                className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg w-52"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">故障编码</th>
                <th className="py-2.5 px-3">所属设备路径（整机 / 系统 / 部件）</th>
                <th className="py-2.5 px-3">故障名称</th>
                <th className="py-2.5 px-3">故障等级</th>
                <th className="py-2.5 px-3">推荐备件提示</th>
                <th className="py-2.5 px-3">标准工时</th>
                <th className="py-2.5 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedFaults.map((flt) => {
                const eng =
                  state.engines
                    .find((e) => e.id === flt.engineId)
                    ?.name.split(' ')[0] || flt.engineId;
                const sys =
                  state.systems.find((s) => s.id === flt.systemId)?.name || '';
                const cmp =
                  state.components.find((c) => c.id === flt.componentId)
                    ?.name || '';
                return (
                  <tr key={flt.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {flt.code}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">{eng}</div>
                      <div className="text-[11px] text-slate-500">
                        {sys} → {cmp}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 max-w-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setCascadeEngineId(flt.engineId);
                          setCascadeSystemId(flt.systemId);
                          setCascadeComponentId(flt.componentId);
                          setCascadeFaultId(flt.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-left font-semibold text-navy-800 hover:text-sky-700 hover:underline"
                      >
                        {flt.faultName}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <FaultLevelBadge level={flt.faultLevel} />
                    </td>
                    <td className="py-2.5 px-3 max-w-xs text-slate-600">
                      {flt.spareParts
                        .map((s) => `${s.partName}×${s.quantity}${s.unit}`)
                        .join('；') || '无需特殊备件'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-600">
                      {flt.estimatedHours} h
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-right space-x-1.5">
                      {canCreateOrder && (
                        <button
                          type="button"
                          onClick={() =>
                            openQuickCreateWorkOrder({
                              engineId: flt.engineId,
                              systemId: flt.systemId,
                              componentId: flt.componentId,
                              faultId: flt.id,
                            })
                          }
                          className="px-2 py-1 rounded bg-sky-50 text-sky-700 hover:bg-sky-100 font-medium"
                        >
                          建工单
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!canManageFaults}
                        title={!canManageFaults ? denyHint : '删除该故障条目'}
                        onClick={() => deleteFault(flt.id)}
                        className={`p-1 rounded align-middle ${
                          canManageFaults
                            ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                            : 'text-slate-300 cursor-not-allowed'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 故障库分页栏 */}
        {filteredFaults.length > 0 && (
          <div
            data-testid="faults-pagination"
            className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"
          >
            <div>
              显示第{' '}
              <strong className="text-slate-800">
                {(safeFaultPage - 1) * faultPageSize + 1}
              </strong>
              –
              <strong className="text-slate-800">
                {Math.min(
                  safeFaultPage * faultPageSize,
                  filteredFaults.length
                )}
              </strong>{' '}
              条，共 <strong className="text-slate-800">{filteredFaults.length}</strong> 条故障条目
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="每页故障条数"
                value={faultPageSize}
                onChange={(e) => setFaultPageSize(Number(e.target.value))}
                className="px-2 py-1 border border-slate-200 rounded bg-white text-xs"
              >
                <option value={10}>10 条/页</option>
                <option value={15}>15 条/页</option>
                <option value={30}>30 条/页</option>
                <option value={50}>50 条/页</option>
              </select>
              <button
                type="button"
                disabled={safeFaultPage <= 1}
                onClick={() => setFaultPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                上一页
              </button>
              <span className="font-mono">
                {safeFaultPage} / {totalFaultPages}
              </span>
              <button
                type="button"
                disabled={safeFaultPage >= totalFaultPages}
                onClick={() =>
                  setFaultPage((p) => Math.min(totalFaultPages, p + 1))
                }
                className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                下一页
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 新增故障字典弹窗 */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-fault-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-navy-900 text-white shrink-0">
              <h3 id="add-fault-modal-title" className="text-sm font-semibold">
                新增标准故障字典条目
              </h3>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setShowAddModal(false)}
                className="text-slate-300 hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleAddFaultSubmit}
              className="p-5 space-y-3.5 text-xs max-h-[82vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    整机型号 *
                  </label>
                  <select
                    required
                    value={newForm.engineId}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        engineId: e.target.value,
                        systemId: '',
                        componentId: '',
                      })
                    }
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">请选择整机</option>
                    {state.engines.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name.split(' ')[0]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    一级系统 *
                  </label>
                  <select
                    required
                    value={newForm.systemId}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        systemId: e.target.value,
                        componentId: '',
                      })
                    }
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">请选择系统</option>
                    {modalSystems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    二级部件 *
                  </label>
                  <select
                    required
                    value={newForm.componentId}
                    onChange={(e) =>
                      setNewForm({ ...newForm, componentId: e.target.value })
                    }
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">请选择部件</option>
                    {modalComponents.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">
                    故障名称 *
                  </label>
                  <input
                    required
                    placeholder="如：冷却水泵轴承异响磨损"
                    value={newForm.faultName}
                    onChange={(e) =>
                      setNewForm({ ...newForm, faultName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    故障等级 *
                  </label>
                  <select
                    value={newForm.faultLevel}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        faultLevel: e.target.value as FaultLevel,
                      })
                    }
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="初级">初级</option>
                    <option value="中级">中级</option>
                    <option value="高级">高级</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    参考工时 (h)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={newForm.estimatedHours}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        estimatedHours: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    典型运行现象
                  </label>
                  <textarea
                    rows={2}
                    value={newForm.symptomSummary}
                    onChange={(e) =>
                      setNewForm({ ...newForm, symptomSummary: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    标准排查步骤 (SOP)
                  </label>
                  <textarea
                    rows={2}
                    value={newForm.troubleshootingSteps}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        troubleshootingSteps: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-semibold text-slate-700">
                  对应推荐备件提示（选填）
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <input
                    placeholder="备件名称（如：机封总成）"
                    value={newForm.spareName}
                    onChange={(e) =>
                      setNewForm({ ...newForm, spareName: e.target.value })
                    }
                    className="px-2.5 py-1.5 border border-slate-200 rounded bg-white"
                  />
                  <input
                    placeholder="备件编码"
                    value={newForm.spareCode}
                    onChange={(e) =>
                      setNewForm({ ...newForm, spareCode: e.target.value })
                    }
                    className="px-2.5 py-1.5 border border-slate-200 rounded bg-white"
                  />
                  <input
                    placeholder="规格型号"
                    value={newForm.spareSpec}
                    onChange={(e) =>
                      setNewForm({ ...newForm, spareSpec: e.target.value })
                    }
                    className="px-2.5 py-1.5 border border-slate-200 rounded bg-white"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="1"
                      value={newForm.spareQty}
                      onChange={(e) =>
                        setNewForm({
                          ...newForm,
                          spareQty: Number(e.target.value),
                        })
                      }
                      className="w-16 px-2 py-1.5 border border-slate-200 rounded bg-white"
                    />
                    <input
                      placeholder="单位"
                      value={newForm.spareUnit}
                      onChange={(e) =>
                        setNewForm({ ...newForm, spareUnit: e.target.value })
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-800 text-white font-medium hover:bg-navy-700"
                >
                  保存至故障知识库
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
