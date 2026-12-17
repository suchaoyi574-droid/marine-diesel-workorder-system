import type { Personnel, SparePartCatalogItem, SparePartItem, WorkOrder } from '../types';
import type { SimilarFaultMatch } from './similarCaseEngine';
import { getEligibleDispatchPersonnel } from './stateMachine';

interface RepairPlan {
  match: SimilarFaultMatch;
  title: string;
  condition: string;
  crew: string;
  action: string;
  verify: string;
  parts: SparePartItem[];
  source: 'DeepSeek' | '知识库';
}

export function buildRepairPlans(matches: SimilarFaultMatch[], raw: unknown): RepairPlan[] {
  const plans: RepairPlan[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const match = matches.find(m => m.fault.code === item?.code);
    if (!match || !['title', 'condition', 'crew', 'action', 'verify'].every(
      key => typeof item[key] === 'string' && item[key].trim() && item[key].length <= 300
    )) continue;
    const codes: unknown = item.partCodes;
    if (!Array.isArray(codes) || !codes.every(code =>
      match.fault.spareParts.some(part => part.partCode === code)
    )) continue;
    if (plans.some(p => p.match === match && p.title === item.title.trim())) continue;
    plans.push({
      match, title: item.title.trim(), condition: item.condition, crew: item.crew,
      action: item.action, verify: item.verify, source: 'DeepSeek',
      parts: match.fault.spareParts.filter(part => codes.includes(part.partCode)),
    });
    if (plans.length === 3) break;
  }
  for (const match of matches) {
    if (plans.length >= 3) break;
    if (plans.some(p => p.match === match)) continue;
    const { fault, componentName } = match;
    plans.push({
      match, title: fault.faultName, condition: fault.symptomSummary,
      crew: componentName + '检修人员', action: fault.troubleshootingSteps,
      verify: '按机型手册复核原异常参数，记录试车结果并提交验收。',
      parts: fault.spareParts, source: '知识库',
    });
  }
  return plans;
}

export function suggestCrew(match: SimilarFaultMatch, personnel: Personnel[], orders: WorkOrder[]) {
  const { fault, componentName } = match;
  const { eligible } = getEligibleDispatchPersonnel(personnel, fault.faultLevel);
  return eligible.map(person => {
    const assigned = orders.filter(o => o.assigneeId === person.id);
    const related = assigned.filter(o => o.status === '已验收' && o.componentId === fault.componentId);
    const load = assigned.filter(o => o.status !== '已验收').length;
    const specialty = person.specialty.split('（')[0].replace(/认证|检修|系统/g, '');
    const expertise = specialty.length >= 2 && (componentName + fault.faultName).includes(specialty);
    return { person, related, load, expertise };
  }).sort((a, b) => b.related.length - a.related.length ||
    Number(b.expertise) - Number(a.expertise) || Number(b.person.role === 'technician') - Number(a.person.role === 'technician') ||
    a.load - b.load ||
    Number(b.person.skillLevel === fault.faultLevel) - Number(a.person.skillLevel === fault.faultLevel)
  ).slice(0, 2);
}

export function checkStock(part: SparePartItem, engine: string, catalog: SparePartCatalogItem[]) {
  const row = catalog.find(p => p.partCode === part.partCode && p.applicableEngine === engine &&
    p.unit === part.unit && p.spec === part.spec && p.partName === part.partName);
  if (!row || !Number.isFinite(row.stockQuantity) || row.stockQuantity < 0) return '库存待核实';
  const missing = part.quantity - row.stockQuantity;
  return '库存 ' + row.stockQuantity + part.unit + (missing > 0 ? ' · 缺 ' + missing + part.unit : ' · 充足');
}
