import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Inbox,
  Info,
  Lock,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import type { AdminSessionUser } from '../../utils/adminApi';
import { hasAdminPermission } from '../../utils/adminApi';

export type StatCardTone = 'crimson' | 'blue' | 'violet' | 'emerald';

const TONE_MAP: Record<
  StatCardTone,
  {
    bg: string;
    border: string;
    iconBg: string;
    iconColor: string;
    stroke: string;
    fillStart: string;
    fillEnd: string;
  }
> = {
  crimson: {
    bg: 'bg-gradient-to-br from-[#FFF4F6] via-[#FFF8F9] to-white dark:from-[#261217] dark:via-[#1B1215] dark:to-[#141418]',
    border: 'border-[#F7DCE2] dark:border-rose-500/20',
    iconBg: 'bg-[#FFD6DF] dark:bg-rose-500/20',
    iconColor: 'text-[#DC143C] dark:text-rose-400',
    stroke: '#E11D48',
    fillStart: 'rgba(225, 29, 72, 0.24)',
    fillEnd: 'rgba(225, 29, 72, 0.0)',
  },
  blue: {
    bg: 'bg-gradient-to-br from-[#F1F6FF] via-[#F6F9FF] to-white dark:from-[#101829] dark:via-[#111520] dark:to-[#141418]',
    border: 'border-[#DCE7FC] dark:border-blue-500/20',
    iconBg: 'bg-[#D6E6FF] dark:bg-blue-500/20',
    iconColor: 'text-[#2563EB] dark:text-blue-400',
    stroke: '#3B82F6',
    fillStart: 'rgba(59, 130, 246, 0.24)',
    fillEnd: 'rgba(59, 130, 246, 0.0)',
  },
  violet: {
    bg: 'bg-gradient-to-br from-[#F6F2FF] via-[#FAF7FF] to-white dark:from-[#191326] dark:via-[#16131F] dark:to-[#141418]',
    border: 'border-[#E6DCFC] dark:border-violet-500/20',
    iconBg: 'bg-[#E6D6FF] dark:bg-violet-500/20',
    iconColor: 'text-[#7C3AED] dark:text-violet-400',
    stroke: '#8B5CF6',
    fillStart: 'rgba(139, 92, 246, 0.24)',
    fillEnd: 'rgba(139, 92, 246, 0.0)',
  },
  emerald: {
    bg: 'bg-gradient-to-br from-[#EFFDF5] via-[#F5FEF9] to-white dark:from-[#0E1F17] dark:via-[#111B16] dark:to-[#141418]',
    border: 'border-[#D1F2DE] dark:border-emerald-500/20',
    iconBg: 'bg-[#CCF4DC] dark:bg-emerald-500/20',
    iconColor: 'text-[#16A34A] dark:text-emerald-400',
    stroke: '#22C55E',
    fillStart: 'rgba(34, 197, 94, 0.24)',
    fillEnd: 'rgba(34, 197, 94, 0.0)',
  },
};

function buildSparklinePaths(values: number[]): { line: string; area: string } | null {
  if (!Array.isArray(values) || values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const w = 180;
  const h = 42;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 10);
    return { x, y };
  });

  let line = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = (prev.x + curr.x) / 2;
    line += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;
  return { line, area };
}

export interface StatCardProps {
  tone: StatCardTone;
  icon: React.ReactNode;
  value: string | number | null;
  label: string;
  sublabel?: string;
  delta?: { value: string; positive?: boolean } | null;
  sparkline?: number[];
  unavailable?: boolean;
  source?: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  tone,
  icon,
  value,
  label,
  sublabel,
  delta,
  sparkline,
  unavailable,
  source,
  onClick,
}) => {
  const palette = TONE_MAP[tone];
  const gradientId = React.useId().replace(/:/g, '');
  const paths = sparkline && sparkline.some((v) => v > 0) ? buildSparklinePaths(sparkline) : null;

  const Wrapper: React.ElementType = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={source}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all duration-200 ${palette.bg} ${palette.border} ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : 'shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
      }`}
    >
      <div className="relative z-10 flex items-start gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${palette.iconBg} ${palette.iconColor}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          {unavailable || value === null || value === undefined ? (
            <div className="text-lg font-semibold tracking-tight text-slate-600 dark:text-slate-300">
              Data unavailable
            </div>
          ) : (
            <div className="font-semibold tracking-tight text-[28px] leading-tight text-slate-900 dark:text-white tabular-nums">
              {value}
            </div>
          )}
          <div className="mt-0.5 truncate text-[13px] font-medium text-slate-600 dark:text-slate-400">
            {label}
          </div>
          {delta ? (
            <div
              className={`mt-1.5 inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                delta.positive === false
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {delta.positive === false ? (
                <ArrowDown className="h-3 w-3" />
              ) : (
                <ArrowUp className="h-3 w-3" />
              )}
              <span>{delta.value}</span>
            </div>
          ) : sublabel ? (
            <div className="mt-1.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {sublabel}
            </div>
          ) : null}
        </div>
      </div>

      {paths && (
        <div className="pointer-events-none relative mt-3 -mx-5 -mb-5 h-10 w-[calc(100%+2.5rem)]">
          <svg
            viewBox="0 0 180 42"
            preserveAspectRatio="none"
            className="h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette.fillStart} />
                <stop offset="100%" stopColor={palette.fillEnd} />
              </linearGradient>
            </defs>
            <path d={paths.area} fill={`url(#${gradientId})`} />
            <path
              d={paths.line}
              fill="none"
              stroke={palette.stroke}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.8"
            />
          </svg>
        </div>
      )}
    </Wrapper>
  );
};

