import { useMemo, useState } from 'react';
import { Camera, Flag, Heart, MessageCircle, Plus } from 'lucide-react';
import { Illustration, MOTIFS } from '@/components/svg';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Notice, PageHeader, Segmented, Select, Textarea, cx, report, type Tone } from '@/components/ui';
import { gtq, relativeTime } from '@/domain/format';
import { can } from '@/domain/roles';
import type { Listing } from '@/domain/types';
import { NONE } from '@/lib/stable';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

const CATS = ['Todas', 'Muebles', 'Hogar', 'Electrodomésticos', 'Iluminación', 'Decoración', 'Infantil', 'Deportes', 'Donación'];
const STATUS_TONE: Record<Listing['status'], Tone> = { disponible: 'sage', reservado: 'sand', vendido: 'neutral', retirado: 'outline' };
const MOTIF_LABEL: Record<string, string> = { sofa: 'Sofá', mesa: 'Mesa', cama: 'Cama', escritorio: 'Escritorio', librero: 'Librero', silla: 'Silla', lampara: 'Lámpara', refri: 'Refrigeradora', micro: 'Microondas', tv: 'Televisión', cortina: 'Cortinas', espejo: 'Espejo', cajas: 'Cajas', bici: 'Bicicleta', cuna: 'Cuna' };

