import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

const ROOT = path.resolve(process.cwd());
const SEED_DIR = path.join(ROOT, 'seed-data');
const DOCS_DIR = path.join(ROOT, 'docs');
const TMP_BUNDLE = path.join(ROOT, 'scripts', '.tmp-seed-bundle.mjs');

fs.mkdirSync(SEED_DIR, { recursive: true });
fs.mkdirSync(DOCS_DIR, { recursive: true });

// 1. 编译打包 seedData + csvHelper 以确保导出的 CSV 与系统源码 100% 同源
await esbuild.build({
  stdin: {
    contents: `
      export * from './src/data/seedData.ts';
      export * from './src/utils/csvHelper.ts';
    `,
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: TMP_BUNDLE,
});

const mod = await import(`${pathToFileURL(TMP_BUNDLE).href}?t=${Date.now()}`);
fs.unlinkSync(TMP_BUNDLE);

const {
  SEED_ENGINES,
  SEED_SYSTEMS,
  SEED_COMPONENTS,
  SEED_SPARE_CATALOG,
  SEED_FAULTS,
  SEED_PERSONNEL,
  SEED_WORK_ORDERS,
  buildCsvContent,
  exportEquipmentTreeToCsv,
  exportFaultsToCsv,
  exportPersonnelToCsv,
  exportWorkOrdersToCsv,
} = mod;

// 2. 生成全套 UTF-8 BOM 种子 CSV 文件与全量 JSON 快照
const enginesCsv = buildCsvContent(
  [
    '整机ID',
    '整机编码',
    '整机型号名称',
    '系列',
    '额定功率(kW)',
    '额定转速(rpm)',
    '缸数布置',
    '缸径×行程',
    '配装船舶',
    '机舱安装位',
    '出厂编号',
    '制造厂家',
    '投运日期',
    '累计运行小时(h)',
    '上次大修日期',
    '下次保养日期',
    '运行状态',
    '技术说明',
  ],
  SEED_ENGINES.map((e) => [
    e.id,
    e.code,
    e.name,
    e.modelSeries,
    e.powerKw,
    e.ratedRpm,
    e.cylinders,
    e.boreStrokeMm,
    e.vesselName,
    e.cabinLocation,
    e.serialNo,
    e.manufacturer,
    e.commissionDate,
    e.runningHours,
    e.lastOverhaulDate,
    e.nextMaintenanceDate,
    e.status,
    e.description,
  ])
);

const equipTreeCsv = exportEquipmentTreeToCsv(
  SEED_ENGINES,
  SEED_SYSTEMS,
  SEED_COMPONENTS
);
const faultsCsv = exportFaultsToCsv(
  SEED_FAULTS,
  SEED_ENGINES,
  SEED_SYSTEMS,
  SEED_COMPONENTS
);
const personnelCsv = exportPersonnelToCsv(SEED_PERSONNEL);
const workOrdersCsv = exportWorkOrdersToCsv(
  SEED_WORK_ORDERS,
  SEED_ENGINES,
  SEED_SYSTEMS,
  SEED_COMPONENTS,
  SEED_FAULTS
);

const sparesCsv = buildCsvContent(
  ['备件编码', '备件名称', '适用机型', '规格', '库存数量', '单位'],
  (SEED_SPARE_CATALOG || []).map((s) => [
    s.partCode,
    s.partName,
    s.applicableEngine,
    s.spec,
    s.stockQuantity,
    s.unit,
  ])
);

const snapshotJson = JSON.stringify(
  {
    schemaVersion: '2.0.0',
    systemName: '船用柴油机维修工单管理系统',
    exportedAt: '2026-12-01 20:30',
    label: '全量标准种子初始化快照（融合桌面三型机标准种子库）',
    engines: SEED_ENGINES,
    systems: SEED_SYSTEMS,
    components: SEED_COMPONENTS,
    spareCatalog: SEED_SPARE_CATALOG || [],
    faults: SEED_FAULTS,
    personnel: SEED_PERSONNEL,
    workOrders: SEED_WORK_ORDERS,
  },
  null,
  2
);

const seedFiles = [
  ['01_船用柴油机三型机整机台账.csv', enginesCsv],
  ['02_设备三级结构清单_整机_一级系统_二级部件.csv', equipTreeCsv],
  ['03_标准故障知识库_含等级与备件提示.csv', faultsCsv],
  ['04_运维人员名单_含3类角色与派工资质.csv', personnelCsv],
  ['05_全流程演示工单数据.csv', workOrdersCsv],
  ['06_系统全量初始化快照.json', snapshotJson],
  ['07_核心备件库存台账.csv', sparesCsv],
];

for (const [name, content] of seedFiles) {
  fs.writeFileSync(path.join(SEED_DIR, name), content, 'utf8');
}
console.log(`✓ 已生成 ${seedFiles.length} 份同源种子数据文件至 seed-data/`);

// 3. 将 docs/ 下所有 Markdown 交付文档同步转换为排版精美的 Word (.docx) 文档
function parseInlineRuns(text) {
  // 处理 **加粗** 与 `行内代码`
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return tokens.map((tok) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return new TextRun({
        text: tok.slice(2, -2),
        bold: true,
        font: 'Microsoft YaHei',
        size: 21,
        color: '0f172a',
      });
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return new TextRun({
        text: tok.slice(1, -1),
        font: 'Consolas',
        size: 19,
        color: '1d3c6a',
      });
    }
    return new TextRun({
      text: tok,
      font: 'Microsoft YaHei',
      size: 21,
      color: '1e293b',
    });
  });
}

