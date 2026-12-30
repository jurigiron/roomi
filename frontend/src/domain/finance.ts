// Seguimiento financiero de pre-entrega (contrato) y simulador educativo de ahorro (proyección).
import { addDays, diffDays, parseIso, toDay } from './format';
import type { Buyer, Payment } from './types';

export interface PreDeliverySummary {
  price: number; engancheTotal: number; paid: number; remainingEnganche: number; paidPct: number; saldo: number;
  pendingCount: number; overdueCount: number; next: Payment | null; last: Payment | null; installmentAmount: number;
  finalInstallmentDate: string | null;
}
export function preDeliverySummary(buyer: Buyer, payments: Payment[]): PreDeliverySummary {
  const mine = payments.filter((p) => p.saleId === buyer.saleId).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paid = mine.reduce((s, p) => s + p.amountPaid, 0);
  const pending = mine.filter((p) => p.status !== 'pagado');
  const paidList = mine.filter((p) => p.status === 'pagado');
  return {
    price: buyer.priceGtq, engancheTotal: buyer.engancheGtq, paid, remainingEnganche: Math.max(0, buyer.engancheGtq - paid),
    paidPct: (paid / buyer.engancheGtq) * 100, saldo: buyer.priceGtq - paid, pendingCount: pending.length,
    overdueCount: mine.filter((p) => p.status === 'vencido').length, next: pending[0] ?? null,
    last: paidList.length ? paidList[paidList.length - 1] : null, installmentAmount: pending[0]?.amountDue ?? 0,
    finalInstallmentDate: pending.length ? pending[pending.length - 1].dueDate : null,
  };
}
export interface SavingsInput { current: number; monthly: number; goal: number; start: string; annualRate: number }
export interface SavingsPoint { month: number; date: string; balance: number }
export interface SavingsResult { reachable: boolean; months: number; reachDate: string | null; series: SavingsPoint[]; contributed: number; interest: number }

export function simulateSavings(i: SavingsInput, maxMonths = 120): SavingsResult {
  const r = i.annualRate / 100 / 12;
  let bal = i.current;
  const series: SavingsPoint[] = [{ month: 0, date: i.start, balance: bal }];
  let reach: number | null = bal >= i.goal ? 0 : null;
  for (let m = 1; m <= maxMonths && (reach === null || m <= reach + 6); m++) {
    bal = bal * (1 + r) + i.monthly;
    const d = parseIso(i.start);
    d.setMonth(d.getMonth() + m);
    series.push({ month: m, date: toDay(d), balance: Math.round(bal) });
    if (reach === null && bal >= i.goal) reach = m;
    if (i.monthly <= 0 && r <= 0) break;
  }
  const months = reach ?? maxMonths;
  const contributed = i.monthly * months;
  return {
    reachable: reach !== null, months, reachDate: reach !== null ? series[reach].date : null, series,
    contributed, interest: Math.max(0, Math.round(series[Math.min(months, series.length - 1)].balance - i.current - contributed)),
  };
}
export function monthsUntil(from: string, to: string): number {
  return Math.max(0, Math.round(diffDays(to, from) / 30.4));
}
export function paymentCalendar(payments: Payment[], today: string) {
  return payments.map((p) => ({
    ...p, state: p.status === 'pagado' ? 'pagado' : p.dueDate < today ? 'vencido' : diffDays(p.dueDate, today) <= 30 ? 'proximo' : 'futuro',
  }));
}
export { addDays };
