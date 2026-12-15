import type {
  EngineModel,
  EquipmentComponent,
  WorkOrder,
} from '../types';

/**
 * 柴油机三维数字孪生部件四态健康色彩规范：
 * - fault (红色 #ef4444)：存在故障（存在待派单/已派单未开工故障单、部件状态为停机检修、或人工触发故障预警）
 * - repairing (橙色 #f97316)：正在维修（存在维修中/试车中在办工单、或部件状态为维护中）
 * - maintenance_due (黄色 #eab308)：即将保养（服役寿命消耗 >= 75%、剩余寿命 <= 1500h、或整机临近 PMS 大修周期的关键热端/摩擦副部件）
 * - normal (绿色 #10b981)：正常运行（各项运行与寿命指标处于健康区间）
 */
export type ComponentHealthState =
  | 'fault'
  | 'repairing'
  | 'maintenance_due'
  | 'normal';

export interface ComponentHealthMeta {
  state: ComponentHealthState;
  label: string;
  shortLabel: string;
  hex: string;
  emissiveHex: string;
  badgeClass: string;
  dotClass: string;
  borderClass: string;
  panelBgClass: string;
  reason: string;
  lifePercent: number;
  remainingLifeHours: number;
  activeFaultOrders: WorkOrder[];
  activeRepairOrders: WorkOrder[];
  acceptedOrdersCount: number;
}

export const HEALTH_STATE_CONFIG: Record<
  ComponentHealthState,
  {
    label: string;
    shortLabel: string;
    hex: string;
    emissiveHex: string;
    badgeClass: string;
    dotClass: string;
    borderClass: string;
    panelBgClass: string;
  }
> = {
  fault: {
    label: '存在故障',
    shortLabel: '故障',
    hex: '#ef4444',
    emissiveHex: '#991b1b',
    badgeClass: 'bg-rose-500/20 text-rose-200 border border-rose-400/50',
    dotClass: 'bg-rose-500',
    borderClass: 'border-rose-500/60',
    panelBgClass: 'bg-rose-50 border-rose-200 text-rose-900',
  },
  repairing: {
    label: '正在维修',
    shortLabel: '维修中',
    hex: '#f97316',
    emissiveHex: '#9a3412',
    badgeClass: 'bg-orange-500/20 text-orange-200 border border-orange-400/50',
    dotClass: 'bg-orange-500',
    borderClass: 'border-orange-500/60',
    panelBgClass: 'bg-orange-50 border-orange-200 text-orange-900',
  },
  maintenance_due: {
    label: '即将保养',
    shortLabel: '即将保养',
    hex: '#eab308',
    emissiveHex: '#854d0e',
    badgeClass: 'bg-yellow-500/20 text-yellow-200 border border-yellow-400/50',
    dotClass: 'bg-yellow-400',
    borderClass: 'border-yellow-400/60',
    panelBgClass: 'bg-amber-50 border-amber-200 text-amber-900',
  },
  normal: {
    label: '正常运行',
    shortLabel: '正常',
    hex: '#10b981',
    emissiveHex: '#065f46',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50',
    dotClass: 'bg-emerald-500',
    borderClass: 'border-emerald-500/60',
    panelBgClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  },
};

const PMS_HOT_SECTION_KEYWORDS = [
  '排气阀',
  '进气阀',
  '增压器',
  '空冷器',
  '中冷器',
  '主轴承',
];

/**
 * 计算单个柴油机部件在数字孪生模型中的实时四色健康状态
 */
