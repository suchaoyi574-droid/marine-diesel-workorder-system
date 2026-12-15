import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flame,
  History,
  Package,
  RotateCcw,
  Sparkles,
  Star,
  Thermometer,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { SimilarWorkOrderMatch } from '../utils/similarCaseEngine';
import { FaultLevelBadge, PriorityBadge, StatusBadge } from './Badges';
import { WorkOrderFlowchart } from './WorkOrderFlowchart';

interface Props {
  match: SimilarWorkOrderMatch | null;
  onClose: () => void;
  onAdoptCase?: (match: SimilarWorkOrderMatch) => void;
}

export const HistoricalCaseDetailModal: React.FC<Props> = ({
  match,
  onClose,
  onAdoptCase,
}) => {
  const { state, currentUser } = useApp();

  useEffect(() => {
    if (!match) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [match, onClose]);

  if (!match) return null;

  const { order } = match;
  const fault = state.faults.find((f) => f.id === order.faultId);

  const usedSpares = (order.spareParts || []).map((sp) => ({
    partCode: sp.partCode,
    partName: sp.partName,
    spec: sp.spec,
    quantity: sp.quantity,
    unit: sp.unit,
    tag: order.status === '已验收' ? '已领用核销' : sp.stockStatus,
  }));

  const rounds =
    order.repairRounds && order.repairRounds.length > 0
      ? order.repairRounds
      : order.repairRecord
        ? [
            {
              round: 1,
              recordedAt: order.submittedForTestAt || order.updatedAt,
              operatorId: order.assigneeId || '',
              operatorName: order.assigneeName || '承修人员',
              hours: order.repairHours || 0,
              record: order.repairRecord,
            },
          ]
        : [];

  const thermal = order.trialMetrics;
  const hasThermal =
    thermal &&
    (thermal.exhaustTempC !== undefined ||
      thermal.pmaxBar !== undefined ||
      thermal.pcompBar !== undefined ||
      thermal.scavengePressureBar !== undefined ||
      thermal.lubeOilPressureBar !== undefined ||
      thermal.lubeOilTempC !== undefined);

  return (
    <div
      data-testid="historical-case-detail-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hist-case-title"
      className="fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
        {/* 顶部深海色标题栏 */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#07162c] via-[#0c2345] to-[#123764] text-white flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-400/20 text-cyan-200 border border-cyan-300/40">
                <Sparkles className="w-3 h-3" />
                {match.source === 'deepseek' ? 'DeepSeek AI 推荐' : '语义推荐'} · 相似度{' '}
                <strong className="font-mono">{match.similarity}%</strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  match.resultTone === 'rework'
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                    : match.resultTone === 'accepted'
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                      : 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                }`}
              >
                {match.resultLabel}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-white/10 text-sky-100">
                <Clock className="w-3 h-3 text-cyan-300" />
                历史工时 {match.historyHoursText}
              </span>
            </div>
            <h3
              id="hist-case-title"
              className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2 flex-wrap"
            >
              <span className="font-mono">{order.orderNo}</span>
              <span className="text-sky-200 font-semibold text-sm">
                {match.engineName} · {match.componentName}
                {order.cylinderUnit ? `（${order.cylinderUnit}）` : ''}
              </span>
            </h3>
            <p className="text-xs text-sky-200/85">
              相似依据：{match.reason}
              {match.keyTakeaway ? ` ｜ ${match.keyTakeaway}` : ''}
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭历史案例详情"
            onClick={onClose}
            className="p-1.5 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 主体内容区 */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {/* 1. 工单基础信息与故障现象 */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <FaultLevelBadge level={order.faultLevel} />
                <PriorityBadge priority={order.priority} />
                <StatusBadge status={order.status} />
                <span className="font-bold text-slate-900 text-sm">
                  {match.faultName}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                建档：{order.createdAt}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                <div className="text-[11px] text-slate-400">所属主机与系统</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {match.engineName.split(' ')[0]} · {match.systemName}
                </div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                <div className="text-[11px] text-slate-400">故障部件与缸号</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {match.componentName}{' '}
                  {order.cylinderUnit ? `(${order.cylinderUnit})` : ''}
                </div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                <div className="text-[11px] text-slate-400">报修人</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {order.reportedBy}
                </div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                <div className="text-[11px] text-slate-400">承修人员</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {order.assigneeName
                    ? `${order.assigneeName}（${order.assigneeSkillLevel || ''}）`
                    : '未派工'}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500 mb-1">
                历史故障现象描述
              </div>
              <p className="text-slate-800 leading-relaxed break-words">
                {order.faultDescription}
              </p>
            </div>
          </div>

          {/* 2. 返修警示（如有） */}
          {(order.rollbackCount > 0 || order.lastRollbackReason) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 flex items-start gap-2.5">
              <RotateCcw className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-rose-900">
                  历史返修警示（试车回退 {order.rollbackCount} 次）
                </div>
                <p className="text-rose-800 leading-relaxed">
                  {order.lastRollbackReason ||
                    '该历史工单曾在试车阶段判定不合格并退回返修，建议本次检修重点复核装配间隙与试车参数。'}
                </p>
              </div>
            </div>
          )}

          {/* 3. 维修记录 + 备件使用情况 双栏 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 左侧：维修记录与多轮返修过程 */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-indigo-600" />
                历史维修记录与排故工艺
              </h4>
              {rounds.length === 0 ? (
                <div className="py-5 text-center text-slate-400 bg-slate-50 rounded-lg">
                  该工单尚在待修阶段，暂无完工维修记录
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rounds.map((r) => (
                    <div
                      key={r.round}
                      className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-indigo-900">
                          第 {r.round} 轮检修 · {r.operatorName}
                        </span>
                        <span className="font-mono text-indigo-700 font-semibold">
                          耗时 {r.hours}h · {r.recordedAt}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        {r.record}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {fault?.troubleshootingSteps && (
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-[11px] font-semibold text-slate-600 mb-1">
                    标准排故工艺（SOP 参考）
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {fault.troubleshootingSteps}
                  </p>
                </div>
              )}
            </div>

            {/* 右侧：备件使用情况 */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-sky-600" />
                备件使用情况（{usedSpares.length} 项）
              </h4>
              {usedSpares.length === 0 ? (
                <div className="py-5 text-center text-slate-400 bg-slate-50 rounded-lg">
                  该历史案例未登记特殊备件消耗
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-2.5">备件编码 / 名称</th>
                        <th className="py-2 px-2">规格</th>
                        <th className="py-2 px-2 text-right">用量</th>
                        <th className="py-2 px-2 text-right">状态</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {usedSpares.map((sp) => (
                        <tr key={sp.partCode}>
                          <td className="py-2 px-2.5">
                            <div className="font-mono font-bold text-navy-800">
                              {sp.partCode}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {sp.partName}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-[11px] text-slate-500">
                            {sp.spec}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-slate-800">
                            {sp.quantity} {sp.unit}
                          </td>
                          <td className="py-2 px-2 text-right">
                            <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-semibold">
                              {sp.tag}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {order.sparePartsHint && (
                <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                  建档备件备注：{order.sparePartsHint}
                </div>
              )}
            </div>
          </div>

          {/* 4. 验收结果与试车热工参数 */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/45 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                试车验收结果与热工指标
              </h4>
              {order.satisfactionScore ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  验收评分 {order.satisfactionScore} / 5 星
                </span>
              ) : null}
            </div>

            {order.status === '已验收' ? (
              <div className="space-y-2.5">
                <div className="bg-white rounded-lg border border-emerald-100 p-3 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1">
                    <div className="font-semibold text-emerald-900">
                      验收闭环结论（验收时间：{order.acceptedAt || order.updatedAt}）
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {order.acceptanceComment || '试车达标，验收通过并归档。'}
                    </p>
                    {order.acceptedBySignature && (
                      <div className="text-[11px] text-emerald-800 font-medium flex items-center gap-1 pt-1">
                        <Award className="w-3.5 h-3.5" />
                        验收签字：{order.acceptedBySignature}
                      </div>
                    )}
                  </div>
                </div>

                {hasThermal && thermal && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {thermal.exhaustTempC !== undefined && (
                      <div className="bg-white rounded-lg border border-emerald-100 px-3 py-2">
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Thermometer className="w-3 h-3 text-rose-500" />
                          排烟温度
                        </div>
                        <div className="font-mono font-bold text-slate-800">
                          {thermal.exhaustTempC} °C
                        </div>
                      </div>
                    )}
                    {thermal.pmaxBar !== undefined && (
                      <div className="bg-white rounded-lg border border-emerald-100 px-3 py-2">
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Flame className="w-3 h-3 text-amber-500" />
                          最高爆发压力 Pmax
                        </div>
                        <div className="font-mono font-bold text-slate-800">
                          {thermal.pmaxBar} bar
                        </div>
                      </div>
                    )}
                    {thermal.pcompBar !== undefined && (
                      <div className="bg-white rounded-lg border border-emerald-100 px-3 py-2">
                        <div className="text-[10px] text-slate-400">
                          压缩压力 Pcomp
                        </div>
                        <div className="font-mono font-bold text-slate-800">
                          {thermal.pcompBar} bar
                        </div>
                      </div>
                    )}
                    {thermal.scavengePressureBar !== undefined && (
                      <div className="bg-white rounded-lg border border-emerald-100 px-3 py-2">
                        <div className="text-[10px] text-slate-400">扫气压力</div>
                        <div className="font-mono font-bold text-slate-800">
                          {thermal.scavengePressureBar} bar
                        </div>
                      </div>
                    )}
                    {thermal.lubeOilPressureBar !== undefined && (
                      <div className="bg-white rounded-lg border border-emerald-100 px-3 py-2">
                        <div className="text-[10px] text-slate-400">滑油压力</div>
                        <div className="font-mono font-bold text-slate-800">
                          {thermal.lubeOilPressureBar} bar
                        </div>
                      </div>
                    )}
                    {thermal.lubeOilTempC !== undefined && (
                      <div className="bg-white rounded-lg border border-emerald-100 px-3 py-2">
                        <div className="text-[10px] text-slate-400">滑油温度</div>
                        <div className="font-mono font-bold text-slate-800">
                          {thermal.lubeOilTempC} °C
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-amber-200 p-3 flex items-center gap-2 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  该案例当前处于 <strong>{order.status}</strong> 阶段，尚未完成最终验收闭环。
                </span>
              </div>
            )}
          </div>

          {/* 5. 完整流转流程图与审计日志 */}
          <WorkOrderFlowchart
            order={order}
            currentUser={currentUser}
            engines={state.engines}
            systems={state.systems}
            components={state.components}
            faults={state.faults}
            variant="full"
          />

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <History className="w-4 h-4 text-slate-600" />
              全流程流转审计轨迹（{order.logs.length} 条）
            </h4>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {order.logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800">
                      {log.actionLabel} · {log.operatorName}（{log.operatorRole}）
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 break-words">
                      {log.comment}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {log.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 底部操作栏 */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500">
            按 Esc 或点击遮罩关闭此历史参考案例
          </span>
          <div className="flex items-center gap-2">
            {onAdoptCase && (
              <button
                type="button"
                data-testid="btn-adopt-historical-case"
                onClick={() => {
                  onAdoptCase(match);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-bold bg-sky-600 text-white hover:bg-sky-700 shadow-sm"
              >
                参考此案例回填设备与备件
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
