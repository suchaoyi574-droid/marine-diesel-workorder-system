import type {
  AppDataState, FaultDefinition, ManualClause, Personnel, RepairPlan, WorkOrder,
} from '../types';
import { PRACTICE_TEXTBOOKS } from '../data/practiceBank';
import { filterVisibleWorkOrders } from './rbac';
import { extractBigramsAndTerms, rankSimilarCasesLocally } from './similarCaseEngine';
import { formatTimestamp, getEligibleDispatchPersonnel } from './stateMachine';

type Query = Pick<WorkOrder, 'engineId' | 'systemId' | 'componentId' | 'faultId' |
  'faultDescription' | 'inspection' | 'cylinderUnit'> & Partial<Pick<WorkOrder, 'id' | 'faultLevel' | 'spareParts'>>;

// 练习库中仅有摘要。严格按机型、部件限定范围，分开同一段内的不同机型。
const notes: Record<string, Record<string, [string, number, number?]>> = {
  'MAN B&W 6G60ME-C9.2': {
    气缸套: ['TB-04', 0, 0], 喷油器: ['TB-04', 1, 0], 涡轮增压器: ['TB-04', 2],
  },
  'Wärtsilä 6L46F': {
    气缸套: ['TB-04', 0, 0], 喷油器: ['TB-04', 1, 1], 涡轮增压器: ['TB-04', 2],
  },
  'MTU 20V 4000 M93L': {
    高压油泵: ['TB-05', 0], 喷油器: ['TB-05', 1], 顺序涡轮增压器: ['TB-05', 2, 0],
  },
};

function trainingNote(engine: string, component: string): RepairPlan['trainingNote'] {
  const scope = notes[engine]?.[component];
  if (!scope) return;
  const [id, index, section] = scope;
  const book = PRACTICE_TEXTBOOKS.find(b => b.id === id);
  const point = book?.keyPoints[index];
  if (!point || !book) return;
  const content = section === undefined ? point.content : point.content.split(/[；。]/)[section];
  if (content) return { reference: book.title + ' · ' + point.title, content };
}

export function validClauses(value: unknown): value is ManualClause[] {
  return Array.isArray(value) && value.every(c =>
    c && ['reference', 'evidence', 'operation', 'acceptance'].every(k => typeof c[k] === 'string') &&
    c.reference.trim() && (c.evidence.trim() || c.operation.trim() || c.acceptance.trim())
  );
}

/** 仅识别显式栏目。原文保留给录入人核对，不能把未知段落推断成验收指标。 */
export function extractClauseText(text: string) {
  const result = { evidence: '', operation: '', acceptance: '' };
  let section: keyof typeof result | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^(故障判断依据|判断依据|故障现象|故障原因|作业要求|作业要点|维修作业要点|维修步骤|验收标准|验收要求|验收条件)\s*[:：]\s*/);
    if (heading) {
      const title = heading[1];
      section = title.startsWith('验收') ? 'acceptance' : /作业|维修/.test(title) ? 'operation' : 'evidence';
    } else if (/^[^:：]{1,15}[:：]/.test(line)) {
      section = undefined;
    }
    if (section) {
      const content = line.slice(heading?.[0].length || 0);
      result[section] = [result[section], content].filter(Boolean).join('\n');
    }
  }
  return result;
}

export function validRepairPlan(value: Partial<RepairPlan> | null): value is RepairPlan {
  if (!value) return false;
  const { trainingNote, cases, parts, observations, steps, checks } = value;
  return [value.generatedAt, value.equipment, value.faultCode, value.faultName, value.symptom,
    value.typicalSymptom, value.possibleCauses].every(s => typeof s === 'string') &&
    typeof value.estimatedHours === 'number' && ['初级', '中级', '高级'].includes(value.skill || '') &&
    [steps, checks, observations].every(a => Array.isArray(a) && a.every(s => typeof s === 'string')) &&
    validClauses(value.manuals) &&
    (!trainingNote || (typeof trainingNote.reference === 'string' && typeof trainingNote.content === 'string')) &&
    Array.isArray(cases) && cases.every(c => typeof c?.orderId === 'string' && typeof c.reason === 'string') &&
    Array.isArray(parts) && parts.every(p => typeof p?.partCode === 'string' && typeof p.partName === 'string' &&
      typeof p.quantity === 'number' && typeof p.unit === 'string');
}