export function evaluateComponentHealth(
  component: EquipmentComponent,
  engine: EngineModel | undefined,
  allEngineOrders: WorkOrder[],
  simulatedFaultIds?: ReadonlySet<string>
): ComponentHealthMeta {
  const compOrders = allEngineOrders.filter(
    (w) => w.componentId === component.id
  );
  const activeFaultOrders = compOrders.filter(
    (w) => w.status === '待派单' || w.status === '已派单'
  );
  const activeRepairOrders = compOrders.filter(
    (w) => w.status === '维修中' || w.status === '试车中'
  );
  const acceptedOrders = compOrders.filter((w) => w.status === '已验收');

  const safeLife = Math.max(1, component.serviceLifeHours || 24000);
  const lifePercent = Math.min(
    100,
    Math.max(0, Math.round((component.currentHours / safeLife) * 100))
  );
  const remainingLifeHours = Math.max(0, safeLife - component.currentHours);

  const isSimulatedFault = Boolean(simulatedFaultIds?.has(component.id));

  // 1. 红色：存在故障（优先级最高）
  if (
    isSimulatedFault ||
    component.status === '停机检修' ||
    activeFaultOrders.length > 0
  ) {
    const primaryOrder = activeFaultOrders[0];
    const reason = isSimulatedFault
      ? '数字孪生已标记突发故障报警，请立即点击创建维修工单处理'
      : primaryOrder
        ? `存在待检修故障工单 ${primaryOrder.orderNo}（${primaryOrder.status} · ${primaryOrder.faultLevel}故障）`
        : '设备台账状态为「停机检修」，存在故障待处置';
    return {
      state: 'fault',
      ...HEALTH_STATE_CONFIG.fault,
      reason,
      lifePercent,
      remainingLifeHours,
      activeFaultOrders,
      activeRepairOrders,
      acceptedOrdersCount: acceptedOrders.length,
    };
  }

  // 2. 橙色：正在维修（存在维修中 / 试车中工单，或台账状态为维护中）
  if (component.status === '维护中' || activeRepairOrders.length > 0) {
    const primaryRepair = activeRepairOrders[0];
    const reason = primaryRepair
      ? `正在执行检修工单 ${primaryRepair.orderNo}（${primaryRepair.status}${
          primaryRepair.assigneeName ? ` · 承修：${primaryRepair.assigneeName}` : ''
        }）`
      : '部件正处于计划维护作业中';
    return {
      state: 'repairing',
      ...HEALTH_STATE_CONFIG.repairing,
      reason,
      lifePercent,
      remainingLifeHours,
      activeFaultOrders,
      activeRepairOrders,
      acceptedOrdersCount: acceptedOrders.length,
    };
  }

  // 3. 黄色：即将保养（未在近期刚刚完成验收换新，且接近寿命阈值或整机临近 PMS 计划大修）
  const recentlyOverhauled = acceptedOrders.length > 0;
  const pmsRemaining =
    engine && engine.nextOverhaulHours !== undefined
      ? engine.nextOverhaulHours - engine.runningHours
      : null;
  const isHotSectionPart = PMS_HOT_SECTION_KEYWORDS.some((kw) =>
    component.name.includes(kw)
  );

  if (!recentlyOverhauled) {
    if (lifePercent >= 75 || remainingLifeHours <= 1500) {
      return {
        state: 'maintenance_due',
        ...HEALTH_STATE_CONFIG.maintenance_due,
        reason: `部件服役已达 ${lifePercent}%（余 ${remainingLifeHours.toLocaleString()} h），建议纳入近期预防性保养`,
        lifePercent,
        remainingLifeHours,
        activeFaultOrders,
        activeRepairOrders,
        acceptedOrdersCount: acceptedOrders.length,
      };
    }

    if (pmsRemaining !== null && pmsRemaining <= 550 && isHotSectionPart) {
      return {
        state: 'maintenance_due',
        ...HEALTH_STATE_CONFIG.maintenance_due,
        reason: `整机距下次 PMS 计划大修仅余 ${Math.max(0, pmsRemaining)} h，该热端/关键部件需同步拆检保养`,
        lifePercent,
        remainingLifeHours,
        activeFaultOrders,
        activeRepairOrders,
        acceptedOrdersCount: acceptedOrders.length,
      };
    }
  }

  // 4. 绿色：正常运行
  return {
    state: 'normal',
    ...HEALTH_STATE_CONFIG.normal,
    reason: recentlyOverhauled
      ? `近期已完成检修验收闭环（累计归档 ${acceptedOrders.length} 单），运行状态优良`
      : `服役寿命消耗 ${lifePercent}%（剩余 ${remainingLifeHours.toLocaleString()} h），运行状态正常`,
    lifePercent,
    remainingLifeHours,
    activeFaultOrders,
    activeRepairOrders,
    acceptedOrdersCount: acceptedOrders.length,
  };
}

/**
 * 根据主机台账参数自动匹配对应的三维几何架构：
 * - two_stroke_crosshead: MAN B&W 6G60ME-C9.2 低速二冲程十字头大型主机
 * - four_stroke_v20: MTU 20V 4000 M93L 20缸 V型高速高压共轨主机
 * - four_stroke_inline: Wärtsilä 6L46F 6缸直列中速四冲程主机
 */
export type DieselArchitectureKind =
  | 'two_stroke_crosshead'
  | 'four_stroke_inline'
  | 'four_stroke_v20';

export function resolveEngineArchitecture(
  engine: EngineModel
): DieselArchitectureKind {
  const sig = `${engine.code} ${engine.name} ${engine.modelSeries} ${engine.cylinders}`.toLowerCase();
  if (
    sig.includes('20v') ||
    sig.includes('v型') ||
    sig.includes('v20') ||
    sig.includes('v12') ||
    sig.includes('v16') ||
    sig.includes('mtu')
  ) {
    return 'four_stroke_v20';
  }
  if (
    sig.includes('二冲程') ||
    sig.includes('6g60') ||
    sig.includes('man b&w') ||
    sig.includes('me-c')
  ) {
    return 'two_stroke_crosshead';
  }
  return 'four_stroke_inline';
}
