import { useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, MessageSquare, Search, Send, Undo2, Users } from 'lucide-react';
import { Avatar, Button, Card, Input, Notice, cx, report } from '@/components/ui';
import { dateEs, dateTimeEs, timeEs } from '@/domain/format';
import { can } from '@/domain/roles';
import { unitLabel } from '@/domain/session';
import { useApp } from '@/stores/appStore';
import { useIndex, useSession } from '@/stores/hooks';

export function ChatBoard({ admin }: { admin?: boolean }) {
  const s = useSession();
  const index = useIndex();
  const chat = useApp((x) => x.chat);
  const send = useApp((x) => x.sendChat);
  const moderate = useApp((x) => x.moderateMessage);
  const restore = useApp((x) => x.restoreMessage);
  const canModerate = can(s.roleId, 'chat.moderate') && !!admin;
  const general = `general:${s.projectId}`;
  const channels = useMemo(() => {
    const ids = new Set<string>([general]);
    if (!admin && s.unitId) ids.add(`unit:${s.unitId}`);
    if (admin) chat.filter((m) => m.projectId === s.projectId && m.channelId.startsWith('unit:')).forEach((m) => ids.add(m.channelId));
    return Array.from(ids);
  }, [chat, general, s.unitId, s.projectId, admin]);
  const [ch, setCh] = useState(general);
  const [q, setQ] = useState('');
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const current = channels.includes(ch) ? ch : general;
  const msgs = useMemo(() => chat.filter((m) => m.projectId === s.projectId && m.channelId === current).filter((m) => !q || m.body.toLowerCase().includes(q.toLowerCase()) || m.senderName.toLowerCase().includes(q.toLowerCase())), [chat, s.projectId, current, q]);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end' }); }, [msgs.length, current]);
  const name = (id: string) => (id === general ? 'Canal del edificio' : `Apto. ${index.unit.get(id.replace('unit:', ''))?.number} · conversación directa`);
  const searchAll = q ? chat.filter((m) => m.projectId === s.projectId && m.body.toLowerCase().includes(q.toLowerCase())).length : 0;
  const canWrite = admin ? canModerate || s.roleId === 'administracion' : can(s.roleId, 'chat.resident') && s.delivered;

  return (
    <div className="grid min-h-[34rem] gap-4 md:grid-cols-[16rem_minmax(0,1fr)]">
      <Card className="h-fit p-2 md:sticky md:top-20">
        <div className="eyebrow px-2 py-2">Conversaciones</div>
        <ul>{channels.map((c) => <li key={c}><button type="button" onClick={() => setCh(c)} aria-pressed={c === current} className={cx('flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm', c === current ? 'bg-forest text-ivory' : 'hover:bg-forest/6')}>{c === general ? <Users size={16} /> : <MessageSquare size={16} />}<span className="truncate font-semibold">{name(c)}</span></button></li>)}</ul>
        <div className="p-2"><label className="relative block"><Search size={14} className="absolute left-3 top-3 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar mensajes" className="!pl-8" aria-label="Buscar mensajes" /></label>{q && <p className="mt-1 text-xs text-muted">{searchAll} coincidencias en el proyecto</p>}</div>
      </Card>
      <Card className="flex min-h-[30rem] flex-col">
        <header className="flex items-center justify-between border-b border-line px-5 py-3"><div><b className="font-heading">{name(current)}</b><div className="text-xs text-muted">{current === general ? 'Residentes y administración · convivencia' : 'Canal privado con administración'}</div></div>{canModerate && <span className="text-xs font-semibold text-terracotta-ink">Modo moderación</span>}</header>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 scroll-thin" style={{ maxHeight: '28rem' }} aria-live="polite" data-testid="chat-messages">
          {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted">{q ? 'Sin coincidencias.' : 'Aún no hay mensajes. Escribe el primero.'}</p>}
          {msgs.map((m, i) => {
            const mine = m.senderType === 'admin' ? !!admin : m.senderId === s.actor.residentId;
            const newDay = i === 0 || msgs[i - 1].sentAt.slice(0, 10) !== m.sentAt.slice(0, 10);
            return (
              <div key={m.messageId}>
                {newDay && <div className="my-2 text-center text-[11px] font-bold uppercase tracking-wider text-muted">{dateEs(m.sentAt, { weekday: true, short: true })}</div>}
                <div className={cx('flex items-end gap-2', mine && 'flex-row-reverse')}>
                  <Avatar name={m.senderName} size={30} tone={m.senderType === 'admin' ? 'forest' : 'sage'} />
                  <div className={cx('max-w-[78%] rounded-2xl px-3.5 py-2', mine ? 'bg-forest text-ivory' : 'bg-ivory-deep')} data-message={m.messageId}>
                    <div className={cx('text-[11px] font-bold', mine ? 'text-ivory/70' : 'text-muted')}>{m.senderName}{m.senderType === 'admin' && ' · Administración'}</div>
                    {m.moderated && !canModerate ? <p className="text-sm italic opacity-70">Mensaje retirado por moderación.</p> : <p className="text-sm">{m.body}</p>}
                    {m.moderated && canModerate && <p className="mt-1 text-[11px] font-semibold text-terracotta-ink">Retirado: {m.moderationNote}</p>}
                    <div className={cx('mt-0.5 flex items-center justify-end gap-2 text-[10px]', mine ? 'text-ivory/60' : 'text-muted')}>{timeEs(m.sentAt)}
                      {canModerate && (m.moderated ? <button aria-label="Restaurar mensaje" onClick={() => restore(m.messageId)}><Undo2 size={12} /></button> : m.senderType !== 'admin' && <button aria-label="Moderar mensaje" onClick={() => moderate(m.messageId, 'Contenido fuera de las reglas de convivencia')} data-testid="moderate"><EyeOff size={12} /></button>)}</div>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
        <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); if (report(send(current, text))) setText(''); }}>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={canWrite ? 'Escribe un mensaje…' : 'Tu rol no puede escribir en este canal'} disabled={!canWrite} aria-label="Mensaje" data-testid="chat-input" />
          <Button type="submit" disabled={!canWrite || !text.trim()} aria-label="Enviar"><Send size={16} /></Button>
        </form>
      </Card>
      <div className="md:col-span-2"><Notice>Chat simulado: los mensajes se guardan en este navegador y se conservan al cambiar de rol. No hay comunicación real entre dispositivos. El chat administrativo está separado del marketplace entre vecinos. Última actividad: {chat.length ? dateTimeEs(chat[chat.length - 1].sentAt) : '—'}. {unitLabel(s.unitId, index) === '—' ? '' : ''}</Notice></div>
    </div>
  );
}
