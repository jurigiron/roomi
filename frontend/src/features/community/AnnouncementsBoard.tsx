import { useMemo, useState } from 'react';
import { Archive, CalendarClock, CircleCheck, Droplets, FileText, Hammer, Megaphone, PartyPopper, Pencil, Plus, Users, type LucideIcon } from 'lucide-react';
import { Badge, Button, Card, Checkbox, EmptyState, Field, Input, Modal, Segmented, Select, Textarea, cx, report } from '@/components/ui';
import { dateTimeEs, relativeTime } from '@/domain/format';
import { can } from '@/domain/roles';
import type { Announcement, AnnouncementType } from '@/domain/types';
import { NONE } from '@/lib/stable';
import { useApp } from '@/stores/appStore';
import { useNow, useSession } from '@/stores/hooks';

export const ANN_TYPES: Record<AnnouncementType, { label: string; icon: LucideIcon }> = {
  mantenimiento: { label: 'Mantenimiento', icon: Hammer }, corte_servicio: { label: 'Corte de servicio', icon: Droplets }, reunion: { label: 'Reunión', icon: Users },
  evento: { label: 'Evento', icon: PartyPopper }, asamblea: { label: 'Asamblea', icon: Megaphone }, reglamento: { label: 'Reglamento', icon: FileText },
};

export function AnnouncementsBoard({ admin }: { admin?: boolean }) {
  const s = useSession();
  const now = useNow();
  const all = useApp((x) => x.announcements);
  const reads = useApp((x) => x.announcementReads[s.actor.key] ?? NONE);
  const markRead = useApp((x) => x.markAnnouncementRead);
  const save = useApp((x) => x.saveAnnouncement);
  const archive = useApp((x) => x.archiveAnnouncement);
  const [tab, setTab] = useState<'todos' | 'sinleer' | 'programados' | 'borradores'>('todos');
  const [edit, setEdit] = useState<Partial<Announcement> | null>(null);
  const [when, setWhen] = useState('');
  const canManage = can(s.roleId, 'announce.manage') && !!admin;
  const mine = useMemo(() => all.filter((a) => a.projectId === s.projectId && a.status !== 'archivado'), [all, s.projectId]);
  const list = useMemo(() => {
    const visible = canManage ? mine : mine.filter((a) => a.status === 'publicado' && a.publishAt <= now);
    const f = tab === 'sinleer' ? visible.filter((a) => a.status === 'publicado' && !reads.includes(a.announcementId)) : tab === 'programados' ? visible.filter((a) => a.status === 'programado') : tab === 'borradores' ? visible.filter((a) => a.status === 'borrador') : visible;
    return [...f].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishAt.localeCompare(a.publishAt));
  }, [mine, tab, canManage, now, reads]);
  const unread = mine.filter((a) => a.status === 'publicado' && a.publishAt <= now && !reads.includes(a.announcementId)).length;
  const submit = (mode: 'borrador' | 'publicar' | 'programar') => {
    const r = save({ ...edit!, title: edit!.title ?? '', body: edit!.body ?? '', type: edit!.type ?? 'mantenimiento' }, mode, when ? `${when}:00` : undefined);
    if (report(r, mode === 'publicar' ? 'Anuncio publicado.' : mode === 'programar' ? 'Anuncio programado.' : 'Borrador guardado.')) { setEdit(null); setWhen(''); }
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={setTab} options={canManage
          ? [{ value: 'todos', label: 'Todos', count: mine.length }, { value: 'programados', label: 'Programados', count: mine.filter((a) => a.status === 'programado').length }, { value: 'borradores', label: 'Borradores', count: mine.filter((a) => a.status === 'borrador').length }]
          : [{ value: 'todos', label: 'Todos' }, { value: 'sinleer', label: 'Sin leer', count: unread }]} />
        {canManage && <Button onClick={() => setEdit({ type: 'mantenimiento', title: '', body: '' })} data-testid="new-announcement"><Plus size={16} /> Nuevo anuncio</Button>}
      </div>
      {list.length === 0 && <EmptyState icon={<Megaphone />} title="Sin anuncios en esta vista" text="Los comunicados oficiales de administración aparecerán aquí." />}
      <ul className="space-y-3">
        {list.map((a) => {
          const T = ANN_TYPES[a.type]; const read = reads.includes(a.announcementId);
          return (
            <li key={a.announcementId}>
              <Card className={cx('flex gap-4 p-4 sm:p-5', !read && a.status === 'publicado' && !canManage && 'border-l-4 border-l-terracotta')} data-announcement={a.announcementId}>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sand-soft"><T.icon size={20} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><Badge tone="neutral">{T.label}</Badge>{a.pinned && <Badge tone="sand">Fijado</Badge>}{a.status !== 'publicado' && <Badge tone={a.status === 'programado' ? 'sage' : 'outline'}>{a.status === 'programado' ? `Programado · ${dateTimeEs(a.publishAt)}` : 'Borrador'}</Badge>}{!canManage && !read && a.status === 'publicado' && <Badge tone="terracotta">Nuevo</Badge>}</div>
                  <h3 className="font-heading mt-1.5 text-lg font-bold leading-snug">{a.title}</h3>
                  <p className="mt-1 text-sm text-forest/85">{a.body}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted"><span>{a.author} · {relativeTime(a.publishAt, now)}</span>
                    {!canManage && (read ? <span className="flex items-center gap-1 font-semibold text-sage-ink"><CircleCheck size={14} />Leído</span> : <Button size="sm" variant="secondary" onClick={() => markRead(a.announcementId)} data-testid="mark-read">Marcar como leído</Button>)}
                    {canManage && <><Button size="sm" variant="secondary" onClick={() => { setEdit(a); setWhen(''); }}><Pencil size={13} /> Editar</Button><Button size="sm" variant="ghost" onClick={() => archive(a.announcementId)}><Archive size={13} /> Archivar</Button></>}</div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <Modal open={!!edit} onClose={() => setEdit(null)} wide title={edit?.announcementId ? 'Editar anuncio' : 'Nuevo anuncio'}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button><Button variant="secondary" onClick={() => submit('borrador')}>Guardar borrador</Button><Button variant="secondary" disabled={!when} onClick={() => submit('programar')}><CalendarClock size={15} /> Programar</Button><Button onClick={() => submit('publicar')} data-testid="publish-announcement">Publicar ahora</Button></>}>
        {edit && <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Tipo"><Select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as AnnouncementType })}>{Object.entries(ANN_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field><Field label="Programar para" hint="Opcional, solo para «Programar»"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field></div>
          <Field label="Título"><Input value={edit.title ?? ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} data-testid="ann-title" /></Field>
          <Field label="Mensaje"><Textarea rows={5} value={edit.body ?? ''} onChange={(e) => setEdit({ ...edit, body: e.target.value })} data-testid="ann-body" /></Field>
          <Checkbox checked={!!edit.pinned} onChange={(v) => setEdit({ ...edit, pinned: v })} label="Fijar al inicio" />
        </div>}
      </Modal>
    </div>
  );
}
