import type {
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

export const SEED_ENGINES: EngineModel[] = [
  {
    "id": "EQ-G60-001",
    "code": "EQ-G60-001",
    "name": "MAN B&W 6G60ME-C9.2",
    "modelSeries": "低速二冲程",
    "powerKw": 11850,
    "ratedRpm": 89,
    "cylinders": "6缸 直列低速二冲程",
    "boreStrokeMm": "600 mm × 超长冲程",
    "vesselName": "远洋轮 A",
    "cabinLocation": "远洋轮 A · 主推进机舱中心位",
    "serialNo": "SN-MAN-6G60-202108",
    "manufacturer": "MAN Energy Solutions",
    "commissionDate": "2021-09-15",
    "runningHours": 18620,
    "nextOverhaulHours": 18800,
    "lastOverhaulDate": "2026-03-10",
    "nextMaintenanceDate": "2027-01-15",
    "status": "维护中",
    "description": "MAN Energy Solutions 低速二冲程电控共轨主柴油机，采用超长冲程与 ME-C 液压排气阀驱动技术，距下次吊缸大修剩余不足 200 小时，需重点关注。"
  },
  {
    "id": "EQ-W46-002",
    "code": "EQ-W46-002",
    "name": "Wärtsilä 6L46F",
    "modelSeries": "中速四冲程",
    "powerKw": 7200,
    "ratedRpm": 600,
    "cylinders": "6缸 直列中速四冲程",
    "boreStrokeMm": "460 mm × 580 mm",
    "vesselName": "远洋轮 A",
    "cabinLocation": "远洋轮 A · 辅机/推进机舱右位",
    "serialNo": "SN-WAR-6L46F-202205",
    "manufacturer": "Wärtsilä",
    "commissionDate": "2022-06-20",
    "runningHours": 12480,
    "nextOverhaulHours": 13000,
    "lastOverhaulDate": "2026-05-18",
    "nextMaintenanceDate": "2027-02-20",
    "status": "运行中",
    "description": "Wärtsilä 经典中速四冲程大功率船用柴油机，双柱塞喷油泵与高效率径流增压器组合，综合能效优异。"
  },
  {
    "id": "EQ-M40-003",
    "code": "EQ-M40-003",
    "name": "MTU 20V 4000 M93L",
    "modelSeries": "高速四冲程",
    "powerKw": 4300,
    "ratedRpm": 2100,
    "cylinders": "20缸 V型高速四冲程",
    "boreStrokeMm": "170 mm × 190 mm",
    "vesselName": "交通艇 B",
    "cabinLocation": "交通艇 B · 主推进机舱 1#位",
    "serialNo": "SN-MTU-20V4000-202402",
    "manufacturer": "MTU Friedrichshafen",
    "commissionDate": "2024-03-10",
    "runningHours": 6940,
    "nextOverhaulHours": 7100,
    "lastOverhaulDate": "2026-08-12",
    "nextMaintenanceDate": "2027-03-10",
    "status": "运行中",
    "description": "MTU 4000 系列高速大功率船用推进主机，配置 >2000 bar 高压共轨喷射与两级顺序涡轮增压系统，距 7100h 预防性维保剩余 160 小时。"
  }
];

export const SEED_SYSTEMS: EquipmentSystem[] = [
  {
    "id": "SYS-G60-01",
    "engineId": "EQ-G60-001",
    "code": "SYS-G60-01",
    "name": "机体与缸盖",
    "category": "机体与缸盖",
    "maintainerTeam": "主机本体班组",
    "inspectionCycleDays": 30,
    "status": "维护中",
    "specs": "气缸盖、气缸体、扫气箱与机架",
    "description": "所属整机 EQ-G60-001 的 机体与缸盖，核心组成：气缸盖、气缸体、扫气箱与机架。"
  },
  {
    "id": "SYS-G60-02",
    "engineId": "EQ-G60-001",
    "code": "SYS-G60-02",
    "name": "曲柄连杆",
    "category": "曲柄连杆",
    "maintainerTeam": "曲柄轴系班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "活塞组件、活塞杆、十字头、主轴承",
    "description": "所属整机 EQ-G60-001 的 曲柄连杆，核心组成：活塞组件、活塞杆、十字头、主轴承。"
  },
  {
    "id": "SYS-G60-03",
    "engineId": "EQ-G60-001",
    "code": "SYS-G60-03",
    "name": "配气机构",
    "category": "配气机构",
    "maintainerTeam": "配气阀件班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "排气阀、空气弹簧、液压驱动单元",
    "description": "所属整机 EQ-G60-001 的 配气机构，核心组成：排气阀、空气弹簧、液压驱动单元。"
  },
  {
    "id": "SYS-G60-04",
    "engineId": "EQ-G60-001",
    "code": "SYS-G60-04",
    "name": "燃油喷射",
    "category": "燃油喷射",
    "maintainerTeam": "燃油共轨班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "共轨喷油器、高压油泵、燃油共轨",
    "description": "所属整机 EQ-G60-001 的 燃油喷射，核心组成：共轨喷油器、高压油泵、燃油共轨。"
  },
  {
    "id": "SYS-G60-05",
    "engineId": "EQ-G60-001",
    "code": "SYS-G60-05",
    "name": "润滑系统",
    "category": "润滑系统",
    "maintainerTeam": "滑油管系班组",
    "inspectionCycleDays": 15,
    "status": "运行中",
    "specs": "机油泵、机油滤器、十字头润滑",
    "description": "所属整机 EQ-G60-001 的 润滑系统，核心组成：机油泵、机油滤器、十字头润滑。"
  },
  {
    "id": "SYS-G60-06",
    "engineId": "EQ-G60-001",
    "code": "SYS-G60-06",
    "name": "增压系统",
    "category": "增压系统",
    "maintainerTeam": "涡轮增压班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "涡轮增压器、空冷器、扫气压力",
    "description": "所属整机 EQ-G60-001 的 增压系统，核心组成：涡轮增压器、空冷器、扫气压力。"
  },
  {
    "id": "SYS-W46-01",
    "engineId": "EQ-W46-002",
    "code": "SYS-W46-01",
    "name": "机体与缸盖",
    "category": "机体与缸盖",
    "maintainerTeam": "主机本体班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "气缸盖、气缸套、机体",
    "description": "所属整机 EQ-W46-002 的 机体与缸盖，核心组成：气缸盖、气缸套、机体。"
  },
  {
    "id": "SYS-W46-02",
    "engineId": "EQ-W46-002",
    "code": "SYS-W46-02",
    "name": "曲柄连杆",
    "category": "曲柄连杆",
    "maintainerTeam": "曲柄轴系班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "活塞组件、连杆、主轴承",
    "description": "所属整机 EQ-W46-002 的 曲柄连杆，核心组成：活塞组件、连杆、主轴承。"
  },
  {
    "id": "SYS-W46-03",
    "engineId": "EQ-W46-002",
    "code": "SYS-W46-03",
    "name": "配气机构",
    "category": "配气机构",
    "maintainerTeam": "配气阀件班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "进气阀、排气阀、凸轮驱动",
    "description": "所属整机 EQ-W46-002 的 配气机构，核心组成：进气阀、排气阀、凸轮驱动。"
  },
  {
    "id": "SYS-W46-04",
    "engineId": "EQ-W46-002",
    "code": "SYS-W46-04",
    "name": "燃油喷射",
    "category": "燃油喷射",
    "maintainerTeam": "燃油共轨班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "双柱塞喷油泵、喷油器",
    "description": "所属整机 EQ-W46-002 的 燃油喷射，核心组成：双柱塞喷油泵、喷油器。"
  },
  {
    "id": "SYS-W46-05",
    "engineId": "EQ-W46-002",
    "code": "SYS-W46-05",
    "name": "润滑系统",
    "category": "润滑系统",
    "maintainerTeam": "滑油管系班组",
    "inspectionCycleDays": 15,
    "status": "运行中",
    "specs": "机油泵、机油滤器、机油冷却器",
    "description": "所属整机 EQ-W46-002 的 润滑系统，核心组成：机油泵、机油滤器、机油冷却器。"
  },
  {
    "id": "SYS-W46-06",
    "engineId": "EQ-W46-002",
    "code": "SYS-W46-06",
    "name": "增压系统",
    "category": "增压系统",
    "maintainerTeam": "涡轮增压班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "涡轮增压器、中冷器",
    "description": "所属整机 EQ-W46-002 的 增压系统，核心组成：涡轮增压器、中冷器。"
  },
  {
    "id": "SYS-M40-01",
    "engineId": "EQ-M40-003",
    "code": "SYS-M40-01",
    "name": "机体与缸盖",
    "category": "机体与缸盖",
    "maintainerTeam": "主机本体班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "V 型机体、气缸盖、气缸套",
    "description": "所属整机 EQ-M40-003 的 机体与缸盖，核心组成：V 型机体、气缸盖、气缸套。"
  },
  {
    "id": "SYS-M40-02",
    "engineId": "EQ-M40-003",
    "code": "SYS-M40-02",
    "name": "曲柄连杆",
    "category": "曲柄连杆",
    "maintainerTeam": "曲柄轴系班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "活塞组件、连杆、主轴承",
    "description": "所属整机 EQ-M40-003 的 曲柄连杆，核心组成：活塞组件、连杆、主轴承。"
  },
  {
    "id": "SYS-M40-03",
    "engineId": "EQ-M40-003",
    "code": "SYS-M40-03",
    "name": "配气机构",
    "category": "配气机构",
    "maintainerTeam": "配气阀件班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "进气阀、排气阀、气门驱动",
    "description": "所属整机 EQ-M40-003 的 配气机构，核心组成：进气阀、排气阀、气门驱动。"
  },
  {
    "id": "SYS-M40-04",
    "engineId": "EQ-M40-003",
    "code": "SYS-M40-04",
    "name": "燃油喷射",
    "category": "燃油喷射",
    "maintainerTeam": "燃油共轨班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "共轨喷油器、高压油泵",
    "description": "所属整机 EQ-M40-003 的 燃油喷射，核心组成：共轨喷油器、高压油泵。"
  },
  {
    "id": "SYS-M40-05",
    "engineId": "EQ-M40-003",
    "code": "SYS-M40-05",
    "name": "润滑系统",
    "category": "润滑系统",
    "maintainerTeam": "滑油管系班组",
    "inspectionCycleDays": 15,
    "status": "运行中",
    "specs": "机油泵、机油滤器、机油热交换器",
    "description": "所属整机 EQ-M40-003 的 润滑系统，核心组成：机油泵、机油滤器、机油热交换器。"
  },
  {
    "id": "SYS-M40-06",
    "engineId": "EQ-M40-003",
    "code": "SYS-M40-06",
    "name": "增压系统",
    "category": "增压系统",
    "maintainerTeam": "涡轮增压班组",
    "inspectionCycleDays": 30,
    "status": "运行中",
    "specs": "顺序涡轮增压器、中冷器",
    "description": "所属整机 EQ-M40-003 的 增压系统，核心组成：顺序涡轮增压器、中冷器。"
  }
];

export const SEED_COMPONENTS: EquipmentComponent[] = [
  {
    "id": "CP-G60-01",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "code": "CP-G60-01",
    "name": "气缸盖",
    "partNumber": "PN-CP-G60-01",
    "materialOrSpec": "铸铁缸盖，含排气阀座",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-003",
    "description": "铸铁缸盖，含排气阀座（单机配装数量：1）"
  },
  {
    "id": "CP-G60-02",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "code": "CP-G60-02",
    "name": "气缸套",
    "partNumber": "PN-CP-G60-02",
    "materialOrSpec": "镀铬缸套，超长冲程",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-G60-02",
    "description": "镀铬缸套，超长冲程（单机配装数量：1）"
  },
  {
    "id": "CP-G60-03",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "code": "CP-G60-03",
    "name": "活塞组件",
    "partNumber": "PN-CP-G60-03",
    "materialOrSpec": "活塞头+活塞裙+活塞环",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-004",
    "description": "活塞头+活塞裙+活塞环（单机配装数量：1）"
  },
  {
    "id": "CP-G60-04",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "code": "CP-G60-04",
    "name": "主轴承",
    "partNumber": "PN-CP-G60-04",
    "materialOrSpec": "薄壁轴瓦，十字头轴承",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-005",
    "description": "薄壁轴瓦，十字头轴承（单机配装数量：1）"
  },
  {
    "id": "CP-G60-05",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "code": "CP-G60-05",
    "name": "排气阀",
    "partNumber": "PN-CP-G60-05",
    "materialOrSpec": "空气弹簧式排气阀",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-002",
    "description": "空气弹簧式排气阀（单机配装数量：1）"
  },
  {
    "id": "CP-G60-06",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "code": "CP-G60-06",
    "name": "液压驱动单元",
    "partNumber": "PN-CP-G60-06",
    "materialOrSpec": "排气阀液压执行机构",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-G60-06",
    "description": "排气阀液压执行机构（单机配装数量：1）"
  },
  {
    "id": "CP-G60-07",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "code": "CP-G60-07",
    "name": "喷油器",
    "partNumber": "PN-CP-G60-07",
    "materialOrSpec": "共轨喷油器，ME-C 电控",
    "unitQuantity": 1,
    "serviceLifeHours": 6000,
    "currentHours": 620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-001",
    "description": "共轨喷油器，ME-C 电控（单机配装数量：1）"
  },
  {
    "id": "CP-G60-08",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "code": "CP-G60-08",
    "name": "高压油泵",
    "partNumber": "PN-CP-G60-08",
    "materialOrSpec": "共轨高压供油泵",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-G60-08",
    "description": "共轨高压供油泵（单机配装数量：1）"
  },
  {
    "id": "CP-G60-09",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "code": "CP-G60-09",
    "name": "机油泵",
    "partNumber": "PN-CP-G60-09",
    "materialOrSpec": "齿轮式主机油泵",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-G60-09",
    "description": "齿轮式主机油泵（单机配装数量：1）"
  },
  {
    "id": "CP-G60-10",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "code": "CP-G60-10",
    "name": "机油滤器",
    "partNumber": "PN-CP-G60-10",
    "materialOrSpec": "双联滑油滤器",
    "unitQuantity": 1,
    "serviceLifeHours": 2000,
    "currentHours": 620,
    "criticality": "重要",
    "status": "运行中",
    "recommendedSpareCode": "SP-014",
    "description": "双联滑油滤器（单机配装数量：1）"
  },
  {
    "id": "CP-G60-11",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "code": "CP-G60-11",
    "name": "涡轮增压器",
    "partNumber": "PN-CP-G60-11",
    "materialOrSpec": "轴流式增压器",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-G60-11",
    "description": "轴流式增压器（单机配装数量：1）"
  },
  {
    "id": "CP-G60-12",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "code": "CP-G60-12",
    "name": "空冷器",
    "partNumber": "PN-CP-G60-12",
    "materialOrSpec": "扫气空气冷却器",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 18620,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-G60-12",
    "description": "扫气空气冷却器（单机配装数量：1）"
  },
  {
    "id": "CP-W46-01",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "code": "CP-W46-01",
    "name": "气缸盖",
    "partNumber": "PN-CP-W46-01",
    "materialOrSpec": "铸铁缸盖，含气门座",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-W46-01",
    "description": "铸铁缸盖，含气门座（单机配装数量：1）"
  },
  {
    "id": "CP-W46-02",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "code": "CP-W46-02",
    "name": "气缸套",
    "partNumber": "PN-CP-W46-02",
    "materialOrSpec": "合金铸铁缸套",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-009",
    "description": "合金铸铁缸套（单机配装数量：1）"
  },
  {
    "id": "CP-W46-03",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "code": "CP-W46-03",
    "name": "活塞组件",
    "partNumber": "PN-CP-W46-03",
    "materialOrSpec": "活塞+活塞环组件",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-W46-03",
    "description": "活塞+活塞环组件（单机配装数量：1）"
  },
  {
    "id": "CP-W46-04",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "code": "CP-W46-04",
    "name": "连杆轴承",
    "partNumber": "PN-CP-W46-04",
    "materialOrSpec": "连杆大头轴瓦",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-010",
    "description": "连杆大头轴瓦（单机配装数量：1）"
  },
  {
    "id": "CP-W46-05",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "code": "CP-W46-05",
    "name": "进气阀",
    "partNumber": "PN-CP-W46-05",
    "materialOrSpec": "进气门+导管",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-008",
    "description": "进气门+导管（单机配装数量：1）"
  },
  {
    "id": "CP-W46-06",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "code": "CP-W46-06",
    "name": "排气阀",
    "partNumber": "PN-CP-W46-06",
    "materialOrSpec": "排气门+导管",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-008",
    "description": "排气门+导管（单机配装数量：1）"
  },
  {
    "id": "CP-W46-07",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "code": "CP-W46-07",
    "name": "喷油器",
    "partNumber": "PN-CP-W46-07",
    "materialOrSpec": "闭式喷油器",
    "unitQuantity": 1,
    "serviceLifeHours": 6000,
    "currentHours": 480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-006",
    "description": "闭式喷油器（单机配装数量：1）"
  },
  {
    "id": "CP-W46-08",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "code": "CP-W46-08",
    "name": "喷油泵",
    "partNumber": "PN-CP-W46-08",
    "materialOrSpec": "双柱塞喷油泵",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-007",
    "description": "双柱塞喷油泵（单机配装数量：1）"
  },
  {
    "id": "CP-W46-09",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "code": "CP-W46-09",
    "name": "机油泵",
    "partNumber": "PN-CP-W46-09",
    "materialOrSpec": "齿轮式机油泵",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-W46-09",
    "description": "齿轮式机油泵（单机配装数量：1）"
  },
  {
    "id": "CP-W46-10",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "code": "CP-W46-10",
    "name": "机油滤器",
    "partNumber": "PN-CP-W46-10",
    "materialOrSpec": "全流式滑油滤器",
    "unitQuantity": 1,
    "serviceLifeHours": 2000,
    "currentHours": 480,
    "criticality": "重要",
    "status": "运行中",
    "recommendedSpareCode": "SP-014",
    "description": "全流式滑油滤器（单机配装数量：1）"
  },
  {
    "id": "CP-W46-11",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "code": "CP-W46-11",
    "name": "涡轮增压器",
    "partNumber": "PN-CP-W46-11",
    "materialOrSpec": "径流增压器",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-W46-11",
    "description": "径流增压器（单机配装数量：1）"
  },
  {
    "id": "CP-W46-12",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "code": "CP-W46-12",
    "name": "中冷器",
    "partNumber": "PN-CP-W46-12",
    "materialOrSpec": "增压空气冷却器",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 12480,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-W46-12",
    "description": "增压空气冷却器（单机配装数量：1）"
  },
  {
    "id": "CP-M40-01",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "code": "CP-M40-01",
    "name": "气缸盖",
    "partNumber": "PN-CP-M40-01",
    "materialOrSpec": "铝合金缸盖，V20 每列",
    "unitQuantity": 10,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-M40-01",
    "description": "铝合金缸盖，V20 每列（单机配装数量：10）"
  },
  {
    "id": "CP-M40-02",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "code": "CP-M40-02",
    "name": "气缸套",
    "partNumber": "PN-CP-M40-02",
    "materialOrSpec": "湿式缸套",
    "unitQuantity": 20,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-M40-02",
    "description": "湿式缸套（单机配装数量：20）"
  },
  {
    "id": "CP-M40-03",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "code": "CP-M40-03",
    "name": "活塞组件",
    "partNumber": "PN-CP-M40-03",
    "materialOrSpec": "活塞+活塞环组件",
    "unitQuantity": 20,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-013",
    "description": "活塞+活塞环组件（单机配装数量：20）"
  },
  {
    "id": "CP-M40-04",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "code": "CP-M40-04",
    "name": "连杆轴承",
    "partNumber": "PN-CP-M40-04",
    "materialOrSpec": "连杆大头轴瓦",
    "unitQuantity": 20,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-M40-04",
    "description": "连杆大头轴瓦（单机配装数量：20）"
  },
  {
    "id": "CP-M40-05",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "code": "CP-M40-05",
    "name": "进气阀",
    "partNumber": "PN-CP-M40-05",
    "materialOrSpec": "进气门+导管",
    "unitQuantity": 20,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-012",
    "description": "进气门+导管（单机配装数量：20）"
  },
  {
    "id": "CP-M40-06",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "code": "CP-M40-06",
    "name": "排气阀",
    "partNumber": "PN-CP-M40-06",
    "materialOrSpec": "排气门+导管",
    "unitQuantity": 20,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-012",
    "description": "排气门+导管（单机配装数量：20）"
  },
  {
    "id": "CP-M40-07",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "code": "CP-M40-07",
    "name": "喷油器",
    "partNumber": "PN-CP-M40-07",
    "materialOrSpec": "共轨喷油器，>2000 bar",
    "unitQuantity": 20,
    "serviceLifeHours": 6000,
    "currentHours": 940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-011",
    "description": "共轨喷油器，>2000 bar（单机配装数量：20）"
  },
  {
    "id": "CP-M40-08",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "code": "CP-M40-08",
    "name": "高压油泵",
    "partNumber": "PN-CP-M40-08",
    "materialOrSpec": "共轨高压油泵",
    "unitQuantity": 2,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-M40-08",
    "description": "共轨高压油泵（单机配装数量：2）"
  },
  {
    "id": "CP-M40-09",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "code": "CP-M40-09",
    "name": "机油泵",
    "partNumber": "PN-CP-M40-09",
    "materialOrSpec": "齿轮式机油泵",
    "unitQuantity": 1,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-M40-09",
    "description": "齿轮式机油泵（单机配装数量：1）"
  },
  {
    "id": "CP-M40-10",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "code": "CP-M40-10",
    "name": "机油滤器",
    "partNumber": "PN-CP-M40-10",
    "materialOrSpec": "双联滑油滤器",
    "unitQuantity": 1,
    "serviceLifeHours": 2000,
    "currentHours": 940,
    "criticality": "重要",
    "status": "运行中",
    "recommendedSpareCode": "SP-014",
    "description": "双联滑油滤器（单机配装数量：1）"
  },
  {
    "id": "CP-M40-11",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "code": "CP-M40-11",
    "name": "顺序涡轮增压器",
    "partNumber": "PN-CP-M40-11",
    "materialOrSpec": "两级顺序增压",
    "unitQuantity": 2,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-M40-11",
    "description": "两级顺序增压（单机配装数量：2）"
  },
  {
    "id": "CP-M40-12",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "code": "CP-M40-12",
    "name": "中冷器",
    "partNumber": "PN-CP-M40-12",
    "materialOrSpec": "增压空气冷却器",
    "unitQuantity": 2,
    "serviceLifeHours": 24000,
    "currentHours": 6940,
    "criticality": "关键",
    "status": "运行中",
    "recommendedSpareCode": "SP-EXT-CP-M40-12",
    "description": "增压空气冷却器（单机配装数量：2）"
  }
];

export const SEED_SPARE_CATALOG: SparePartCatalogItem[] = [
  {
    "partCode": "SP-001",
    "partName": "共轨喷油器",
    "applicableEngine": "MAN B&W 6G60ME-C9.2",
    "spec": "ME-C 电控喷油器",
    "stockQuantity": 4,
    "unit": "只"
  },
  {
    "partCode": "SP-002",
    "partName": "排气阀总成",
    "applicableEngine": "MAN B&W 6G60ME-C9.2",
    "spec": "空气弹簧式",
    "stockQuantity": 2,
    "unit": "只"
  },
  {
    "partCode": "SP-003",
    "partName": "气缸盖垫片",
    "applicableEngine": "MAN B&W 6G60ME-C9.2",
    "spec": "主机缸盖密封垫",
    "stockQuantity": 6,
    "unit": "套"
  },
  {
    "partCode": "SP-004",
    "partName": "活塞环组",
    "applicableEngine": "MAN B&W 6G60ME-C9.2",
    "spec": "超长冲程活塞环",
    "stockQuantity": 3,
    "unit": "组"
  },
  {
    "partCode": "SP-005",
    "partName": "主轴承轴瓦",
    "applicableEngine": "MAN B&W 6G60ME-C9.2",
    "spec": "薄壁轴瓦",
    "stockQuantity": 4,
    "unit": "副"
  },
  {
    "partCode": "SP-006",
    "partName": "喷油器",
    "applicableEngine": "Wärtsilä 6L46F",
    "spec": "闭式喷油器",
    "stockQuantity": 6,
    "unit": "只"
  },
  {
    "partCode": "SP-007",
    "partName": "喷油泵柱塞偶件",
    "applicableEngine": "Wärtsilä 6L46F",
    "spec": "双柱塞",
    "stockQuantity": 3,
    "unit": "副"
  },
  {
    "partCode": "SP-008",
    "partName": "进/排气阀",
    "applicableEngine": "Wärtsilä 6L46F",
    "spec": "含导管",
    "stockQuantity": 8,
    "unit": "只"
  },
  {
    "partCode": "SP-009",
    "partName": "气缸套密封圈",
    "applicableEngine": "Wärtsilä 6L46F",
    "spec": "橡胶 O 形圈",
    "stockQuantity": 12,
    "unit": "只"
  },
  {
    "partCode": "SP-010",
    "partName": "连杆轴瓦",
    "applicableEngine": "Wärtsilä 6L46F",
    "spec": "薄壁轴瓦",
    "stockQuantity": 4,
    "unit": "副"
  },
  {
    "partCode": "SP-011",
    "partName": "共轨喷油器",
    "applicableEngine": "MTU 20V 4000 M93L",
    "spec": ">2000 bar",
    "stockQuantity": 8,
    "unit": "只"
  },
  {
    "partCode": "SP-012",
    "partName": "进气门/排气门",
    "applicableEngine": "MTU 20V 4000 M93L",
    "spec": "含导管",
    "stockQuantity": 20,
    "unit": "只"
  },
  {
    "partCode": "SP-013",
    "partName": "活塞环组",
    "applicableEngine": "MTU 20V 4000 M93L",
    "spec": "V20 通用",
    "stockQuantity": 10,
    "unit": "组"
  },
  {
    "partCode": "SP-014",
    "partName": "机油滤器滤芯",
    "applicableEngine": "三型通用",
    "spec": "双联滑油滤器滤芯",
    "stockQuantity": 15,
    "unit": "只"
  },
  {
    "partCode": "SP-015",
    "partName": "密封垫片套装",
    "applicableEngine": "三型通用",
    "spec": "各部位密封件",
    "stockQuantity": 20,
    "unit": "套"
  }
];

export const SEED_FAULTS: FaultDefinition[] = [
  {
    "id": "FT-G60-001",
    "code": "FT-G60-001",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-01",
    "faultName": "气缸盖密封垫微渗",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸盖：缸盖与缸套结合面局部密封微渗或示功阀座轻微漏气，需紧固或换垫。",
    "possibleCauses": "密封铜垫老化压溃或缸盖螺栓预紧力不均。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-003",
        "partName": "气缸盖垫片",
        "spec": "主机缸盖密封垫",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-002",
    "code": "FT-G60-002",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-01",
    "faultName": "气缸盖冷却水腔结垢与热负荷偏高",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸盖：单缸冷却水出口温差偏大，缸盖火力面热负荷升高。",
    "possibleCauses": "淡水冷却水腔水垢沉积或节流孔轻微堵塞。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-003",
        "partName": "气缸盖垫片",
        "spec": "主机缸盖密封垫",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-003",
    "code": "FT-G60-003",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-01",
    "faultName": "气缸盖火力面裂纹或冷却水串漏",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸盖：排气持续冒白烟、膨胀水箱液位下降或水压试验保压失败，存在停机风险。",
    "possibleCauses": "长期交变热疲劳、缺水过热或急冷热冲击导致火力面裂纹。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-003",
        "partName": "气缸盖垫片",
        "spec": "主机缸盖密封垫",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-004",
    "code": "FT-G60-004",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-02",
    "faultName": "气缸套水封橡胶圈微渗",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸套：气缸套下部检漏孔出现微量冷却水滴渗。",
    "possibleCauses": "O型水封橡胶圈老化硬化或装配压缩量不足。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "气缸套适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-005",
    "code": "FT-G60-005",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-02",
    "faultName": "气缸套异常磨损与水侧穴蚀",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸套：吊缸测量缸径椭圆度/圆柱度逼近极限，水侧可见点状穴蚀坑。",
    "possibleCauses": "高硫油低温酸腐蚀、冷却水缓蚀剂不足或配缸间隙偏大。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-02",
        "partName": "气缸套维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-006",
    "code": "FT-G60-006",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-02",
    "faultName": "气缸套拉缸擦伤或纵向裂纹",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸套：曲轴箱油雾浓度报警、扫气箱高温冒烟，镜检可见严重纵向拉伤或裂纹。",
    "possibleCauses": "气缸注油中断、冷却失效或断环顶死引起油膜破裂金属熔着。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-02",
        "partName": "气缸套总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-007",
    "code": "FT-G60-007",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-03",
    "faultName": "活塞环轻微窜气渗油",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 活塞组件：扫气箱残油增多、单缸压缩压力 Pc 轻度偏低。",
    "possibleCauses": "活塞环积碳轻度粘滞或刮油环张力衰减。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "活塞组件适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-008",
    "code": "FT-G60-008",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-03",
    "faultName": "活塞环磨损超限与积碳胶结",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 活塞组件：扫气口检查发现活塞环槽积碳胶结、端隙/天地间隙超标。",
    "possibleCauses": "低负荷燃烧不良结焦或气缸油注油率失调。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-004",
        "partName": "活塞环组",
        "spec": "超长冲程活塞环",
        "quantity": 1,
        "unit": "组",
        "stockStatus": "偏低"
      }
    ]
  },
  {
    "id": "FT-G60-009",
    "code": "FT-G60-009",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-03",
    "faultName": "活塞顶烧蚀或活塞环折断拉缸",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 活塞组件：单缸爆压骤降、曲轴箱窜气剧增伴异响，须立即吊缸大修。",
    "possibleCauses": "喷油器严重滴油局部过热烧蚀或冷态端隙过小热膨胀断环。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-004",
        "partName": "活塞环组",
        "spec": "超长冲程活塞环",
        "quantity": 1,
        "unit": "组",
        "stockStatus": "偏低"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-010",
    "code": "FT-G60-010",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-04",
    "faultName": "主轴承回油温升与间隙偏大",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 主轴承：个别主轴承测温点缓慢上升，主滑油压略降。",
    "possibleCauses": "滑油冷却不足或局部润滑分配不均。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "主轴承适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-011",
    "code": "FT-G60-011",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-04",
    "faultName": "主轴瓦磨损不均与曲轴臂距差超限",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 主轴承：臂距仪实测垂直方向臂距差超标，反映主轴承存在不均匀下沉。",
    "possibleCauses": "长期轴承偏磨或机座基础螺栓松动变形。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-005",
        "partName": "主轴承轴瓦",
        "spec": "薄壁轴瓦",
        "quantity": 1,
        "unit": "副",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-012",
    "code": "FT-G60-012",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-04",
    "faultName": "主轴承烧瓦或曲轴轴颈拉伤",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 主轴承：油雾报警联动降速、曲轴箱沉闷敲击声，存在曲轴抱死断裂风险。",
    "possibleCauses": "润滑油膜彻底破坏、滑油杂质拉伤或严重超载。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-005",
        "partName": "主轴承轴瓦",
        "spec": "薄壁轴瓦",
        "quantity": 1,
        "unit": "副",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-013",
    "code": "FT-G60-013",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-05",
    "faultName": "排气阀密封面轻微漏气",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 排气阀：单缸排温偏高 15~25°C，示功图膨胀段轻微下垂。",
    "possibleCauses": "密封锥面轻度积碳或液压驱动行程微偏。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "排气阀适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-014",
    "code": "FT-G60-014",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-05",
    "faultName": "排气阀锥面烧蚀与排温异常偏高",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 排气阀：单缸排温持续高报、燃烧效率下降，需拆阀研磨或换阀座。",
    "possibleCauses": "重油钒钠高温腐蚀烧穿密封锥面或阀转子停转。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-002",
        "partName": "排气阀总成",
        "spec": "空气弹簧式",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "偏低"
      }
    ]
  },
  {
    "id": "FT-G60-015",
    "code": "FT-G60-015",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-05",
    "faultName": "排气阀卡滞不落座或空气弹簧失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 排气阀：单缸严重失压报警、排气倒灌，须高级工程师紧急解体更换。",
    "possibleCauses": "空气弹簧漏气失压、阀杆结焦卡死或液压驱动失效。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-002",
        "partName": "排气阀总成",
        "spec": "空气弹簧式",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "偏低"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-016",
    "code": "FT-G60-016",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-06",
    "faultName": "液压驱动单元接头微渗",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 液压驱动单元：伺服油高压接头或回油端盖轻微渗油。",
    "possibleCauses": "O型密封圈老化或管接头紧固扭矩衰减。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "液压驱动单元适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-017",
    "code": "FT-G60-017",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-06",
    "faultName": "液压驱动比例阀响应迟滞",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 液压驱动单元：CCU 报伺服油压波动或排气阀/喷油正时响应滞后。",
    "possibleCauses": "伺服油清洁度下降导致比例阀芯轻微卡阻磨损。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-06",
        "partName": "液压驱动单元维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-018",
    "code": "FT-G60-018",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-06",
    "faultName": "液压伺服驱动单元失压或卡滞失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 液压驱动单元：单缸液压驱动报错停缸或伺服油母管失压降负荷。",
    "possibleCauses": "ELFI/FIVA 阀芯咬死、电磁线圈烧毁或蓄能器皮囊破裂。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-06",
        "partName": "液压驱动总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-019",
    "code": "FT-G60-019",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-07",
    "faultName": "喷油器密封垫微渗或轻微滴油",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 喷油器：喷油器座回油增多或排气略带黑烟，需校验启阀压力。",
    "possibleCauses": "密封铜垫老化或针阀体密封锥面轻度磨损。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "喷油器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-020",
    "code": "FT-G60-020",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-07",
    "faultName": "喷油器喷孔结碳与雾化不良",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 喷油器：单缸排温升高、冒黑烟、燃油耗率上升，试验台雾化呈偏斜油束。",
    "possibleCauses": "重油预热温度不当结碳或弹簧疲劳致启阀压力下降。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-001",
        "partName": "共轨喷油器",
        "spec": "ME-C 电控喷油器",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-021",
    "code": "FT-G60-021",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-07",
    "faultName": "喷油器针阀卡滞或限流阀截断失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 喷油器：单缸剧烈敲缸/爆压异常或限流阀触发单缸断油失火。",
    "possibleCauses": "燃油含水/颗粒拉伤精密偶件导致针阀咬死或电磁阀失效。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-001",
        "partName": "共轨喷油器",
        "spec": "ME-C 电控喷油器",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-022",
    "code": "FT-G60-022",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-08",
    "faultName": "高压油泵低压端接头微渗",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 高压油泵：高压共轨供油泵低压进回油口轻微渗油。",
    "possibleCauses": "密封垫圈老化或卡箍松动。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "高压油泵适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-023",
    "code": "FT-G60-023",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-08",
    "faultName": "高压油泵泵效衰减轨压波动",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 高压油泵：高负荷下实际共轨压力低于目标设定曲线，ECU 报轨压偏差。",
    "possibleCauses": "高压柱塞偶件磨损或比例调压阀（PRV）内漏。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-08",
        "partName": "高压油泵维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-024",
    "code": "FT-G60-024",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-08",
    "faultName": "高压油泵失压或内部精密副抱死",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 高压油泵：起动轨压无法建立导致无法着车或运行中轨压骤降停机。",
    "possibleCauses": "预润滑不足干磨损伤、燃油含水锈蚀或驱动联轴节损坏。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-08",
        "partName": "高压油泵总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-025",
    "code": "FT-G60-025",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-09",
    "faultName": "机油泵轴封渗油与调压微偏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油泵：泵体机械密封处轻微渗油，滑油出口压略有波动。",
    "possibleCauses": "机械密封动静环磨损或安全调压阀弹簧疲劳。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "机油泵适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-026",
    "code": "FT-G60-026",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-09",
    "faultName": "机油泵齿轮磨损泵效下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油泵：热机工况下主滑油压力偏低，需频繁调高调压阀。",
    "possibleCauses": "齿轮/转子端面与泵壳磨损间隙增大导致内泄加剧。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-09",
        "partName": "机油泵维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-027",
    "code": "FT-G60-027",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-09",
    "faultName": "机油泵失压或传动失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油泵：主滑油低压报警触发主机自动降速/紧急停车，须切换备用电动泵抢修。",
    "possibleCauses": "传动花键/齿轮断裂、泵轴咬死或吸入滤网彻底堵塞。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-09",
        "partName": "机油泵总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-028",
    "code": "FT-G60-028",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-10",
    "faultName": "机油滤器压差偏高与端盖微渗",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油滤器：双联滤器压差指示接近报警值，顶盖密封圈微渗。",
    "possibleCauses": "滤芯拦截油泥增多或顶盖 O 型圈压扁。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-029",
    "code": "FT-G60-029",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-10",
    "faultName": "双联机油滤器脏堵旁通开启",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油滤器：滤器压差高报、自动反冲洗频繁动作，滑油洁净度下降。",
    "possibleCauses": "滑油劣化油泥积聚或反冲洗驱动机构动作迟缓。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-030",
    "code": "FT-G60-030",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-10",
    "faultName": "机油滤器滤网破损导致油道污染",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油滤器：拆检发现滤芯破损变形且下游检测出金属颗粒，须彻底清油换芯。",
    "possibleCauses": "长期高压差冲击击穿滤网或劣质滤芯骨架坍塌。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-031",
    "code": "FT-G60-031",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-11",
    "faultName": "涡轮增压器进气滤网脏堵压降",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 涡轮增压器：压气机进口真空度偏大、扫气压力小幅下降。",
    "possibleCauses": "机舱油雾灰尘附着消音滤网。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "涡轮增压器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-032",
    "code": "FT-G60-032",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-11",
    "faultName": "涡轮叶轮积垢与增压效率下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 涡轮增压器：相同负荷下增压器转速偏低、全机排温普遍上升 15~25°C。",
    "possibleCauses": "压气机油垢或涡轮喷嘴环重油硫酸盐结垢。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-11",
        "partName": "涡轮增压器维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-033",
    "code": "FT-G60-033",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-11",
    "faultName": "涡轮增压器剧烈喘振或转子轴承卡滞",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 涡轮增压器：增压器发出剧烈“呼哧”喘振异响与高频振动，扫气压剧烈波动。",
    "possibleCauses": "流道严重堵塞、喷嘴环异物击伤或转子止推/径向轴承烧损。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-11",
        "partName": "涡轮增压器总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-034",
    "code": "FT-G60-034",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-12",
    "faultName": "空冷器端盖密封垫渗水",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 空冷器：空冷器海水/淡水端盖结合面局部滴渗，疏水口偶见潮湿。",
    "possibleCauses": "橡胶密封垫老化或端盖螺栓受力不均。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "空冷器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-035",
    "code": "FT-G60-035",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-12",
    "faultName": "空冷器空气侧脏堵压差升高",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 空冷器：空气侧压差超标、扫气温度升高 8~12°C，主机油耗上升。",
    "possibleCauses": "压气机带油与灰尘在散热翅片表面结垢堵塞。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-12",
        "partName": "空冷器维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-G60-036",
    "code": "FT-G60-036",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-12",
    "faultName": "空冷器换热管束穿孔串水失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 空冷器：扫气箱疏水口持续大量排水、燃烧室进水风险剧增，须停机封堵或换芯。",
    "possibleCauses": "海水腐蚀、电化学点蚀或振动磨穿冷却管束。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-12",
        "partName": "空冷器总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-037",
    "code": "FT-W46-037",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-01",
    "faultName": "气缸盖密封垫微渗",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 气缸盖：缸盖与缸套结合面局部密封微渗或示功阀座轻微漏气，需紧固或换垫。",
    "possibleCauses": "密封铜垫老化压溃或缸盖螺栓预紧力不均。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "气缸盖适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-038",
    "code": "FT-W46-038",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-01",
    "faultName": "气缸盖冷却水腔结垢与热负荷偏高",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 气缸盖：单缸冷却水出口温差偏大，缸盖火力面热负荷升高。",
    "possibleCauses": "淡水冷却水腔水垢沉积或节流孔轻微堵塞。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-01",
        "partName": "气缸盖维修组件",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-039",
    "code": "FT-W46-039",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-01",
    "faultName": "气缸盖火力面裂纹或冷却水串漏",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 气缸盖：排气持续冒白烟、膨胀水箱液位下降或水压试验保压失败，存在停机风险。",
    "possibleCauses": "长期交变热疲劳、缺水过热或急冷热冲击导致火力面裂纹。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-01",
        "partName": "气缸盖总成",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-040",
    "code": "FT-W46-040",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-02",
    "faultName": "气缸套水封橡胶圈微渗",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 气缸套：气缸套下部检漏孔出现微量冷却水滴渗。",
    "possibleCauses": "O型水封橡胶圈老化硬化或装配压缩量不足。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-009",
        "partName": "气缸套密封圈",
        "spec": "橡胶 O 形圈",
        "quantity": 2,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-041",
    "code": "FT-W46-041",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-02",
    "faultName": "气缸套异常磨损与水侧穴蚀",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 气缸套：吊缸测量缸径椭圆度/圆柱度逼近极限，水侧可见点状穴蚀坑。",
    "possibleCauses": "高硫油低温酸腐蚀、冷却水缓蚀剂不足或配缸间隙偏大。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-009",
        "partName": "气缸套密封圈",
        "spec": "橡胶 O 形圈",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-042",
    "code": "FT-W46-042",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-02",
    "faultName": "气缸套拉缸擦伤或纵向裂纹",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 气缸套：曲轴箱油雾浓度报警、扫气箱高温冒烟，镜检可见严重纵向拉伤或裂纹。",
    "possibleCauses": "气缸注油中断、冷却失效或断环顶死引起油膜破裂金属熔着。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-009",
        "partName": "气缸套密封圈",
        "spec": "橡胶 O 形圈",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-043",
    "code": "FT-W46-043",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-03",
    "faultName": "活塞环轻微窜气渗油",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 活塞组件：扫气箱残油增多、单缸压缩压力 Pc 轻度偏低。",
    "possibleCauses": "活塞环积碳轻度粘滞或刮油环张力衰减。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "活塞组件适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-044",
    "code": "FT-W46-044",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-03",
    "faultName": "活塞环磨损超限与积碳胶结",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 活塞组件：扫气口检查发现活塞环槽积碳胶结、端隙/天地间隙超标。",
    "possibleCauses": "低负荷燃烧不良结焦或气缸油注油率失调。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-03",
        "partName": "活塞维修包",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-045",
    "code": "FT-W46-045",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-03",
    "faultName": "活塞顶烧蚀或活塞环折断拉缸",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 活塞组件：单缸爆压骤降、曲轴箱窜气剧增伴异响，须立即吊缸大修。",
    "possibleCauses": "喷油器严重滴油局部过热烧蚀或冷态端隙过小热膨胀断环。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-03",
        "partName": "活塞总成",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-046",
    "code": "FT-W46-046",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-04",
    "faultName": "连杆轴承油温偏高与微弱异响",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 连杆轴承：单缸曲柄销回油温度较均温偏高 4~6°C，曲轴箱听诊轻微杂音。",
    "possibleCauses": "滑油黏度偏低或油道局部轻微杂质。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "连杆轴承适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-047",
    "code": "FT-W46-047",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-04",
    "faultName": "连杆轴瓦磨损间隙超标",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 连杆轴承：压铅/塞尺实测连杆大端径向间隙超限，滑油压力小幅回落。",
    "possibleCauses": "长期高负荷交变冲击导致巴氏合金层疲劳剥落。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-010",
        "partName": "连杆轴瓦",
        "spec": "薄壁轴瓦",
        "quantity": 1,
        "unit": "副",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-048",
    "code": "FT-W46-048",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-04",
    "faultName": "连杆轴承烧瓦或抱轴风险",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 连杆轴承：曲轴箱 OMD 油雾报警、滤器检出合金碎屑、金属焦糊味，须立即停机。",
    "possibleCauses": "滑油失压中断、油质乳化进水或轴瓦过盈量不足走外圆。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-010",
        "partName": "连杆轴瓦",
        "spec": "薄壁轴瓦",
        "quantity": 1,
        "unit": "副",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-049",
    "code": "FT-W46-049",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-05",
    "faultName": "进气阀间隙偏移与轻微漏气",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 进气阀：配气机构轻微敲击声，进气阀冷态间隙偏离说明书标准。",
    "possibleCauses": "摇臂调节螺钉松动或气阀锥面轻度磨损。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "进气阀适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-050",
    "code": "FT-W46-050",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-05",
    "faultName": "进气阀密封锥面磨损积碳",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 进气阀：进气支管反窜温升，单缸压缩压力 Pc 偏低。",
    "possibleCauses": "进气含油雾积碳垫伤密封带或旋转器失效。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-008",
        "partName": "进/排气阀",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-051",
    "code": "FT-W46-051",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-05",
    "faultName": "进气阀卡滞或阀杆断裂",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 进气阀：单缸不发火伴剧烈金属撞击声，存在气阀落缸打坏活塞顶风险。",
    "possibleCauses": "阀导套磨损咬死、弹簧折断或热疲劳断裂。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-008",
        "partName": "进/排气阀",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-052",
    "code": "FT-W46-052",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-06",
    "faultName": "排气阀密封面轻微漏气",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 排气阀：单缸排温偏高 15~25°C，示功图膨胀段轻微下垂。",
    "possibleCauses": "密封锥面轻度积碳或液压驱动行程微偏。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "排气阀适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-053",
    "code": "FT-W46-053",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-06",
    "faultName": "排气阀锥面烧蚀与排温异常偏高",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 排气阀：单缸排温持续高报、燃烧效率下降，需拆阀研磨或换阀座。",
    "possibleCauses": "重油钒钠高温腐蚀烧穿密封锥面或阀转子停转。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-008",
        "partName": "进/排气阀",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-054",
    "code": "FT-W46-054",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-06",
    "faultName": "排气阀卡滞不落座或空气弹簧失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 排气阀：单缸严重失压报警、排气倒灌，须高级工程师紧急解体更换。",
    "possibleCauses": "空气弹簧漏气失压、阀杆结焦卡死或液压驱动失效。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-008",
        "partName": "进/排气阀",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-055",
    "code": "FT-W46-055",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-07",
    "faultName": "喷油器密封垫微渗或轻微滴油",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 喷油器：喷油器座回油增多或排气略带黑烟，需校验启阀压力。",
    "possibleCauses": "密封铜垫老化或针阀体密封锥面轻度磨损。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "喷油器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-056",
    "code": "FT-W46-056",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-07",
    "faultName": "喷油器喷孔结碳与雾化不良",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 喷油器：单缸排温升高、冒黑烟、燃油耗率上升，试验台雾化呈偏斜油束。",
    "possibleCauses": "重油预热温度不当结碳或弹簧疲劳致启阀压力下降。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-006",
        "partName": "喷油器",
        "spec": "闭式喷油器",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-057",
    "code": "FT-W46-057",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-07",
    "faultName": "喷油器针阀卡滞或限流阀截断失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 喷油器：单缸剧烈敲缸/爆压异常或限流阀触发单缸断油失火。",
    "possibleCauses": "燃油含水/颗粒拉伤精密偶件导致针阀咬死或电磁阀失效。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-006",
        "partName": "喷油器",
        "spec": "闭式喷油器",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-058",
    "code": "FT-W46-058",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-08",
    "faultName": "喷油泵法兰密封渗油",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 喷油泵：泵体高压接头或法兰底面出现轻微燃油渗漏。",
    "possibleCauses": "高压油管锥面压痕或密封垫老化。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "喷油泵适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-059",
    "code": "FT-W46-059",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-08",
    "faultName": "喷油泵柱塞偶件磨损压力衰减",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 喷油泵：单缸爆发压力 Pmax 偏低、供油量不均，负荷平衡偏差增大。",
    "possibleCauses": "燃油磨粒磨损柱塞偶件或出油阀密封不严回漏。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-007",
        "partName": "喷油泵柱塞偶件",
        "spec": "双柱塞",
        "quantity": 1,
        "unit": "副",
        "stockStatus": "偏低"
      }
    ]
  },
  {
    "id": "FT-W46-060",
    "code": "FT-W46-060",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-08",
    "faultName": "喷油泵柱塞卡滞或油门齿条咬死",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 喷油泵：调速器拉杆卡阻、主机游车或单缸完全停油失火。",
    "possibleCauses": "燃油杂质/水分腐蚀精密柱塞副或弹簧折断。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-007",
        "partName": "喷油泵柱塞偶件",
        "spec": "双柱塞",
        "quantity": 1,
        "unit": "副",
        "stockStatus": "偏低"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-061",
    "code": "FT-W46-061",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-09",
    "faultName": "机油泵轴封渗油与调压微偏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 机油泵：泵体机械密封处轻微渗油，滑油出口压略有波动。",
    "possibleCauses": "机械密封动静环磨损或安全调压阀弹簧疲劳。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "机油泵适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-062",
    "code": "FT-W46-062",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-09",
    "faultName": "机油泵齿轮磨损泵效下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 机油泵：热机工况下主滑油压力偏低，需频繁调高调压阀。",
    "possibleCauses": "齿轮/转子端面与泵壳磨损间隙增大导致内泄加剧。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-09",
        "partName": "机油泵维修组件",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-063",
    "code": "FT-W46-063",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-09",
    "faultName": "机油泵失压或传动失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 机油泵：主滑油低压报警触发主机自动降速/紧急停车，须切换备用电动泵抢修。",
    "possibleCauses": "传动花键/齿轮断裂、泵轴咬死或吸入滤网彻底堵塞。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-09",
        "partName": "机油泵总成",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-064",
    "code": "FT-W46-064",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-10",
    "faultName": "机油滤器压差偏高与端盖微渗",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 机油滤器：双联滤器压差指示接近报警值，顶盖密封圈微渗。",
    "possibleCauses": "滤芯拦截油泥增多或顶盖 O 型圈压扁。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-065",
    "code": "FT-W46-065",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-10",
    "faultName": "双联机油滤器脏堵旁通开启",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 机油滤器：滤器压差高报、自动反冲洗频繁动作，滑油洁净度下降。",
    "possibleCauses": "滑油劣化油泥积聚或反冲洗驱动机构动作迟缓。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-066",
    "code": "FT-W46-066",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-10",
    "faultName": "机油滤器滤网破损导致油道污染",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 机油滤器：拆检发现滤芯破损变形且下游检测出金属颗粒，须彻底清油换芯。",
    "possibleCauses": "长期高压差冲击击穿滤网或劣质滤芯骨架坍塌。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-067",
    "code": "FT-W46-067",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-11",
    "faultName": "涡轮增压器进气滤网脏堵压降",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 涡轮增压器：压气机进口真空度偏大、扫气压力小幅下降。",
    "possibleCauses": "机舱油雾灰尘附着消音滤网。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "涡轮增压器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-068",
    "code": "FT-W46-068",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-11",
    "faultName": "涡轮叶轮积垢与增压效率下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 涡轮增压器：相同负荷下增压器转速偏低、全机排温普遍上升 15~25°C。",
    "possibleCauses": "压气机油垢或涡轮喷嘴环重油硫酸盐结垢。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-11",
        "partName": "涡轮增压器维修组件",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-069",
    "code": "FT-W46-069",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-11",
    "faultName": "涡轮增压器剧烈喘振或转子轴承卡滞",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 涡轮增压器：增压器发出剧烈“呼哧”喘振异响与高频振动，扫气压剧烈波动。",
    "possibleCauses": "流道严重堵塞、喷嘴环异物击伤或转子止推/径向轴承烧损。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-11",
        "partName": "涡轮增压器总成",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-070",
    "code": "FT-W46-070",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-12",
    "faultName": "中冷器端盖与水管接头微渗",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 中冷器：中冷器冷却水接口或端盖密封处轻微渗漏。",
    "possibleCauses": "密封圈热老化或管箍松动。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "中冷器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-071",
    "code": "FT-W46-071",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-12",
    "faultName": "中冷器芯体脏堵结垢温降不足",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 中冷器：增压后进气温度偏高、热负荷增大，需化学清洗芯体。",
    "possibleCauses": "空气侧油泥结垢或水侧水垢降低传热系数。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-12",
        "partName": "中冷器维修组件",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-W46-072",
    "code": "FT-W46-072",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-12",
    "faultName": "中冷器冷却芯体穿孔串液失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 中冷器：进气歧管进水、排气冒白烟且膨胀水箱失水，须解体更换中冷器总成。",
    "possibleCauses": "热交变疲劳开裂或冷却液防蚀失效引起芯体穿孔。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-12",
        "partName": "中冷器总成",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-073",
    "code": "FT-M40-073",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-01",
    "faultName": "气缸盖密封垫微渗",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸盖：缸盖与缸套结合面局部密封微渗或示功阀座轻微漏气，需紧固或换垫。",
    "possibleCauses": "密封铜垫老化压溃或缸盖螺栓预紧力不均。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "气缸盖适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-074",
    "code": "FT-M40-074",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-01",
    "faultName": "气缸盖冷却水腔结垢与热负荷偏高",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸盖：单缸冷却水出口温差偏大，缸盖火力面热负荷升高。",
    "possibleCauses": "淡水冷却水腔水垢沉积或节流孔轻微堵塞。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-01",
        "partName": "气缸盖维修组件",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-075",
    "code": "FT-M40-075",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-01",
    "faultName": "气缸盖火力面裂纹或冷却水串漏",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸盖：排气持续冒白烟、膨胀水箱液位下降或水压试验保压失败，存在停机风险。",
    "possibleCauses": "长期交变热疲劳、缺水过热或急冷热冲击导致火力面裂纹。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-01",
        "partName": "气缸盖总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-076",
    "code": "FT-M40-076",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-02",
    "faultName": "气缸套水封橡胶圈微渗",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸套：气缸套下部检漏孔出现微量冷却水滴渗。",
    "possibleCauses": "O型水封橡胶圈老化硬化或装配压缩量不足。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "气缸套适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-077",
    "code": "FT-M40-077",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-02",
    "faultName": "气缸套异常磨损与水侧穴蚀",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸套：吊缸测量缸径椭圆度/圆柱度逼近极限，水侧可见点状穴蚀坑。",
    "possibleCauses": "高硫油低温酸腐蚀、冷却水缓蚀剂不足或配缸间隙偏大。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-02",
        "partName": "气缸套维修组件",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-078",
    "code": "FT-M40-078",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-02",
    "faultName": "气缸套拉缸擦伤或纵向裂纹",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸套：曲轴箱油雾浓度报警、扫气箱高温冒烟，镜检可见严重纵向拉伤或裂纹。",
    "possibleCauses": "气缸注油中断、冷却失效或断环顶死引起油膜破裂金属熔着。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-02",
        "partName": "气缸套总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-079",
    "code": "FT-M40-079",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-03",
    "faultName": "活塞环轻微窜气渗油",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 活塞组件：扫气箱残油增多、单缸压缩压力 Pc 轻度偏低。",
    "possibleCauses": "活塞环积碳轻度粘滞或刮油环张力衰减。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "活塞组件适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-080",
    "code": "FT-M40-080",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-03",
    "faultName": "活塞环磨损超限与积碳胶结",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 活塞组件：扫气口检查发现活塞环槽积碳胶结、端隙/天地间隙超标。",
    "possibleCauses": "低负荷燃烧不良结焦或气缸油注油率失调。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-013",
        "partName": "活塞环组",
        "spec": "V20 通用",
        "quantity": 1,
        "unit": "组",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-081",
    "code": "FT-M40-081",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-03",
    "faultName": "活塞顶烧蚀或活塞环折断拉缸",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 活塞组件：单缸爆压骤降、曲轴箱窜气剧增伴异响，须立即吊缸大修。",
    "possibleCauses": "喷油器严重滴油局部过热烧蚀或冷态端隙过小热膨胀断环。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-013",
        "partName": "活塞环组",
        "spec": "V20 通用",
        "quantity": 1,
        "unit": "组",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-082",
    "code": "FT-M40-082",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-04",
    "faultName": "连杆轴承油温偏高与微弱异响",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 连杆轴承：单缸曲柄销回油温度较均温偏高 4~6°C，曲轴箱听诊轻微杂音。",
    "possibleCauses": "滑油黏度偏低或油道局部轻微杂质。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "连杆轴承适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-083",
    "code": "FT-M40-083",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-04",
    "faultName": "连杆轴瓦磨损间隙超标",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 连杆轴承：压铅/塞尺实测连杆大端径向间隙超限，滑油压力小幅回落。",
    "possibleCauses": "长期高负荷交变冲击导致巴氏合金层疲劳剥落。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-04",
        "partName": "连杆轴承维修组件",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-084",
    "code": "FT-M40-084",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-04",
    "faultName": "连杆轴承烧瓦或抱轴风险",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 连杆轴承：曲轴箱 OMD 油雾报警、滤器检出合金碎屑、金属焦糊味，须立即停机。",
    "possibleCauses": "滑油失压中断、油质乳化进水或轴瓦过盈量不足走外圆。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-04",
        "partName": "连杆轴承总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-085",
    "code": "FT-M40-085",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-05",
    "faultName": "进气阀间隙偏移与轻微漏气",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 进气阀：配气机构轻微敲击声，进气阀冷态间隙偏离说明书标准。",
    "possibleCauses": "摇臂调节螺钉松动或气阀锥面轻度磨损。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "进气阀适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-086",
    "code": "FT-M40-086",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-05",
    "faultName": "进气阀密封锥面磨损积碳",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 进气阀：进气支管反窜温升，单缸压缩压力 Pc 偏低。",
    "possibleCauses": "进气含油雾积碳垫伤密封带或旋转器失效。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-012",
        "partName": "进气门/排气门",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-087",
    "code": "FT-M40-087",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-05",
    "faultName": "进气阀卡滞或阀杆断裂",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 进气阀：单缸不发火伴剧烈金属撞击声，存在气阀落缸打坏活塞顶风险。",
    "possibleCauses": "阀导套磨损咬死、弹簧折断或热疲劳断裂。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-012",
        "partName": "进气门/排气门",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-088",
    "code": "FT-M40-088",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-06",
    "faultName": "排气阀密封面轻微漏气",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 排气阀：单缸排温偏高 15~25°C，示功图膨胀段轻微下垂。",
    "possibleCauses": "密封锥面轻度积碳或液压驱动行程微偏。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "排气阀适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-089",
    "code": "FT-M40-089",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-06",
    "faultName": "排气阀锥面烧蚀与排温异常偏高",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 排气阀：单缸排温持续高报、燃烧效率下降，需拆阀研磨或换阀座。",
    "possibleCauses": "重油钒钠高温腐蚀烧穿密封锥面或阀转子停转。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-012",
        "partName": "进气门/排气门",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-090",
    "code": "FT-M40-090",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-06",
    "faultName": "排气阀卡滞不落座或空气弹簧失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 排气阀：单缸严重失压报警、排气倒灌，须高级工程师紧急解体更换。",
    "possibleCauses": "空气弹簧漏气失压、阀杆结焦卡死或液压驱动失效。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-012",
        "partName": "进气门/排气门",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-091",
    "code": "FT-M40-091",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-07",
    "faultName": "喷油器密封垫微渗或轻微滴油",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 喷油器：喷油器座回油增多或排气略带黑烟，需校验启阀压力。",
    "possibleCauses": "密封铜垫老化或针阀体密封锥面轻度磨损。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "喷油器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-092",
    "code": "FT-M40-092",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-07",
    "faultName": "喷油器喷孔结碳与雾化不良",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 喷油器：单缸排温升高、冒黑烟、燃油耗率上升，试验台雾化呈偏斜油束。",
    "possibleCauses": "重油预热温度不当结碳或弹簧疲劳致启阀压力下降。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-011",
        "partName": "共轨喷油器",
        "spec": ">2000 bar",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-093",
    "code": "FT-M40-093",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-07",
    "faultName": "喷油器针阀卡滞或限流阀截断失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 喷油器：单缸剧烈敲缸/爆压异常或限流阀触发单缸断油失火。",
    "possibleCauses": "燃油含水/颗粒拉伤精密偶件导致针阀咬死或电磁阀失效。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-011",
        "partName": "共轨喷油器",
        "spec": ">2000 bar",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-094",
    "code": "FT-M40-094",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-08",
    "faultName": "高压油泵低压端接头微渗",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 高压油泵：高压共轨供油泵低压进回油口轻微渗油。",
    "possibleCauses": "密封垫圈老化或卡箍松动。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "高压油泵适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-095",
    "code": "FT-M40-095",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-08",
    "faultName": "高压油泵泵效衰减轨压波动",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 高压油泵：高负荷下实际共轨压力低于目标设定曲线，ECU 报轨压偏差。",
    "possibleCauses": "高压柱塞偶件磨损或比例调压阀（PRV）内漏。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-08",
        "partName": "高压油泵维修组件",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-096",
    "code": "FT-M40-096",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-08",
    "faultName": "高压油泵失压或内部精密副抱死",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 高压油泵：起动轨压无法建立导致无法着车或运行中轨压骤降停机。",
    "possibleCauses": "预润滑不足干磨损伤、燃油含水锈蚀或驱动联轴节损坏。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-08",
        "partName": "高压油泵总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-097",
    "code": "FT-M40-097",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-09",
    "faultName": "机油泵轴封渗油与调压微偏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 机油泵：泵体机械密封处轻微渗油，滑油出口压略有波动。",
    "possibleCauses": "机械密封动静环磨损或安全调压阀弹簧疲劳。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "机油泵适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-098",
    "code": "FT-M40-098",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-09",
    "faultName": "机油泵齿轮磨损泵效下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 机油泵：热机工况下主滑油压力偏低，需频繁调高调压阀。",
    "possibleCauses": "齿轮/转子端面与泵壳磨损间隙增大导致内泄加剧。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-09",
        "partName": "机油泵维修组件",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-099",
    "code": "FT-M40-099",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-09",
    "faultName": "机油泵失压或传动失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 机油泵：主滑油低压报警触发主机自动降速/紧急停车，须切换备用电动泵抢修。",
    "possibleCauses": "传动花键/齿轮断裂、泵轴咬死或吸入滤网彻底堵塞。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-09",
        "partName": "机油泵总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-100",
    "code": "FT-M40-100",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-10",
    "faultName": "机油滤器压差偏高与端盖微渗",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 机油滤器：双联滤器压差指示接近报警值，顶盖密封圈微渗。",
    "possibleCauses": "滤芯拦截油泥增多或顶盖 O 型圈压扁。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-101",
    "code": "FT-M40-101",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-10",
    "faultName": "双联机油滤器脏堵旁通开启",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 机油滤器：滤器压差高报、自动反冲洗频繁动作，滑油洁净度下降。",
    "possibleCauses": "滑油劣化油泥积聚或反冲洗驱动机构动作迟缓。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-102",
    "code": "FT-M40-102",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-10",
    "faultName": "机油滤器滤网破损导致油道污染",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 机油滤器：拆检发现滤芯破损变形且下游检测出金属颗粒，须彻底清油换芯。",
    "possibleCauses": "长期高压差冲击击穿滤网或劣质滤芯骨架坍塌。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-103",
    "code": "FT-M40-103",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-11",
    "faultName": "顺序增压气控管路微漏与压差偏高",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 顺序涡轮增压器：进气滤网压降略升，气控电磁阀接头轻微漏气。",
    "possibleCauses": "气控接头密封老化或进气滤棉积灰。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "顺序涡轮增压器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-104",
    "code": "FT-M40-104",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-11",
    "faultName": "顺序增压切入滞后与叶轮积垢",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 顺序涡轮增压器：中高负荷加速响应变慢、单侧排温略升，叶轮可见油泥积碳。",
    "possibleCauses": "长期低负荷运行积碳或切换翻板动作迟缓。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-11",
        "partName": "顺序涡轮增压器维修组件",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-105",
    "code": "FT-M40-105",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-11",
    "faultName": "顺序增压切换翻板卡滞或副增压器失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 顺序涡轮增压器：中高负荷切换两级增压时动力受限、排温骤升冒黑烟，ADEC 报切换故障。",
    "possibleCauses": "废气切换翻板高温卡死、气动执行器失效或副增压器转子抱死。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-11",
        "partName": "顺序涡轮增压器总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-106",
    "code": "FT-M40-106",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-12",
    "faultName": "中冷器端盖与水管接头微渗",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 中冷器：中冷器冷却水接口或端盖密封处轻微渗漏。",
    "possibleCauses": "密封圈热老化或管箍松动。",
    "troubleshootingSteps": "1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "estimatedHours": 2.5,
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "中冷器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-107",
    "code": "FT-M40-107",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-12",
    "faultName": "中冷器芯体脏堵结垢温降不足",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 中冷器：增压后进气温度偏高、热负荷增大，需化学清洗芯体。",
    "possibleCauses": "空气侧油泥结垢或水侧水垢降低传热系数。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-12",
        "partName": "中冷器维修组件",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  },
  {
    "id": "FT-M40-108",
    "code": "FT-M40-108",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-12",
    "faultName": "中冷器冷却芯体穿孔串液失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 中冷器：进气歧管进水、排气冒白烟且膨胀水箱失水，须解体更换中冷器总成。",
    "possibleCauses": "热交变疲劳开裂或冷却液防蚀失效引起芯体穿孔。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-12",
        "partName": "中冷器总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ]
  }
];

