import type {
  EngineModel,
  EquipmentComponent,
  EquipmentSystem,
  FaultDefinition,
  Personnel,
  WorkOrder,
  WorkOrderStatus,
} from '../types';
import { hasPermission } from './rbac';
import { ALLOWED_TRANSITIONS, WORK_ORDER_FLOW_STEPS } from './stateMachine';

export type FlowNodeState = 'completed' | 'current' | 'upcoming';

export interface FlowStageNode {
  index: number;
  code: string;
  status: WorkOrderStatus;
  title: string;
  shortTitle: string;
  isDecision?: boolean;
  state: FlowNodeState;
  actorLabel: string;
  actorName: string;
  isActorCurrentUser: boolean;
  timestamp?: string;
  detailText: string;
  needsMyAction: boolean;
  myActionHint?: string;
  isAllowedNext: boolean;
}

export interface SopFlowStep {
  index: number;
  label: string;
  state: 'done' | 'active' | 'pending';
}

export type UserOrderRelation =
  | 'assigned'
  | 'need_dispatch'
  | 'need_accept'
  | 'reported'
  | 'participated';

export interface UserRelationBadge {
  type: UserOrderRelation;
  label: string;
  tone: 'sky' | 'amber' | 'purple' | 'emerald' | 'slate';
}

export interface WorkOrderFlowchartModel {
  orderId: string;
  orderNo: string;
  currentStatus: WorkOrderStatus;
  progressPercent: number;
  stages: FlowStageNode[];
  sopSteps: SopFlowStep[];
  rollbackCount: number;
  lastRollbackReason?: string;
  relations: UserRelationBadge[];
  primaryActionHint?: string;
  needsMyActionNow: boolean;
  engineName: string;
  systemName: string;
  componentName: string;
  faultName: string;
  estimatedHours: number;
}

const DEFAULT_SOP_STEPS = [
  '安全停机挂牌隔离',
  '拆检定位故障部件',
  '更换备件并复装校准',
  '负荷试车验证参数恢复',
];

/**
 * 解析标准故障知识库中的排故工艺步骤（如 "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件..."）
 */
export function parseTroubleshootingSteps(raw?: string): string[] {
  if (!raw || !raw.trim()) {
    return [...DEFAULT_SOP_STEPS];
  }

  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/[;；\n]+/g, '\n')
    .replace(/→|->/g, '\n');

  const parts = normalized
    .split('\n')
    .map((segment) =>
      segment
        .trim()
        .replace(/^(?:步骤)?\s*\d+\s*[.、:：)\]]\s*/, '')
        .trim()
    )
    .filter((segment) => segment.length > 0);

  if (parts.length >= 2) {
    return parts.slice(0, 6);
  }

  // 如果仅有一段含编号的连续文本，尝试按 "1. ... 2. ..." 拆分
  const numberedSplit = raw
    .split(/(?=\d+[.、])/)
    .map((s) =>
      s
        .trim()
        .replace(/^\d+[.、]\s*/, '')
        .replace(/[;；。，,\s]+$/, '')
        .trim()
    )
    .filter((s) => s.length > 0);

  if (numberedSplit.length >= 2) {
    return numberedSplit.slice(0, 6);
  }

  return parts.length === 1 ? [parts[0], '复装校验与试车确认'] : [...DEFAULT_SOP_STEPS];
}

/**
 * 判定指定维修事件与当前登录用户的全部关联身份
 */
export function getUserOrderRelations(
  order: WorkOrder,
  currentUser: Personnel
): UserRelationBadge[] {
  const badges: UserRelationBadge[] = [];

  if (order.assigneeId === currentUser.id) {
    badges.push({
      type: 'assigned',
      label: '属于我 · 承修人',
      tone: 'sky',
    });
  }

  if (
    order.status === '待派单' &&
    hasPermission(currentUser, 'dispatch_workorder')
  ) {
    badges.push({
      type: 'need_dispatch',
      label: '待我派工',
      tone: 'amber',
    });
  }

  if (
    order.status === '试车中' &&
    hasPermission(currentUser, 'accept_workorder') &&
    order.assigneeId !== currentUser.id
  ) {
    badges.push({
      type: 'need_accept',
      label: '待我试车验收',
      tone: 'purple',
    });
  }

  const isReported = order.createdByUserId
    ? order.createdByUserId === currentUser.id
    : order.logs[0]?.operatorId === currentUser.id ||
      order.reportedBy.includes(currentUser.name);

  if (isReported) {
    badges.push({
      type: 'reported',
      label: '我报修的',
      tone: 'emerald',
    });
  }

  if (
    badges.length === 0 &&
    order.logs.some((log) => log.operatorId === currentUser.id)
  ) {
    badges.push({
      type: 'participated',
      label: '我曾参与',
      tone: 'slate',
    });
  }

  return badges;
}

/**
 * 筛选与当前登录人相关的维修事件（按与本人相关度及待处理紧迫度排序）
 */
