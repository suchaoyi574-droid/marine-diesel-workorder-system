export type FaultLevel = '初级' | '中级' | '高级';
export type SkillLevel = '初级' | '中级' | '高级';
export type UserRole = 'admin' | 'supervisor' | 'technician';
export type WorkOrderStatus = '待派单' | '已派单' | '维修中' | '试车中' | '已验收';
export type Priority = '一般' | '紧急' | '特急';
export type EquipmentStatus = '运行中' | '维护中' | '停机检修';
export type StorageMode = 'sqlite' | 'local';

export type MenuKey =
  | 'dashboard'
  | 'workorders'
  | 'equipment'
  | 'faults'
  | 'knowledge'
  | 'practice'
  | 'data_io'
  | 'settings';

export type PermissionKey =
  | 'create_workorder'
  | 'dispatch_workorder'
  | 'start_repair'
  | 'submit_test'
  | 'accept_workorder'
  | 'reject_test'
  | 'manage_equipment'
  | 'manage_faults'
  | 'import_export'
  | 'access_settings'
  | 'backup_restore'
  | 'clear_data';

export interface EngineModel {
  id: string;
  code: string;
  name: string;
  modelSeries: string;
  powerKw: number;
  ratedRpm: number;
  cylinders: string;
  boreStrokeMm: string;
  vesselName: string;
  cabinLocation: string;
  serialNo: string;
  manufacturer: string;
  commissionDate: string;
  runningHours: number;
  nextOverhaulHours?: number;
  lastOverhaulDate: string;
  nextMaintenanceDate: string;
  status: EquipmentStatus;
  description: string;
}

export interface EquipmentSystem {
  id: string;
  engineId: string;
  code: string;
  name: string;
  category: string;
  maintainerTeam: string;
  inspectionCycleDays: number;
  status: EquipmentStatus;
  specs: string;
  description: string;
}

export interface EquipmentComponent {
  id: string;
  engineId: string;
  systemId: string;
  code: string;
  name: string;
  partNumber: string;
  materialOrSpec: string;
  unitQuantity: number;
  serviceLifeHours: number;
  currentHours: number;
  criticality: '关键' | '重要' | '一般';
  status: EquipmentStatus;
  recommendedSpareCode: string;
  description: string;
}

export interface SparePartItem {
  partCode: string;
  partName: string;
  spec: string;
  quantity: number;
  unit: string;
  stockStatus: '充足' | '偏低' | '缺货' | '待核实';
}

export interface SparePartCatalogItem {
  partCode: string;
  partName: string;
  applicableEngine: string;
  spec: string;
  stockQuantity: number;
  unit: string;
}

export interface FaultDefinition {
  id: string;
  code: string;
  engineId: string;
  systemId: string;
  componentId: string;
  faultName: string;
  faultLevel: FaultLevel;
  symptomSummary: string;
  possibleCauses: string;
  troubleshootingSteps: string;
  estimatedHours: number;
  spareParts: SparePartItem[];
  manualClauses?: ManualClause[];
}

export interface ManualClause {
  reference: string;
  evidence: string;
  operation: string;
  acceptance: string;
}

/** 只保存历史工单引用，查看时再按当前用户的数据权限读取原单。 */
export interface RepairPlan {
  generatedAt: string;
  equipment: string;
  faultCode: string;
  faultName: string;
  symptom: string;
  observations: string[];
  typicalSymptom: string;
  possibleCauses: string;
  steps: string[];
  checks: string[];
  manuals: ManualClause[];
  trainingNote?: { reference: string; content: string };
  cases: { orderId: string; reason: string }[];
  estimatedHours: number;
  skill: FaultLevel;
  parts: SparePartItem[];
}

export interface Personnel {
  id: string;
  employeeNo: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  jobTitle: string;
  skillLevel: SkillLevel;
  department: string;
  phone: string;
  specialty: string;
  active: boolean;
}

export interface StatusLogEntry {
  id: string;
  timestamp: string;
  fromStatus: WorkOrderStatus | '新建';
  toStatus: WorkOrderStatus;
  operatorId: string;
  operatorName: string;
  operatorRole: string;
  actionLabel: string;
  comment: string;
  isRollback?: boolean;
}

export interface TrialThermalMetrics {
  exhaustTempC?: number;
  pmaxBar?: number;
  pcompBar?: number;
  scavengePressureBar?: number;
  lubeOilPressureBar?: number;
  lubeOilTempC?: number;
}

