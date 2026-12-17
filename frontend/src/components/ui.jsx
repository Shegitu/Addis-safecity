import { Loader2, AlertTriangle, Inbox, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

export function Spinner({ label }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-center gap-2 p-8 text-muted" role="status">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      <span>{label || t('common.loading')}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-3 p-8 text-center">
      <Icon className="h-10 w-10 text-muted" aria-hidden="true" />
      {title && <p className="text-lg font-bold">{title}</p>}
      {children && <p className="max-w-md text-muted">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="card flex flex-col items-center gap-3 border-emergency/60 p-6 text-center" role="alert">
      <AlertTriangle className="h-8 w-8 text-emergency" aria-hidden="true" />
      <p>{message || t('errors.generic')}</p>
      {onRetry && <button className="btn btn-secondary" onClick={onRetry}>{t('common.retry')}</button>}
    </div>
  );
}

/** Label + control + help + accessible error, wired with ids */
export function Field({ label, help, error, required, optional, children }) {
  const { t } = useTranslation();
  const id = useId();
  const describedBy = [help && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
  const child = children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? 'true' : undefined, 'aria-required': required || undefined });
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {optional && <span className="ms-1 font-normal text-muted">({t('common.optional')})</span>}
      </label>
      {child}
      {help && <p id={`${id}-h`} className="help">{help}</p>}
      {error && <p id={`${id}-e`} className="err" role="alert">{error}</p>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  const titleId = useId();
  const { t } = useTranslation();
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[1500] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-5 shadow-xl sm:rounded-b-lg ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold">{title}</h2>
          <button className="btn btn-ghost !min-h-0 p-2" onClick={onClose} aria-label={t('common.close')}><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, tone = 'primary', hint }) {
  const color = { primary: 'text-primary', warning: 'text-warning', success: 'text-success', emergency: 'text-emergency', secondary: 'text-secondary' }[tone];
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        {Icon && <Icon className={`h-6 w-6 shrink-0 ${color}`} aria-hidden="true" />}
        <p className="text-sm font-bold text-muted">{label}</p>
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums">{value ?? '–'}</p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  const { t } = useTranslation();
  if (!meta || meta.pages <= 1) return null;
  return (
    <nav className="flex items-center justify-between gap-3 p-3" aria-label="Pagination">
      <button className="btn btn-secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>{t('common.previous')}</button>
      <span className="text-sm text-muted">{t('common.page', { page: meta.page, pages: meta.pages })}</span>
      <button className="btn btn-secondary" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>{t('common.next')}</button>
    </nav>
  );
}

export const PageHeader = ({ title, children }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </div>
);