export function getRelevantWorkOrdersForUser(
  workOrders: WorkOrder[],
  currentUser: Personnel,
  newlyAssignedIds: string[] = []
): {
  assignedPending: WorkOrder[];
  assignedAll: WorkOrder[];
  approvalPending: WorkOrder[];
  reportedAll: WorkOrder[];
  allRelevant: WorkOrder[];
} {
  const assignedAll = workOrders.filter((w) => w.assigneeId === currentUser.id);
  const assignedPending = assignedAll.filter((w) => w.status !== '已验收');

  const canDispatch = hasPermission(currentUser, 'dispatch_workorder');
  const canAccept = hasPermission(currentUser, 'accept_workorder');
  const approvalPending = workOrders.filter(
    (w) =>
      (w.status === '待派单' && canDispatch) ||
      (w.status === '试车中' && canAccept && w.assigneeId !== currentUser.id)
  );

  const reportedAll = workOrders.filter((w) =>
    w.createdByUserId
      ? w.createdByUserId === currentUser.id
      : w.logs[0]?.operatorId === currentUser.id ||
        w.reportedBy.includes(currentUser.name)
  );

  const relevantSet = new Map<string, WorkOrder>();
  for (const wo of workOrders) {
    const rels = getUserOrderRelations(wo, currentUser);
    if (rels.length > 0) {
      relevantSet.set(wo.id, wo);
    }
  }

  const scoreOrder = (wo: WorkOrder): number => {
    let score = 0;
    if (newlyAssignedIds.includes(wo.id)) score += 100;
    if (wo.assigneeId === currentUser.id && wo.status !== '已验收') score += 60;
    if (wo.status === '待派单' && canDispatch) score += 45;
    if (wo.status === '试车中' && canAccept) score += 45;
    if (wo.reportedBy.includes(currentUser.name) && wo.status !== '已验收')
      score += 25;
    if (wo.status !== '已验收') score += 10;
    return score;
  };

  const sortByScore = (list: WorkOrder[]) =>
    [...list].sort((a, b) => scoreOrder(b) - scoreOrder(a));

  return {
    assignedPending: sortByScore(assignedPending),
    assignedAll: sortByScore(assignedAll),
    approvalPending: sortByScore(approvalPending),
    reportedAll: sortByScore(reportedAll),
    allRelevant: sortByScore(Array.from(relevantSet.values())),
  };
}

function findLatestLogForStatus(
  order: WorkOrder,
  targetStatus: WorkOrderStatus
) {
  for (let i = order.logs.length - 1; i >= 0; i -= 1) {
    if (order.logs[i].toStatus === targetStatus) {
      return order.logs[i];
    }
  }
  return undefined;
}

/**
 * 为任意单个维修事件构建完整的可视化流程图模型（含主生命周期决策图 + 专属故障 SOP 工艺子流程）
 */
