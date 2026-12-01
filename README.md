# 船用柴油机维修工单管理系统（MD-WOMS v2.0 SQLite 全栈交付版）

面向船用柴油机三型主力机型（**MAN B&W 6G60ME-C9.2** 低速二冲程、**Wärtsilä 6L46F** 中速四冲程、**MTU 20V 4000 M93L** 高速四冲程）全生命周期运维的工单管理系统，全面融合标准化种子库（**3 型主机 / 18 个一级系统 / 36 个二级部件 / 15 项核心备件库存 / 108 条标准故障库 / 15 名运维人员 / 20 条演示工单**），内置 **真实 SQLite 关系型数据库（`data/marine_diesel.db`）+ Node.js REST API 后端 + 离线 `localStorage` 双模自动兜底**。

## 三种打开与运行方式

- **方式一：在线直接体验（GitHub Pages）**
  👉 https://suchaoyi574-droid.github.io/marine-diesel-workorder-system/
- **方式二：下载 ZIP 后离线双击直接打开（零环境）**
  从 GitHub 下载 ZIP 压缩包后，**直接双击根目录里的 `index.html`** 即可立即打开完整系统（所有样式、图标、图表与 9 项业务功能全内联，零依赖、无 CORS 拦截）。
- **方式三：启用真实 SQLite 关系型数据库全栈运行（推荐答辩/局域网协作）**
  ```bash
  npm install
  npm run build
  npm start
  ```
  启动后访问 **http://127.0.0.1:3001**，页面自动连接 `data/marine_diesel.db`（含 9 张关系表、外键约束、ACID 事务持久化，并在「系统设置 → SQLite 数据库状态」中支持实时表浏览与 `.db` 文件下载）。

## 核心功能一览（F1–F9 + SQLite 数据库）

1. **F1 设备管理**：3 型主机整机台账（MAN / Wärtsilä / MTU）、整机→一级系统→二级部件三级树状浏览（18 系统 / 36 部件）、单机数量与寿命进度监测、一键报修。
2. **F2 故障管理**：108 条标准故障库（每部件覆盖初/中/高 3 级标准故障与 SOP）、整机→系统→部件→故障四级逐级下拉联动、故障等级自动匹配、15 项核心备件库存台账（`SP-001`–`SP-015`）联动提示。
3. **F3 工单新增与列表**：10 字段弹窗规范建档 + 严格必填项校验；支持按工单状态/机型/故障等级多维筛选及关键词模糊查询。
4. **F4 按等级派工**：15 名运维人员按资质分级（高 5 / 中 5 / 初 5），初级故障可选 15 人、中级仅选中/高 10 人（自动屏蔽 5 初级）、高级仅选高级 5 人（自动屏蔽 10 人），底层引擎双重硬拦截越级派工。
5. **F5 工单状态机流转**：`待派单 → 已派单 → 维修中 → 试车中 → 已验收` 五态闭环 + 试车不通过必填原因回退维修中 + 12 类非法跳步自动拦截 + 完整审计日志。
6. **F6 数据看板**：工单总数（20）、待处理工单数量（13）、平均修复时间 MTTR（6.0 小时）、客户满意度（4.9 / 5.0）4 项核心 KPI 与列表 100% 同源实时统计。
7. **F7 数据导入导出**：全量 JSON 备份恢复 + UTF-8 BOM CSV 导出（Excel 打开零中文乱码）+ UTF-8 / GB18030(GBK) 智能编码探测导入。
8. **F8 用户切换与角色权限**：系统管理员（陈工）、维修主管（李工、周工）、维修人员（王工、孙工及 10 名中/初级工程师）3 类角色实时切换，左侧菜单动态显隐，派工/验收/设置按钮严格按权限禁用。
9. **F9 系统设置与双模持久化**：SQLite 实时表浏览器与 `.db` 下载、用户切换与资质维护、故障字典维护、备份快照恢复、演示数据清空与出厂重置。

## 常用命令

```bash
npm start                 # 启动 SQLite 关系数据库 + REST API + Web 全栈服务 (http://127.0.0.1:3001)
npm run dev               # 启动 Vite 前端热更新开发服务 (http://127.0.0.1:5173，自动代理 /api 到 3001)
npm run test              # 运行 F1-F9 全流程自动化验收测试 (14/14)
node scripts/verify-sqlite-api.mjs  # 运行 SQLite 建表、持久化与 REST API 集成测试
npm run build             # TypeScript 编译 + Vite 构建 dist/ + 自动刷新根目录双击版 index.html
npm run generate:deliverables       # 重新生成 seed-data/ CSV 与 docs/ Word (.docx) 交付文档
```

## 目录结构

```text
marine-diesel-workorder-system/
├── index.html            # 完整自包含离线双击版（下载 ZIP 直接双击秒开）
├── server/               # Node.js 原生 SQLite 数据库层 (db.mjs) 与 REST API 后端 (server.mjs)
├── data/                 # 真实 SQLite 关系型数据库文件 (marine_diesel.db)
├── src/                  # React + TypeScript 前端源码与自动化验收测试
├── dist/                 # Vite 优化分包生产产物
├── seed-data/            # 6 份 UTF-8 BOM 种子 CSV + 1 份全量 JSON 初始化快照
├── docs/                 # 5 份项目规范交付文档（Markdown + Word .docx 双格式）
└── scripts/              # 种子导入、离线 HTML 打包、SQLite 验证与文档生成脚本
```