// 将构型作为硬条件。关键词也可定位条款、现场记录或已验收的工单号。
export function searchKnowledge(
  state: AppDataState, user: Personnel, engineId: string, componentId: string, text: string
) {
  const query = text.trim().toLowerCase();
  const terms = [...extractBigramsAndTerms(query)].filter(t => t.length > 1);
  const orders = filterVisibleWorkOrders(state.workOrders, user).filter(w => w.status === '已验收');
  const candidates = state.faults.filter(f =>
    (!engineId || f.engineId === engineId) && (!componentId || f.componentId === componentId)
  );
  return candidates.map(fault => {
    const engine = state.engines.find(e => e.id === fault.engineId);
    const component = state.components.find(c => c.id === fault.componentId && c.engineId === engine?.id);
    const note = trainingNote(engine?.name || '', component?.name || '');
    const history = orders.filter(w => w.faultId === fault.id && w.engineId === fault.engineId &&
      w.componentId === fault.componentId && w.systemId === fault.systemId);
    const primary = [fault.code, fault.faultName, fault.symptomSummary, fault.possibleCauses,
      engine?.name, component?.name, component?.partNumber].join(' ').toLowerCase();
    const secondary = [fault.troubleshootingSteps, note?.content, note?.reference,
      ...(fault.manualClauses || []).flatMap(c => Object.values(c)),
      ...history.flatMap(w => [w.orderNo, w.faultDescription, w.inspection, w.repairRecord, w.acceptanceComment]),
    ].join(' ').toLowerCase();
    let score = 0;
    if (query) {
      if (primary.includes(query) || secondary.includes(query)) score += 1000;
      if (!/^(ft|wo)-/i.test(query)) {
        for (const t of terms) score += primary.includes(t) ? 3 : secondary.includes(t) ? 1 : 0;
      }
    }
    return { fault, engine, component, score, caseCount: history.length, hasNote: !!note || !!fault.manualClauses?.length };
  }).filter(item => !query || item.score > 0)
    .sort((a, b) => b.score - a.score || b.caseCount - a.caseCount || Number(b.hasNote) - Number(a.hasNote));
}

function extractSteps(fault: FaultDefinition) {
  const steps = (fault.troubleshootingSteps || '').split(/[；;\n]/)
    .map(s => s.replace(/^\s*\d+[.、．)）]\s*/, '').trim()).filter(Boolean);
  const checks = steps.filter(s => /试车|试压|验收|验证|确认无/.test(s));
  return { steps, checks };
}

// 只标出原文中可追溯的共同词，不把文字重合解释为确诊或阈值达标。
export function sharedFeatures(observed: string, source: string) {
  const tokens = extractBigramsAndTerms(source);
  const hits = [...extractBigramsAndTerms(observed)]
    .filter(t => t.length >= 2 && !/^\d+$/.test(t) && tokens.has(t))
    .sort((a, b) => b.length - a.length);
  const result: string[] = [];
  for (const term of hits) {
    if (!result.some(other => other.includes(term))) result.push(term);
    if (result.length === 5) break;
  }
  return result;
}

function extractRepairKnowledge(
  state: AppDataState, user: Personnel, input: Query
) {
  const { engineId, componentId, systemId, faultId } = input;
  const engine = state.engines.find(e => e.id === engineId);
  const system = state.systems.find(s => s.id === systemId && s.engineId === engineId);
  const matches = (f: FaultDefinition | WorkOrder) => f.engineId === engineId &&
    f.componentId === componentId && f.systemId === systemId;
  const component = state.components.find(c => c.id === componentId && c.systemId === systemId && c.engineId === engineId);
  const fault = state.faults.find(f => f.id === faultId && matches(f));
  if (!engine || !component || !system || !fault) return;

  const observations = (input.inspection || '').split(/[；;\n]/).map(s => s.trim()).filter(Boolean);
  const symptom = (input.faultDescription || '').trim();
  const observed = [symptom !== fault.symptomSummary ? symptom : '', ...observations].join(' ').trim();
  const history = filterVisibleWorkOrders(state.workOrders, user)
    .filter(w => w.id !== input.id && w.status === '已验收' && matches(w));
  const { workOrderMatches } = rankSimilarCasesLocally({
    ...state, engineId, componentId, systemId, faultId,
    queryText: observed || symptom,
    workOrders: history, faults: state.faults.filter(matches), topOrders: history.length, topFaults: 0,
  });
  const cases = workOrderMatches.map(({ order, similarity }) => {
    const overlap = sharedFeatures(observed || symptom.replace(engine.name, '').replace(component.name, ''),
      [order.faultDescription, order.inspection].join(' '));
    const same = order.faultId === faultId;
    const reason = [same ? '同一标准故障' : '同部件其他故障',
      overlap.length ? '共同词「' + overlap.join('、') + '」' : ''].filter(Boolean).join(' · ');
    return { orderId: order.id, reason, score: similarity + overlap.length * 5 + (same ? 30 : 0), relevant: same || overlap.length > 0 };
  }).filter(c => c.relevant).sort((a, b) => b.score - a.score).slice(0, 3)
    .map(({ orderId, reason }) => ({ orderId, reason }));
  return {
    equipment: [engine.name, system.name, component.name, input.cylinderUnit].filter(Boolean).join(' / '),
    fault, symptom, observations,
    trainingNote: trainingNote(engine.name, component.name),
    cases,
  };
}

