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
    "lastOverhaulDate": "2026-03-10",
    "nextMaintenanceDate": "2027-01-15",
    "status": "维护中",
    "description": "MAN Energy Solutions 低速二冲程电控共轨主柴油机，采用超长冲程与 ME-C 液压排气阀驱动技术，状态重点关注。"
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
    "lastOverhaulDate": "2026-08-12",
    "nextMaintenanceDate": "2027-03-10",
    "status": "运行中",
    "description": "MTU 4000 系列高速大功率船用推进主机，配置 >2000 bar 高压共轨喷射与两级顺序涡轮增压系统。"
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
    "recommendedSpareCode": "SP-MAN-ASM",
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
    "recommendedSpareCode": "SP-MAN-ASM",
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
    "recommendedSpareCode": "SP-MAN-ASM",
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
    "recommendedSpareCode": "SP-MAN-ASM",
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
    "recommendedSpareCode": "SP-MAN-ASM",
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
    "recommendedSpareCode": "SP-MAN-ASM",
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
    "recommendedSpareCode": "SP-WÄR-ASM",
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
    "recommendedSpareCode": "SP-WÄR-ASM",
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
    "recommendedSpareCode": "SP-WÄR-ASM",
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
    "recommendedSpareCode": "SP-WÄR-ASM",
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
    "recommendedSpareCode": "SP-WÄR-ASM",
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
    "recommendedSpareCode": "SP-MTU-ASM",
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
    "recommendedSpareCode": "SP-MTU-ASM",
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
    "recommendedSpareCode": "SP-MTU-ASM",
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
    "recommendedSpareCode": "SP-MTU-ASM",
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
    "recommendedSpareCode": "SP-MTU-ASM",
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
    "recommendedSpareCode": "SP-MTU-ASM",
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
    "recommendedSpareCode": "SP-MTU-ASM",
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
    "faultName": "气缸盖密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸盖出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "气缸盖磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸盖运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "气缸盖卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸盖发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "气缸套密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸套出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "气缸套磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸套运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "气缸套组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    "id": "FT-G60-006",
    "code": "FT-G60-006",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-02",
    "faultName": "气缸套卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 气缸套发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "气缸套总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-G60-007",
    "code": "FT-G60-007",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-03",
    "faultName": "活塞组件密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 活塞组件出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "活塞组件磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 活塞组件运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "活塞组件卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 活塞组件发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "主轴承密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 主轴承出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "主轴承磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 主轴承运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "主轴承卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 主轴承发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "排气阀密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 排气阀出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "排气阀磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 排气阀运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "排气阀卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 排气阀发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "液压驱动单元密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 液压驱动单元出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "液压驱动单元磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 液压驱动单元运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "液压驱动单元组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    "id": "FT-G60-018",
    "code": "FT-G60-018",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-03",
    "componentId": "CP-G60-06",
    "faultName": "液压驱动单元卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 液压驱动单元发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "液压驱动单元总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-G60-019",
    "code": "FT-G60-019",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-07",
    "faultName": "喷油器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 喷油器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "喷油器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 喷油器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "喷油器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 喷油器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "高压油泵密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 高压油泵出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "高压油泵磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 高压油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "高压油泵组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    "id": "FT-G60-024",
    "code": "FT-G60-024",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-08",
    "faultName": "高压油泵卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 高压油泵发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "高压油泵总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-G60-025",
    "code": "FT-G60-025",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-09",
    "faultName": "机油泵密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油泵出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "机油泵磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "机油泵组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    "id": "FT-G60-027",
    "code": "FT-G60-027",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-09",
    "faultName": "机油泵卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油泵发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "机油泵总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-G60-028",
    "code": "FT-G60-028",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-05",
    "componentId": "CP-G60-10",
    "faultName": "机油滤器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油滤器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "机油滤器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油滤器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "机油滤器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 机油滤器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "涡轮增压器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 涡轮增压器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "涡轮增压器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 涡轮增压器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "涡轮增压器组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    "id": "FT-G60-033",
    "code": "FT-G60-033",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-11",
    "faultName": "涡轮增压器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 涡轮增压器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "涡轮增压器总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-G60-034",
    "code": "FT-G60-034",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-12",
    "faultName": "空冷器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 空冷器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "空冷器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 空冷器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "空冷器组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    "id": "FT-G60-036",
    "code": "FT-G60-036",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-06",
    "componentId": "CP-G60-12",
    "faultName": "空冷器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MAN B&W 6G60ME-C9.2 空冷器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "空冷器总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-W46-037",
    "code": "FT-W46-037",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-01",
    "faultName": "气缸盖密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 气缸盖出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "气缸盖磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 气缸盖运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "气缸盖组件",
        "spec": "Wärtsilä 6L46F 专用标准件",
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
    "id": "FT-W46-039",
    "code": "FT-W46-039",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-01",
    "faultName": "气缸盖卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 气缸盖发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "气缸盖总成",
        "spec": "Wärtsilä 6L46F 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-W46-040",
    "code": "FT-W46-040",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-02",
    "faultName": "气缸套密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 气缸套出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "气缸套磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 气缸套运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "气缸套卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 气缸套发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "活塞组件密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 活塞组件出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "活塞组件磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 活塞组件运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "活塞组件组件",
        "spec": "Wärtsilä 6L46F 专用标准件",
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
    "id": "FT-W46-045",
    "code": "FT-W46-045",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-03",
    "faultName": "活塞组件卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 活塞组件发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "活塞组件总成",
        "spec": "Wärtsilä 6L46F 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-W46-046",
    "code": "FT-W46-046",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-02",
    "componentId": "CP-W46-04",
    "faultName": "连杆轴承密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 连杆轴承出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "连杆轴承磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 连杆轴承运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "连杆轴承卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 连杆轴承发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "进气阀密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 进气阀出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "进气阀磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 进气阀运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "进气阀卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 进气阀发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "排气阀密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 排气阀出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "排气阀磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 排气阀运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "排气阀卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 排气阀发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "喷油器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 喷油器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "喷油器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 喷油器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "喷油器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 喷油器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "喷油泵密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 喷油泵出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "喷油泵磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 喷油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "喷油泵卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 喷油泵发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "机油泵密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 机油泵出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "机油泵磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 机油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "机油泵组件",
        "spec": "Wärtsilä 6L46F 专用标准件",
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
    "id": "FT-W46-063",
    "code": "FT-W46-063",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-09",
    "faultName": "机油泵卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 机油泵发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "机油泵总成",
        "spec": "Wärtsilä 6L46F 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-W46-064",
    "code": "FT-W46-064",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-05",
    "componentId": "CP-W46-10",
    "faultName": "机油滤器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 机油滤器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "机油滤器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 机油滤器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "机油滤器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 机油滤器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "涡轮增压器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 涡轮增压器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "涡轮增压器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 涡轮增压器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "涡轮增压器组件",
        "spec": "Wärtsilä 6L46F 专用标准件",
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
    "id": "FT-W46-069",
    "code": "FT-W46-069",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-11",
    "faultName": "涡轮增压器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 涡轮增压器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "涡轮增压器总成",
        "spec": "Wärtsilä 6L46F 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-W46-070",
    "code": "FT-W46-070",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-12",
    "faultName": "中冷器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "Wärtsilä 6L46F 中冷器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "中冷器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "Wärtsilä 6L46F 中冷器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "中冷器组件",
        "spec": "Wärtsilä 6L46F 专用标准件",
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
    "id": "FT-W46-072",
    "code": "FT-W46-072",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-12",
    "faultName": "中冷器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "Wärtsilä 6L46F 中冷器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "中冷器总成",
        "spec": "Wärtsilä 6L46F 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-M40-073",
    "code": "FT-M40-073",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-01",
    "faultName": "气缸盖密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸盖出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "气缸盖磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸盖运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "气缸盖组件",
        "spec": "MTU 20V 4000 M93L 专用标准件",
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
    "id": "FT-M40-075",
    "code": "FT-M40-075",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-01",
    "faultName": "气缸盖卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸盖发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "气缸盖总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-M40-076",
    "code": "FT-M40-076",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-02",
    "faultName": "气缸套密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸套出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "气缸套磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸套运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "气缸套组件",
        "spec": "MTU 20V 4000 M93L 专用标准件",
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
    "id": "FT-M40-078",
    "code": "FT-M40-078",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-01",
    "componentId": "CP-M40-02",
    "faultName": "气缸套卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 气缸套发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "气缸套总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-M40-079",
    "code": "FT-M40-079",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-03",
    "faultName": "活塞组件密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 活塞组件出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "活塞组件磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 活塞组件运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "活塞组件卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 活塞组件发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "连杆轴承密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 连杆轴承出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "连杆轴承磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 连杆轴承运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "连杆轴承组件",
        "spec": "MTU 20V 4000 M93L 专用标准件",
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
    "id": "FT-M40-084",
    "code": "FT-M40-084",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-04",
    "faultName": "连杆轴承卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 连杆轴承发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "连杆轴承总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-M40-085",
    "code": "FT-M40-085",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-05",
    "faultName": "进气阀密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 进气阀出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "进气阀磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 进气阀运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "进气阀卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 进气阀发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "排气阀密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 排气阀出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "排气阀磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 排气阀运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "排气阀卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 排气阀发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "喷油器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 喷油器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "喷油器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 喷油器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "喷油器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 喷油器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "高压油泵密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 高压油泵出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "高压油泵磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 高压油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "高压油泵组件",
        "spec": "MTU 20V 4000 M93L 专用标准件",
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
    "id": "FT-M40-096",
    "code": "FT-M40-096",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-04",
    "componentId": "CP-M40-08",
    "faultName": "高压油泵卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 高压油泵发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "高压油泵总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-M40-097",
    "code": "FT-M40-097",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-09",
    "faultName": "机油泵密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 机油泵出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "机油泵磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 机油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "机油泵组件",
        "spec": "MTU 20V 4000 M93L 专用标准件",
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
    "id": "FT-M40-099",
    "code": "FT-M40-099",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-09",
    "faultName": "机油泵卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 机油泵发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "机油泵总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-M40-100",
    "code": "FT-M40-100",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-10",
    "faultName": "机油滤器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 机油滤器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "机油滤器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 机油滤器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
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
    "faultName": "机油滤器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 机油滤器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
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
    "faultName": "顺序涡轮增压器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 顺序涡轮增压器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "顺序涡轮增压器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 顺序涡轮增压器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "顺序涡轮增压器组件",
        "spec": "MTU 20V 4000 M93L 专用标准件",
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
    "id": "FT-M40-105",
    "code": "FT-M40-105",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-11",
    "faultName": "顺序涡轮增压器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 顺序涡轮增压器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "顺序涡轮增压器总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "id": "FT-M40-106",
    "code": "FT-M40-106",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-12",
    "faultName": "中冷器密封渗漏",
    "faultLevel": "初级",
    "symptomSummary": "MTU 20V 4000 M93L 中冷器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
    "possibleCauses": "密封垫片老化硬化、紧固螺栓松动或滤芯脏堵。",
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
    "faultName": "中冷器磨损/性能下降",
    "faultLevel": "中级",
    "symptomSummary": "MTU 20V 4000 M93L 中冷器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
    "possibleCauses": "长期交变热负荷磨粒磨损、润滑油膜衰减或零部件疲劳。",
    "troubleshootingSteps": "1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "estimatedHours": 5,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "中冷器组件",
        "spec": "MTU 20V 4000 M93L 专用标准件",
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
    "id": "FT-M40-108",
    "code": "FT-M40-108",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-12",
    "faultName": "中冷器卡滞/失效",
    "faultLevel": "高级",
    "symptomSummary": "MTU 20V 4000 M93L 中冷器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
    "possibleCauses": "极端工况咬死卡滞、驱动执行机构失效或金属疲劳损伤。",
    "troubleshootingSteps": "1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "estimatedHours": 10,
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "中冷器总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2 的 机体与缸盖—气缸盖 发生「气缸盖密封渗漏」。MAN B&W 6G60ME-C9.2 气缸盖出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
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
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）气缸盖 存在「气缸盖密封渗漏」，已自动匹配【初级】故障等级及备件提示。"
      }
    ]
  },
  {
    "id": "WO-2026-1127-025",
    "orderNo": "WO-2026-1127-025",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-07",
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
    "faultDescription": "远洋轮 A Wärtsilä 6L46F 的 燃油喷射—喷油器 发生「喷油器磨损/性能下降」。Wärtsilä 6L46F 喷油器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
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
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）喷油器 存在「喷油器磨损/性能下降」，已自动匹配【中级】故障等级及备件提示。"
      }
    ]
  },
  {
    "id": "WO-2026-1127-024",
    "orderNo": "WO-2026-1127-024",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-03",
    "componentId": "CP-M40-06",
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
    "faultDescription": "交通艇 B MTU 20V 4000 M93L 的 配气机构—排气阀 发生「排气阀卡滞/失效」。MTU 20V 4000 M93L 排气阀发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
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
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）排气阀 存在「排气阀卡滞/失效」，已自动匹配【高级】故障等级及备件提示。"
      }
    ]
  },
  {
    "id": "WO-2026-1126-023",
    "orderNo": "WO-2026-1126-023",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-02",
    "componentId": "CP-G60-03",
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
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2 的 曲柄连杆—活塞组件 发生「活塞组件磨损/性能下降」。MAN B&W 6G60ME-C9.2 活塞组件运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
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
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）活塞组件 存在「活塞组件磨损/性能下降」，已自动匹配【中级】故障等级及备件提示。"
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
    "faultDescription": "远洋轮 A Wärtsilä 6L46F 的 润滑系统—机油滤器 发生「机油滤器密封渗漏」。Wärtsilä 6L46F 机油滤器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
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
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）机油滤器 存在「机油滤器密封渗漏」，已自动匹配【初级】故障等级及备件提示。"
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
    "faultDescription": "交通艇 B MTU 20V 4000 M93L 的 燃油喷射—喷油器 发生「喷油器卡滞/失效」。MTU 20V 4000 M93L 喷油器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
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
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）喷油器 存在「喷油器卡滞/失效」，已自动匹配【高级】故障等级及备件提示。"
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
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2 的 配气机构—排气阀 发生「排气阀密封渗漏」。MAN B&W 6G60ME-C9.2 排气阀出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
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
    "repairRecord": "已按标准工艺执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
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
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）排气阀 存在「排气阀密封渗漏」，已自动匹配【初级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「排气阀密封渗漏」拆检作业。"
      }
    ]
  },
  {
    "id": "WO-2026-1124-019",
    "orderNo": "WO-2026-1124-019",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-01",
    "componentId": "CP-W46-02",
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
    "faultDescription": "远洋轮 A Wärtsilä 6L46F 的 机体与缸盖—气缸套 发生「气缸套磨损/性能下降」。Wärtsilä 6L46F 气缸套运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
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
    "repairRecord": "已按标准工艺执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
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
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）气缸套 存在「气缸套磨损/性能下降」，已自动匹配【中级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「气缸套磨损/性能下降」拆检作业。"
      }
    ]
  },
  {
    "id": "WO-2026-1124-018",
    "orderNo": "WO-2026-1124-018",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-06",
    "componentId": "CP-M40-11",
    "faultId": "FT-M40-105",
    "faultLevel": "高级",
    "sparePartsHint": "顺序涡轮增压器总成(SP-MTU-ASM)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "顺序涡轮增压器总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L 的 增压系统—顺序涡轮增压器 发生「顺序涡轮增压器卡滞/失效」。MTU 20V 4000 M93L 顺序涡轮增压器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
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
    "repairRecord": "已按标准工艺执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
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
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）顺序涡轮增压器 存在「顺序涡轮增压器卡滞/失效」，已自动匹配【高级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 交通艇 B 机舱并按标准工艺开始「顺序涡轮增压器卡滞/失效」拆检作业。"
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
    "faultId": "FT-G60-026",
    "faultLevel": "中级",
    "sparePartsHint": "机油泵组件(SP-MAN-ASM)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "机油泵组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2 的 润滑系统—机油泵 发生「机油泵磨损/性能下降」。MAN B&W 6G60ME-C9.2 机油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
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
    "submittedForTestAt": "2026-11-24 00:40",
    "repairRecord": "已按标准工艺执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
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
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）机油泵 存在「机油泵磨损/性能下降」，已自动匹配【中级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「机油泵磨损/性能下降」拆检作业。"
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
    "faultDescription": "远洋轮 A Wärtsilä 6L46F 的 曲柄连杆—连杆轴承 发生「连杆轴承密封渗漏」。Wärtsilä 6L46F 连杆轴承出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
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
    "submittedForTestAt": "2026-11-23 17:40",
    "repairRecord": "已按标准工艺执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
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
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）连杆轴承 存在「连杆轴承密封渗漏」，已自动匹配【初级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「连杆轴承密封渗漏」拆检作业。"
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
    "faultId": "FT-M40-075",
    "faultLevel": "高级",
    "sparePartsHint": "气缸盖总成(SP-MTU-ASM)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-MTU-ASM",
        "partName": "气缸盖总成",
        "spec": "MTU 20V 4000 M93L 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    ],
    "faultDescription": "交通艇 B MTU 20V 4000 M93L 的 机体与缸盖—气缸盖 发生「气缸盖卡滞/失效」。MTU 20V 4000 M93L 气缸盖发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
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
    "submittedForTestAt": "2026-11-22 23:55",
    "repairRecord": "已按标准工艺执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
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
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）气缸盖 存在「气缸盖卡滞/失效」，已自动匹配【高级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 交通艇 B 机舱并按标准工艺开始「气缸盖卡滞/失效」拆检作业。"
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
    "faultId": "FT-G60-032",
    "faultLevel": "中级",
    "sparePartsHint": "涡轮增压器组件(SP-MAN-ASM)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "涡轮增压器组件",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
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
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2 的 增压系统—涡轮增压器 发生「涡轮增压器磨损/性能下降」。MAN B&W 6G60ME-C9.2 涡轮增压器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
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
    "submittedForTestAt": "2026-11-22 16:30",
    "acceptedAt": "2026-11-22 18:30",
    "repairRecord": "已按标准工艺执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "repairHours": 6,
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
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）涡轮增压器 存在「涡轮增压器磨损/性能下降」，已自动匹配【中级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「涡轮增压器磨损/性能下降」拆检作业。"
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
        "comment": "增压器负荷试车振动与扫气压力全部恢复标定值，验收通过。（核定工时 6h，客户满意度 5 分）"
      }
    ]
  },
  {
    "id": "WO-2026-1121-013",
    "orderNo": "WO-2026-1121-013",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-03",
    "componentId": "CP-W46-05",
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
    "faultDescription": "远洋轮 A Wärtsilä 6L46F 的 配气机构—进气阀 发生「进气阀密封渗漏」。Wärtsilä 6L46F 进气阀出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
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
    "submittedForTestAt": "2026-11-21 20:15",
    "acceptedAt": "2026-11-21 22:15",
    "repairRecord": "已按标准工艺执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "repairHours": 2,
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
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）进气阀 存在「进气阀密封渗漏」，已自动匹配【初级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「进气阀密封渗漏」拆检作业。"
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
        "comment": "进气阀更换密封件后试压无渗漏，单缸爆压均衡，验收通过。（核定工时 2h，客户满意度 5 分）"
      }
    ]
  },
  {
    "id": "WO-2026-1121-012",
    "orderNo": "WO-2026-1121-012",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-05",
    "componentId": "CP-M40-10",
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
    "faultDescription": "交通艇 B MTU 20V 4000 M93L 的 润滑系统—机油滤器 发生「机油滤器磨损/性能下降」。MTU 20V 4000 M93L 机油滤器运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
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
    "submittedForTestAt": "2026-11-21 17:15",
    "acceptedAt": "2026-11-21 19:15",
    "repairRecord": "已按标准工艺执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
    "repairHours": 3.5,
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
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）机油滤器 存在「机油滤器磨损/性能下降」，已自动匹配【中级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 交通艇 B 机舱并按标准工艺开始「机油滤器磨损/性能下降」拆检作业。"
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
        "comment": "机油滤器清洗换芯后压差恢复正常区间，验收合格。（核定工时 3.5h，客户满意度 4 分）"
      }
    ]
  },
  {
    "id": "WO-2026-1120-011",
    "orderNo": "WO-2026-1120-011",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-04",
    "componentId": "CP-G60-07",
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
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2 的 燃油喷射—喷油器 发生「喷油器密封渗漏」。MAN B&W 6G60ME-C9.2 喷油器出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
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
    "submittedForTestAt": "2026-11-20 18:50",
    "acceptedAt": "2026-11-20 20:50",
    "repairRecord": "已按标准工艺执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "repairHours": 2.5,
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
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）喷油器 存在「喷油器密封渗漏」，已自动匹配【初级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「喷油器密封渗漏」拆检作业。"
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
        "comment": "【已验收·已复盘归档】喷油器密封垫片更换并复压试车通过，已完成根因复盘。（核定工时 2.5h，客户满意度 5 分）"
      }
    ]
  },
  {
    "id": "WO-2026-1120-010",
    "orderNo": "WO-2026-1120-010",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-06",
    "componentId": "CP-W46-12",
    "faultId": "FT-W46-072",
    "faultLevel": "高级",
    "sparePartsHint": "中冷器总成(SP-WÄR-ASM)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-WÄR-ASM",
        "partName": "中冷器总成",
        "spec": "Wärtsilä 6L46F 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    ],
    "faultDescription": "远洋轮 A Wärtsilä 6L46F 的 增压系统—中冷器 发生「中冷器卡滞/失效」。Wärtsilä 6L46F 中冷器发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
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
    "submittedForTestAt": "2026-11-20 21:00",
    "acceptedAt": "2026-11-20 23:00",
    "repairRecord": "已按标准工艺执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "repairHours": 10,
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
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）中冷器 存在「中冷器卡滞/失效」，已自动匹配【高级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「中冷器卡滞/失效」拆检作业。"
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
        "comment": "【已验收·已复盘归档】中冷器解体更换总成后75%/100%负荷扫气温降达标，已完成复盘归档。（核定工时 10h，客户满意度 5 分）"
      }
    ]
  },
  {
    "id": "WO-2026-1119-009",
    "orderNo": "WO-2026-1119-009",
    "engineId": "EQ-M40-003",
    "systemId": "SYS-M40-02",
    "componentId": "CP-M40-03",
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
    "faultDescription": "交通艇 B MTU 20V 4000 M93L 的 曲柄连杆—活塞组件 发生「活塞组件密封渗漏」。MTU 20V 4000 M93L 活塞组件出现局部密封渗漏或轻微压差/温度异常，需及时紧固或更换密封件。",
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
    "submittedForTestAt": "2026-11-19 20:35",
    "acceptedAt": "2026-11-19 22:35",
    "repairRecord": "已按标准工艺执行：1.检查渗漏部位与压力；2.紧固连接螺栓；3.更换密封件或垫片；4.复装后试压确认无渗漏",
    "repairHours": 3,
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
        "comment": "巡检发现 MTU 20V 4000 M93L（交通艇 B）活塞组件 存在「活塞组件密封渗漏」，已自动匹配【初级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 交通艇 B 机舱并按标准工艺开始「活塞组件密封渗漏」拆检作业。"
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
        "comment": "【已验收·已复盘归档】活塞组件密封检修复装，系泊试车无窜气渗漏，已完成复盘归档。（核定工时 3h，客户满意度 5 分）"
      }
    ]
  },
  {
    "id": "WO-2026-1119-008",
    "orderNo": "WO-2026-1119-008",
    "engineId": "EQ-G60-001",
    "systemId": "SYS-G60-01",
    "componentId": "CP-G60-02",
    "faultId": "FT-G60-006",
    "faultLevel": "高级",
    "sparePartsHint": "气缸套总成(SP-MAN-ASM)×1套；密封垫片套装(SP-015)×1套",
    "spareParts": [
      {
        "partCode": "SP-MAN-ASM",
        "partName": "气缸套总成",
        "spec": "MAN B&W 6G60ME-C9.2 专用标准件",
        "quantity": 1,
        "unit": "套",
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
    ],
    "faultDescription": "远洋轮 A MAN B&W 6G60ME-C9.2 的 机体与缸盖—气缸套 发生「气缸套卡滞/失效」。MAN B&W 6G60ME-C9.2 气缸套发生严重卡滞、失灵或结构性失效，存在停机/降负荷风险，须由高级工程师紧急处置。",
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
    "submittedForTestAt": "2026-11-20 03:10",
    "acceptedAt": "2026-11-20 05:10",
    "repairRecord": "已按标准工艺执行：1.紧急停机；2.拆解诊断；3.更换失效总成；4.调试参数；5.试车确认恢复",
    "repairHours": 15,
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
        "comment": "巡检发现 MAN B&W 6G60ME-C9.2（远洋轮 A）气缸套 存在「气缸套卡滞/失效」，已自动匹配【高级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「气缸套卡滞/失效」拆检作业。"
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
        "operatorId": "ST-02",
        "operatorName": "李工",
        "operatorRole": "维修主管",
        "actionLabel": "试车验收通过",
        "comment": "气缸套吊缸更换与磨合试车指标优良，船方高度满意，验收闭环。（核定工时 15h，客户满意度 5 分）"
      }
    ]
  },
  {
    "id": "WO-2026-1118-007",
    "orderNo": "WO-2026-1118-007",
    "engineId": "EQ-W46-002",
    "systemId": "SYS-W46-04",
    "componentId": "CP-W46-08",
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
    "faultDescription": "远洋轮 A Wärtsilä 6L46F 的 燃油喷射—喷油泵 发生「喷油泵磨损/性能下降」。Wärtsilä 6L46F 喷油泵运行指标衰减、间隙偏大或磨损加剧，影响单缸/系统热功效率。",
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
    "repairRecord": "已按标准工艺执行：1.停机拆检；2.测量磨损量与间隙；3.更换磨损组件；4.复装调整间隙；5.试车验证性能",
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
        "comment": "巡检发现 Wärtsilä 6L46F（远洋轮 A）喷油泵 存在「喷油泵磨损/性能下降」，已自动匹配【中级】故障等级及备件提示。"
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
        "actionLabel": "接单开工",
        "comment": "已抵达 远洋轮 A 机舱并按标准工艺开始「喷油泵磨损/性能下降」拆检作业。"
      }
    ]
  }
];
