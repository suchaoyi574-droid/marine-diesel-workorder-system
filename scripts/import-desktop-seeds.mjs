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
    nextOverhaulHours: 18800,
    lastOverhaulDate: '2026-03-10',
    nextMaintenanceDate: '2027-01-15',
    description:
      'MAN Energy Solutions 低速二冲程电控共轨主柴油机，采用超长冲程与 ME-C 液压排气阀驱动技术，距下次吊缸大修剩余不足 200 小时，需重点关注。',
  },
  'EQ-W46-002': {
    cylinders: '6缸 直列中速四冲程',
    cabinLocation: '远洋轮 A · 辅机/推进机舱右位',
    serialNo: 'SN-WAR-6L46F-202205',
    commissionDate: '2022-06-20',
    nextOverhaulHours: 13000,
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
    nextOverhaulHours: 7100,
    lastOverhaulDate: '2026-08-12',
    nextMaintenanceDate: '2027-03-10',
    description:
      'MTU 4000 系列高速大功率船用推进主机，配置 >2000 bar 高压共轨喷射与两级顺序涡轮增压系统，距 7100h 预防性维保剩余 160 小时。',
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
    nextOverhaulHours: extra.nextOverhaulHours || Number(r['累计运行小时(h)']) + 1000,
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

function findMatchingSpare(engineName, componentName, faultLevel, compCode) {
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

  const cleanCompBase = componentName.replace(/(组件|单元)$/, '');
  const fallbackPartName =
    faultLevel === '高级'
      ? `${cleanCompBase}总成`
      : componentName.endsWith('组件')
        ? `${cleanCompBase}维修包`
        : `${componentName}维修组件`;
  const traceableCode = compCode
    ? `SP-EXT-${compCode}`
    : `SP-EXT-${engineName.slice(0, 3).toUpperCase()}`;

  return [
    {
      partCode: traceableCode,
      partName: fallbackPartName,
      spec: `${engineName} 专用标准件（需核实备件库编码）`,
      quantity: 1,
      unit: '套',
      stockStatus: '待核实',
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
  const matched = findMatchingSpare(
    eng?.name || '',
    r['部件名称'],
    '中级',
    r['部件编号']
  );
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

const REALISTIC_FAULT_PROFILES = {
  气缸盖: {
    初级: { name: '气缸盖密封垫微渗', symptom: '缸盖与缸套结合面局部密封微渗或示功阀座轻微漏气，需紧固或换垫。', cause: '密封铜垫老化压溃或缸盖螺栓预紧力不均。' },
    中级: { name: '气缸盖冷却水腔结垢与热负荷偏高', symptom: '单缸冷却水出口温差偏大，缸盖火力面热负荷升高。', cause: '淡水冷却水腔水垢沉积或节流孔轻微堵塞。' },
    高级: { name: '气缸盖火力面裂纹或冷却水串漏', symptom: '排气持续冒白烟、膨胀水箱液位下降或水压试验保压失败，存在停机风险。', cause: '长期交变热疲劳、缺水过热或急冷热冲击导致火力面裂纹。' },
  },
  气缸套: {
    初级: { name: '气缸套水封橡胶圈微渗', symptom: '气缸套下部检漏孔出现微量冷却水滴渗。', cause: 'O型水封橡胶圈老化硬化或装配压缩量不足。' },
    中级: { name: '气缸套异常磨损与水侧穴蚀', symptom: '吊缸测量缸径椭圆度/圆柱度逼近极限，水侧可见点状穴蚀坑。', cause: '高硫油低温酸腐蚀、冷却水缓蚀剂不足或配缸间隙偏大。' },
    高级: { name: '气缸套拉缸擦伤或纵向裂纹', symptom: '曲轴箱油雾浓度报警、扫气箱高温冒烟，镜检可见严重纵向拉伤或裂纹。', cause: '气缸注油中断、冷却失效或断环顶死引起油膜破裂金属熔着。' },
  },
  活塞组件: {
    初级: { name: '活塞环轻微窜气渗油', symptom: '扫气箱残油增多、单缸压缩压力 Pc 轻度偏低。', cause: '活塞环积碳轻度粘滞或刮油环张力衰减。' },
    中级: { name: '活塞环磨损超限与积碳胶结', symptom: '扫气口检查发现活塞环槽积碳胶结、端隙/天地间隙超标。', cause: '低负荷燃烧不良结焦或气缸油注油率失调。' },
    高级: { name: '活塞顶烧蚀或活塞环折断拉缸', symptom: '单缸爆压骤降、曲轴箱窜气剧增伴异响，须立即吊缸大修。', cause: '喷油器严重滴油局部过热烧蚀或冷态端隙过小热膨胀断环。' },
  },
  连杆轴承: {
    初级: { name: '连杆轴承油温偏高与微弱异响', symptom: '单缸曲柄销回油温度较均温偏高 4~6°C，曲轴箱听诊轻微杂音。', cause: '滑油黏度偏低或油道局部轻微杂质。' },
    中级: { name: '连杆轴瓦磨损间隙超标', symptom: '压铅/塞尺实测连杆大端径向间隙超限，滑油压力小幅回落。', cause: '长期高负荷交变冲击导致巴氏合金层疲劳剥落。' },
    高级: { name: '连杆轴承烧瓦或抱轴风险', symptom: '曲轴箱 OMD 油雾报警、滤器检出合金碎屑、金属焦糊味，须立即停机。', cause: '滑油失压中断、油质乳化进水或轴瓦过盈量不足走外圆。' },
  },
  主轴承: {
    初级: { name: '主轴承回油温升与间隙偏大', symptom: '个别主轴承测温点缓慢上升，主滑油压略降。', cause: '滑油冷却不足或局部润滑分配不均。' },
    中级: { name: '主轴瓦磨损不均与曲轴臂距差超限', symptom: '臂距仪实测垂直方向臂距差超标，反映主轴承存在不均匀下沉。', cause: '长期轴承偏磨或机座基础螺栓松动变形。' },
    高级: { name: '主轴承烧瓦或曲轴轴颈拉伤', symptom: '油雾报警联动降速、曲轴箱沉闷敲击声，存在曲轴抱死断裂风险。', cause: '润滑油膜彻底破坏、滑油杂质拉伤或严重超载。' },
  },
  进气阀: {
    初级: { name: '进气阀间隙偏移与轻微漏气', symptom: '配气机构轻微敲击声，进气阀冷态间隙偏离说明书标准。', cause: '摇臂调节螺钉松动或气阀锥面轻度磨损。' },
    中级: { name: '进气阀密封锥面磨损积碳', symptom: '进气支管反窜温升，单缸压缩压力 Pc 偏低。', cause: '进气含油雾积碳垫伤密封带或旋转器失效。' },
    高级: { name: '进气阀卡滞或阀杆断裂', symptom: '单缸不发火伴剧烈金属撞击声，存在气阀落缸打坏活塞顶风险。', cause: '阀导套磨损咬死、弹簧折断或热疲劳断裂。' },
  },
  排气阀: {
    初级: { name: '排气阀密封面轻微漏气', symptom: '单缸排温偏高 15~25°C，示功图膨胀段轻微下垂。', cause: '密封锥面轻度积碳或液压驱动行程微偏。' },
    中级: { name: '排气阀锥面烧蚀与排温异常偏高', symptom: '单缸排温持续高报、燃烧效率下降，需拆阀研磨或换阀座。', cause: '重油钒钠高温腐蚀烧穿密封锥面或阀转子停转。' },
    高级: { name: '排气阀卡滞不落座或空气弹簧失效', symptom: '单缸严重失压报警、排气倒灌，须高级工程师紧急解体更换。', cause: '空气弹簧漏气失压、阀杆结焦卡死或液压驱动失效。' },
  },
  液压驱动单元: {
    初级: { name: '液压驱动单元接头微渗', symptom: '伺服油高压接头或回油端盖轻微渗油。', cause: 'O型密封圈老化或管接头紧固扭矩衰减。' },
    中级: { name: '液压驱动比例阀响应迟滞', symptom: 'CCU 报伺服油压波动或排气阀/喷油正时响应滞后。', cause: '伺服油清洁度下降导致比例阀芯轻微卡阻磨损。' },
    高级: { name: '液压伺服驱动单元失压或卡滞失效', symptom: '单缸液压驱动报错停缸或伺服油母管失压降负荷。', cause: 'ELFI/FIVA 阀芯咬死、电磁线圈烧毁或蓄能器皮囊破裂。' },
  },
  喷油器: {
    初级: { name: '喷油器密封垫微渗或轻微滴油', symptom: '喷油器座回油增多或排气略带黑烟，需校验启阀压力。', cause: '密封铜垫老化或针阀体密封锥面轻度磨损。' },
    中级: { name: '喷油器喷孔结碳与雾化不良', symptom: '单缸排温升高、冒黑烟、燃油耗率上升，试验台雾化呈偏斜油束。', cause: '重油预热温度不当结碳或弹簧疲劳致启阀压力下降。' },
    高级: { name: '喷油器针阀卡滞或限流阀截断失效', symptom: '单缸剧烈敲缸/爆压异常或限流阀触发单缸断油失火。', cause: '燃油含水/颗粒拉伤精密偶件导致针阀咬死或电磁阀失效。' },
  },
  喷油泵: {
    初级: { name: '喷油泵法兰密封渗油', symptom: '泵体高压接头或法兰底面出现轻微燃油渗漏。', cause: '高压油管锥面压痕或密封垫老化。' },
    中级: { name: '喷油泵柱塞偶件磨损压力衰减', symptom: '单缸爆发压力 Pmax 偏低、供油量不均，负荷平衡偏差增大。', cause: '燃油磨粒磨损柱塞偶件或出油阀密封不严回漏。' },
    高级: { name: '喷油泵柱塞卡滞或油门齿条咬死', symptom: '调速器拉杆卡阻、主机游车或单缸完全停油失火。', cause: '燃油杂质/水分腐蚀精密柱塞副或弹簧折断。' },
  },
  高压油泵: {
    初级: { name: '高压油泵低压端接头微渗', symptom: '高压共轨供油泵低压进回油口轻微渗油。', cause: '密封垫圈老化或卡箍松动。' },
    中级: { name: '高压油泵泵效衰减轨压波动', symptom: '高负荷下实际共轨压力低于目标设定曲线，ECU 报轨压偏差。', cause: '高压柱塞偶件磨损或比例调压阀（PRV）内漏。' },
    高级: { name: '高压油泵失压或内部精密副抱死', symptom: '起动轨压无法建立导致无法着车或运行中轨压骤降停机。', cause: '预润滑不足干磨损伤、燃油含水锈蚀或驱动联轴节损坏。' },
  },
  机油泵: {
    初级: { name: '机油泵轴封渗油与调压微偏', symptom: '泵体机械密封处轻微渗油，滑油出口压略有波动。', cause: '机械密封动静环磨损或安全调压阀弹簧疲劳。' },
    中级: { name: '机油泵齿轮磨损泵效下降', symptom: '热机工况下主滑油压力偏低，需频繁调高调压阀。', cause: '齿轮/转子端面与泵壳磨损间隙增大导致内泄加剧。' },
    高级: { name: '机油泵失压或传动失效', symptom: '主滑油低压报警触发主机自动降速/紧急停车，须切换备用电动泵抢修。', cause: '传动花键/齿轮断裂、泵轴咬死或吸入滤网彻底堵塞。' },
  },
  机油滤器: {
    初级: { name: '机油滤器压差偏高与端盖微渗', symptom: '双联滤器压差指示接近报警值，顶盖密封圈微渗。', cause: '滤芯拦截油泥增多或顶盖 O 型圈压扁。' },
    中级: { name: '双联机油滤器脏堵旁通开启', symptom: '滤器压差高报、自动反冲洗频繁动作，滑油洁净度下降。', cause: '滑油劣化油泥积聚或反冲洗驱动机构动作迟缓。' },
    高级: { name: '机油滤器滤网破损导致油道污染', symptom: '拆检发现滤芯破损变形且下游检测出金属颗粒，须彻底清油换芯。', cause: '长期高压差冲击击穿滤网或劣质滤芯骨架坍塌。' },
  },
  涡轮增压器: {
    初级: { name: '涡轮增压器进气滤网脏堵压降', symptom: '压气机进口真空度偏大、扫气压力小幅下降。', cause: '机舱油雾灰尘附着消音滤网。' },
    中级: { name: '涡轮叶轮积垢与增压效率下降', symptom: '相同负荷下增压器转速偏低、全机排温普遍上升 15~25°C。', cause: '压气机油垢或涡轮喷嘴环重油硫酸盐结垢。' },
    高级: { name: '涡轮增压器剧烈喘振或转子轴承卡滞', symptom: '增压器发出剧烈“呼哧”喘振异响与高频振动，扫气压剧烈波动。', cause: '流道严重堵塞、喷嘴环异物击伤或转子止推/径向轴承烧损。' },
  },
  顺序涡轮增压器: {
    初级: { name: '顺序增压气控管路微漏与压差偏高', symptom: '进气滤网压降略升，气控电磁阀接头轻微漏气。', cause: '气控接头密封老化或进气滤棉积灰。' },
    中级: { name: '顺序增压切入滞后与叶轮积垢', symptom: '中高负荷加速响应变慢、单侧排温略升，叶轮可见油泥积碳。', cause: '长期低负荷运行积碳或切换翻板动作迟缓。' },
    高级: { name: '顺序增压切换翻板卡滞或副增压器失效', symptom: '中高负荷切换两级增压时动力受限、排温骤升冒黑烟，ADEC 报切换故障。', cause: '废气切换翻板高温卡死、气动执行器失效或副增压器转子抱死。' },
  },
  空冷器: {
    初级: { name: '空冷器端盖密封垫渗水', symptom: '空冷器海水/淡水端盖结合面局部滴渗，疏水口偶见潮湿。', cause: '橡胶密封垫老化或端盖螺栓受力不均。' },
    中级: { name: '空冷器空气侧脏堵压差升高', symptom: '空气侧压差超标、扫气温度升高 8~12°C，主机油耗上升。', cause: '压气机带油与灰尘在散热翅片表面结垢堵塞。' },
    高级: { name: '空冷器换热管束穿孔串水失效', symptom: '扫气箱疏水口持续大量排水、燃烧室进水风险剧增，须停机封堵或换芯。', cause: '海水腐蚀、电化学点蚀或振动磨穿冷却管束。' },
  },
  中冷器: {
    初级: { name: '中冷器端盖与水管接头微渗', symptom: '中冷器冷却水接口或端盖密封处轻微渗漏。', cause: '密封圈热老化或管箍松动。' },
    中级: { name: '中冷器芯体脏堵结垢温降不足', symptom: '增压后进气温度偏高、热负荷增大，需化学清洗芯体。', cause: '空气侧油泥结垢或水侧水垢降低传热系数。' },
    高级: { name: '中冷器冷却芯体穿孔串液失效', symptom: '进气歧管进水、排气冒白烟且膨胀水箱失水，须解体更换中冷器总成。', cause: '热交变疲劳开裂或冷却液防蚀失效引起芯体穿孔。' },
  },
};

const faults = rawFault.map((r) => {
  const eng = engineById.get(r['所属设备编号']);
  const cmp = compById.get(r['所属部件编号']);
  const level = r['难度等级'];
  const compName = cmp?.name || r['所属部件编号'];
  const estHours = level === '初级' ? 2.5 : level === '中级' ? 5.0 : 10.0;
  const spareParts = findMatchingSpare(
    eng?.name || '',
    compName,
    level,
    cmp?.code || r['所属部件编号']
  );
  const profile = REALISTIC_FAULT_PROFILES[compName]?.[level];
  const faultName = profile?.name || r['故障类型'];
  const symptomSummary = profile
    ? `${eng?.name} ${compName}：${profile.symptom}`
    : `${eng?.name} ${compName}发生「${faultName}」，请按标准 SOP 排查处置。`;
  const possibleCauses =
    profile?.cause || '长期交变热负荷磨损、密封老化或润滑异常。';

  return {
    id: r['故障编号'],
    code: r['故障编号'],
    engineId: r['所属设备编号'],
    systemId: r['所属系统编号'],
    componentId: r['所属部件编号'],
    faultName,
    faultLevel: level,
    symptomSummary,
    possibleCauses,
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

const STANDARD_LOTO_ITEMS = [
  '盘车机已合上并完成挂牌上锁（LOTO）',
  '起动空气主阀已关闭并彻底泄放残压',
  '燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压',
];

function inferCylinderUnit(eng, sys, cmp, idx) {
  if (cmp.name.includes('增压器')) return `T/C #${(idx % 2) + 1} 增压器`;
  if (cmp.name.includes('空冷器') || cmp.name.includes('中冷器'))
    return `空冷器 #${(idx % 2) + 1}`;
  if (sys.name === '润滑系统') return '主滑油管系单元';
  if (eng.name.includes('20V')) {
    const bank = idx % 2 === 0 ? 'A' : 'B';
    return `${bank}${(idx % 10) + 1} 缸`;
  }
  return `#${(idx % 6) + 1} 缸`;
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
  const rawFaultText = r['故障类型'] || '';
  const inferredLevel = /卡滞|失效|裂纹|烧瓦|拉缸|穿孔/.test(rawFaultText)
    ? '高级'
    : /磨损|性能|脏堵|积垢|烧蚀/.test(rawFaultText)
      ? '中级'
      : '初级';
  const flt =
    faults.find((f) => f.componentId === cmp.id && f.faultName === rawFaultText) ||
    faults.find((f) => f.componentId === cmp.id && f.faultLevel === inferredLevel) ||
    faults.find((f) => f.componentId === cmp.id);
  const cylinderUnit = inferCylinderUnit(eng, sys, cmp, idx);
  const engineRunningHours = Math.max(100, (eng.runningHours || 8000) - (20 - idx) * 8);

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
  let lotoChecklist;
  let trialMetrics;
  let acceptedBySignature;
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
    lotoChecklist = [...STANDARD_LOTO_ITEMS];
    logs.push({
      id: `LOG-${idx + 1}-3`,
      timestamp: startedAt,
      fromStatus: '已派单',
      toStatus: '维修中',
      operatorId: assignee.id,
      operatorName: assignee.name,
      operatorRole: assignee.roleLabel,
      actionLabel: '接单开工（LOTO 已核验）',
      comment: `已完成 3 项 LOTO 挂牌隔离安全确认，抵达 ${eng.vesselName} 机舱对 ${cylinderUnit} 开始「${flt.faultName}」拆检作业。`,
    });
    repairRecord = `已按标准工艺对 ${cylinderUnit} 执行：${flt.troubleshootingSteps}`;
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
    // 严格遵守职责分离：承修人若为李工，则由陈工（轮机长）签字验收
    const acceptor =
      assignee?.id === 'ST-02'
        ? { id: 'ST-01', name: '陈工', role: '系统管理员', title: '轮机长 (C/E)' }
        : { id: 'ST-02', name: '李工', role: '维修主管', title: '机务主管 (2/E)' };
    acceptedBySignature = `${acceptor.name} · ${acceptor.title}（${acceptedAt} 电子签验）`;
    trialMetrics = {
      exhaustTempC: eng.name.includes('6G60') ? 342 : eng.name.includes('6L46') ? 385 : 430,
      pmaxBar: eng.name.includes('6G60') ? 168 : eng.name.includes('6L46') ? 195 : 182,
      pcompBar: eng.name.includes('6G60') ? 132 : eng.name.includes('6L46') ? 148 : 138,
      scavengePressureBar: eng.name.includes('6G60') ? 2.65 : 2.95,
      lubeOilPressureBar: 4.2,
      lubeOilTempC: 54,
    };
    logs.push({
      id: `LOG-${idx + 1}-5`,
      timestamp: acceptedAt,
      fromStatus: '试车中',
      toStatus: '已验收',
      operatorId: acceptor.id,
      operatorName: acceptor.name,
      operatorRole: acceptor.role,
      actionLabel: isReviewed ? '试车验收通过（已复盘）' : '试车验收通过',
      comment: `${metric.note}（核定工时 ${metric.hours}h，客户满意度 ${metric.score} 分，签验：${acceptor.name}）`,
    });
  }

  return {
    id: orderNo,
    orderNo,
    engineId: eng.id,
    systemId: sys.id,
    componentId: cmp.id,
    cylinderUnit,
    engineRunningHours,
    faultId: flt.id,
    faultLevel: flt.faultLevel,
    sparePartsHint: spareText,
    spareParts: flt.spareParts,
    faultDescription: `${eng.vesselName} ${eng.name}（${cylinderUnit}，RH ${engineRunningHours}h）的 ${sys.name}—${cmp.name} 发生「${flt.faultName}」。${flt.symptomSummary}`,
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
    ...(lotoChecklist ? { lotoChecklist } : {}),
    ...(submittedForTestAt ? { submittedForTestAt } : {}),
    ...(acceptedAt ? { acceptedAt } : {}),
    ...(repairRecord ? { repairRecord } : {}),
    ...(repairHours !== undefined ? { repairHours } : {}),
    ...(trialMetrics ? { trialMetrics } : {}),
    ...(acceptedBySignature ? { acceptedBySignature } : {}),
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
