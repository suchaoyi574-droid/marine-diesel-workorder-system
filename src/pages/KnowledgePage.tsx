import { useMemo, useState } from 'react';
import { BookOpenText, ChevronRight, FilePlus2, PencilLine, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FaultDefinition, ManualClause } from '../types';
import { FaultLevelBadge } from '../components/Badges';
import { InspectionField, RepairPlanPanel } from '../components/RepairPlanPanel';
import { extractClauseText, generateRepairPlan, searchKnowledge, validClauses } from '../utils/repairKnowledge';
import { hasPermission } from '../utils/rbac';

const field = 'w-full block bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs leading-5 font-normal mt-1.5';
const emptyClause: ManualClause = { reference: '', evidence: '', operation: '', acceptance: '' };

function ManualEditor({ fault }: { fault: FaultDefinition }) {
  const { updateFault } = useApp();
  const clauses = fault.manualClauses || [];
  const [index, setIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState(emptyClause);
  const [excerpt, setExcerpt] = useState('');
  const [error, setError] = useState('');
  const edit = (i: number) => {
    setIndex(i);
    setDraft(clauses[i] || emptyClause);
    setExcerpt('');
    setError('');
  };
  const save = () => {
    if (index === null) return;
    const clause = {
      reference: draft.reference.trim(), evidence: draft.evidence.trim(),
      operation: draft.operation.trim(), acceptance: draft.acceptance.trim(),
    };
    if (!validClauses([clause])) {
      setError('请填写手册名称、版本与条款号，并至少填写一项条款内容。');
      return;
    }
    const next = clauses.slice();
    next[index] = clause;
    if (updateFault({ ...fault, manualClauses: next }).ok) setIndex(null);
  };
  return (
    <div className="border-t border-slate-200 pt-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-navy-900">关联手册条款 · {clauses.length}</span>
        {index === null && <button type="button" className="flex items-center gap-1 text-sky-800 hover:underline font-semibold"
          onClick={() => edit(clauses.length)}><Plus className="w-4 h-4" />录入条款</button>}
      </div>
      {index === null ? clauses.map((clause, i) => (
        <div key={i} className="mt-2 flex gap-3 items-center">
          <span className="flex-1 break-all">{clause.reference}</span>
          <button type="button" className="text-sky-700" aria-label={'编辑 ' + clause.reference}
            onClick={() => edit(i)}><PencilLine className="w-4 h-4" /></button>
          <button type="button" className="text-rose-700" aria-label={'移除 ' + clause.reference}
            onClick={() => {
              if (window.confirm('确认从该故障移除条款「' + clause.reference + '」？已保存草案仍保留原文。')) {
                updateFault({ ...fault, manualClauses: clauses.filter((_, n) => n !== i) });
              }
            }}><Trash2 className="w-4 h-4" /></button>
        </div>
      )) : (
        <form className="mt-3 space-y-3 bg-slate-50 rounded-xl p-3" onSubmit={e => { e.preventDefault(); save(); }}>
          <p className="text-slate-600">条款仅关联当前构型与故障。请按适用版本摘录，并保留原文的工况和单位。</p>
          <label className="block font-semibold">手册名称、版本与条款号
            <input className={field} required value={draft.reference}
              onChange={e => setDraft({ ...draft, reference: e.target.value })} />
          </label>
          <details className="bg-white p-3 rounded-lg border border-slate-200">
            <summary className="cursor-pointer text-sky-800 font-semibold">从手册摘录提炼栏目</summary>
            <textarea className={field} value={excerpt} onChange={e => setExcerpt(e.target.value)} rows={4}
              aria-label="手册摘录"
              placeholder={'粘贴带标题的分行文本，例如\n判断依据：…\n作业要求：…\n验收标准：…'} />
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
              <span className="text-slate-600">只填入空白栏目。请逐项核对原文后保存。</span>
              <button type="button" className="font-semibold text-sky-800 hover:underline"
                onClick={() => {
                  const parsed = extractClauseText(excerpt);
                  if (!Object.values(parsed).some(Boolean)) {
                    setError('未识别到带标题的栏目，请按提示分行或直接填入下方栏目。');
                    return;
                  }
                  setDraft({ ...draft, evidence: draft.evidence || parsed.evidence,
                    operation: draft.operation || parsed.operation, acceptance: draft.acceptance || parsed.acceptance });
                  setError('');
                }}>提炼并填入</button>
            </div>
          </details>
          <div className="grid sm:grid-cols-3 gap-3">
            {(['evidence', 'operation', 'acceptance'] as const).map((key, i) => (
              <label key={key} className="font-semibold">{['判断依据', '作业要求', '验收要求'][i]}
                <textarea className={field} value={draft[key]} rows={3}
                  onChange={e => setDraft({ ...draft, [key]: e.target.value })} />
              </label>
            ))}
          </div>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <div className="flex justify-end gap-4">
            <button type="button" onClick={() => setIndex(null)}>取消</button>
            <button className="rounded-lg bg-sky-700 text-white px-3 py-2 font-semibold">保存条款</button>
          </div>
        </form>
      )}
    </div>
  );
}

function KnowledgeDetail({ fault }: { fault: FaultDefinition }) {
  const { state, currentUser, openQuickCreateWorkOrder } = useApp();
  const [description, setDescription] = useState('');
  const [inspection, setInspection] = useState('');
  const input = {
    engineId: fault.engineId, systemId: fault.systemId, componentId: fault.componentId, faultId: fault.id,
    faultDescription: description.trim() || fault.symptomSummary, inspection,
  };
  const plan = generateRepairPlan(state, currentUser, input);
  if (!plan) return <p className="p-5">设备与故障关联不完整，请在故障管理中核对。</p>;
  return (
    <div className="surface-card rounded-2xl min-w-0 overflow-hidden">
      <div className="px-4 py-4 sm:px-5 bg-navy-900 text-white flex items-center flex-wrap justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-sky-200">{plan.equipment}</p>
          <div className="flex items-center flex-wrap gap-2 mt-1.5">
            <h3 className="text-base font-bold break-all">{fault.faultName}</h3>
            <FaultLevelBadge level={fault.faultLevel} />
          </div>
        </div>
        {hasPermission(currentUser, 'create_workorder') && (
          <button type="button" onClick={() => openQuickCreateWorkOrder(input)}
            className="inline-flex gap-1.5 items-center py-2 px-3.5 bg-sky-600 hover:bg-sky-700 font-semibold rounded-lg">
            <FilePlus2 className="w-4 h-4" />按此方案建单
          </button>
        )}
      </div>
      <div className="p-4 sm:p-5 space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-slate-700 font-semibold">当前故障现象
            <textarea rows={2} className={field} placeholder="输入实际现象。留空时采用故障库典型现象"
              value={description} onChange={e => setDescription(e.target.value)} />
          </label>
          <InspectionField value={inspection} onChange={setInspection} />
        </div>
        {hasPermission(currentUser, 'manage_faults') && <ManualEditor fault={fault} />}
        <RepairPlanPanel plan={plan} />
      </div>
    </div>
  );
}

export function KnowledgePage() {
  const { state, currentUser } = useApp();
  const [engineId, setEngineId] = useState('');
  const [componentId, setComponentId] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const results = useMemo(() => searchKnowledge(state, currentUser, engineId, componentId, query),
    [state, currentUser, engineId, componentId, query]);
  const active = (results.find(r => r.fault.id === selected) || results[0])?.fault;
  return (
    <div className="space-y-4 text-xs">
      <div className="surface-card rounded-2xl p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-extrabold text-xl text-navy-900">
          <BookOpenText className="w-6 h-6 text-sky-700" />知识提炼与生成
        </h2>
        <p className="mt-1.5 text-slate-600 leading-5">
          按现象查找标准故障，选择匹配条目后补充现场检测。系统将提炼判断依据、作业要点与验收标准。
        </p>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 mt-4 gap-3 font-semibold">
          <label>设备构型
            <select className={field} value={engineId}
              onChange={e => { setEngineId(e.target.value); setComponentId(''); setSelected(''); }}>
              <option value="">全部整机</option>
              {state.engines.map(e => <option key={e.id} value={e.id}>{e.name} · {e.vesselName}</option>)}
            </select>
          </label>
          <label>部件
            <select className={field} value={componentId}
              onChange={e => { setComponentId(e.target.value); setSelected(''); }}>
              <option value="">全部部件</option>
              {state.components.filter(c => !engineId || c.engineId === engineId).map(c => (
                <option key={c.id} value={c.id}>{c.name} · {c.code}</option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2 xl:col-span-1">故障类型或关键词
            <span className="block relative">
              <Search className="absolute top-2.5 left-3 w-4 h-4 text-slate-400" />
              <input type="search" className={field + ' pl-9'} value={query}
                placeholder="现象、故障名称、编码、条款或工单号"
                onChange={e => { setQuery(e.target.value); setSelected(''); }} />
            </span>
          </label>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(240px,29%)_minmax(0,1fr)] items-start">
        <div className="surface-card min-w-0 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
            <h3 className="font-bold text-sm text-navy-900">匹配故障 · {results.length}</h3>
            <button type="button" className="text-sky-800 hover:underline"
              onClick={() => { setComponentId(''); setEngineId(''); setSelected(''); setQuery(''); }}>重置筛选</button>
          </div>
          <div key={[engineId, componentId, query].join('/')} className="max-h-60 lg:max-h-[68vh] overflow-y-auto divide-y divide-slate-100">
            {results.map(({ fault, engine, component, caseCount, hasNote }) => (
              <button key={fault.id} aria-pressed={fault === active} onClick={() => setSelected(fault.id)}
                className={'text-left w-full px-3.5 py-3 border-l-[3px] ' + (fault === active
                  ? 'bg-sky-50 border-sky-600' : 'hover:bg-slate-50 border-transparent')}>
                <span className="flex items-center justify-between font-mono text-slate-500">
                  {fault.code}<ChevronRight className="w-4 h-4" />
                </span>
                <span className="block my-1 font-bold text-[13px] leading-5 text-navy-900">{fault.faultName}</span>
                <span className="block leading-5 text-slate-600">{engine?.name} · {component?.name}</span>
                {(hasNote || caseCount > 0) && <span className="mt-1 block text-sky-800">
                  {[hasNote && '手册资料', caseCount && caseCount + ' 条已验收案例'].filter(Boolean).join(' · ')}
                </span>}
              </button>
            ))}
          </div>
        </div>
        {active ? <KnowledgeDetail key={active.id} fault={active} /> :
          <p className="surface-card rounded-2xl text-slate-600 text-center px-4 py-16">
            当前条件下没有匹配故障，请调整关键词或重置筛选。
          </p>}
      </div>
    </div>
  );
}