export type StatusKind =
  | 'online'
  | 'degraded'
  | 'offline'
  | 'not_configured'
  | 'approved'
  | 'pending'
  | 'rejected'
  | 'warning'
  | 'info'
  | 'neutral';

const STATUS_STYLES: Record<StatusKind, { dot: string; text: string; bg: string }> = {
  online: {
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/70 dark:border-emerald-500/25',
  },
  approved: {
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/70 dark:border-emerald-500/25',
  },
  degraded: {
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200/70 dark:border-amber-500/25',
  },
  pending: {
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200/70 dark:border-amber-500/25',
  },
  warning: {
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200/70 dark:border-amber-500/25',
  },
  offline: {
    dot: 'bg-rose-500',
    text: 'text-rose-700 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-500/10 border-rose-200/70 dark:border-rose-500/25',
  },
  rejected: {
    dot: 'bg-rose-500',
    text: 'text-rose-700 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-500/10 border-rose-200/70 dark:border-rose-500/25',
  },
  not_configured: {
    dot: 'bg-slate-400',
    text: 'text-slate-600 dark:text-slate-400',
    bg: 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10',
  },
  info: {
    dot: 'bg-blue-500',
    text: 'text-blue-700 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-500/10 border-blue-200/70 dark:border-blue-500/25',
  },
  neutral: {
    dot: 'bg-slate-400',
    text: 'text-slate-700 dark:text-slate-300',
    bg: 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10',
  },
};

export const StatusIndicator: React.FC<{
  status: StatusKind;
  label: string;
  compact?: boolean;
}> = ({ status, label, compact = false }) => {
  const s = STATUS_STYLES[status] || STATUS_STYLES.neutral;
  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${s.text}`}>
        <span className={`h-2 w-2 rounded-full ${s.dot}`} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${s.bg} ${s.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  description?: string;
  actions?: React.ReactNode;
}> = ({ title, description, actions }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const AdminCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-white/10 dark:bg-[#131318] ${className}`}
  >
    {children}
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center dark:border-white/10 dark:bg-white/[0.02]">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm border border-slate-200/70 dark:bg-white/5 dark:border-white/10 dark:text-slate-500">
      {icon || <Inbox className="h-5 w-5" />}
    </div>
    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-rose-900 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">
    <div className="flex items-start gap-3">
      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
      <div>
        <div className="text-sm font-semibold">Unable to load data</div>
        <div className="mt-0.5 text-xs opacity-90">{message}</div>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    )}
  </div>
);

export const InfoBanner: React.FC<{
  children: React.ReactNode;
  tone?: 'info' | 'warning' | 'success';
  className?: string;
}> = ({ children, tone = 'info', className = '' }) => {
  const styles =
    tone === 'warning'
      ? 'border-amber-200/80 bg-amber-50 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200'
      : tone === 'success'
        ? 'border-emerald-200/80 bg-emerald-50 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200'
        : 'border-slate-200/80 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300';
  const Icon = tone === 'warning' ? AlertTriangle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${styles} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0 opacity-80" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
};

export const LoadingSkeleton: React.FC<{ rows?: number; kpis?: boolean }> = ({
  rows = 4,
  kpis = false,
}) => (
  <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading">
    {kpis && (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-slate-200/70 bg-slate-100/80 dark:border-white/10 dark:bg-white/[0.04]"
          />
        ))}
      </div>
    )}
    <div className="rounded-2xl border border-slate-200/70 bg-white p-5 dark:border-white/10 dark:bg-[#131318]">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-9 rounded-lg bg-slate-100 dark:bg-white/[0.04]"
            style={{ width: `${92 - (i % 3) * 12}%` }}
          />
        ))}
      </div>
    </div>
  </div>
);

export const PermissionGuard: React.FC<{
  session: AdminSessionUser | null;
  permission: string;
  children: React.ReactNode;
}> = ({ session, permission, children }) => {
  if (hasAdminPermission(session, permission)) {
    return <>{children}</>;
  }
  return (
    <EmptyState
      icon={<Lock className="h-5 w-5" />}
      title="Restricted Module"
      description={`Your current role (${session?.role || 'unknown'}) does not grant the "${permission}" permission. Contact a Super Admin to request access.`}
    />
  );
};

export interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  requireReason?: boolean;
  reasonPlaceholder?: string;
  busy?: boolean;
  onConfirm: (reason: string) => void | Promise<void>;
  onClose: () => void;
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  requireReason = true,
  reasonPlaceholder = 'Provide a brief reason for the audit log...',
  busy = false,
  onConfirm,
  onClose,
}) => {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setLocalError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = reason.trim();
    if (requireReason && cleaned.length < 4) {
      setLocalError('Please enter at least 4 characters explaining this action.');
      return;
    }
    setLocalError(null);
    await onConfirm(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                destructive
                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400'
                  : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2
              id="admin-confirm-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>

        {requireReason && (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Audit Log Reason <span className="text-rose-600">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={400}
              placeholder={reasonPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#DC143C] focus:bg-white focus:ring-2 focus:ring-[#DC143C]/15 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:bg-[#1C1C24]"
            />
            {localError && (
              <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {localError}
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50 ${
              destructive
                ? 'bg-[#DC143C] hover:bg-[#B91032]'
                : 'bg-slate-900 hover:bg-slate-800 dark:bg-[#DC143C] dark:hover:bg-[#B91032]'
            }`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
