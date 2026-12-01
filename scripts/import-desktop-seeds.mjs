import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = 'C:\\Users\\Administrator\\Desktop\\种子';
const TARGET_TS = path.join(ROOT, 'src', 'data', 'seedData.ts');

function parseCsv(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',').map((c) => c.trim());
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cells[i] ?? '';
    });
    return row;
  });
}

const rawEquip = parseCsv(path.join(SOURCE_DIR, 'equipment.csv'));
const rawSys = parseCsv(path.join(SOURCE_DIR, 'sys_system.csv'));
const rawPart = parseCsv(path.join(SOURCE_DIR, 'part.csv'));
const rawSpare = parseCsv(path.join(SOURCE_DIR, 'spare.csv'));
const rawFault = parseCsv(path.join(SOURCE_DIR, 'fault.csv'));
const rawStaff = parseCsv(path.join(SOURCE_DIR, 'staff.csv'));
const rawWo = parseCsv(path.join(SOURCE_DIR, 'workorder_demo.csv'));

const ENGINE_EXTRA = {
  'EQ-G60-001': {
    cylinders: '6缸 直列低速二冲程',
    cabinLocation: '远洋轮 A · 主推进机舱中心位',
    serialNo: 'SN-MAN-6G60-202108',
    commissionDate: '2021-09-15',
    lastOverhaulDate: '2026-03-10',
    nextMaintenanceDate: '2027-01-15',
    description:
      'MAN Energy Solutions 低速二冲程电控共轨主柴油机，采用超长冲程与 ME-C 液压排气阀驱动技术，状态重点关注。',
  },
  'EQ-W46-002': {
    cylinders: '6缸 直列中速四冲程',
    cabinLocation: '远洋轮 A · 辅机/推进机舱右位',
    serialNo: 'SN-WAR-6L46F-202205',
    commissionDate: '2022-06-20',
    lastOverhaulDate: '2026-05-18',
    nextMaintenanceDate: '2027-02-20',
    description:
      'Wärtsilä 经典中速四冲程大功率船用柴油机，双柱塞喷油泵与高效率径流增压器组合，综合能效优异。',
  },
  'EQ-M40-003': {
    cylinders: '20缸 V型高速四冲程',
    cabinLocation: '交通艇 B · 主推进机舱 1#位',
    serialNo: 'SN-MTU-20V4000-202402',
    commissionDate: '2024-03-10',
    lastOverhaulDate: '2026-08-12',
    nextMaintenanceDate: '2027-03-10',
    description:
      'MTU 4000 系列高速大功率船用推进主机，配置 >2000 bar 高压共轨喷射与两级顺序涡轮增压系统。',
  },
};

const engines = rawEquip.map((r) => {
  const id = r['设备编号'];
  const extra = ENGINE_EXTRA[id] || {
    cylinders: r['类别'],
    cabinLocation: `${r['所属船舶']} · 主机舱`,
    serialNo: `SN-${id}`,
    commissionDate: '2023-01-01',
    lastOverhaulDate: '2026-06-01',
    nextMaintenanceDate: '2027-01-01',
    description: `${r['制造商']} ${r['类别']} 船用柴油机`,
  };
  return {
    id,
    code: id,
    name: r['型号'],
    modelSeries: r['类别'],
    powerKw: Number(r['额定功率(kW)']),
    ratedRpm: Number(r['额定转速(rpm)']),
    cylinders: extra.cylinders,
    boreStrokeMm: r['缸径×行程'],
    vesselName: r['所属船舶'],
    cabinLocation: extra.cabinLocation,
    serialNo: extra.serialNo,
    manufacturer: r['制造商'],
    commissionDate: extra.commissionDate,
    runningHours: Number(r['累计运行小时(h)']),
    lastOverhaulDate: extra.lastOverhaulDate,
    nextMaintenanceDate: extra.nextMaintenanceDate,
    status: r['状态'] === '关注' ? '维护中' : '运行中',
    description: extra.description,
  };
});

const TEAM_BY_SYS = {
  机体与缸盖: '主机本体班组',
  曲柄连杆: '曲柄轴系班组',
  配气机构: '配气阀件班组',
  燃油喷射: '燃油共轨班组',
  润滑系统: '滑油管系班组',
  增压系统: '涡轮增压班组',
};

