// Utilidades de analítica: filtros, agregaciones aditivas e insights deterministas sobre los cubos de la capa semántica.
import type { Row } from '@/repositories';

export const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v ?? 0) || 0);
export const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

export interface Filter { projects: string[]; from?: string; to?: string; [k: string]: unknown }
export function applyFilter(rows: Row[], f: Filter, opts: { projectKey?: string; monthKey?: string; extra?: Record<string, string[] | undefined> } = {}): Row[] {
  const pk = opts.projectKey ?? 'projectId', mk = opts.monthKey ?? 'month';
  return rows.filter((r) => {
    if (f.projects.length && pk in r && !f.projects.includes(str(r[pk]))) return false;
    if (mk in r && r[mk]) { const m = str(r[mk]).slice(0, 7); if (f.from && m < f.from) return false; if (f.to && m > f.to) return false; }
    for (const [k, vals] of Object.entries(opts.extra ?? {})) if (vals && vals.length && !vals.includes(str(r[k]))) return false;
    return true;
  });
}
export function sum(rows: Row[], key: string): number {
  let t = 0;
  for (const r of rows) t += num(r[key]);
  return t;
}
export function ratio(n: number, d: number): number | null {
  return d > 0 ? n / d : null;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type G = Record<string, any> & { key: string };
export function groupSum(rows: Row[], by: string | ((r: Row) => string), keys: string[]): G[] {
  const f = typeof by === 'string' ? (r: Row) => str(r[by]) : by;
  const m = new Map<string, Record<string, number>>();
  for (const r of rows) {
    const k = f(r);
    const e = m.get(k) ?? Object.fromEntries(keys.map((x) => [x, 0]));
    for (const x of keys) e[x] += num(r[x]);
    m.set(k, e);
  }
  return Array.from(m.entries()).map(([key, v]) => ({ key, ...v }));
}
export function pivot(rows: Row[], rowKey: string, colKey: string, valKey: string, rowOrder?: string[], colOrder?: string[]) {
  const rs = rowOrder ?? Array.from(new Set(rows.map((r) => str(r[rowKey])))).sort();
  const cs = colOrder ?? Array.from(new Set(rows.map((r) => str(r[colKey])))).sort();
  const values = rs.map((rv) => cs.map((cv) => sum(rows.filter((r) => str(r[rowKey]) === rv && str(r[colKey]) === cv), valKey)));
  return { rows: rs, cols: cs, values };
}
export function months(rows: Row[], key = 'month'): string[] {
  return Array.from(new Set(rows.map((r) => str(r[key]).slice(0, 7)).filter(Boolean))).sort();
}
export function csvOf(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\ufeff' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

export interface Insight { id: string; tone: 'good' | 'warn' | 'info'; title: string; detail: string }
const pct1 = (x: number) => `${(x * 100).toFixed(1)}%`;

/** Insights comerciales: reglas sobre el embudo filtrado. Cada uno cita su denominador. */
export function commercialInsights(funnel: Row[], sales: Row[]): Insight[] {
  const out: Insight[] = [];
  const byCh = groupSum(funnel, 'channel', ['leads', 'purchases', 'visits']).filter((c) => num(c.leads) >= 30);
  if (byCh.length >= 2) {
    const ranked = [...byCh].sort((a, b) => num(b.purchases) / num(b.leads) - num(a.purchases) / num(a.leads));
    const best = ranked[0], worst = ranked[ranked.length - 1];
    out.push({ id: 'ch-best', tone: 'good', title: `${best.key} es el canal que mejor convierte`, detail: `${num(best.purchases)} compras de ${num(best.leads)} prospectos (${pct1(num(best.purchases) / num(best.leads))}). El canal más bajo, ${worst.key}, convierte ${pct1(num(worst.purchases) / num(worst.leads))}.` });
    const bigLow = [...byCh].sort((a, b) => num(b.leads) - num(a.leads))[0];
    if (bigLow && bigLow.key !== best.key && num(bigLow.purchases) / num(bigLow.leads) < 0.09) out.push({ id: 'ch-volume', tone: 'warn', title: `${bigLow.key} aporta volumen pero poca conversión`, detail: `Es el canal con más prospectos (${num(bigLow.leads)}), pero solo ${pct1(num(bigLow.purchases) / num(bigLow.leads))} termina en compra. Revisar calificación de leads.` });
  }
  const tl = sum(funnel, 'leads'), tv = sum(funnel, 'visits'), tr = sum(funnel, 'reservations'), tp = sum(funnel, 'purchases');
  if (tl > 0 && tv > 0) {
    const steps = [['prospecto → visita', tv / tl], ['visita → reserva', tr / Math.max(1, tv)], ['reserva → compra', tp / Math.max(1, tr)]] as const;
    const weakest = [...steps].sort((a, b) => a[1] - b[1])[0];
    out.push({ id: 'drop', tone: 'info', title: `La mayor caída está en ${weakest[0]}`, detail: `Solo ${pct1(weakest[1])} avanza en ese paso (${tl.toLocaleString('en-US')} prospectos, ${tv} visitas, ${tr} reservas, ${tp} compras).` });
  }
  const byType = groupSum(sales, 'unitType', ['units']);
  if (byType.length) { const top = [...byType].sort((a, b) => num(b.units) - num(a.units))[0]; const total = sum(sales, 'units'); out.push({ id: 'type', tone: 'info', title: `Tipo ${top.key} concentra las ventas`, detail: `${num(top.units)} de ${total} unidades vendidas (${pct1(num(top.units) / total)}).` }); }
  const days = groupSum(funnel, 'channel', ['purchases', 'daysToCloseSum']).filter((c) => num(c.purchases) >= 8);
  if (days.length >= 2) { const s = [...days].sort((a, b) => num(a.daysToCloseSum) / num(a.purchases) - num(b.daysToCloseSum) / num(b.purchases)); out.push({ id: 'speed', tone: 'good', title: `${s[0].key} cierra más rápido`, detail: `${Math.round(num(s[0].daysToCloseSum) / num(s[0].purchases))} días en promedio contra ${Math.round(num(s[s.length - 1].daysToCloseSum) / num(s[s.length - 1].purchases))} de ${s[s.length - 1].key}.` }); }
  return out;
}
export function segmentInsights(sales: Row[]): Insight[] {
  const out: Insight[] = [];
  const motives = Array.from(new Set(sales.map((r) => str(r.motive))));
  for (const m of motives) {
    const rows = sales.filter((r) => str(r.motive) === m);
    const tot = sum(rows, 'units');
    if (tot < 10) continue;
    const byType = groupSum(rows, 'unitType', ['units']).sort((a, b) => num(b.units) - num(a.units))[0];
    const area = ({ A: 55, B: 75, C: 95 } as Record<string, number>)[str(byType.key)];
    const advice = m.startsWith('Primera') ? 'Evaluar opciones compactas y equipamiento inicial.' : m.startsWith('Inversión') ? 'Investigar necesidades de arrendamiento y mantenimiento.' : m.startsWith('Cambio') ? 'Explorar almacenamiento, espacios y amenidades.' : '';
    out.push({ id: `m-${m}`, tone: 'info', title: m, detail: `${num(byType.units)} de ${tot} eligieron ${area} m². ${advice}` });
  }
  return out;
}
export function constructionInsights(units: Row[]): Insight[] {
  const out: Insight[] = [];
  const active = units.filter((u) => str(u.deliveryStatus) !== 'entregada');
  const behind = active.filter((u) => num(u.progressActual) - num(u.progressPlanned) <= -8);
  if (active.length) out.push({ id: 'behind', tone: behind.length / active.length > 0.3 ? 'warn' : 'info', title: `${behind.length} unidades llevan ≥ 8 pp de atraso`, detail: `Son ${pct1(behind.length / active.length)} de las ${active.length} unidades no entregadas en el filtro.` });
  const byTower = groupSum(active.map((u) => ({ ...u, gap: num(u.progressActual) - num(u.progressPlanned), n: 1 })), 'tower', ['gap', 'n']).filter((t) => num(t.n) >= 8).sort((a, b) => num(a.gap) / num(a.n) - num(b.gap) / num(b.n));
  if (byTower.length) out.push({ id: 'tower', tone: 'warn', title: `${byTower[0].key} tiene la mayor desviación`, detail: `Promedia ${(num(byTower[0].gap) / num(byTower[0].n)).toFixed(1)} pp frente al plan en ${num(byTower[0].n)} unidades.` });
  const ready = active.filter((u) => num(u.progressActual) >= 100).length;
  if (ready) out.push({ id: 'ready', tone: 'good', title: `${ready} unidades están listas para entrega`, detail: 'Están al 100% de avance y esperan inspección o firma de acta.' });
  return out;
}
export function qualityInsights(quality: Row[], corrections: Row[]): Insight[] {
  const out: Insight[] = [];
  const cat = groupSum(quality, 'category', ['itemsChecked', 'itemsObserved']).filter((c) => num(c.itemsChecked) > 50).map((c) => Object.assign({}, c, { rate: num(c.itemsObserved) / num(c.itemsChecked) })).sort((a, b) => b.rate - a.rate);
  if (cat.length) out.push({ id: 'cat', tone: 'warn', title: `${cat[0].key} concentra más observaciones por elemento revisado`, detail: `${num(cat[0].itemsObserved)} observaciones en ${num(cat[0].itemsChecked)} elementos (${pct1(cat[0].rate)}).` });
  const corr = groupSum(corrections, 'category', ['closed', 'correctionDaysSum']).filter((c) => num(c.closed) >= 10).sort((a, b) => num(b.correctionDaysSum) / num(b.closed) - num(a.correctionDaysSum) / num(a.closed));
  if (corr.length) out.push({ id: 'corr', tone: 'info', title: `${corr[0].key} es la categoría más lenta de corregir`, detail: `${(num(corr[0].correctionDaysSum) / num(corr[0].closed)).toFixed(1)} días promedio en ${num(corr[0].closed)} observaciones cerradas.` });
  return out;
}
export function supplierInsights(orders: Row[]): Insight[] {
  const out: Insight[] = [];
  const g = groupSum(orders, 'supplierName', ['gmvGtq', 'commissionGtq']).sort((a, b) => num(b.gmvGtq) - num(a.gmvGtq));
  const tot = sum(orders, 'gmvGtq');
  if (g.length && tot > 0) out.push({ id: 'top', tone: 'info', title: `${g[0].key} lidera las ventas atribuidas`, detail: `Q${Math.round(num(g[0].gmvGtq)).toLocaleString('en-US')} de Q${Math.round(tot).toLocaleString('en-US')} (${pct1(num(g[0].gmvGtq) / tot)}).` });
  const p = groupSum(orders, 'productName', ['units']).sort((a, b) => num(b.units) - num(a.units))[0];
  if (p) out.push({ id: 'prod', tone: 'good', title: `Producto más demandado: ${p.key}`, detail: `${num(p.units)} unidades vendidas en el periodo.` });
  return out;
}
export function serviceInsights(services: Row[]): Insight[] {
  const out: Insight[] = [];
  const done = services.filter((r) => str(r.status) === 'cerrada');
  const rev = sum(done, 'revenueGtq'), cost = sum(done, 'directCostGtq');
  if (rev > 0) out.push({ id: 'margin', tone: rev - cost > 0 ? 'good' : 'warn', title: `Margen directo de ${pct1((rev - cost) / rev)}`, detail: `Ingresos Q${Math.round(rev).toLocaleString('en-US')} − costos directos Q${Math.round(cost).toLocaleString('en-US')} en ${sum(done, 'orders')} órdenes cerradas.` });
  const cat = groupSum(done, 'serviceCode', ['revenueGtq', 'directCostGtq', 'orders']).filter((c) => num(c.orders) >= 5).map((c) => Object.assign({}, c, { m: (num(c.revenueGtq) - num(c.directCostGtq)) / Math.max(1, num(c.revenueGtq)) })).sort((a, b) => a.m - b.m);
  if (cat.length) out.push({ id: 'low', tone: 'warn', title: `${cat[0].key} tiene el menor margen`, detail: `${pct1(cat[0].m)} en ${num(cat[0].orders)} órdenes. Revisar precio base o tiempos.` });
  return out;
}
