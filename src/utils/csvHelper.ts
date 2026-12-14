import type {
  EngineModel,
  EquipmentComponent,
  EquipmentSystem,
  FaultDefinition,
  FaultLevel,
  Personnel,
  Priority,
  SkillLevel,
  SparePartCatalogItem,
  SparePartItem,
  SystemBackupPayload,
  UserRole,
  WorkOrder,
  WorkOrderStatus,
} from '../types';
import { formatTimestamp } from './stateMachine';

export const UTF8_BOM = '\uFEFF';

/**
 * RFC 4180 CSV 单元格转义
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 构建带 UTF-8 BOM 的 CSV 字符串，确保 Windows Excel / WPS 直接打开中文绝无乱码
 */
export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return UTF8_BOM + [headerLine, ...bodyLines].join('\r\n');
}

/**
 * F7 中文乱码智能兼容解码器：
 * 1. 检测 UTF-8 BOM (EF BB BF) -> UTF-8 解码
 * 2. 尝试严格 UTF-8 解码 (fatal: true)
 * 3. 若遇非法 UTF-8 字节序列（典型如 Windows Excel 另存的 GBK/ANSI 中文 CSV），自动降级为 GB18030 无损解码
 */
export function decodeBufferSmart(buffer: ArrayBuffer): {
  text: string;
  encoding: 'UTF-8 (BOM)' | 'UTF-8' | 'GB18030/GBK';
} {
  const bytes = new Uint8Array(buffer);
  const hasUtf8Bom =
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf;

  if (hasUtf8Bom) {
    const decoder = new TextDecoder('utf-8');
    return {
      text: decoder.decode(bytes.subarray(3)),
      encoding: 'UTF-8 (BOM)',
    };
  }

  try {
    const strictUtf8 = new TextDecoder('utf-8', { fatal: true });
    return {
      text: strictUtf8.decode(bytes),
      encoding: 'UTF-8',
    };
  } catch {
    try {
      const gbDecoder = new TextDecoder('gb18030');
      return {
        text: gbDecoder.decode(bytes),
        encoding: 'GB18030/GBK',
      };
    } catch {
      const fallback = new TextDecoder('utf-8');
      return {
        text: fallback.decode(bytes),
        encoding: 'UTF-8',
      };
    }
  }
}

/**
 * RFC 4180 CSV 解析器：支持引号包裹字段、内嵌逗号、内嵌换行符及双引号转义
 */
export function parseCsvText(rawText: string): {
  headers: string[];
  records: Record<string, string>[];
} {
  const text = rawText.replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    matrix.push(row);
  }

  const nonEmptyRows = matrix.filter((r) =>
    r.some((c) => c.trim().length > 0)
  );
  if (nonEmptyRows.length === 0) {
    return { headers: [], records: [] };
  }

  const headers = nonEmptyRows[0].map((h) => h.trim());
  const records = nonEmptyRows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (r[idx] ?? '').trim();
    });
    return obj;
  });

  return { headers, records };
}

export function formatSparePartsText(parts: SparePartItem[]): string {
  if (!parts || parts.length === 0) return '无需特殊备件';
  return parts
    .map((p) => `${p.partName}(${p.partCode})×${p.quantity}${p.unit}`)
    .join('；');
}

