import type {
  EngineModel,
  FaultLevel,
  Personnel,
  RepairRoundEntry,
  SkillLevel,
  StatusLogEntry,
  TrialThermalMetrics,
  WorkOrder,
  WorkOrderStatus,
} from '../types';
import { hasPermission } from './rbac';

export const WORK_ORDER_FLOW_STEPS: WorkOrderStatus[] = [
  '待派单',
  '已派单',
  '维修中',
  '试车中',
  '已验收',
];

export const STANDARD_LOTO_CHECKLIST: string[] = [
  '盘车机已合上并完成挂牌上锁（LOTO）',
  '起动空气主阀已关闭并彻底泄放残压',
  '燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压',
];

/**
 * 统一工单编号生成器（新建弹窗预览与落库 100% 一致：WO-YYYY-MMDD-NNN）
 */
export function generateNextWorkOrderNo(
  existingOrders: WorkOrder[],
  now: Date = new Date()
): string {
  const datePart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  let maxSeq = 0;
  for (const w of existingOrders) {
    const match = w.orderNo.match(/-(\d{3,})$/);
    if (match) {
      const n = Number(match[1]);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  const nextSeq = String(Math.max(maxSeq, existingOrders.length) + 1).padStart(
    3,
    '0'
  );
  return `WO-${datePart}-${nextSeq}`;
}

/**
 * 按整机型号与部件自动提供规范缸号 / 单元号选项
 */
export function getCylinderUnitOptions(
  engine?: EngineModel,
  systemName?: string,
  componentName?: string
): string[] {
  if (componentName?.includes('增压器')) {
    return ['T/C #1 增压器', 'T/C #2 增压器', '顺序增压切换阀组'];
  }
  if (componentName?.includes('空冷器') || componentName?.includes('中冷器')) {
    return ['空冷器 #1', '空冷器 #2', '全机进气冷却单元'];
  }
  if (systemName === '润滑系统') {
    return ['主滑油管系单元', '滑油泵组 #1', '双联滤器单元', '全机通用'];
  }
  if (engine && /20\s*缸|20V/i.test(`${engine.name} ${engine.cylinders}`)) {
    const units: string[] = [];
    for (let i = 1; i <= 10; i += 1) units.push(`A${i} 缸`);
    for (let i = 1; i <= 10; i += 1) units.push(`B${i} 缸`);
    units.push('全机通用');
    return units;
  }
  return ['#1 缸', '#2 缸', '#3 缸', '#4 缸', '#5 缸', '#6 缸', '全机通用'];
}

/**
 * 校验要求完成时间：格式合法且不可早于当前时间
 */
export function validatePlanCompleteTime(
  timeStr: string,
  now: Date = new Date()
): { valid: boolean; reason?: string } {
  const trimmed = timeStr.trim();
  if (!trimmed) {
    return { valid: false, reason: '请填写要求完成时间。' };
  }
  const normalized = trimmed.replace(/\//g, '-').replace(' ', 'T');
  const parsed = new Date(normalized.length === 16 ? `${normalized}:00` : normalized);
  if (Number.isNaN(parsed.getTime())) {
    return {
      valid: false,
      reason: '要求完成时间格式无效，请使用 YYYY-MM-DD HH:mm 格式。',
    };
  }
  if (parsed.getTime() < now.getTime() - 60 * 1000) {
    return {
      valid: false,
      reason: '要求完成时间不可早于当前时间，请选择当前之后的有效时限。',
    };
  }
  return { valid: true };
}

export const FAULT_LEVEL_WEIGHT: Record<FaultLevel, number> = {
  初级: 1,
  中级: 2,
  高级: 3,
};

export const SKILL_LEVEL_WEIGHT: Record<SkillLevel, number> = {
  初级: 1,
  中级: 2,
  高级: 3,
};

/**
 * F4 核心规则：校验维修人员资质等级是否满足故障等级派工要求
 * - 初级故障：仅可派初级及以上（初/中/高）
 * - 中级故障：仅可派中级及以上（中/高）
 * - 高级故障：仅可派高级（高）
 */
export function canPersonnelHandleFault(
  skillLevel: SkillLevel,
  faultLevel: FaultLevel
): boolean {
  return SKILL_LEVEL_WEIGHT[skillLevel] >= FAULT_LEVEL_WEIGHT[faultLevel];
}

/**
 * F4 核心规则：获取满足当前故障等级派工资质的可选维修人员列表
 */
export function getEligibleDispatchPersonnel(
  personnel: Personnel[],
  faultLevel: FaultLevel
): {
  eligible: Personnel[];
  filteredOut: Personnel[];
  ruleSummary: string;
} {
  // 派工对象池：必须同时满足「在岗 + 具备接单开工与提请试车权限 + 技能等级匹配故障等级」
  const activeRepairCapable = personnel.filter(
    (p) =>
      p.active &&
      hasPermission(p, 'start_repair') &&
      hasPermission(p, 'submit_test')
  );
  const eligible = activeRepairCapable.filter((p) =>
    canPersonnelHandleFault(p.skillLevel, faultLevel)
  );
  const filteredOut = personnel.filter(
    (p) => p.active && !eligible.some((e) => e.id === p.id)
  );

  const ruleMap: Record<FaultLevel, string> = {
    初级: '初级故障仅可派发具备开工/提试权限的【初级、中级、高级】在岗人员',
    中级: '中级故障仅可派发具备开工/提试权限的【中级、高级】在岗人员（已自动屏蔽初级人员）',
    高级: '高级故障仅可派发具备开工/提试权限的【高级】在岗人员（已自动屏蔽初、中级人员）',
  };

  return {
    eligible,
    filteredOut,
    ruleSummary: ruleMap[faultLevel],
  };
}

/**
 * F5 状态机：合法状态流转映射表
 */
export const ALLOWED_TRANSITIONS: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  待派单: ['已派单'],
  已派单: ['维修中'],
  维修中: ['试车中'],
  试车中: ['已验收', '维修中'], // 支持试车通过验收，以及试车不通过回退至维修中
  已验收: [], // 终态，禁止任何流转
};

export interface TransitionCheckResult {
  allowed: boolean;
  reason?: string;
  errorCode?:
    | 'SAME_STATUS'
    | 'TERMINAL_STATE'
    | 'ILLEGAL_JUMP'
    | 'MISSING_ASSIGNEE'
    | 'QUALIFICATION_MISMATCH'
    | 'MISSING_LOTO_CHECK'
    | 'SELF_ACCEPTANCE_FORBIDDEN'
    | 'MISSING_ROLLBACK_REASON'
    | 'INVALID_ACCEPTANCE_DATA';
}

export interface TransitionContext {
  operator: Personnel;
  assignee?: Personnel;
  lotoChecklist?: string[];
  requireLotoCheck?: boolean;
  repairRecord?: string;
  repairHours?: number;
  trialMetrics?: TrialThermalMetrics;
  acceptedBySignature?: string;
  satisfactionScore?: number;
  acceptanceComment?: string;
  rollbackReason?: string;
  comment?: string;
}

/**
 * F5 核心函数：校验状态流转是否合法，自动拦截非法跳步及越级派工
 */
export function validateStatusTransition(
  order: WorkOrder,
  targetStatus: WorkOrderStatus,
  context?: Partial<TransitionContext>
): TransitionCheckResult {
  if (order.status === targetStatus) {
    return {
      allowed: false,
      errorCode: 'SAME_STATUS',
      reason: `工单当前已处于【${order.status}】状态，无需重复流转。`,
    };
  }

  if (order.status === '已验收') {
    return {
      allowed: false,
      errorCode: 'TERMINAL_STATE',
      reason: `非法流转拦截：工单【${order.orderNo}】已进入终态【已验收】，禁止变更至【${targetStatus}】。`,
    };
  }

  const allowedTargets = ALLOWED_TRANSITIONS[order.status];
  if (!allowedTargets.includes(targetStatus)) {
    const allowedText = allowedTargets.map((s) => `【${s}】`).join('或');
    return {
      allowed: false,
      errorCode: 'ILLEGAL_JUMP',
      reason: `非法跳步拦截：当前状态【${order.status}】禁止直接跳步流转至【${targetStatus}】！合法下一步仅限${allowedText}。`,
    };
  }

  // 派工校验（待派单 -> 已派单）
  if (order.status === '待派单' && targetStatus === '已派单') {
    if (!context?.assignee) {
      return {
        allowed: false,
        errorCode: 'MISSING_ASSIGNEE',
        reason: '派工失败：必须指定一名符合故障等级资质要求的维修人员。',
      };
    }
    if (
      !hasPermission(context.assignee, 'start_repair') ||
      !hasPermission(context.assignee, 'submit_test')
    ) {
      return {
        allowed: false,
        errorCode: 'QUALIFICATION_MISMATCH',
        reason: `派工拦截：${context.assignee.name}（${context.assignee.roleLabel}）不具备接单开工与提请试车权限，无法承接该工单。`,
      };
    }
    if (!canPersonnelHandleFault(context.assignee.skillLevel, order.faultLevel)) {
      return {
        allowed: false,
        errorCode: 'QUALIFICATION_MISMATCH',
        reason: `按等级派工拦截：该工单为【${order.faultLevel}】故障，禁止派发给【${context.assignee.skillLevel}】资质的 ${context.assignee.name}！`,
      };
    }
  }

  // 接单开工 LOTO 强制安全核查（已派单 -> 维修中）
  if (
    order.status === '已派单' &&
    targetStatus === '维修中' &&
    context?.requireLotoCheck
  ) {
    const checked = context.lotoChecklist || [];
    if (checked.length < STANDARD_LOTO_CHECKLIST.length) {
      return {
        allowed: false,
        errorCode: 'MISSING_LOTO_CHECK',
        reason:
          'ISM 安全规程拦截：开工前必须勾选完成全部 3 项挂牌上锁（LOTO）安全隔离确认！',
      };
    }
  }

  // 试车不通过回退校验（试车中 -> 维修中）
  if (order.status === '试车中' && targetStatus === '维修中') {
    if (!context?.rollbackReason || context.rollbackReason.trim().length < 2) {
      return {
        allowed: false,
        errorCode: 'MISSING_ROLLBACK_REASON',
        reason: '试车不通过回退必须填写明确的故障复现或试车不通过原因。',
      };
    }
  }

  // 试车验收通过校验（试车中 -> 已验收）：含职责分离防“自修自验”
  if (order.status === '试车中' && targetStatus === '已验收') {
    if (
      order.assigneeId &&
      context?.operator?.id &&
      order.assigneeId === context.operator.id
    ) {
      return {
        allowed: false,
        errorCode: 'SELF_ACCEPTANCE_FORBIDDEN',
        reason: `职责分离拦截：承修人【${order.assigneeName || context.operator.name}】严禁自行验收本人承修的工单，必须由其他维修主管或轮机长审核签验！`,
      };
    }
    const hours = context?.repairHours ?? order.repairHours;
    const score = context?.satisfactionScore;
    if (hours === undefined || Number.isNaN(hours) || hours <= 0) {
      return {
        allowed: false,
        errorCode: 'INVALID_ACCEPTANCE_DATA',
        reason: '验收闭环需录入有效的实际修复工时（必须大于0小时）。',
      };
    }
    if (score !== undefined && (Number.isNaN(score) || score < 1 || score > 5)) {
      return {
        allowed: false,
        errorCode: 'INVALID_ACCEPTANCE_DATA',
        reason: '客户满意度评分如填写必须为 1 至 5 分（留空则标记为未评价，不计入满意度样本）。',
      };
    }
  }

  return { allowed: true };
}

export function formatTimestamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

/**
 * 执行经过状态机校验的工单流转，返回全新不可变工单对象
 */
export function applyStatusTransition(
  order: WorkOrder,
  targetStatus: WorkOrderStatus,
  context: TransitionContext
): { success: true; order: WorkOrder } | { success: false; reason: string } {
  const check = validateStatusTransition(order, targetStatus, context);
  if (!check.allowed) {
    return { success: false, reason: check.reason || '状态流转被状态机拦截' };
  }

  const now = formatTimestamp();
  const isRollback = order.status === '试车中' && targetStatus === '维修中';

  let actionLabel = '状态流转';
  let logComment = context.comment?.trim() || '';

  const updated: WorkOrder = {
    ...order,
    status: targetStatus,
    updatedAt: now,
  };

  if (order.status === '待派单' && targetStatus === '已派单' && context.assignee) {
    actionLabel = '按等级派工';
    updated.assigneeId = context.assignee.id;
    updated.assigneeName = context.assignee.name;
    updated.assigneeSkillLevel = context.assignee.skillLevel;
    updated.dispatchedAt = now;
    logComment =
      logComment ||
      `已按等级规则派发给【${context.assignee.name}（${context.assignee.skillLevel}）】。`;
  } else if (order.status === '已派单' && targetStatus === '维修中') {
    actionLabel =
      context.lotoChecklist && context.lotoChecklist.length > 0
        ? '接单开工（LOTO 已核验）'
        : '接单开工';
    updated.startedAt = updated.startedAt || now;
    if (context.lotoChecklist && context.lotoChecklist.length > 0) {
      updated.lotoChecklist = [...context.lotoChecklist];
    }
    const lotoNote =
      context.lotoChecklist && context.lotoChecklist.length > 0
        ? `已完成 ${context.lotoChecklist.length} 项 LOTO 挂牌隔离确认。`
        : '';
    logComment =
      [lotoNote, logComment].filter(Boolean).join('') ||
      '维修人员已接单并到达机舱现场开始排故作业。';
  } else if (order.status === '维修中' && targetStatus === '试车中') {
    actionLabel = '完工提请试车';
    updated.submittedForTestAt = now;
    const prevRounds: RepairRoundEntry[] =
      order.repairRounds && order.repairRounds.length > 0
        ? [...order.repairRounds]
        : order.repairRecord && order.repairHours
          ? [
              {
                round: 1,
                recordedAt: order.submittedForTestAt || order.updatedAt,
                operatorId: order.assigneeId || '',
                operatorName: order.assigneeName || '维修人员',
                hours: Number(order.repairHours.toFixed(1)),
                record: order.repairRecord,
              },
            ]
          : [];
    const thisRoundHours =
      context.repairHours !== undefined && context.repairHours > 0
        ? Number(context.repairHours.toFixed(1))
        : 0;
    const thisRoundRecord = context.repairRecord?.trim() || '';
    const roundNo = prevRounds.length + 1;
    const newRound: RepairRoundEntry = {
      round: roundNo,
      recordedAt: now,
      operatorId: context.operator.id,
      operatorName: context.operator.name,
      hours: thisRoundHours,
      record: thisRoundRecord || '完成本轮故障排查与复装作业',
    };
    const allRounds = [...prevRounds, newRound];
    updated.repairRounds = allRounds;

    const totalHours = Number(
      allRounds.reduce((sum, r) => sum + (Number(r.hours) || 0), 0).toFixed(1)
    );
    if (totalHours > 0) {
      updated.repairHours = totalHours;
    }
    updated.repairRecord =
      allRounds.length === 1
        ? newRound.record
        : allRounds
            .map((r) => `【第${r.round}轮 · ${r.hours}h】${r.record}`)
            .join('\n');

    logComment =
      logComment ||
      `第 ${roundNo} 轮维修完成（本轮耗时 ${thisRoundHours}h，累计工时 ${totalHours}h）：${newRound.record}`;
  } else if (isRollback) {
    actionLabel = '试车不通过回退';
    updated.rollbackCount = (order.rollbackCount || 0) + 1;
    updated.lastRollbackReason = context.rollbackReason!.trim();
    logComment = context.rollbackReason!.trim();
  } else if (order.status === '试车中' && targetStatus === '已验收') {
    actionLabel = '试车验收通过';
    updated.acceptedAt = now;
    updated.repairHours = Number(
      (context.repairHours ?? order.repairHours ?? 1).toFixed(1)
    );
    updated.satisfactionScore =
      context.satisfactionScore !== undefined && context.satisfactionScore >= 1
        ? context.satisfactionScore
        : undefined;
    if (context.trialMetrics) {
      const cleaned: TrialThermalMetrics = {};
      if (context.trialMetrics.exhaustTempC)
        cleaned.exhaustTempC = context.trialMetrics.exhaustTempC;
      if (context.trialMetrics.pmaxBar)
        cleaned.pmaxBar = context.trialMetrics.pmaxBar;
      if (context.trialMetrics.pcompBar)
        cleaned.pcompBar = context.trialMetrics.pcompBar;
      if (context.trialMetrics.scavengePressureBar)
        cleaned.scavengePressureBar = context.trialMetrics.scavengePressureBar;
      if (context.trialMetrics.lubeOilPressureBar)
        cleaned.lubeOilPressureBar = context.trialMetrics.lubeOilPressureBar;
      if (context.trialMetrics.lubeOilTempC)
        cleaned.lubeOilTempC = context.trialMetrics.lubeOilTempC;
      if (Object.keys(cleaned).length > 0) {
        updated.trialMetrics = cleaned;
      }
    }
    updated.acceptedBySignature =
      context.acceptedBySignature?.trim() ||
      `${context.operator.name} · ${context.operator.jobTitle}（${now} 电子签验）`;
    updated.acceptanceComment = context.acceptanceComment?.trim() || '';
    const metricParts: string[] = [];
    if (updated.trialMetrics?.exhaustTempC)
      metricParts.push(`排温 ${updated.trialMetrics.exhaustTempC}°C`);
    if (updated.trialMetrics?.pmaxBar)
      metricParts.push(`Pmax ${updated.trialMetrics.pmaxBar} bar`);
    if (updated.trialMetrics?.pcompBar)
      metricParts.push(`Pcomp ${updated.trialMetrics.pcompBar} bar`);
    const metricsSummary =
      metricParts.length > 0 ? `；实测热工参数：${metricParts.join(' / ')}` : '';
    const satText = updated.satisfactionScore
      ? `满意度 ${updated.satisfactionScore} 分`
      : '未评价（不计入满意度样本）';
    logComment = `${updated.acceptanceComment || '试车验收通过'}（累计耗时 ${updated.repairHours}h，${satText}${metricsSummary}；签验：${updated.acceptedBySignature}）`;
  }

  const logEntry: StatusLogEntry = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    fromStatus: order.status,
    toStatus: targetStatus,
    operatorId: context.operator.id,
    operatorName: context.operator.name,
    operatorRole: context.operator.roleLabel,
    actionLabel,
    comment: logComment,
    isRollback,
  };

  updated.logs = [...order.logs, logEntry];

  return { success: true, order: updated };
}

/**
 * 带原因的改派承修人（适用于已派单 / 维修中，用于换班或误派纠偏）
 */
export function applyReassignWorkOrder(
  order: WorkOrder,
  newAssignee: Personnel,
  operator: Personnel,
  reason: string
): { success: true; order: WorkOrder } | { success: false; reason: string } {
  if (order.status !== '已派单' && order.status !== '维修中') {
    return {
      success: false,
      reason: `仅【已派单】或【维修中】工单支持改派承修人（当前状态：${order.status}）。`,
    };
  }
  const cleanReason = reason.trim();
  if (cleanReason.length < 2) {
    return {
      success: false,
      reason: '改派承修人必须填写明确的改派原因（如换班、误派或负荷调整）。',
    };
  }
  if (!newAssignee.active) {
    return { success: false, reason: `目标人员【${newAssignee.name}】当前已停用。` };
  }
  if (
    !hasPermission(newAssignee, 'start_repair') ||
    !hasPermission(newAssignee, 'submit_test')
  ) {
    return {
      success: false,
      reason: `改派拦截：${newAssignee.name}不具备接单开工与提请试车权限。`,
    };
  }
  if (!canPersonnelHandleFault(newAssignee.skillLevel, order.faultLevel)) {
    return {
      success: false,
      reason: `按等级派工拦截：【${order.faultLevel}】故障不能改派给【${newAssignee.skillLevel}】资质的 ${newAssignee.name}！`,
    };
  }
  if (order.assigneeId === newAssignee.id) {
    return {
      success: false,
      reason: `该工单当前已指派给【${newAssignee.name}】，请选择其他承修人。`,
    };
  }

  const now = formatTimestamp();
  const prevName = order.assigneeName || '原承修人';
  const logEntry: StatusLogEntry = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    fromStatus: order.status,
    toStatus: order.status,
    operatorId: operator.id,
    operatorName: operator.name,
    operatorRole: operator.roleLabel,
    actionLabel: '改派承修人',
    comment: `承修人由【${prevName}】改派为【${newAssignee.name}（${newAssignee.skillLevel}）】，原因：${cleanReason}`,
  };

  return {
    success: true,
    order: {
      ...order,
      assigneeId: newAssignee.id,
      assigneeName: newAssignee.name,
      assigneeSkillLevel: newAssignee.skillLevel,
      dispatchedAt: now,
      updatedAt: now,
      logs: [...order.logs, logEntry],
    },
  };
}