export interface RepairRoundEntry {
  round: number;
  recordedAt: string;
  operatorId: string;
  operatorName: string;
  hours: number;
  record: string;
}

export interface WorkOrder {
  id: string;
  /** 字段1: 工单编号 */
  orderNo: string;
  /** 字段2: 整机ID */
  engineId: string;
  /** 字段3: 一级系统ID */
  systemId: string;
  /** 字段4: 二级部件ID */
  componentId: string;
  /** 缸号/单元号精确位置（如 #2 缸、A4 缸、T/C #1） */
  cylinderUnit?: string;
  /** 报修/完工时主机累计运转小时数 (RH) */
  engineRunningHours?: number;
  /** 字段5: 标准故障ID */
  faultId: string;
  /** 字段6: 故障等级（自动匹配） */
  faultLevel: FaultLevel;
  /** 字段7: 对应备件提示（自动带出，支持补充） */
  sparePartsHint: string;
  spareParts: SparePartItem[];
  /** 字段8: 故障现象详细描述与工况参数 */
  faultDescription: string;
  inspection?: string;
  repairPlan?: RepairPlan;
  /** 字段9: 紧急程度 */
  priority: Priority;
  /** 字段10: 报修人与要求完成时间 */
  reportedBy: string;
  /** 建单人账号 ID（精确区分代报人与班组文案，避免「我报修的」误匹配） */
  createdByUserId?: string;
  planCompleteTime: string;

  /** 状态机与流转考核字段 */
  status: WorkOrderStatus;
  createdAt: string;
  updatedAt: string;
  assigneeId?: string;
  assigneeName?: string;
  assigneeSkillLevel?: SkillLevel;
  dispatchedAt?: string;
  startedAt?: string;
  /** 开工前安全许可 / LOTO 挂牌上锁核查项 */
  lotoChecklist?: string[];
  submittedForTestAt?: string;
  acceptedAt?: string;
  repairRecord?: string;
  /** 历次维修（含试车回退返修）每轮工时与详细说明档案 */
  repairRounds?: RepairRoundEntry[];
  repairHours?: number;
  /** 试车验收结构化热工参数 */
  trialMetrics?: TrialThermalMetrics;
  /** 轮机长 / 主管电子验收签字 */
  acceptedBySignature?: string;
  satisfactionScore?: number;
  acceptanceComment?: string;
  reviewed?: boolean;
  rollbackCount: number;
  lastRollbackReason?: string;
  logs: StatusLogEntry[];
}

export interface SystemBackupPayload {
  schemaVersion: string;
  systemName: string;
  exportedAt: string;
  label?: string;
  engines: EngineModel[];
  systems: EquipmentSystem[];
  components: EquipmentComponent[];
  spareCatalog?: SparePartCatalogItem[];
  faults: FaultDefinition[];
  personnel: Personnel[];
  workOrders: WorkOrder[];
}

export interface LocalSnapshotRecord {
  id: string;
  createdAt: string;
  label: string;
  operatorName: string;
  summary: {
    engines: number;
    systems: number;
    components: number;
    faults: number;
    personnel: number;
    workOrders: number;
  };
  payload: SystemBackupPayload;
}

export interface AppDataState {
  schemaVersion: string;
  currentUserId: string;
  engines: EngineModel[];
  systems: EquipmentSystem[];
  components: EquipmentComponent[];
  spareCatalog: SparePartCatalogItem[];
  faults: FaultDefinition[];
  personnel: Personnel[];
  workOrders: WorkOrder[];
  lastModifiedAt: string;
}

export interface DbStatusInfo {
  mode: StorageMode;
  database: string;
  dbPath?: string;
  dbSizeKB?: number;
  tables?: Record<string, number>;
  lastSyncedAt?: string;
}

export interface AuthSessionInfo {
  token: string;
  userId: string;
  username: string;
  expiresAt: string;
  rememberMe: boolean;
  authSource: StorageMode;
}

export interface LoginAuditLog {
  id: string;
  timestamp: string;
  username: string;
  userId?: string;
  userName?: string;
  roleLabel?: string;
  success: boolean;
  message: string;
}

export interface UserAccountMeta {
  userId: string;
  username: string;
  lastLoginAt?: string;
  failedAttempts: number;
  lockedUntil?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}
