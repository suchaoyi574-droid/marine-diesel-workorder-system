import { diagnosisPrompt, diagnosisTokenLimit } from './diagnosisPrompt.mjs';
import type {
  EngineModel,
  EquipmentComponent,
  EquipmentSystem,
  FaultDefinition,
  WorkOrder,
} from '../types';

export const DEEPSEEK_KEY_STORAGE = 'md_woms_deepseek_api_key';
export const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/chat/completions';
export const DEEPSEEK_DEFAULT_MODEL = 'deepseek-chat';

const IS_STATIC_DEMO_BUILD =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_STATIC_DEMO === 'true';

export interface SimilarWorkOrderMatch {
  order: WorkOrder;
  similarity: number; // 1..99
  historyHoursText: string;
  resultLabel: string; // 已验收 / 曾返修 / 曾返修(已验收) / 试车中 / 维修中 / 已派单 / 待派单
  resultTone: 'accepted' | 'rework' | 'active';
  reason: string;
  keyTakeaway?: string;
  engineName: string;
  systemName: string;
  componentName: string;
  faultName: string;
  source: 'deepseek' | 'local';
}

export interface SimilarFaultMatch {
  fault: FaultDefinition;
  similarity: number;
  reason: string;
  engineName: string;
  componentName: string;
  source: 'deepseek' | 'local';
}

export interface SimilarCaseRecommendationResult {
  workOrderMatches: SimilarWorkOrderMatch[];
  faultMatches: SimilarFaultMatch[];
  repairPlans?: unknown;
  aiSummary?: string;
  engineUsed: 'deepseek-server' | 'deepseek-browser' | 'local-semantic';
  modelLabel: string;
  latencyMs: number;
  aiError?: string;
}

export interface SimilarCaseSearchInput {
  queryText: string;
  engineId?: string;
  systemId?: string;
  componentId?: string;
  faultId?: string;
  workOrders: WorkOrder[];
  faults: FaultDefinition[];
  engines: EngineModel[];
  systems: EquipmentSystem[];
  components: EquipmentComponent[];
  topOrders?: number;
  topFaults?: number;
}

export interface ServerAiStatus {
  available: boolean;
  configured: boolean;
  provider: string;
  model: string;
  maskedKey: string;
}

/**
 * 轮机柴油机专业语义同义词簇（用于本地毫秒级初召回与海上断网兜底语义检索）
 */
const MARINE_SYNONYM_CLUSTERS: string[][] = [
  ['排烟温度', '排温', '排气温度', '高温', '过热', '热负荷', '温升'],
  ['冒黑烟', '黑烟', '燃烧不良', '雾化不良', '积炭', '积碳', '结焦', '冒烟'],
  ['增压', '涡轮', '增压器', '扫气压力', '进气压力', '喘振', '压气机', '叶轮', '扫气'],
  ['喷油器', '针阀', '油嘴', '雾化', '滴漏', '共轨', '喷油泵', '柱塞', '燃油', '高压油泵', '限流阀'],
  ['渗漏', '漏油', '微渗', '滴油', '密封', '垫片', '泄漏', '漏气', '密封圈'],
  ['漏水', '冷却水', '串液', '冷却', '结垢', '脏堵', '温降', '空冷器', '中冷器', '芯体', '端盖'],
  ['机油', '滑油', '润滑', '油压低', '油压下降', '压差', '滤器', '滤芯', '机油泵', '泵效'],
  ['异响', '敲缸', '振动', '拉缸', '磨损', '间隙', '拉伤', '烧瓦', '轴瓦', '轴承', '活塞', '活塞环', '缸套', '连杆'],
  ['卡滞', '卡死', '不落座', '空气弹簧', '排气阀', '进气阀', '阀座', '阀杆', '液压', '执行器'],
  ['缸盖', '气缸盖', '裂纹', '爆压', '压缩压力', 'pmax', 'pcomp', '气缸'],
  ['功率下降', '转速波动', '掉速', '失速', '抖动', '负荷', '喘振'],
];

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return 'sk-****';
  return `${trimmed.slice(0, 7)}...${trimmed.slice(-4)}`;
}