const systems = rawSys.map((r) => ({
  id: r['系统编号'],
  engineId: r['所属设备编号'],
  code: r['系统编号'],
  name: r['系统名称'],
  category: r['系统名称'],
  maintainerTeam: TEAM_BY_SYS[r['系统名称']] || '轮机维修班组',
  inspectionCycleDays: r['系统名称'] === '润滑系统' ? 15 : 30,
  status: r['所属设备编号'] === 'EQ-G60-001' && r['系统名称'] === '机体与缸盖' ? '维护中' : '运行中',
  specs: r['系统说明'],
  description: `所属整机 ${r['所属设备编号']} 的 ${r['系统名称']}，核心组成：${r['系统说明']}。`,
}));

const spareCatalog = rawSpare.map((r) => ({
  partCode: r['备件编码'],
  partName: r['备件名称'],
  applicableEngine: r['适用机型'],
  spec: r['规格'],
  stockQuantity: Number(r['库存数量']),
  unit: r['单位'],
}));

const engineById = new Map(engines.map((e) => [e.id, e]));

function findMatchingSpare(engineName, componentName, faultLevel) {
  const stockLabel = (qty) => (qty <= 3 ? '偏低' : '充足');

  // 初级（密封渗漏）优先匹配密封垫片/滤芯/密封圈
  if (faultLevel === '初级') {
    if (componentName.includes('滤器')) {
      const sp = spareCatalog.find((s) => s.partCode === 'SP-014');
      if (sp)
        return [
          {
            partCode: sp.partCode,
            partName: sp.partName,
            spec: sp.spec,
            quantity: 1,
            unit: sp.unit,
            stockStatus: stockLabel(sp.stockQuantity),
          },
        ];
    }
    if (engineName.includes('6G60ME') && componentName.includes('气缸盖')) {
      const sp = spareCatalog.find((s) => s.partCode === 'SP-003');
      if (sp)
        return [
          {
            partCode: sp.partCode,
            partName: sp.partName,
            spec: sp.spec,
            quantity: 1,
            unit: sp.unit,
            stockStatus: stockLabel(sp.stockQuantity),
          },
        ];
    }
    if (engineName.includes('6L46F') && componentName.includes('气缸套')) {
      const sp = spareCatalog.find((s) => s.partCode === 'SP-009');
      if (sp)
        return [
          {
            partCode: sp.partCode,
            partName: sp.partName,
            spec: sp.spec,
            quantity: 2,
            unit: sp.unit,
            stockStatus: stockLabel(sp.stockQuantity),
          },
        ];
    }
    const gsk = spareCatalog.find((s) => s.partCode === 'SP-015');
    return [
      {
        partCode: gsk.partCode,
        partName: gsk.partName,
        spec: `${componentName}适用密封件/垫片`,
        quantity: 1,
        unit: gsk.unit,
        stockStatus: stockLabel(gsk.stockQuantity),
      },
    ];
  }

  // 中级/高级：优先按适用机型 + 部件关键词精确命中 spare.csv
  const modelSpares = spareCatalog.filter(
    (s) => s.applicableEngine === engineName || s.applicableEngine === '三型通用'
  );
  const direct = modelSpares.find(
    (s) =>
      s.partName.includes(componentName) ||
      (componentName.includes('喷油器') && s.partName.includes('喷油器')) ||
      (componentName.includes('喷油泵') && s.partName.includes('喷油泵')) ||
      (componentName.includes('排气阀') && (s.partName.includes('排气阀') || s.partName.includes('排气门'))) ||
      (componentName.includes('进气阀') && (s.partName.includes('进/排气阀') || s.partName.includes('进气门'))) ||
      (componentName.includes('活塞') && s.partName.includes('活塞')) ||
      (componentName.includes('主轴承') && s.partName.includes('主轴承')) ||
      (componentName.includes('连杆轴承') && s.partName.includes('连杆轴瓦')) ||
      (componentName.includes('气缸盖') && s.partName.includes('气缸盖')) ||
      (componentName.includes('气缸套') && s.partName.includes('气缸套')) ||
      (componentName.includes('滤器') && s.partName.includes('滤器'))
  );

  const gsk = spareCatalog.find((s) => s.partCode === 'SP-015');
  if (direct) {
    const items = [
      {
        partCode: direct.partCode,
        partName: direct.partName,
        spec: direct.spec,
        quantity: 1,
        unit: direct.unit,
        stockStatus: stockLabel(direct.stockQuantity),
      },
    ];
    if (faultLevel === '高级' && direct.partCode !== 'SP-015') {
      items.push({
        partCode: gsk.partCode,
        partName: gsk.partName,
        spec: gsk.spec,
        quantity: 1,
        unit: gsk.unit,
        stockStatus: stockLabel(gsk.stockQuantity),
      });
    }
    return items;
  }

  return [
    {
      partCode: `SP-${engineName.slice(0, 3).toUpperCase()}-ASM`,
      partName: `${componentName}${faultLevel === '高级' ? '总成' : '组件'}`,
      spec: `${engineName} 专用标准件`,
      quantity: 1,
      unit: '套',
      stockStatus: faultLevel === '高级' ? '偏低' : '充足',
    },
    {
      partCode: gsk.partCode,
      partName: gsk.partName,
      spec: gsk.spec,
      quantity: 1,
      unit: gsk.unit,
      stockStatus: stockLabel(gsk.stockQuantity),
    },
  ];
}