export const SEED_PERSONNEL: Personnel[] = [
  {
    "id": "ST-01",
    "employeeNo": "ST-01",
    "name": "陈工",
    "role": "admin",
    "roleLabel": "系统管理员",
    "jobTitle": "轮机长",
    "skillLevel": "高级",
    "department": "远洋动力运维总控",
    "phone": "138-0511-8001",
    "specialty": "主机大修认证（可处理：初级/中级/高级）",
    "active": true
  },
  {
    "id": "ST-02",
    "employeeNo": "ST-02",
    "name": "李工",
    "role": "supervisor",
    "roleLabel": "维修主管",
    "jobTitle": "机务主管",
    "skillLevel": "高级",
    "department": "机务机电维修部",
    "phone": "138-0511-8002",
    "specialty": "柴油机电控认证（可处理：初级/中级/高级）",
    "active": true
  },
  {
    "id": "ST-03",
    "employeeNo": "ST-03",
    "name": "王工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "维修班长",
    "skillLevel": "高级",
    "department": "增压与主机重修班",
    "phone": "138-0511-8003",
    "specialty": "涡轮增压器检修认证（可处理：初级/中级/高级）",
    "active": true
  },
  {
    "id": "ST-04",
    "employeeNo": "ST-04",
    "name": "孙工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "轮机长",
    "skillLevel": "高级",
    "department": "二冲程主机大修班",
    "phone": "138-0511-8004",
    "specialty": "二冲程主机认证（可处理：初级/中级/高级）",
    "active": true
  },
  {
    "id": "ST-05",
    "employeeNo": "ST-05",
    "name": "周工",
    "role": "supervisor",
    "roleLabel": "维修主管",
    "jobTitle": "机务主管",
    "skillLevel": "高级",
    "department": "机务燃油维修部",
    "phone": "138-0511-8005",
    "specialty": "燃油喷射系统认证（可处理：初级/中级/高级）",
    "active": true
  },
  {
    "id": "ST-06",
    "employeeNo": "ST-06",
    "name": "张工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "维修工程师",
    "skillLevel": "中级",
    "department": "主机专业检修班组",
    "phone": "138-0511-8006",
    "specialty": "缸盖检修认证（可处理：初级/中级）",
    "active": true
  },
  {
    "id": "ST-07",
    "employeeNo": "ST-07",
    "name": "刘工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "轮机员",
    "skillLevel": "中级",
    "department": "主机专业检修班组",
    "phone": "138-0511-8007",
    "specialty": "曲柄连杆检修认证（可处理：初级/中级）",
    "active": true
  },
  {
    "id": "ST-08",
    "employeeNo": "ST-08",
    "name": "吴工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "维修工程师",
    "skillLevel": "中级",
    "department": "主机专业检修班组",
    "phone": "138-0511-8008",
    "specialty": "配气机构认证（可处理：初级/中级）",
    "active": true
  },
  {
    "id": "ST-09",
    "employeeNo": "ST-09",
    "name": "郑工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "维修工程师",
    "skillLevel": "中级",
    "department": "主机专业检修班组",
    "phone": "138-0511-8009",
    "specialty": "润滑系统认证（可处理：初级/中级）",
    "active": true
  },
  {
    "id": "ST-10",
    "employeeNo": "ST-10",
    "name": "黄工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "轮机员",
    "skillLevel": "中级",
    "department": "主机专业检修班组",
    "phone": "138-0511-8010",
    "specialty": "增压系统认证（可处理：初级/中级）",
    "active": true
  },
  {
    "id": "ST-11",
    "employeeNo": "ST-11",
    "name": "赵工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "实习轮机员",
    "skillLevel": "初级",
    "department": "轮机常规巡检班组",
    "phone": "138-0511-8011",
    "specialty": "巡检资质（可处理：初级）",
    "active": true
  },
  {
    "id": "ST-12",
    "employeeNo": "ST-12",
    "name": "钱工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "实习轮机员",
    "skillLevel": "初级",
    "department": "轮机常规巡检班组",
    "phone": "138-0511-8012",
    "specialty": "巡检资质（可处理：初级）",
    "active": true
  },
  {
    "id": "ST-13",
    "employeeNo": "ST-13",
    "name": "冯工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "实习轮机员",
    "skillLevel": "初级",
    "department": "轮机常规巡检班组",
    "phone": "138-0511-8013",
    "specialty": "巡检资质（可处理：初级）",
    "active": true
  },
  {
    "id": "ST-14",
    "employeeNo": "ST-14",
    "name": "朱工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "实习轮机员",
    "skillLevel": "初级",
    "department": "轮机常规巡检班组",
    "phone": "138-0511-8014",
    "specialty": "巡检资质（可处理：初级）",
    "active": true
  },
  {
    "id": "ST-15",
    "employeeNo": "ST-15",
    "name": "何工",
    "role": "technician",
    "roleLabel": "维修人员",
    "jobTitle": "实习轮机员",
    "skillLevel": "初级",
    "department": "轮机常规巡检班组",
    "phone": "138-0511-8015",
    "specialty": "巡检资质（可处理：初级）",
    "active": true
  }
];

