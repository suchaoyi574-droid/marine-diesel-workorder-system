import { describe, expect, it, vi } from 'vitest';
import { SEED_COMPONENTS, SEED_ENGINES, SEED_FAULTS, SEED_PERSONNEL,
  SEED_SPARE_CATALOG, SEED_SYSTEMS, SEED_WORK_ORDERS } from '../data/seedData';
import { buildRepairPlans, checkStock, suggestCrew } from '../utils/repairPlans';
import { rankSimilarCasesLocally, requestSimilarCaseRecommendation } from '../utils/similarCaseEngine';

const fault = SEED_FAULTS[0];
const input = {
  queryText: fault.symptomSummary, engineId: fault.engineId, componentId: fault.componentId,
  workOrders: SEED_WORK_ORDERS, faults: [fault], engines: SEED_ENGINES,
  systems: SEED_SYSTEMS, components: SEED_COMPONENTS,
};
const matches = rankSimilarCasesLocally(input).faultMatches;
const part = fault.spareParts[0];
const plan = { code: fault.code, title: '检查', condition: '待确认', action: '复核',
  crew: '主修', verify: '复验', partCodes: [] };

describe('维修方案', () => {
  it.each([
    '高负荷切换增压器时出现喘振，增压压力波动超 8%，排烟温度偏高',
    '共轨喷油器针阀卡滞雾化不良，单缸排温升高且主机冒黑烟',
    '双联滑油滤器压差升高，主机滑油总管压力持续偏低',
    '气缸盖水腔冷却不足热负荷偏高，端盖接口轻微渗漏',
  ])('故障管理示例可离线召回方案 %s', queryText => {
    const local = rankSimilarCasesLocally({ ...input, queryText, faults: SEED_FAULTS,
      engineId: undefined, componentId: undefined });
    expect(buildRepairPlans(local.faultMatches, undefined).length).toBeGreaterThan(0);
  });

  it('同一故障允许多种方案，去重并从故障库取备件', () => {
    const plans = buildRepairPlans(matches, [plan, plan, { ...plan, title: '更换', partCodes: [part.partCode] }]);
    expect(plans.map(p => p.parts)).toEqual([[], [part]]);
  });

  it('拒绝未知故障、伪造备件和异常结构，保留本地方案', () => {
    for (const raw of [null, {}, [null, { ...plan, code: 'fake' }, { ...plan, partCodes: ['fake'] }]]) {
      expect(buildRepairPlans(matches, raw)[0]).toMatchObject({ source: '知识库', action: fault.troubleshootingSteps });
    }
    expect(buildRepairPlans([], [plan])).toEqual([]);
  });

  it('核对实际库存和机型', () => {
    const row = SEED_SPARE_CATALOG.find(r => r.partCode === part.partCode)!;
    expect(checkStock(part, matches[0].engineName, [{ ...row, stockQuantity: 0 }])).toContain('缺 1');
    expect(checkStock(part, '其他机型', [row])).toBe('库存待核实');
  });

  it('排除停用及低资质人员，优先考虑同部件验收经历', () => {
    const tech = SEED_PERSONNEL.find(p => p.role === 'technician')!;
    const high = { ...tech, skillLevel: '高级' as const };
    const match = { ...matches[0], fault: { ...fault, faultLevel: '高级' as const } };
    const crew = suggestCrew(match, [{ ...high, active: false }, { ...tech, skillLevel: '初级' },
      { ...high, id: 'a' }, { ...high, id: 'b' }], [{ ...SEED_WORK_ORDERS[0],
      status: '已验收', assigneeId: 'b', componentId: fault.componentId }]);
    expect(crew.map(c => c.person.id)).toEqual(['b', 'a']);
  });

  it('代理请求包含标准备件且不新增人员信息，返回方案与诊断同时可用', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ configured: true, ok: true }))
      .mockResolvedValueOnce(Response.json({ ok: true, result: { aiSummary: '诊断',
        faultMatches: [{ code: fault.code, similarity: 90 }], repairPlans: [plan] } }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const result = await requestSimilarCaseRecommendation(input);
      expect(result.aiSummary).toBe('诊断');
      expect(buildRepairPlans(result.faultMatches, result.repairPlans)[0].source).toBe('DeepSeek');
      const body = fetchMock.mock.calls[1][1].body;
      expect(body).toContain(part.partCode);
      expect(body).not.toContain('assigneeName');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
