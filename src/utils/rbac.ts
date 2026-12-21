import type {
  MenuKey,
  PermissionKey,
  Personnel,
  UserRole,
  WorkOrder,
} from '../types';

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    badgeColor: string;
    description: string;
  }
> = {
  admin: {
    label: '系统管理员',
    shortLabel: '管理员',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    description: '拥有系统全量菜单与操作权限，包括派工、试车验收、字典维护、数据导入导出、备份恢复与清空演示数据。',
  },
  supervisor: {
    label: '维修主管',
    shortLabel: '维修主管',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
    description: '负责工单新增、按故障等级派工、试车验收与不通过回退、设备与故障知识库维护及数据导入导出；无系统设置权限。',
  },
  technician: {
    label: '维修人员',
    shortLabel: '维修人员',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    description: '仅可查看与本人相关的维修工单，负责承接已派工单开工维修及完工提请试车；不可创建工单、不可派工、不可试车验收、不可访问数据导入导出及系统设置。',
  },
};

export const ROLE_MENU_ACCESS: Record<UserRole, MenuKey[]> = {
  admin: ['dashboard', 'workorders', 'equipment', 'faults', 'knowledge', 'practice', 'data_io', 'settings'],
  supervisor: ['dashboard', 'workorders', 'equipment', 'faults', 'knowledge', 'practice', 'data_io'],
  technician: ['dashboard', 'workorders', 'equipment', 'faults', 'knowledge', 'practice'],
};

export const ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  admin: [
    'create_workorder',
    'dispatch_workorder',
    'start_repair',
    'submit_test',
    'accept_workorder',
    'reject_test',
    'manage_equipment',
    'manage_faults',
    'import_export',
    'access_settings',
    'backup_restore',
    'clear_data',
  ],
  supervisor: [
    'create_workorder',
    'dispatch_workorder',
    'start_repair',
    'submit_test',
    'accept_workorder',
    'reject_test',
    'manage_equipment',
    'manage_faults',
    'import_export',
  ],
  technician: ['start_repair', 'submit_test'],
};

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  create_workorder: '创建维修工单（仅领导）',
  dispatch_workorder: '按等级派工（仅领导）',
  start_repair: '接单开工（已派单→维修中）',
  submit_test: '完工提请试车（维修中→试车中）',
  accept_workorder: '试车验收通过（试车中→已验收）',
  reject_test: '试车不通过回退（试车中→维修中）',
  manage_equipment: '设备台账与部件维护',
  manage_faults: '故障字典增删改维护',
  import_export: '数据CSV/JSON导入导出',
  access_settings: '进入系统设置中心',
  backup_restore: '系统数据备份与恢复',
  clear_data: '清空演示数据与重置',
};

export function canAccessMenu(user: Personnel, menu: MenuKey): boolean {
  return ROLE_MENU_ACCESS[user.role].includes(menu);
}

export function hasPermission(user: Personnel, perm: PermissionKey): boolean {
  return ROLE_PERMISSIONS[user.role].includes(perm);
}

export function getPermissionDenyReason(
  user: Personnel,
  perm: PermissionKey
): string {
  const permName = PERMISSION_LABELS[perm];
  if (perm === 'create_workorder' || perm === 'dispatch_workorder') {
    return `权限不足：当前角色【${ROLE_META[user.role].label}】无权执行「${permName}」操作，仅系统管理员（轮机长）或维修主管可执行。`;
  }
  return `权限不足：当前角色【${ROLE_META[user.role].label}】无权执行「${permName}」操作。`;
}

/**
 * 工单数据级可见性隔离（RBAC 数据权限）：
 * - 系统管理员（admin）与维修主管（supervisor）：承担全局调度、派工与试车验收职责，可查看全部工单
 * - 维修人员（technician）：仅能查看与本人相关的工单（指派给自己的、本人报修的、或本人曾参与流转过的），
 *   与本人无关的他人工单不可见、不计入其列表与看板总数
 */
export function canUserViewWorkOrder(
  order: WorkOrder,
  user: Personnel
): boolean {
  if (user.role === 'admin' || user.role === 'supervisor') {
    return true;
  }
  if (order.assigneeId === user.id) return true;
  if (order.createdByUserId && order.createdByUserId === user.id) return true;
  if (order.logs?.[0]?.operatorId === user.id) return true;
  if (order.reportedBy && order.reportedBy.includes(user.name)) return true;
  if (order.logs?.some((log) => log.operatorId === user.id)) return true;
  return false;
}

export function filterVisibleWorkOrders(
  workOrders: WorkOrder[],
  user: Personnel
): WorkOrder[] {
  if (user.role === 'admin' || user.role === 'supervisor') {
    return workOrders;
  }
  return workOrders.filter((w) => canUserViewWorkOrder(w, user));
}
