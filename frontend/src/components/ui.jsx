import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert, X } from 'lucide-react';
import { DEMO_MODE } from '../lib/mode.js';

export function DemoBadge({ label = 'Demo Data', variant = 'amber', className = '' }) {
  if (!DEMO_MODE && /demo/i.test(String(label || ''))) return null;
  const styles = {
    amber: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
    indigo: 'bg-indigo-500/15 text-indigo-300 ring-indigo-500/30',
    slate: 'bg-slate-700/40 text-slate-300 ring-slate-600/50',
    emerald: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  }[variant];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset ${styles} ${className}`}
      title={DEMO_MODE ? 'Placeholder or curated data used until a live source is configured.' : undefined}
    >
      {label}
    </span>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin text-indigo-300 ${className}`} />;
}

export function FullScreenLoader({ label = 'Loading SkillBridge AI…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 ring-1 ring-indigo-400/30">
        <Spinner className="h-7 w-7" />
      </div>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}

export function Loading({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-3 py-14 text-sm text-slate-400 ${className}`}>
      <Spinner />
      {label}
    </div>
  );
}

export function Alert({ type = 'info', children, onClose, className = '' }) {
  const config = {
    info: { icon: Info, cls: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-200' },
    success: { icon: CheckCircle2, cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' },
    warning: { icon: TriangleAlert, cls: 'border-amber-500/30 bg-amber-500/10 text-amber-200' },
    error: { icon: AlertCircle, cls: 'border-rose-500/30 bg-rose-500/10 text-rose-200' },
  }[type];
  const Icon = config.icon;
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${config.cls} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 leading-relaxed">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} className="shrink-0 opacity-70 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function ErrorState({ message, onRetry, className = '' }) {
  return (
    <div className={`card card-pad flex flex-col items-center gap-3 text-center ${className}`}>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/10 ring-1 ring-rose-500/30">
        <AlertCircle className="h-5 w-5 text-rose-300" />
      </div>
      <div>
        <p className="font-semibold text-slate-100">Something went wrong</p>
        <p className="mt-1 max-w-md text-sm text-slate-400">{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, description, children, className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/30 px-6 py-12 text-center ${className}`}>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800/80 ring-1 ring-slate-700">
        <Icon className="h-5 w-5 text-slate-400" />
      </div>
      <div>
        <p className="font-semibold text-slate-200">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions, badge }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-300/80">
            {eyebrow}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ProgressBar({ value = 0, className = '', barClassName = 'bg-indigo-500', showLabel = false }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClassName}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && <span className="w-9 shrink-0 text-right text-xs font-semibold text-slate-300">{clamped}%</span>}
    </div>
  );
}

export function ScoreRing({ value = 0, size = 116, label, sublabel }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  return (
    <div className="relative inline-flex flex-col items-center" style={{ width: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="#1e293b" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#scoreGradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
        <defs>
          <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-white">{clamped}</span>
        {label && <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>}
      </div>
      {sublabel && <span className="mt-1 text-xs text-slate-400">{sublabel}</span>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, accent = 'indigo' }) {
  const accents = {
    indigo: 'bg-indigo-500/10 text-indigo-300 ring-indigo-500/20',
    cyan: 'bg-cyan-500/10 text-cyan-300 ring-cyan-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-300 ring-amber-500/20',
    rose: 'bg-rose-500/10 text-rose-300 ring-rose-500/20',
  }[accent];
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-inset ${accents}`}>
          {Icon && <Icon className="h-4 w-4" />}
        </span>
        <p className="text-xs font-medium text-slate-400">{label}</p>
      </div>
      <p className="mt-3 text-2xl font-bold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const STATUS_STYLES = {
  Saved: 'badge-slate',
  Applied: 'badge-indigo',
  Interview: 'badge-amber',
  Rejected: 'badge-rose',
  Selected: 'badge-emerald',
  active: 'badge-emerald',
  expired: 'badge-rose',
  closed: 'badge-slate',
  existing: 'badge-emerald',
  partial: 'badge-amber',
  missing: 'badge-rose',
  Completed: 'badge-emerald',
  'In Progress': 'badge-amber',
  'Not Started': 'badge-slate',
  verified: 'badge-emerald',
  unverified: 'badge-rose',
  core: 'badge-indigo',
  important: 'badge-amber',
  nice: 'badge-slate',
};

export function StatusBadge({ status, className = '' }) {
  if (!status) return null;
  return <span className={`badge ${STATUS_STYLES[status] || 'badge-slate'} ${className}`}>{status}</span>;
}

export function Drawer({ open, onClose, title, subtitle, children, footer, side = 'right' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`absolute inset-y-0 ${side === 'right' ? 'right-0' : 'left-0'} flex w-full max-w-xl flex-col border-l border-slate-800 bg-slate-900 shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost rounded-lg p-2" aria-label="Close panel">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="border-t border-slate-800 px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button type="button" onClick={onClose} className="btn btn-ghost rounded-lg p-2" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-slate-800 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function InfoNote({ children, className = '' }) {
  return (
    <p className={`flex items-start gap-2 text-xs leading-relaxed text-slate-500 ${className}`}>
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
