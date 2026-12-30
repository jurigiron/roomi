import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { create } from 'zustand';
import type { Result } from '@/stores/appStore';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ───── Botones ─────
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'sand' | 'inverse';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-forest text-ivory hover:bg-forest-deep disabled:bg-forest/35',
  secondary: 'bg-transparent text-forest border border-forest/30 hover:bg-forest/5 disabled:opacity-40',
  ghost: 'bg-transparent text-forest hover:bg-forest/8 disabled:opacity-40',
  danger: 'bg-terracotta text-white hover:brightness-95 disabled:opacity-40',
  sand: 'bg-sand text-forest hover:brightness-95 disabled:opacity-40',
  inverse: 'bg-ivory text-forest hover:bg-white disabled:opacity-40',
};
export function Button({ variant = 'primary', size = 'md', className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'sm' ? 'h-8 px-3 text-[13px]' : size === 'lg' ? 'h-12 px-6 text-[15px]' : 'h-10 px-4.5 text-sm';
  return (
    <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors select-none', s, VARIANTS[variant], className)}>
      {children}
    </button>
  );
}
export function IconButton({ label, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className={cx('inline-flex size-9 items-center justify-center rounded-full text-forest hover:bg-forest/8 transition-colors', className)}>{children}</button>;
}

// ───── Contenedores ─────
export function Card({ className, children, as: Tag = 'div', ...p }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' } & React.HTMLAttributes<HTMLElement>) {
  return <Tag {...p} className={cx('card', className)}>{children}</Tag>;
}
export function Section({ title, eyebrow, action, children, className }: { title?: ReactNode; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('min-w-0', className)}>
      {(title || action || eyebrow) && (
        <header className="mb-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
            {title && <h2 className="text-lg font-bold leading-tight sm:text-xl">{title}</h2>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 anim-rise">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="text-[26px] font-extrabold leading-[1.1] sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

// ───── Badge ─────
export type Tone = 'neutral' | 'sage' | 'sand' | 'terracotta' | 'forest' | 'outline';
const TONES: Record<Tone, string> = {
  neutral: 'bg-ivory-deep text-forest', sage: 'bg-sage-soft text-forest', sand: 'bg-sand-soft text-coffee',
  terracotta: 'bg-terracotta-soft text-terracotta-ink', forest: 'bg-forest text-ivory', outline: 'border border-forest/25 text-forest',
};
export function Badge({ tone = 'neutral', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}{children}
    </span>
  );
}

// ───── Indicadores ─────
export function Stat({ label, value, hint, tone, icon, className }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'default' | 'alert' | 'good'; icon?: ReactNode; className?: string }) {
  return (
    <div className={cx('min-w-0 rounded-2xl border border-line bg-paper p-4', className)}>
      <div className="flex items-center justify-between gap-2"><span className="eyebrow truncate">{label}</span>{icon && <span className="text-muted">{icon}</span>}</div>
      <div className={cx('font-heading mt-1.5 text-[26px] font-extrabold leading-none num sm:text-[30px]', tone === 'alert' && 'text-terracotta-ink', tone === 'good' && 'text-sage-ink')}>{value}</div>
      {hint && <div className="mt-1.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}
export function Progress({ value, planned, tone = 'forest', height = 8, label }: { value: number; planned?: number; tone?: 'forest' | 'sage' | 'sand' | 'terracotta'; height?: number; label?: string }) {
  const color = { forest: 'var(--roomi-forest)', sage: 'var(--roomi-sage)', sand: 'var(--roomi-sand)', terracotta: 'var(--roomi-terracotta)' }[tone];
  return (
    <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="relative w-full overflow-hidden rounded-full bg-forest/10" style={{ height }}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
      {planned !== undefined && <div className="absolute top-0 h-full w-0.5 bg-terracotta" style={{ left: `${Math.min(100, planned)}%` }} title={`Planificado ${planned}%`} />}
    </div>
  );
}
export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-forest/25 px-6 py-10 text-center">
      {icon && <div className="text-sage-ink">{icon}</div>}
      <div className="font-heading text-base font-bold">{title}</div>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action}
    </div>
  );
}
export function Notice({ tone = 'info', children, title }: { tone?: 'info' | 'warn' | 'good'; children: ReactNode; title?: string }) {
  const m = { info: ['bg-sand-soft', <Info key="i" size={18} />], warn: ['bg-terracotta-soft', <AlertTriangle key="w" size={18} />], good: ['bg-sage-soft', <CheckCircle2 key="g" size={18} />] }[tone];
  return (
    <div role="note" className={cx('flex gap-3 rounded-2xl px-4 py-3 text-sm', m[0] as string)}>
      <span className="mt-0.5 shrink-0">{m[1]}</span>
      <div className="min-w-0">{title && <div className="font-bold">{title}</div>}<div className="text-forest/90">{children}</div></div>
    </div>
  );
}
export function Avatar({ name, size = 36, tone = 'sage' }: { name: string; size?: number; tone?: 'sage' | 'sand' | 'forest' }) {
  const ini = name.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const bg = { sage: 'bg-sage text-white', sand: 'bg-sand text-forest', forest: 'bg-forest text-ivory' }[tone];
  return <span className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-heading font-bold', bg)} style={{ width: size, height: size, fontSize: size * 0.38 }}>{ini}</span>;
}

// ───── Formularios ─────
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cx('min-w-0', className)}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold">{label}</label>
      <div id={id}>{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1 text-xs font-semibold text-terracotta-ink">{error}</p>}
    </div>
  );
}
const INPUT = 'h-10 w-full rounded-xl border border-forest/20 bg-white/70 px-3 text-sm outline-none transition-colors placeholder:text-muted/70 focus:border-forest focus:bg-white disabled:opacity-50';
export function Input(p: InputHTMLAttributes<HTMLInputElement>) { return <input {...p} className={cx(INPUT, p.className)} />; }
export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) { return <select {...p} className={cx(INPUT, 'pr-8', p.className)} />; }
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea rows={3} {...p} className={cx(INPUT, 'h-auto min-h-20 py-2', p.className)} />; }
export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-2.5 text-sm', disabled && 'opacity-50')}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--roomi-forest)]" />
      <span>{label}</span>
    </label>
  );
}
export function Segmented<T extends string>({ value, onChange, options, className, ariaLabel }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[]; className?: string; ariaLabel?: string }) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cx('inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-paper p-1 scroll-thin', className)}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} type="button" onClick={() => onChange(o.value)}
          className={cx('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors', value === o.value ? 'bg-forest text-ivory' : 'text-forest hover:bg-forest/8')}>
          {o.label}{o.count !== undefined && <span className={cx('rounded-full px-1.5 text-[11px]', value === o.value ? 'bg-ivory/20' : 'bg-forest/10')}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ───── Modal / Drawer ─────
export function Modal({ open, onClose, title, children, footer, wide, side }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
      <div className="absolute inset-0 bg-forest/45" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className={cx('relative flex max-h-[100dvh] flex-col bg-ivory outline-none', side ? 'ml-auto h-full w-full max-w-xl anim-slide' : cx('m-auto w-[calc(100%-1.5rem)] rounded-3xl anim-pop', wide ? 'max-w-3xl' : 'max-w-lg'), !side && 'max-h-[92dvh]')}>
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold leading-tight">{title}</h2>
          <IconButton label="Cerrar" onClick={onClose} className="-mr-2 -mt-1"><X size={18} /></IconButton>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 scroll-thin">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}
export function ConfirmDialog({ open, title, text, confirmLabel = 'Confirmar', danger, onConfirm, onClose }: { open: boolean; title: string; text: ReactNode; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button></>}>
      <p className="text-sm text-forest/90">{text}</p>
    </Modal>
  );
}

// ───── Toasts ─────
interface ToastItem { id: number; tone: 'good' | 'warn' | 'info'; text: string }
export const useToasts = create<{ items: ToastItem[]; push: (t: Omit<ToastItem, 'id'>) => void; remove: (id: number) => void }>((set) => ({
  items: [], push: (t) => { const id = Date.now() + Math.random(); set((s) => ({ items: [...s.items, { ...t, id }].slice(-4) })); setTimeout(() => set((s) => ({ items: s.items.filter((x) => x.id !== id) })), 4800); },
  remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
}));
export const toast = {
  ok: (text: string) => useToasts.getState().push({ tone: 'good', text }),
  warn: (text: string) => useToasts.getState().push({ tone: 'warn', text }),
  info: (text: string) => useToasts.getState().push({ tone: 'info', text }),
};
/** Muestra un toast según el resultado de una acción del store y devuelve si fue exitosa. */
export function report<T>(r: Result<T>, okMsg?: string): boolean {
  if (r.ok) { if (okMsg) toast.ok(okMsg); return true; }
  toast.warn(r.errors[0] ?? 'No se pudo completar la acción.');
  return false;
}
export function Toaster() {
  const { items, remove } = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-3 md:bottom-6" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} role="status" className={cx('pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg anim-pop', t.tone === 'good' ? 'bg-forest text-ivory' : t.tone === 'warn' ? 'bg-terracotta text-white' : 'bg-coffee text-ivory')}>
          <span className="flex-1">{t.text}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => remove(t.id)} className="opacity-70 hover:opacity-100"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

export function useLocalState<T>(init: T) { return useState<T>(init); }
export function KV({ k, v, className }: { k: string; v: ReactNode; className?: string }) {
  return <div className={cx('flex items-baseline justify-between gap-4 border-b border-line/70 py-2 text-sm last:border-0', className)}><span className="text-muted">{k}</span><span className="text-right font-semibold">{v}</span></div>;
}
export function DataTable({ columns, rows, empty, className }: { columns: { key: string; label: string; align?: 'right' | 'left'; className?: string }[]; rows: Record<string, ReactNode>[]; empty?: string; className?: string }) {
  return (
    <div className={cx('overflow-x-auto scroll-thin rounded-2xl border border-line bg-paper', className)}>
      <table className="w-full min-w-max text-left text-sm">
        <thead><tr className="border-b border-line">{columns.map((c) => <th key={c.key} className={cx('eyebrow px-4 py-3', c.align === 'right' && 'text-right', c.className)}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-muted">{empty ?? 'Sin registros.'}</td></tr>}
          {rows.map((r, i) => <tr key={i} className="border-b border-line/60 last:border-0 hover:bg-forest/[.025]">{columns.map((c) => <td key={c.key} className={cx('px-4 py-2.5 align-middle num', c.align === 'right' && 'text-right', c.className)}>{r[c.key]}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