export function exportWorkOrdersToCsv(
  workOrders: WorkOrder[],
  engines: EngineModel[],
  systems: EquipmentSystem[],
  components: EquipmentComponent[],
  faults: FaultDefinition[]
): string {
  const engMap = new Map(engines.map((e) => [e.id, e.name]));
  const sysMap = new Map(systems.map((s) => [s.id, s.name]));
  const cmpMap = new Map(components.map((c) => [c.id, c.name]));
  const fltMap = new Map(faults.map((f) => [f.id, f.faultName]));

  const headers = [
    '工单编号',
    '工单状态',
    '整机ID',
    '整机型号',
    '一级系统ID',
    '一级系统',
    '二级部件ID',
    '二级部件',
    '缸号/单元位置',
    '报修时运行小时(RH)',
    '故障ID',
    '故障名称',
    '故障等级',
    '备件提示',
    '故障描述',
    '紧急程度',
    '报修人',
    '要求完成时间',
    '承修人员ID',
    '承修人员',
    '承修资质',
    '实际修复工时(h)',
    '客户满意度(1-5)',
    '试车回退次数',
    '维修记录',
    '验收意见',
    '创建时间',
    '更新时间',
  ];

  const rows = workOrders.map((w) => [
    w.orderNo,
    w.status,
    w.engineId,
    engMap.get(w.engineId) || w.engineId,
    w.systemId,
    sysMap.get(w.systemId) || w.systemId,
    w.componentId,
    cmpMap.get(w.componentId) || w.componentId,
    w.cylinderUnit || '',
    w.engineRunningHours ?? '',
    w.faultId,
    fltMap.get(w.faultId) || w.faultId,
    w.faultLevel,
    w.sparePartsHint,
    w.faultDescription,
    w.priority,
    w.reportedBy,
    w.planCompleteTime,
    w.assigneeId || '',
    w.assigneeName || '',
    w.assigneeSkillLevel || '',
    w.repairHours ?? '',
    w.satisfactionScore ?? '',
    w.rollbackCount ?? 0,
    w.repairRecord || '',
    w.acceptanceComment || '',
    w.createdAt,
    w.updatedAt,
  ]);

  return buildCsvContent(headers, rows);
}

/**
 * 补齐 F7：导出船用备件库存台账 CSV（带 UTF-8 BOM）
 */
export function exportSpareCatalogToCsv(spares: SparePartCatalogItem[]): string {
  const headers = [
    '备件编码',
    '备件名称',
    '适用机型',
    '规格型号',
    '当前库存数量',
    '单位',
    '库存状态',
  ];
  const rows = spares.map((sp) => [
    sp.partCode,
    sp.partName,
    sp.applicableEngine,
    sp.spec,
    sp.stockQuantity,
    sp.unit,
    sp.stockQuantity <= 0 ? '缺货' : sp.stockQuantity <= 3 ? '偏低' : '充足',
  ]);
  return buildCsvContent(headers, rows);
}

export function exportEquipmentTreeToCsv(
  engines: EngineModel[],
  systems: EquipmentSystem[],
  components: EquipmentComponent[]
): string {
  const engMap = new Map(engines.map((e) => [e.id, e]));
  const sysMap = new Map(systems.map((s) => [s.id, s]));

  const headers = [
    '整机ID',
    '整机编号',
    '整机名称',
    '一级系统ID',
    '一级系统编码',
    '一级系统名称',
    '二级部件ID',
    '二级部件编码',
    '二级部件名称',
    '图号/件号',
    '规格材质',
    '设计寿命(h)',
    '已运行小时(h)',
    '重要度',
    '状态',
    '推荐备件编码',
  ];

  const rows = components.map((c) => {
    const eng = engMap.get(c.engineId);
    const sys = sysMap.get(c.systemId);
    return [
      c.engineId,
      eng?.code || '',
      eng?.name || '',
      c.systemId,
      sys?.code || '',
      sys?.name || '',
      c.id,
      c.code,
      c.name,
      c.partNumber,
      c.materialOrSpec,
      c.serviceLifeHours,
      c.currentHours,
      c.criticality,
      c.status,
      c.recommendedSpareCode,
    ];
  });

  return buildCsvContent(headers, rows);
}

export function exportFaultsToCsv(
  faults: FaultDefinition[],
  engines: EngineModel[],
  systems: EquipmentSystem[],
  components: EquipmentComponent[]
): string {
  const engMap = new Map(engines.map((e) => [e.id, e.name]));
  const sysMap = new Map(systems.map((s) => [s.id, s.name]));
  const cmpMap = new Map(components.map((c) => [c.id, c.name]));

  const headers = [
    '故障ID',
    '故障编码',
    '整机ID',
    '整机名称',
    '一级系统ID',
    '一级系统',
    '二级部件ID',
    '二级部件',
    '故障名称',
    '故障等级',
    '典型现象',
    '可能原因',
    '标准排查步骤',
    '标准工时(h)',
    '备件提示',
  ];

  const rows = faults.map((f) => [
    f.id,
    f.code,
    f.engineId,
    engMap.get(f.engineId) || '',
    f.systemId,
    sysMap.get(f.systemId) || '',
    f.componentId,
    cmpMap.get(f.componentId) || '',
    f.faultName,
    f.faultLevel,
    f.symptomSummary,
    f.possibleCauses,
    f.troubleshootingSteps,
    f.estimatedHours,
    formatSparePartsText(f.spareParts),
  ]);

  return buildCsvContent(headers, rows);
}