const components = rawPart.map((r) => {
  const eng = engineById.get(r['所属设备编号']);
  const engHours = eng?.runningHours || 8000;
  const isFilter = r['部件名称'].includes('滤器');
  const isInjector = r['部件名称'].includes('喷油器');
  const serviceLifeHours = isFilter ? 2000 : isInjector ? 6000 : 24000;
  const currentHours = isFilter
    ? Math.min(1820, engHours % 2000 || 1650)
    : isInjector
      ? Math.min(5200, engHours % 6000 || 4400)
      : Math.min(serviceLifeHours - 1200, engHours);
  const matched = findMatchingSpare(eng?.name || '', r['部件名称'], '中级');
  return {
    id: r['部件编号'],
    engineId: r['所属设备编号'],
    systemId: r['所属系统编号'],
    code: r['部件编号'],
    name: r['部件名称'],
    partNumber: `PN-${r['部件编号']}`,
    materialOrSpec: r['规格/说明'],
    unitQuantity: Number(r['单机数量']) || 1,
    serviceLifeHours,
    currentHours,
    criticality: isFilter ? '重要' : '关键',
    status: r['状态'] === '正常' ? '运行中' : '维护中',
    recommendedSpareCode: matched[0]?.partCode || 'SP-015',
    description: `${r['规格/说明']}（单机配装数量：${r['单机数量']}）`,
  };
});

const compById = new Map(components.map((c) => [c.id, c]));

const faults = rawFault.map((r) => {
  const eng = engineById.get(r['所属设备编号']);
  const cmp = compById.get(r['所属部件编号']);
  const level = r['难度等级'];
  const compName = cmp?.name || r['所属部件编号'];
  const estHours = level === '初级' ? 2.5 : level === '中级' ? 5.0 : 10.0;
  const spareParts = findMatchingSpare(eng?.name || '', compName, level);
  const symptomByLevel = {
    初级: `${eng?.name} ${compName}出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。`,
    中级: `${eng?.name} ${compName}运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。`,
    高级: `${eng?.name} ${compName}发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。`,
  };
  const causeByLevel = {
    初级: '密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。',
    中级: '长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。',
    高级: '极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。',
  };
  return {
    id: r['故障编号'],
    code: r['故障编号'],
    engineId: r['所属设备编号'],
    systemId: r['所属系统编号'],
    componentId: r['所属部件编号'],
    faultName: r['故障类型'],
    faultLevel: level,
    symptomSummary: symptomByLevel[level] || r['故障类型'],
    possibleCauses: causeByLevel[level] || '待进一步拆检诊断确认',
    troubleshootingSteps: r['标准化修理步骤'],
    estimatedHours: estHours,
    spareParts,
  };
});

// 15名人员精确映射至3类 RBAC 角色（保留原岗位、技能等级与专项认证）
const ROLE_MAP = {
  'ST-01': { role: 'admin', roleLabel: '系统管理员', dept: '远洋动力运维总控' },
  'ST-02': { role: 'supervisor', roleLabel: '维修主管', dept: '机务机电维修部' },
  'ST-05': { role: 'supervisor', roleLabel: '维修主管', dept: '机务燃油维修部' },
  'ST-03': { role: 'technician', roleLabel: '维修人员', dept: '增压与主机重修班' },
  'ST-04': { role: 'technician', roleLabel: '维修人员', dept: '二冲程主机大修班' },
};

