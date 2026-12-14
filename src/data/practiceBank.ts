import type { FaultLevel } from '../types';

export type QuestionType = 'single' | 'multiple' | 'boolean';

export interface PracticeTextbook {
  id: string;
  code: string;
  title: string;
  publisher: string;
  category: string;
  applicableScope: string;
  summary: string;
  chapters: string[];
  keyPoints: Array<{
    title: string;
    content: string;
  }>;
}

export interface PracticeOption {
  key: string;
  text: string;
}

export interface PracticeQuestion {
  id: string;
  textbookId: string;
  chapter: string;
  type: QuestionType;
  difficulty: FaultLevel;
  engineTag: string;
  prompt: string;
  options: PracticeOption[];
  correctKeys: string[];
  explanation: string;
  knowledgeTag: string;
}

/**
 * 权威船用柴油机维修参考教材与原厂技术手册库（5 本）
 */
export const PRACTICE_TEXTBOOKS: PracticeTextbook[] = [
  {
    id: 'TB-01',
    code: '教材 01',
    title: '《船舶柴油机》',
    publisher: '大连海事大学出版社 · 轮机工程国家规划教材',
    category: '核心理论与运转管理',
    applicableScope: '通用二冲程 / 四冲程船用柴油机',
    summary:
      '系统覆盖船用柴油机构造、燃油喷射燃烧、废气涡轮增压、示功图测录分析及运转管理与典型故障应急处理。',
    chapters: [
      '第二章 柴油机结构和主要部件',
      '第三章 燃油的喷射与燃烧',
      '第四章 柴油机的换气与增压',
      '第八章 示功图的测录与分析',
      '第九章 柴油机的运转管理与应急处理',
    ],
    keyPoints: [
      {
        title: '排烟颜色快速诊断（第九章）',
        content:
          '黑烟＝燃烧不完全（进气不足/空冷器脏堵/超负荷/喷油器雾化不良或定时过迟）；蓝烟＝烧滑油（活塞环磨损卡死、刮油环失效或增压器轴封漏油）；白烟＝燃油含水、缸温过低或缸盖/缸套裂纹漏冷却水。',
      },
      {
        title: '示功图压力异常判读（第八章）',
        content:
          '压缩压力 Pc 降低多由活塞环磨损/卡死、气阀漏气或扫气口堵塞导致；最高爆发压力 Pmax 过高常由喷油提前角过大、燃油十六烷值过低引起；Pmax 过低而排温升高多为喷油过迟或后燃严重。',
      },
      {
        title: '扫气箱着火机理与应急（第九章）',
        content:
          '需同时具备可燃物积聚（过量气缸油/积碳/油泥）与高温热源（活塞环漏气窜火/后燃）。应急首步立即减速或停车、切断燃油与气缸注油，关闭道门并启用固定蒸汽/CO₂灭火，严禁高温未冷前盲目开道门防二次爆燃。',
      },
    ],
  },
  {
    id: 'TB-02',
    code: '教材 02',
    title: '《船舶柴油机拆装与检修》/《轮机维护与修理》',
    publisher: '大连海事大学出版社 / 人民交通出版社',
    category: '拆装工艺与零件修复',
    applicableScope: '机舱拆检测量、零件损伤与无损探伤',
    summary:
      '聚焦船机零部件磨损/穴蚀/疲劳损伤机理、无损探伤、曲轴臂距差与活塞环三隙测量、气阀研磨与喷油设备调试工艺。',
    chapters: [
      '第一章 拆装工艺规程与安全隔离',
      '第二章 船机零件磨损、腐蚀与穴蚀机理',
      '第三章 气缸套、活塞组件与曲轴臂距差测量',
      '第四章 气阀研磨与喷油设备拆检调试',
    ],
    keyPoints: [
      {
        title: '活塞环“三隙”与热膨胀风险（第三章）',
        content:
          '端隙（冷态开口间隙，装入未磨损标准缸径处用塞尺测）过小会导致热态顶死折断甚至拉缸；天地间隙（侧隙）防止环在槽内纵向卡死并导通燃气背压；背隙保证环槽底部留有膨胀及积碳余量。',
      },
      {
        title: '曲轴臂距差测量与主轴承判读（第三章）',
        content:
          '用臂距仪在下止点（BDC）前后各约 30° 及上/左/右位置测量曲柄臂距离变化；曲柄臂张开记为“+”，收拢记为“-”。若垂直方向（T-B）下止点张开/顶部收拢（呈现特定负值趋势）可反映该道主轴承下沉或邻道过高。',
      },
      {
        title: '气缸套穴蚀机理与防护（第二章）',
        content:
          '活塞换向侧向敲击引起缸套高频振动，使冷却水侧产生微气泡并溃灭产生极高冲击压力剥蚀金属。预防措施：合理投加亚硝酸盐等水处理防蚀剂、控制冷却水温度并采用密闭加压冷却系统。',
      },
    ],
  },
  {
    id: 'TB-03',
    code: '考纲 03',
    title: '《主推进动力装置》海船船员适任考试大纲与真题精选',
    publisher: '交通运输部海事局 · 二/三管轮与轮机长适任统考',
    category: '船员考证与故障实战',
    applicableScope: '海船船员机考高频故障判断与应急处置',
    summary:
      '对标海船船员适任考试《主推进动力装置》高频真题考点，强化燃油系、滑油系、拉缸烧瓦、单缸排温异常及起动失败的“现象—原因—对策”逻辑链。',
    chapters: [
      '考点一 燃油喷射与低压油路故障分析',
      '考点二 润滑系统失压与主轴承烧瓦征兆',
      '考点三 气缸拉缸、敲缸与单缸排温对比',
      '考点四 增压器喘振与压缩空气起动闭锁',
    ],
    keyPoints: [
      {
        title: '轴承烧瓦前兆与应对（考点二）',
        content:
          '典型原因包括滑油压低、油质乳化/杂质污染、间隙过小或超载。早期征兆为滑油温度骤升、滤器压差增大、曲轴箱异响或金属焦糊味，应立即减速停车检查，防抱轴曲轴拉伤。',
      },
      {
        title: '单缸排温偏高 vs 偏低判别（考点三）',
        content:
          '单缸排温异常偏高：喷油量过多、喷油器滴油后燃严重、排气阀漏气；单缸排温异常偏低：喷油泵柱塞卡滞/不供油、喷油器针阀卡死在关闭位、该缸严重漏气导致不发火。',
      },
      {
        title: '起动闭锁与起动失败排查（考点四）',
        content:
          '起动困难先查起动安全闭锁（如盘车机是否脱开、控制空气压力是否达标），再查起动空气瓶压力、主起动阀/空气分配器是否卡滞，以及燃油系统是否混入空气或压差过大。',
      },
    ],
  },
  {
    id: 'TB-04',
    code: '手册 04',
    title: '《MAN B&W ME-C & Wärtsilä 46 原厂维修技术手册》',
    publisher: 'MAN Energy Solutions / Wärtsilä OEM Service Manual',
    category: '大型低/中速主机原厂规范',
    applicableScope: '对应本系统 MAN B&W 6G60ME-C9.2 与 Wärtsilä 6L46F',
    summary:
      '融合本系统在管的低速电控二冲程 MAN B&W ME-C 与中速四冲程 Wärtsilä 46 原厂维修规范，覆盖防抛光环、ELFI 电控喷油、缸套极限尺寸与增压器维护。',
    chapters: [
      'Section 1 气缸套测量极限与防抛光环（PC-Ring / APR）',
      'Section 2 ME-C 电控燃油增压阀（ELFI/FBIV）与 Alpha 注油器',
      'Section 3 Wärtsilä 46（缸径 460mm）喷油器偶件与拆检规程',
      'Section 4 涡轮增压器清洗、间隙测量与维修安全锁定',
    ],
    keyPoints: [
      {
        title: '缸套测量与防抛光环（Section 1）',
        content:
          'MAN ME-C 配备活塞清洁环（PC-Ring），Wärtsilä 46 配备防抛光环（APR），均用于刮除活塞顶岸积碳、防止缸套“镜面抛光”失油。Wärtsilä 46 标称缸径 460mm，最大允许椭圆度通常限定在 0.3mm 以内。',
      },
      {
        title: '燃油喷射与偶件互换禁令（Section 2 & 3）',
        content:
          'MAN ME-C 通过 ELFI 比例阀控制液压增压柱塞驱动 FBIV 喷油；Wärtsilä 46 喷油器针阀与针阀体为精密研磨配对偶件，拆检清洗后严禁跨缸互换，清洁润湿柴油后针阀应能靠自重顺畅滑落。',
      },
      {
        title: '拆检前机械与气路锁定（Section 4）',
        content:
          '打开高压油管、起动空气或增压器前必须确保主机完全停机、啮合盘车机、关闭并泄放起动空气与高压燃油压力，并对涡轮增压器转子实施机械锁紧，防止烟囱抽风带动转子意外旋转伤人。',
      },
    ],
  },
  {
    id: 'TB-05',
    code: '手册 05',
    title: '《MTU Series 4000 船用高速柴油机维护与故障排除手册》',
    publisher: 'MTU / Rolls-Royce Power Systems OEM Technical Guide',
    category: '高速高压共轨主机原厂规范',
    applicableScope: '对应本系统 MTU 20V 4000 M93L',
    summary:
      '面向高速 V 型大功率船用柴油机 MTU 4000 系列，重点讲解 >2000 bar 高压共轨（HPCR）、限流阀保护、高压泵预注机油及 ADEC 顺序涡轮增压故障诊断。',
    chapters: [
      'Chapter 1 高压共轨（HPCR）滤清与高压油泵预润滑',
      'Chapter 2 电控喷油器与限流阀安全诊断',
      'Chapter 3 ADEC 顺序涡轮增压切换系统排故',
      'Chapter 4 低负荷运行管理与清碳循环规范',
    ],
    keyPoints: [
      {
        title: '高压油泵更换前强制预注机油（Chapter 1）',
        content:
          '更换或检修 MTU 4000 高压燃油泵时，装机与首次盘车起动前必须通过专用接口手动预先注满洁净机油，否则初次运转瞬间即会因干磨导致内部严重损毁。',
      },
      {
        title: '共轨喷油器限流阀与轨压门槛（Chapter 2）',
        content:
          '喷油器内置个体蓄压腔与流量限制阀（Flow Restrictor），一旦针阀卡滞在常开位，限流阀立即截断燃油防止持续淹缸液击；起动盘车若共轨压力达不到 ECU 设定门槛，系统将禁止喷油导致无法着车。',
      },
      {
        title: '顺序增压切换故障与低负荷清碳（Chapter 3 & 4）',
        content:
          'MTU 4000 M93L 采用 ADEC 控制电控气动阀与废气切换翻板实现两级顺序增压；若气动执行器/电磁阀卡滞导致副增压器无法投入，中高负荷会出现动力不足、排温骤升与冒黑烟；长期 <15% 低负荷后需定期执行高负荷清碳循环。',
      },
    ],
  },
];