export default function Vecinos() {
  const s = useSession();
  const index = useIndex();
  const now = useNow();
  const all = useApp((x) => x.listings);
  const favs = useApp((x) => x.listingFavorites[s.actor.key] ?? NONE);
  const toggleFav = useApp((x) => x.toggleListingFavorite);
  const create = useApp((x) => x.createListing);
  const setStatus = useApp((x) => x.setListingStatus);
  const reportL = useApp((x) => x.reportListing);
  const contact = useApp((x) => x.contactSeller);
  const resolve = useApp((x) => x.resolveListingReport);
  const people = useApp((x) => x.residents);
  const [cat, setCat] = useState('Todas');
  const [view, setView] = useState<'todos' | 'mios' | 'favoritos' | 'moderacion'>('todos');
  const [form, setForm] = useState(false);
  const [f, setF] = useState({ title: '', description: '', category: 'Muebles', priceGtq: 0, condition: 'Buen estado', motif: 'mesa' });
  const [contactFor, setContactFor] = useState<Listing | null>(null);
  const [reportFor, setReportFor] = useState<Listing | null>(null);
  const [msg, setMsg] = useState('');
  const canCreate = can(s.roleId, 'listing.create') && s.delivered;
  const moderator = can(s.roleId, 'listing.moderate');
  const mineUnit = s.unitId;
  const list = useMemo(() => all.filter((l) => l.projectId === s.projectId).filter((l) => view === 'mios' ? l.unitId === mineUnit : view === 'favoritos' ? favs.includes(l.listingId) : view === 'moderacion' ? (l.reports ?? []).some((r) => !r.resolved) : l.status !== 'retirado').filter((l) => cat === 'Todas' || l.category === cat), [all, s.projectId, view, cat, favs, mineUnit]);
  const sellerName = (l: Listing) => { const r = people.find((x) => x.residentId === l.sellerResidentId); return r ? `Apto. ${index.unit.get(r.unitId)?.number}` : 'Vecino'; };

  if (!canCreate && !moderator && s.roleId !== 'superadmin') return <><PageHeader eyebrow="ROOMI Market · Función 07" title="Entre vecinos" /><EmptyState title="Exclusivo para residentes verificados" text="El marketplace interno está disponible para propietarios e inquilinos del mismo proyecto, una vez entregada su unidad." /></>;
  return (
    <>
      <PageHeader eyebrow="ROOMI Market · Función 07" title="Entre vecinos" subtitle={`${s.project.name} · solo residentes. Publica, explora y acuerda directamente con tus vecinos. Separado de los anuncios y del chat administrativo.`}
        actions={<Button disabled={!canCreate} onClick={() => setForm(true)} data-testid="new-listing"><Plus size={16} /> Publicar artículo</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={view} onChange={setView} options={[{ value: 'todos', label: 'Explorar' }, { value: 'mios', label: 'Mis publicaciones' }, { value: 'favoritos', label: 'Favoritos', count: favs.length }, ...(moderator ? [{ value: 'moderacion' as const, label: 'Reportes', count: all.filter((l) => l.projectId === s.projectId && (l.reports ?? []).some((r) => !r.resolved)).length }] : [])]} />
        <Select className="!w-44" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoría">{CATS.map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      {list.length === 0 ? <EmptyState title="Sin publicaciones" text="Sé el primero en publicar un artículo para tus vecinos." /> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" data-testid="listings">
          {list.map((l) => {
            const own = l.unitId === mineUnit; const fav = favs.includes(l.listingId);
            return (
              <article key={l.listingId} className={cx('relative flex flex-col overflow-hidden rounded-2xl border border-line bg-paper', l.status === 'vendido' && 'opacity-70')} data-listing={l.listingId} data-status={l.status}>
                <Illustration motif={l.motif} tone="sage" className="aspect-[4/3] w-full" />
                <button type="button" aria-label={fav ? 'Quitar de favoritos' : 'Guardar en favoritos'} aria-pressed={fav} onClick={() => toggleFav(l.listingId)} className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-ivory/90"><Heart size={15} className={fav ? 'fill-terracotta text-terracotta' : ''} /></button>
                <div className="flex flex-1 flex-col gap-1.5 p-3">
                  <div className="flex items-center gap-1.5"><Badge tone={STATUS_TONE[l.status]}>{l.status}</Badge><span className="truncate text-[11px] text-muted">{l.category}</span></div>
                  <b className="font-heading text-[15px] leading-snug">{l.title}</b>
                  <div className="font-heading text-lg font-extrabold num">{l.priceGtq === 0 ? 'Donación' : gtq(l.priceGtq)}</div>
                  <div className="text-xs text-muted">{l.condition} · {sellerName(l)} · {relativeTime(l.createdAt, now)}</div>
                  {view === 'moderacion' ? <div className="mt-auto space-y-1.5 pt-2">{(l.reports ?? []).filter((r) => !r.resolved).map((r, i) => <p key={i} className="rounded-lg bg-terracotta-soft p-2 text-xs"><b>{r.by}:</b> {r.reason}</p>)}<div className="flex gap-1.5"><Button size="sm" variant="secondary" onClick={() => resolve(l.listingId, false)}>Descartar</Button><Button size="sm" variant="danger" onClick={() => resolve(l.listingId, true)}>Retirar</Button></div></div> : own ? (
                    <div className="mt-auto flex flex-wrap gap-1 pt-2">{(['disponible', 'reservado', 'vendido', 'retirado'] as const).map((st) => <button key={st} type="button" onClick={() => setStatus(l.listingId, st)} aria-pressed={l.status === st} className={cx('rounded-full px-2.5 py-1 text-[11px] font-bold capitalize', l.status === st ? 'bg-forest text-ivory' : 'bg-forest/8')}>{st}</button>)}</div>
                  ) : (
                    <div className="mt-auto flex gap-1.5 pt-2"><Button size="sm" className="flex-1" disabled={l.status !== 'disponible' || !canCreate} onClick={() => { setContactFor(l); setMsg(`Hola, me interesa «${l.title}». ¿Sigue disponible?`); }}><MessageCircle size={14} /> Contactar</Button><button type="button" aria-label="Reportar publicación" onClick={() => { setReportFor(l); setMsg(''); }} className="rounded-full p-2 hover:bg-forest/8"><Flag size={15} /></button></div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <div className="mt-6"><Notice title="Intercambio de cercanía">El contacto es ficticio y queda registrado en este navegador. Pago directo entre las partes, sin custodia de ROOMI. Administración modera los reportes. MVP gratuito.</Notice></div>

      <Modal open={form} onClose={() => setForm(false)} title="Publicar un artículo" footer={<><Button variant="ghost" onClick={() => setForm(false)}>Cancelar</Button><Button onClick={() => { if (report(create(f), 'Publicación creada.')) { setForm(false); setF({ ...f, title: '', description: '', priceGtq: 0 }); setView('mios'); } }} data-testid="submit-listing">Publicar</Button></>}>
        <div className="space-y-3">
          <Field label="Título"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ej. Escritorio de pino" data-testid="listing-title" /></Field>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Categoría"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.slice(1).map((c) => <option key={c}>{c}</option>)}</Select></Field><Field label="Precio (Q) · 0 = donación"><Input type="number" min={0} value={f.priceGtq} onChange={(e) => setF({ ...f, priceGtq: Number(e.target.value) })} data-testid="listing-price" /></Field></div>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Estado del artículo"><Select value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })}>{['Nuevo', 'Buen estado', 'Usado'].map((c) => <option key={c}>{c}</option>)}</Select></Field><Field label="Fotografía (ilustración)"><Select value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })}>{MOTIFS.map((m) => <option key={m} value={m}>{MOTIF_LABEL[m] ?? m}</option>)}</Select></Field></div>
          <Illustration motif={f.motif} tone="sage" className="h-28 w-full rounded-xl" /><p className="flex items-center gap-1.5 text-xs text-muted"><Camera size={12} />En producción subirías fotos reales; aquí se usan ilustraciones locales.</p>
          <Field label="Descripción"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        </div>
      </Modal>
      <Modal open={!!contactFor} onClose={() => setContactFor(null)} title={`Contactar a ${contactFor ? sellerName(contactFor) : ''}`} footer={<><Button variant="ghost" onClick={() => setContactFor(null)}>Cancelar</Button><Button onClick={() => { if (report(contact(contactFor!.listingId, msg), 'Mensaje enviado (simulado).')) setContactFor(null); }}>Enviar mensaje</Button></>}>
        <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} aria-label="Mensaje" />
      </Modal>
      <Modal open={!!reportFor} onClose={() => setReportFor(null)} title="Reportar publicación" footer={<><Button variant="ghost" onClick={() => setReportFor(null)}>Cancelar</Button><Button variant="danger" onClick={() => { if (report(reportL(reportFor!.listingId, msg), 'Reporte enviado a administración.')) setReportFor(null); }} data-testid="submit-report">Enviar reporte</Button></>}>
        <Field label="Motivo"><Textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Precio engañoso, artículo prohibido, contenido inapropiado…" data-testid="report-reason" /></Field>
      </Modal>
    </>
  );
}
