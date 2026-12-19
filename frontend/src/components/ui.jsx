import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert, X } from 'lucide-react';
import { DEMO_MODE } from '../lib/mode.js';

const BRAND_LOGO_SIZES = {
  sm: 'h-9 w-auto',
  md: 'h-11 w-auto',
  lg: 'h-16 w-auto',
  xl: 'h-20 w-auto sm:h-24',
};

const BRAND_TITLE_SIZES = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
  xl: 'text-base',
};

export function BrandMark({ size = 'sm', subtitle, className = '', logoClassName = '', stacked = false }) {
  const logoSrc = '/logo.png';
  const logoSize = logoClassName || BRAND_LOGO_SIZES[size] || BRAND_LOGO_SIZES.sm;
  const titleSize = BRAND_TITLE_SIZES[size] || BRAND_TITLE_SIZES.sm;

  if (stacked) {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        <img src={logoSrc} alt="SkillBridge AI" className={`mx-auto object-contain ${logoSize}`} />
        <span className="mt-3 leading-tight">
          <span className={`block font-bold tracking-tight text-ink ${titleSize}`}>SkillBridge AI</span>
          {subtitle && <span className="mt-1 block text-xs font-medium text-muted">{subtitle}</span>}
        </span>
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <img src={logoSrc} alt="SkillBridge AI" className={`shrink-0 object-contain ${logoSize}`} />
      <span className="leading-tight">
        <span className={`block font-bold tracking-tight text-ink ${titleSize}`}>
          SkillBridge AI
        </span>
        {subtitle && <span className="block text-[11px] font-medium text-muted">{subtitle}</span>}
      </span>
    </span>
  );
}

export function DemoBadge({ label = 'Demo Data', variant = 'amber', className = '' }) {
  if (!DEMO_MODE && /demo/i.test(String(label || ''))) return null;
  const styles = {
    amber: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
    indigo: 'bg-accent-500/15 text-accent-300 ring-accent-500/30',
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
  return <Loader2 className={`animate-spin text-accent-300 ${className}`} />;
}

export function FullScreenLoader({ label = 'Loading SkillBridge AI…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-500/15 ring-1 ring-accent-400/30">
        <Spinner className="h-7 w-7" />
      </div>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

export function Loading({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-3 py-14 text-sm text-muted ${className}`}>
      <Spinner />
      {label}
    </div>
  );
}

export function Alert({ type = 'info', children, onClose, className = '' }) {
  const config = {
    info: { icon: Info, cls: 'border-accent-500/30 bg-accent-500/10 text-accent-200' },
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
        <p className="font-semibold text-ink">Something went wrong</p>
        <p className="mt-1 max-w-md text-sm text-muted">{message}</p>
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
    <div className={`flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong/80 bg-surface/30 px-6 py-12 text-center ${className}`}>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2/80 ring-1 ring-slate-700">
        <Icon className="h-5 w-5 text-muted" />
      </div>
      <div>
        <p className="font-semibold text-slate-200">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p>}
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
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent-300/80">
            {eyebrow}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ProgressBar({ value = 0, className = '', barClassName = 'bg-accent-500', showLabel = false }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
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
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgb(var(--line))" strokeWidth={stroke} fill="none" />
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
            <stop offset="0%" stopColor="rgb(var(--accent-400))" />
            <stop offset="100%" stopColor="rgb(var(--brand-to))" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-ink">{clamped}</span>
        {label && <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</span>}
      </div>
      {sublabel && <span className="mt-1 text-xs text-muted">{sublabel}</span>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, accent = 'indigo' }) {
  const accents = {
    indigo: 'bg-accent-500/10 text-accent-300 ring-accent-500/20',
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
        <p className="text-xs font-medium text-muted">{label}</p>
      </div>
      <p className="mt-3 text-2xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-subtle">{hint}</p>}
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
      <div className="absolute inset-0 bg-canvas/70 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`absolute inset-y-0 ${side === 'right' ? 'right-0' : 'left-0'} flex w-full max-w-xl flex-col border-l border-line bg-modal shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost rounded-lg p-2" aria-label="Close panel">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-canvas/75 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-line bg-modal shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="btn btn-ghost rounded-lg p-2" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function InfoNote({ children, className = '' }) {
  return (
    <p className={`flex items-start gap-2 text-xs leading-relaxed text-subtle ${className}`}>
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