export function generateRepairPlan(state: AppDataState, user: Personnel, input: Query): RepairPlan | undefined {
  const knowledge = extractRepairKnowledge(state, user, input);
  if (!knowledge) return;
  const { fault, ...context } = knowledge;
  return {
    ...context, generatedAt: formatTimestamp(),
    faultCode: fault.code, faultName: fault.faultName,
    typicalSymptom: fault.symptomSummary || fault.faultName,
    possibleCauses: fault.possibleCauses || '待现场核实',
    ...extractSteps(fault),
    manuals: fault.manualClauses || [],
    estimatedHours: fault.estimatedHours, skill: input.faultLevel || fault.faultLevel,
    parts: input.spareParts || fault.spareParts || [],
  };
}

// 历史经验单独标识，不能把旧工单的实测值、验收意见提升为标准。
export function planSections(plan: RepairPlan, state: AppDataState, user: Personnel) {
  const visible = filterVisibleWorkOrders(state.workOrders, user);
  const cases = plan.cases.flatMap(ref => {
    const w = visible.find(order => order.id === ref.orderId && order.status === '已验收');
    if (!w) return [];
    return [[w.orderNo + ' · ' + ref.reason, '当时现象　' + w.faultDescription,
      w.inspection && '当时检测　' + w.inspection,
      w.repairRecord && '处置　' + w.repairRecord,
      w.lastRollbackReason && '返修原因　' + w.lastRollbackReason,
      w.acceptanceComment && '当时验收　' + w.acceptanceComment].filter(Boolean).join('\n')];
  });
  const cited = (key: 'evidence' | 'operation' | 'acceptance') =>
    plan.manuals.filter(c => c[key]).map(c => c[key] + ' 〔' + c.reference + '〕');
  const standards = cited('acceptance');
  const reported = plan.symptom !== plan.typicalSymptom ? plan.symptom : '';
  const observed = [reported, ...plan.observations].join(' ').trim();
  const common = sharedFeatures(observed, [plan.faultName, plan.typicalSymptom, ...cited('evidence')].join(' '));
  const staff = getEligibleDispatchPersonnel(state.personnel, plan.skill).eligible;
  const parts = plan.parts.map(p => {
    const stock = state.spareCatalog.find(s => s.partCode === p.partCode && s.unit === p.unit);
    const required = p.partName + '（' + p.partCode + '）需 ' + p.quantity + p.unit;
    if (!stock) return required + ' · 库存或单位待核实';
    const short = p.quantity - stock.stockQuantity;
    return required + ' · 库存 ' + stock.stockQuantity + p.unit + (short > 0 ? ' · 缺 ' + short + p.unit : '');
  });
  return [
    { title: '故障判断依据', lines: [
      ...(reported ? ['报修现象　' + reported] : []),
      ...plan.observations.map(o => '现场检测　' + o),
      ...(observed ? [common.length ? '与条目共同词　' + common.join('、') :
        '未找到共同特征词，请复核故障类型与现场记录。'] : []),
      '典型现象　' + plan.typicalSymptom,
      '可能原因（待核实）　' + plan.possibleCauses,
      ...cited('evidence'),
    ] },
    { title: '维修作业要点', lines: [
      '开工前核对安全许可与挂牌上锁（LOTO）清单。',
      ...plan.steps.map((s, i) => (i + 1) + '. ' + s), ...cited('operation'),
    ] },
    { title: '验收标准', lines: [
      ...plan.checks.map(s => '标准故障库复核项　' + s), ...standards,
      ...(!standards.length ? ['未录入手册验收条款。须补充适用标准与限值，交主管复核。'] : []),
    ] },
    { title: '资源匹配', lines: [
      '预计 ' + plan.estimatedHours + ' 小时 · 最低资质 ' + plan.skill + ' · 当前符合派工条件 ' + staff.length + ' 人',
      ...(parts.length ? parts : ['未指定备件']),
    ] },
    { title: '手册资料', lines: [
      ...plan.manuals.map(c => '录入条款　' + c.reference),
      ...(plan.trainingNote ? ['练习库摘要（须核对原文）　' + plan.trainingNote.reference + '\n' + plan.trainingNote.content] : []),
      ...(!plan.trainingNote && !plan.manuals.length ? ['此构型与部件暂无匹配手册条款。'] : []),
    ] },
    { title: '相似案例', lines: cases.length ? cases : ['暂无匹配且可见的已验收案例。'] },
  ];
}
