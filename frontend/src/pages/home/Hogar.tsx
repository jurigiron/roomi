import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, BellRing, Download, Eye, FileText, FileSignature, KeyRound, ShieldCheck, Wrench, CalendarClock, Truck, QrCode, CalendarDays, ParkingSquare, Megaphone, MessagesSquare, ShieldAlert, Store, Bell, type LucideIcon } from 'lucide-react';
import { ActaDocument } from '@/features/delivery/ActaDocument';
import { ChecklistEditor, SignPanel } from '@/features/delivery/Checklist';
import { NotificationsList } from '@/components/layout';
import { Badge, Button, Card, EmptyState, Modal, Notice, PageHeader, Section, Segmented, cx, report, toast } from '@/components/ui';
import { DOC_KINDS, passportDocs, renderDoc, type DocCtx } from '@/domain/documents';
import { warrantyList, summarizeChecklist } from '@/domain/construction';
import { dateEs, diffDays, downloadText } from '@/domain/format';
import { warrantyCoverage } from '@/domain/services';
import type { PassportDoc } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

function Hub({ items, eyebrow, title, subtitle }: { items: { to: string; icon: LucideIcon; title: string; text: string; locked?: boolean }[]; eyebrow: string; title: string; subtitle: string }) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => (
          <Link key={i.to} to={i.to} className="group flex items-start gap-4 rounded-2xl border border-line bg-paper p-5 transition-colors hover:border-forest/40">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sage-soft transition-colors group-hover:bg-sand"><i.icon size={22} /></span>
            <span className="min-w-0"><b className="font-heading block text-base">{i.title}</b><span className="text-sm text-muted">{i.text}</span>{i.locked && <Badge tone="outline" className="mt-2">Disponible con la entrega</Badge>}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
export function HogarHub() {
  const s = useSession();
  const pre = s.roleId === 'comprador_preentrega' && !s.delivered;
  return <Hub eyebrow="Mi hogar" title="Todo lo de tu apartamento" subtitle="Pagos, avance, entrega, documentos y cuidado a largo plazo en un solo expediente." items={[
    ...(pre ? [{ to: '/home/pre-entrega', icon: KeyRound, title: 'Pre-entrega', text: 'Enganche, pagos, avance de obra y simulador de ahorro.' }] : []),
    { to: '/home/entrega', icon: FileSignature, title: 'Entrega y acta', text: 'Checklist por ambiente, observaciones y firma simulada.' },
    { to: '/home/pasaporte', icon: Archive, title: 'Pasaporte digital', text: 'Planos, contrato, garantías, acta, manuales y fichas.' },
    { to: '/home/posventa', icon: ShieldCheck, title: 'Posventa y mantenimiento', text: 'Garantías vigentes, recordatorios y solicitudes de reparación.' },
    { to: '/market/recomendaciones', icon: Store, title: 'Equipar mi hogar', text: 'Productos compatibles con las medidas reales de tu unidad.' },
    { to: '/services', icon: Wrench, title: 'Servicios técnicos', text: 'Instalaciones y reparaciones con técnicos de ROOMI.' },
  ]} />;
}
export function EdificioHub() {
  const s = useSession();
  const l = !s.delivered;
  return <Hub eyebrow="Edificio" title="Vivir en el edificio" subtitle={`${s.project.name}. Mudanzas, accesos, amenidades y parqueos de visita.`} items={[
    { to: '/home/mudanza', icon: Truck, title: 'Mudanza', text: 'Fecha, empresa, requisitos y pase de mudanza.', locked: l },
    { to: '/home/accesos', icon: QrCode, title: 'Accesos con QR', text: 'Invita visitas y proveedores con vigencia.', locked: l },
    { to: '/home/amenidades', icon: CalendarDays, title: 'Amenidades', text: 'Gimnasio, rooftop, piscina, salón, coworking y área infantil.', locked: l },
    { to: '/home/parqueos', icon: ParkingSquare, title: 'Parqueos de visita', text: 'Disponibilidad actualizada por seguridad.' },
  ]} />;
}
export function ComunidadHub() {
  const s = useSession();
  return <Hub eyebrow="Comunidad" title="Una comunidad bien organizada" subtitle="Canales separados: oficial, conversación con administración y vecinos." items={[
    { to: '/home/anuncios', icon: Megaphone, title: 'Anuncios oficiales', text: 'Mantenimientos, cortes, reuniones, asambleas y reglamento.' },
    { to: '/home/chat', icon: MessagesSquare, title: 'Chat con administración', text: 'Conversación del edificio y mensajes directos.', locked: !s.delivered },
    { to: '/home/incidentes', icon: ShieldAlert, title: 'Incidentes y novedades', text: 'Reporta, da seguimiento y consulta la línea de tiempo.' },
    { to: '/market/vecinos', icon: Store, title: 'Entre vecinos', text: 'Marketplace exclusivo de residentes del proyecto.', locked: !s.delivered },
  ]} />;
}
export function Notificaciones() {
  return <><PageHeader eyebrow="Notificaciones" title="Lo que ha pasado" subtitle="Reservas, mudanzas, accesos, pagos, incidentes, anuncios y servicios." /><Card className="p-5"><NotificationsList /></Card></>;
}

// ───── Entrega (vista del comprador) ─────
export function Entrega() {
  const s = useSession();
  const d = useApp((x) => (s.unitId ? x.deliveries[s.unitId] : undefined));
  const c = useApp((x) => (s.unitId ? x.construction[s.unitId] : undefined));
  const [tab, setTab] = useState<'checklist' | 'acta'>('checklist');
  if (!s.unitId || !s.unit) return <EmptyState title="Selecciona un apartamento" />;
  const ready = c?.partidas.every((p) => p.actual >= 100);
  const sum = d ? summarizeChecklist(d.items) : null;
  return (
    <>
      <PageHeader eyebrow="Función 14 · Entrega digital" title="Revisar, documentar, firmar" subtitle="Tú y el equipo de entrega revisan cada elemento. Las observaciones se vuelven tareas con responsable y seguimiento." />
      {!d && <Card className="mb-5 p-6"><h2 className="font-heading text-lg font-bold">{ready ? 'Tu apartamento está listo para la inspección' : 'Tu apartamento aún está en construcción'}</h2><p className="mt-1 text-sm text-muted">{ready ? 'El inspector de calidad iniciará el checklist de entrega por ambiente. Podrás verlo aquí en tiempo real.' : 'Cuando la obra llegue al 100% se iniciará el checklist de entrega. Mientras tanto puedes seguir el avance.'}</p><div className="mt-4 flex gap-2"><Link to="/home/pre-entrega"><Button variant="secondary">Ver avance de obra</Button></Link></div></Card>}
      {d && sum && (<>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4"><Card className="p-4"><div className="eyebrow">Conformes</div><div className="font-heading text-2xl font-extrabold">{sum.conforme}<span className="text-sm text-muted"> de {sum.total}</span></div></Card><Card className="p-4"><div className="eyebrow">Observaciones</div><div className="font-heading text-2xl font-extrabold">{sum.observacion}</div></Card><Card className="p-4"><div className="eyebrow">Sin revisar</div><div className="font-heading text-2xl font-extrabold">{sum.noRevisado}</div></Card><Card className="p-4"><div className="eyebrow">Estado</div><div className="mt-1"><Badge tone={d.status === 'firmada' ? 'forest' : 'sand'}>{d.status.replace('_', ' ')}</Badge></div></Card></div>
        <div className="mb-4"><Segmented value={tab} onChange={setTab} options={[{ value: 'checklist', label: 'Checklist' }, { value: 'acta', label: 'Acta de entrega' }]} /></div>
        {tab === 'checklist' ? <div className="space-y-4"><ChecklistEditor unitId={s.unitId} /><SignPanel unitId={s.unitId} />{d.status === 'firmada' && <Notice tone="good" title="¡Entrega completada!">Ya puedes agendar tu mudanza y usar todo el edificio. <Link className="font-bold underline" to="/home/mudanza">Ir a mudanza</Link></Notice>}</div> : <ActaDocument unitId={s.unitId} />}
      </>)}
    </>
  );
}

// ───── Pasaporte digital ─────
export function Pasaporte() {
  const s = useSession();
  const index = useIndex();
  const extra = useApp((x) => x.documents);
  const [view, setView] = useState<PassportDoc | null>(null);
  const [kind, setKind] = useState('todos');
  const ctx: DocCtx | null = useMemo(() => {
    if (!s.unit || !s.type) return null;
    const buyer = index.buyerByUnit.get(s.unit.unitId);
    return { unit: s.unit, type: s.type, project: s.project, towerName: s.tower?.name ?? '', buyer, buyerName: buyer ? index.person.get(buyer.customerId)?.fullName : undefined, deliveredDate: s.unit.deliveredDate ?? (s.delivered ? extra.find((d) => d.kind === 'acta' && d.unitId === s.unit!.unitId)?.issuedAt.slice(0, 10) ?? null : null), extra };
  }, [s, index, extra]);
  if (!ctx) return <EmptyState title="Selecciona un apartamento" />;
  const docs = passportDocs(ctx).filter((d) => kind === 'todos' || d.kind === kind);
  const kinds = Array.from(new Set(passportDocs(ctx).map((d) => d.kind)));
  return (
    <>
      <PageHeader eyebrow="Complementaria · Expediente de por vida" title="Pasaporte digital" subtitle={`Apartamento ${s.unit!.number} · ${s.tower?.name}. Un expediente que acompaña a la propiedad. Todos los documentos son ficticios.`} />
      <div className="mb-4 flex flex-wrap gap-2"><button onClick={() => setKind('todos')} className={cx('rounded-full px-3.5 py-1.5 text-sm font-semibold', kind === 'todos' ? 'bg-forest text-ivory' : 'bg-forest/8')}>Todos</button>{kinds.map((k) => <button key={k} onClick={() => setKind(k)} className={cx('rounded-full px-3.5 py-1.5 text-sm font-semibold', kind === k ? 'bg-forest text-ivory' : 'bg-forest/8')}>{DOC_KINDS[k]}</button>)}</div>
      <Card className="divide-y divide-line">
        {docs.map((d) => (
          <div key={d.docId} className="flex items-center gap-4 px-4 py-3.5" data-doc={d.kind}>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sand-soft"><FileText size={20} /></span>
            <div className="min-w-0 flex-1"><b className="block text-sm">{d.title}</b><span className="text-[13px] text-muted">{DOC_KINDS[d.kind]} · {dateEs(d.issuedAt, { short: true })} · {d.summary}</span></div>
            <Button size="sm" variant="ghost" onClick={() => setView(d)} aria-label={`Ver ${d.title}`}><Eye size={15} /></Button>
            <Button size="sm" variant="secondary" onClick={() => { downloadText(`${d.docId.replace(/[:]/g, '_')}.txt`, renderDoc(d, ctx)); toast.ok('Documento descargado (demostración).'); }}><Download size={14} /><span className="hidden sm:inline"> Descargar</span></Button>
          </div>
        ))}
      </Card>
      <Modal open={!!view} onClose={() => setView(null)} wide title={view?.title ?? ''} footer={<Button variant="ghost" onClick={() => setView(null)}>Cerrar</Button>}>
        {view && <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{renderDoc(view, ctx)}</pre>}
      </Modal>
      <div className="mt-5"><Notice>El pasaporte conserva documentos actualizados para el rol autorizado y puede transferirse al cambiar de propietario.</Notice></div>
    </>
  );
}

// ───── Posventa y mantenimiento preventivo ─────
export function Posventa() {
  const s = useSession();
  const now = useNow();
  const today = now.slice(0, 10);
  const orders = useApp((x) => x.workOrders);
  const incidents = useApp((x) => x.incidents);
  const extra = useApp((x) => x.documents);
  const delivered = s.unit?.deliveredDate ?? extra.find((d) => d.kind === 'acta' && d.unitId === s.unitId)?.issuedAt.slice(0, 10) ?? null;
  const ws = delivered ? warrantyList(delivered) : [];
  const post = incidents.filter((i) => i.unitId === s.unitId && i.isWarranty);
  const hired = orders.filter((o) => o.unitId === s.unitId && o.status === 'cerrada').sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
  const maint = [
    { t: 'Revisión anual del calentador', every: 12, ref: hired.find((o) => o.serviceCode === 'MNT-CAL')?.closedAt?.slice(0, 10) ?? delivered },
    { t: 'Revisión preventiva general', every: 12, ref: hired.find((o) => o.serviceCode === 'MNT-GEN')?.closedAt?.slice(0, 10) ?? delivered },
    { t: 'Limpieza de sifones y drenajes', every: 6, ref: delivered },
    { t: 'Revisión de silicones y sellos', every: 6, ref: delivered },
  ].map((m) => { if (!m.ref) return { ...m, due: null as string | null }; const d = new Date(m.ref + 'T00:00:00'); d.setMonth(d.getMonth() + m.every); return { ...m, due: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }; });
  return (
    <>
      <PageHeader eyebrow="Complementaria · Posventa" title="Garantías y mantenimiento preventivo" subtitle="Un historial que cuida el valor de tu unidad, sin confundir la garantía de la desarrolladora con un servicio de ROOMI." />
      {!delivered ? <EmptyState icon={<ShieldCheck />} title="Tus garantías empiezan con la entrega" text="Al firmar el acta de entrega verás aquí cada garantía con su fecha de vigencia." /> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Section eyebrow="Caso cubierto por garantía" title="Garantías de la desarrolladora">
              <Card className="divide-y divide-line">{ws.map((w) => { const left = diffDays(w.until, today); return <div key={w.item} className="flex items-center gap-3 px-4 py-3" data-warranty={w.scope}><div className="min-w-0 flex-1"><b className="block text-sm">{w.item}</b><span className="text-xs text-muted">Hasta {dateEs(w.until)}</span></div><Badge tone={left < 0 ? 'neutral' : left < 120 ? 'sand' : 'sage'}>{left < 0 ? 'Vencida' : `${Math.round(left / 30)} meses`}</Badge></div>; })}</Card>
              <div className="mt-3 flex flex-wrap gap-2"><Link to="/home/incidentes"><Button>Reportar posventa</Button></Link><span className="self-center text-xs text-muted">Registra evidencia, se verifica la cobertura y se deriva al responsable.</span></div>
              {post.length > 0 && <p className="mt-3 text-sm"><b>{post.length}</b> reporte(s) de posventa en tu historial.</p>}
            </Section>
            <Notice title="Fuera de garantía">Si el caso no está cubierto, reserva un técnico en <Link className="font-bold underline" to="/services">ROOMI Services</Link>: cotiza, aprueba y ejecuta con garantía del trabajo.</Notice>
          </div>
          <div className="space-y-6">
            <Section eyebrow="Mantenimiento preventivo" title="No esperes a que algo falle"><Card className="divide-y divide-line">{maint.map((m) => { const left = m.due ? diffDays(m.due, today) : 999; return <div key={m.t} className="flex items-center gap-3 px-4 py-3"><BellRing size={16} className={left < 60 ? 'text-terracotta' : 'text-muted'} /><div className="min-w-0 flex-1"><b className="block text-sm">{m.t}</b><span className="text-xs text-muted">Próxima: {m.due ? dateEs(m.due) : '—'} · cada {m.every} meses</span></div><Link to="/services"><Button size="sm" variant="secondary"><CalendarClock size={13} /> Reservar</Button></Link></div>; })}</Card></Section>
            <Section eyebrow="Historial" title="Trabajos realizados"><Card className="divide-y divide-line">{hired.length === 0 && <p className="p-5 text-sm text-muted">Aún no hay trabajos cerrados.</p>}{hired.slice(0, 5).map((o) => <div key={o.workOrderId} className="px-4 py-3 text-sm"><b>{o.serviceCode}</b> · cerrado {dateEs(o.closedAt, { short: true })} · garantía hasta {dateEs(o.warrantyUntil, { short: true })}</div>)}</Card></Section>
          </div>
        </div>
      )}
    </>
  );
}
