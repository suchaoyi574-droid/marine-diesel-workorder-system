import { describe, expect, it } from 'vitest';
import { extractClauseText, generateRepairPlan, planSections, searchKnowledge } from '../utils/repairKnowledge';
import { canAccessMenu, canUserViewWorkOrder, hasPermission } from '../utils/rbac';
import { buildBackupPayload, createSeedAppState } from '../utils/storage';
import {
  exportFaultsToCsv, exportWorkOrdersToCsv, importFaultsFromCsv,
  importWorkOrdersFromCsv, parseCsvText, validateBackupJson,
} from '../utils/csvHelper';

const manual = {
  reference: '测试版 §A-3', evidence: '样例特征', operation: '样例要求', acceptance: '样例复核项',
};

function fixture(code = 'FT-G60-032') {
  const state = createSeedAppState();
  const admin = state.personnel.find(p => p.role === 'admin')!;
  const fault = state.faults.find(f => f.code === code)!;
  const { engineId, componentId, systemId, id: faultId } = fault;
  const input = { engineId, componentId, systemId, faultId, faultDescription: fault.symptomSummary };
  return { state, admin, fault, input };
}

describe('知识提炼与生成', () => {
  it('仅从带标题的摘录提炼条款，未标明的内容不写入验收标准', () => {
    expect(extractClauseText('手册版本 A\n判断依据：样例现象\n维修步骤:\n第一步\n第二步\n验收标准：样例标准\n备注：其他内容'))
      .toEqual({ evidence: '样例现象', operation: '第一步\n第二步', acceptance: '样例标准' });
    expect(extractClauseText('上一工单验收通过').acceptance).toBe('');
  });
  it('所有标准故障均可提炼，设备层级不匹配时拒绝生成', () => {
    const { state, admin, input } = fixture();
    for (const f of state.faults) {
      const plan = generateRepairPlan(state, admin, { ...f, faultId: f.id, faultDescription: '' })!;
      expect(plan.faultCode).toBe(f.code);
      expect(plan.steps.length).toBeGreaterThan(0);
      expect(plan.checks.length).toBeGreaterThan(0);
      expect(plan.parts).toEqual(f.spareParts);
    }
    expect(generateRepairPlan(state, admin, { ...input, componentId: 'CP-G60-02' })).toBeUndefined();
    expect(generateRepairPlan(state, admin, { ...input, engineId: 'EQ-M40-003' })).toBeUndefined();
  });

  it('支持按现象、编码、手册、历史工单和设备构型检索', () => {
    const { state, admin, input, fault } = fixture('FT-W46-056');
    fault.manualClauses = [manual];
    const search = (q: string) => searchKnowledge(state, admin, input.engineId, input.componentId, q);
    expect(search('单缸排温升高、冒黑烟')[0].fault.id).toBe(input.faultId);
    expect(search('§A-3')[0].fault.id).toBe(input.faultId);
    expect(search('ft-w46-056')).toHaveLength(1);
    expect(search('FT-G60-032')).toHaveLength(0);
    expect(searchKnowledge(state, admin, '', '', 'WO-2026-1122-014')[0].fault.code).toBe('FT-G60-032');
    expect(search('不存在的记录ZYX')).toHaveLength(0);
  });

  it('按机型区分喷油器摘要，不把练习资料当作验收标准', () => {
    for (const [id, keyword] of [['FT-W46-056', '跨缸'], ['FT-G60-019', 'ELFI'], ['FT-M40-093', '限流']]) {
      const { state, admin, input } = fixture(id);
      const plan = generateRepairPlan(state, admin, input)!;
      expect(plan.trainingNote?.content).toContain(keyword);
      expect(plan.manuals).toHaveLength(0);
      const checks = planSections(plan, state, admin).find(s => s.title === '验收标准')!.lines.join();
      expect(checks).toContain('未录入');
      expect(checks).not.toContain(keyword);
    }
  });

  it('只引用已验收同构型案例，过滤当前工单及无权访问的历史记录', () => {
    const { state, admin, input } = fixture();
    const order = state.workOrders.find(w => w.faultId === input.faultId)!;
    const tech = state.personnel.find(p => p.role === 'technician' && !canUserViewWorkOrder(order, p))!;
    expect(canAccessMenu(tech, 'knowledge')).toBe(true);
    expect(hasPermission(tech, 'manage_faults')).toBe(false);
    state.workOrders = [
      order, { ...order, id: 'active', status: '维修中' },
      { ...order, id: 'other', engineId: 'EQ-W46-002' },
    ];
    const plan = generateRepairPlan(state, admin, input)!;
    expect(plan.cases.map(c => c.orderId)).toEqual([order.id]);
    expect(generateRepairPlan(state, admin, order)?.cases).toHaveLength(0);
    expect(generateRepairPlan(state, tech, input)?.cases).toHaveLength(0);
    expect(JSON.stringify(planSections(plan, state, tech))).not.toContain(order.orderNo);
    expect(searchKnowledge(state, tech, '', '', order.orderNo)).toHaveLength(0);
  });

  it('提炼现场观测与手册内容，保留来源并区分经验和规范', () => {
    const { state, admin, fault, input } = fixture();
    fault.manualClauses = [manual];
    const order = state.workOrders.find(w => w.faultId === input.faultId)!;
    order.acceptanceComment = '历史试车结论';
    order.lastRollbackReason = '上轮返修警示';
    const plan = generateRepairPlan(state, admin, {
      ...input, faultDescription: '增压器转速偏低', inspection: '全机排温上升； 复测记录 B\n外观记录 C',
    })!;
    fault.manualClauses = [];
    expect(plan.observations).toEqual(['全机排温上升', '复测记录 B', '外观记录 C']);
    const sections = planSections(plan, state, admin);
    const section = (title: string) => sections.find(s => s.title === title)!.lines.join();
    expect(section('故障判断依据')).toContain('共同词');
    expect(section('故障判断依据')).toContain(manual.evidence);
    expect(section('维修作业要点')).toContain(manual.operation);
    expect(section('验收标准')).toContain(manual.acceptance);
    expect(section('验收标准')).toContain(manual.reference);
    expect(section('验收标准')).not.toContain(order.acceptanceComment);
    expect(section('相似案例')).toContain(order.lastRollbackReason);
    expect(section('相似案例')).toContain(order.acceptanceComment);
  });

  it('实时检查备件缺口与在岗资质，无重合词时提示复核', () => {
    const { state, admin, input } = fixture('FT-W46-056');
    const plan = generateRepairPlan(state, admin, { ...input, faultDescription: '测试未知现象' })!;
    const part = state.spareCatalog.find(s => s.partCode === plan.parts[0].partCode)!;
    part.stockQuantity = 0;
    const text = () => JSON.stringify(planSections(plan, state, admin));
    expect(text()).toContain('缺 1只');
    expect(text()).toContain('符合派工条件 10 人');
    expect(text()).toContain('未找到共同特征词');
    part.stockQuantity = 4;
    state.personnel.forEach(p => { p.active = false; });
    expect(text()).toContain('库存 4只');
    expect(text()).toContain('符合派工条件 0 人');
  });

  it('JSON 全量备份及 CSV 条款、现场记录可往返，拒绝损坏的结构', () => {
    const { state, admin, fault, input } = fixture();
    fault.manualClauses = [manual];
    const order = state.workOrders.find(w => w.faultId === input.faultId)!;
    order.inspection = '记录 A\n记录 B';
    order.repairPlan = generateRepairPlan(state, admin, order);
    const payload = buildBackupPayload(state);
    const backup = validateBackupJson(JSON.stringify(payload));
    expect(backup.valid && backup.payload.workOrders.find(w => w.id === order.id)?.repairPlan).toEqual(order.repairPlan);
    const { engines, systems, components, faults, personnel } = state;
    const faultRows = parseCsvText(exportFaultsToCsv([fault], engines, systems, components)).records;
    expect(importFaultsFromCsv(faultRows, engines, systems, components).imported[0].manualClauses).toEqual([manual]);
    const rows = parseCsvText(exportWorkOrdersToCsv([order], engines, systems, components, faults)).records;
    expect(importWorkOrdersFromCsv(rows, engines, systems, components, faults, personnel).imported[0].inspection).toEqual(order.inspection);
    faultRows[0]['手册条款JSON'] = '[{}]';
    expect(importFaultsFromCsv(faultRows, engines, systems, components).errors).toHaveLength(1);
    expect(validateBackupJson(JSON.stringify(payload, (key, value) => key === 'repairPlan' ? {} : value)).valid).toBe(false);
  });
});
