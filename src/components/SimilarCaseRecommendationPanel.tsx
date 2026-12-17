import { RepairPlans } from './RepairPlans';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FaultDefinition } from '../types';
import {
  checkServerAiStatus,
  clearDeepSeekApiKey,
  getSavedDeepSeekApiKey,
  maskApiKey,
  rankSimilarCasesLocally,
  requestSimilarCaseRecommendation,
  saveDeepSeekApiKey,
  testDeepSeekConnection,
  type ServerAiStatus,
  type SimilarCaseRecommendationResult,
  type SimilarWorkOrderMatch,
} from '../utils/similarCaseEngine';
import { FaultLevelBadge } from './Badges';
import { HistoricalCaseDetailModal } from './HistoricalCaseDetailModal';

interface Props {
  queryText: string;
  engineId?: string;
  systemId?: string;
  componentId?: string;
  faultId?: string;
  onAdoptFault?: (fault: FaultDefinition) => void;
  onAdoptHistoricalCase?: (match: SimilarWorkOrderMatch) => void;
  compact?: boolean;
}

export const SimilarCaseRecommendationPanel: React.FC<Props> = ({
  queryText,
  engineId,
  systemId,
  componentId,
  faultId,
  onAdoptFault,
  onAdoptHistoricalCase,
  compact = false,
}) => {
  const { state, currentUser, visibleWorkOrders } = useApp();

  // 严格遵循数据权限隔离：管理员/主管检索全量历史工单，普通维修员仅检索本人可见工单 + 全量 108 条知识库
  const searchableWorkOrders = useMemo(() => {
    if (currentUser.role === 'admin' || currentUser.role === 'supervisor') {
      return state.workOrders;
    }
    return visibleWorkOrders;
  }, [currentUser.role, state.workOrders, visibleWorkOrders]);

  const [serverStatus, setServerStatus] = useState<ServerAiStatus>({
    available: false,
    configured: false,
    provider: 'deepseek',
    model: 'deepseek-chat',
    maskedKey: '',
  });
  const [browserKey, setBrowserKey] = useState<string>(() =>
    getSavedDeepSeekApiKey()
  );
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [keyInput, setKeyInput] = useState<string>(() =>
    getSavedDeepSeekApiKey()
  );
  const [testingKey, setTestingKey] = useState(false);
  const [testMessage, setTestMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [result, setResult] = useState<SimilarCaseRecommendationResult | null>(
    null
  );
  const [selectedCase, setSelectedCase] =
    useState<SimilarWorkOrderMatch | null>(null);
  const [manualRefreshSeq, setManualRefreshSeq] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  // 初始化探测本地 SQLite 后端是否已通过 .env 安全配置 DeepSeek Key
  useEffect(() => {
    let active = true;
    checkServerAiStatus().then((st) => {
      if (active) setServerStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  const hasDeepSeekReady = serverStatus.configured || Boolean(browserKey);

  // 1. 毫秒级本地语义预召回（用户输入瞬间即时出结果，零白屏等待）
  const localInstantResult = useMemo(
    () =>
      rankSimilarCasesLocally({
        queryText,
        engineId,
        systemId,
        componentId,
        faultId,
        workOrders: searchableWorkOrders,
        faults: state.faults,
        engines: state.engines,
        systems: state.systems,
        components: state.components,
        topOrders: 5,
        topFaults: 3,
      }),
    [
      queryText,
      engineId,
      systemId,
      componentId,
      faultId,
      searchableWorkOrders,
      state.faults,
      state.engines,
      state.systems,
      state.components,
    ]
  );

  // 2. 防抖触发 DeepSeek AI 深度语义精排与根因研判
  const runAiSearch = useCallback(
    async (signal: AbortSignal) => {
      setAiLoading(true);
      try {
        const res = await requestSimilarCaseRecommendation(
          {
            queryText,
            engineId,
            systemId,
            componentId,
            faultId,
            workOrders: searchableWorkOrders,
            faults: state.faults,
            engines: state.engines,
            systems: state.systems,
            components: state.components,
            topOrders: 5,
            topFaults: 3,
          },
          signal
        );
        if (!signal.aborted) {
          setResult(res);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setResult(localInstantResult);
        }
      } finally {
        if (!signal.aborted) {
          setAiLoading(false);
        }
      }
    },
    [
      queryText,
      engineId,
      systemId,
      componentId,
      faultId,
      searchableWorkOrders,
      state.faults,
      state.engines,
      state.systems,
      state.components,
      localInstantResult,
    ]
  );

  useEffect(() => {
    // 立刻刷新本地即时匹配，保证零延迟反馈
    setResult(localInstantResult);

    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    const trimmed = queryText.trim();
    if (!hasDeepSeekReady || trimmed.length < 4) {
      setAiLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const timer = window.setTimeout(() => {
      runAiSearch(controller.signal);
    }, 650);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    queryText,
    engineId,
    systemId,
    componentId,
    faultId,
    hasDeepSeekReady,
    manualRefreshSeq,
    localInstantResult,
    runAiSearch,
  ]);

  const handleSaveKey = async () => {
    const cleaned = keyInput.trim();
    saveDeepSeekApiKey(cleaned);
    setBrowserKey(cleaned);
    setTestMessage(null);
    if (!cleaned) {
      setTestMessage({
        ok: true,
        text: '已清除浏览器本地 Key（若本地后端 .env 已配置仍可走服务端代理）。',
      });
      return;
    }
    setTestingKey(true);
    const res = await testDeepSeekConnection(cleaned);
    setTestingKey(false);
    setTestMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      setManualRefreshSeq((s) => s + 1);
    }
  };

  const handleTestCurrent = async () => {
    setTestingKey(true);
    setTestMessage(null);
    const res = await testDeepSeekConnection(keyInput.trim() || undefined);
    setTestingKey(false);
    setTestMessage({ ok: res.ok, text: res.message });
  };

  const activeResult = result || localInstantResult;
  const hasQuery =
    queryText.trim().length > 0 || Boolean(componentId) || Boolean(faultId);

  return (
    <div
      data-testid="similar-case-recommendation-panel"
      className="flex flex-col h-full rounded-xl border border-sky-200/80 bg-gradient-to-b from-slate-900 via-[#0b1f3b] to-[#0d2547] text-white overflow-hidden shadow-lg"
    >
      {/* 头部状态条 + DeepSeek API 安全配置入口 */}
      <div className="px-3.5 py-3 border-b border-white/10 bg-slate-950/50 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-cyan-400 to-indigo-500 text-slate-950 flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-extrabold text-white truncate">
                AI 智能故障相似案例推荐
              </h4>
              <div className="text-[10px] text-sky-200/80 truncate">
                实时检索 {searchableWorkOrders.length} 份历史工单 +{' '}
                {state.faults.length} 条故障知识库
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="btn-deepseek-config-toggle"
              onClick={() => setShowKeyConfig((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                hasDeepSeekReady
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-amber-500/20 border-amber-400/50 text-amber-200 hover:bg-amber-500/30'
              }`}
              title="配置或测试 DeepSeek AI 接口（密钥仅保存在本地浏览器或服务端 .env，绝不上传至 Git）"
            >
              <KeyRound className="w-3 h-3" />
              {hasDeepSeekReady ? 'DeepSeek 已就绪' : '配置 DeepSeek'}
            </button>

            {hasQuery && hasDeepSeekReady && (
              <button
                type="button"
                data-testid="btn-deepseek-refresh"
                disabled={aiLoading}
                onClick={() => setManualRefreshSeq((s) => s + 1)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 disabled:opacity-40"
                title="立即使用 DeepSeek 重新深度研判"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`}
                />
              </button>
            )}
          </div>
        </div>

        {/* 引擎实时状态指示行 */}
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span
            data-testid="similar-engine-badge"
            className="inline-flex items-center gap-1 text-cyan-300 font-medium truncate"
          >
            {aiLoading ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                DeepSeek AI 正在结合 108 条知识库与历史工单语义研判...
              </>
            ) : activeResult.engineUsed !== 'local-semantic' ? (
              <>
                <Sparkles className="w-3 h-3 text-cyan-300 shrink-0" />
                {activeResult.modelLabel} · {activeResult.latencyMs}ms
              </>
            ) : (
              <>
                <ShieldCheck className="w-3 h-3 text-emerald-300 shrink-0" />
                {activeResult.modelLabel}
              </>
            )}
          </span>
          {serverStatus.configured && (
            <span className="font-mono text-emerald-300/90 shrink-0">
              .env ({serverStatus.maskedKey})
            </span>
          )}
        </div>

        {/* 展开式 DeepSeek API Key 安全配置面板 */}
        {showKeyConfig && (
          <div className="rounded-xl bg-slate-950/90 border border-cyan-400/35 p-3 space-y-2 text-[11px]">
            <div className="flex items-center justify-between text-cyan-200 font-semibold">
              <span>DeepSeek API 接口设置（deepseek-chat）</span>
              {serverStatus.configured && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                  本地后端 .env 已配置
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-300 leading-relaxed">
              为防止 API 密钥泄露到公开代码仓库，线上版绝不硬编码密钥。本地后端启动时自动读取被{' '}
              <code className="text-cyan-300">.gitignore</code> 忽略的{' '}
              <code className="text-cyan-300">.env</code>；若在 GitHub Pages 在线版使用，可在此输入您的 DeepSeek Key（仅保存在当前浏览器本地）。
            </p>
            <div className="flex items-center gap-1.5">
              <input
                type="password"
                data-testid="input-deepseek-api-key"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={
                  browserKey
                    ? `当前本地 Key：${maskApiKey(browserKey)}`
                    : '输入 DeepSeek API Key（sk-...）'
                }
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                data-testid="btn-save-deepseek-key"
                disabled={testingKey}
                onClick={handleSaveKey}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs whitespace-nowrap disabled:opacity-50"
              >
                保存并验证
              </button>
              <button
                type="button"
                disabled={testingKey}
                onClick={handleTestCurrent}
                className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs whitespace-nowrap disabled:opacity-50"
              >
                测试
              </button>
              {browserKey && (
                <button
                  type="button"
                  onClick={() => {
                    clearDeepSeekApiKey();
                    setBrowserKey('');
                    setKeyInput('');
                    setTestMessage({
                      ok: true,
                      text: '已清除浏览器本地保存的 API Key。',
                    });
                  }}
                  title="清除浏览器本地 Key"
                  className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {testMessage && (
              <div
                className={`px-2.5 py-1.5 rounded-lg text-[11px] flex items-center gap-1.5 ${
                  testMessage.ok
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                    : 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                }`}
              >
                {testMessage.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{testMessage.text}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 主体推荐列表区 */}
      <div
        className={`p-3.5 overflow-y-auto space-y-3.5 flex-1 ${
          compact ? 'max-h-[540px]' : ''
        }`}
      >
        {activeResult.aiError && (
          <div className="rounded-lg bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-[11px] text-amber-200 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{activeResult.aiError}</span>
          </div>
        )}

        {/* DeepSeek AI 专家综合研判建议卡 */}
        {activeResult.aiSummary && (
          <div
            data-testid="deepseek-ai-summary"
            className="rounded-xl bg-gradient-to-r from-cyan-500/20 via-sky-500/15 to-indigo-500/20 border border-cyan-400/40 p-3 space-y-1"
          >
            <div className="text-[11px] font-bold text-cyan-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              DeepSeek 轮机专家综合研判
            </div>
            <p className="text-xs text-sky-50 leading-relaxed">
              {activeResult.aiSummary}
            </p>
          </div>
        )}

        {hasQuery && (
          <RepairPlans result={activeResult} orders={searchableWorkOrders}
            engineId={engineId} systemId={systemId} componentId={componentId}
            faultId={faultId} onAdoptFault={onAdoptFault} />
        )}

        {!hasQuery ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] py-8 px-4 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-cyan-300/70 mx-auto" />
            <div className="text-xs font-semibold text-sky-100">
              填写左侧「故障现象详细描述」后自动推荐相似案例
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              例如输入：「排烟温度偏高、扫气压力下降、主机冒黑烟」或「喷油器滴漏卡滞、单缸爆压偏低」，系统将自动匹配历史工单与 108 条知识库。
            </p>
          </div>
        ) : (
          <>
            {/* 1. 历史相似工单 4 列表格（历史案例 | 相似度 | 历史工时 | 维修结果） */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-sky-100">
                  相似历史工单案例（{activeResult.workOrderMatches.length} 条）
                </span>
                <span className="text-slate-400">
                  点击任意案例查看维修记录、备件与验收结果
                </span>
              </div>

              {activeResult.workOrderMatches.length === 0 ? (
                <div className="rounded-xl bg-white/[0.04] border border-white/10 py-6 text-center text-xs text-slate-400">
                  暂未匹配到高相似度历史工单，请补充更具体的异常症状关键词
                </div>
              ) : (
                <div className="rounded-xl border border-white/15 overflow-hidden bg-slate-950/55">
                  <table
                    data-testid="similar-cases-table"
                    className="w-full text-left text-xs"
                  >
                    <thead className="bg-white/[0.07] text-[11px] text-sky-200/90 border-b border-white/10">
                      <tr>
                        <th className="py-2 px-2.5">历史案例</th>
                        <th className="py-2 px-2 text-center whitespace-nowrap">
                          相似度
                        </th>
                        <th className="py-2 px-2 text-center whitespace-nowrap">
                          历史工时
                        </th>
                        <th className="py-2 px-2.5 text-right whitespace-nowrap">
                          维修结果
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {activeResult.workOrderMatches.map((m) => (
                        <tr
                          key={m.order.id}
                          data-testid={`similar-case-row-${m.order.orderNo}`}
                          onClick={() => setSelectedCase(m)}
                          className="cursor-pointer hover:bg-cyan-500/15 transition group"
                        >
                          <td className="py-2.5 px-2.5 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-cyan-300 group-hover:underline">
                                {m.order.orderNo}
                              </span>
                              <ChevronRight className="w-3 h-3 text-slate-500 group-hover:text-cyan-300 shrink-0" />
                            </div>
                            <div className="text-[11px] text-white/90 font-medium truncate max-w-[200px]">
                              {m.componentName} · {m.faultName}
                            </div>
                            <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                              {m.reason}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            <span
                              className={`inline-block font-mono font-extrabold px-2 py-0.5 rounded-full text-[11px] ${
                                m.similarity >= 85
                                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                                  : m.similarity >= 70
                                    ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                              }`}
                            >
                              {m.similarity}%
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-sky-100 whitespace-nowrap">
                            {m.historyHoursText}
                          </td>
                          <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                m.resultTone === 'rework'
                                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                                  : m.resultTone === 'accepted'
                                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                                    : 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                              }`}
                            >
                              {m.resultTone === 'rework' && (
                                <RotateCcw className="w-2.5 h-2.5" />
                              )}
                              {m.resultLabel}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 2. 108 条标准故障知识库语义推荐 */}
            {activeResult.faultMatches.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-sky-100 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-cyan-300" />
                    108 条标准故障知识库语义匹配
                  </span>
                </div>
                <div className="space-y-1.5">
                  {activeResult.faultMatches.map((fm) => (
                    <div
                      key={fm.fault.id}
                      data-testid={`similar-kb-item-${fm.fault.code}`}
                      className="rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 p-2.5 transition space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FaultLevelBadge level={fm.fault.faultLevel} />
                          <span className="font-mono text-[10px] text-slate-400">
                            {fm.fault.code}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-cyan-300">
                            {fm.similarity}%
                          </span>
                        </div>
                        {onAdoptFault && (
                          <button
                            type="button"
                            onClick={() => onAdoptFault(fm.fault)}
                            className="px-2 py-0.5 rounded-md bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/40 text-cyan-200 text-[10px] font-bold shrink-0"
                          >
                            一键套用
                          </button>
                        )}
                      </div>
                      <div className="text-xs font-bold text-white">
                        {fm.engineName.split(' ')[0]} · {fm.componentName} —{' '}
                        {fm.fault.faultName}
                      </div>
                      <div className="text-[10px] text-slate-300 leading-relaxed">
                        {fm.reason} · 建议备件：
                        {fm.fault.spareParts
                          .map((s) => `${s.partName}×${s.quantity}${s.unit}`)
                          .join('、') || '按需领用'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* 点击推荐案例后原地弹出的历史工单/维修记录/备件/验收结果详情模态框 */}
      <HistoricalCaseDetailModal
        match={selectedCase}
        onClose={() => setSelectedCase(null)}
        onAdoptCase={onAdoptHistoricalCase}
      />
    </div>
  );
};