export function exportPersonnelToCsv(personnel: Personnel[]): string {
  const headers = [
    '人员ID',
    '工号',
    '姓名',
    '角色代码',
    '角色名称',
    '派工资质等级',
    '所属班组',
    '联系电话',
    '专业特长',
    '在岗状态',
  ];

  const rows = personnel.map((p) => [
    p.id,
    p.employeeNo,
    p.name,
    p.role,
    p.roleLabel,
    p.skillLevel,
    p.department,
    p.phone,
    p.specialty,
    p.active ? '在岗' : '停用',
  ]);

  return buildCsvContent(headers, rows);
}

const VALID_STATUSES: WorkOrderStatus[] = [
  '待派单',
  '已派单',
  '维修中',
  '试车中',
  '已验收',
];
const VALID_LEVELS: FaultLevel[] = ['初级', '中级', '高级'];
const VALID_PRIORITIES: Priority[] = ['一般', '紧急', '特急'];

export function importWorkOrdersFromCsv(
  records: Record<string, string>[],
  engines: EngineModel[],
  systems: EquipmentSystem[],
  components: EquipmentComponent[],
  faults: FaultDefinition[],
  personnel: Personnel[]
): { imported: WorkOrder[]; errors: string[] } {
  const imported: WorkOrder[] = [];
  const errors: string[] = [];
  const now = formatTimestamp();

  records.forEach((row, index) => {
    const lineNo = index + 2;
    const orderNo = row['工单编号'] || `WO-IMP-${Date.now()}-${index + 1}`;
    const engineId =
      row['整机ID'] ||
      engines.find((e) => e.name === row['整机型号'])?.id ||
      engines[0]?.id;
    const systemId =
      row['一级系统ID'] ||
      systems.find(
        (s) => s.engineId === engineId && s.name === row['一级系统']
      )?.id ||
      systems.find((s) => s.engineId === engineId)?.id;
    const componentId =
      row['二级部件ID'] ||
      components.find(
        (c) => c.systemId === systemId && c.name === row['二级部件']
      )?.id ||
      components.find((c) => c.systemId === systemId)?.id;
    const matchedFault =
      faults.find((f) => f.id === row['故障ID']) ||
      faults.find((f) => f.faultName === row['故障名称']) ||
      faults.find((f) => cMatch(f, componentId));

    if (!engineId || !systemId || !componentId) {
      errors.push(`第 ${lineNo} 行（${orderNo}）：无法匹配有效的整机/系统/部件编号，已跳过。`);
      return;
    }

    const status = VALID_STATUSES.includes(row['工单状态'] as WorkOrderStatus)
      ? (row['工单状态'] as WorkOrderStatus)
      : '待派单';

    const faultLevel = VALID_LEVELS.includes(row['故障等级'] as FaultLevel)
      ? (row['故障等级'] as FaultLevel)
      : matchedFault?.faultLevel || '初级';

    const priority = VALID_PRIORITIES.includes(row['紧急程度'] as Priority)
      ? (row['紧急程度'] as Priority)
      : '一般';

    const assignee =
      personnel.find((p) => p.id === row['承修人员ID']) ||
      personnel.find((p) => p.name === row['承修人员']);

    const repairHoursRaw = Number(row['实际修复工时(h)']);
    const satRaw = Number(row['客户满意度(1-5)']);
    const rollbackRaw = Number(row['试车回退次数']);

    const order: WorkOrder = {
      id: `WO-IMP-${Date.now()}-${index}`,
      orderNo,
      engineId,
      systemId,
      componentId,
      faultId: matchedFault?.id || row['故障ID'] || 'FLT-001',
      faultLevel,
      sparePartsHint:
        row['备件提示'] ||
        (matchedFault ? formatSparePartsText(matchedFault.spareParts) : '待现场核定'),
      spareParts: matchedFault?.spareParts || [],
      faultDescription:
        row['故障描述'] || matchedFault?.symptomSummary || 'CSV导入工单记录',
      priority,
      reportedBy: row['报修人'] || 'CSV批量导入',
      planCompleteTime: row['要求完成时间'] || now,
      status,
      createdAt: row['创建时间'] || now,
      updatedAt: row['更新时间'] || now,
      assigneeId: assignee?.id || (row['承修人员ID'] || undefined),
      assigneeName: assignee?.name || (row['承修人员'] || undefined),
      assigneeSkillLevel:
        assignee?.skillLevel ||
        ((VALID_LEVELS.includes(row['承修资质'] as SkillLevel)
          ? row['承修资质']
          : undefined) as SkillLevel | undefined),
      repairHours:
        !Number.isNaN(repairHoursRaw) && repairHoursRaw > 0
          ? repairHoursRaw
          : undefined,
      satisfactionScore:
        !Number.isNaN(satRaw) && satRaw >= 1 && satRaw <= 5 ? satRaw : undefined,
      rollbackCount:
        !Number.isNaN(rollbackRaw) && rollbackRaw > 0 ? rollbackRaw : 0,
      repairRecord: row['维修记录'] || undefined,
      acceptanceComment: row['验收意见'] || undefined,
      logs: [
        {
          id: `LOG-IMP-${Date.now()}-${index}`,
          timestamp: row['创建时间'] || now,
          fromStatus: '新建',
          toStatus: status,
          operatorId: 'SYSTEM',
          operatorName: 'CSV批量导入',
          operatorRole: '系统数据同步',
          actionLabel: 'CSV导入建档',
          comment: `通过CSV数据导入功能载入，初始状态为【${status}】。`,
        },
      ],
    };

    imported.push(order);
  });

  return { imported, errors };
}