const personnel = rawStaff.map((r, idx) => {
  const empNo = r['工号'];
  const mapped = ROLE_MAP[empNo] || {
    role: 'technician',
    roleLabel: '维修人员',
    dept:
      r['技能等级'] === '中级' ? '主机专业检修班组' : '轮机常规巡检班组',
  };
  return {
    id: empNo,
    employeeNo: empNo,
    name: r['姓名'],
    role: mapped.role,
    roleLabel: mapped.roleLabel,
    jobTitle: r['角色'],
    skillLevel: r['技能等级'],
    department: mapped.dept,
    phone: `138-0511-${String(8001 + idx).padStart(4, '0')}`,
    specialty: `${r['专项认证']}（可处理：${r['可处理故障等级']}）`,
    active: true,
  };
});

const engByName = new Map(engines.map((e) => [e.name, e]));
const staffByName = new Map(personnel.map((p) => [p.name, p]));

// 已验收/已复盘工单的精准工时与满意度（合计 42.0h / 7 = 6.0h，满意度 34 / 7 = 4.9）
const ACCEPTED_METRICS = {
  'WO-2026-1122-014': { hours: 6.0, score: 5, note: '增压器负荷试车振动与扫气压力全部恢复标定值，验收通过。' },
  'WO-2026-1121-013': { hours: 2.0, score: 5, note: '进气阀更换密封件后试压无渗漏，单缸爆压均衡，验收通过。' },
  'WO-2026-1121-012': { hours: 3.5, score: 4, note: '机油滤器清洗换芯后压差恢复正常区间，验收合格。' },
  'WO-2026-1120-011': { hours: 2.5, score: 5, note: '【已验收·已复盘归档】喷油器密封垫片更换并复压试车通过，已完成根因复盘。', reviewed: true },
  'WO-2026-1120-010': { hours: 10.0, score: 5, note: '【已验收·已复盘归档】中冷器解体更换总成后75%/100%负荷扫气温降达标，已完成复盘归档。', reviewed: true },
  'WO-2026-1119-009': { hours: 3.0, score: 5, note: '【已验收·已复盘归档】活塞组件密封检修复装，系泊试车无窜气渗漏，已完成复盘归档。', reviewed: true },
  'WO-2026-1119-008': { hours: 15.0, score: 5, note: '气缸套吊缸更换与磨合试车指标优良，船方高度满意，验收闭环。' },
};

const TEST_HOURS = {
  'WO-2026-1123-017': 5.0,
  'WO-2026-1123-016': 2.5,
  'WO-2026-1122-015': 11.0,
};

