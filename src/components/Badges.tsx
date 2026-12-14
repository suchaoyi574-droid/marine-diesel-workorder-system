import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  EquipmentStatus,
  FaultLevel,
  Priority,
  SkillLevel,
  ToastMessage,
  UserRole,
  WorkOrderStatus,
} from '../types';
import { ROLE_META } from '../utils/rbac';

export const StatusBadge: React.FC<{ status: WorkOrderStatus }> = ({
  status,
}) => {
  const styles: Record<WorkOrderStatus, string> = {
    待派单: 'bg-amber-50/90 text-amber-800 border-amber-200/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
    已派单: 'bg-sky-50/90 text-sky-800 border-sky-200/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
    维修中: 'bg-indigo-50/90 text-indigo-800 border-indigo-200/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
    试车中: 'bg-purple-50/90 text-purple-800 border-purple-200/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
    已验收:
      'bg-emerald-50/90 text-emerald-800 border-emerald-200/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
  };
  const dots: Record<WorkOrderStatus, string> = {
    待派单: 'bg-amber-500 ring-2 ring-amber-500/20',
    已派单: 'bg-sky-500 ring-2 ring-sky-500/20',
    维修中: 'bg-indigo-500 ring-2 ring-indigo-500/20',
    试车中: 'bg-purple-500 ring-2 ring-purple-500/20',
    已验收: 'bg-emerald-500 ring-2 ring-emerald-500/20',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${styles[status]}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dots[status]}`} />
      {status}
    </span>
  );
};

export const FaultLevelBadge: React.FC<{ level: FaultLevel }> = ({ level }) => {
  const styles: Record<FaultLevel, string> = {
    初级: 'bg-teal-50/90 text-teal-800 border-teal-200/90 font-medium',
    中级: 'bg-orange-50/90 text-orange-800 border-orange-200/90 font-medium',
    高级: 'bg-rose-50/95 text-rose-700 border-rose-300/90 font-semibold',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] border whitespace-nowrap shrink-0 ${styles[level]}`}
    >
      {level}故障
    </span>
  );
};

export const SkillLevelBadge: React.FC<{ level: SkillLevel }> = ({ level }) => {
  const styles: Record<SkillLevel, string> = {
    初级: 'bg-slate-100/90 text-slate-700 border-slate-200 font-medium',
    中级: 'bg-sky-50/90 text-sky-700 border-sky-200 font-medium',
    高级: 'bg-amber-50/95 text-amber-800 border-amber-300 font-semibold',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] border whitespace-nowrap shrink-0 ${styles[level]}`}
    >
      {level}资质
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => {
  const styles: Record<Priority, string> = {
    一般: 'bg-slate-100 text-slate-600 border border-slate-200/80',
    紧急: 'bg-amber-50 text-amber-800 border border-amber-200 font-semibold',
    特急: 'bg-rose-50 text-rose-700 border border-rose-200 font-bold',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] whitespace-nowrap shrink-0 ${styles[priority]}`}
    >
      {priority}
    </span>
  );
};

export const EquipmentStatusBadge: React.FC<{ status: EquipmentStatus }> = ({
  status,
}) => {
  const styles: Record<EquipmentStatus, string> = {
    运行中: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    维护中: 'bg-amber-50 text-amber-700 border-amber-200',
    停机检修: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 ${styles[status]}`}
    >
      {status}
    </span>
  );
};

export const RoleBadge: React.FC<{ role: UserRole }> = ({ role }) => {
  const meta = ROLE_META[role];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border whitespace-nowrap shrink-0 ${meta.badgeColor}`}
    >
      {meta.label}
    </span>
  );
};

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-5 right-5 z-[999] flex flex-col gap-2.5 max-w-md w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const styleMap: Record<ToastMessage['type'], string> = {
          success: 'bg-white border-l-4 border-l-emerald-500 border-slate-200',
          error: 'bg-white border-l-4 border-l-rose-600 border-rose-200',
          warning: 'bg-white border-l-4 border-l-amber-500 border-amber-200',
          info: 'bg-white border-l-4 border-l-sky-600 border-sky-200',
        };
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
              ? ShieldAlert
              : t.type === 'warning'
                ? AlertTriangle
                : Info;
        const iconColor =
          t.type === 'success'
            ? 'text-emerald-600'
            : t.type === 'error'
              ? 'text-rose-600'
              : t.type === 'warning'
                ? 'text-amber-600'
                : 'text-sky-600';
        return (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto rounded-xl border backdrop-blur-md shadow-xl shadow-navy-900/10 p-3.5 flex items-start gap-3 transition-all animate-fade-up ${styleMap[t.type]}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-900">
                {t.title}
              </div>
              {t.description && (
                <div className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
              aria-label="关闭提示"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
