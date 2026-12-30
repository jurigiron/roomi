import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { Camera, CheckCircle2, ClipboardCheck, Eye, EyeOff, Save, UserRound } from 'lucide-react';
import { Badge, Button, Card, Input, KV, Notice, Progress, Section, Textarea, toast, cx } from '@/components/ui';
import { Ring, SitePhoto } from '@/components/svg';
import { currentPhase, deviation, estimatedDelivery, nextMilestone, stageOf, STAGE_STYLE, summarizeChecklist, weightedProgress } from '@/domain/construction';
import { can } from '@/domain/roles';
import { dateEs, dateTimeEs, monthLabel } from '@/domain/format';
import { useApp } from '@/stores/appStore';
import { useIndex, useSeed, useSession } from '@/stores/hooks';
import { isUnitDelivered } from '@/domain/session';

const PHASE_NOTE: Record<string, string> = { Estructura: 'Obra gris, losas y muros.', Instalaciones: 'Hidráulica, eléctrica y especiales.', Acabados: 'Pisos, pintura, carpintería y azulejos.', Equipamiento: 'Gabinetes, sanitarios y artefactos.', Inspección: 'Control de calidad previo a la entrega.' };

export function UnitPreview({ unitId }: { unitId: string }) {
  const index = useIndex();
  const c = useApp((s) => s.construction[unitId]);
  const deliveries = useApp((s) => s.deliveries);
  const u = index.unit.get(unitId)!;
  const a = weightedProgress(c.partidas), p = weightedProgress(c.partidas, 'planned');
  const stage = stageOf(a);
  const delivered = isUnitDelivered(u, { deliveries });
  return (
    <Card className="p-5" data-testid="unit-preview">
      <div className="eyebrow">Unidad seleccionada</div>
      <div className="mt-1 flex items-center justify-between gap-3">
        <div><h3 className="font-heading text-2xl font-extrabold">Apartamento {u.number}</h3><p className="text-sm text-muted">{index.tower.get(u.towerId)?.name} · Nivel {u.level} · {index.type.get(u.unitTypeId)?.areaM2} m²</p></div>
        <Ring value={a} size={84} planned={p} />
      </div>
      <dl className="mt-3 divide-y divide-line/70 text-sm">
        <KV k="Avance físico reportado" v={`${a}%`} /><KV k="Etapa actual" v={<Badge tone={stage === 'Listo' ? 'forest' : stage === 'Acabados' ? 'sage' : 'sand'}>{delivered ? 'Entregado' : stage}</Badge>} />
        <KV k="Próximo hito" v={nextMilestone(c.partidas)} /><KV k="Responsable" v="Supervisor de obra" />
      </dl>
      <Link to={`/pro/avance/${encodeURIComponent(unitId)}`}><Button className="mt-4 w-full">Abrir ficha de unidad</Button></Link>
    </Card>
  );
}

function PartidaRow({ unitId, name, weight, planned, actual, editable }: { unitId: string; name: string; weight: number; planned: number; actual: number; editable: boolean }) {
  const update = useApp((s) => s.updatePartida);
  const [v, setV] = useState(actual);
  const [note, setNote] = useState('');
  const dirty = v !== actual;
  return (
    <li className="grid gap-3 py-4 sm:grid-cols-[11rem_1fr] sm:items-center" data-partida={name}>
      <div><div className="font-heading font-bold">{name}</div><div className="text-xs text-muted">Peso {weight}% · {PHASE_NOTE[name]}</div></div>
      <div className="min-w-0 space-y-2">
        <div className="flex items-center gap-3"><div className="flex-1"><Progress value={actual} planned={planned} tone={actual >= 100 ? 'forest' : 'sage'} label={`${name} real`} /></div><span className="num w-24 text-right text-sm font-bold">{actual}% <span className="font-normal text-muted">/ {planned}%</span></span></div>
        {editable && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-ivory-deep/70 p-2">
            <input type="range" min={0} max={100} step={5} value={v} onChange={(e) => setV(Number(e.target.value))} aria-label={`Avance de ${name}`} className="min-w-28 flex-1 accent-[var(--roomi-forest)]" />
            <Input type="number" min={0} max={100} value={v} onChange={(e) => setV(Math.max(0, Math.min(100, Number(e.target.value))))} className="!h-8 !w-16 text-center" aria-label={`Porcentaje de ${name}`} />
            <Input placeholder="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} className="!h-8 min-w-32 flex-1" />
            <Button size="sm" disabled={!dirty} onClick={() => { update(unitId, name, v, note); setNote(''); toast.ok(`${name} actualizado a ${v}%. El mapa se recalculó.`); }}><Save size={14} /> Guardar</Button>
          </div>
        )}
      </div>
    </li>
  );
}