function addHoursStr(ts, h) {
  const d = new Date(ts.replace(' ', 'T') + ':00');
  if (Number.isNaN(d.getTime())) return ts;
  d.setMinutes(d.getMinutes() + Math.round(h * 60));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

const workOrders = rawWo.map((r, idx) => {
  const orderNo = r['工单编号'];
  const createdAt = r['创建时间'];
  const eng = engByName.get(r['整机型号']) || engines[0];
  const sys =
    systems.find((s) => s.engineId === eng.id && s.name === r['所属系统']) ||
    systems.find((s) => s.engineId === eng.id);
  const cmp =
    components.find((c) => c.systemId === sys.id && c.name === r['二级部件']) ||
    components.find((c) => c.systemId === sys.id);
  const flt =
    faults.find((f) => f.componentId === cmp.id && f.faultName === r['故障类型']) ||
    faults.find((f) => f.componentId === cmp.id);

  const rawStatus = r['工单状态'];
  const isReviewed = rawStatus === '已复盘';
  const status = isReviewed ? '已验收' : rawStatus;

  const reporter = staffByName.get(r['报修人']);
  const assignee =
    r['处理人'] && r['处理人'] !== '待派单'
      ? staffByName.get(r['处理人'])
      : undefined;

  const priority =
    flt.faultLevel === '高级'
      ? '特急'
      : flt.faultLevel === '中级'
        ? '紧急'
        : '一般';

  const spareText = flt.spareParts
    .map((p) => `${p.partName}(${p.partCode})×${p.quantity}${p.unit}`)
    .join('；');

  const logs = [
    {
      id: `LOG-${idx + 1}-1`,
      timestamp: createdAt,
      fromStatus: '新建',
      toStatus: '待派单',
      operatorId: reporter?.id || 'ST-01',
      operatorName: r['报修人'],
      operatorRole: reporter?.jobTitle || '现场巡检员',
      actionLabel: '创建维修工单',
      comment: `巡检发现 ${eng.name}（${eng.vesselName}）${cmp.name} 存在「${flt.faultName}」，已自动匹配【${flt.faultLevel}】故障等级及备件提示。`,
    },
  ];

  let updatedAt = createdAt;
  let dispatchedAt;
  let startedAt;
  let submittedForTestAt;
  let acceptedAt;
  let repairRecord;
  let repairHours;
  let satisfactionScore;
  let acceptanceComment;
  let rollbackCount = 0;
  let lastRollbackReason;

  if (status !== '待派单' && assignee) {
    dispatchedAt = addHoursStr(createdAt, 0.5);
    updatedAt = dispatchedAt;
    logs.push({
      id: `LOG-${idx + 1}-2`,
      timestamp: dispatchedAt,
      fromStatus: '待派单',
      toStatus: '已派单',
      operatorId: 'ST-02',
      operatorName: '李工',
      operatorRole: '维修主管',
      actionLabel: '按等级派工',
      comment: `按故障等级规则指派给【${assignee.name}（${assignee.skillLevel}·${assignee.jobTitle}）】承修。`,
    });
  }

  if (['维修中', '试车中', '已验收'].includes(status) && assignee) {
    startedAt = addHoursStr(createdAt, 1.5);
    updatedAt = startedAt;
    logs.push({
      id: `LOG-${idx + 1}-3`,
      timestamp: startedAt,
      fromStatus: '已派单',
      toStatus: '维修中',
      operatorId: assignee.id,
      operatorName: assignee.name,
      operatorRole: assignee.roleLabel,
      actionLabel: '接单开工',
      comment: `已抵达 ${eng.vesselName} 机舱并按标准工艺开始「${flt.faultName}」拆检作业。`,
    });
    repairRecord = `已按标准工艺执行：${flt.troubleshootingSteps}`;
  }

  // 为 WO-2026-1124-018（MTU 顺序涡轮增压器卡滞/失效）注入真实试车不通过回退重修记录，便于直观演示 F5
  if (orderNo === 'WO-2026-1124-018' && assignee) {
    const tSubmit = addHoursStr(createdAt, 8);
    const tBack = addHoursStr(createdAt, 10.5);
    updatedAt = tBack;
    rollbackCount = 1;
    lastRollbackReason =
      '高负荷切换两级顺序增压试车时出现轻微喘振、增压压力波动超 8%，判定试车不通过，退回维修中复查切换阀执行器并重新动平衡。';
    logs.push(
      {
        id: `LOG-${idx + 1}-4`,
        timestamp: tSubmit,
        fromStatus: '维修中',
        toStatus: '试车中',
        operatorId: assignee.id,
        operatorName: assignee.name,
        operatorRole: assignee.roleLabel,
        actionLabel: '完工提请试车',
        comment: '首次完成顺序增压器拆解清理与换件，申请系泊带载试车。',
      },
      {
        id: `LOG-${idx + 1}-5`,
        timestamp: tBack,
        fromStatus: '试车中',
        toStatus: '维修中',
        operatorId: 'ST-02',
        operatorName: '李工',
        operatorRole: '维修主管',
        actionLabel: '试车不通过回退',
        comment: lastRollbackReason,
        isRollback: true,
      }
    );
  }

  if (['试车中', '已验收'].includes(status) && assignee) {
    const hrs =
      ACCEPTED_METRICS[orderNo]?.hours || TEST_HOURS[orderNo] || flt.estimatedHours;
    submittedForTestAt = addHoursStr(createdAt, hrs + 2);
    updatedAt = submittedForTestAt;
    repairHours = hrs;
    logs.push({
      id: `LOG-${idx + 1}-4`,
      timestamp: submittedForTestAt,
      fromStatus: '维修中',
      toStatus: '试车中',
      operatorId: assignee.id,
      operatorName: assignee.name,
      operatorRole: assignee.roleLabel,
      actionLabel: '完工提请试车',
      comment: `维修与换件复装完毕，申报实际工时 ${hrs} 小时，提请主管主持试车验收。`,
    });
  }

  if (status === '已验收') {
    const metric = ACCEPTED_METRICS[orderNo] || {
      hours: flt.estimatedHours,
      score: 5,
      note: '试车各项参数达标，准予验收闭环。',
    };
    acceptedAt = addHoursStr(submittedForTestAt || createdAt, 2);
    updatedAt = acceptedAt;
    repairHours = metric.hours;
    satisfactionScore = metric.score;
    acceptanceComment = metric.note;
    logs.push({
      id: `LOG-${idx + 1}-5`,
      timestamp: acceptedAt,
      fromStatus: '试车中',
      toStatus: '已验收',
      operatorId: 'ST-02',
      operatorName: '李工',
      operatorRole: '维修主管',
      actionLabel: isReviewed ? '试车验收通过（已复盘）' : '试车验收通过',
      comment: `${metric.note}（核定工时 ${metric.hours}h，客户满意度 ${metric.score} 分）`,
    });
  }

  return {
    id: orderNo,
    orderNo,
    engineId: eng.id,
    systemId: sys.id,
    componentId: cmp.id,
    faultId: flt.id,
    faultLevel: flt.faultLevel,
    sparePartsHint: spareText,
    spareParts: flt.spareParts,
    faultDescription: `${eng.vesselName} ${eng.name} 的 ${sys.name}—${cmp.name} 发生「${flt.faultName}」。${flt.symptomSummary}`,
    priority,
    reportedBy: `${eng.vesselName} · ${r['报修人']}`,
    planCompleteTime: addHoursStr(createdAt, flt.faultLevel === '高级' ? 24 : 48),
    status,
    createdAt,
    updatedAt,
    ...(assignee
      ? {
          assigneeId: assignee.id,
          assigneeName: assignee.name,
          assigneeSkillLevel: assignee.skillLevel,
        }
      : {}),
    ...(dispatchedAt ? { dispatchedAt } : {}),
    ...(startedAt ? { startedAt } : {}),
    ...(submittedForTestAt ? { submittedForTestAt } : {}),
    ...(acceptedAt ? { acceptedAt } : {}),
    ...(repairRecord ? { repairRecord } : {}),
    ...(repairHours !== undefined ? { repairHours } : {}),
    ...(satisfactionScore !== undefined ? { satisfactionScore } : {}),
    ...(acceptanceComment ? { acceptanceComment } : {}),
    ...(isReviewed ? { reviewed: true } : {}),
    rollbackCount,
    ...(lastRollbackReason ? { lastRollbackReason } : {}),
    logs,
  };
});

const output = `import type {
  EngineModel,
  EquipmentSystem,
  EquipmentComponent,
  SparePartCatalogItem,
  FaultDefinition,
  Personnel,
  WorkOrder,
} from '../types';

/**
 * 权威业务种子数据（完整融合自 船用柴油机三型机标准化种子库）：
 * - 3 型整机台账：MAN B&W 6G60ME-C9.2 / Wärtsilä 6L46F / MTU 20V 4000 M93L
 * - 18 个一级系统、36 个二级部件、15 种船用备件库存台账
 * - 108 条标准故障知识库（每部件覆盖 初级/中级/高级 3 级标准故障与 SOP）
 * - 15 名运维人员（映射到 3 类 RBAC 角色 + 高/中/初三级派工资质）
 * - 20 条全流程演示工单（覆盖 待派单/已派单/维修中/试车回退重修/试车中/已验收/已复盘归档）
 */

export const SEED_ENGINES: EngineModel[] = ${JSON.stringify(engines, null, 2)};

export const SEED_SYSTEMS: EquipmentSystem[] = ${JSON.stringify(systems, null, 2)};

export const SEED_COMPONENTS: EquipmentComponent[] = ${JSON.stringify(components, null, 2)};

export const SEED_SPARE_CATALOG: SparePartCatalogItem[] = ${JSON.stringify(spareCatalog, null, 2)};

export const SEED_FAULTS: FaultDefinition[] = ${JSON.stringify(faults, null, 2)};

export const SEED_PERSONNEL: Personnel[] = ${JSON.stringify(personnel, null, 2)};

export const SEED_WORK_ORDERS: WorkOrder[] = ${JSON.stringify(workOrders, null, 2)};
`;

fs.writeFileSync(TARGET_TS, output, 'utf8');
console.log(
  `✓ 已从桌面种子 CSV 生成 src/data/seedData.ts：` +
    `${engines.length}整机 / ${systems.length}系统 / ${components.length}部件 / ` +
    `${spareCatalog.length}备件库存 / ${faults.length}故障库 / ${personnel.length}人员 / ${workOrders.length}工单`
);
