import React, { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Diamond,
  FilePlus2,
  GitBranch,
  Lock,
  Package,
  PlayCircle,
  RotateCcw,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type {
  EngineModel,
  EquipmentComponent,
  EquipmentSystem,
  FaultDefinition,
  Personnel,
  WorkOrder,
  WorkOrderStatus,
} from '../types';
import {
  buildWorkOrderFlowchartModel,
  type FlowStageNode,
  type UserRelationBadge,
} from '../utils/flowchart';

interface WorkOrderFlowchartProps {
  order: WorkOrder;
  currentUser: Personnel;
  engines: EngineModel[];
  systems: EquipmentSystem[];
  components: EquipmentComponent[];
  faults: FaultDefinition[];
  variant?: 'full' | 'compact' | 'mini';
  /** 仅详情弹窗等场景传入，用于支持点击任意节点触发 F5 非法跳步拦截演示 */
  onSelectStep?: (targetStatus: WorkOrderStatus) => void;
  /** 外部列表/看板展开大图时，提供一键进入处理弹窗的快捷按钮 */
  onOpenDetail?: (orderId: string) => void;
}

const RELATION_TONE_CLASSES: Record<UserRelationBadge['tone'], string> = {
  sky: 'bg-sky-600 text-white border-sky-600',
  amber: 'bg-amber-100 text-amber-900 border-amber-300',
  purple: 'bg-purple-100 text-purple-900 border-purple-300',
  emerald: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

function getStageIcon(status: WorkOrderStatus) {
  switch (status) {
    case '待派单':
      return FilePlus2;
    case '已派单':
      return UserCheck;
    case '维修中':
      return Wrench;
    case '试车中':
      return Diamond;
    case '已验收':
      return ClipboardCheck;
  }
}

export const WorkOrderFlowchart: React.FC<WorkOrderFlowchartProps> = ({
  order,
  currentUser,
  engines,
  systems,
  components,
  faults,
  variant = 'full',
  onSelectStep,
  onOpenDetail,
}) => {
  const model = useMemo(
    () =>
      buildWorkOrderFlowchartModel({
        order,
        currentUser,
        engines,
        systems,
        components,
        faults,
      }),
    [order, currentUser, engines, systems, components, faults]
  );

  // ==================== MINI 形态：列表单元格超紧凑 5 节点微流程条 ====================
  if (variant === 'mini') {
    return (
      <div
        className="mt-1.5 flex items-center gap-1"
        title={`流程进度 ${model.progressPercent}%（当前：${model.currentStatus}${model.rollbackCount > 0 ? `，曾回退 ${model.rollbackCount} 次` : ''}）`}
      >
        {model.stages.map((stage, idx) => (
          <React.Fragment key={stage.status}>
            <span
              className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold border ${
                stage.state === 'completed'
                  ? 'bg-emerald-500 text-white border-emerald-500'
                  : stage.state === 'current'
                    ? stage.needsMyAction
                      ? 'bg-sky-600 text-white border-sky-600 ring-2 ring-sky-300'
                      : 'bg-navy-800 text-white border-navy-800'
                    : 'bg-slate-100 text-slate-400 border-slate-200'
              }`}
            >
              {stage.state === 'completed' ? '✓' : idx + 1}
            </span>
            {idx < model.stages.length - 1 && (
              <span
                className={`h-0.5 w-2 rounded-full ${
                  stage.state === 'completed' ? 'bg-emerald-400' : 'bg-slate-200'
                }`}
              />
            )}
          </React.Fragment>
        ))}
        <span className="ml-1 text-[10px] font-mono text-slate-400">
          {model.progressPercent}%
        </span>
      </div>
    );
  }

  // ==================== COMPACT 形态：对应人员卡片内嵌实时流程图 ====================
  if (variant === 'compact') {
    return (
      <div
        data-testid={`compact-flowchart-${order.orderNo}`}
        className="rounded-lg border border-slate-200/90 bg-slate-50/80 p-2.5 space-y-2"
      >
        {/* 顶行：流程标题 + 进度与回退标志 */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
          <span className="inline-flex items-center gap-1 font-semibold text-navy-800">
            <GitBranch className="w-3 h-3 text-sky-600" />
            维修事件实时流程图
          </span>
          <div className="flex items-center gap-1.5">
            {model.rollbackCount > 0 && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-semibold">
                <RotateCcw className="w-2.5 h-2.5" />
                试车回退 {model.rollbackCount} 次
              </span>
            )}
            <span className="font-mono font-bold text-sky-700">
              {model.progressPercent}%
            </span>
          </div>
        </div>

        {/* 5 节点横向有向流程图 */}
        <div className="flex items-center justify-between gap-0.5 overflow-x-auto pb-0.5">
          {model.stages.map((stage, idx) => {
            const Icon = getStageIcon(stage.status);
            const isCompleted = stage.state === 'completed';
            const isCurrent = stage.state === 'current';
            return (
              <React.Fragment key={stage.status}>
                <div className="flex flex-col items-center min-w-[46px] shrink-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center border transition ${
                      isCurrent
                        ? stage.needsMyAction
                          ? 'bg-sky-600 text-white border-sky-600 ring-2 ring-sky-400/50 shadow-sm'
                          : 'bg-navy-800 text-white border-navy-800 shadow-sm'
                        : isCompleted
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-400 border-slate-200'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Icon className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <span
                    className={`mt-1 text-[10px] leading-tight whitespace-nowrap ${
                      isCurrent
                        ? 'font-bold text-navy-900'
                        : isCompleted
                          ? 'font-medium text-emerald-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {stage.isDecision ? `${stage.shortTitle}◇` : stage.shortTitle}
                  </span>
                </div>
                {idx < model.stages.length - 1 && (
                  <div className="flex-1 flex items-center justify-center min-w-[14px] -mt-3">
                    <div
                      className={`h-[2px] flex-1 rounded-full ${
                        isCompleted ? 'bg-emerald-400' : 'bg-slate-200'
                      }`}
                    />
                    <ArrowRight
                      className={`w-3 h-3 -ml-1 shrink-0 ${
                        isCompleted ? 'text-emerald-500' : 'text-slate-300'
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* 本事件专属标准排故 SOP 工艺流程微条 */}
        <div className="pt-1.5 border-t border-slate-200/70">
          <div className="flex items-center gap-1 flex-wrap text-[10px] text-slate-600">
            <span className="font-semibold text-slate-500 shrink-0">
              工艺步骤：
            </span>
            {model.sopSteps.map((step, idx) => (
              <React.Fragment key={step.index}>
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border whitespace-nowrap ${
                    step.state === 'done'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : step.state === 'active'
                        ? 'bg-sky-50 text-sky-900 border-sky-300 font-semibold'
                        : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  <span className="font-mono text-[9px] opacity-75">
                    {step.index}.
                  </span>
                  {step.label}
                </span>
                {idx < model.sopSteps.length - 1 && (
                  <ArrowRight className="w-2.5 h-2.5 text-slate-300 shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== FULL 形态：完整交互式维修事件流程图（生命周期决策图 + 专属 SOP 工艺图） ====================
  const renderStageCard = (stage: FlowStageNode) => {
    const Icon = getStageIcon(stage.status);
    const isCompleted = stage.state === 'completed';
    const isCurrent = stage.state === 'current';
    const isClickable = Boolean(onSelectStep);

    const cardClasses = isCurrent
      ? stage.needsMyAction
        ? 'bg-gradient-to-b from-sky-600 to-navy-800 text-white border-sky-500 shadow-md ring-2 ring-sky-400/40'
        : 'bg-navy-800 text-white border-navy-800 shadow-md ring-2 ring-navy-600/25'
      : isCompleted
        ? 'bg-emerald-50/90 text-emerald-950 border-emerald-300 hover:border-emerald-400'
        : stage.isAllowedNext && isClickable
          ? 'bg-sky-50/90 text-sky-950 border-sky-300 border-dashed hover:bg-sky-100'
          : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300';

    const innerContent = (
      <>
        {/* 顶角待我处理呼吸徽章 */}
        {stage.needsMyAction && (
          <span
            data-testid={`flowchart-my-action-${order.orderNo}`}
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-amber-400 text-navy-950 text-[10px] font-bold shadow-sm whitespace-nowrap flex items-center gap-1"
          >
            <PlayCircle className="w-3 h-3" />
            待您处理
          </span>
        )}

        <div className="flex items-center justify-between gap-1">
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold ${
              isCurrent
                ? 'text-sky-200'
                : isCompleted
                  ? 'text-emerald-700'
                  : 'text-slate-400'
            }`}
          >
            STEP {stage.code}
          </span>
          {isCompleted ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : stage.isDecision ? (
            <span
              className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                isCurrent
                  ? 'bg-amber-400/25 text-amber-200'
                  : 'bg-purple-100 text-purple-700'
              }`}
            >
              ◇ 判定
            </span>
          ) : !isCurrent && !stage.isAllowedNext && isClickable ? (
            <Lock className="w-3 h-3 opacity-55 shrink-0" />
          ) : (
            <Icon className="w-3.5 h-3.5 opacity-80 shrink-0" />
          )}
        </div>

        <div className="mt-1.5 flex items-center gap-1.5">
          <span
            className={`font-bold text-xs ${
              isCurrent
                ? 'text-white'
                : isCompleted
                  ? 'text-emerald-950'
                  : 'text-slate-700'
            }`}
          >
            {stage.status}
          </span>
          <span
            className={`text-[10px] ${
              isCurrent
                ? 'text-sky-200'
                : isCompleted
                  ? 'text-emerald-700'
                  : 'text-slate-400'
            }`}
          >
            · {stage.title}
          </span>
        </div>

        <div
          className={`mt-2 pt-1.5 border-t text-[10px] space-y-1 ${
            isCurrent
              ? 'border-white/20 text-sky-100'
              : isCompleted
                ? 'border-emerald-200/80 text-emerald-900'
                : 'border-slate-100 text-slate-500'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="opacity-75 shrink-0">{stage.actorLabel}:</span>
            <span className="font-semibold truncate">
              {stage.actorName}
              {stage.isActorCurrentUser ? '(您)' : ''}
            </span>
          </div>
          <div className="truncate opacity-85">{stage.detailText}</div>
          <div className="flex items-center gap-1 font-mono text-[9px] opacity-75">
            <Clock className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">
              {stage.timestamp || (isCurrent ? '当前阶段进行中' : '待流转到达')}
            </span>
          </div>
        </div>
      </>
    );

    if (isClickable) {
      return (
        <button
          key={stage.status}
          type="button"
          onClick={() => onSelectStep?.(stage.status)}
          title={
            isCurrent
              ? `当前所处阶段：${stage.status}`
              : stage.isAllowedNext
                ? `合法下一步目标：${stage.status}`
                : `点击测试状态机非法跳步拦截（${order.status} → ${stage.status}）`
          }
          className={`relative w-full rounded-xl border px-3 py-3 text-left transition ${cardClasses}`}
        >
          {innerContent}
        </button>
      );
    }

    return (
      <div
        key={stage.status}
        className={`relative w-full rounded-xl border px-3 py-3 text-left transition ${cardClasses}`}
      >
        {innerContent}
      </div>
    );
  };

  return (
    <div
      data-testid={`full-flowchart-${order.orderNo}`}
      className="rounded-2xl surface-card bg-gradient-to-b from-slate-50/80 via-white to-white p-4 sm:p-5 space-y-4"
    >
      {/* 顶栏：事件标题、归属身份与总体进度 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <GitBranch className="w-4 h-4 text-sky-600" />
              维修事件全流程可视化流程图
            </span>
            <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-navy-900/5 text-navy-800 border border-navy-200/70">
              {model.orderNo}
            </span>
            {model.relations.map((rel) => (
              <span
                key={rel.type}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${RELATION_TONE_CLASSES[rel.tone]}`}
              >
                {rel.label}
              </span>
            ))}
          </div>
          <div className="text-[11px] text-slate-500 break-words">
            {model.engineName} → {model.systemName} → {model.componentName}
            {order.cylinderUnit && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-mono text-[10px] font-semibold">
                {order.cylinderUnit}
              </span>
            )}{' '}
            · <strong className="text-slate-800">{model.faultName}</strong>
            {onSelectStep && (
              <span className="ml-2 text-slate-400">
                （点击非相邻阶段节点可演示 F5 非法跳步拦截）
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {model.primaryActionHint && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
              下一步：{model.primaryActionHint}
            </span>
          )}
          <div className="text-right">
            <div className="text-[10px] text-slate-400">流转进度</div>
            <div className="text-xs font-mono font-bold text-navy-800">
              {model.progressPercent}%
            </div>
          </div>
          {onOpenDetail && (
            <button
              type="button"
              onClick={() => onOpenDetail(order.id)}
              className="px-3 py-1.5 rounded-lg bg-navy-800 text-white hover:bg-navy-700 text-[11px] font-semibold whitespace-nowrap shadow-sm"
            >
              进入工单处理 →
            </button>
          )}
        </div>
      </div>

      {/* 图例 */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            已完成节点
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-600" />
            当前所处节点
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-white border border-slate-300" />
            待到达节点
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-purple-200 border border-purple-400" />
            ◇ 试车验收判定分支
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-4 h-0.5 bg-rose-500" />
            试车不通过回退回路
          </span>
        </div>
        <span className="font-mono text-slate-400">
          累计审计轨迹：{order.logs.length} 条
        </span>
      </div>

      {/* 主流程图画布（紧凑排版，在常规 1280px 桌面端完整呈现全部 5 步不裁切，更小屏支持横向滑动） */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[660px]">
          {/* 5 阶段节点 + 有向箭头连线 */}
          <div className="grid grid-cols-[1fr_20px_1fr_20px_1fr_20px_1fr_32px_1fr] items-center pt-3">
            {model.stages.map((stage, idx) => {
              const isPassedArrow = stage.state === 'completed';
              const isAcceptArrow = idx === 3; // 试车中 -> 已验收 的“合格 ✓”分支箭头
              return (
                <React.Fragment key={stage.status}>
                  {renderStageCard(stage)}
                  {idx < model.stages.length - 1 && (
                    <div className="flex flex-col items-center justify-center px-0.5">
                      {isAcceptArrow && (
                        <span
                          className={`text-[9px] font-bold mb-0.5 whitespace-nowrap ${
                            isPassedArrow ? 'text-emerald-700' : 'text-emerald-600'
                          }`}
                        >
                          合格✓
                        </span>
                      )}
                      <svg
                        viewBox="0 0 36 16"
                        className="w-full h-4 overflow-visible"
                        aria-hidden="true"
                      >
                        <line
                          x1="0"
                          y1="8"
                          x2="28"
                          y2="8"
                          stroke={isPassedArrow ? '#10b981' : '#94a3b8'}
                          strokeWidth={isPassedArrow ? '2.5' : '2'}
                          strokeDasharray={isPassedArrow ? undefined : '4 3'}
                        />
                        <polygon
                          points="26,3 36,8 26,13"
                          fill={isPassedArrow ? '#10b981' : '#94a3b8'}
                        />
                      </svg>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* 试车不通过回退回路 SVG（从节点 04 试车中 底部精准回指 节点 03 维修中 底部） */}
          <div className="relative mt-0.5">
            <svg
              viewBox="0 0 1000 54"
              preserveAspectRatio="none"
              className="w-full h-12 block"
              aria-hidden="true"
            >
              {/* 节点 04 中心约 x=700，节点 03 中心约 x=492 */}
              <path
                d="M 700 2 L 700 32 Q 700 44 686 44 L 506 44 Q 492 44 492 32 L 492 10"
                fill="none"
                stroke={model.rollbackCount > 0 ? '#e11d48' : '#fda4af'}
                strokeWidth={model.rollbackCount > 0 ? '2.8' : '2'}
                strokeDasharray={model.rollbackCount > 0 ? undefined : '6 4'}
              />
              <polygon
                points="485,13 492,2 499,13"
                fill={model.rollbackCount > 0 ? '#e11d48' : '#fb7185'}
              />
            </svg>
            <div className="absolute left-[59.5%] -translate-x-1/2 bottom-0.5">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${
                  model.rollbackCount > 0
                    ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                {model.rollbackCount > 0
                  ? `试车不合格 · 已回退重修 ${model.rollbackCount} 次`
                  : '试车不合格分支 ↺ 回退至维修中'}
              </span>
            </div>
          </div>

          {model.rollbackCount > 0 && model.lastRollbackReason && (
            <div className="mt-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] text-rose-800 flex items-center gap-2">
              <RotateCcw className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>
                <strong>最近一次回退原因：</strong>
                {model.lastRollbackReason}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 本维修事件专属故障 SOP 排故工艺子流程图 */}
      <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-sky-600" />
            本维修事件专属排故工艺流程图（SOP）
            <span className="text-[11px] font-normal text-slate-500">
              — {model.faultName}（标准预估 {model.estimatedHours} 小时）
            </span>
          </div>
          {order.sparePartsHint && (
            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-white border border-sky-200 text-sky-900">
              <Package className="w-3 h-3 text-sky-600 shrink-0" />
              备件：{order.sparePartsHint}
            </span>
          )}
        </div>

        <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
          {model.sopSteps.map((step, idx) => (
            <React.Fragment key={step.index}>
              <div
                className={`min-w-[130px] flex-1 rounded-lg border px-2.5 py-2 flex flex-col justify-between transition ${
                  step.state === 'done'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : step.state === 'active'
                      ? 'bg-white border-sky-500 text-navy-900 ring-2 ring-sky-400/25 shadow-sm'
                      : 'bg-white/90 border-slate-200 text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span
                    className={`font-mono font-bold ${
                      step.state === 'done'
                        ? 'text-emerald-700'
                        : step.state === 'active'
                          ? 'text-sky-700'
                          : 'text-slate-400'
                    }`}
                  >
                    工序 0{step.index}
                  </span>
                  {step.state === 'done' ? (
                    <span className="text-emerald-600 font-semibold">已完成</span>
                  ) : step.state === 'active' ? (
                    <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[9px] font-bold">
                      进行中
                    </span>
                  ) : (
                    <span className="text-slate-400">待执行</span>
                  )}
                </div>
                <div className="mt-1 text-[11px] font-semibold leading-snug">
                  {step.label}
                </div>
              </div>
              {idx < model.sopSteps.length - 1 && (
                <div className="flex items-center justify-center shrink-0">
                  <ArrowRight
                    className={`w-4 h-4 ${
                      step.state === 'done' ? 'text-emerald-500' : 'text-sky-400'
                    }`}
                  />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
