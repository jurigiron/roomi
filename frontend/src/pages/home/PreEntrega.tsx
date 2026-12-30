import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, CircleDashed, FileText, Info, PiggyBank, Printer, Receipt } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, Line, ComposedChart, Bar } from 'recharts';
import { Badge, Button, Card, EmptyState, Field, Input, KV, Modal, Notice, PageHeader, Progress, Section, Segmented, Select, Stat, cx } from '@/components/ui';
import { Ring, SitePhoto } from '@/components/svg';
import { currentPhase, deviation, estimatedDelivery, nextMilestone, weightedProgress } from '@/domain/construction';
import { addDays, dateEs, diffDays, gtq, gtqShort, monthLabel, toDay } from '@/domain/format';
import { paymentCalendar, preDeliverySummary, simulateSavings } from '@/domain/finance';
import type { Payment } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

type Tab = 'resumen' | 'pagos' | 'obra' | 'simulador';
const GOALS = [
  { id: 'enganche', label: 'Completar el enganche pendiente' },
  { id: 'equipo', label: 'Fondo para equipar el apartamento (Q35,000)' },
  { id: 'mudanza', label: 'Mudanza y primeros gastos (Q12,000)' },
];

function ContractTag() { return <Badge tone="sage">Datos del contrato</Badge>; }
function ProjectionTag() { return <Badge tone="sand">Proyección simulada</Badge>; }

function ReceiptModal({ p, onClose, unit }: { p: Payment | null; onClose: () => void; unit: string }) {
  if (!p) return null;
  return (
    <Modal open onClose={onClose} title="Comprobante de pago" footer={<><Button variant="ghost" onClick={onClose}>Cerrar</Button><Button onClick={() => window.print()}><Printer size={15} /> Imprimir</Button></>}>
      <div className="space-y-1 text-sm">
        <Notice>Comprobante de demostración. El saldo oficial lo confirma la desarrolladora; ROOMI no custodia fondos.</Notice>
        <div className="mt-3"><KV k="Recibo" v={p.receiptNo ?? '—'} /><KV k="Concepto" v={p.kind === 'reserva' ? 'Reserva de apartamento' : `Cuota de enganche #${p.seq}`} /><KV k="Apartamento" v={unit} /><KV k="Fecha de pago" v={dateEs(p.paidDate)} /><KV k="Monto" v={gtq(p.amountPaid)} /><KV k="Método" v="Transferencia (simulada)" /><KV k="Estado" v="Conciliado con la desarrolladora" /></div>
      </div>
    </Modal>
  );
}

