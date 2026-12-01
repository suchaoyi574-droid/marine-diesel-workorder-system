import type {
  FaultLevel,
  Personnel,
  SkillLevel,
  StatusLogEntry,
  WorkOrder,
  WorkOrderStatus,
} from '../types';

export const WORK_ORDER_FLOW_STEPS: WorkOrderStatus[] = [
  '待派单',
  '已派单',
  '维修中',
  '试车中',
  '已验收',
];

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
  // 派工对象池：在岗的维修人员（role === 'technician'）
  const activeTechnicians = personnel.filter(
    (p) => p.active && p.role === 'technician'
  );
  const eligible = activeTechnicians.filter((p) =>
    canPersonnelHandleFault(p.skillLevel, faultLevel)
  );
  const filteredOut = activeTechnicians.filter(
    (p) => !canPersonnelHandleFault(p.skillLevel, faultLevel)
  );

  const ruleMap: Record<FaultLevel, string> = {
    初级: '初级故障仅可派发【初级、中级、高级】资质维修人员',
    中级: '中级故障仅可派发【中级、高级】资质维修人员（已自动屏蔽初级人员）',
    高级: '高级故障仅可派发【高级】资质维修人员（已自动屏蔽初、中级人员）',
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
    | 'MISSING_ROLLBACK_REASON'
    | 'INVALID_ACCEPTANCE_DATA';
}

export interface TransitionContext {
  operator: Personnel;
  assignee?: Personnel;
  repairRecord?: string;
  repairHours?: number;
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
    if (!canPersonnelHandleFault(context.assignee.skillLevel, order.faultLevel)) {
      return {
        allowed: false,
        errorCode: 'QUALIFICATION_MISMATCH',
        reason: `按等级派工拦截：该工单为【${order.faultLevel}】故障，禁止派发给【${context.assignee.skillLevel}】资质的 ${context.assignee.name}！`,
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

  // 试车验收通过校验（试车中 -> 已验收）
  if (order.status === '试车中' && targetStatus === '已验收') {
    const hours = context?.repairHours ?? order.repairHours;
    const score = context?.satisfactionScore;
    if (hours === undefined || Number.isNaN(hours) || hours <= 0) {
      return {
        allowed: false,
        errorCode: 'INVALID_ACCEPTANCE_DATA',
        reason: '验收闭环需录入有效的实际修复工时（必须大于0小时）。',
      };
    }
    if (score === undefined || score < 1 || score > 5) {
      return {
        allowed: false,
        errorCode: 'INVALID_ACCEPTANCE_DATA',
        reason: '验收闭环需录入客户满意度评分（1 至 5 分）。',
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
    actionLabel = '接单开工';
    updated.startedAt = updated.startedAt || now;
    logComment = logComment || '维修人员已接单并到达机舱现场开始排故作业。';
  } else if (order.status === '维修中' && targetStatus === '试车中') {
    actionLabel = '完工提请试车';
    updated.submittedForTestAt = now;
    if (context.repairRecord?.trim()) {
      updated.repairRecord = context.repairRecord.trim();
    }
    if (context.repairHours !== undefined && context.repairHours > 0) {
      updated.repairHours = Number(context.repairHours.toFixed(1));
    }
    logComment =
      logComment ||
      `维修作业完成${updated.repairHours ? `（申报工时 ${updated.repairHours} 小时）` : ''}，提请试车验收。`;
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
    updated.satisfactionScore = context.satisfactionScore;
    updated.acceptanceComment =
      context.acceptanceComment?.trim() || '试车各工况参数达标，准予验收闭环。';
    logComment = `${updated.acceptanceComment}（实际耗时 ${updated.repairHours}h，满意度 ${updated.satisfactionScore} 分）`;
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