function buildTableFromMarkdown(lines) {
  const rows = lines
    .map((line) =>
      line
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim())
    )
    .filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));

  if (rows.length === 0) return null;

  const colCount = rows[0].length;
  const colWidthPct = Math.floor(100 / colCount);

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map((cells, rowIdx) => {
      const isHeader = rowIdx === 0;
      return new TableRow({
        tableHeader: isHeader,
        children: cells.map(
          (cellText) =>
            new TableCell({
              width: { size: colWidthPct, type: WidthType.PERCENTAGE },
              shading: isHeader
                ? { type: ShadingType.CLEAR, color: 'auto', fill: '13294B' }
                : rowIdx % 2 === 0
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F8FAFC' }
                  : undefined,
              margins: { top: 80, bottom: 80, left: 110, right: 110 },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              },
              children: [
                new Paragraph({
                  spacing: { before: 20, after: 20 },
                  children: [
                    new TextRun({
                      text: cellText.replace(/\*\*/g, '').replace(/`/g, ''),
                      bold: isHeader,
                      font: 'Microsoft YaHei',
                      size: isHeader ? 19 : 18,
                      color: isHeader ? 'FFFFFF' : '1E293B',
                    }),
                  ],
                }),
              ],
            })
        ),
      });
    }),
  });
}

function markdownToDocxChildren(mdText) {
  const lines = mdText.replace(/\r\n/g, '\n').split('\n');
  const children = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 分隔线
    if (trimmed === '---') {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 120 },
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
          },
          children: [],
        })
      );
      i += 1;
      continue;
    }

    // 代码块
    if (trimmed.startsWith('```')) {
      i += 1;
      const codeLines = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 120 },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' },
          indent: { left: 240, right: 240 },
          children: codeLines.flatMap((cl, idx) => [
            new TextRun({
              text: cl,
              font: 'Consolas',
              size: 18,
              color: '0F172A',
              break: idx > 0 ? 1 : 0,
            }),
          ]),
        })
      );
      continue;
    }

    // Markdown 表格
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines = [];
      while (
        i < lines.length &&
        lines[i].trim().startsWith('|') &&
        lines[i].trim().endsWith('|')
      ) {
        tableLines.push(lines[i]);
        i += 1;
      }
      const tbl = buildTableFromMarkdown(tableLines);
      if (tbl) {
        children.push(tbl);
        children.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
      }
      continue;
    }

    // 标题 H1 / H2 / H3
    if (trimmed.startsWith('# ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          spacing: { before: 120, after: 200 },
          children: [
            new TextRun({
              text: trimmed.slice(2).trim(),
              bold: true,
              font: 'Microsoft YaHei',
              size: 34,
              color: '0C1B33',
            }),
          ],
        })
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: '1D3C6A' },
          },
          children: [
            new TextRun({
              text: trimmed.slice(3).trim(),
              bold: true,
              font: 'Microsoft YaHei',
              size: 26,
              color: '13294B',
            }),
          ],
        })
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 180, after: 80 },
          children: [
            new TextRun({
              text: trimmed.slice(4).trim(),
              bold: true,
              font: 'Microsoft YaHei',
              size: 23,
              color: '1D3C6A',
            }),
          ],
        })
      );
      i += 1;
      continue;
    }

    // 列表项
    if (/^([-*]|\d+\.)\s+/.test(trimmed)) {
      const cleaned = trimmed
        .replace(/^[-*]\s+\[x\]\s*/i, '☑ ')
        .replace(/^[-*]\s+/, '• ');
      children.push(
        new Paragraph({
          spacing: { before: 40, after: 60 },
          indent: { left: 280 },
          children: parseInlineRuns(cleaned),
        })
      );
      i += 1;
      continue;
    }

    // 普通段落
    children.push(
      new Paragraph({
        spacing: { before: 50, after: 80, line: 340 },
        children: parseInlineRuns(trimmed),
      })
    );
    i += 1;
  }

  return children;
}

const mdFiles = fs
  .readdirSync(DOCS_DIR)
  .filter((f) => f.endsWith('.md'))
  .sort();

for (const mdFile of mdFiles) {
  const mdPath = path.join(DOCS_DIR, mdFile);
  const docxPath = path.join(DOCS_DIR, mdFile.replace(/\.md$/, '.docx'));
  const mdContent = fs.readFileSync(mdPath, 'utf8');

  const doc = new Document({
    creator: '船用柴油机维修工单管理系统项目组',
    title: mdFile.replace(/\.md$/, ''),
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1100, right: 1000, bottom: 1100, left: 1000 },
          },
        },
        children: markdownToDocxChildren(mdContent),
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(docxPath, buffer);
  console.log(`✓ 已生成 Word 文档: docs/${path.basename(docxPath)}`);
}