export function getSavedDeepSeekApiKey(): string {
  try {
    return (window.localStorage.getItem(DEEPSEEK_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveDeepSeekApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (!trimmed) {
      window.localStorage.removeItem(DEEPSEEK_KEY_STORAGE);
    } else {
      window.localStorage.setItem(DEEPSEEK_KEY_STORAGE, trimmed);
    }
  } catch {
    // ignore storage quota / private mode errors
  }
}

export function clearDeepSeekApiKey(): void {
  saveDeepSeekApiKey('');
}

export function formatWorkOrderHistoryHours(
  order: WorkOrder,
  fault?: FaultDefinition
): string {
  if (typeof order.repairHours === 'number' && order.repairHours > 0) {
    return `${Number(order.repairHours.toFixed(1))}h`;
  }
  if (order.repairRounds && order.repairRounds.length > 0) {
    const sum = order.repairRounds.reduce((s, r) => s + (Number(r.hours) || 0), 0);
    if (sum > 0) return `${Number(sum.toFixed(1))}h`;
  }
  if (fault?.estimatedHours) {
    return `预估 ${fault.estimatedHours}h`;
  }
  return '--';
}

export function formatWorkOrderResultMeta(order: WorkOrder): {
  label: string;
  tone: 'accepted' | 'rework' | 'active';
} {
  if ((order.rollbackCount || 0) > 0) {
    return {
      label: order.status === '已验收' ? '曾返修·已验收' : '曾返修',
      tone: 'rework',
    };
  }
  if (order.status === '已验收') {
    return { label: '已验收', tone: 'accepted' };
  }
  return { label: order.status, tone: 'active' };
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s，。、；：！？（）()【】[\]—\-·/\\,.:;!?'"`~]+/g, ' ')
    .trim();
}

function extractBigramsAndTerms(text: string): Set<string> {
  const norm = normalizeText(text);
  const tokens = new Set<string>();
  if (!norm) return tokens;

  // 英文/数字术语词
  const latinMatches = norm.match(/[a-z0-9#]+/g) || [];
  for (const w of latinMatches) {
    if (w.length >= 2) tokens.add(w);
  }

  // 中文连续字块拆 bi-gram 与 tri-gram
  const cjkChunks = norm.match(/[\u4e00-\u9fa5]+/g) || [];
  for (const chunk of cjkChunks) {
    if (chunk.length <= 2) {
      tokens.add(chunk);
    } else {
      for (let i = 0; i < chunk.length - 1; i++) {
        tokens.add(chunk.slice(i, i + 2));
      }
      for (let i = 0; i < chunk.length - 2; i++) {
        tokens.add(chunk.slice(i, i + 3));
      }
    }
  }
  return tokens;
}

function extractMatchedConcepts(text: string): {
  clusterIndices: Set<number>;
  matchedKeywords: string[];
} {
  const lower = text.toLowerCase();
  const clusterIndices = new Set<number>();
  const matchedKeywords: string[] = [];

  MARINE_SYNONYM_CLUSTERS.forEach((cluster, idx) => {
    for (const kw of cluster) {
      if (lower.includes(kw.toLowerCase())) {
        clusterIndices.add(idx);
        if (!matchedKeywords.includes(kw)) {
          matchedKeywords.push(kw);
        }
        break;
      }
    }
  });
  return { clusterIndices, matchedKeywords };
}

/**
 * 本地毫秒级船用柴油机语义检索与相似度打分（不依赖网络，既作 AI 初筛召回，又作海上离线完整兜底）
 */
export function rankSimilarCasesLocally(
  input: SimilarCaseSearchInput
): SimilarCaseRecommendationResult {
  const t0 = performance.now();
  const query = input.queryText.trim();
  const engineMap = new Map(input.engines.map((e) => [e.id, e]));
  const systemMap = new Map(input.systems.map((s) => [s.id, s]));
  const componentMap = new Map(input.components.map((c) => [c.id, c]));
  const faultMap = new Map(input.faults.map((f) => [f.id, f]));

  const ctxComp = input.componentId ? componentMap.get(input.componentId) : undefined;
  const ctxSys = input.systemId ? systemMap.get(input.systemId) : undefined;
  const ctxEng = input.engineId ? engineMap.get(input.engineId) : undefined;
  const ctxFlt = input.faultId ? faultMap.get(input.faultId) : undefined;

  const enrichedQuery = [
    query,
    ctxComp?.name || '',
    ctxSys?.name || '',
    ctxFlt?.faultName || '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!enrichedQuery.trim()) {
    return {
      workOrderMatches: [],
      faultMatches: [],
      engineUsed: 'local-semantic',
      modelLabel: '本地轮机语义检索引擎',
      latencyMs: 0,
    };
  }

  const queryTokens = extractBigramsAndTerms(query || enrichedQuery);
  const queryConcepts = extractMatchedConcepts(enrichedQuery);

  // 1. 对历史工单评分
  const scoredOrders: SimilarWorkOrderMatch[] = input.workOrders
    .map((wo) => {
      const eng = engineMap.get(wo.engineId);
      const sys = systemMap.get(wo.systemId);
      const cmp = componentMap.get(wo.componentId);
      const flt = faultMap.get(wo.faultId);

      const corpus = [
        wo.faultDescription,
        flt?.faultName || '',
        flt?.symptomSummary || '',
        flt?.possibleCauses || '',
        cmp?.name || '',
        sys?.name || '',
        eng?.name || '',
        wo.repairRecord || '',
        wo.acceptanceComment || '',
        wo.lastRollbackReason || '',
      ].join(' ');

      const docTokens = extractBigramsAndTerms(corpus);
      const docConcepts = extractMatchedConcepts(corpus);

      let tokenHits = 0;
      queryTokens.forEach((tk) => {
        if (docTokens.has(tk)) tokenHits++;
      });
      const tokenRecall =
        queryTokens.size > 0 ? tokenHits / Math.min(queryTokens.size, 18) : 0;

      const sharedConcepts: string[] = [];
      let conceptHits = 0;
      queryConcepts.clusterIndices.forEach((idx) => {
        if (docConcepts.clusterIndices.has(idx)) {
          conceptHits++;
          sharedConcepts.push(MARINE_SYNONYM_CLUSTERS[idx][0]);
        }
      });
      const conceptRecall =
        queryConcepts.clusterIndices.size > 0
          ? conceptHits / queryConcepts.clusterIndices.size
          : 0;

      let score = tokenRecall * 0.48 + conceptRecall * 0.34;

      const reasons: string[] = [];
      if (input.faultId && wo.faultId === input.faultId) {
        score += 0.32;
        reasons.push('同一标准故障条目');
      } else if (
        ctxComp &&
        (wo.componentId === ctxComp.id || cmp?.name === ctxComp.name)
      ) {
        score += 0.24;
        reasons.push(`同类部件「${cmp?.name || ctxComp.name}」`);
      } else if (
        ctxSys &&
        (wo.systemId === ctxSys.id || sys?.name === ctxSys.name)
      ) {
        score += 0.12;
        reasons.push(`同属「${sys?.name || ctxSys.name}」`);
      }

      if (ctxEng && wo.engineId === ctxEng.id) {
        score += 0.08;
      }

      if (sharedConcepts.length > 0) {
        reasons.push(`命中特征：${sharedConcepts.slice(0, 3).join(' / ')}`);
      }

      // 优先给予已闭环或有完整排故/返修教训的案例微小加权，更具工程参考价值
      if (wo.status === '已验收' || (wo.rollbackCount || 0) > 0) {
        score += 0.03;
      }

      const rawPct = Math.round(Math.min(97, Math.max(0, score * 92 + 12)));
      const resultMeta = formatWorkOrderResultMeta(wo);

      return {
        order: wo,
        similarity: tokenHits === 0 && conceptHits === 0 && reasons.length === 0 ? 0 : rawPct,
        historyHoursText: formatWorkOrderHistoryHours(wo, flt),
        resultLabel: resultMeta.label,
        resultTone: resultMeta.tone,
        reason:
          reasons.length > 0
            ? reasons.join(' · ')
            : `与「${cmp?.name || '部件'} - ${flt?.faultName || '故障'}」描述语义接近`,
        keyTakeaway:
          wo.lastRollbackReason
            ? `返修警示：${wo.lastRollbackReason.slice(0, 48)}`
            : wo.acceptanceComment
              ? `验收经验：${wo.acceptanceComment.slice(0, 48)}`
              : undefined,
        engineName: eng?.name || wo.engineId,
        systemName: sys?.name || wo.systemId,
        componentName: cmp?.name || wo.componentId,
        faultName: flt?.faultName || wo.faultId,
        source: 'local' as const,
      };
    })
    .filter((m) => m.similarity >= 36)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, input.topOrders ?? 5);

  // 2. 对 108 条标准故障知识库评分
  const scoredFaults: SimilarFaultMatch[] = input.faults
    .filter(f => (!input.engineId || f.engineId === input.engineId) &&
      (!input.systemId || f.systemId === input.systemId) &&
      (!input.componentId || f.componentId === input.componentId))
    .map((flt) => {
      const eng = engineMap.get(flt.engineId);
      const cmp = componentMap.get(flt.componentId);
      const corpus = [
        flt.faultName,
        flt.symptomSummary,
        flt.possibleCauses,
        flt.troubleshootingSteps,
        cmp?.name || '',
        eng?.name || '',
      ].join(' ');

      const docTokens = extractBigramsAndTerms(corpus);
      const docConcepts = extractMatchedConcepts(corpus);

      let tokenHits = 0;
      queryTokens.forEach((tk) => {
        if (docTokens.has(tk)) tokenHits++;
      });
      const tokenRecall =
        queryTokens.size > 0 ? tokenHits / Math.min(queryTokens.size, 18) : 0;

      const sharedConcepts: string[] = [];
      let conceptHits = 0;
      queryConcepts.clusterIndices.forEach((idx) => {
        if (docConcepts.clusterIndices.has(idx)) {
          conceptHits++;
          sharedConcepts.push(MARINE_SYNONYM_CLUSTERS[idx][0]);
        }
      });
      const conceptRecall =
        queryConcepts.clusterIndices.size > 0
          ? conceptHits / queryConcepts.clusterIndices.size
          : 0;

      let score = tokenRecall * 0.5 + conceptRecall * 0.35;
      const reasons: string[] = [];
      if (ctxComp && (flt.componentId === ctxComp.id || cmp?.name === ctxComp.name)) {
        score += 0.22;
        reasons.push(`部件「${cmp?.name}」`);
      }
      if (ctxEng && flt.engineId === ctxEng.id) {
        score += 0.1;
        reasons.push('同机型匹配');
      }
      if (sharedConcepts.length > 0) {
        reasons.push(`关键词：${sharedConcepts.slice(0, 3).join(' / ')}`);
      }

      if (ctxFlt?.id === flt.id) {
        score += 0.35;
        reasons.push('已选标准故障');
      }
      const pct = Math.round(Math.min(98, Math.max(0, score * 92 + 10)));
      return {
        fault: flt,
        similarity: tokenHits === 0 && conceptHits === 0 && reasons.length === 0 ? 0 : pct,
        reason: reasons.join(' · ') || '故障现象语义相似',
        engineName: eng?.name || flt.engineId,
        componentName: cmp?.name || flt.componentId,
        source: 'local' as const,
      };
    })
    .filter((m) => m.similarity >= 38)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, input.topFaults ?? 4);

  return {
    workOrderMatches: scoredOrders,
    faultMatches: scoredFaults,
    engineUsed: 'local-semantic',
    modelLabel: '本地轮机语义检索引擎（108条知识库+历史工单）',
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

/**
 * 构造发送给 DeepSeek AI 的紧凑结构化上下文
 */
function buildCompactAiPayload(
  input: SimilarCaseSearchInput,
  localPreRecall: SimilarCaseRecommendationResult
) {
  const engineMap = new Map(input.engines.map((e) => [e.id, e]));
  const systemMap = new Map(input.systems.map((s) => [s.id, s]));
  const componentMap = new Map(input.components.map((c) => [c.id, c]));
  const faultMap = new Map(input.faults.map((f) => [f.id, f]));

  // 全量历史工单仅 20 条左右，全部送给 DeepSeek 做精准语义排序（超过 35 条时取本地召回 Top 25）
  const candidateOrders =
    input.workOrders.length <= 35
      ? input.workOrders
      : rankSimilarCasesLocally({ ...input, topOrders: 25 }).workOrderMatches.map(
          (m) => m.order
        );

  const ordersDigest = candidateOrders.map((wo) => {
    const flt = faultMap.get(wo.faultId);
    const resMeta = formatWorkOrderResultMeta(wo);
    return {
      orderNo: wo.orderNo,
      engine: engineMap.get(wo.engineId)?.name || wo.engineId,
      component: componentMap.get(wo.componentId)?.name || wo.componentId,
      faultName: flt?.faultName || wo.faultId,
      symptom: wo.faultDescription.slice(0, 90),
      hours: formatWorkOrderHistoryHours(wo, flt),
      result: resMeta.label,
      rollbackCount: wo.rollbackCount || 0,
      rollbackReason: wo.lastRollbackReason?.slice(0, 60) || '',
      acceptance: wo.acceptanceComment?.slice(0, 60) || '',
    };
  });

  // 从 108 条知识库中先用本地语义召回 Top 14 候选条目送入 DeepSeek 精排
  const topKbCandidates = rankSimilarCasesLocally({
    ...input,
    topOrders: 0,
    topFaults: 14,
  }).faultMatches;

  const kbDigest = (
    topKbCandidates.length > 0
      ? topKbCandidates.map((m) => m.fault)
      : localPreRecall.faultMatches.map((m) => m.fault)
  ).map((f) => ({
    code: f.code,
    engine: engineMap.get(f.engineId)?.name || f.engineId,
    component: componentMap.get(f.componentId)?.name || f.componentId,
    faultName: f.faultName,
    level: f.faultLevel,
    symptom: f.symptomSummary.slice(0, 70),
    hours: f.estimatedHours,
    steps: f.troubleshootingSteps.slice(0, 150),
    parts: f.spareParts.map(({ partCode, partName }) => ({ partCode, partName })),
  }));

  return {
    queryText: input.queryText.trim(),
    context: {
      engineName: input.engineId ? engineMap.get(input.engineId)?.name || '' : '',
      systemName: input.systemId ? systemMap.get(input.systemId)?.name || '' : '',
      componentName: input.componentId
        ? componentMap.get(input.componentId)?.name || ''
        : '',
      faultName: input.faultId ? faultMap.get(input.faultId)?.faultName || '' : '',
    },
    ordersDigest,
    kbDigest,
  };
}

interface DeepSeekStructuredResponse {
  repairPlans?: unknown;
  aiSummary?: string;
  workOrderMatches?: Array<{
    orderNo: string;
    similarity: number;
    reason?: string;
    keyTakeaway?: string;
  }>;
  faultMatches?: Array<{
    code: string;
    similarity: number;
    reason?: string;
  }>;
}

function hydrateAiResult(
  aiJson: DeepSeekStructuredResponse,
  candidates: ReturnType<typeof buildCompactAiPayload>,
  input: SimilarCaseSearchInput,
  localFallback: SimilarCaseRecommendationResult,
  engineUsed: 'deepseek-server' | 'deepseek-browser',
  modelLabel: string,
  latencyMs: number
): SimilarCaseRecommendationResult {
  const orderByNo = new Map(input.workOrders.map((w) => [w.orderNo, w]));
  const allowedCodes = new Set(candidates.kbDigest.map(f => f.code));
  const faultByCode = new Map(input.faults.filter(f => allowedCodes.has(f.code)).map(f => [f.code, f]));
  const faultById = new Map(input.faults.map((f) => [f.id, f]));
  const engineMap = new Map(input.engines.map((e) => [e.id, e]));
  const systemMap = new Map(input.systems.map((s) => [s.id, s]));
  const componentMap = new Map(input.components.map((c) => [c.id, c]));

  const seenOrderNos = new Set<string>();
  const hydratedOrders: SimilarWorkOrderMatch[] = [];
  for (const item of aiJson.workOrderMatches || []) {
    if (!item?.orderNo || seenOrderNos.has(item.orderNo)) continue;
    const wo = orderByNo.get(item.orderNo);
    if (!wo) continue;
    seenOrderNos.add(item.orderNo);
    const flt = faultById.get(wo.faultId);
    const resMeta = formatWorkOrderResultMeta(wo);
    const sim = Math.min(99, Math.max(10, Math.round(Number(item.similarity) || 70)));
    hydratedOrders.push({
      order: wo,
      similarity: sim,
      historyHoursText: formatWorkOrderHistoryHours(wo, flt),
      resultLabel: resMeta.label,
      resultTone: resMeta.tone,
      reason: (item.reason || 'DeepSeek AI 判定故障机理与历史工单高度相似').trim(),
      keyTakeaway: item.keyTakeaway?.trim() || undefined,
      engineName: engineMap.get(wo.engineId)?.name || wo.engineId,
      systemName: systemMap.get(wo.systemId)?.name || wo.systemId,
      componentName: componentMap.get(wo.componentId)?.name || wo.componentId,
      faultName: flt?.faultName || wo.faultId,
      source: 'deepseek',
    });
  }

  const seenFaultCodes = new Set<string>();
  const hydratedFaults: SimilarFaultMatch[] = [];
  for (const item of aiJson.faultMatches || []) {
    if (!item?.code || seenFaultCodes.has(item.code)) continue;
    const flt = faultByCode.get(item.code);
    if (!flt) continue;
    seenFaultCodes.add(item.code);
    const sim = Math.min(99, Math.max(10, Math.round(Number(item.similarity) || 72)));
    hydratedFaults.push({
      fault: flt,
      similarity: sim,
      reason: (item.reason || 'DeepSeek AI 语义匹配标准故障条目').trim(),
      engineName: engineMap.get(flt.engineId)?.name || flt.engineId,
      componentName: componentMap.get(flt.componentId)?.name || flt.componentId,
      source: 'deepseek',
    });
  }

  hydratedOrders.sort((a, b) => b.similarity - a.similarity);
  hydratedFaults.sort((a, b) => b.similarity - a.similarity);

  return {
    workOrderMatches:
      hydratedOrders.length > 0
        ? hydratedOrders.slice(0, input.topOrders ?? 5)
        : localFallback.workOrderMatches,
    faultMatches:
      hydratedFaults.length > 0
        ? hydratedFaults.slice(0, input.topFaults ?? 4)
        : localFallback.faultMatches,
    repairPlans: aiJson.repairPlans,
    aiSummary: aiJson.aiSummary?.trim() || undefined,
    engineUsed,
    modelLabel,
    latencyMs,
  };
}

let cachedServerStatus: ServerAiStatus | null = null;
let lastStatusCheckTs = 0;

export async function checkServerAiStatus(force = false): Promise<ServerAiStatus> {
  if (IS_STATIC_DEMO_BUILD || window.location.protocol === 'file:') {
    return {
      available: false,
      configured: false,
      provider: 'deepseek',
      model: DEEPSEEK_DEFAULT_MODEL,
      maskedKey: '',
    };
  }
  const now = Date.now();
  if (!force && cachedServerStatus && now - lastStatusCheckTs < 15000) {
    return cachedServerStatus;
  }
  try {
    const resp = await fetch('/api/ai/status', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    cachedServerStatus = {
      available: true,
      configured: Boolean(data.configured),
      provider: data.provider || 'deepseek',
      model: data.model || DEEPSEEK_DEFAULT_MODEL,
      maskedKey: data.maskedKey || '',
    };
    lastStatusCheckTs = now;
    return cachedServerStatus;
  } catch {
    cachedServerStatus = {
      available: false,
      configured: false,
      provider: 'deepseek',
      model: DEEPSEEK_DEFAULT_MODEL,
      maskedKey: '',
    };
    lastStatusCheckTs = now;
    return cachedServerStatus;
  }
}

export async function testDeepSeekConnection(
  customApiKey?: string
): Promise<{ ok: boolean; mode: 'server' | 'browser'; message: string; model?: string }> {
  const browserKey = (customApiKey ?? getSavedDeepSeekApiKey()).trim();
  const serverStatus = await checkServerAiStatus(true);

  if (serverStatus.available && (serverStatus.configured || browserKey)) {
    try {
      const resp = await fetch('/api/ai/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(browserKey ? { 'X-DeepSeek-Key': browserKey } : {}),
        },
        body: JSON.stringify({}),
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        return {
          ok: true,
          mode: 'server',
          model: data.model || DEEPSEEK_DEFAULT_MODEL,
          message: `DeepSeek 后端代理连接正常（模型：${data.model || DEEPSEEK_DEFAULT_MODEL}）`,
        };
      }
      return {
        ok: false,
        mode: 'server',
        message: data.message || '后端 DeepSeek 接口测试失败',
      };
    } catch (err) {
      return {
        ok: false,
        mode: 'server',
        message: err instanceof Error ? err.message : '后端代理不可达',
      };
    }
  }

  if (!browserKey) {
    return {
      ok: false,
      mode: 'browser',
      message: '请先输入您的 DeepSeek API Key（以 sk- 开头）。',
    };
  }

  try {
    const resp = await fetch(DEEPSEEK_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${browserKey}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_DEFAULT_MODEL,
        messages: [
          { role: 'system', content: 'Strictly reply JSON: {"ok":true}' },
          { role: 'user', content: 'ping' },
        ],
        response_format: { type: 'json_object' },
        max_tokens: 24,
        temperature: 0,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return {
        ok: false,
        mode: 'browser',
        message: `DeepSeek API 返回 HTTP ${resp.status}${errText ? `：${errText.slice(0, 100)}` : ''}`,
      };
    }
    const data = await resp.json();
    return {
      ok: true,
      mode: 'browser',
      model: data.model || DEEPSEEK_DEFAULT_MODEL,
      message: `DeepSeek API 直连校验通过（模型：${data.model || DEEPSEEK_DEFAULT_MODEL}）`,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'browser',
      message: `无法连接 DeepSeek 接口：${err instanceof Error ? err.message : '网络异常'}`,
    };
  }
}

/**
 * 调用 DeepSeek AI（后端安全代理优先，GitHub Pages / 离线单页支持浏览器本地 Key 直连，无 Key 或断网自动降级本地语义引擎）
 */
export async function requestSimilarCaseRecommendation(
  input: SimilarCaseSearchInput,
  signal?: AbortSignal
): Promise<SimilarCaseRecommendationResult> {
  const t0 = performance.now();
  const localFallback = rankSimilarCasesLocally(input);

  if (input.queryText.trim().length < 2) {
    return localFallback;
  }

  const browserKey = getSavedDeepSeekApiKey();
  const serverStatus = await checkServerAiStatus();
  const compactPayload = buildCompactAiPayload(input, localFallback);

  // 通道 1：本地 SQLite 全栈后端代理（优先使用 .env 中的 DEEPSEEK_API_KEY，零前端密钥暴露）
  if (serverStatus.available && (serverStatus.configured || browserKey)) {
    try {
      const resp = await fetch('/api/ai/similar-cases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(browserKey ? { 'X-DeepSeek-Key': browserKey } : {}),
        },
        body: JSON.stringify(compactPayload),
        signal,
      });
      const data = await resp.json();
      if (resp.ok && data.ok && data.result) {
        return hydrateAiResult(
          data.result as DeepSeekStructuredResponse,
          compactPayload,
          input,
          localFallback,
          'deepseek-server',
          `DeepSeek AI（${data.model || DEEPSEEK_DEFAULT_MODEL} · 后端代理）`,
          Math.round(performance.now() - t0)
        );
      }
      return {
        ...localFallback,
        aiError: data.message || `DeepSeek 后端返回 HTTP ${resp.status}`,
      };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      return {
        ...localFallback,
        aiError: `DeepSeek 后端请求异常，已自动展示本地语义匹配结果`,
      };
    }
  }

  // 通道 2：GitHub Pages / 静态双击版浏览器直连 DeepSeek API（使用用户本地保存的 Key）
  if (browserKey) {
    try {
      const resp = await fetch(DEEPSEEK_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${browserKey}`,
        },
        body: JSON.stringify({
          model: DEEPSEEK_DEFAULT_MODEL,
          messages: [
            { role: 'system', content: diagnosisPrompt },
            { role: 'user', content: JSON.stringify(compactPayload) },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.15,
          max_tokens: diagnosisTokenLimit,
        }),
        signal,
      });

      if (!resp.ok) {
        return {
          ...localFallback,
          aiError: `DeepSeek 接口返回 HTTP ${resp.status}，已自动回退本地语义引擎`,
        };
      }

      const data = await resp.json();
      const rawContent: string = data?.choices?.[0]?.message?.content || '{}';
      const parsed = JSON.parse(rawContent) as DeepSeekStructuredResponse;
      return hydrateAiResult(
        parsed,
        compactPayload,
        input,
        localFallback,
        'deepseek-browser',
        `DeepSeek AI（${data.model || DEEPSEEK_DEFAULT_MODEL}）`,
        Math.round(performance.now() - t0)
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      return {
        ...localFallback,
        aiError: `DeepSeek 网络暂不可用，已自动展示本地语义匹配结果`,
      };
    }
  }

  // 通道 3：未配置 Key 时纯本地毫秒级语义推荐
  return localFallback;
}