export default function PreEntrega() {
  const s = useSession();
  const index = useIndex();
  const now = useNow();
  const today = now.slice(0, 10);
  const payments = useApp((x) => x.payments);
  const c = useApp((x) => (s.unitId ? x.construction[s.unitId] : undefined));
  const savingsStore = useApp((x) => x.savings[s.actor.key]);
  const setSavings = useApp((x) => x.setSavings);
  const buyer = s.unitId ? index.buyerByUnit.get(s.unitId) : undefined;
  const [tab, setTab] = useState<Tab>('resumen');
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [goalId, setGoalId] = useState('enganche');

  const mine = useMemo(() => (buyer ? payments.filter((p) => p.saleId === buyer.saleId) : []), [payments, buyer]);
  const sum = useMemo(() => (buyer ? preDeliverySummary(buyer, mine) : null), [buyer, mine]);
  if (!s.unit || !buyer || !sum || !c || !s.type) return <EmptyState title="No hay una compra en pre-entrega" text="Cambia al rol «Comprador en pre-entrega» para ver el seguimiento de pagos y avance." />;
  const actual = weightedProgress(c.partidas), planned = weightedProgress(c.partidas, 'planned');
  const est = estimatedDelivery(s.unit.plannedDeliveryDate, actual, planned);
  const cal = paymentCalendar(mine, today);

  const plan = savingsStore ?? { current: 8000, monthly: 2500, goal: 0, rate: 0 };
  const goalAmount = goalId === 'enganche' ? sum.remainingEnganche : goalId === 'equipo' ? 35000 : 12000;
  const sim = simulateSavings({ current: plan.current, monthly: plan.monthly, goal: goalAmount, start: today, annualRate: plan.rate });
  const scenarios = [0.5, 1, 1.5].map((m) => ({ m, r: simulateSavings({ current: plan.current, monthly: Math.round(plan.monthly * m), goal: goalAmount, start: today, annualRate: plan.rate }), monthly: Math.round(plan.monthly * m) }));
  const chartPay = (() => { let acc = 0; return cal.map((p) => { acc += p.amountDue; return { mes: monthLabel(p.dueDate.slice(0, 7)), Plan: acc, Pagado: p.status === 'pagado' ? mine.filter((x) => x.seq <= p.seq && x.status === 'pagado').reduce((a, x) => a + x.amountPaid, 0) : null }; }); })();
  const milestoneDate = (name: string, monthsBefore: number) => {
    const ev = c.log.find((l) => l.partida === name && /completada|validadas/i.test(l.title));
    return ev ? ev.at.slice(0, 10) : addDays(s.unit!.plannedDeliveryDate, -Math.round(monthsBefore * 30.4));
  };
  const milestones = [['Estructura', 11], ['Instalaciones', 8], ['Acabados', 4], ['Equipamiento', 2], ['Inspección', 1]].map(([n, m]) => {
    const p = c.partidas.find((x) => x.name === n)!;
    return { name: n as string, date: milestoneDate(n as string, m as number), done: p.actual >= 100, pct: p.actual };
  });

  return (
    <>
      <PageHeader eyebrow="Función 09 · Antes de la entrega" title="Mi apartamento" subtitle={`${index.tower.get(s.unit.towerId)?.name} · ${s.unit.number} · ${s.project.name} · ${s.type.name} de ${s.type.areaM2} m². Datos ilustrativos.`} />
      <div className="mb-6"><Segmented value={tab} onChange={setTab} ariaLabel="Secciones de pre-entrega" options={[{ value: 'resumen', label: 'Resumen' }, { value: 'pagos', label: 'Pagos' }, { value: 'obra', label: 'Avance de obra' }, { value: 'simulador', label: 'Simulador de ahorro' }]} /></div>

      {tab === 'resumen' && (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
            <Card className="overflow-hidden bg-forest p-6 text-ivory" data-testid="enganche-card">
              <div className="flex items-center justify-between"><span className="eyebrow !text-ivory/70">Enganche pagado</span><ContractTag /></div>
              <div className="font-heading mt-2 flex flex-wrap items-baseline gap-x-3 num"><span className="text-[44px] font-extrabold leading-none" data-testid="enganche-paid">{gtq(sum.paid)}</span><span className="text-lg text-ivory/70">de {gtq(sum.engancheTotal)}</span></div>
              <div className="mt-4"><div className="h-2.5 overflow-hidden rounded-full bg-ivory/15"><div className="h-full rounded-full bg-sand transition-all" style={{ width: `${sum.paidPct}%` }} /></div><div className="mt-1.5 flex justify-between text-xs text-ivory/70"><span>{sum.paidPct.toFixed(0)}% pagado</span><span>Faltan {gtq(sum.remainingEnganche)}</span></div></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-ivory/10 p-3.5"><div className="eyebrow !text-ivory/60">Próximo aporte</div><div className="font-heading text-xl font-bold num">{sum.next ? gtq(sum.next.amountDue) : '—'}</div><div className="text-sm text-ivory/75">{sum.next ? dateEs(sum.next.dueDate, { weekday: false }) : 'Sin cuotas pendientes'}{sum.next && ` · en ${Math.max(0, diffDays(sum.next.dueDate, today))} días`}</div></div>
                <div className="rounded-2xl bg-ivory/10 p-3.5"><div className="eyebrow !text-ivory/60">Último pago recibido</div><div className="font-heading text-xl font-bold num">{sum.last ? gtq(sum.last.amountPaid) : '—'}</div><div className="text-sm text-ivory/75">{sum.last ? dateEs(sum.last.paidDate) : '—'}</div></div>
              </div>
            </Card>
            <Card className="p-6">
              <div className="flex items-center justify-between"><span className="eyebrow">Avance de obra</span><Badge tone="sage">Reportado por la constructora</Badge></div>
              <div className="mt-3 flex items-center gap-5"><Ring value={actual} planned={planned} size={116} stroke={12} sub="real" />
                <div className="min-w-0 text-sm"><div className="font-heading text-lg font-bold">{currentPhase(c.partidas)}</div><div className="text-muted">Planificado {planned}% · {deviation(actual, planned) >= 0 ? '+' : '−'}{Math.abs(deviation(actual, planned))} pp</div><div className="mt-2"><span className="eyebrow">Próximo hito</span><div className="font-semibold">{nextMilestone(c.partidas)}</div></div></div></div>
              <div className="mt-4 rounded-xl bg-sand-soft px-3.5 py-2.5 text-sm"><span className="eyebrow">Fecha estimada de entrega</span><div className="font-heading text-lg font-bold">{dateEs(est)}</div><div className="text-xs text-muted">Planificada: {dateEs(s.unit.plannedDeliveryDate)} · estimación según avance actual</div></div>
            </Card>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Precio de compra" value={gtqShort(sum.price)} hint={<ContractTag />} />
            <Stat label="Cuotas pendientes" value={sum.pendingCount} hint={`${gtq(sum.installmentAmount)} cada una`} />
            <Stat label="Saldo del precio" value={gtqShort(sum.saldo)} hint="Precio menos lo pagado (referencial)" />
            <Stat label="Última cuota" value={sum.finalInstallmentDate ? dateEs(sum.finalInstallmentDate, { short: true }) : '—'} hint="Fin del plan de enganche" />
          </div>
          <Section eyebrow="Una compra más transparente" title="Tu recorrido hasta la entrega">
            <Card className="p-5"><ol className="grid gap-4 sm:grid-cols-4">
              {[['Registro', 'Proyecto y unidad', true], ['Plan de pagos', 'Cuotas y fechas', true], ['Seguimiento', 'Recibos y fotos', true], ['Entrega', 'Habilitación del hogar', false]].map(([t, d, done], i) => (
                <li key={t as string} className="flex gap-3"><span className={cx('flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold', done ? 'bg-forest text-ivory' : 'border-2 border-dashed border-forest/40')}>{i + 1}</span><span><b className="block font-heading">{t as string}</b><span className="text-[13px] text-muted">{d as string}</span></span></li>
              ))}</ol></Card>
          </Section>
          <div className="flex flex-wrap gap-3"><Link to="/home/entrega"><Button variant="secondary"><FileText size={16} /> Entrega y acta</Button></Link><Link to="/home/pasaporte"><Button variant="secondary">Pasaporte digital</Button></Link></div>
        </div>
      )}

      {tab === 'pagos' && (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Section eyebrow="Calendario de pagos" title="Cuotas del enganche" action={<ContractTag />}>
            <Card className="divide-y divide-line">
              {cal.map((p) => (
                <div key={p.paymentId} className="flex items-center gap-3 px-4 py-3" data-payment={p.seq} data-state={p.state}>
                  {p.status === 'pagado' ? <CheckCircle2 size={20} className="shrink-0 text-sage-ink" /> : <CircleDashed size={20} className={cx('shrink-0', p.state === 'proximo' ? 'text-terracotta' : 'text-muted')} />}
                  <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{p.kind === 'reserva' ? 'Reserva' : `Cuota ${p.seq}`} · {dateEs(p.dueDate, { short: true })}</div><div className="text-xs text-muted">{p.status === 'pagado' ? `Pagada el ${dateEs(p.paidDate, { short: true })}` : p.state === 'proximo' ? 'Próxima a vencer' : p.state === 'vencido' ? 'Vencida' : 'Programada'}</div></div>
                  <div className="num text-sm font-bold">{gtq(p.amountDue)}</div>
                  {p.status === 'pagado' && <button type="button" onClick={() => setReceipt(p)} className="rounded-full p-2 hover:bg-forest/8" aria-label={`Ver comprobante de ${p.kind === 'reserva' ? 'reserva' : `cuota ${p.seq}`}`}><Receipt size={16} /></button>}
                </div>
              ))}
            </Card>
          </Section>
          <div className="space-y-6">
            <Section eyebrow="Gráfico financiero" title="Pagado frente al plan">
              <Card className="p-4"><div className="h-64"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartPay} margin={{ left: -6, right: 8, top: 8 }}>
                <CartesianGrid stroke="var(--roomi-line)" vertical={false} /><XAxis dataKey="mes" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={24} /><YAxis tickFormatter={(v) => gtqShort(v)} tick={{ fontSize: 11 }} /><Tooltip formatter={(v: number) => gtq(v)} /><Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="stepAfter" dataKey="Plan" stroke="var(--roomi-sand)" fill="var(--roomi-sand)" fillOpacity={0.25} strokeWidth={2} /><Area type="stepAfter" dataKey="Pagado" stroke="var(--roomi-forest)" fill="var(--roomi-forest)" fillOpacity={0.3} strokeWidth={2.5} connectNulls={false} />
              </AreaChart></ResponsiveContainer></div></Card>
            </Section>
            <Card className="p-5"><KV k="Precio de compra" v={gtq(sum.price)} /><KV k="Enganche total" v={gtq(sum.engancheTotal)} /><KV k="Enganche pagado" v={gtq(sum.paid)} /><KV k="Enganche pendiente" v={gtq(sum.remainingEnganche)} /><KV k="Cuotas pendientes" v={`${sum.pendingCount} × ${gtq(sum.installmentAmount)}`} />
              <p className="mt-3 text-xs text-muted">El saldo oficial lo confirma la desarrolladora. ROOMI no custodia fondos ni procesa pagos reales.</p></Card>
          </div>
        </div>
      )}

      {tab === 'obra' && (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-6">
            <Section eyebrow="Cronograma" title="Hitos de construcción">
              <Card className="p-5"><ol className="relative space-y-5 border-l-2 border-line pl-6">
                {milestones.map((m) => (
                  <li key={m.name} className="relative" data-milestone={m.name}>
                    <span className={cx('absolute -left-[33px] top-0.5 flex size-5 items-center justify-center rounded-full border-2 border-ivory', m.done ? 'bg-forest text-ivory' : m.pct > 0 ? 'bg-sand' : 'bg-ivory-deep')}>{m.done && <CheckCircle2 size={12} />}</span>
                    <div className="flex items-baseline justify-between gap-3"><b className="font-heading">{m.name}</b><span className="text-xs text-muted">{m.done ? 'Completada' : 'Estimada'} · {dateEs(m.date, { short: true })}</span></div>
                    <div className="mt-1.5 flex items-center gap-3"><div className="flex-1"><Progress value={m.pct} tone={m.done ? 'forest' : 'sage'} label={m.name} /></div><span className="num w-10 text-right text-xs font-bold">{m.pct}%</span></div>
                  </li>
                ))}
                <li className="relative"><span className="absolute -left-[33px] top-0.5 size-5 rounded-full border-2 border-dashed border-forest/50 bg-ivory" /><div className="flex items-baseline justify-between"><b className="font-heading">Entrega de llaves</b><span className="text-xs text-muted">Estimada · {dateEs(est, { short: true })}</span></div></li>
              </ol></Card>
            </Section>
            <Notice title="Publicación controlada">La constructora valida la evidencia y libera solo los hitos autorizados. {c.published ? 'Tu apartamento tiene publicación activa.' : 'La publicación de tu unidad está pausada.'}</Notice>
          </div>
          <Section eyebrow="Fotos y actualizaciones" title="Evidencias de avance" action={<Badge tone="outline">Imágenes ilustrativas</Badge>}>
            <div className="grid grid-cols-2 gap-3">{c.evidence.slice(0, 6).map((e) => <SitePhoto key={e.id} seed={e.id} progress={actual} caption={`${e.caption} · ${dateEs(e.at, { short: true, year: false })}`} />)}</div>
            {c.evidence.length === 0 && <EmptyState icon={<Camera />} title="Aún no hay fotos" text="Cuando la supervisión publique evidencias aparecerán aquí." />}
            <ul className="mt-4 space-y-3">{c.log.slice(0, 4).map((l) => <li key={l.id} className="flex gap-3 text-sm"><span className="mt-1.5 size-2 shrink-0 rounded-full bg-forest" /><span><b>{l.title}</b><br /><span className="text-muted">{dateEs(l.at, { short: true })} · {l.detail}</span></span></li>)}</ul>
          </Section>
        </div>
      )}

      {tab === 'simulador' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between"><h3 className="font-heading flex items-center gap-2 text-lg font-bold"><PiggyBank size={18} />Simulador educativo</h3><ProjectionTag /></div>
            <Field label="Meta"><Select value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="Meta de ahorro">{GOALS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</Select></Field>
            <Field label={`Ahorro mensual: ${gtq(plan.monthly)}`}><input type="range" min={500} max={10000} step={250} value={plan.monthly} onChange={(e) => setSavings({ ...plan, monthly: Number(e.target.value) })} className="w-full accent-[var(--roomi-forest)]" aria-label="Ahorro mensual" data-testid="monthly-slider" /></Field>
            <Field label="Ahorro actual (Q)"><Input type="number" min={0} value={plan.current} onChange={(e) => setSavings({ ...plan, current: Math.max(0, Number(e.target.value)) })} /></Field>
            <Field label={`Rendimiento anual supuesto: ${plan.rate}%`} hint="Solo para ilustrar. No es una oferta ni una tasa real."><input type="range" min={0} max={8} step={0.5} value={plan.rate} onChange={(e) => setSavings({ ...plan, rate: Number(e.target.value) })} className="w-full accent-[var(--roomi-forest)]" aria-label="Rendimiento anual" /></Field>
            <Notice>Son estimaciones educativas, no asesoría financiera ni promesa de financiamiento. Lo contractual proviene de tu plan de pagos y se muestra por separado.</Notice>
          </Card>
          <div className="space-y-5">
            <Card className="p-5" data-testid="sim-result">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="eyebrow">Meta: {gtq(goalAmount)}</span><ProjectionTag /></div>
              <div className="font-heading mt-1 text-[32px] font-extrabold leading-tight">{sim.reachable ? <>Alcanzarías tu meta en {sim.months} {sim.months === 1 ? 'mes' : 'meses'}</> : 'No alcanzarías la meta en 10 años'}</div>
              {sim.reachDate && <div className="text-muted">Aproximadamente en <b className="text-forest">{dateEs(sim.reachDate, { short: false }).replace(/^\d+ de /, '')}</b>. Aportarías {gtq(sim.contributed)}{sim.interest > 0 ? ` y ganarías ${gtq(sim.interest)} de rendimiento supuesto` : ''}.</div>}
              <div className="mt-4 h-60"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={sim.series.filter((_, i) => i <= Math.min(sim.months + 3, 60)).map((p) => ({ mes: monthLabel(p.date.slice(0, 7)), Ahorro: p.balance }))} margin={{ left: -6, right: 8, top: 8 }}>
                <CartesianGrid stroke="var(--roomi-line)" vertical={false} /><XAxis dataKey="mes" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={24} /><YAxis tickFormatter={(v) => gtqShort(v)} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => gtq(v)} /><ReferenceLine y={goalAmount} stroke="var(--roomi-terracotta)" strokeDasharray="5 4" label={{ value: 'Meta', fill: 'var(--roomi-terracotta)', fontSize: 11, position: 'insideTopLeft' }} /><Bar dataKey="Ahorro" fill="var(--roomi-sage)" radius={[4, 4, 0, 0]} /><Line dataKey="Ahorro" stroke="var(--roomi-forest)" strokeWidth={2} dot={false} />
              </ComposedChart></ResponsiveContainer></div>
            </Card>
            <div className="grid gap-3 sm:grid-cols-3">{scenarios.map(({ m, r, monthly }) => (
              <div key={m} className={cx('rounded-2xl border p-4', m === 1 ? 'border-forest bg-paper' : 'border-line')}><div className="eyebrow">{m === 1 ? 'Escenario actual' : m < 1 ? 'Ahorro menor' : 'Ahorro mayor'}</div><div className="font-heading text-lg font-bold num">{gtq(monthly)} / mes</div><div className="text-sm text-muted">{r.reachable ? `${r.months} meses` : 'No alcanza'}</div></div>
            ))}</div>
            <p className="flex items-start gap-2 text-xs text-muted"><Info size={14} className="mt-0.5 shrink-0" />Hoy es {dateEs(today)}. La proyección es independiente de las cuotas del contrato.</p>
          </div>
        </div>
      )}
      <ReceiptModal p={receipt} onClose={() => setReceipt(null)} unit={`Apto. ${s.unit.number} · ${index.tower.get(s.unit.towerId)?.name}`} />
    </>
  );
}
export { toDay };