export const SEED_WORK_ORDERS: WorkOrder[] = [
  {
    "id": "WO-2026-1128-026",
    "orderNo": "WO-2026-1128-026",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-01",
    "cylinderUnit": "#1 缸",
    "engineRunningHours": 18460,
    "faultId": "FT-G60-001",
    "faultLevel": "初级",
    "sparePartsHint": "气缸盖垫片(SP-003)×1套",
    "spareParts": [
      {
        "partCode": "SP-003",
        "partName": "气缸盖垫片",
        "spec": "主机缸盖密封垫",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2（#1 缸，RH 18460h）的 机体与缸盖—气缸盖 发生「气缸盖密封垫微渗」。MAN B&W 6G60ME-C9.2 气缸盖：缸盖与缸套结合面局部密封微渗或示功阀座轻微漏气，需紧固或换垫。",
    "priority": "一般",
    "reportedBy": "远洋轮 A · 赵工",
    "planCompleteTime": "2026-11-30 12:35",
    "status": "待派单",
    "createdAt": "2026-11-28 12:35",
    "updatedAt": "2026-11-28 12:35",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-1-1",
        "timestamp": "2026-11-28 12:35",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-11",
        "operatorName": "赵工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）气缸盖 存在「气缸盖密封垫微渗」，已自动匹配【初级】故障等级及备件提示。"
      }
    ]
  },
  {
    "id": "WO-2026-1127-025",
    "orderNo": "WO-2026-1127-025",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-07",
    "cylinderUnit": "#2 缸",
    "engineRunningHours": 12328,
    "faultId": "FT-W46-056",
    "faultLevel": "中级",
    "sparePartsHint": "喷油器(SP-006)×1只",
    "spareParts": [
      {
        "partCode": "SP-006",
        "partName": "喷油器",
        "spec": "闭式喷油器",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F（#2 缸，RH 12328h）的 燃油喷射—喷油器 发生「喷油器喷孔结碳与雾化不良」。Wärtsilä 6L46F 喷油器：单缸排温升高、冒黑烟、燃油耗率上升，试验台雾化呈偏斜油束。",
    "priority": "紧急",
    "reportedBy": "远洋轮 A · 钱工",
    "planCompleteTime": "2026-11-29 09:10",
    "status": "待派单",
    "createdAt": "2026-11-27 09:10",
    "updatedAt": "2026-11-27 09:10",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-2-1",
        "timestamp": "2026-11-27 09:10",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-12",
        "operatorName": "钱工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）喷油器 存在「喷油器喷孔结碳与雾化不良」，已自动匹配【中级】故障等级及备件提示。"
      }
    ]
  },
  {
    "id": "WO-2026-1127-024",
    "orderNo": "WO-2026-1127-024",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-06",
    "cylinderUnit": "A3 缸",
    "engineRunningHours": 6796,
    "faultId": "FT-M40-090",
    "faultLevel": "高级",
    "sparePartsHint": "进气门/排气门(SP-012)×1只；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-012",
        "partName": "进气门/排气门",
        "spec": "含导管",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L（A3 缸，RH 6796h）的 配气机构—排气阀 发生「排气阀卡滞不落座或空气弹簧失效」。MTU 20V 4000 M93L 排气阀：单缸严重失压报警、排气倒灌，须高级工程师紧急解体更换。",
    "priority": "特急",
    "reportedBy": "交通艇 B · 冯工",
    "planCompleteTime": "2026-11-28 08:40",
    "status": "待派单",
    "createdAt": "2026-11-27 08:40",
    "updatedAt": "2026-11-27 08:40",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-3-1",
        "timestamp": "2026-11-27 08:40",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-13",
        "operatorName": "冯工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）排气阀 存在「排气阀卡滞不落座或空气弹簧失效」，已自动匹配【高级】故障等级及备件提示。"
      }
    ]
  },
  {
    "id": "WO-2026-1126-023",
    "orderNo": "WO-2026-1126-023",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-03",
    "cylinderUnit": "#4 缸",
    "engineRunningHours": 18484,
    "faultId": "FT-G60-008",
    "faultLevel": "中级",
    "sparePartsHint": "活塞环组(SP-004)×1组",
    "spareParts": [
      {
        "partCode": "SP-004",
        "partName": "活塞环组",
        "spec": "超长冲程活塞环",
        "quantity": 1,
        "unit": "组",
        "stockStatus": "偏低"
      }
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2（#4 缸，RH 18484h）的 曲柄连杆—活塞组件 发生「活塞环磨损超限与积碳胶结」。MAN B&W 6G60ME-C9.2 活塞组件：扫气口检查发现活塞环槽积碳胶结、端隙/天地间隙超标。",
    "priority": "紧急",
    "reportedBy": "远洋轮 A · 何工",
    "planCompleteTime": "2026-11-28 16:20",
    "status": "已派单",
    "createdAt": "2026-11-26 16:20",
    "updatedAt": "2026-11-26 16:50",
    "assigneeId": "ST-06",
    "assigneeName": "张工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-26 16:50",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-4-1",
        "timestamp": "2026-11-26 16:20",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-15",
        "operatorName": "何工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）活塞组件 存在「活塞环磨损超限与积碳胶结」，已自动匹配【中级】故障等级及备件提示。"
      },
      {
        "id": "LOG-4-2",
        "timestamp": "2026-11-26 16:50",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【张工（中级·维修工程师）】承修。"
      }
    ]
  },
  {
    "id": "WO-2026-1126-022",
    "orderNo": "WO-2026-1126-022",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-10",
    "cylinderUnit": "主滑油管系单元",
    "engineRunningHours": 12352,
    "faultId": "FT-W46-064",
    "faultLevel": "初级",
    "sparePartsHint": "机油滤器滤芯(SP-014)×1只",
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F（主滑油管系单元，RH 12352h）的 润滑系统—机油滤器 发生「机油滤器压差偏高与端盖微渗」。Wärtsilä 6L46F 机油滤器：双联滤器压差指示接近报警值，顶盖密封圈微渗。",
    "priority": "一般",
    "reportedBy": "远洋轮 A · 赵工",
    "planCompleteTime": "2026-11-28 14:05",
    "status": "已派单",
    "createdAt": "2026-11-26 14:05",
    "updatedAt": "2026-11-26 14:35",
    "assigneeId": "ST-07",
    "assigneeName": "刘工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-26 14:35",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-5-1",
        "timestamp": "2026-11-26 14:05",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-11",
        "operatorName": "赵工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）机油滤器 存在「机油滤器压差偏高与端盖微渗」，已自动匹配【初级】故障等级及备件提示。"
      },
      {
        "id": "LOG-5-2",
        "timestamp": "2026-11-26 14:35",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【刘工（中级·轮机员）】承修。"
      }
    ]
  },
  {
    "id": "WO-2026-1125-021",
    "orderNo": "WO-2026-1125-021",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-07",
    "cylinderUnit": "B6 缸",
    "engineRunningHours": 6820,
    "faultId": "FT-M40-093",
    "faultLevel": "高级",
    "sparePartsHint": "共轨喷油器(SP-011)×1只；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-011",
        "partName": "共轨喷油器",
        "spec": ">2000 bar",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L（B6 缸，RH 6820h）的 燃油喷射—喷油器 发生「喷油器针阀卡滞或限流阀截断失效」。MTU 20V 4000 M93L 喷油器：单缸剧烈敲缸/爆压异常或限流阀触发单缸断油失火。",
    "priority": "特急",
    "reportedBy": "交通艇 B · 钱工",
    "planCompleteTime": "2026-11-26 11:30",
    "status": "已派单",
    "createdAt": "2026-11-25 11:30",
    "updatedAt": "2026-11-25 12:00",
    "assigneeId": "ST-01",
    "assigneeName": "陈工",
    "assigneeSkillLevel": "高级",
    "dispatchedAt": "2026-11-25 12:00",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-6-1",
        "timestamp": "2026-11-25 11:30",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-12",
        "operatorName": "钱工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）喷油器 存在「喷油器针阀卡滞或限流阀截断失效」，已自动匹配【高级】故障等级及备件提示。"
      },
      {
        "id": "LOG-6-2",
        "timestamp": "2026-11-25 12:00",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【陈工（高级·轮机长）】承修。"
      }
    ]
  },
  {
    "id": "WO-2026-1125-020",
    "orderNo": "WO-2026-1125-020",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-05",
    "cylinderUnit": "#1 缸",
    "engineRunningHours": 18508,
    "faultId": "FT-G60-013",
    "faultLevel": "初级",
    "sparePartsHint": "密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "排气阀适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2（#1 缸，RH 18508h）的 配气机构—排气阀 发生「排气阀密封面轻微漏气」。MAN B&W 6G60ME-C9.2 排气阀：单缸排温偏高 15~25°C，示功图膨胀段轻微下垂。",
    "priority": "一般",
    "reportedBy": "远洋轮 A · 冯工",
    "planCompleteTime": "2026-11-27 10:15",
    "status": "维修中",
    "createdAt": "2026-11-25 10:15",
    "updatedAt": "2026-11-25 11:45",
    "assigneeId": "ST-08",
    "assigneeName": "吴工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-25 10:45",
    "startedAt": "2026-11-25 11:45",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "repairRecord": "已按标准工艺对 #1 缸 执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-7-1",
        "timestamp": "2026-11-25 10:15",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-13",
        "operatorName": "冯工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）排气阀 存在「排气阀密封面轻微漏气」，已自动匹配【初级】故障等级及备件提示。"
      },
      {
        "id": "LOG-7-2",
        "timestamp": "2026-11-25 10:45",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【吴工（中级·维修工程师）】承修。"
      },
      {
        "id": "LOG-7-3",
        "timestamp": "2026-11-25 11:45",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-08",
        "operatorName": "吴工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 #1 缸 开始「排气阀密封面轻微漏气」拆检作业。"
      }
    ]
  },
  {
    "id": "WO-2026-1124-019",
    "orderNo": "WO-2026-1124-019",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-02",
    "cylinderUnit": "#2 缸",
    "engineRunningHours": 12376,
    "faultId": "FT-W46-041",
    "faultLevel": "中级",
    "sparePartsHint": "气缸套密封圈(SP-009)×1只",
    "spareParts": [
      {
        "partCode": "SP-009",
        "partName": "气缸套密封圈",
        "spec": "橡胶 O 形圈",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F（#2 缸，RH 12376h）的 机体与缸盖—气缸套 发生「气缸套异常磨损与水侧穴蚀」。Wärtsilä 6L46F 气缸套：吊缸测量缸径椭圆度/圆柱度逼近极限，水侧可见点状穴蚀坑。",
    "priority": "紧急",
    "reportedBy": "远洋轮 A · 何工",
    "planCompleteTime": "2026-11-26 15:50",
    "status": "维修中",
    "createdAt": "2026-11-24 15:50",
    "updatedAt": "2026-11-24 17:20",
    "assigneeId": "ST-09",
    "assigneeName": "郑工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-24 16:20",
    "startedAt": "2026-11-24 17:20",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "repairRecord": "已按标准工艺对 #2 缸 执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-8-1",
        "timestamp": "2026-11-24 15:50",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-15",
        "operatorName": "何工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）气缸套 存在「气缸套异常磨损与水侧穴蚀」，已自动匹配【中级】故障等级及备件提示。"
      },
      {
        "id": "LOG-8-2",
        "timestamp": "2026-11-24 16:20",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【郑工（中级·维修工程师）】承修。"
      },
      {
        "id": "LOG-8-3",
        "timestamp": "2026-11-24 17:20",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-09",
        "operatorName": "郑工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 #2 缸 开始「气缸套异常磨损与水侧穴蚀」拆检作业。"
      }
    ]
  },
  {
    "id": "WO-2026-1124-018",
    "orderNo": "WO-2026-1124-018",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-11",
    "cylinderUnit": "T/C #1 增压器",
    "engineRunningHours": 6844,
    "faultId": "FT-M40-105",
    "faultLevel": "高级",
    "sparePartsHint": "顺序涡轮增压器总成(SP-EXT-CP-M40-11)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-11",
        "partName": "顺序涡轮增压器总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L（T/C #1 增压器，RH 6844h）的 增压系统—顺序涡轮增压器 发生「顺序增压切换翻板卡滞或副增压器失效」。MTU 20V 4000 M93L 顺序涡轮增压器：中高负荷切换两级增压时动力受限、排温骤升冒黑烟，ADEC 报切换故障。",
    "priority": "特急",
    "reportedBy": "交通艇 B · 赵工",
    "planCompleteTime": "2026-11-25 09:25",
    "status": "维修中",
    "createdAt": "2026-11-24 09:25",
    "updatedAt": "2026-11-24 19:55",
    "assigneeId": "ST-03",
    "assigneeName": "王工",
    "assigneeSkillLevel": "高级",
    "dispatchedAt": "2026-11-24 09:55",
    "startedAt": "2026-11-24 10:55",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "repairRecord": "已按标准工艺对 T/C #1 增压器 执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "rollbackCount": 1,
    "lastRollbackReason": "高负荷切换两级顺序增压试车时出现轻微喘振、增压压力波动超 8%，判定试车不通过，退回维修中复查切换阀执行器并重新动平衡。",
    "logs": [
      {
        "id": "LOG-9-1",
        "timestamp": "2026-11-24 09:25",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-11",
        "operatorName": "赵工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）顺序涡轮增压器 存在「顺序增压切换翻板卡滞或副增压器失效」，已自动匹配【高级】故障等级及备件提示。"
      },
      {
        "id": "LOG-9-2",
        "timestamp": "2026-11-24 09:55",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【王工（高级·维修班长）】承修。"
      },
      {
        "id": "LOG-9-3",
        "timestamp": "2026-11-24 10:55",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-03",
        "operatorName": "王工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 交通艇 B 机舱对 T/C #1 增压器 开始「顺序增压切换翻板卡滞或副增压器失效」拆检作业。"
      },
      {
        "id": "LOG-9-4",
        "timestamp": "2026-11-24 17:25",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-03",
        "operatorName": "王工",
        "operatorRole": "维修人员",
        "actionLabel": "完工提请试车",
        "comment": "首次完成顺序增压器拆解清理与换件，申请系泊带载试车。"
      },
      {
        "id": "LOG-9-5",
        "timestamp": "2026-11-24 19:55",
        "fromStatus": "试车中",
        "toStatus": "维修中",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车不通过回退",
        "comment": "高负荷切换两级顺序增压试车时出现轻微喘振、增压压力波动超 8%，判定试车不通过，退回维修中复查切换阀执行器并重新动平衡。",
        "isRollback": true
      }
    ]
  },
  {
    "id": "WO-2026-1123-017",
    "orderNo": "WO-2026-1123-017",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-09",
    "cylinderUnit": "主滑油管系单元",
    "engineRunningHours": 18532,
    "faultId": "FT-G60-026",
    "faultLevel": "中级",
    "sparePartsHint": "机油泵维修组件(SP-EXT-CP-G60-09)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-09",
        "partName": "机油泵维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2（主滑油管系单元，RH 18532h）的 润滑系统—机油泵 发生「机油泵齿轮磨损泵效下降」。MAN B&W 6G60ME-C9.2 机油泵：热机工况下主滑油压力偏低，需频繁调高调压阀。",
    "priority": "紧急",
    "reportedBy": "远洋轮 A · 钱工",
    "planCompleteTime": "2026-11-25 17:40",
    "status": "试车中",
    "createdAt": "2026-11-23 17:40",
    "updatedAt": "2026-11-24 00:40",
    "assigneeId": "ST-02",
    "assigneeName": "李工",
    "assigneeSkillLevel": "高级",
    "dispatchedAt": "2026-11-23 18:10",
    "startedAt": "2026-11-23 19:10",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-24 00:40",
    "repairRecord": "已按标准工艺对 主滑油管系单元 执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "repairHours": 5,
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-10-1",
        "timestamp": "2026-11-23 17:40",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-12",
        "operatorName": "钱工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）机油泵 存在「机油泵齿轮磨损泵效下降」，已自动匹配【中级】故障等级及备件提示。"
      },
      {
        "id": "LOG-10-2",
        "timestamp": "2026-11-23 18:10",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【李工（高级·机务主管）】承修。"
      },
      {
        "id": "LOG-10-3",
        "timestamp": "2026-11-23 19:10",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 主滑油管系单元 开始「机油泵齿轮磨损泵效下降」拆检作业。"
      },
      {
        "id": "LOG-10-4",
        "timestamp": "2026-11-24 00:40",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 5 小时，提请主管主持试车验收。"
      }
    ]
  },
  {
    "id": "WO-2026-1123-016",
    "orderNo": "WO-2026-1123-016",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-04",
    "cylinderUnit": "#5 缸",
    "engineRunningHours": 12400,
    "faultId": "FT-W46-046",
    "faultLevel": "初级",
    "sparePartsHint": "密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "连杆轴承适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F（#5 缸，RH 12400h）的 曲柄连杆—连杆轴承 发生「连杆轴承油温偏高与微弱异响」。Wärtsilä 6L46F 连杆轴承：单缸曲柄销回油温度较均温偏高 4~6°C，曲轴箱听诊轻微杂音。",
    "priority": "一般",
    "reportedBy": "远洋轮 A · 冯工",
    "planCompleteTime": "2026-11-25 13:10",
    "status": "试车中",
    "createdAt": "2026-11-23 13:10",
    "updatedAt": "2026-11-23 17:40",
    "assigneeId": "ST-10",
    "assigneeName": "黄工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-23 13:40",
    "startedAt": "2026-11-23 14:40",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-23 17:40",
    "repairRecord": "已按标准工艺对 #5 缸 执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "repairHours": 2.5,
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-11-1",
        "timestamp": "2026-11-23 13:10",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-13",
        "operatorName": "冯工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）连杆轴承 存在「连杆轴承油温偏高与微弱异响」，已自动匹配【初级】故障等级及备件提示。"
      },
      {
        "id": "LOG-11-2",
        "timestamp": "2026-11-23 13:40",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【黄工（中级·轮机员）】承修。"
      },
      {
        "id": "LOG-11-3",
        "timestamp": "2026-11-23 14:40",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-10",
        "operatorName": "黄工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 #5 缸 开始「连杆轴承油温偏高与微弱异响」拆检作业。"
      },
      {
        "id": "LOG-11-4",
        "timestamp": "2026-11-23 17:40",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-10",
        "operatorName": "黄工",
        "operatorRole": "维修人员",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 2.5 小时，提请主管主持试车验收。"
      }
    ]
  },
  {
    "id": "WO-2026-1122-015",
    "orderNo": "WO-2026-1122-015",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-01",
    "cylinderUnit": "B2 缸",
    "engineRunningHours": 6868,
    "faultId": "FT-M40-075",
    "faultLevel": "高级",
    "sparePartsHint": "气缸盖总成(SP-EXT-CP-M40-01)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-M40-01",
        "partName": "气缸盖总成",
        "spec": "MTU 20V 4000 M93L 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L（B2 缸，RH 6868h）的 机体与缸盖—气缸盖 发生「气缸盖火力面裂纹或冷却水串漏」。MTU 20V 4000 M93L 气缸盖：排气持续冒白烟、膨胀水箱液位下降或水压试验保压失败，存在停机风险。",
    "priority": "特急",
    "reportedBy": "交通艇 B · 何工",
    "planCompleteTime": "2026-11-23 10:55",
    "status": "试车中",
    "createdAt": "2026-11-22 10:55",
    "updatedAt": "2026-11-22 23:55",
    "assigneeId": "ST-04",
    "assigneeName": "孙工",
    "assigneeSkillLevel": "高级",
    "dispatchedAt": "2026-11-22 11:25",
    "startedAt": "2026-11-22 12:25",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-22 23:55",
    "repairRecord": "已按标准工艺对 B2 缸 执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "repairHours": 11,
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-12-1",
        "timestamp": "2026-11-22 10:55",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-15",
        "operatorName": "何工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）气缸盖 存在「气缸盖火力面裂纹或冷却水串漏」，已自动匹配【高级】故障等级及备件提示。"
      },
      {
        "id": "LOG-12-2",
        "timestamp": "2026-11-22 11:25",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【孙工（高级·轮机长）】承修。"
      },
      {
        "id": "LOG-12-3",
        "timestamp": "2026-11-22 12:25",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-04",
        "operatorName": "孙工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 交通艇 B 机舱对 B2 缸 开始「气缸盖火力面裂纹或冷却水串漏」拆检作业。"
      },
      {
        "id": "LOG-12-4",
        "timestamp": "2026-11-22 23:55",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-04",
        "operatorName": "孙工",
        "operatorRole": "维修人员",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 11 小时，提请主管主持试车验收。"
      }
    ]
  },
  {
    "id": "WO-2026-1122-014",
    "orderNo": "WO-2026-1122-014",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-11",
    "cylinderUnit": "T/C #1 增压器",
    "engineRunningHours": 18556,
    "faultId": "FT-G60-032",
    "faultLevel": "中级",
    "sparePartsHint": "涡轮增压器维修组件(SP-EXT-CP-G60-11)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-11",
        "partName": "涡轮增压器维修组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2（T/C #1 增压器，RH 18556h）的 增压系统—涡轮增压器 发生「涡轮叶轮积垢与增压效率下降」。MAN B&W 6G60ME-C9.2 涡轮增压器：相同负荷下增压器转速偏低、全机排温普遍上升 15~25°C。",
    "priority": "紧急",
    "reportedBy": "远洋轮 A · 赵工",
    "planCompleteTime": "2026-11-24 08:30",
    "status": "已验收",
    "createdAt": "2026-11-22 08:30",
    "updatedAt": "2026-11-22 18:30",
    "assigneeId": "ST-05",
    "assigneeName": "周工",
    "assigneeSkillLevel": "高级",
    "dispatchedAt": "2026-11-22 09:00",
    "startedAt": "2026-11-22 10:00",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-22 16:30",
    "acceptedAt": "2026-11-22 18:30",
    "repairRecord": "已按标准工艺对 T/C #1 增压器 执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "repairHours": 6,
    "trialMetrics": {
      "exhaustTempC": 342,
      "pmaxBar": 168,
      "pcompBar": 132,
      "scavengePressureBar": 2.65,
      "lubeOilPressureBar": 4.2,
      "lubeOilTempC": 54
    },
    "acceptedBySignature": "李工 · 机务主管 (2/E)（2026-11-22 18:30 电子签验）",
    "satisfactionScore": 5,
    "acceptanceComment": "增压器负荷试车振动与扫气压力全部恢复标定值，验收通过。",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-13-1",
        "timestamp": "2026-11-22 08:30",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-11",
        "operatorName": "赵工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）涡轮增压器 存在「涡轮叶轮积垢与增压效率下降」，已自动匹配【中级】故障等级及备件提示。"
      },
      {
        "id": "LOG-13-2",
        "timestamp": "2026-11-22 09:00",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【周工（高级·机务主管）】承修。"
      },
      {
        "id": "LOG-13-3",
        "timestamp": "2026-11-22 10:00",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-05",
        "operatorName": "周工",
        "operatorRole": "维修主管",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 T/C #1 增压器 开始「涡轮叶轮积垢与增压效率下降」拆检作业。"
      },
      {
        "id": "LOG-13-4",
        "timestamp": "2026-11-22 16:30",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-05",
        "operatorName": "周工",
        "operatorRole": "维修主管",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 6 小时，提请主管主持试车验收。"
      },
      {
        "id": "LOG-13-5",
        "timestamp": "2026-11-22 18:30",
        "fromStatus": "试车中",
        "toStatus": "已验收",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车验收通过",
        "comment": "增压器负荷试车振动与扫气压力全部恢复标定值，验收通过。（核定工时 6h，客户满意度 5 分，签验：李工）"
      }
    ]
  },
  {
    "id": "WO-2026-1121-013",
    "orderNo": "WO-2026-1121-013",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-05",
    "cylinderUnit": "#2 缸",
    "engineRunningHours": 12424,
    "faultId": "FT-W46-049",
    "faultLevel": "初级",
    "sparePartsHint": "密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "进气阀适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F（#2 缸，RH 12424h）的 配气机构—进气阀 发生「进气阀间隙偏移与轻微漏气」。Wärtsilä 6L46F 进气阀：配气机构轻微敲击声，进气阀冷态间隙偏离说明书标准。",
    "priority": "一般",
    "reportedBy": "远洋轮 A · 钱工",
    "planCompleteTime": "2026-11-23 16:15",
    "status": "已验收",
    "createdAt": "2026-11-21 16:15",
    "updatedAt": "2026-11-21 22:15",
    "assigneeId": "ST-06",
    "assigneeName": "张工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-21 16:45",
    "startedAt": "2026-11-21 17:45",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-21 20:15",
    "acceptedAt": "2026-11-21 22:15",
    "repairRecord": "已按标准工艺对 #2 缸 执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "repairHours": 2,
    "trialMetrics": {
      "exhaustTempC": 385,
      "pmaxBar": 195,
      "pcompBar": 148,
      "scavengePressureBar": 2.95,
      "lubeOilPressureBar": 4.2,
      "lubeOilTempC": 54
    },
    "acceptedBySignature": "李工 · 机务主管 (2/E)（2026-11-21 22:15 电子签验）",
    "satisfactionScore": 5,
    "acceptanceComment": "进气阀更换密封件后试压无渗漏，单缸爆压均衡，验收通过。",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-14-1",
        "timestamp": "2026-11-21 16:15",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-12",
        "operatorName": "钱工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）进气阀 存在「进气阀间隙偏移与轻微漏气」，已自动匹配【初级】故障等级及备件提示。"
      },
      {
        "id": "LOG-14-2",
        "timestamp": "2026-11-21 16:45",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【张工（中级·维修工程师）】承修。"
      },
      {
        "id": "LOG-14-3",
        "timestamp": "2026-11-21 17:45",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-06",
        "operatorName": "张工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 #2 缸 开始「进气阀间隙偏移与轻微漏气」拆检作业。"
      },
      {
        "id": "LOG-14-4",
        "timestamp": "2026-11-21 20:15",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-06",
        "operatorName": "张工",
        "operatorRole": "维修人员",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 2 小时，提请主管主持试车验收。"
      },
      {
        "id": "LOG-14-5",
        "timestamp": "2026-11-21 22:15",
        "fromStatus": "试车中",
        "toStatus": "已验收",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车验收通过",
        "comment": "进气阀更换密封件后试压无渗漏，单缸爆压均衡，验收通过。（核定工时 2h，客户满意度 5 分，签验：李工）"
      }
    ]
  },
  {
    "id": "WO-2026-1121-012",
    "orderNo": "WO-2026-1121-012",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-10",
    "cylinderUnit": "主滑油管系单元",
    "engineRunningHours": 6892,
    "faultId": "FT-M40-101",
    "faultLevel": "中级",
    "sparePartsHint": "机油滤器滤芯(SP-014)×1只",
    "spareParts": [
      {
        "partCode": "SP-014",
        "partName": "机油滤器滤芯",
        "spec": "双联滑油滤器滤芯",
        "quantity": 1,
        "unit": "只",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L（主滑油管系单元，RH 6892h）的 润滑系统—机油滤器 发生「双联机油滤器脏堵旁通开启」。MTU 20V 4000 M93L 机油滤器：滤器压差高报、自动反冲洗频繁动作，滑油洁净度下降。",
    "priority": "紧急",
    "reportedBy": "交通艇 B · 冯工",
    "planCompleteTime": "2026-11-23 11:45",
    "status": "已验收",
    "createdAt": "2026-11-21 11:45",
    "updatedAt": "2026-11-21 19:15",
    "assigneeId": "ST-07",
    "assigneeName": "刘工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-21 12:15",
    "startedAt": "2026-11-21 13:15",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-21 17:15",
    "acceptedAt": "2026-11-21 19:15",
    "repairRecord": "已按标准工艺对 主滑油管系单元 执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "repairHours": 3.5,
    "trialMetrics": {
      "exhaustTempC": 430,
      "pmaxBar": 182,
      "pcompBar": 138,
      "scavengePressureBar": 2.95,
      "lubeOilPressureBar": 4.2,
      "lubeOilTempC": 54
    },
    "acceptedBySignature": "李工 · 机务主管 (2/E)（2026-11-21 19:15 电子签验）",
    "satisfactionScore": 4,
    "acceptanceComment": "机油滤器清洗换芯后压差恢复正常区间，验收合格。",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-15-1",
        "timestamp": "2026-11-21 11:45",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-13",
        "operatorName": "冯工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）机油滤器 存在「双联机油滤器脏堵旁通开启」，已自动匹配【中级】故障等级及备件提示。"
      },
      {
        "id": "LOG-15-2",
        "timestamp": "2026-11-21 12:15",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【刘工（中级·轮机员）】承修。"
      },
      {
        "id": "LOG-15-3",
        "timestamp": "2026-11-21 13:15",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-07",
        "operatorName": "刘工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 交通艇 B 机舱对 主滑油管系单元 开始「双联机油滤器脏堵旁通开启」拆检作业。"
      },
      {
        "id": "LOG-15-4",
        "timestamp": "2026-11-21 17:15",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-07",
        "operatorName": "刘工",
        "operatorRole": "维修人员",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 3.5 小时，提请主管主持试车验收。"
      },
      {
        "id": "LOG-15-5",
        "timestamp": "2026-11-21 19:15",
        "fromStatus": "试车中",
        "toStatus": "已验收",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车验收通过",
        "comment": "机油滤器清洗换芯后压差恢复正常区间，验收合格。（核定工时 3.5h，客户满意度 4 分，签验：李工）"
      }
    ]
  },
  {
    "id": "WO-2026-1120-011",
    "orderNo": "WO-2026-1120-011",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-07",
    "cylinderUnit": "#4 缸",
    "engineRunningHours": 18580,
    "faultId": "FT-G60-019",
    "faultLevel": "初级",
    "sparePartsHint": "密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "喷油器适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2（#4 缸，RH 18580h）的 燃油喷射—喷油器 发生「喷油器密封垫微渗或轻微滴油」。MAN B&W 6G60ME-C9.2 喷油器：喷油器座回油增多或排气略带黑烟，需校验启阀压力。",
    "priority": "一般",
    "reportedBy": "远洋轮 A · 何工",
    "planCompleteTime": "2026-11-22 14:20",
    "status": "已验收",
    "createdAt": "2026-11-20 14:20",
    "updatedAt": "2026-11-20 20:50",
    "assigneeId": "ST-08",
    "assigneeName": "吴工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-20 14:50",
    "startedAt": "2026-11-20 15:50",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-20 18:50",
    "acceptedAt": "2026-11-20 20:50",
    "repairRecord": "已按标准工艺对 #4 缸 执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "repairHours": 2.5,
    "trialMetrics": {
      "exhaustTempC": 342,
      "pmaxBar": 168,
      "pcompBar": 132,
      "scavengePressureBar": 2.65,
      "lubeOilPressureBar": 4.2,
      "lubeOilTempC": 54
    },
    "acceptedBySignature": "李工 · 机务主管 (2/E)（2026-11-20 20:50 电子签验）",
    "satisfactionScore": 5,
    "acceptanceComment": "【已验收·已复盘归档】喷油器密封垫片更换并复压试车通过，已完成根因复盘。",
    "reviewed": true,
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-16-1",
        "timestamp": "2026-11-20 14:20",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-15",
        "operatorName": "何工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）喷油器 存在「喷油器密封垫微渗或轻微滴油」，已自动匹配【初级】故障等级及备件提示。"
      },
      {
        "id": "LOG-16-2",
        "timestamp": "2026-11-20 14:50",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【吴工（中级·维修工程师）】承修。"
      },
      {
        "id": "LOG-16-3",
        "timestamp": "2026-11-20 15:50",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-08",
        "operatorName": "吴工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 #4 缸 开始「喷油器密封垫微渗或轻微滴油」拆检作业。"
      },
      {
        "id": "LOG-16-4",
        "timestamp": "2026-11-20 18:50",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-08",
        "operatorName": "吴工",
        "operatorRole": "维修人员",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 2.5 小时，提请主管主持试车验收。"
      },
      {
        "id": "LOG-16-5",
        "timestamp": "2026-11-20 20:50",
        "fromStatus": "试车中",
        "toStatus": "已验收",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车验收通过（已复盘）",
        "comment": "【已验收·已复盘归档】喷油器密封垫片更换并复压试车通过，已完成根因复盘。（核定工时 2.5h，客户满意度 5 分，签验：李工）"
      }
    ]
  },
  {
    "id": "WO-2026-1120-010",
    "orderNo": "WO-2026-1120-010",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-12",
    "cylinderUnit": "空冷器 #1",
    "engineRunningHours": 12448,
    "faultId": "FT-W46-072",
    "faultLevel": "高级",
    "sparePartsHint": "中冷器总成(SP-EXT-CP-W46-12)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-W46-12",
        "partName": "中冷器总成",
        "spec": "Wärtsilä 6L46F 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F（空冷器 #1，RH 12448h）的 增压系统—中冷器 发生「中冷器冷却芯体穿孔串液失效」。Wärtsilä 6L46F 中冷器：进气歧管进水、排气冒白烟且膨胀水箱失水，须解体更换中冷器总成。",
    "priority": "特急",
    "reportedBy": "远洋轮 A · 赵工",
    "planCompleteTime": "2026-11-21 09:00",
    "status": "已验收",
    "createdAt": "2026-11-20 09:00",
    "updatedAt": "2026-11-20 23:00",
    "assigneeId": "ST-01",
    "assigneeName": "陈工",
    "assigneeSkillLevel": "高级",
    "dispatchedAt": "2026-11-20 09:30",
    "startedAt": "2026-11-20 10:30",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-20 21:00",
    "acceptedAt": "2026-11-20 23:00",
    "repairRecord": "已按标准工艺对 空冷器 #1 执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "repairHours": 10,
    "trialMetrics": {
      "exhaustTempC": 385,
      "pmaxBar": 195,
      "pcompBar": 148,
      "scavengePressureBar": 2.95,
      "lubeOilPressureBar": 4.2,
      "lubeOilTempC": 54
    },
    "acceptedBySignature": "李工 · 机务主管 (2/E)（2026-11-20 23:00 电子签验）",
    "satisfactionScore": 5,
    "acceptanceComment": "【已验收·已复盘归档】中冷器解体更换总成后75%/100%负荷扫气温降达标，已完成复盘归档。",
    "reviewed": true,
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-17-1",
        "timestamp": "2026-11-20 09:00",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-11",
        "operatorName": "赵工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）中冷器 存在「中冷器冷却芯体穿孔串液失效」，已自动匹配【高级】故障等级及备件提示。"
      },
      {
        "id": "LOG-17-2",
        "timestamp": "2026-11-20 09:30",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【陈工（高级·轮机长）】承修。"
      },
      {
        "id": "LOG-17-3",
        "timestamp": "2026-11-20 10:30",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-01",
        "operatorName": "陈工",
        "operatorRole": "系统管理员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 空冷器 #1 开始「中冷器冷却芯体穿孔串液失效」拆检作业。"
      },
      {
        "id": "LOG-17-4",
        "timestamp": "2026-11-20 21:00",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-01",
        "operatorName": "陈工",
        "operatorRole": "系统管理员",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 10 小时，提请主管主持试车验收。"
      },
      {
        "id": "LOG-17-5",
        "timestamp": "2026-11-20 23:00",
        "fromStatus": "试车中",
        "toStatus": "已验收",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车验收通过（已复盘）",
        "comment": "【已验收·已复盘归档】中冷器解体更换总成后75%/100%负荷扫气温降达标，已完成复盘归档。（核定工时 10h，客户满意度 5 分，签验：李工）"
      }
    ]
  },
  {
    "id": "WO-2026-1119-009",
    "orderNo": "WO-2026-1119-009",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-03",
    "cylinderUnit": "B8 缸",
    "engineRunningHours": 6916,
    "faultId": "FT-M40-079",
    "faultLevel": "初级",
    "sparePartsHint": "密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "活塞组件适用密封件/垫片",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L（B8 缸，RH 6916h）的 曲柄连杆—活塞组件 发生「活塞环轻微窜气渗油」。MTU 20V 4000 M93L 活塞组件：扫气箱残油增多、单缸压缩压力 Pc 轻度偏低。",
    "priority": "一般",
    "reportedBy": "交通艇 B · 钱工",
    "planCompleteTime": "2026-11-21 15:35",
    "status": "已验收",
    "createdAt": "2026-11-19 15:35",
    "updatedAt": "2026-11-19 22:35",
    "assigneeId": "ST-09",
    "assigneeName": "郑工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-19 16:05",
    "startedAt": "2026-11-19 17:05",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-19 20:35",
    "acceptedAt": "2026-11-19 22:35",
    "repairRecord": "已按标准工艺对 B8 缸 执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "repairHours": 3,
    "trialMetrics": {
      "exhaustTempC": 430,
      "pmaxBar": 182,
      "pcompBar": 138,
      "scavengePressureBar": 2.95,
      "lubeOilPressureBar": 4.2,
      "lubeOilTempC": 54
    },
    "acceptedBySignature": "李工 · 机务主管 (2/E)（2026-11-19 22:35 电子签验）",
    "satisfactionScore": 5,
    "acceptanceComment": "【已验收·已复盘归档】活塞组件密封检修复装，系泊试车无窜气渗漏，已完成复盘归档。",
    "reviewed": true,
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-18-1",
        "timestamp": "2026-11-19 15:35",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-12",
        "operatorName": "钱工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）活塞组件 存在「活塞环轻微窜气渗油」，已自动匹配【初级】故障等级及备件提示。"
      },
      {
        "id": "LOG-18-2",
        "timestamp": "2026-11-19 16:05",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【郑工（中级·维修工程师）】承修。"
      },
      {
        "id": "LOG-18-3",
        "timestamp": "2026-11-19 17:05",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-09",
        "operatorName": "郑工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 交通艇 B 机舱对 B8 缸 开始「活塞环轻微窜气渗油」拆检作业。"
      },
      {
        "id": "LOG-18-4",
        "timestamp": "2026-11-19 20:35",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-09",
        "operatorName": "郑工",
        "operatorRole": "维修人员",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 3 小时，提请主管主持试车验收。"
      },
      {
        "id": "LOG-18-5",
        "timestamp": "2026-11-19 22:35",
        "fromStatus": "试车中",
        "toStatus": "已验收",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车验收通过（已复盘）",
        "comment": "【已验收·已复盘归档】活塞组件密封检修复装，系泊试车无窜气渗漏，已完成复盘归档。（核定工时 3h，客户满意度 5 分，签验：李工）"
      }
    ]
  },
  {
    "id": "WO-2026-1119-008",
    "orderNo": "WO-2026-1119-008",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-02",
    "cylinderUnit": "#1 缸",
    "engineRunningHours": 18604,
    "faultId": "FT-G60-006",
    "faultLevel": "高级",
    "sparePartsHint": "气缸套总成(SP-EXT-CP-G60-02)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-EXT-CP-G60-02",
        "partName": "气缸套总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件（需核实备件库编码）",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "待核实"
      },
      {
        "partCode": "SP-015",
        "partName": "密封垫片套装",
        "spec": "各部位密封件",
        "quantity": 1,
        "unit": "套",
        "stockStatus": "充足"
      }
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2（#1 缸，RH 18604h）的 机体与缸盖—气缸套 发生「气缸套拉缸擦伤或纵向裂纹」。MAN B&W 6G60ME-C9.2 气缸套：曲轴箱油雾浓度报警、扫气箱高温冒烟，镜检可见严重纵向拉伤或裂纹。",
    "priority": "特急",
    "reportedBy": "远洋轮 A · 冯工",
    "planCompleteTime": "2026-11-20 10:10",
    "status": "已验收",
    "createdAt": "2026-11-19 10:10",
    "updatedAt": "2026-11-20 05:10",
    "assigneeId": "ST-02",
    "assigneeName": "李工",
    "assigneeSkillLevel": "高级",
    "dispatchedAt": "2026-11-19 10:40",
    "startedAt": "2026-11-19 11:40",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "submittedForTestAt": "2026-11-20 03:10",
    "acceptedAt": "2026-11-20 05:10",
    "repairRecord": "已按标准工艺对 #1 缸 执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "repairHours": 15,
    "trialMetrics": {
      "exhaustTempC": 342,
      "pmaxBar": 168,
      "pcompBar": 132,
      "scavengePressureBar": 2.65,
      "lubeOilPressureBar": 4.2,
      "lubeOilTempC": 54
    },
    "acceptedBySignature": "陈工 · 轮机长 (C/E)（2026-11-20 05:10 电子签验）",
    "satisfactionScore": 5,
    "acceptanceComment": "气缸套吊缸更换与磨合试车指标优良，船方高度满意，验收闭环。",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-19-1",
        "timestamp": "2026-11-19 10:10",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-13",
        "operatorName": "冯工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）气缸套 存在「气缸套拉缸擦伤或纵向裂纹」，已自动匹配【高级】故障等级及备件提示。"
      },
      {
        "id": "LOG-19-2",
        "timestamp": "2026-11-19 10:40",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【李工（高级·机务主管）】承修。"
      },
      {
        "id": "LOG-19-3",
        "timestamp": "2026-11-19 11:40",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 #1 缸 开始「气缸套拉缸擦伤或纵向裂纹」拆检作业。"
      },
      {
        "id": "LOG-19-4",
        "timestamp": "2026-11-20 03:10",
        "fromStatus": "维修中",
        "toStatus": "试车中",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "完工提请试车",
        "comment": "维修与换件复装完毕，申报实际工时 15 小时，提请主管主持试车验收。"
      },
      {
        "id": "LOG-19-5",
        "timestamp": "2026-11-20 05:10",
        "fromStatus": "试车中",
        "toStatus": "已验收",
        "operatorId": "ST-01",
        "operatorName": "陈工",
        "operatorRole": "系统管理员",
        "actionLabel": "试车验收通过",
        "comment": "气缸套吊缸更换与磨合试车指标优良，船方高度满意，验收闭环。（核定工时 15h，客户满意度 5 分，签验：陈工）"
      }
    ]
  },
  {
    "id": "WO-2026-1118-007",
    "orderNo": "WO-2026-1118-007",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-08",
    "cylinderUnit": "#2 缸",
    "engineRunningHours": 12472,
    "faultId": "FT-W46-059",
    "faultLevel": "中级",
    "sparePartsHint": "喷油泵柱塞偶件(SP-007)×1副",
    "spareParts": [
      {
        "partCode": "SP-007",
        "partName": "喷油泵柱塞偶件",
        "spec": "双柱塞",
        "quantity": 1,
        "unit": "副",
        "stockStatus": "偏低"
      }
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F（#2 缸，RH 12472h）的 燃油喷射—喷油泵 发生「喷油泵柱塞偶件磨损压力衰减」。Wärtsilä 6L46F 喷油泵：单缸爆发压力 Pmax 偏低、供油量不均，负荷平衡偏差增大。",
    "priority": "紧急",
    "reportedBy": "远洋轮 A · 何工",
    "planCompleteTime": "2026-11-20 16:50",
    "status": "维修中",
    "createdAt": "2026-11-18 16:50",
    "updatedAt": "2026-11-18 18:20",
    "assigneeId": "ST-10",
    "assigneeName": "黄工",
    "assigneeSkillLevel": "中级",
    "dispatchedAt": "2026-11-18 17:20",
    "startedAt": "2026-11-18 18:20",
    "lotoChecklist": [
      "盘车机已合上并完成挂牌上锁（LOTO）",
      "起动空气主阀已关闭并彻底泄放残压",
      "燃油 / 滑油 / 冷却水对应管路已可靠隔离泄压"
    ],
    "repairRecord": "已按标准工艺对 #2 缸 执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "rollbackCount": 0,
    "logs": [
      {
        "id": "LOG-20-1",
        "timestamp": "2026-11-18 16:50",
        "fromStatus": "新建",
        "toStatus": "待派单",
        "operatorId": "ST-15",
        "operatorName": "何工",
        "operatorRole": "实习轮机员",
        "actionLabel": "创建维修工单",
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）喷油泵 存在「喷油泵柱塞偶件磨损压力衰减」，已自动匹配【中级】故障等级及备件提示。"
      },
      {
        "id": "LOG-20-2",
        "timestamp": "2026-11-18 17:20",
        "fromStatus": "待派单",
        "toStatus": "已派单",
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "按等级派工",
        "comment": "按故障等级规则指派给【黄工（中级·轮机员）】承修。"
      },
      {
        "id": "LOG-20-3",
        "timestamp": "2026-11-18 18:20",
        "fromStatus": "已派单",
        "toStatus": "维修中",
        "operatorId": "ST-10",
        "operatorName": "黄工",
        "operatorRole": "维修人员",
        "actionLabel": "接单开工（LOTO 已核验）",
        "comment": "已完成 3 项 LOTO 挂牌隔离安全确认，抵达 远洋轮 A 机舱对 #2 缸 开始「喷油泵柱塞偶件磨损压力衰减」拆检作业。"
      }
    ]
  }
];