/**
 * 对应上述 5 本权威教材/原厂手册的精编练习题库（36 题：含单选、多选、判断，覆盖初/中/高三级）
 */
export const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  // ==================== 教材一：《船舶柴油机》 (8题) ====================
  {
    id: 'Q-TB01-01',
    textbookId: 'TB-01',
    chapter: '第九章 · 柴油机常见故障分析与判断',
    type: 'single',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '船用柴油机正常运行中排气突然持续冒大量【蓝烟】，按照《船舶柴油机》故障判别原则，最可能的原因是哪一项？',
    options: [
      { key: 'A', text: '燃油中含有大量水分或气缸盖裂纹漏冷却水' },
      { key: 'B', text: '过量空气系数偏小、空冷器空气侧严重脏堵' },
      { key: 'C', text: '活塞环磨损/卡死、刮油环失效或增压器轴封漏滑油进入燃烧室' },
      { key: 'D', text: '喷油提前角过小导致燃油后燃严重' },
    ],
    correctKeys: ['C'],
    explanation:
      '《船舶柴油机》第九章指出：排气冒蓝烟的典型本质是“烧滑油”，主要源于刮油环磨损失效、活塞环卡死/开口重合、缸套过度磨损或涡轮增压器密封漏油；A 项对应白烟，B、D 项对应黑烟。',
    knowledgeTag: '排烟颜色诊断',
  },
  {
    id: 'Q-TB01-02',
    textbookId: 'TB-01',
    chapter: '第九章 · 柴油机常见故障分析与判断',
    type: 'single',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '某主机在暖机充足且稳定负荷下排烟呈浓厚【白烟】，同时伴随膨胀水箱水位缓慢下降，首要怀疑的故障是？',
    options: [
      { key: 'A', text: '气缸盖或气缸套存在裂纹，冷却水渗入燃烧室' },
      { key: 'B', text: '增压器压气机叶轮脏污导致扫气压力下降' },
      { key: 'C', text: '主机超负荷运行导致过量空气系数降低' },
      { key: 'D', text: '活塞刮油环装反导致润滑油上窜' },
    ],
    correctKeys: ['A'],
    explanation:
      '白烟由大量水蒸气或未燃尽低温油雾形成。当主机已充分暖机且膨胀水箱水位同步下降时，应高度怀疑气缸套、缸盖或中冷器漏水进入气缸，需停机做水压试验排查。',
    knowledgeTag: '白烟漏水排查',
  },
  {
    id: 'Q-TB01-03',
    textbookId: 'TB-01',
    chapter: '第三章 · 燃油的喷射与燃烧',
    type: 'single',
    difficulty: '中级',
    engineTag: '通用船用柴油机',
    prompt:
      '柴油机出现“工作粗暴（敲缸/爆燃）”且示功图显示最高爆发压力 Pmax 明显偏高、压力升高率过大，下列哪项是最典型的调整原因？',
    options: [
      { key: 'A', text: '喷油提前角过大（喷油定时过早）' },
      { key: 'B', text: '喷油提前角过小（喷油定时过迟）' },
      { key: 'C', text: '空气冷却器冷却效果过强' },
      { key: 'D', text: '排气背压轻微升高' },
    ],
    correctKeys: ['A'],
    explanation:
      '喷油定时过早时，燃油喷入温度和压力较低的气缸内，着火滞燃期拉长，滞燃期内积聚过多燃油同时着火，引起最高爆发压力 Pmax 陡增、压力升高率过大而产生剧烈工作粗暴（敲缸）。',
    knowledgeTag: '喷油定时与爆燃',
  },
  {
    id: 'Q-TB01-04',
    textbookId: 'TB-01',
    chapter: '第八章 · 示功图的测录与分析',
    type: 'single',
    difficulty: '中级',
    engineTag: '通用船用柴油机',
    prompt:
      '对某运行中柴油机测录示功图发现：某缸压缩压力 Pc 正常，但最高爆发压力 Pmax 明显偏低，且该缸排气温度显著升高，最可能的原因是？',
    options: [
      { key: 'A', text: '该缸活塞环严重断裂导致严重漏气' },
      { key: 'B', text: '该缸喷油定时过迟或喷油器雾化不良引起严重后燃' },
      { key: 'C', text: '该缸进气阀间隙过小' },
      { key: 'D', text: '该缸停油（不喷油）' },
    ],
    correctKeys: ['B'],
    explanation:
      'Pc 正常说明气缸密封性和进气充量基本良好；Pmax 偏低同时排温升高是典型的“燃烧滞后/后燃严重”特征，常见于喷油定时过迟、喷油压力不足或喷油器雾化不良。',
    knowledgeTag: '示功图分析',
  },
  {
    id: 'Q-TB01-05',
    textbookId: 'TB-01',
    chapter: '第八章 · 示功图的测录与分析',
    type: 'multiple',
    difficulty: '中级',
    engineTag: '通用船用柴油机',
    prompt:
      '【多选】若测得柴油机某缸示功图压缩压力 Pc 明显低于正常标准值，下列哪些原因会导致该现象？',
    options: [
      { key: 'A', text: '活塞环过度磨损、胶结卡死或折断' },
      { key: 'B', text: '进气阀或排气阀关闭不严、密封面烧蚀漏气' },
      { key: 'C', text: '扫气口/进气道严重积碳脏堵或增压压力不足' },
      { key: 'D', text: '喷油提前角调得略微偏早' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '压缩压力 Pc 取决于进气始点压力、压缩比和气缸密封性。A、B 会引起压缩过程漏气，C 会降低进气充量与压缩始点压力；D 项仅影响着火与爆发压力 Pmax，不降低纯压缩压力 Pc。',
    knowledgeTag: '压缩压力偏低原因',
  },
  {
    id: 'Q-TB01-06',
    textbookId: 'TB-01',
    chapter: '第九章 · 柴油机重大故障应急处理',
    type: 'single',
    difficulty: '高级',
    engineTag: 'MAN B&W 6G60ME-C9.2',
    prompt:
      '大型低速二冲程主机航行中突发【扫气箱着火】，扫气箱外壁烫手、增压器喘振且防爆门冒烟。按照教材标准应急程序，下列哪项操作是【严格禁止】的？',
    options: [
      { key: 'A', text: '立即通知驾驶台减速或按指令停车，切断着火缸燃油供应' },
      { key: 'B', text: '保持盘车或按规范启用固定蒸汽 / CO₂ 扫气箱灭火系统' },
      { key: 'C', text: '立即打开扫气箱道门，用手提灭火器向内部直接喷射灭火' },
      { key: 'D', text: '确认火势熄灭并充分冷却后，再开箱清理积碳并吊缸检查活塞环' },
    ],
    correctKeys: ['C'],
    explanation:
      '扫气箱着火时内部高温且缺氧富集油气，严禁在未彻底熄火和充分冷却前盲目打开扫气箱道门！一旦大量新鲜空气涌入，极易引发剧烈二次爆燃/爆炸伤及轮机人员。',
    knowledgeTag: '扫气箱着火应急',
  },
  {
    id: 'Q-TB01-07',
    textbookId: 'TB-01',
    chapter: '第九章 · 柴油机重大故障应急处理',
    type: 'boolean',
    difficulty: '中级',
    engineTag: 'MAN B&W 6G60ME-C9.2',
    prompt:
      '【判断】二冲程柴油机发生扫气箱着火，必须同时具备“扫气箱内存在过量气缸油/积碳等可燃物积聚”与“燃气下泄窜火等高温热源”两个条件。',
    options: [
      { key: 'T', text: '正确' },
      { key: 'F', text: '错误' },
    ],
    correctKeys: ['T'],
    explanation:
      '正确。教材明确指出扫气箱着火的必要条件为“可燃物（过量气缸油、未燃燃油与油泥积碳）＋高温火源（活塞环磨损/折断窜火、后燃火星）”，因此预防的关键是严控气缸注油率、定期清理扫气箱并保持活塞环密封良好。',
    knowledgeTag: '扫气箱着火机理',
  },
  {
    id: 'Q-TB01-08',
    textbookId: 'TB-01',
    chapter: '第四章 · 柴油机的换气与增压',
    type: 'multiple',
    difficulty: '高级',
    engineTag: '通用船用柴油机',
    prompt:
      '【多选】船用柴油机废气涡轮增压器运行中出现剧烈【喘振（Surge）】，可能由下列哪些运行或设备故障诱发？',
    options: [
      { key: 'A', text: '空气冷却器空气侧或压气机叶轮严重脏堵，通流阻力剧增' },
      { key: 'B', text: '涡轮喷嘴环或废气锅炉烟道严重积碳堵塞导致背压过高' },
      { key: 'C', text: '某缸突发熄火或恶劣海况下船舶剧烈纵摇导致主机负荷骤变' },
      { key: 'D', text: '增压器冷却淡水进口温度完全处于正常中值' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '增压器喘振本质是压气机流量过小而压比相对过高导致气流脱离周期性倒流。通道脏堵（A、B）使运行点向左移入喘振区，单缸熄火或海况剧烈变负荷（C）使供气与用气瞬间失配，均会诱发喘振。',
    knowledgeTag: '增压器喘振诱因',
  },

  // ==================== 教材二：《船舶柴油机拆装与检修》/《轮机维护与修理》 (8题) ====================
  {
    id: 'Q-TB02-01',
    textbookId: 'TB-02',
    chapter: '第三章 · 活塞组件拆检与测量',
    type: 'single',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '吊缸检修更换新活塞环时，若冷态测得的活塞环【端隙（搭口间隙）】过小，柴油机投入运转后最直接的严重后果是？',
    options: [
      { key: 'A', text: '滑油消耗率小幅下降，无安全风险' },
      { key: 'B', text: '活塞环受热膨胀后开口两端顶死，导致断环甚至严重拉缸' },
      { key: 'C', text: '仅引起压缩压力略微升高，不影响运行' },
      { key: 'D', text: '导致冷却水温度急剧降低' },
    ],
    correctKeys: ['B'],
    explanation:
      '活塞环工作温度远高于冷态装配温度，若冷态端隙过小，热膨胀后开口两端相抵顶死，环径向抱紧缸壁导致油膜破裂，极易造成活塞环折断和恶性拉缸。',
    knowledgeTag: '活塞环端隙测量',
  },
  {
    id: 'Q-TB02-02',
    textbookId: 'TB-02',
    chapter: '第三章 · 活塞组件拆检与测量',
    type: 'single',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '按照《船舶柴油机拆装与检修》规范，使用塞尺测量新活塞环的【端隙】时，应当将活塞环水平推入气缸套的哪个位置？',
    options: [
      { key: 'A', text: '气缸套上止点磨损最严重的台阶处' },
      { key: 'B', text: '气缸套下部未磨损的标准名义缸径处' },
      { key: 'C', text: '直接放在工作台平板上自由状态测量' },
      { key: 'D', text: '装在活塞环槽内随活塞一起悬空测量' },
    ],
    correctKeys: ['B'],
    explanation:
      '必须用活塞顶部将活塞环平正推入气缸套下部未磨损区域（标准名义直径处）再用塞尺测量，才能保证热态通过缸套最小直径截面时不会发生两端顶死卡阻。',
    knowledgeTag: '端隙规范测点',
  },
  {
    id: 'Q-TB02-03',
    textbookId: 'TB-02',
    chapter: '第三章 · 活塞组件拆检与测量',
    type: 'multiple',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '【多选】柴油机活塞环装复检修时，必须重点检查测量的“三隙”包括哪三项？',
    options: [
      { key: 'A', text: '端隙（搭口间隙 / Butt Gap）' },
      { key: 'B', text: '天地间隙 / 侧隙（环高与环槽高度之差）' },
      { key: 'C', text: '背隙（环内圆柱面与环槽底部之间隙）' },
      { key: 'D', text: '曲柄销轴向窜动间隙' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '活塞环检修的三大核心装配间隙为端隙、天地间隙（侧隙）与背隙，三者分别控制圆周热膨胀安全、环槽轴向自由度及环背燃气压力建立空间。',
    knowledgeTag: '活塞环三隙标准',
  },
  {
    id: 'Q-TB02-04',
    textbookId: 'TB-02',
    chapter: '第二章 · 船机零件损伤机理（穴蚀）',
    type: 'single',
    difficulty: '中级',
    engineTag: 'Wärtsilä 6L46F',
    prompt:
      '四冲程筒状活塞柴油机湿式气缸套外壁（冷却水侧）在主推力面附近常出现蜂窝状深坑，教材中称该损伤为【穴蚀（Cavitation）】。下列哪项预防措施最有效？',
    options: [
      { key: 'A', text: '增大活塞与气缸套之间的冷态装配间隙' },
      { key: 'B', text: '按规定在冷却水中投加亚硝酸盐等防蚀添加剂，并维持合适冷却水压力与温度' },
      { key: 'C', text: '改用未处理的海水直接进入缸套冷却水套' },
      { key: 'D', text: '取消冷却水系统膨胀水箱改为常压敞开循环' },
    ],
    correctKeys: ['B'],
    explanation:
      '气缸套穴蚀由活塞换向撞击引起缸壁高频振动、冷却水侧微泡溃灭冲击剥蚀所致。正确投加缓蚀剂形成致密钝化保护膜、适当提高闭式冷却水压力抑制气泡产生、严格控制配缸间隙均是有效措施。',
    knowledgeTag: '缸套穴蚀机理与防护',
  },
  {
    id: 'Q-TB02-05',
    textbookId: 'TB-02',
    chapter: '第三章 · 曲轴臂距差（曲轴挠度）测量',
    type: 'single',
    difficulty: '高级',
    engineTag: 'MAN B&W 6G60ME-C9.2',
    prompt:
      '定期使用臂距仪测量大型柴油机【曲轴臂距差（Crankshaft Deflection）】的主要工程目的是什么？',
    options: [
      { key: 'A', text: '直接测定各气缸的压缩比与余隙高度' },
      { key: 'B', text: '评估主轴承磨损不均、机座变形及曲轴轴线对中状态，预防曲轴疲劳断裂' },
      { key: 'C', text: '校验喷油泵柱塞偶件的几何供油始点' },
      { key: 'D', text: '检测气缸套冷却水腔的水垢厚度' },
    ],
    correctKeys: ['B'],
    explanation:
      '主轴承不均匀磨损或船体/机座变形会迫使曲轴在每转一圈时承受交变弯曲应力，通过测量曲柄臂距差（通常在 BDC±30°、左、上、右五点测录）可及时发现主轴承下沉与轴线不对中，防止曲轴疲劳折断。',
    knowledgeTag: '曲轴臂距差意义',
  },
  {
    id: 'Q-TB02-06',
    textbookId: 'TB-02',
    chapter: '第四章 · 气阀机构拆装与研磨工艺',
    type: 'multiple',
    difficulty: '中级',
    engineTag: 'Wärtsilä 6L46F',
    prompt:
      '【多选】柴油机进/排气阀与阀座经车削和研磨膏对研修复后，机舱现场常用的气密性检验方法有哪些？',
    options: [
      { key: 'A', text: '着色法（红丹粉/蓝油检查接触环带连续性与宽度）' },
      { key: 'B', text: '煤油渗透试验（在阀盘背侧注入煤油静置规定时间观查是否渗漏）' },
      { key: 'C', text: '铅笔画线法（沿密封锥面划若干条铅笔线轻转后检查是否全部切断）' },
      { key: 'D', text: '用游标卡尺直接量取阀杆总长度即可判定气密合格' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '气阀与阀座研磨后需检验密封带贴合质量：着色法看接触带位置与连续性，铅笔画线法快速验证贴合度，煤油渗透法验证严密无渗漏；阀杆长度不能反映锥面气密性。',
    knowledgeTag: '气阀研磨气密检查',
  },
  {
    id: 'Q-TB02-07',
    textbookId: 'TB-02',
    chapter: '第二章 · 无损探伤与缺陷检验',
    type: 'single',
    difficulty: '中级',
    engineTag: '通用船用柴油机',
    prompt:
      '检修铁磁性材料制造的曲轴曲柄销或连杆螺栓表面细微疲劳裂纹时，最灵敏、现场最常用的无损探伤方法是？',
    options: [
      { key: 'A', text: '磁粉探伤（MT）或荧光磁粉探伤' },
      { key: 'B', text: '目测观察颜色深浅' },
      { key: 'C', text: '外径千分尺测量圆度' },
      { key: 'D', text: '塞尺插测表面缝隙' },
    ],
    correctKeys: ['A'],
    explanation:
      '磁粉探伤（MT）对铁磁性材料（如合金钢曲轴、连杆螺栓、十字头销）的表面及近表面微细疲劳裂纹具有极高灵敏度；非铁磁件则优先采用着色渗透探伤（PT）。',
    knowledgeTag: '无损探伤方法',
  },
  {
    id: 'Q-TB02-08',
    textbookId: 'TB-02',
    chapter: '第一章 · 拆装工艺与安全规范',
    type: 'boolean',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '【判断】紧固船用柴油机气缸盖螺栓、主轴承螺栓或连杆大端螺栓时，可以一次性将单个螺栓直接拧紧到最终规定扭矩或液压拉伸压力，再依次拧紧下一颗螺栓。',
    options: [
      { key: 'T', text: '正确' },
      { key: 'F', text: '错误' },
    ],
    correctKeys: ['F'],
    explanation:
      '错误！必须严格按照原厂工艺顺序（通常为对称交叉顺序）分 2~3 次逐步递增扭矩/油压均匀上紧，否则会造成缸盖翘曲变形、密封垫受力不均漏气漏水或螺栓偏载断裂。',
    knowledgeTag: '重要螺栓对称分次紧固',
  },

  // ==================== 考纲三：《主推进动力装置》海船船员适任考试真题 (8题) ====================
  {
    id: 'Q-TB03-01',
    textbookId: 'TB-03',
    chapter: '考点一 · 燃油喷射与低压油路故障',
    type: 'single',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '【适任考题】船用柴油机运行中出现转速周期性波动（“游车”）、输出功率下降，且发现燃油低压细滤器前后压差异常升高，优先应检查处理哪项？',
    options: [
      { key: 'A', text: '燃油低压油路混入空气或燃油滤器脏堵，切换清洗滤器并彻底放气' },
      { key: 'B', text: '立即吊缸更换所有气缸活塞环' },
      { key: 'C', text: '调高膨胀水箱液位高度' },
      { key: 'D', text: '拆检起动空气瓶主截止阀' },
    ],
    correctKeys: ['A'],
    explanation:
      '低压油路滤器脏堵或吸入空气会导致高压油泵充油不足、循环供油量波动，进而引起柴油机转速不稳（游车）、功率下降甚至突发停车。应迅速切换备用双联滤器、清洗脏滤芯并排尽油路空气。',
    knowledgeTag: '低压油路进气与脏堵',
  },
  {
    id: 'Q-TB03-02',
    textbookId: 'TB-03',
    chapter: '考点二 · 润滑系统失压与烧瓦征兆',
    type: 'multiple',
    difficulty: '中级',
    engineTag: '通用船用柴油机',
    prompt:
      '【适任多选】船用柴油机发生曲轴主轴承或连杆大端轴承【烧瓦】前，机舱监视系统与现场通常会出现哪些典型早期征兆？',
    options: [
      { key: 'A', text: '该道轴承温度或滑油回油温度骤然升高' },
      { key: 'B', text: '曲轴箱油雾浓度报警（OMD 报警）或闻到焦糊金属气味' },
      { key: 'C', text: '曲轴箱内发出沉闷异常敲击声，滑油滤器中发现巴氏合金/金属碎屑' },
      { key: 'D', text: '起动空气瓶压力突然自动升高' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '轴瓦润滑油膜破坏发生干摩擦烧瓦时，摩擦生热使回油温度骤升、润滑油高温裂解产生大量油雾触发 OMD 报警，并伴随敲击异响与合金碎屑，必须立即按规程减速停车排查。',
    knowledgeTag: '轴承烧瓦征兆',
  },
  {
    id: 'Q-TB03-03',
    textbookId: 'TB-03',
    chapter: '考点三 · 单缸排温异常对比诊断',
    type: 'single',
    difficulty: '中级',
    engineTag: '通用船用柴油机',
    prompt:
      '【适任考题】多缸柴油机定速航行时，仪表显示仅【第 3 缸排气温度远低于其他各缸】，同时整机轻微抖动，其余各缸排温略有上升。最可能的原因是？',
    options: [
      { key: 'A', text: '第 3 缸高压油泵柱塞卡滞/不供油或喷油器针阀卡死在关闭位，导致该缸不发火' },
      { key: 'B', text: '第 3 缸供油量调得过大' },
      { key: 'C', text: '全机空气冷却器冷却水量不足' },
      { key: 'D', text: '废气锅炉严重积灰导致总排背压升高' },
    ],
    correctKeys: ['A'],
    explanation:
      '单缸排温远低于其他缸说明该缸未燃烧或供油极少（不发火），调速器为维持额定转速自动增加其余各缸供油量，故其余各缸排温略有上升。B、C、D 均表现为排温升高而非单缸骤降。',
    knowledgeTag: '单缸排温偏低判别',
  },
  {
    id: 'Q-TB03-04',
    textbookId: 'TB-03',
    chapter: '考点三 · 气缸拉缸与异常磨损',
    type: 'multiple',
    difficulty: '中级',
    engineTag: '通用船用柴油机',
    prompt:
      '【适任多选】下列哪些因素可能诱发船用柴油机气缸套与活塞发生【拉缸（黏着磨损）】事故？',
    options: [
      { key: 'A', text: '气缸冷却水中断或严重过热导致活塞热膨胀卡紧' },
      { key: 'B', text: '气缸注油中断、油膜破裂或滑油品质严重劣化' },
      { key: 'C', text: '新换活塞/活塞环冷态装配间隙过小，未按规程磨合即突加满负荷' },
      { key: 'D', text: '新换缸套后严格按原厂磨合曲线逐级递增负荷运行' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '拉缸属于剧烈黏着磨损，根源在于缸壁油膜破坏与金属直接熔着擦伤。冷却失效（A）、润滑中断（B）以及装配间隙过小或未磨合突加高负荷（C）是最常见的三大直接诱因。',
    knowledgeTag: '拉缸成因与防范',
  },
  {
    id: 'Q-TB03-05',
    textbookId: 'TB-03',
    chapter: '考点四 · 压缩空气起动闭锁排查',
    type: 'single',
    difficulty: '初级',
    engineTag: 'MAN B&W 6G60ME-C9.2',
    prompt:
      '【适任考题】备车完毕准备压缩空气起动主机，扳动起动操纵手柄后主机毫无反应且未进起动空气，首先应核查哪类安全闭锁条件？',
    options: [
      { key: 'A', text: '盘车机是否已彻底脱开并处于“OUT”位、主起动阀及空气瓶截止阀是否开启' },
      { key: 'B', text: '舱底水油水分离器是否正在排舷外' },
      { key: 'C', text: '生活区空调压缩机是否启动' },
      { key: 'D', text: '立即拆解全部气缸盖检查活塞顶' },
    ],
    correctKeys: ['A'],
    explanation:
      '船用主机设有严格的安全联锁（Safety Interlock），盘车机未脱开、控制空气失压、主滑油压力未建立或停车电磁阀未复位时，系统将自动闭锁起动空气通路，防止发生严重机械损坏事故。',
    knowledgeTag: '起动闭锁联锁排查',
  },
  {
    id: 'Q-TB03-06',
    textbookId: 'TB-03',
    chapter: '考点三 · 燃油含硫与低温腐蚀磨损',
    type: 'single',
    difficulty: '高级',
    engineTag: 'MAN B&W 6G60ME-C9.2',
    prompt:
      '【适任考题】燃用高硫重油（HFO）的船用低速柴油机，若长期气缸冷却水温度偏低且气缸油碱值（BN）选配过低，气缸套内壁极易产生哪种典型损伤？',
    options: [
      { key: 'A', text: '硫酸露点低温腐蚀磨损' },
      { key: 'B', text: '曲轴扭转共振疲劳' },
      { key: 'C', text: '压气机叶片外来物机械撞击' },
      { key: 'D', text: '冷却水泵叶轮气蚀' },
    ],
    correctKeys: ['A'],
    explanation:
      '高硫燃油燃烧生成 SO₂/SO₃，当缸壁温度低于酸露点时凝结成硫酸腐蚀缸套金属表面；因此必须保持合适缸套冷却温度并按燃油含硫量匹配相应总碱值（BN）的碱性气缸滑油进行中和。',
    knowledgeTag: '低温酸腐蚀磨损',
  },
  {
    id: 'Q-TB03-07',
    textbookId: 'TB-03',
    chapter: '考点二 · 滑油压力异常分析',
    type: 'single',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '【适任考题】主机运转中主滑油母管压力持续缓慢下降，下列哪项【不是】常见原因？',
    options: [
      { key: 'A', text: '主滑油双联滤器滤芯严重脏堵' },
      { key: 'B', text: '滑油冷却器结垢导致滑油温度过高、黏度大幅下降' },
      { key: 'C', text: '主轴承/连杆轴承过度磨损导致泄油间隙增大' },
      { key: 'D', text: '曲轴箱滑油液位略高于正常中位线' },
    ],
    correctKeys: ['D'],
    explanation:
      '滤器脏堵（A）、油温过高黏度下降（B）、轴瓦磨损泄油量过大（C）以及滑油泵磨损或调压阀卡开均会导致滑油压力下降；油位略高于中位不会引起滑油失压。',
    knowledgeTag: '滑油失压排查',
  },
  {
    id: 'Q-TB03-08',
    textbookId: 'TB-03',
    chapter: '考点一 · 喷油器滴油故障后果',
    type: 'boolean',
    difficulty: '初级',
    engineTag: '通用船用柴油机',
    prompt:
      '【适任判断】喷油器针阀偶件密封不严发生滴油现象，不仅会造成排气冒黑烟和油耗上升，严重时还会引起局部燃烧高温烧熔活塞顶及喷嘴结碳堵塞。',
    options: [
      { key: 'T', text: '正确' },
      { key: 'F', text: '错误' },
    ],
    correctKeys: ['T'],
    explanation:
      '正确。针阀滴油使未雾化油滴直接落在高温喷嘴或活塞顶面发生局部裂解结碳与持续燃烧，轻则冒黑烟、排温高，重则局部热负荷超标烧蚀活塞顶。',
    knowledgeTag: '喷油器滴油危害',
  },

  // ==================== 原厂手册四：《MAN B&W ME-C & Wärtsilä 46》 (6题) ====================
  {
    id: 'Q-TB04-01',
    textbookId: 'TB-04',
    chapter: 'Section 1 · 缸套防抛光环（PC-Ring / APR）',
    type: 'single',
    difficulty: '中级',
    engineTag: 'MAN B&W 6G60ME-C9.2 / Wärtsilä 6L46F',
    prompt:
      'MAN B&W 6G60ME-C9.2 的活塞清洁环（PC-Ring）与 Wärtsilä 6L46F 的防抛光环（APR）均安装在气缸套最上端，它们的核心作用是？',
    options: [
      { key: 'A', text: '刮除活塞顶岸硬质积碳，防止积碳磨光气缸套内壁网纹（防缸套镜面抛光）' },
      { key: 'B', text: '替代气缸盖螺栓承受全部燃气爆发向上拉力' },
      { key: 'C', text: '用于直接调节涡轮增压器转速' },
      { key: 'D', text: '密封冷却水套与曲轴箱之间的通道' },
    ],
    correctKeys: ['A'],
    explanation:
      '活塞顶岸生成的硬质积碳在上下行程中会刮擦磨平缸套内壁储油网纹导致“镜面抛光”进而引发滑油膜失效与拉缸；PC-Ring / APR 内径略小于缸径，专门负责及时刮除顶岸积碳。',
    knowledgeTag: 'PC-Ring / APR 防抛光环',
  },
  {
    id: 'Q-TB04-02',
    textbookId: 'TB-04',
    chapter: 'Section 1 · Wärtsilä 46 缸套尺寸与极限',
    type: 'single',
    difficulty: '高级',
    engineTag: 'Wärtsilä 6L46F',
    prompt:
      '按照 Wärtsilä 46（标称缸径 460 mm）原厂维修手册，测量气缸套不同高度及纵横方向的圆柱度与椭圆度时，通常最大允许椭圆度（Ovality）极限约为多少？',
    options: [
      { key: 'A', text: '约 0.30 mm' },
      { key: 'B', text: '约 3.50 mm' },
      { key: 'C', text: '约 8.00 mm' },
      { key: 'D', text: '只要肉眼看不出椭圆即可不作限制' },
    ],
    correctKeys: ['A'],
    explanation:
      'Wärtsilä 46 手册规定：缸套须用内径千分尺在多个标高沿船首尾与左右舷方向测量，最大允许椭圆度一般严格控制在 0.30 mm 以内，超标将导致活塞环密封不良窜气与异常磨损，需珩磨或换新。',
    knowledgeTag: 'Wärtsilä 46 缸套椭圆度',
  },
  {
    id: 'Q-TB04-03',
    textbookId: 'TB-04',
    chapter: 'Section 2 · MAN B&W ME-C 电控喷射系统',
    type: 'single',
    difficulty: '高级',
    engineTag: 'MAN B&W 6G60ME-C9.2',
    prompt:
      'MAN B&W 6G60ME-C9.2 作为无凸轮轴电控二冲程主机，其燃油喷射定时与喷油速率是由哪一核心电控部件驱动高压燃油增压柱塞实现的？',
    options: [
      { key: 'A', text: '由气缸控制单元（CCU）指令 ELFI 比例电控液压阀控制伺服油驱动燃油增压器' },
      { key: 'B', text: '由机械凸轮轴上的斜槽柱塞式喷油泵直接顶推' },
      { key: 'C', text: '由曲轴齿轮带动化油器文丘里管吸油' },
      { key: 'D', text: '由手工机械调节杆在机旁逐缸顶开喷油器' },
    ],
    correctKeys: ['A'],
    explanation:
      'ME-C 机型取消了传统机械凸轮轴，采用电控液压系统：CCU 精准控制 ELFI（或 FIVA）比例电磁液压阀，以高压伺服油驱动燃油增压柱塞，实现各负荷下喷油正时、压力及喷油规律的柔性最优控制。',
    knowledgeTag: 'ME-C ELFI 电控喷射',
  },
  {
    id: 'Q-TB04-04',
    textbookId: 'TB-04',
    chapter: 'Section 3 · 喷油器偶件拆检与调试',
    type: 'boolean',
    difficulty: '初级',
    engineTag: 'Wärtsilä 6L46F',
    prompt:
      '【判断】拆检 Wärtsilä 6L46F 多只喷油器时，为了节省组装时间，可以把清洗干净的不同喷油器针阀与针阀体互相调换配对组装。',
    options: [
      { key: 'T', text: '正确' },
      { key: 'F', text: '错误' },
    ],
    correctKeys: ['F'],
    explanation:
      '错误！喷油器针阀与针阀体为微米级精密研磨的成对偶件（Matched Pair），严禁互换！清洁后用洁净柴油润湿，针阀应能在自身重力下平稳滑落至阀座且在试验台上校验启阀压力与雾化质量。',
    knowledgeTag: '喷油器偶件严禁互换',
  },
  {
    id: 'Q-TB04-05',
    textbookId: 'TB-04',
    chapter: 'Section 4 · 增压器清洗与转子检修',
    type: 'single',
    difficulty: '中级',
    engineTag: 'MAN B&W 6G60ME-C9.2 / Wärtsilä 6L46F',
    prompt:
      '对船用柴油机废气涡轮增压器压气机端执行【在线水洗（Water Washing）】清洁积垢时，下列哪项操作符合原厂手册要求？',
    options: [
      { key: 'A', text: '按手册在规定中高负荷下，使用洁净淡水通过专用注水装置定量喷入清洗' },
      { key: 'B', text: '直接使用含盐海水持续冲灌运行中的压气机叶轮' },
      { key: 'C', text: '在主机完全停机且转子静止时向压气机灌满滑油' },
      { key: 'D', text: '将高压柴油直接喷入压气机进气消音滤网' },
    ],
    correctKeys: ['A'],
    explanation:
      '压气机端水洗必须使用规定量的洁净淡水（不得用海水防盐蚀，不得用燃油防飞车爆炸），在规定转速/负荷下利用高速水滴动能冲刷叶轮与扩压器表面油垢并及时排疏。',
    knowledgeTag: '增压器水洗规范',
  },
  {
    id: 'Q-TB04-06',
    textbookId: 'TB-04',
    chapter: 'Section 4 · 拆检前安全锁定规程',
    type: 'multiple',
    difficulty: '初级',
    engineTag: 'MAN B&W 6G60ME-C9.2 / Wärtsilä 6L46F',
    prompt:
      '【多选】根据原厂维修手册安全规范，拆检主机高压燃油管、气缸部件或涡轮增压器前，必须完成哪些强制安全隔离措施？',
    options: [
      { key: 'A', text: '确认主机完全停机并啮合盘车机，悬挂“禁止起动”警示牌' },
      { key: 'B', text: '关闭起动空气主阀、控制空气阀并彻底泄放高压燃油及液压伺服管路残压' },
      { key: 'C', text: '检修增压器内部前对增压器转子实施机械锁紧，防止烟囱抽风带动旋转' },
      { key: 'D', text: '保持起动空气管路带压以便随时试转' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '安全挂牌隔离（LOTO）是机舱检修第一红线：必须停机合盘车机、关闭并泄放空气与高压油压、检修增压器前机械锁死转子；带压作业极易引发高压油射流刺伤或意外盘转事故。',
    knowledgeTag: '检修前 LOTO 安全锁定',
  },

  // ==================== 原厂手册五：《MTU Series 4000》 (6题) ====================
  {
    id: 'Q-TB05-01',
    textbookId: 'TB-05',
    chapter: 'Chapter 1 · 高压共轨高压油泵装检规范',
    type: 'single',
    difficulty: '高级',
    engineTag: 'MTU 20V 4000 M93L',
    prompt:
      '更换或检修 MTU 20V 4000 M93L 高压共轨系统的【高压燃油泵（High-Pressure Pump）】时，原厂手册反复强调装机与首次盘车前必须执行哪项关键操作？',
    options: [
      { key: 'A', text: '通过泵体专用接口手动预先注满洁净机油进行预润滑，严禁干磨起动' },
      { key: 'B', text: '直接干燥安装并高转速起动，依靠主油道在 1 分钟后自然建压润滑' },
      { key: 'C', text: '向高压油泵润滑腔内注入防冻冷却液' },
      { key: 'D', text: '拆除全部燃油精滤器以降低进油阻力' },
    ],
    correctKeys: ['A'],
    explanation:
      'MTU Series 4000 手册明确警告：更换或检修高压油泵后，装机首次盘车前必须手动通过规定注油口灌满洁净机油，否则初次转动瞬间即会因干摩擦造成泵体内部精密副永久损坏。',
    knowledgeTag: 'MTU 高压泵预注机油',
  },
  {
    id: 'Q-TB05-02',
    textbookId: 'TB-05',
    chapter: 'Chapter 2 · 高压共轨喷油器限流保护',
    type: 'single',
    difficulty: '中级',
    engineTag: 'MTU 20V 4000 M93L',
    prompt:
      'MTU 4000 系列高压共轨喷油器内部集成了【个体蓄压器】与【流量限制阀（Flow Restrictor）】，其中流量限制阀的核心安全保护作用是什么？',
    options: [
      { key: 'A', text: '一旦喷油器针阀卡死在常开位，自动截断该缸持续高压供油，防止淹缸液击与爆缸' },
      { key: 'B', text: '用来提高主机低速怠速时的机油压力' },
      { key: 'C', text: '在紧急停车时向排气总管喷水降温' },
      { key: 'D', text: '用于替代海水淡化装置控制冷却水流量' },
    ],
    correctKeys: ['A'],
    explanation:
      '高压共轨轨压可达 2000 bar 以上，若单只喷油器卡死常开，瞬间海量燃油涌入气缸将导致灾难性液击或过热爆缸；内置流量限制阀在超过单次最大允许喷油量时立即关断油路保护主机。',
    knowledgeTag: '共轨限流阀安全保护',
  },
  {
    id: 'Q-TB05-03',
    textbookId: 'TB-05',
    chapter: 'Chapter 2 · 共轨起动困难与轨压诊断',
    type: 'single',
    difficulty: '中级',
    engineTag: 'MTU 20V 4000 M93L',
    prompt:
      'MTU 20V 4000 M93L 起动马达盘车正常但始终无法着车，连接诊断系统读取到“起动共轨压力过低（Low Rail Pressure）”，应按什么顺序重点排查？',
    options: [
      { key: 'A', text: '先查低压输油压力与一/二级燃油滤器、再查压力调节阀（PRV）是否卡开泄压及高压泵供油' },
      { key: 'B', text: '直接盲目更换 20 个气缸的活塞连杆组件' },
      { key: 'C', text: '先把顺序增压器排气总管全部拆下' },
      { key: 'D', text: '调低冷却水恒温阀设定温度' },
    ],
    correctKeys: ['A'],
    explanation:
      '共轨机 ECU 在盘车轨压未达到喷射门槛压力前不会发出喷油脉冲。排故应遵循“由低到高、先易后难”原则：先确认低压供油与滤清器、空气排净，再查高压泄压阀（PRV）是否常开回油及高压泵状态。',
    knowledgeTag: '共轨低轨压排查顺序',
  },
  {
    id: 'Q-TB05-04',
    textbookId: 'TB-05',
    chapter: 'Chapter 3 · ADEC 顺序涡轮增压排故',
    type: 'single',
    difficulty: '高级',
    engineTag: 'MTU 20V 4000 M93L',
    prompt:
      '交通艇 B 的 MTU 20V 4000 M93L 在低负荷正常，但加速至中高负荷切换两级顺序增压时动力明显不足、排气温度骤升并冒黑烟，ADEC 报增压切换异常。最可能的原因是？',
    options: [
      { key: 'A', text: '顺序增压废气/空气切换翻板执行器、电控气动电磁阀或位置反馈传感器故障，副增压器未能正常投入' },
      { key: 'B', text: '主机滑油冷却器冷却能力过强' },
      { key: 'C', text: '蓄电池电压高出 0.2V' },
      { key: 'D', text: '起动空气管路排水阀未关严' },
    ],
    correctKeys: ['A'],
    explanation:
      '顺序涡轮增压在低负荷仅靠主增压器运行，中高负荷由 ADEC 指令气动执行器打开切换阀板投入副增压器。若气源/电磁阀/执行器卡滞导致副增压器切不进去，主机被卡在小增压模式即出现进气严重不足、排温骤升与黑烟。',
    knowledgeTag: 'ADEC 顺序增压切换故障',
  },
  {
    id: 'Q-TB05-05',
    textbookId: 'TB-05',
    chapter: 'Chapter 4 · 低负荷运行与清碳循环',
    type: 'boolean',
    difficulty: '初级',
    engineTag: 'MTU 20V 4000 M93L',
    prompt:
      '【判断】配备 MTU Series 4000 主机的交通艇/游艇若长期处于低于 15% 额定功率的低负荷工况运行，无需任何特殊维护，永远不会产生排气管和增压器油泥积碳。',
    options: [
      { key: 'T', text: '正确' },
      { key: 'F', text: '错误' },
    ],
    correctKeys: ['F'],
    explanation:
      '错误！MTU 原厂指南明确指出：长期 <15% 低负荷运转容易造成缸内燃烧温度偏低、未燃燃油与机油在排气道和增压器积碳结焦，必须严格控制低负荷连续时长并按手册定期执行高负荷“清碳运行循环”。',
    knowledgeTag: '低负荷清碳管理',
  },
  {
    id: 'Q-TB05-06',
    textbookId: 'TB-05',
    chapter: 'Chapter 1 · 高压共轨燃油洁净度管理',
    type: 'multiple',
    difficulty: '初级',
    engineTag: 'MTU 20V 4000 M93L',
    prompt:
      '【多选】针对 MTU 4000 高压共轨（>2000 bar）精密燃油系统的日常维护，下列哪些习惯是必须严格遵守的？',
    options: [
      { key: 'A', text: '定期排放油水分离器积水，按周期更换原厂规格一/二级燃油精滤器' },
      { key: 'B', text: '拆卸高压油管与喷油器时严格执行无尘清洁作业，所有敞口管接头立即加装洁净堵头' },
      { key: 'C', text: '先通过诊断软件读取 ADEC/MDEC 故障码与轨压历史曲线，再针对性拆检' },
      { key: 'D', text: '拆检喷油器时可用普通棉纱反复擦拭高压喷嘴精密内部偶件' },
    ],
    correctKeys: ['A', 'B', 'C'],
    explanation:
      '高压共轨偶件配合间隙达微米级，水分与微小颗粒（含棉纱纤维！）都会迅速拉伤高压泵与喷油器，因此严禁使用易掉毛的普通棉纱擦拭精密偶件，必须坚持防尘封堵与规范滤清。',
    knowledgeTag: '高压共轨洁净度规范',
  },
];