export function UnitSheet({ unitId }: { unitId: string }) {
  const index = useIndex();
  const seed = useSeed();
  const s = useSession();
  const c = useApp((x) => x.construction[unitId]);
  const delivery = useApp((x) => x.deliveries[unitId]);
  const observations = useApp((x) => x.observations);
  const complete = useApp((x) => x.completeConstruction);
  const addEvidence = useApp((x) => x.addEvidence);
  const setPublished = useApp((x) => x.setPublished);
  const addNote = useApp((x) => x.updatePartida);
  const deliveries = useApp((x) => x.deliveries);
  const [obsText, setObsText] = useState('');
  const u = index.unit.get(unitId)!;
  const type = index.type.get(u.unitTypeId)!;
  const actual = weightedProgress(c.partidas), planned = weightedProgress(c.partidas, 'planned');
  const dev = deviation(actual, planned);
  const stage = stageOf(actual);
  const editable = can(s.roleId, 'progress.update');
  const delivered = isUnitDelivered(u, { deliveries });
  const history = useMemo(() => {
    if (unitId !== 'P01-TN-804') return [];
    const byDate = new Map<string, { date: string; real: number; plan: number }>();
    for (const r of seed.construction.history804) {
      const w = ({ Estructura: 25, Instalaciones: 25, Acabados: 25, Equipamiento: 15, Inspección: 10 } as Record<string, number>)[r.partida] / 100;
      const e = byDate.get(r.snapshotDate) ?? { date: r.snapshotDate, real: 0, plan: 0 };
      e.real += r.actualPct * w; e.plan += r.plannedPct * w;
      byDate.set(r.snapshotDate, e);
    }
    return Array.from(byDate.values()).map((e) => ({ mes: monthLabel(e.date.slice(0, 7)), Real: Math.round(e.real), Planificado: Math.round(e.plan) }));
  }, [seed, unitId]);
  const obs = observations.filter((o) => o.unitId === unitId);
  const ck = delivery ? summarizeChecklist(delivery.items) : null;
  const buyer = index.buyerByUnit.get(unitId);

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="grid gap-6 p-5 md:grid-cols-[auto_1fr_auto] md:items-center md:p-6">
          <Ring value={actual} planned={planned} size={132} stroke={13} sub="avance real" />
          <div className="min-w-0">
            <div className="eyebrow">Apartamento {u.number} / {index.tower.get(u.towerId)?.name}</div>
            <h2 className="font-heading mt-1 text-3xl font-extrabold">{type.name} · {type.areaM2} m²</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: STAGE_STYLE[stage].bg, color: STAGE_STYLE[stage].fg }}>{delivered ? 'Entregado' : stage}</span>
              <Badge tone={dev >= 0 ? 'sage' : 'terracotta'}>{dev >= 0 ? '+' : '−'}{Math.abs(dev)} pp vs. plan</Badge>
              <Badge tone="outline">Fase: {currentPhase(c.partidas)}</Badge>
              {buyer && <Badge tone="neutral">Comprador: {index.person.get(buyer.customerId)?.fullName ?? '—'}</Badge>}
            </div>
            <div className="mt-3 text-sm text-muted"><b className="text-forest">{actual}%</b> real · <b className="text-forest">{planned}%</b> planificado · Entrega planificada {dateEs(u.plannedDeliveryDate)} · Estimada {dateEs(estimatedDelivery(u.plannedDeliveryDate, actual, planned))}</div>
          </div>
          <div className="flex flex-col gap-2">
            {editable && !delivered && actual < 100 && <Button variant="secondary" size="sm" onClick={() => { complete(unitId); toast.ok('Obra completada al 100%. Ya puede iniciar la inspección de entrega.'); }}><CheckCircle2 size={14} /> Marcar obra al 100%</Button>}
            <Link to={`/pro/entregas/${encodeURIComponent(unitId)}`}><Button size="sm" className="w-full"><ClipboardCheck size={14} /> Checklist de entrega</Button></Link>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Section eyebrow="Control de avance" title="Avance ponderado por partida">
            <Card className="px-5">
              <ul className="divide-y divide-line">{c.partidas.map((p) => <PartidaRow key={`${p.name}-${p.actual}`} unitId={unitId} name={p.name} weight={p.weight} planned={p.planned} actual={p.actual} editable={editable && !delivered} />)}</ul>
              <div className="border-t border-line py-3 text-xs text-muted"><b>Cálculo:</b> promedio ponderado de partidas verificadas. Línea terracota = avance planificado. {!editable && 'Solo el supervisor puede modificar el avance.'}</div>
            </Card>
          </Section>
          {history.length > 0 && (
            <Section eyebrow="Historial" title="Avance real frente a planificado">
              <Card className="p-4"><div className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={history} margin={{ left: -16, right: 8, top: 8 }}>
                <CartesianGrid stroke="var(--roomi-line)" vertical={false} /><XAxis dataKey="mes" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis unit="%" tick={{ fontSize: 11 }} domain={[0, 100]} /><Tooltip /><Legend />
                <Line type="monotone" dataKey="Real" stroke="var(--roomi-forest)" strokeWidth={3} dot={false} /><Line type="monotone" dataKey="Planificado" stroke="var(--roomi-terracotta)" strokeWidth={2} strokeDasharray="5 4" dot={false} />
              </LineChart></ResponsiveContainer></div></Card>
            </Section>
          )}
          <Section eyebrow="Bitácora" title="Últimos eventos">
            <Card className="p-5"><ol className="relative space-y-5 border-l-2 border-line pl-6">
              {c.log.slice(0, 8).map((l) => (
                <li key={l.id} className="relative">
                  <span className={cx('absolute -left-[31px] top-1 size-3 rounded-full border-2 border-ivory', l.simulated ? 'bg-terracotta' : 'bg-forest')} />
                  <div className="eyebrow">{dateEs(l.at, { short: true })}{l.simulated && ' · sesión'}</div>
                  <div className="font-heading font-bold">{l.title}</div><div className="text-sm text-muted">{l.actor} · {l.detail}</div>
                </li>
              ))}
              {c.log.length === 0 && <li className="text-sm text-muted">Sin eventos registrados.</li>}
            </ol></Card>
          </Section>
        </div>
        <div className="space-y-6">
          <Section eyebrow="Seguimiento" title="Hitos y responsables">
            <Card className="p-5">
              <KV k="Próximo hito" v={nextMilestone(c.partidas)} /><KV k="Etapa actual" v={currentPhase(c.partidas)} />
              <KV k="Responsable de obra" v={<span className="inline-flex items-center gap-1.5"><UserRound size={14} />{c.responsible.split(' · ')[0]}</span>} /><KV k="Control de calidad" v="Paola Reyes · Inspectora" />
              <KV k="Inspección de entrega" v={ck ? `${ck.reviewed} de ${ck.total} revisados` : 'No iniciada'} />
              <KV k="Observaciones abiertas" v={obs.filter((o) => o.status === 'abierta').length + (ck?.pendingCorrection ?? 0)} />
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-ivory-deep/70 p-3 text-sm">
                <span className="flex items-center gap-2">{c.published ? <Eye size={16} /> : <EyeOff size={16} />}<span><b>Publicación al comprador:</b> {c.published ? 'activa' : 'pausada'}</span></span>
                {editable && <Button size="sm" variant="secondary" onClick={() => setPublished(unitId, !c.published)}>{c.published ? 'Pausar' : 'Publicar'}</Button>}
              </div>
              <p className="mt-2 text-xs text-muted">Valida la evidencia y libera solo los hitos autorizados al comprador.</p>
            </Card>
          </Section>
          <Section eyebrow="Evidencias" title="Registro fotográfico" action={editable && <Button size="sm" variant="secondary" onClick={() => { addEvidence(unitId, `Registro de ${currentPhase(c.partidas).toLowerCase()}`, currentPhase(c.partidas)); toast.ok('Evidencia ilustrativa agregada.'); }}><Camera size={14} /> Agregar</Button>}>
            <div className="grid grid-cols-2 gap-3">
              {c.evidence.slice(0, 6).map((e) => <SitePhoto key={e.id} seed={e.id} caption={`${e.caption} · ${dateEs(e.at, { short: true, year: false })}`} progress={actual} />)}
              {c.evidence.length === 0 && <p className="col-span-2 rounded-2xl border border-dashed border-forest/25 p-6 text-center text-sm text-muted">Aún no hay evidencias para esta unidad.</p>}
            </div>
          </Section>
          <Section eyebrow="Notas" title="Observaciones">
            <Card className="space-y-2 p-5">
              {obs.slice(0, 3).map((o) => <div key={o.observationId} className="rounded-xl bg-ivory-deep/70 p-3 text-sm"><div className="flex items-center justify-between gap-2"><b>{o.category}</b><Badge tone={o.status === 'abierta' ? 'terracotta' : 'sage'}>{o.status}</Badge></div><div className="text-muted">{o.description}</div></div>)}
              {editable ? (<><Textarea value={obsText} onChange={(e) => setObsText(e.target.value)} placeholder="Agregar una observación a la bitácora…" /><Button size="sm" disabled={obsText.trim().length < 5} onClick={() => { const cur = c.partidas.find((p) => p.name === currentPhase(c.partidas)) ?? c.partidas[0]; addNote(unitId, cur.name, cur.actual, obsText.trim()); setObsText(''); toast.ok('Observación registrada en la bitácora.'); }}>Registrar</Button></>) : <Notice>Las observaciones las registra el supervisor. Fecha de última actualización: {c.log[0] ? dateTimeEs(c.log[0].at) : '—'}.</Notice>}
            </Card>
          </Section>
        </div>
      </div>
    </div>
  );
}
