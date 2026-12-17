import { useApp } from '../context/AppContext';
import type { FaultDefinition, WorkOrder } from '../types';
import type { SimilarCaseRecommendationResult } from '../utils/similarCaseEngine';
import { buildRepairPlans, checkStock, suggestCrew } from '../utils/repairPlans';
import { hasPermission } from '../utils/rbac';

interface Props {
  result: SimilarCaseRecommendationResult;
  orders: WorkOrder[];
  engineId?: string;
  systemId?: string;
  componentId?: string;
  faultId?: string;
  onAdoptFault?: (fault: FaultDefinition) => void;
}

export function RepairPlans({ result, orders, engineId, systemId, componentId, faultId, onAdoptFault }: Props) {
  const { state, currentUser } = useApp();
  const canDispatch = hasPermission(currentUser, 'dispatch_workorder');
  const matches = result.faultMatches.filter(({ fault }) =>
    (!engineId || fault.engineId === engineId) && (!systemId || fault.systemId === systemId) &&
    (!componentId || fault.componentId === componentId) && (!faultId || fault.id === faultId)
  );
  const plans = buildRepairPlans(matches, result.repairPlans);
  if (!plans.length) return <p className="text-xs text-sky-200">暂无匹配当前范围的维修方案，请补充机型、部件和异常参数。</p>;

  return (
    <section className="space-y-2 text-xs leading-relaxed break-words" aria-label="备选维修方案">
      <h4 className="font-bold text-sm">备选维修方案 · {plans.length} 套</h4>
      <p className="text-amber-200">仅供评估。请主管核实机型、资质、备件和安全许可，按厂家规程执行。不会自动派单或领料。</p>
      {plans.map((plan, index) => {
        const { fault, engineName } = plan.match;
        const crew = canDispatch ? suggestCrew(plan.match, state.personnel, orders) : [];
        return (
          <details key={fault.id + plan.title} open={index === 0}
            className="rounded-lg border border-sky-300/20 bg-sky-950/60">
            <summary className="cursor-pointer p-3 text-sky-100 hover:bg-white/5">
              <span className="font-semibold text-white">方案 {index + 1} · {plan.title}</span>
              <span className="ml-2 text-cyan-300">{plan.source}</span>
              <span className="block mt-1">{engineName} · {fault.code} · {fault.faultLevel} · 标准工时 {fault.estimatedHours} h</span>
            </summary>
            <div className="border-t border-white/10 p-3 space-y-2 text-slate-200">
              <p><b className="text-cyan-200">适用条件　</b>{plan.condition}</p>
              <p><b className="text-cyan-200">人员分工　</b>{plan.crew} · 主修需达到{fault.faultLevel}或以上</p>
              {crew.map(({ person, related, load }, i) => (
                <p key={person.id}>{i ? '备选' : '建议主修'} · {person.name}（{person.skillLevel}） · {person.specialty.split('（')[0]} · 在办 {load} 单
                  {related.length > 0 && ' · 同部件已验收 ' + related.length + ' 单（' + related[0].orderNo + '）'}
                </p>
              ))}
              {canDispatch && !crew.length && <p className="text-amber-200">暂无符合派工要求的在岗人员，请主管协调。</p>}
              <div><b className="text-cyan-200">建议备件　</b>{!plan.parts.length && '暂无清单，现场核实后再领料'}
                {plan.parts.map(part => {
                  const stock = checkStock(part, engineName, state.spareCatalog);
                  return <p key={part.partCode}>{part.partName} · {part.partCode} · {part.spec} × {part.quantity}{part.unit}
                    <span className={stock.endsWith('充足') ? 'text-emerald-300' : 'text-amber-200'}>　{stock}</span>
                  </p>;
                })}
              </div>
              <p><b className="text-cyan-200">处理建议　</b>{plan.action}</p>
              <p><b className="text-cyan-200">验收要点　</b>{plan.verify}</p>
              {onAdoptFault && <button type="button" onClick={() => onAdoptFault(fault)}
                className="rounded bg-cyan-400/15 px-3 py-1.5 text-cyan-200 hover:bg-cyan-400/25">
                选用标准故障 · {fault.faultName}
              </button>}
            </div>
          </details>
        );
      })}
    </section>
  );
}
