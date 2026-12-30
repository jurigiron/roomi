import { useMemo, useState } from 'react';
import { Camera, Plus, ShieldAlert, X } from 'lucide-react';
import { Bars } from '@/components/charts';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Notice, Segmented, Select, Stat, Textarea, cx, report, type Tone } from '@/components/ui';
import { dateTimeEs, relativeTime } from '@/domain/format';
import { byCategory, incidentKpis, INCIDENT_CATEGORIES, isOpen, PRIORITIES, RESPONSIBLES, SLA_HOURS, slaState, STATUS_FLOW, STATUS_LABEL, timeline } from '@/domain/incidents';
import { can } from '@/domain/roles';
import { warrantyCoverage } from '@/domain/services';
import type { Incident, IncidentStatus, Priority } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

const PRIO_TONE: Record<Priority, Tone> = { baja: 'neutral', media: 'sand', alta: 'terracotta', urgente: 'forest' };
const STATUS_TONE: Record<IncidentStatus, Tone> = { abierto: 'terracotta', asignado: 'sand', en_proceso: 'sand', resuelto: 'sage', cerrado: 'neutral' };

export function IncidentBoard({ admin }: { admin?: boolean }) {
  const s = useSession();
  const index = useIndex();
  const now = useNow();
  const all = useApp((x) => x.incidents);
  const events = useApp((x) => x.incidentEvents);
  const report_ = useApp((x) => x.reportIncident);
  const classify = useApp((x) => x.classifyIncident);
  const assign = useApp((x) => x.assignIncident);
  const setStatus = useApp((x) => x.setIncidentStatus);
  const canManage = can(s.roleId, 'incident.manage') && !!admin;
  const [tab, setTab] = useState<'abiertos' | 'resueltos' | 'todos'>('abiertos');
  const [sel, setSel] = useState<string | null>(null);
  const [form, setForm] = useState(false);
  const [f, setF] = useState({ category: 'Plomería', description: '', location: '', priority: 'media' as Priority, evidence: [] as string[], unitScoped: true, warranty: false });
  const mine = useMemo(() => all.filter((i) => i.projectId === s.projectId && (canManage || admin || i.unitId === s.unitId)), [all, s.projectId, s.unitId, canManage, admin]);
  const kpi = useMemo(() => incidentKpis(mine), [mine]);
  const list = mine.filter((i) => (tab === 'abiertos' ? isOpen(i) : tab === 'resueltos' ? !isOpen(i) : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const cur = all.find((i) => i.incidentId === sel) ?? null;
  const cov = warrantyCoverage(s.unit?.deliveredDate ?? (s.delivered ? s.session.unitId && '2026-12-15' : null) ?? null, f.category, now.slice(0, 10));
  const submit = () => {
    const r = report_({ category: f.category, description: f.description, location: f.location || (f.unitScoped ? `Apartamento ${s.unit?.number}` : 'Áreas comunes'), priority: f.priority, evidence: f.evidence, unitScoped: f.unitScoped, isWarranty: f.warranty && cov.covered });
    if (report(r, 'Incidente reportado. Administración lo clasificará.')) { setForm(false); setF({ ...f, description: '', evidence: [] }); setSel(r.value!.incidentId); }
  };
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="incident-kpis">
        <Stat label="Abiertos" value={kpi.open} tone={kpi.open ? 'alert' : 'default'} /><Stat label="Resueltos" value={kpi.resolved} tone="good" />
        <Stat label="Primera respuesta" value={kpi.avgFirstResponseH !== null ? `${kpi.avgFirstResponseH.toFixed(1)} h` : '—'} hint="promedio" /><Stat label="Tiempo de resolución" value={kpi.avgResolveH !== null ? `${kpi.avgResolveH.toFixed(0)} h` : '—'} hint="promedio" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'abiertos', label: 'Abiertos', count: kpi.open }, { value: 'resueltos', label: 'Resueltos', count: kpi.resolved }, { value: 'todos', label: 'Todos' }]} />
        {!admin && <Button onClick={() => setForm(true)} disabled={!can(s.roleId, 'incident.report')} data-testid="new-incident"><Plus size={16} /> Reportar incidente</Button>}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-2.5">
          {list.length === 0 && <EmptyState icon={<ShieldAlert />} title="Sin incidentes en esta vista" text="Reporta un incidente con categoría, ubicación y evidencia." />}
          {list.slice(0, 40).map((i) => { const sla = slaState(i, now); return (
            <button key={i.incidentId} type="button" onClick={() => setSel(i.incidentId)} data-incident={i.incidentId} data-status={i.status} className={cx('flex w-full items-start gap-3 rounded-2xl border bg-paper p-4 text-left hover:border-forest/40', sel === i.incidentId ? 'border-forest' : 'border-line')}>
              <span className={cx('mt-1.5 size-2.5 shrink-0 rounded-full', isOpen(i) ? 'bg-terracotta' : 'bg-sage')} />
              <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><b className="font-heading">{i.category}</b><Badge tone={STATUS_TONE[i.status]}>{STATUS_LABEL[i.status]}</Badge><Badge tone={PRIO_TONE[i.priority]}>{i.priority}</Badge>{i.isWarranty && <Badge tone="outline">Posventa</Badge>}</span>
                <span className="mt-1 block text-sm">{i.description}</span><span className="mt-0.5 block text-xs text-muted">{i.location} · {relativeTime(i.createdAt, now)}{isOpen(i) && sla !== 'ok' && <b className={sla === 'vencido' ? ' text-terracotta-ink' : ' text-coffee'}> · SLA {sla === 'vencido' ? 'vencido' : 'en riesgo'}</b>}</span></span>
            </button>); })}
        </div>
        <div className="space-y-4">
          {cur ? (
            <Card className="p-5" data-testid="incident-detail">
              <div className="flex items-start justify-between gap-2"><div><div className="eyebrow">{cur.incidentId}</div><h3 className="font-heading text-xl font-bold">{cur.category}</h3></div><button aria-label="Cerrar detalle" onClick={() => setSel(null)} className="rounded-full p-1 hover:bg-forest/8"><X size={16} /></button></div>
              <p className="mt-2 text-sm">{cur.description}</p><p className="text-xs text-muted">{cur.location} · Meta de atención {SLA_HOURS[cur.priority]} h</p>
              {cur.evidence && cur.evidence.length > 0 && <p className="mt-2 text-xs"><Camera size={12} className="mr-1 inline" />{cur.evidence.join(' · ')}</p>}
              {canManage && (
                <div className="mt-4 space-y-2 border-t border-line pt-4">
                  <div className="grid grid-cols-2 gap-2"><Select aria-label="Prioridad" value={cur.priority} onChange={(e) => classify(cur.incidentId, e.target.value as Priority, cur.category)}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</Select><Select aria-label="Categoría" value={cur.category} onChange={(e) => classify(cur.incidentId, cur.priority, e.target.value)}>{INCIDENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></div>
                  <Select aria-label="Responsable" value={cur.assignedTo ?? ''} onChange={(e) => e.target.value && assign(cur.incidentId, e.target.value)}><option value="">Asignar responsable…</option>{RESPONSIBLES.map((r) => <option key={r}>{r}</option>)}</Select>
                  <div className="flex flex-wrap gap-1.5">{STATUS_FLOW.filter((st) => st !== 'abierto').map((st) => <Button key={st} size="sm" variant={cur.status === st ? 'primary' : 'secondary'} onClick={() => setStatus(cur.incidentId, st)} data-status-btn={st}>{STATUS_LABEL[st]}</Button>)}</div>
                </div>
              )}
              {!canManage && cur.assignedTo && <p className="mt-3 text-sm">Responsable: <b>{cur.assignedTo}</b></p>}
              <ol className="relative mt-5 space-y-4 border-l-2 border-line pl-5" aria-label="Línea de tiempo">
                {timeline(events, cur.incidentId).map((e) => <li key={e.eventId} className="relative"><span className="absolute -left-[27px] top-1 size-3 rounded-full border-2 border-ivory bg-forest" /><div className="eyebrow">{dateTimeEs(e.eventTime)}</div><b className="text-sm capitalize">{e.eventType.replace('_', ' ')}</b><div className="text-xs text-muted">{e.actor} · {e.note}</div></li>)}
              </ol>
            </Card>
          ) : (
            admin ? <Card className="p-5"><h3 className="font-heading font-bold">Incidentes por categoría</h3><Bars data={byCategory(mine).map((c) => ({ categoría: c.category, Incidentes: c.count }))} x="categoría" series={[{ key: 'Incidentes' }]} horizontal height={260} /></Card> : <Notice title="Emergencias">Para una emergencia contacta directamente a seguridad o a los servicios de emergencia. ROOMI no sustituye esos canales.</Notice>
          )}
        </div>
      </div>
      <Modal open={form} onClose={() => setForm(false)} title="Reportar incidente" footer={<><Button variant="ghost" onClick={() => setForm(false)}>Cancelar</Button><Button onClick={submit} data-testid="submit-incident">Enviar reporte</Button></>}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Categoría"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{INCIDENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field><Field label="Prioridad"><Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</Select></Field></div>
          <Field label="Ubicación"><Select value={f.unitScoped ? 'unit' : 'common'} onChange={(e) => setF({ ...f, unitScoped: e.target.value === 'unit' })}><option value="unit">Mi apartamento</option><option value="common">Áreas comunes</option></Select></Field>
          <Field label="Detalle de ubicación (opcional)"><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="Ej. baño principal, pasillo nivel 5" /></Field>
          <Field label="Descripción"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="¿Qué ocurrió y desde cuándo?" data-testid="incident-description" /></Field>
          <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" onClick={() => setF({ ...f, evidence: [...f.evidence, `Foto ${f.evidence.length + 1}`] })}><Camera size={14} /> Adjuntar foto (simulada)</Button><span className="text-xs text-muted">{f.evidence.join(' · ')}</span></div>
          {f.unitScoped && cov.covered && <label className="flex items-start gap-2 rounded-xl bg-sage-soft p-3 text-sm"><input type="checkbox" checked={f.warranty} onChange={(e) => setF({ ...f, warranty: e.target.checked })} className="mt-1 accent-[var(--roomi-forest)]" /><span><b>Cubierto por garantía de la desarrolladora.</b> {cov.reason} Márcalo como reporte de posventa (sin costo).</span></label>}
        </div>
      </Modal>
    </div>
  );
}
