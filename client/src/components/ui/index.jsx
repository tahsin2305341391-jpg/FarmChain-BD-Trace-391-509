/**
 * Shared presentational building blocks used across every page.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { IMAGES } from '../../content/images';

export { default as Icon } from './Icon';

// ----------------------------------------------------------------- Branding
export function Logo({ light = false, compact = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`relative grid h-9 w-9 place-items-center rounded-xl ${light ? 'bg-white/15 text-white ring-1 ring-inset ring-white/20' : 'bg-brand-700 text-white'} shadow-sm`}>
        <Icon name="sprout" className="h-5 w-5" strokeWidth={2} />
        <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ${light ? 'bg-leaf-400 ring-brand-800' : 'bg-leaf-500 ring-white'}`} aria-hidden="true" />
      </span>
      {!compact && (
        <span className={`font-display text-[1.05rem] font-extrabold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
          FarmChain<span className={light ? 'text-leaf-300' : 'text-brand-600'}> Trace</span>
        </span>
      )}
    </span>
  );
}

/**
 * Locally stored photograph with a designed fallback background.
 * `name` refers to an entry in content/images.js. `overlay` adds a gradient for text legibility.
 */
export function Photo({
  name, className = '', imgClassName = '', overlay, eager = false, sizes = '(min-width: 1024px) 50vw, 100vw', children,
}) {
  const img = IMAGES[name];
  const [failed, setFailed] = useState(false);
  const overlays = {
    dark: 'bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/10',
    left: 'bg-gradient-to-r from-brand-950/90 via-brand-950/60 to-brand-950/10',
    bottom: 'bg-gradient-to-t from-slate-950/75 via-transparent to-transparent',
    soft: 'bg-brand-950/35',
  };
  return (
    <div className={`photo-fallback relative overflow-hidden ${className}`}>
      {img && !failed && (
        <img
          src={img.src}
          srcSet={img.srcSet}
          sizes={sizes}
          alt={img.alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`}
          style={{ objectPosition: img.position }}
        />
      )}
      {(failed || !img) && <span className="sr-only">{img?.alt}</span>}
      {overlay && <div className={`absolute inset-0 ${overlays[overlay]}`} aria-hidden="true" />}
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}

/** Photo banner used at the top of public content pages. */
export function PublicHero({ photo, eyebrow, title, text, children }) {
  return (
    <Photo name={photo} eager overlay="left" sizes="100vw">
      <div className="container-page py-16 sm:py-24">
        <div className="max-w-2xl animate-fade-up">
          {eyebrow && <p className="eyebrow text-leaf-300">{eyebrow}</p>}
          <h1 className="mt-3 text-4xl font-extrabold leading-tight text-white sm:text-5xl">{title}</h1>
          {text && <p className="mt-5 text-base leading-relaxed text-brand-50/85 sm:text-lg">{text}</p>}
          {children && <div className="mt-8">{children}</div>}
        </div>
      </div>
    </Photo>
  );
}

// ------------------------------------------------------------------ Buttons
export function Button({ variant = 'primary', size, loading = false, icon, children, className = '', ...props }) {
  const cls = `btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`;
  return (
    <button type="button" className={cls} disabled={loading || props.disabled} {...props}>
      {loading ? <Spinner className="h-4 w-4" /> : icon ? <Icon name={icon} className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// -------------------------------------------------------------------- Forms
export function Field({ label, error, hint, required, children, htmlFor }) {
  return (
    <div>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
        : hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Input({ label, error, hint, required, className = '', ...props }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id}>
      <input id={id} className={`input ${error ? 'input-error' : ''} ${className}`} required={required} aria-invalid={Boolean(error)} {...props} />
    </Field>
  );
}

export function Textarea({ label, error, hint, required, rows = 3, ...props }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id}>
      <textarea id={id} rows={rows} className={`input resize-y ${error ? 'input-error' : ''}`} required={required} aria-invalid={Boolean(error)} {...props} />
    </Field>
  );
}

export function Select({ label, error, hint, required, options = [], placeholder, ...props }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id}>
      <select id={id} className={`input pr-9 ${error ? 'input-error' : ''}`} required={required} aria-invalid={Boolean(error)} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input pl-9" aria-label={placeholder} />
    </div>
  );
}

export function Alert({ tone = 'error', title, children }) {
  const tones = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-brand-200 bg-brand-50 text-brand-800',
    info: 'border-sky-200 bg-sky-50 text-sky-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
  };
  const icons = { error: 'alert', success: 'checkCircle', info: 'info', warning: 'alert' };
  return (
    <div className={`flex gap-3 rounded-xl border p-4 text-sm ${tones[tone]}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={icons[tone]} className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- Data display
const TONES = {
  green: 'bg-brand-50 text-brand-700 ring-brand-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export function Badge({ tone = 'slate', children, dot = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONES[tone]} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Badge driven by a lookup map like { PENDING: { label, tone } }. */
export function StatusBadge({ map, value, fallback = '—' }) {
  if (!value) return <span className="text-slate-400">{fallback}</span>;
  const entry = map[value] || { label: value, tone: 'slate' };
  return <Badge tone={entry.tone} dot>{entry.label}</Badge>;
}

export function Card({ title, subtitle, actions, children, className = '', bodyClassName = 'card-body' }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            {title && <h2 className="text-base font-bold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, icon, tone = 'green', hint, to }) {
  const tones = {
    green: 'bg-brand-50 text-brand-700 ring-brand-600/10',
    amber: 'bg-amber-50 text-amber-700 ring-amber-600/10',
    sky: 'bg-sky-50 text-sky-700 ring-sky-600/10',
    red: 'bg-red-50 text-red-700 ring-red-600/10',
    violet: 'bg-violet-50 text-violet-700 ring-violet-600/10',
    slate: 'bg-slate-100 text-slate-700 ring-slate-500/10',
  };
  const body = (
    <div className={`card flex h-full flex-col justify-between gap-4 p-5 ${to ? 'card-hover' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${tones[tone]}`}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
      <div>
        <p className="font-display text-[1.75rem] font-bold leading-none text-slate-900">{value ?? '—'}</p>
        {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  );
  return to ? <Link to={to} className="block rounded-2xl" aria-label={`${label}: ${value ?? ''}`}>{body}</Link> : body;
}

export function PageHeader({ title, description, actions, back, eyebrow }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
            <Icon name="arrowLeft" className="h-4 w-4" /> {back.label}
          </Link>
        )}
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon = 'box', title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <h3 className="mt-5 text-base font-bold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
        <Icon name="alert" className="h-7 w-7" />
      </span>
      <h3 className="mt-4 text-base font-bold">Something went wrong</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{error?.message || 'Unable to load data.'}</p>
      {onRetry && <Button variant="secondary" icon="refresh" className="mt-5" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading…', variant = 'rows' }) {
  if (variant === 'spinner') {
    return (
      <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500" role="status">
        <Spinner className="h-5 w-5 text-brand-600" /> {label}
      </div>
    );
  }
  return (
    <div className="space-y-3 p-5 sm:p-6" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-4">
          <div className="skeleton h-10 w-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-3 w-2/3" />
          </div>
          <div className="skeleton hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder grid shown while dashboard cards load. */
export function StatSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" role="status" aria-label="Loading statistics">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card space-y-4 p-5">
          <div className="flex justify-between"><div className="skeleton h-3 w-24" /><div className="skeleton h-10 w-10 rounded-xl" /></div>
          <div className="skeleton h-7 w-16" />
        </div>
      ))}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <Spinner className="h-8 w-8 text-brand-600" />
        <span className="text-sm">Loading FarmChain Trace…</span>
      </div>
    </div>
  );
}

/** Wraps a loader result: shows spinner, error (with retry) or children. */
export function AsyncContent({ loading, error, onRetry, children, label }) {
  if (loading) return <LoadingBlock label={label} />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return children;
}

export function Pagination({ pagination, onPage }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total } = pagination;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
      <span>Page {page} of {totalPages} · {total} records</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" icon="chevronLeft" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          Next <Icon name="chevronRight" className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
            value === t.value ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {t.label}
          {t.count !== undefined && t.count !== null && (
            <span className="ml-2 rounded-full bg-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function DefinitionList({ items }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.filter(Boolean).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
          <dd className="mt-1 break-words text-sm font-medium text-slate-800">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

// ------------------------------------------------------------------- Charts
const CHART_COLORS = {
  green: '#218B55', forest: '#145C3D', leaf: '#86C95A', amber: '#D99D2B', sky: '#0284C7',
  violet: '#7C3AED', red: '#DC2626', slate: '#97A39B',
};

/**
 * Donut chart drawn with SVG (no chart library). `data` = [{ label, value, color }].
 * Values come straight from the API; nothing is estimated.
 */
export function DonutChart({ data, total, centerLabel = 'Total', size = 148 }) {
  const sum = total ?? data.reduce((a, d) => a + (d.value || 0), 0);
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 100 100" className="shrink-0" role="img" aria-label={`${centerLabel}: ${sum}`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#F0F3F1" strokeWidth="12" />
        <g transform="rotate(-90 50 50)">
        {sum > 0 && data.map((d) => {
          const len = (d.value / sum) * c;
          const el = (
            <circle key={d.label} cx="50" cy="50" r={r} fill="none" stroke={CHART_COLORS[d.color] || d.color}
              strokeWidth="12" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />
          );
          offset += len;
          return el;
        })}
        </g>
        <text x="50" y="50" textAnchor="middle" className="fill-slate-900 font-display text-[18px] font-bold">{sum}</text>
        <text x="50" y="62" textAnchor="middle" className="fill-slate-500 text-[7px] font-semibold uppercase">{centerLabel}</text>
      </svg>
      <ul className="w-full space-y-2.5">
        {data.map((d) => (
          <li key={d.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[d.color] || d.color }} />
              {d.label}
            </span>
            <span className="font-semibold text-slate-900">
              {d.value}
              <span className="ml-1.5 text-xs font-normal text-slate-400">{sum ? Math.round((d.value / sum) * 100) : 0}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal proportional bars. `data` = [{ label, value, color }]. */
export function BarList({ data, total }) {
  const max = total ?? Math.max(1, ...data.map((d) => d.value || 0));
  return (
    <ul className="space-y-4">
      {data.map((d) => {
        const pct = max ? Math.round(((d.value || 0) / max) * 100) : 0;
        return (
          <li key={d.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium text-slate-700">{d.label}</span>
              <span className="font-semibold text-slate-900">{d.value ?? 0}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="presentation">
              <div className="h-2 rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: CHART_COLORS[d.color] || CHART_COLORS.green }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------ Dialogs
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Depends on `open` only, so typing inside the dialog never steals focus.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = panelRef.current?.querySelector('.modal-body input, .modal-body select, .modal-body textarea');
    (first || panelRef.current)?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} aria-label="Close dialog" />
      <div ref={panelRef} tabIndex={-1} className={`relative max-h-[92vh] w-full ${widths[size]} overflow-y-auto rounded-t-2xl bg-white shadow-2xl outline-none sm:rounded-2xl`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <div className="modal-body px-6 py-5">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', tone = 'primary', loading = false, children,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      )}
    >
      {message && <p className="text-sm text-slate-600">{message}</p>}
      {children && <div className={message ? 'mt-4' : ''}>{children}</div>}
    </Modal>
  );
}

export function CopyButton({ value, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable (insecure context) */
    }
  };
  return (
    <Button variant="ghost" size="sm" icon={copied ? 'check' : 'copy'} onClick={copy} aria-label={label}>
      {copied ? 'Copied' : label}
    </Button>
  );
}