function cMatch(fault: FaultDefinition, componentId: string | undefined) {
  return Boolean(componentId && fault.componentId === componentId);
}

export function importFaultsFromCsv(
  records: Record<string, string>[],
  engines: EngineModel[],
  systems: EquipmentSystem[],
  components: EquipmentComponent[]
): { imported: FaultDefinition[]; errors: string[] } {
  const imported: FaultDefinition[] = [];
  const errors: string[] = [];

  records.forEach((row, index) => {
    const lineNo = index + 2;
    const faultName = row['故障名称'];
    if (!faultName) {
      errors.push(`第 ${lineNo} 行缺少「故障名称」，已跳过。`);
      return;
    }

    const engineId =
      row['整机ID'] ||
      engines.find((e) => e.name === row['整机名称'])?.id ||
      engines[0]?.id;
    const systemId =
      row['一级系统ID'] ||
      systems.find((s) => s.engineId === engineId && s.name === row['一级系统'])
        ?.id ||
      systems.find((s) => s.engineId === engineId)?.id;
    const componentId =
      row['二级部件ID'] ||
      components.find(
        (c) => c.systemId === systemId && c.name === row['二级部件']
      )?.id ||
      components.find((c) => c.systemId === systemId)?.id;

    if (!engineId || !systemId || !componentId) {
      errors.push(`第 ${lineNo} 行（${faultName}）设备关联缺失，已跳过。`);
      return;
    }

    const faultLevel = VALID_LEVELS.includes(row['故障等级'] as FaultLevel)
      ? (row['故障等级'] as FaultLevel)
      : '初级';
    const estHours = Number(row['标准工时(h)']);
    const spareRaw = row['备件提示'] || '';

    const spareParts: SparePartItem[] = spareRaw
      ? spareRaw.split(/[;；]/).filter(Boolean).map((partStr, idx) => ({
          partCode: `SP-IMP-${index + 1}-${idx + 1}`,
          partName: partStr.trim(),
          spec: '标准船用备件',
          quantity: 1,
          unit: '套',
          stockStatus: '充足',
        }))
      : [];

    imported.push({
      id: row['故障ID'] || `FLT-IMP-${Date.now()}-${index}`,
      code: row['故障编码'] || `F-IMP-${String(index + 1).padStart(3, '0')}`,
      engineId,
      systemId,
      componentId,
      faultName,
      faultLevel,
      symptomSummary: row['典型现象'] || faultName,
      possibleCauses: row['可能原因'] || '待进一步拆检确认',
      troubleshootingSteps: row['标准排查步骤'] || '参照主机维修手册标准工序排查。',
      estimatedHours: !Number.isNaN(estHours) && estHours > 0 ? estHours : 2,
      spareParts,
    });
  });

  return { imported, errors };
}

