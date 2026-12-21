import { useState } from 'react';
import {
  BookOpen, CheckCheck, ChevronDown, ClipboardList, Download,
  History, ListChecks, PackageSearch, RefreshCw, SearchCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RepairPlan, WorkOrder } from '../types';
import { generateRepairPlan, planSections } from '../utils/repairKnowledge';
import { triggerBrowserDownload } from '../utils/csvHelper';
import { hasPermission } from '../utils/rbac';

const icons = [SearchCheck, ListChecks, CheckCheck, PackageSearch, BookOpen, History];
const review = '草案仅供研判。执行前须由主管核对适用手册、作业权限及验收条件。';

export function InspectionField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs font-semibold text-slate-700">
      现场检测信息 <span className="text-slate-500 font-normal">（选填）</span>
      <textarea rows={2} value={value} onChange={e => onChange(e.target.value)}
        placeholder="记录测点、实测值与单位或检查发现，每项一行"
        className="block mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal leading-5 bg-white" />
    </label>
  );
}

interface Props {
  plan: RepairPlan;
  compact?: boolean;
  saved?: boolean;
  orderNo?: string;
}

export function RepairPlanPanel({ plan, compact, saved, orderNo }: Props) {
  const { state, currentUser } = useApp();
  const sections = planSections(plan, state, currentUser);
  const download = () => {
    const body = [
      '舰员级修理方案草案　' + (orderNo || ''), plan.equipment,
      plan.faultCode + ' · ' + plan.faultName, '提炼时间　' + plan.generatedAt,
      review, ...sections.map(s => '【' + s.title + '】\n' + s.lines.join('\n')),
    ].join('\n\n');
    triggerBrowserDownload('\uFEFF' + body, '修理方案草案-' + (orderNo || plan.faultCode) + '.txt', 'text/plain;charset=utf-8');
  };
  return (
    <section className="text-xs text-slate-700 min-w-0 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h3 className="font-bold text-sm text-navy-900 flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4 text-sky-700" /> 修理方案草案
            {saved && <span className="text-emerald-700 text-xs font-medium">已随单保存</span>}
          </h3>
          <p className="mt-1 text-slate-500">{plan.faultCode} · {plan.equipment}</p>
          {saved && <p className="mt-1 text-slate-500">{plan.faultName} · {plan.generatedAt} 提炼</p>}
        </div>
        <button type="button" onClick={download}
          className="inline-flex items-center gap-1.5 font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-navy-800 hover:bg-sky-50">
          <Download className="w-3.5 h-3.5" />导出草案
        </button>
      </div>
      <div className={compact ? 'divide-y divide-slate-200' : 'grid xl:grid-cols-2 gap-x-6 text-[13px]'}>
        {sections.map(({ title, lines }, i) => {
          const Icon = icons[i];
          return (
            <div key={title} className="py-3 min-w-0 border-b border-slate-100">
              <h4 className="flex gap-1.5 items-center font-bold text-navy-800 mb-2">
                <Icon className="w-4 h-4 text-sky-700" />{title}
              </h4>
              {lines.map((line, n) => (
                <p key={n} className={'whitespace-pre-line leading-5 mb-1 ' +
                  (line.startsWith('未录入') || line.startsWith('未找到') || line.includes(' · 缺 ') ? 'text-amber-800' : '')}>{line}</p>
              ))}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-amber-900 bg-amber-50 rounded-lg px-3 py-2 leading-5">{review}</p>
    </section>
  );
}

export function OrderKnowledge({ order }: { order: WorkOrder }) {
  const { state, currentUser, refreshRepairPlan } = useApp();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const plan = order.repairPlan || (open && generateRepairPlan(state, currentUser, order));
  const canRefresh = order.status !== '已验收' && hasPermission(currentUser, 'dispatch_workorder');
  const canAppend = order.status === '维修中' && order.assigneeId === currentUser.id &&
    hasPermission(currentUser, 'start_repair');
  return (
    <div className="border border-sky-200 bg-sky-50/50 rounded-xl">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex items-center w-full gap-2 p-3.5 text-left font-semibold text-navy-900">
        <BookOpen className="w-4 h-4 shrink-0 text-sky-700" />
        <span className="flex-1">知识提炼与修理方案
          <span className="ml-2 text-slate-600 font-normal">{order.repairPlan ? '已保存草案' : '按当前知识库预览'}</span>
        </span>
        <ChevronDown className={'w-4 h-4 ' + (open ? 'rotate-180' : '')} />
      </button>
      {open && <div className="px-3.5 pb-3.5">
        {plan ? <RepairPlanPanel plan={plan} orderNo={order.orderNo} saved={!!order.repairPlan} /> :
          <p>设备与标准故障关联已失效，请核对故障库。</p>}
        {plan && (canAppend || canRefresh) && <div className="mt-3">
          <label className="block font-semibold text-slate-700">补录现场检测
            <textarea rows={2} value={note} onChange={e => setNote(e.target.value)}
              className="block mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal leading-5 bg-white"
              placeholder="新增测量值或检查发现，提交后追加至现有记录并写入工单日志" />
          </label>
          <button type="button" disabled={!canRefresh && !note.trim()}
          className="mt-3 flex items-center gap-1.5 px-3 py-2 bg-navy-800 text-white font-semibold rounded-lg hover:bg-navy-700 disabled:opacity-50"
          onClick={() => {
            const res = refreshRepairPlan(order.id, note);
            if (res.ok) setNote('');
            setError(res.ok ? '' : res.message);
          }}>
          <RefreshCw className="w-3.5 h-3.5" />
          {note.trim() || !canRefresh ? '追加记录并更新草案' : order.repairPlan ? '按最新知识更新草案' : '保存草案到工单'}
          </button>
        </div>}
        {error && <p role="alert" className="mt-2 text-rose-700">{error}</p>}
      </div>}
    </div>
  );
}
