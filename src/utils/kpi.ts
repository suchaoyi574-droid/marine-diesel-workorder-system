import type {
  EngineModel,
  FaultLevel,
  Personnel,
  WorkOrder,
  WorkOrderStatus,
} from '../types';

export interface DashboardKPIs {
  /** KPI 1: 工单总数 */
  totalOrders: number;
  /** KPI 2: 待处理工单数量（未验收闭环工单总数 = 待派单+已派单+维修中+试车中） */
  pendingOrders: number;
  /** 已验收工单数量 */
  acceptedOrders: number;
  /** KPI 3: 平均修复时间（小时，保留1位小数，基于已验收工单） */
  avgRepairHours: number;
  /** 参与修复时长统计的样本数 */
  repairHoursSampleCount: number;
  /** KPI 4: 客户满意度（5分制均分，保留1位小数，基于已验收工单） */
  avgSatisfaction: number;
  /** 客户满意率（>=4分占比，%） */
  satisfactionRatePercent: number;
  /** 参与满意度统计的样本数 */
  satisfactionSampleCount: number;
  /** 各状态精确分布 */
  statusCounts: Record<WorkOrderStatus, number>;
  /** 各故障等级精确分布 */
  levelCounts: Record<FaultLevel, number>;
  /** 试车回退累计次数 */
  totalRollbacks: number;
}

/**
 * F6 同源 KPI 统计引擎：确保数据看板 4 项 KPI 与工单列表数据 100% 实时一致
 */
export function computeDashboardKPIs(workOrders: WorkOrder[]): DashboardKPIs {
  const statusCounts: Record<WorkOrderStatus, number> = {
    待派单: 0,
    已派单: 0,
    维修中: 0,
    试车中: 0,
    已验收: 0,
  };

  const levelCounts: Record<FaultLevel, number> = {
    初级: 0,
    中级: 0,
    高级: 0,
  };

  let repairHoursSum = 0;
  let repairHoursSampleCount = 0;
  let satisfactionSum = 0;
  let satisfactionSampleCount = 0;
  let satisfiedCount = 0;
  let totalRollbacks = 0;

  for (const order of workOrders) {
    statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
    levelCounts[order.faultLevel] = (levelCounts[order.faultLevel] || 0) + 1;
    totalRollbacks += order.rollbackCount || 0;

    if (order.status === '已验收') {
      if (typeof order.repairHours === 'number' && order.repairHours > 0) {
        repairHoursSum += order.repairHours;
        repairHoursSampleCount += 1;
      }
      if (
        typeof order.satisfactionScore === 'number' &&
        order.satisfactionScore >= 1 &&
        order.satisfactionScore <= 5
      ) {
        satisfactionSum += order.satisfactionScore;
        satisfactionSampleCount += 1;
        if (order.satisfactionScore >= 4) {
          satisfiedCount += 1;
        }
      }
    }
  }

  const totalOrders = workOrders.length;
  const acceptedOrders = statusCounts['已验收'];
  const pendingOrders = totalOrders - acceptedOrders;

  const avgRepairHours =
    repairHoursSampleCount > 0
      ? Number((repairHoursSum / repairHoursSampleCount).toFixed(1))
      : 0;

  const avgSatisfaction =
    satisfactionSampleCount > 0
      ? Number((satisfactionSum / satisfactionSampleCount).toFixed(1))
      : 0;

  const satisfactionRatePercent =
    satisfactionSampleCount > 0
      ? Math.round((satisfiedCount / satisfactionSampleCount) * 100)
      : 0;

  return {
    totalOrders,
    pendingOrders,
    acceptedOrders,
    avgRepairHours,
    repairHoursSampleCount,
    avgSatisfaction,
    satisfactionRatePercent,
    satisfactionSampleCount,
    statusCounts,
    levelCounts,
    totalRollbacks,
  };
}

export function computeEngineBreakdown(
  engines: EngineModel[],
  workOrders: WorkOrder[]
) {
  return engines.map((engine) => {
    const orders = workOrders.filter((w) => w.engineId === engine.id);
    const pending = orders.filter((w) => w.status !== '已验收').length;
    const accepted = orders.filter((w) => w.status === '已验收').length;
    const highLevel = orders.filter((w) => w.faultLevel === '高级').length;
    return {
      engineId: engine.id,
      name: engine.name.split(' ')[0],
      fullName: engine.name,
      total: orders.length,
      pending,
      accepted,
      highLevel,
    };
  });
}

export function computeTechnicianWorkload(
  personnel: Personnel[],
  workOrders: WorkOrder[]
) {
  return personnel
    .filter((p) => p.active)
    .map((tech) => {
      const assigned = workOrders.filter((w) => w.assigneeId === tech.id);
      const inProgress = assigned.filter((w) => w.status !== '已验收').length;
      const completed = assigned.filter((w) => w.status === '已验收');
      const avgHours =
        completed.length > 0
          ? Number(
              (
                completed.reduce((s, o) => s + (o.repairHours || 0), 0) /
                completed.length
              ).toFixed(1)
            )
          : 0;
      const ratedCompleted = completed.filter(
        (o) =>
          typeof o.satisfactionScore === 'number' &&
          o.satisfactionScore >= 1 &&
          o.satisfactionScore <= 5
      );
      const avgSat =
        ratedCompleted.length > 0
          ? Number(
              (
                ratedCompleted.reduce(
                  (s, o) => s + (o.satisfactionScore || 0),
                  0
                ) / ratedCompleted.length
              ).toFixed(1)
            )
          : 0;

      return {
        id: tech.id,
        name: tech.name,
        jobTitle: tech.jobTitle || tech.roleLabel,
        skillLevel: tech.skillLevel,
        department: tech.department,
        inProgress,
        completedCount: completed.length,
        avgHours,
        avgSat,
      };
    })
    .sort((a, b) => b.inProgress + b.completedCount - (a.inProgress + a.completedCount));
}