export function importPersonnelFromCsv(
  records: Record<string, string>[]
): { imported: Personnel[]; errors: string[] } {
  const imported: Personnel[] = [];
  const errors: string[] = [];

  records.forEach((row, index) => {
    const lineNo = index + 2;
    const name = row['姓名'];
    if (!name) {
      errors.push(`第 ${lineNo} 行缺少「姓名」，已跳过。`);
      return;
    }
    const rawRole = row['角色代码'] as UserRole;
    const role: UserRole =
      rawRole === 'admin' || rawRole === 'supervisor' || rawRole === 'technician'
        ? rawRole
        : row['角色名称']?.includes('管理')
          ? 'admin'
          : row['角色名称']?.includes('主管')
            ? 'supervisor'
            : 'technician';

    const roleLabel =
      role === 'admin' ? '系统管理员' : role === 'supervisor' ? '维修主管' : '维修人员';
    const skillLevel: SkillLevel = VALID_LEVELS.includes(
      (row['派工资质等级'] || row['技能等级']) as SkillLevel
    )
      ? ((row['派工资质等级'] || row['技能等级']) as SkillLevel)
      : '初级';

    imported.push({
      id: row['人员ID'] || row['工号'] || `USR-IMP-${Date.now()}-${index}`,
      employeeNo: row['工号'] || `MD-IMP-${String(index + 1).padStart(3, '0')}`,
      name,
      role,
      roleLabel,
      jobTitle: row['岗位'] || row['角色'] || roleLabel,
      skillLevel,
      department: row['所属班组'] || '轮机维修车间',
      phone: row['联系电话'] || '138-0000-0000',
      specialty: row['专业特长'] || row['专项认证'] || '船用柴油机通用维保',
      active: row['在岗状态'] !== '停用',
    });
  });

  return { imported, errors };
}

export function validateBackupJson(
  rawText: string
): { valid: true; payload: SystemBackupPayload } | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as Partial<SystemBackupPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'JSON 根节点格式无效。' };
    }
    if (
      !Array.isArray(parsed.engines) ||
      !Array.isArray(parsed.systems) ||
      !Array.isArray(parsed.components) ||
      !Array.isArray(parsed.faults) ||
      !Array.isArray(parsed.personnel) ||
      !Array.isArray(parsed.workOrders)
    ) {
      return {
        valid: false,
        error:
          '备份文件缺少核心数据集合（必须包含 engines、systems、components、faults、personnel、workOrders 数组）。',
      };
    }

    return {
      valid: true,
      payload: {
        schemaVersion: parsed.schemaVersion || '1.0.0',
        systemName: parsed.systemName || '船用柴油机维修工单管理系统',
        exportedAt: parsed.exportedAt || formatTimestamp(),
        label: parsed.label,
        engines: parsed.engines,
        systems: parsed.systems,
        components: parsed.components,
        faults: parsed.faults,
        personnel: parsed.personnel,
        workOrders: parsed.workOrders,
      },
    };
  } catch (err) {
    return {
      valid: false,
      error: `JSON 解析失败：${err instanceof Error ? err.message : '语法错误'}`,
    };
  }
}

export function triggerBrowserDownload(
  content: string,
  filename: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