export function buildWorkOrderFlowchartModel(params: {
  order: WorkOrder;
  currentUser: Personnel;
  engines: EngineModel[];
  systems: EquipmentSystem[];
  components: EquipmentComponent[];
  faults: FaultDefinition[];
}): WorkOrderFlowchartModel {
  const { order, currentUser, engines, systems, components, faults } = params;

  const engine = engines.find((e) => e.id === order.engineId);
  const system = systems.find((s) => s.id === order.systemId);
  const component = components.find((c) => c.id === order.componentId);
  const fault = faults.find((f) => f.id === order.faultId);

  const currentIdx = WORK_ORDER_FLOW_STEPS.indexOf(order.status);
  const allowedNext = ALLOWED_TRANSITIONS[order.status];
  const progressPercent = Math.round(
    ((currentIdx + 1) / WORK_ORDER_FLOW_STEPS.length) * 100
  );

  const dispatchLog = findLatestLogForStatus(order, '已派单');
  const acceptLog = findLatestLogForStatus(order, '已验收');

  const isAssigneeMe = order.assigneeId === currentUser.id;
  const isReporterMe = order.reportedBy.includes(currentUser.name);
  const canDispatch = hasPermission(currentUser, 'dispatch_workorder');
  const canStart =
    hasPermission(currentUser, 'start_repair') &&
    (isAssigneeMe || currentUser.role === 'admin');
  const canSubmitTest =
    hasPermission(currentUser, 'submit_test') &&
    (isAssigneeMe || currentUser.role === 'admin');
  const canAccept =
    hasPermission(currentUser, 'accept_workorder') && !isAssigneeMe;

  const resolveState = (idx: number): FlowNodeState => {
    if (idx < currentIdx) return 'completed';
    if (idx === currentIdx) return 'current';
    return 'upcoming';
  };

  const stages: FlowStageNode[] = [
    {
      index: 0,
      code: '01',
      status: '待派单',
      title: '报修建档',
      shortTitle: '报修',
      state: resolveState(0),
      actorLabel: '报修人',
      actorName: order.reportedBy,
      isActorCurrentUser: isReporterMe,
      timestamp: order.createdAt,
      detailText: `${order.faultLevel}故障 · ${order.priority}优先级`,
      needsMyAction: order.status === '待派单' && canDispatch,
      myActionHint:
        order.status === '待派单' && canDispatch ? '待您按等级派工' : undefined,
      isAllowedNext: allowedNext.includes('待派单'),
    },
    {
      index: 1,
      code: '02',
      status: '已派单',
      title: '资质派工',
      shortTitle: '派工',
      state: resolveState(1),
      actorLabel: order.assigneeName ? '承修人' : '资质要求',
      actorName: order.assigneeName
        ? `${order.assigneeName}${order.assigneeSkillLevel ? `(${order.assigneeSkillLevel})` : ''}`
        : `待派(${order.faultLevel}及以上)`,
      isActorCurrentUser: isAssigneeMe,
      timestamp: order.dispatchedAt,
      detailText: dispatchLog
        ? `由 ${dispatchLog.operatorName} 指派`
        : `需${order.faultLevel}及以上资质`,
      needsMyAction: order.status === '已派单' && canStart,
      myActionHint:
        order.status === '已派单' && canStart ? '待您接单开工' : undefined,
      isAllowedNext: allowedNext.includes('已派单'),
    },
    {
      index: 2,
      code: '03',
      status: '维修中',
      title: '现场排故',
      shortTitle: '维修',
      state: resolveState(2),
      actorLabel: '执行人员',
      actorName: order.assigneeName || '待定承修人',
      isActorCurrentUser: isAssigneeMe,
      timestamp: order.startedAt,
      detailText:
        order.rollbackCount > 0 && order.status === '维修中'
          ? `试车回退重修（第 ${order.rollbackCount} 次）`
          : order.repairHours
            ? `已报工时 ${order.repairHours}h`
            : `标准预估 ${fault?.estimatedHours ?? 4}h`,
      needsMyAction: order.status === '维修中' && canSubmitTest,
      myActionHint:
        order.status === '维修中' && canSubmitTest
          ? '待您完工提请试车'
          : undefined,
      isAllowedNext: allowedNext.includes('维修中'),
    },
    {
      index: 3,
      code: '04',
      status: '试车中',
      title: '试车判定',
      shortTitle: '试车',
      isDecision: true,
      state: resolveState(3),
      actorLabel: '试车核验',
      actorName:
        order.status === '已验收'
          ? acceptLog?.operatorName || '维修主管'
          : '主管 / 轮机长',
      isActorCurrentUser:
        (order.status === '试车中' && canAccept) ||
        acceptLog?.operatorId === currentUser.id,
      timestamp: order.submittedForTestAt,
      detailText:
        order.status === '试车中'
          ? '判定：合格验收 / 不合格回退'
          : order.rollbackCount > 0
            ? `历史触发回退 ${order.rollbackCount} 次`
            : '负荷试车参数核验',
      needsMyAction: order.status === '试车中' && canAccept,
      myActionHint:
        order.status === '试车中' && canAccept
          ? '待您主持试车验收/回退'
          : undefined,
      isAllowedNext: allowedNext.includes('试车中'),
    },
    {
      index: 4,
      code: '05',
      status: '已验收',
      title: '验收闭环',
      shortTitle: '验收',
      state: resolveState(4),
      actorLabel: '验收归档',
      actorName: acceptLog?.operatorName || '待验收闭环',
      isActorCurrentUser: acceptLog?.operatorId === currentUser.id,
      timestamp: order.acceptedAt,
      detailText:
        order.status === '已验收'
          ? `${order.repairHours ?? 0}h · ★${order.satisfactionScore ?? 5}分${order.reviewed ? ' · 已复盘' : ''}`
          : '验收达标后终态锁定',
      needsMyAction: false,
      isAllowedNext: allowedNext.includes('已验收'),
    },
  ];

  // 根据工单当前生命周期阶段动态映射本故障专属 SOP 工艺子流程进度
  const rawSteps = parseTroubleshootingSteps(fault?.troubleshootingSteps);
  const sopSteps: SopFlowStep[] = rawSteps.map((label, idx) => {
    const isLast = idx === rawSteps.length - 1;
    let stepState: SopFlowStep['state'] = 'pending';
    if (order.status === '已验收') {
      stepState = 'done';
    } else if (order.status === '试车中') {
      stepState = isLast ? 'active' : 'done';
    } else if (order.status === '维修中') {
      stepState = idx === 0 ? 'done' : isLast ? 'pending' : 'active';
    } else {
      stepState = 'pending';
    }
    return {
      index: idx + 1,
      label,
      state: stepState,
    };
  });

  const relations = getUserOrderRelations(order, currentUser);
  const activeStageNeedingMe = stages.find((s) => s.needsMyAction);

  return {
    orderId: order.id,
    orderNo: order.orderNo,
    currentStatus: order.status,
    progressPercent,
    stages,
    sopSteps,
    rollbackCount: order.rollbackCount || 0,
    lastRollbackReason: order.lastRollbackReason,
    relations,
    primaryActionHint: activeStageNeedingMe?.myActionHint,
    needsMyActionNow: Boolean(activeStageNeedingMe),
    engineName: engine?.name || order.engineId,
    systemName: system?.name || order.systemId,
    componentName: component?.name || order.componentId,
    faultName: fault?.faultName || order.faultId,
    estimatedHours: fault?.estimatedHours ?? 4,
  };
}
