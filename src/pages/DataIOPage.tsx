import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  decodeBufferSmart,
  exportEquipmentTreeToCsv,
  exportFaultsToCsv,
  exportPersonnelToCsv,
  exportSpareCatalogToCsv,
  exportWorkOrdersToCsv,
  importFaultsFromCsv,
  importPersonnelFromCsv,
  importWorkOrdersFromCsv,
  parseCsvText,
  triggerBrowserDownload,
  validateBackupJson,
} from '../utils/csvHelper';
import { buildBackupPayload } from '../utils/storage';
import { hasPermission } from '../utils/rbac';

type CsvImportTarget = 'workOrders' | 'faults' | 'personnel';

export const DataIOPage: React.FC = () => {
  const {
    state,
    currentUser,
    importWorkOrdersBatch,
    importFaultsBatch,
    importPersonnelBatch,
    restoreFromBackupPayload,
    pushToast,
  } = useApp();

  const canImportExport = hasPermission(currentUser, 'import_export');

  // CSV 导入预览状态
  const [csvTarget, setCsvTarget] = useState<CsvImportTarget>('workOrders');
  const [csvMode, setCsvMode] = useState<'append' | 'replace'>('append');
  const [csvPreview, setCsvPreview] = useState<{
    filename: string;
    encoding: string;
    headers: string[];
    records: Record<string, string>[];
  } | null>(null);
  const [importReport, setImportReport] = useState<{
    type: 'success' | 'error';
    message: string;
    details?: string[];
  } | null>(null);

  // JSON 导入预览状态
  const [jsonPreview, setJsonPreview] = useState<{
    filename: string;
    warnings: string[];
    payload: NonNullable<
      Extract<ReturnType<typeof validateBackupJson>, { valid: true }>['payload']
    >;
  } | null>(null);

  const csvFileRef = useRef<HTMLInputElement>(null);
  const jsonFileRef = useRef<HTMLInputElement>(null);

  // 实时预校验 CSV 内容与影响差异（拦截错表覆盖、统计将新增/跳过/移除/拒绝条数）
  const csvDiffSummary = useMemo(() => {
    if (!csvPreview) return null;
    if (csvTarget === 'workOrders') {
      const parsed = importWorkOrdersFromCsv(
        csvPreview.records,
        state.engines,
        state.systems,
        state.components,
        state.faults,
        state.personnel
      );
      const existingNos = new Set(state.workOrders.map((w) => w.orderNo));
      const incomingNos = new Set(parsed.imported.map((w) => w.orderNo));
      const willAdd = parsed.imported.filter(
        (w) => !existingNos.has(w.orderNo)
      ).length;
      const willSkipDup = parsed.imported.length - willAdd;
      const willRemove =
        csvMode === 'replace'
          ? state.workOrders.filter((w) => !incomingNos.has(w.orderNo)).length
          : 0;
      const willPreserveLogs =
        csvMode === 'replace'
          ? state.workOrders
              .filter((w) => incomingNos.has(w.orderNo))
              .reduce((s, w) => s + w.logs.length, 0)
          : 0;
      return {
        validCount: parsed.imported.length,
        rejectedCount: csvPreview.records.length - parsed.imported.length,
        willAdd,
        willSkipDup,
        willRemove,
        willPreserveLogs,
        errors: parsed.errors,
      };
    }
    if (csvTarget === 'faults') {
      const parsed = importFaultsFromCsv(
        csvPreview.records,
        state.engines,
        state.systems,
        state.components
      );
      const existingCodes = new Set(state.faults.map((f) => f.code));
      const willAdd = parsed.imported.filter(
        (f) => !existingCodes.has(f.code)
      ).length;
      return {
        validCount: parsed.imported.length,
        rejectedCount: csvPreview.records.length - parsed.imported.length,
        willAdd,
        willSkipDup: parsed.imported.length - willAdd,
        willRemove: csvMode === 'replace' ? state.faults.length : 0,
        willPreserveLogs: 0,
        errors: parsed.errors,
      };
    }
    const parsed = importPersonnelFromCsv(csvPreview.records);
    const existingNos = new Set(state.personnel.map((p) => p.employeeNo));
    const willAdd = parsed.imported.filter(
      (p) => !existingNos.has(p.employeeNo)
    ).length;
    return {
      validCount: parsed.imported.length,
      rejectedCount: csvPreview.records.length - parsed.imported.length,
      willAdd,
      willSkipDup: parsed.imported.length - willAdd,
      willRemove: csvMode === 'replace' ? state.personnel.length : 0,
      willPreserveLogs: 0,
      errors: parsed.errors,
    };
  }, [csvPreview, csvTarget, csvMode, state]);

  if (!canImportExport) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-10 text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">
          访问被拦截（RBAC 权限控制）
        </h3>
        <p className="text-xs text-slate-500">
          当前角色【{currentUser.roleLabel}】无权访问数据导入导出中心，请联系系统管理员或维修主管操作。
        </p>
      </div>
    );
  }

  const stamp = () => {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  };

  // ============ 导出动作 ============
  const handleExportJson = () => {
    const payload = buildBackupPayload(state, '数据中心全量JSON导出');
    const json = JSON.stringify(payload, null, 2);
    triggerBrowserDownload(
      json,
      `船用柴油机工单系统全量备份_${stamp()}.json`,
      'application/json;charset=utf-8'
    );
    pushToast(
      'success',
      '全量 JSON 数据导出成功',
      `包含 ${state.engines.length} 型整机、${state.components.length} 部件、${state.faults.length} 故障、${state.workOrders.length} 工单`
    );
  };

  const handleExportCsv = (
    type: 'workOrders' | 'equipment' | 'faults' | 'personnel' | 'spares'
  ) => {
    if (type === 'workOrders') {
      const csv = exportWorkOrdersToCsv(
        state.workOrders,
        state.engines,
        state.systems,
        state.components,
        state.faults
      );
      triggerBrowserDownload(
        csv,
        `维修工单台账_${stamp()}.csv`,
        'text/csv;charset=utf-8'
      );
      pushToast('success', '工单 CSV 导出成功（UTF-8 BOM 无乱码）');
    } else if (type === 'equipment') {
      const csv = exportEquipmentTreeToCsv(
        state.engines,
        state.systems,
        state.components
      );
      triggerBrowserDownload(
        csv,
        `船用柴油机三级设备清单_${stamp()}.csv`,
        'text/csv;charset=utf-8'
      );
      pushToast('success', '三级设备结构清单 CSV 导出成功（UTF-8 BOM）');
    } else if (type === 'faults') {
      const csv = exportFaultsToCsv(
        state.faults,
        state.engines,
        state.systems,
        state.components
      );
      triggerBrowserDownload(
        csv,
        `标准故障知识库_${stamp()}.csv`,
        'text/csv;charset=utf-8'
      );
      pushToast('success', '标准故障库 CSV 导出成功（UTF-8 BOM）');
    } else if (type === 'spares') {
      const csv = exportSpareCatalogToCsv(state.spareCatalog);
      triggerBrowserDownload(
        csv,
        `船用柴油机备件库存台账_${stamp()}.csv`,
        'text/csv;charset=utf-8'
      );
      pushToast('success', '备件库存台账 CSV 导出成功（UTF-8 BOM）');
    } else {
      const csv = exportPersonnelToCsv(state.personnel);
      triggerBrowserDownload(
        csv,
        `运维人员及派工资质名单_${stamp()}.csv`,
        'text/csv;charset=utf-8'
      );
      pushToast('success', '人员名单 CSV 导出成功（UTF-8 BOM）');
    }
  };

  // ============ CSV 读取与编码智能识别 ============
  const handleCsvFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportReport(null);

    try {
      const buffer = await file.arrayBuffer();
      const { text, encoding } = decodeBufferSmart(buffer);
      const parsed = parseCsvText(text);

      if (parsed.records.length === 0) {
        setImportReport({
          type: 'error',
          message: `文件 ${file.name} 未解析出有效数据行（识别编码：${encoding}）。`,
        });
        setCsvPreview(null);
        return;
      }

      setCsvPreview({
        filename: file.name,
        encoding,
        headers: parsed.headers,
        records: parsed.records,
      });
    } catch (err) {
      setImportReport({
        type: 'error',
        message: `读取 CSV 失败：${err instanceof Error ? err.message : '未知错误'}`,
      });
    } finally {
      if (csvFileRef.current) csvFileRef.current.value = '';
    }
  };

  const handleConfirmCsvImport = () => {
    if (!csvPreview) return;

    if (csvTarget === 'workOrders') {
      const { imported, errors } = importWorkOrdersFromCsv(
        csvPreview.records,
        state.engines,
        state.systems,
        state.components,
        state.faults,
        state.personnel
      );
      if (imported.length === 0) {
        setImportReport({
          type: 'error',
          message: '未能导入任何有效工单，请核对表头格式。',
          details: errors,
        });
        return;
      }
      const res = importWorkOrdersBatch(imported, csvMode);
      setImportReport({
        type: res.ok ? 'success' : 'error',
        message: `${res.message}（源编码：${csvPreview.encoding}）。`,
        details: errors.length > 0 ? errors : undefined,
      });
      setCsvPreview(null);
    } else if (csvTarget === 'faults') {
      const { imported, errors } = importFaultsFromCsv(
        csvPreview.records,
        state.engines,
        state.systems,
        state.components
      );
      if (imported.length === 0) {
        setImportReport({
          type: 'error',
          message: '未能导入有效故障库条目，请核对表头是否包含「故障名称」及有效设备关联。',
          details: errors,
        });
        return;
      }
      const res = importFaultsBatch(imported, csvMode);
      setImportReport({
        type: res.ok ? 'success' : 'error',
        message: `${res.message}（源编码：${csvPreview.encoding}）。`,
        details: errors.length > 0 ? errors : undefined,
      });
      setCsvPreview(null);
    } else {
      const { imported, errors } = importPersonnelFromCsv(csvPreview.records);
      if (imported.length === 0) {
        setImportReport({
          type: 'error',
          message: '未能导入人员名单，请核对表头是否包含「姓名」。',
          details: errors,
        });
        return;
      }
      const res = importPersonnelBatch(imported, csvMode);
      setImportReport({
        type: res.ok ? 'success' : 'error',
        message: `${res.message}（源编码：${csvPreview.encoding}）。`,
        details: errors.length > 0 ? errors : undefined,
      });
      setCsvPreview(null);
    }
  };

  // ============ JSON 备份导入读取 ============
  const handleJsonFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportReport(null);
    try {
      const buffer = await file.arrayBuffer();
      const { text } = decodeBufferSmart(buffer);
      const checked = validateBackupJson(text);
      if (!checked.valid) {
        setImportReport({
          type: 'error',
          message: checked.error,
        });
        setJsonPreview(null);
        return;
      }
      setJsonPreview({
        filename: file.name,
        warnings: checked.warnings,
        payload: checked.payload,
      });
    } catch (err) {
      setImportReport({
        type: 'error',
        message: `JSON 文件读取失败：${err instanceof Error ? err.message : '未知错误'}`,
      });
    } finally {
      if (jsonFileRef.current) jsonFileRef.current.value = '';
    }
  };

  const handleConfirmJsonRestore = () => {
    if (!jsonPreview) return;
    const res = restoreFromBackupPayload(jsonPreview.payload);
    if (res.ok) {
      setImportReport({
        type: 'success',
        message: `已从 ${jsonPreview.filename} 完成全量业务数据恢复！`,
      });
      setJsonPreview(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl surface-card p-4 sm:p-5">
        <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5 tracking-tight">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-navy-800 to-sky-700 text-white flex items-center justify-center shadow-sm">
            <Database className="w-4 h-4" />
          </span>
          全量业务数据导入与导出中心（CSV / JSON）
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          导出 CSV 自动写入 UTF-8 BOM 签名确保 Excel/WPS 打开零中文乱码；导入 CSV 内置 UTF-8 / GB18030(GBK) 双编码自动探测引擎
        </p>
      </div>

      {/* 反馈提示条 */}
      {importReport && (
        <div
          className={`rounded-xl border p-4 flex items-start gap-3 text-xs ${
            importReport.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {importReport.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="font-semibold">{importReport.message}</div>
            {importReport.details && importReport.details.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 opacity-90">
                {importReport.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* 上半部：数据导出卡片组 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Download className="w-4 h-4 text-sky-600" />
              一、业务数据导出（UTF-8 BOM 防乱码 CSV & 全量 JSON）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              支持单表导出用于 Excel 统计分析，或导出全量 JSON 用于归档与跨设备迁移恢复
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 text-xs">
          {/* JSON 全量 */}
          <div className="rounded-xl border border-navy-200 bg-navy-900 text-white p-4 flex flex-col justify-between space-y-3">
            <div>
              <FileJson className="w-6 h-6 text-sky-300" />
              <div className="font-bold text-sm mt-2">全量业务快照 (JSON)</div>
              <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                完整打包整机、三级树、备件库、故障库、人员与含审计日志的全部工单
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportJson}
              className="w-full py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-semibold transition"
            >
              导出全量 JSON
            </button>
          </div>

          {/* 5个核心业务表 CSV 导出 */}
          {[
            {
              key: 'workOrders' as const,
              title: '维修工单台账 (CSV)',
              count: `${state.workOrders.length} 条工单`,
              desc: '含缸号/单元号、运转小时、承修人、修复时长、满意度与验收意见',
              testId: 'btn-export-workorders-csv',
            },
            {
              key: 'equipment' as const,
              title: '三级设备清单 (CSV)',
              count: `${state.engines.length} 机 / ${state.components.length} 部件`,
              desc: '整机 → 一级系统 → 二级部件完整层级与寿命参数表',
              testId: 'btn-export-equipment-csv',
            },
            {
              key: 'faults' as const,
              title: '标准故障知识库 (CSV)',
              count: `${state.faults.length} 条故障`,
              desc: '含故障等级、备件提示、典型现象与标准排查步骤',
              testId: 'btn-export-faults-csv',
            },
            {
              key: 'spares' as const,
              title: '备件库存台账 (CSV)',
              count: `${state.spareCatalog.length} 项备件`,
              desc: '含备件编码、规格型号、适用机型、实时库存余量与低库存预警状态',
              testId: 'btn-export-spares-csv',
            },
            {
              key: 'personnel' as const,
              title: '人员与资质名单 (CSV)',
              count: `${state.personnel.length} 名人员`,
              desc: '含角色权限分类、派工资质等级与班组专业特长',
              testId: 'btn-export-personnel-csv',
            },
          ].map((item) => (
            <div
              key={item.key}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                    {item.count}
                  </span>
                </div>
                <div className="font-bold text-slate-800 text-sm mt-2">
                  {item.title}
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>
              <button
                type="button"
                data-testid={item.testId}
                onClick={() => handleExportCsv(item.key)}
                className="w-full py-2 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 font-semibold transition"
              >
                导出 CSV（无乱码）
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 下半部：CSV 导入 & JSON 恢复 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        {/* CSV 导入面板 */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-emerald-600" />
              二、CSV 批量导入（UTF-8 / GBK 中文乱码自动兼容）
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                目标业务表
              </label>
              <select
                value={csvTarget}
                onChange={(e) => {
                  setCsvTarget(e.target.value as CsvImportTarget);
                  setCsvPreview(null);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="workOrders">维修工单台账 (CSV)</option>
                <option value="faults">标准故障知识库 (CSV)</option>
                <option value="personnel">运维人员名单 (CSV)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                导入写入策略
              </label>
              <select
                value={csvMode}
                onChange={(e) =>
                  setCsvMode(e.target.value as 'append' | 'replace')
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="append">增量追加（按编码自动去重）</option>
                <option value="replace">覆盖替换当前业务表</option>
              </select>
            </div>
          </div>

          <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center space-y-2 bg-slate-50/50">
            <FileSpreadsheet className="w-8 h-8 text-emerald-600 mx-auto" />
            <div className="font-medium text-slate-700">
              选择本地 CSV 文件（支持本系统导出文件或项目 seed-data 种子文件）
            </div>
            <p className="text-[11px] text-slate-500">
              自动探测 UTF-8 (BOM) / UTF-8 / Windows Excel GB18030(GBK) 编码，预览确认无乱码后再写入
            </p>
            <input
              ref={csvFileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="hidden"
              id="csv-upload-input"
            />
            <label
              htmlFor="csv-upload-input"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              选择 CSV 文件并解析预览
            </label>
          </div>

          {csvPreview && csvDiffSummary && (
            <div
              data-testid="csv-import-preview"
              className={`rounded-xl border p-3.5 space-y-3 ${
                csvDiffSummary.validCount === 0
                  ? 'border-rose-300 bg-rose-50/60'
                  : 'border-emerald-200 bg-emerald-50/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span
                    className={`font-bold ${
                      csvDiffSummary.validCount === 0
                        ? 'text-rose-900'
                        : 'text-emerald-900'
                    }`}
                  >
                    {csvDiffSummary.validCount === 0
                      ? `校验未通过（已拦截）：${csvPreview.filename}`
                      : `预校验通过：${csvPreview.filename}`}
                  </span>
                  <div className="text-[11px] text-slate-700 mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                    <span>
                      编码：<strong>{csvPreview.encoding}</strong>
                    </span>
                    <span>
                      有效通过：<strong className="text-emerald-700">{csvDiffSummary.validCount}</strong> 条
                    </span>
                    <span>
                      校验拒绝：<strong className="text-rose-700">{csvDiffSummary.rejectedCount}</strong> 条
                    </span>
                    {csvMode === 'append' ? (
                      <>
                        <span>
                          预计新增：<strong>{csvDiffSummary.willAdd}</strong>
                        </span>
                        <span>
                          重复跳过：<strong>{csvDiffSummary.willSkipDup}</strong>
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          覆盖移除：<strong className="text-amber-700">{csvDiffSummary.willRemove}</strong> 条
                        </span>
                        {csvTarget === 'workOrders' && (
                          <span>
                            保留原审计日志：<strong>{csvDiffSummary.willPreserveLogs}</strong> 条（并自动建安全还原点）
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvPreview(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    data-testid="btn-confirm-csv-import"
                    disabled={csvDiffSummary.validCount === 0}
                    onClick={handleConfirmCsvImport}
                    className={`px-3.5 py-1.5 rounded-lg font-semibold ${
                      csvDiffSummary.validCount > 0
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {csvDiffSummary.validCount === 0
                      ? '无有效记录可导入'
                      : `确认导入 (${csvDiffSummary.validCount} 条)`}
                  </button>
                </div>
              </div>

              {csvDiffSummary.errors.length > 0 && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-[11px] text-rose-800 space-y-0.5 max-h-28 overflow-y-auto">
                  {csvDiffSummary.errors.slice(0, 6).map((err, idx) => (
                    <div key={idx}>• {err}</div>
                  ))}
                  {csvDiffSummary.errors.length > 6 && (
                    <div>...另有 {csvDiffSummary.errors.length - 6} 条校验错误</div>
                  )}
                </div>
              )}

              <div className="overflow-x-auto bg-white rounded-lg border border-slate-200 max-h-44">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      {csvPreview.headers.slice(0, 6).map((h) => (
                        <th key={h} className="py-1.5 px-2 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {csvPreview.records.slice(0, 5).map((r, idx) => (
                      <tr key={idx}>
                        {csvPreview.headers.slice(0, 6).map((h) => (
                          <td
                            key={h}
                            className="py-1.5 px-2 truncate max-w-[140px]"
                          >
                            {r[h]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* JSON 全量恢复面板 */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <FileJson className="w-4 h-4 text-sky-600" />
            三、全量 JSON 快照文件导入与恢复
          </h3>

          <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center space-y-2 bg-slate-50/50">
            <FileJson className="w-8 h-8 text-sky-600 mx-auto" />
            <div className="font-medium text-slate-700">
              上传本系统导出的全量 JSON 备份文件
            </div>
            <p className="text-[11px] text-slate-500">
              导入前将自动校验整机、系统、部件、故障库、人员与工单 6 项核心数据结构完整性
            </p>
            <input
              ref={jsonFileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonFileChange}
              className="hidden"
              id="json-upload-input"
            />
            <label
              htmlFor="json-upload-input"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 text-white font-semibold hover:bg-navy-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              选择 JSON 备份文件
            </label>
          </div>

          {jsonPreview && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-3">
              <div className="font-bold text-navy-900">
                备份文件校验通过：{jsonPreview.filename}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="bg-white rounded p-2 border border-sky-100">
                  整机：<strong>{jsonPreview.payload.engines.length}</strong> 台
                </div>
                <div className="bg-white rounded p-2 border border-sky-100">
                  三级部件：<strong>{jsonPreview.payload.components.length}</strong> 个
                </div>
                <div className="bg-white rounded p-2 border border-sky-100">
                  备件库存：
                  <strong>
                    {jsonPreview.payload.spareCatalog
                      ? `${jsonPreview.payload.spareCatalog.length} 项`
                      : '未包含（保留现库）'}
                  </strong>
                </div>
                <div className="bg-white rounded p-2 border border-sky-100">
                  故障库：<strong>{jsonPreview.payload.faults.length}</strong> 条
                </div>
                <div className="bg-white rounded p-2 border border-sky-100">
                  人员：<strong>{jsonPreview.payload.personnel.length}</strong> 人
                </div>
                <div className="bg-white rounded p-2 border border-sky-100">
                  工单：<strong>{jsonPreview.payload.workOrders.length}</strong> 条
                </div>
              </div>
              {jsonPreview.warnings.length > 0 && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900">
                  {jsonPreview.warnings.map((w, i) => (
                    <div key={i}>⚠️ {w}</div>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setJsonPreview(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirmJsonRestore}
                  className="px-4 py-1.5 rounded-lg bg-sky-600 text-white font-semibold hover:bg-sky-700"
                >
                  确认覆盖恢复全量数据
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
