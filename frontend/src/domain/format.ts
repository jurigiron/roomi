// Utilidades de formato y fecha para es-GT. Las fechas ISO sin zona se interpretan como hora local.

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const WEEKDAYS_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export function parseIso(iso: string): Date {
  if (iso.length <= 10) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(iso);
}
export function toDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function toIso(d: Date): string {
  return `${toDay(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}
export function addDays(iso: string, n: number): string {
  const d = parseIso(iso.slice(0, 10));
  d.setDate(d.getDate() + n);
  return toDay(d);
}
export function addMinutes(iso: string, n: number): string {
  return toIso(new Date(parseIso(iso).getTime() + n * 60000));
}
export function diffDays(a: string, b: string): number {
  return Math.round((parseIso(a.slice(0, 10)).getTime() - parseIso(b.slice(0, 10)).getTime()) / 86400000);
}
export function diffMinutes(a: string, b: string): number {
  return Math.round((parseIso(a).getTime() - parseIso(b).getTime()) / 60000);
}
export function weekday(iso: string): number {
  return parseIso(iso.slice(0, 10)).getDay();
}
export function weekdayName(iso: string): string {
  return WEEKDAYS[weekday(iso)];
}
export function monthName(m: number): string {
  return MONTHS[m - 1];
}
export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function dateEs(iso: string | null | undefined, opts: { weekday?: boolean; short?: boolean; year?: boolean } = {}): string {
  if (!iso) return '—';
  const d = parseIso(iso);
  const showYear = opts.year ?? true;
  const month = opts.short ? MONTHS_SHORT[d.getMonth()] : MONTHS[d.getMonth()];
  const base = opts.short ? `${d.getDate()} ${month}${showYear ? ` ${d.getFullYear()}` : ''}` : `${d.getDate()} de ${month}${showYear ? ` de ${d.getFullYear()}` : ''}`;
  return opts.weekday ? `${cap(WEEKDAYS[d.getDay()])} ${base}` : base;
}
export function timeEs(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = parseIso(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
export function dateTimeEs(iso: string | null | undefined): string {
  if (!iso) return '—';
  return `${dateEs(iso, { short: true })} · ${timeEs(iso)}`;
}
export function monthLabel(isoMonth: string, short = true): string {
  const [y, m] = isoMonth.split('-').map(Number);
  return `${(short ? MONTHS_SHORT : MONTHS)[m - 1]} ${short ? String(y).slice(2) : y}`;
}
export function gtq(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return `${n < 0 ? '−' : ''}Q${s}`;
}
export function gtqShort(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `Q${(n / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)} M`;
  if (a >= 1_000) return `Q${Math.round(n / 1_000)} mil`;
  return `Q${Math.round(n)}`;
}
export function num(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
export function pct(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `${n.toFixed(decimals)}%`;
}
export function ratioPct(n: number, d: number, decimals = 1): string {
  return d > 0 ? pct((n / d) * 100, decimals) : '—';
}
export function relativeTime(iso: string, nowIso: string): string {
  const m = diffMinutes(nowIso, iso);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.floor(m / 60)} h`;
  const d = Math.floor(m / 1440);
  return d === 1 ? 'ayer' : d < 30 ? `hace ${d} días` : dateEs(iso, { short: true });
}
export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`.toUpperCase();
}
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function sum<T>(arr: T[], f: (x: T) => number): number {
  return arr.reduce((a, x) => a + f(x), 0);
}
export function groupBy<T>(arr: T[], key: (x: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const x of arr) (out[key(x)] ||= []).push(x);
  return out;
}
export function hhmmToMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}
export function minToHhmm(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
export function downloadText(filename: string, text: string, mime = 'text/plain'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\ufeff' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}
export function greeting(hour: number): string {
  return hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
}
