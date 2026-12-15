import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Box,
  ChevronDown,
  ChevronRight,
  Cog,
  Cpu,
  Edit3,
  FolderTree,
  Gauge,
  Layers,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useApp, type QuickCreateDraft } from '../context/AppContext';
import type {
  EngineModel,
  EquipmentComponent,
  EquipmentStatus,
  EquipmentSystem,
} from '../types';
import {
  EquipmentStatusBadge,
  FaultLevelBadge,
  StatusBadge,
} from '../components/Badges';
import { CreateWorkOrderModal } from '../components/CreateWorkOrderModal';
import { WorkOrderDetailModal } from '../components/WorkOrderDetailModal';
import { DieselEngineDigitalTwin3D } from '../components/DieselEngineDigitalTwin3D';
import { getPermissionDenyReason, hasPermission } from '../utils/rbac';

type SelectedNode =
  | { type: 'engine'; id: string }
  | { type: 'system'; id: string }
  | { type: 'component'; id: string };

export const EquipmentPage: React.FC = () => {
  const {
    state,
    currentUser,
    visibleWorkOrders,
    openQuickCreateWorkOrder,
    addEngine,
    updateEngine,
    deleteEngine,
    addSystem,
    deleteSystem,
    addComponent,
    deleteComponent,
  } = useApp();

  const canManage = hasPermission(currentUser, 'manage_equipment');
  const canCreateOrder = hasPermission(currentUser, 'create_workorder');
  const denyHint = getPermissionDenyReason(currentUser, 'manage_equipment');

  const [selected, setSelected] = useState<SelectedNode>({
    type: 'engine',
    id: state.engines[0]?.id || '',
  });
  const [show3DTwin, setShow3DTwin] = useState(true);
  const [localCreateDraft, setLocalCreateDraft] =
    useState<QuickCreateDraft | null>(null);
  const [localDetailOrderId, setLocalDetailOrderId] = useState<string | null>(
    null
  );
  const [treeSearch, setTreeSearch] = useState('');
  const [expandedEngines, setExpandedEngines] = useState<Set<string>>(
    () => new Set(state.engines.map((e) => e.id))
  );
  const [expandedSystems, setExpandedSystems] = useState<Set<string>>(
    () => new Set(state.systems.slice(0, 5).map((s) => s.id))
  );

  // 新增/编辑整机弹窗状态
  const [engineModalMode, setEngineModalMode] = useState<
    null | 'create' | 'edit'
  >(null);
  const [engineForm, setEngineForm] = useState<Partial<EngineModel>>({});
  const [engineTemplateId, setEngineTemplateId] = useState<string>('');
  const [engineError, setEngineError] = useState('');

  // 新增一级系统弹窗状态
  const [sysModalEngineId, setSysModalEngineId] = useState<string | null>(null);
  const [sysForm, setSysForm] = useState<Omit<EquipmentSystem, 'id' | 'engineId'>>({
    code: '',
    name: '',
    category: '燃油与喷射',
    maintainerTeam: '主机机械组',
    inspectionCycleDays: 15,
    status: '运行中',
    specs: '',
    description: '',
  });
  const [sysError, setSysError] = useState('');

  // 新增二级部件弹窗状态
  const [compModalSystemId, setCompModalSystemId] = useState<string | null>(
    null
  );
  const [compForm, setCompForm] = useState({
    code: '',
    name: '',
    partNumber: '',
    materialOrSpec: '',
    unitQuantity: 1,
    serviceLifeHours: 10000,
    currentHours: 0,
    criticality: '重要' as EquipmentComponent['criticality'],
    status: '运行中' as EquipmentStatus,
    recommendedSpareCode: '',
    description: '',
  });
  const [compError, setCompError] = useState('');

  // 删除确认弹窗
  const [deleteConfirm, setDeleteConfirm] = useState<null | {
    type: 'engine' | 'system' | 'component';
    id: string;
    name: string;
  }>(null);

  // Esc 快捷关闭弹窗
  useEffect(() => {
    const hasOpenModal = Boolean(
      deleteConfirm || compModalSystemId || sysModalEngineId || engineModalMode
    );
    if (!hasOpenModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteConfirm) setDeleteConfirm(null);
      else if (compModalSystemId) setCompModalSystemId(null);
      else if (sysModalEngineId) setSysModalEngineId(null);
      else if (engineModalMode) setEngineModalMode(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteConfirm, compModalSystemId, sysModalEngineId, engineModalMode]);

  const kw = treeSearch.trim().toLowerCase();

  // 过滤三级树
  const filteredTree = useMemo(() => {
    return state.engines
      .map((engine) => {
        const engineMatches =
          !kw ||
          engine.name.toLowerCase().includes(kw) ||
          engine.code.toLowerCase().includes(kw) ||
          engine.vesselName.toLowerCase().includes(kw);

        const sysList = state.systems
          .filter((s) => s.engineId === engine.id)
          .map((sys) => {
            const sysMatches =
              !kw ||
              sys.name.toLowerCase().includes(kw) ||
              sys.code.toLowerCase().includes(kw);

            const comps = state.components.filter((c) => {
              if (c.systemId !== sys.id) return false;
              if (!kw || engineMatches || sysMatches) return true;
              return (
                c.name.toLowerCase().includes(kw) ||
                c.code.toLowerCase().includes(kw) ||
                c.partNumber.toLowerCase().includes(kw)
              );
            });

            if (kw && !engineMatches && !sysMatches && comps.length === 0) {
              return null;
            }
            return { sys, comps };
          })
          .filter(Boolean) as Array<{
          sys: (typeof state.systems)[number];
          comps: EquipmentComponent[];
        }>;

        if (kw && !engineMatches && sysList.length === 0) {
          return null;
        }
        return { engine, systems: sysList };
      })
      .filter(Boolean) as Array<{
      engine: EngineModel;
      systems: Array<{
        sys: (typeof state.systems)[number];
        comps: EquipmentComponent[];
      }>;
    }>;
  }, [state.engines, state.systems, state.components, kw]);

  const toggleEngine = (id: string) => {
    setExpandedEngines((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSystem = (id: string) => {
    setExpandedSystems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedEngines(new Set(state.engines.map((e) => e.id)));
    setExpandedSystems(new Set(state.systems.map((s) => s.id)));
  };

  const collapseAll = () => {
    setExpandedEngines(new Set());
    setExpandedSystems(new Set());
  };

  // 当前选中节点的详情数据
  const selectedEngine =
    selected.type === 'engine'
      ? state.engines.find((e) => e.id === selected.id)
      : selected.type === 'system'
        ? state.engines.find(
            (e) =>
              e.id ===
              state.systems.find((s) => s.id === selected.id)?.engineId
          )
        : state.engines.find(
            (e) =>
              e.id ===
              state.components.find((c) => c.id === selected.id)?.engineId
          );

  const selectedSystem =
    selected.type === 'system'
      ? state.systems.find((s) => s.id === selected.id)
      : selected.type === 'component'
        ? state.systems.find(
            (s) =>
              s.id ===
              state.components.find((c) => c.id === selected.id)?.systemId
          )
        : undefined;

  const selectedComponent =
    selected.type === 'component'
      ? state.components.find((c) => c.id === selected.id)
      : undefined;

  const relatedFaults = useMemo(() => {
    if (selected.type === 'component') {
      return state.faults.filter((f) => f.componentId === selected.id);
    }
    if (selected.type === 'system') {
      return state.faults.filter((f) => f.systemId === selected.id);
    }
    return state.faults.filter((f) => f.engineId === selected.id);
  }, [selected, state.faults]);

  const relatedOrders = useMemo(() => {
    if (selected.type === 'component') {
      return visibleWorkOrders.filter((w) => w.componentId === selected.id);
    }
    if (selected.type === 'system') {
      return visibleWorkOrders.filter((w) => w.systemId === selected.id);
    }
    return visibleWorkOrders.filter((w) => w.engineId === selected.id);
  }, [selected, visibleWorkOrders]);

  const openCreateEngineModal = () => {
    setEngineError('');
    setEngineTemplateId(state.engines[0]?.id || '');
    setEngineForm({
      code: `MD-NEW-${String(state.engines.length + 1).padStart(2, '0')}`,
      name: '',
      modelSeries: '',
      powerKw: 3000,
      ratedRpm: 1000,
      cylinders: '12缸 V型',
      boreStrokeMm: '240 × 275 mm',
      vesselName: '',
      cabinLocation: '主机舱 1#位',
      serialNo: `SN-${Date.now().toString().slice(-6)}`,
      manufacturer: '中船动力集团',
      commissionDate: '2026-12-01',
      runningHours: 0,
      nextOverhaulHours: 8000,
      lastOverhaulDate: '2026-12-01',
      nextMaintenanceDate: '2027-06-01',
      status: '运行中',
      description: '',
    });
    setEngineModalMode('create');
  };

  const openEditEngineModal = (eng: EngineModel) => {
    setEngineError('');
    setEngineForm({ ...eng });
    setEngineModalMode('edit');
  };

  const handleSaveEngine = (e: React.FormEvent) => {
    e.preventDefault();
    setEngineError('');
    if (!engineForm.code?.trim()) {
      setEngineError('请填写整机编码。');
      return;
    }
    if (!engineForm.name?.trim()) {
      setEngineError('请填写整机名称。');
      return;
    }
    if (!engineForm.vesselName?.trim()) {
      setEngineError('请填写配装船舶名称。');
      return;
    }
    const powerKw = Number(engineForm.powerKw);
    const ratedRpm = Number(engineForm.ratedRpm ?? 1000);
    const runningHours = Number(engineForm.runningHours ?? 0);
    const nextOverhaulHours =
      engineForm.nextOverhaulHours !== undefined &&
      String(engineForm.nextOverhaulHours) !== ''
        ? Number(engineForm.nextOverhaulHours)
        : undefined;

    if (!Number.isFinite(powerKw) || powerKw <= 0) {
      setEngineError('额定功率必须为大于 0 的正数（不可为负数或 0）。');
      return;
    }
    if (!Number.isFinite(ratedRpm) || ratedRpm <= 0) {
      setEngineError('额定转速必须为大于 0 的正数。');
      return;
    }
    if (!Number.isFinite(runningHours) || runningHours < 0) {
      setEngineError('累计运行小时不能为负数。');
      return;
    }
    if (
      nextOverhaulHours !== undefined &&
      (!Number.isFinite(nextOverhaulHours) || nextOverhaulHours <= 0)
    ) {
      setEngineError('下次计划大修小时数必须为正数。');
      return;
    }

    const payload = {
      ...engineForm,
      code: engineForm.code.trim(),
      name: engineForm.name.trim(),
      vesselName: engineForm.vesselName.trim(),
      powerKw,
      ratedRpm,
      runningHours,
      nextOverhaulHours,
    };

    if (engineModalMode === 'create') {
      const res = addEngine(
        payload as Omit<EngineModel, 'id'>,
        engineTemplateId || undefined
      );
      if (res.ok && res.data) {
        setSelected({ type: 'engine', id: res.data.id });
        setExpandedEngines((prev) => new Set(prev).add(res.data!.id));
        setEngineModalMode(null);
      } else {
        setEngineError(res.message);
      }
    } else if (engineModalMode === 'edit' && engineForm.id) {
      const res = updateEngine(payload as EngineModel);
      if (res.ok) setEngineModalMode(null);
      else setEngineError(res.message);
    }
  };

  const openCreateSystemModal = (engine: EngineModel) => {
    setSysError('');
    const existingCount = state.systems.filter(
      (s) => s.engineId === engine.id
    ).length;
    setSysForm({
      code: `${engine.code}-SYS-${String(existingCount + 1).padStart(2, '0')}`,
      name: '',
      category: '燃油与喷射',
      maintainerTeam: '主机机械组',
      inspectionCycleDays: 15,
      status: '运行中',
      specs: '按船级社 PMS 周期执行点检与工况监测',
      description: '',
    });
    setSysModalEngineId(engine.id);
  };

  const handleCreateSystem = (e: React.FormEvent) => {
    e.preventDefault();
    setSysError('');
    if (!sysModalEngineId) return;
    if (!sysForm.code.trim() || !sysForm.name.trim()) {
      setSysError('请填写一级系统编码与系统名称。');
      return;
    }
    if (
      !Number.isFinite(Number(sysForm.inspectionCycleDays)) ||
      Number(sysForm.inspectionCycleDays) <= 0
    ) {
      setSysError('点检周期天数必须为大于 0 的正数。');
      return;
    }
    const res = addSystem({
      engineId: sysModalEngineId,
      ...sysForm,
      code: sysForm.code.trim(),
      name: sysForm.name.trim(),
      inspectionCycleDays: Number(sysForm.inspectionCycleDays),
    });
    if (res.ok && res.data) {
      setExpandedEngines((prev) => new Set(prev).add(sysModalEngineId));
      setExpandedSystems((prev) => new Set(prev).add(res.data!.id));
      setSelected({ type: 'system', id: res.data.id });
      setSysModalEngineId(null);
    } else {
      setSysError(res.message);
    }
  };

  const openCreateComponentModal = (sysId: string) => {
    setCompError('');
    const sys = state.systems.find((s) => s.id === sysId);
    const existingCount = state.components.filter(
      (c) => c.systemId === sysId
    ).length;
    setCompForm({
      code: `${sys?.code || 'CMP'}-${String(existingCount + 1).padStart(2, '0')}`,
      name: '',
      partNumber: '',
      materialOrSpec: '',
      unitQuantity: 1,
      serviceLifeHours: 10000,
      currentHours: 0,
      criticality: '重要',
      status: '运行中',
      recommendedSpareCode: '',
      description: '',
    });
    setCompModalSystemId(sysId);
  };

  const handleCreateComponent = (e: React.FormEvent) => {
    e.preventDefault();
    setCompError('');
    if (!compModalSystemId) return;
    const sys = state.systems.find((s) => s.id === compModalSystemId);
    if (!sys) return;
    if (!compForm.name.trim() || !compForm.code.trim()) {
      setCompError('请填写部件名称与部件编码。');
      return;
    }
    if (Number(compForm.unitQuantity) <= 0 || Number(compForm.serviceLifeHours) <= 0) {
      setCompError('装机数量与额定寿命小时必须为大于 0 的正数。');
      return;
    }
    if (Number(compForm.currentHours) < 0) {
      setCompError('当前服役小时不能为负数。');
      return;
    }
    const res = addComponent({
      ...compForm,
      engineId: sys.engineId,
      systemId: sys.id,
      code: compForm.code.trim(),
      name: compForm.name.trim(),
      unitQuantity: Number(compForm.unitQuantity),
      serviceLifeHours: Number(compForm.serviceLifeHours),
      currentHours: Number(compForm.currentHours),
    });
    if (res.ok && res.data) {
      setExpandedSystems((prev) => new Set(prev).add(sys.id));
      setSelected({ type: 'component', id: res.data.id });
      setCompModalSystemId(null);
    } else {
      setCompError(res.message);
    }
  };

  const handleConfirmDeleteNode = () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.type === 'engine') {
      const fallback = state.engines.find((e) => e.id !== deleteConfirm.id);
      const res = deleteEngine(deleteConfirm.id);
      if (res.ok && fallback) {
        setSelected({ type: 'engine', id: fallback.id });
      }
    } else if (deleteConfirm.type === 'system') {
      const parentEngineId =
        state.systems.find((s) => s.id === deleteConfirm.id)?.engineId ||
        state.engines[0]?.id ||
        '';
      const res = deleteSystem(deleteConfirm.id);
      if (res.ok && parentEngineId) {
        setSelected({ type: 'engine', id: parentEngineId });
      }
    } else if (deleteConfirm.type === 'component') {
      const parentSystemId =
        state.components.find((c) => c.id === deleteConfirm.id)?.systemId || '';
      const res = deleteComponent(deleteConfirm.id);
      if (res.ok && parentSystemId) {
        setSelected({ type: 'system', id: parentSystemId });
      }
    }
    setDeleteConfirm(null);
  };

  return (
    <div className="space-y-5">
      {/* 页头 */}
      <div className="rounded-2xl surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5 tracking-tight">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-navy-800 to-sky-700 text-white flex items-center justify-center shadow-sm">
              <FolderTree className="w-4 h-4" />
            </span>
            船用柴油机设备管理与三维数字孪生中心
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            当前在管 <strong className="text-slate-700">{state.engines.length}</strong> 台船用柴油机整机台账，集成交互式三维数字模型（四色健康预警 · 点击查看档案与维修记录 · 点击故障部件直接建单）与三级结构台账
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="btn-toggle-3d-twin"
            onClick={() => setShow3DTwin((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              show3DTwin
                ? 'bg-slate-900 text-cyan-300 border-slate-800 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Box className="w-4 h-4" />
            {show3DTwin ? '收起三维数字模型' : '展开三维数字模型'}
          </button>
          <button
            type="button"
            disabled={!canManage}
            title={!canManage ? denyHint : '新增整机设备台账'}
            onClick={openCreateEngineModal}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              canManage
                ? 'bg-gradient-to-r from-navy-800 to-sky-700 text-white hover:from-navy-700 hover:to-sky-600 shadow-md shadow-navy-900/15'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
            }`}
          >
            <Plus className="w-4 h-4" />
            新增整机台账
          </button>
        </div>
      </div>

      {/* ⭐⭐⭐⭐⭐ 交互式船用柴油机三维数字模型舱（四色健康状态 + 点击查看档案/历史记录 + 点击故障件直接建单 + 三型切换） */}
      {show3DTwin && state.engines.length > 0 && (
        <DieselEngineDigitalTwin3D
          selectedEngineId={selectedEngine?.id || state.engines[0].id}
          selectedComponentId={
            selected.type === 'component' ? selected.id : undefined
          }
          onSelectEngine={(engId) => {
            setSelected({ type: 'engine', id: engId });
            setExpandedEngines((prev) => new Set(prev).add(engId));
          }}
          onSelectComponent={(comp) => {
            setSelected({ type: 'component', id: comp.id });
            setExpandedEngines((prev) => new Set(prev).add(comp.engineId));
            setExpandedSystems((prev) => new Set(prev).add(comp.systemId));
          }}
          onCreateWorkOrder={(draft) => {
            if (canCreateOrder) {
              setLocalCreateDraft(draft);
            } else {
              openQuickCreateWorkOrder(draft);
            }
          }}
          onOpenWorkOrderDetail={(orderId) => setLocalDetailOrderId(orderId)}
        />
      )}

      {/* 在管主机整机台账概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {state.engines.map((eng) => {
          const sysCount = state.systems.filter(
            (s) => s.engineId === eng.id
          ).length;
          const cmpCount = state.components.filter(
            (c) => c.engineId === eng.id
          ).length;
          const openOrderCount = visibleWorkOrders.filter(
            (w) => w.engineId === eng.id && w.status !== '已验收'
          ).length;
          const isSelectedEngine =
            selected.type === 'engine' && selected.id === eng.id;
          const pmsRemaining =
            eng.nextOverhaulHours !== undefined
              ? eng.nextOverhaulHours - eng.runningHours
              : null;
          const isPmsWarning = pmsRemaining !== null && pmsRemaining <= 200;
          return (
            <div
              key={eng.id}
              onClick={() => {
                setSelected({ type: 'engine', id: eng.id });
                setExpandedEngines((prev) => new Set(prev).add(eng.id));
              }}
              className={`cursor-pointer rounded-2xl surface-card surface-card-hover p-4 relative overflow-hidden ${
                isSelectedEngine
                  ? 'border-sky-500 ring-2 ring-sky-500/20'
                  : ''
              }`}
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-navy-800 via-sky-500 to-cyan-400" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                      {eng.code}
                    </span>
                    {isPmsWarning && pmsRemaining !== null && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                        PMS {pmsRemaining <= 0 ? '已到大修期' : `余 ${pmsRemaining}h`}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-1.5 leading-snug">
                    {eng.name}
                  </h3>
                </div>
                <EquipmentStatusBadge status={eng.status} />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                <div>
                  <div className="text-slate-400">额定功率</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {eng.powerKw} kW
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">额定转速</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {eng.ratedRpm} rpm
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">运行小时</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {eng.runningHours.toLocaleString()} h
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span className="truncate flex items-center gap-1">
                  <Anchor className="w-3.5 h-3.5 text-navy-600 shrink-0" />
                  {eng.vesselName}
                </span>
                <span className="shrink-0">
                  {sysCount}系统 / {cmpCount}部件 ·{' '}
                  <strong
                    className={
                      openOrderCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }
                  >
                    {openOrderCount}待办
                  </strong>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 主体：左侧三级树 + 右侧节点详情 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 左侧三级树面板 */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">
                设备三级结构树
              </span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={expandAll}
                  className="text-navy-700 hover:underline font-medium"
                >
                  全部展开
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="text-slate-500 hover:text-slate-800"
                >
                  全部收起
                </button>
              </div>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={treeSearch}
                onChange={(e) => setTreeSearch(e.target.value)}
                placeholder="检索整机、一级系统、二级部件或图号..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-600/20 focus:border-navy-600"
              />
            </div>
          </div>

          <div className="p-2.5 max-h-[640px] overflow-y-auto space-y-1">
            {filteredTree.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                未匹配到符合关键词的设备节点
              </div>
            ) : (
              filteredTree.map(({ engine, systems }) => {
                const engExpanded = Boolean(kw) || expandedEngines.has(engine.id);
                const engSelected =
                  selected.type === 'engine' && selected.id === engine.id;

                return (
                  <div key={engine.id} className="select-none">
                    {/* Level 1: 整机（语义化按钮，支持键盘 Tab 聚焦操作） */}
                    <div
                      className={`flex items-center gap-1 px-1.5 rounded-lg text-xs transition ${
                        engSelected
                          ? 'bg-navy-800 text-white font-semibold shadow-sm'
                          : 'text-slate-800 hover:bg-slate-100 font-medium'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleEngine(engine.id)}
                        className="p-1 rounded hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                        aria-expanded={engExpanded}
                        aria-label={`展开或收起${engine.name}`}
                      >
                        {engExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSelected({ type: 'engine', id: engine.id })
                        }
                        aria-current={engSelected ? 'true' : undefined}
                        className="flex-1 min-w-0 flex items-center gap-1.5 py-2 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                      >
                        <Cpu
                          className={`w-4 h-4 shrink-0 ${engSelected ? 'text-sky-300' : 'text-navy-700'}`}
                        />
                        <span className="truncate flex-1">{engine.name}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                            engSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {systems.length}系统
                        </span>
                      </button>
                    </div>

                    {/* Level 2: 一级系统 */}
                    {engExpanded && (
                      <div className="ml-4 pl-2 border-l border-slate-200 mt-1 space-y-1">
                        {systems.map(({ sys, comps }) => {
                          const sysExpanded =
                            Boolean(kw) || expandedSystems.has(sys.id);
                          const sysSelected =
                            selected.type === 'system' &&
                            selected.id === sys.id;
                          return (
                            <div key={sys.id}>
                              <div
                                className={`flex items-center gap-1 px-1.5 rounded-md text-xs transition ${
                                  sysSelected
                                    ? 'bg-sky-100 text-navy-900 font-semibold'
                                    : 'text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleSystem(sys.id)}
                                  className="p-1 rounded hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                                  aria-expanded={sysExpanded}
                                  aria-label={`展开或收起${sys.name}`}
                                >
                                  {sysExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelected({ type: 'system', id: sys.id })
                                  }
                                  aria-current={sysSelected ? 'true' : undefined}
                                  className="flex-1 min-w-0 flex items-center gap-1.5 py-1.5 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
                                >
                                  <Layers className="w-3.5 h-3.5 shrink-0 text-sky-600" />
                                  <span className="truncate flex-1">
                                    {sys.name}
                                  </span>
                                  <span className="text-[10px] text-slate-400 shrink-0">
                                    {comps.length}
                                  </span>
                                </button>
                              </div>

                              {/* Level 3: 二级部件 */}
                              {sysExpanded && (
                                <div className="ml-4 pl-2 border-l border-slate-200 mt-0.5 space-y-0.5">
                                  {comps.map((comp) => {
                                    const cmpSelected =
                                      selected.type === 'component' &&
                                      selected.id === comp.id;
                                    const statusDot =
                                      comp.status === '运行中'
                                        ? 'bg-emerald-500'
                                        : comp.status === '维护中'
                                          ? 'bg-amber-500'
                                          : 'bg-rose-500';
                                    return (
                                      <button
                                        key={comp.id}
                                        type="button"
                                        onClick={() =>
                                          setSelected({
                                            type: 'component',
                                            id: comp.id,
                                          })
                                        }
                                        aria-current={
                                          cmpSelected ? 'true' : undefined
                                        }
                                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                                          cmpSelected
                                            ? 'text-navy-900 font-semibold border border-navy-200 bg-sky-50'
                                            : 'text-slate-600 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Cog className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                        <span className="truncate flex-1">
                                          {comp.name}
                                        </span>
                                        <span
                                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot}`}
                                          title={comp.status}
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 右侧节点详情面板 */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* 整机详情 */}
          {selected.type === 'engine' && selectedEngine && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-navy-800 text-white text-xs font-medium">
                      整机节点
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {selectedEngine.code}
                    </span>
                    <EquipmentStatusBadge status={selectedEngine.status} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-2">
                    {selectedEngine.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {selectedEngine.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-add-system"
                    disabled={!canManage}
                    title={!canManage ? denyHint : '为此整机新增一级子系统'}
                    onClick={() => openCreateSystemModal(selectedEngine)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      canManage
                        ? 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
                        : 'border-slate-100 text-slate-400 bg-slate-50 cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    新增一级系统
                  </button>
                  <button
                    type="button"
                    disabled={!canManage}
                    title={!canManage ? denyHint : '编辑整机台账'}
                    onClick={() => openEditEngineModal(selectedEngine)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      canManage
                        ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        : 'border-slate-100 text-slate-400 bg-slate-50 cursor-not-allowed'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    编辑台账
                  </button>
                  <button
                    type="button"
                    data-testid="btn-delete-engine"
                    disabled={!canManage}
                    title={!canManage ? denyHint : '删除该整机台账及其下属系统部件'}
                    onClick={() =>
                      setDeleteConfirm({
                        type: 'engine',
                        id: selectedEngine.id,
                        name: selectedEngine.name,
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                      canManage
                        ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                        : 'border-slate-100 text-slate-400 bg-slate-50 cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    删除整机
                  </button>
                  {canCreateOrder && (
                    <button
                      type="button"
                      onClick={() =>
                        openQuickCreateWorkOrder({ engineId: selectedEngine.id })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 text-white hover:bg-sky-700"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      快速报修新建工单
                    </button>
                  )}
                </div>
              </div>

              {/* PMS 运转小时预防性维保条 */}
              {selectedEngine.nextOverhaulHours !== undefined && (() => {
                const rem =
                  selectedEngine.nextOverhaulHours - selectedEngine.runningHours;
                const isWarn = rem <= 200;
                return (
                  <div
                    className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                      isWarn
                        ? 'bg-amber-50/90 border-amber-200 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Gauge
                        className={`w-4 h-4 shrink-0 ${
                          isWarn ? 'text-amber-600' : 'text-sky-600'
                        }`}
                      />
                      <span>
                        <strong>PMS 计划大修监测：</strong>当前累计{' '}
                        <span className="font-mono font-bold">
                          {selectedEngine.runningHours.toLocaleString()} h
                        </span>{' '}
                        / 下次计划大修{' '}
                        <span className="font-mono font-bold">
                          {selectedEngine.nextOverhaulHours.toLocaleString()} h
                        </span>
                        （
                        {rem <= 0 ? (
                          <strong className="text-rose-700">
                            已超期 {Math.abs(rem)} h，请立即安排停机吊缸大修
                          </strong>
                        ) : (
                          <span>
                            剩余{' '}
                            <strong
                              className={
                                isWarn ? 'text-amber-800' : 'text-emerald-700'
                              }
                            >
                              {rem} h
                            </strong>
                            {isWarn ? '（< 200 h 预警）' : ''}
                          </span>
                        )}
                        ）
                      </span>
                    </div>
                    {isWarn && canCreateOrder && (
                      <button
                        type="button"
                        onClick={() =>
                          openQuickCreateWorkOrder({
                            engineId: selectedEngine.id,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
                      >
                        一键转预防性保养工单
                      </button>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {[
                  ['系列型号', selectedEngine.modelSeries],
                  ['额定功率', `${selectedEngine.powerKw} kW`],
                  ['额定转速', `${selectedEngine.ratedRpm} rpm`],
                  ['缸数布置', selectedEngine.cylinders],
                  ['缸径×行程', selectedEngine.boreStrokeMm],
                  ['出厂编号', selectedEngine.serialNo],
                  ['配装船舶', selectedEngine.vesselName],
                  ['安装机舱位', selectedEngine.cabinLocation],
                  ['制造厂家', selectedEngine.manufacturer],
                  ['投运日期', selectedEngine.commissionDate],
                  ['累计运行小时', `${selectedEngine.runningHours.toLocaleString()} h`],
                  ['上次大修 / 下次保养', `${selectedEngine.lastOverhaulDate} / ${selectedEngine.nextMaintenanceDate}`],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="bg-slate-50 rounded-lg p-3 border border-slate-100"
                  >
                    <div className="text-slate-400">{label}</div>
                    <div className="font-semibold text-slate-800 mt-1">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 一级系统详情 */}
          {selected.type === 'system' && selectedSystem && selectedEngine && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="px-2 py-0.5 rounded bg-sky-700 text-white font-medium">
                      一级系统节点
                    </span>
                    <span>{selectedEngine.name.split(' ')[0]}</span>
                    <span>/</span>
                    <span className="font-mono">{selectedSystem.code}</span>
                    <EquipmentStatusBadge status={selectedSystem.status} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-2">
                    {selectedSystem.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {selectedSystem.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-add-component"
                    disabled={!canManage}
                    title={!canManage ? denyHint : '向此系统新增二级部件'}
                    onClick={() => openCreateComponentModal(selectedSystem.id)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      canManage
                        ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        : 'border-slate-100 text-slate-400 bg-slate-50 cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    新增二级部件
                  </button>
                  <button
                    type="button"
                    data-testid="btn-delete-system"
                    disabled={!canManage}
                    title={!canManage ? denyHint : '删除该一级系统'}
                    onClick={() =>
                      setDeleteConfirm({
                        type: 'system',
                        id: selectedSystem.id,
                        name: selectedSystem.name,
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                      canManage
                        ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                        : 'border-slate-100 text-slate-400 bg-slate-50 cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    删除系统
                  </button>
                  {canCreateOrder && (
                    <button
                      type="button"
                      onClick={() =>
                        openQuickCreateWorkOrder({
                          engineId: selectedEngine.id,
                          systemId: selectedSystem.id,
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 text-white hover:bg-sky-700"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      报修此系统
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-400">所属分类</div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {selectedSystem.category}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-400">责任班组</div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {selectedSystem.maintainerTeam}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-400">点检周期</div>
                  <div className="font-semibold text-slate-800 mt-1">
                    每 {selectedSystem.inspectionCycleDays} 天
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-400">下辖部件数</div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {
                      state.components.filter(
                        (c) => c.systemId === selectedSystem.id
                      ).length
                    }{' '}
                    个
                  </div>
                </div>
              </div>

              <div className="bg-sky-50/60 border border-sky-100 rounded-lg p-3 text-xs text-slate-700">
                <span className="font-semibold text-sky-900">技术规格指标：</span>
                {selectedSystem.specs}
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-2">
                  下属二级关键部件清单（点击查看部件详情）
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">部件编码</th>
                        <th className="py-2 px-3">部件名称</th>
                        <th className="py-2 px-3">重要度</th>
                        <th className="py-2 px-3">寿命进度</th>
                        <th className="py-2 px-3">状态</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {state.components
                        .filter((c) => c.systemId === selectedSystem.id)
                        .map((c) => {
                          const pct = Math.min(
                            100,
                            Math.round((c.currentHours / c.serviceLifeHours) * 100)
                          );
                          return (
                            <tr
                              key={c.id}
                              onClick={() =>
                                setSelected({ type: 'component', id: c.id })
                              }
                              className="hover:bg-sky-50/50 cursor-pointer"
                            >
                              <td className="py-2 px-3 font-mono text-slate-500">
                                {c.code}
                              </td>
                              <td className="py-2 px-3 font-medium text-navy-800">
                                {c.name}
                              </td>
                              <td className="py-2 px-3">{c.criticality}</td>
                              <td className="py-2 px-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        pct >= 85
                                          ? 'bg-rose-500'
                                          : pct >= 65
                                            ? 'bg-amber-500'
                                            : 'bg-emerald-500'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="text-slate-500">{pct}%</span>
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                <EquipmentStatusBadge status={c.status} />
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 二级部件详情 */}
          {selected.type === 'component' &&
            selectedComponent &&
            selectedSystem &&
            selectedEngine && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="px-2 py-0.5 rounded bg-teal-700 text-white font-medium">
                        二级部件节点
                      </span>
                      <span>{selectedEngine.name.split(' ')[0]}</span>
                      <span>/</span>
                      <span>{selectedSystem.name}</span>
                      <span>/</span>
                      <span className="font-mono">{selectedComponent.code}</span>
                      <EquipmentStatusBadge status={selectedComponent.status} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-2">
                      {selectedComponent.name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      {selectedComponent.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="btn-delete-component"
                      disabled={!canManage}
                      title={!canManage ? denyHint : '删除该二级部件'}
                      onClick={() =>
                        setDeleteConfirm({
                          type: 'component',
                          id: selectedComponent.id,
                          name: selectedComponent.name,
                        })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium border ${
                        canManage
                          ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                          : 'border-slate-100 text-slate-400 bg-slate-50 cursor-not-allowed'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      删除部件
                    </button>
                    {canCreateOrder && (
                      <button
                        type="button"
                        onClick={() =>
                          openQuickCreateWorkOrder({
                            engineId: selectedEngine.id,
                            systemId: selectedSystem.id,
                            componentId: selectedComponent.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-sky-600 text-white hover:bg-sky-700 shadow-sm"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        以此部件快速报修
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                    <div className="text-slate-400">图号 / 件号</div>
                    <div className="font-mono font-semibold text-slate-800 mt-1">
                      {selectedComponent.partNumber}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                    <div className="text-slate-400">单机配装数量</div>
                    <div className="font-mono font-semibold text-slate-800 mt-1">
                      {selectedComponent.unitQuantity ?? 1} 件/台
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                    <div className="text-slate-400">重要度分级</div>
                    <div className="font-semibold text-slate-800 mt-1">
                      {selectedComponent.criticality}部件
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                    <div className="text-slate-400">推荐备件编码</div>
                    <div className="font-mono font-semibold text-navy-700 mt-1">
                      {selectedComponent.recommendedSpareCode}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-4 bg-slate-50 rounded-lg p-3 border border-slate-100">
                    <div className="text-slate-400">规格参数与材质说明</div>
                    <div className="font-medium text-slate-800 mt-1">
                      {selectedComponent.materialOrSpec}
                    </div>
                  </div>
                </div>

                {/* 部件运行寿命进度 */}
                {(() => {
                  const pct = Math.min(
                    100,
                    Math.round(
                      (selectedComponent.currentHours /
                        selectedComponent.serviceLifeHours) *
                        100
                    )
                  );
                  return (
                    <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-700">
                          部件服役寿命消耗监测
                        </span>
                        <span className="font-mono text-slate-600">
                          {selectedComponent.currentHours.toLocaleString()} h /{' '}
                          {selectedComponent.serviceLifeHours.toLocaleString()} h (
                          {pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 85
                              ? 'bg-rose-500'
                              : pct >= 65
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

          {/* 关联标准故障库 & 关联历史维修工单 */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-slate-800">
                  节点关联标准故障库 ({relatedFaults.length})
                </h4>
              </div>
              {relatedFaults.length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center">
                  当前节点暂无已录入标准故障条目
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {relatedFaults.map((flt) => (
                    <div
                      key={flt.id}
                      className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/70 hover:bg-slate-50 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <FaultLevelBadge level={flt.faultLevel} />
                          <span className="text-xs font-mono text-slate-400">
                            {flt.code}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-1">
                          {flt.faultName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          备件提示：
                          {flt.spareParts
                            .map((s) => `${s.partName}×${s.quantity}${s.unit}`)
                            .join('、') || '无'}
                        </div>
                      </div>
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
                          className="shrink-0 text-[11px] px-2 py-1 rounded bg-white border border-slate-200 text-sky-700 hover:bg-sky-50 font-medium"
                        >
                          建工单
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <h4 className="text-sm font-semibold text-slate-800 mb-3">
                节点历史维修工单记录 ({relatedOrders.length})
              </h4>
              {relatedOrders.length === 0 ? (
                <div className="text-xs text-slate-400 py-6 text-center">
                  当前节点暂无维修工单记录
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {relatedOrders.map((wo) => (
                    <button
                      key={wo.id}
                      type="button"
                      onClick={() => setLocalDetailOrderId(wo.id)}
                      className="w-full text-left p-2.5 rounded-lg border border-slate-100 bg-slate-50/70 hover:bg-sky-50/60 hover:border-sky-200 transition space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-navy-800">
                          {wo.orderNo}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <FaultLevelBadge level={wo.faultLevel} />
                          <StatusBadge status={wo.status} />
                        </div>
                      </div>
                      <div className="text-xs text-slate-700 line-clamp-2">
                        {wo.faultDescription}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center justify-between">
                        <span>报修：{wo.reportedBy}</span>
                        <span>
                          承修：{wo.assigneeName || '待派单'} · {wo.createdAt}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 新增/编辑整机台账弹窗 */}
      {engineModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="engine-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-navy-900 text-white shrink-0">
              <h3 id="engine-modal-title" className="text-sm font-semibold">
                {engineModalMode === 'create'
                  ? '新增船用柴油机整机台账'
                  : '编辑整机台账信息'}
              </h3>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setEngineModalMode(null)}
                className="text-slate-300 hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              noValidate
              onSubmit={handleSaveEngine}
              className="p-5 space-y-4 text-xs overflow-y-auto"
            >
              {engineError && (
                <div
                  role="alert"
                  data-testid="engine-form-error"
                  className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-medium"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{engineError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    整机编码 *
                  </label>
                  <input
                    required
                    value={engineForm.code || ''}
                    onChange={(e) =>
                      setEngineForm({ ...engineForm, code: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    整机名称 *
                  </label>
                  <input
                    required
                    placeholder="如：12PA6V-280STC 船用主机"
                    value={engineForm.name || ''}
                    onChange={(e) =>
                      setEngineForm({ ...engineForm, name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    配装船舶 *
                  </label>
                  <input
                    required
                    value={engineForm.vesselName || ''}
                    onChange={(e) =>
                      setEngineForm({
                        ...engineForm,
                        vesselName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    运行状态
                  </label>
                  <select
                    value={engineForm.status || '运行中'}
                    onChange={(e) =>
                      setEngineForm({
                        ...engineForm,
                        status: e.target.value as EquipmentStatus,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="运行中">运行中</option>
                    <option value="维护中">维护中</option>
                    <option value="停机检修">停机检修</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    额定功率 (kW) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    data-testid="input-engine-power"
                    value={engineForm.powerKw ?? ''}
                    onChange={(e) =>
                      setEngineForm({
                        ...engineForm,
                        powerKw: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    额定转速 (rpm) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={engineForm.ratedRpm ?? 1000}
                    onChange={(e) =>
                      setEngineForm({
                        ...engineForm,
                        ratedRpm: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    累计运行小时 (h)
                  </label>
                  <input
                    type="number"
                    min="0"
                    data-testid="input-engine-rh"
                    value={engineForm.runningHours ?? 0}
                    onChange={(e) =>
                      setEngineForm({
                        ...engineForm,
                        runningHours: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    下次计划大修小时 (PMS, h)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={engineForm.nextOverhaulHours ?? ''}
                    placeholder="如：8000"
                    onChange={(e) =>
                      setEngineForm({
                        ...engineForm,
                        nextOverhaulHours: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              {engineModalMode === 'create' && (
                <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-1.5">
                  <label className="block font-semibold text-navy-900">
                    自动初始化一级系统、二级部件与标准故障模板（推荐）
                  </label>
                  <select
                    data-testid="select-engine-template"
                    value={engineTemplateId}
                    onChange={(e) => setEngineTemplateId(e.target.value)}
                    className="w-full px-3 py-2 border border-sky-200 rounded-lg bg-white"
                  >
                    <option value="">
                      不套用模板（新建空白整机，后续手动新增一级系统）
                    </option>
                    {state.engines.map((tpl) => {
                      const sCnt = state.systems.filter(
                        (s) => s.engineId === tpl.id
                      ).length;
                      const cCnt = state.components.filter(
                        (c) => c.engineId === tpl.id
                      ).length;
                      return (
                        <option key={tpl.id} value={tpl.id}>
                          按「{tpl.name}」结构初始化（{sCnt} 一级系统 / {cCnt}{' '}
                          部件，建完即可直接报修）
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  技术说明
                </label>
                <textarea
                  rows={2}
                  value={engineForm.description || ''}
                  onChange={(e) =>
                    setEngineForm({
                      ...engineForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEngineModalMode(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  data-testid="btn-submit-engine"
                  className="px-4 py-2 rounded-lg bg-navy-800 text-white hover:bg-navy-700 font-medium"
                >
                  保存整机台账
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 新增一级系统弹窗 */}
      {sysModalEngineId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sys-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-navy-900 text-white shrink-0">
              <h3 id="sys-modal-title" className="text-sm font-semibold">
                新增一级子系统
              </h3>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setSysModalEngineId(null)}
                className="text-slate-300 hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              noValidate
              onSubmit={handleCreateSystem}
              className="p-5 space-y-3.5 text-xs overflow-y-auto"
            >
              {sysError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-medium"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{sysError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    系统名称 *
                  </label>
                  <input
                    required
                    placeholder="如：高压共轨燃油系统"
                    value={sysForm.name}
                    onChange={(e) =>
                      setSysForm({ ...sysForm, name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    系统编码 *
                  </label>
                  <input
                    required
                    value={sysForm.code}
                    onChange={(e) =>
                      setSysForm({ ...sysForm, code: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    系统分类
                  </label>
                  <input
                    value={sysForm.category}
                    onChange={(e) =>
                      setSysForm({ ...sysForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    责任班组
                  </label>
                  <input
                    value={sysForm.maintainerTeam}
                    onChange={(e) =>
                      setSysForm({ ...sysForm, maintainerTeam: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    点检周期 (天)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={sysForm.inspectionCycleDays}
                    onChange={(e) =>
                      setSysForm({
                        ...sysForm,
                        inspectionCycleDays: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    运行状态
                  </label>
                  <select
                    value={sysForm.status}
                    onChange={(e) =>
                      setSysForm({
                        ...sysForm,
                        status: e.target.value as EquipmentStatus,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="运行中">运行中</option>
                    <option value="维护中">维护中</option>
                    <option value="停机检修">停机检修</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">
                    技术规格指标
                  </label>
                  <input
                    value={sysForm.specs}
                    onChange={(e) =>
                      setSysForm({ ...sysForm, specs: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSysModalEngineId(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600"
                >
                  取消
                </button>
                <button
                  type="submit"
                  data-testid="btn-submit-system"
                  className="px-4 py-2 rounded-lg bg-navy-800 text-white font-medium hover:bg-navy-700"
                >
                  确认新增系统
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 新增二级部件弹窗 */}
      {compModalSystemId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="comp-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-navy-900 text-white shrink-0">
              <h3 id="comp-modal-title" className="text-sm font-semibold">
                新增二级关键部件
              </h3>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setCompModalSystemId(null)}
                className="text-slate-300 hover:text-white p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              noValidate
              onSubmit={handleCreateComponent}
              className="p-5 space-y-3.5 text-xs overflow-y-auto"
            >
              {compError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-medium"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{compError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    部件名称 *
                  </label>
                  <input
                    required
                    value={compForm.name}
                    onChange={(e) =>
                      setCompForm({ ...compForm, name: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    部件编码 *
                  </label>
                  <input
                    required
                    placeholder="如：PA6-FUEL-04"
                    value={compForm.code}
                    onChange={(e) =>
                      setCompForm({ ...compForm, code: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    图号/件号
                  </label>
                  <input
                    value={compForm.partNumber}
                    onChange={(e) =>
                      setCompForm({ ...compForm, partNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    推荐备件编码
                  </label>
                  <input
                    value={compForm.recommendedSpareCode}
                    onChange={(e) =>
                      setCompForm({
                        ...compForm,
                        recommendedSpareCode: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">
                    规格材质说明
                  </label>
                  <input
                    value={compForm.materialOrSpec}
                    onChange={(e) =>
                      setCompForm({
                        ...compForm,
                        materialOrSpec: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCompModalSystemId(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600"
                >
                  取消
                </button>
                <button
                  type="submit"
                  data-testid="btn-submit-component"
                  className="px-4 py-2 rounded-lg bg-navy-800 text-white font-medium"
                >
                  确认新增
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 删除设备节点二次确认弹窗 */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="确认删除设备节点"
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  确认删除
                  {deleteConfirm.type === 'engine'
                    ? '整机台账'
                    : deleteConfirm.type === 'system'
                      ? '一级系统'
                      : '二级部件'}
                  ？
                </h4>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  即将删除 <strong>{deleteConfirm.name}</strong>
                  {deleteConfirm.type === 'engine'
                    ? ' 及其下属全部一级系统与二级部件'
                    : deleteConfirm.type === 'system'
                      ? ' 及其下属全部二级部件'
                      : ''}
                  。该操作可从系统设置快照恢复，是否确认执行？
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs text-slate-600"
              >
                取消
              </button>
              <button
                type="button"
                data-testid="btn-confirm-delete-node"
                onClick={handleConfirmDeleteNode}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 设备管理页原地新建维修工单弹窗（点击三维模型红色故障部件即刻弹出，提交后实时变色） */}
      {canCreateOrder && (
        <CreateWorkOrderModal
          open={Boolean(localCreateDraft)}
          initialDraft={localCreateDraft}
          onClose={() => setLocalCreateDraft(null)}
        />
      )}

      {/* 设备管理页原地查看/流转历史维修工单详情弹窗 */}
      <WorkOrderDetailModal
        orderId={localDetailOrderId}
        onClose={() => setLocalDetailOrderId(null)}
      />
    </div>
  );
};
