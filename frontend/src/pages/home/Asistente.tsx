import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles } from 'lucide-react';
import { Isotipo } from '@/components/brand';
import { Badge, Button, Input, Notice, cx } from '@/components/ui';
import { SUGGESTIONS } from '@/domain/assistant';
import { NONE } from '@/lib/stable';
import { useApp } from '@/stores/appStore';
import { useSession } from '@/stores/hooks';

export default function Asistente() {
  const s = useSession();
  const msgs = useApp((x) => x.assistant[s.actor.key] ?? NONE);
  const ask = useApp((x) => x.askAssistant);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }); }, [msgs.length]);
  const send = (t: string) => { if (t.trim()) { ask(t.trim()); setText(''); } };
  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <header className="mb-4 flex items-center gap-4"><span className="flex size-14 items-center justify-center rounded-2xl bg-forest"><Isotipo variant="Inverso" size={26} /></span><div><div className="eyebrow">Complementaria · Asistente</div><h1 className="text-[28px] font-extrabold leading-tight">Asistente ROOMI</h1></div><Badge tone="sand" className="ml-auto">Simulado</Badge></header>
      <Notice>Responde con reglas sobre los datos ficticios de tu apartamento ({s.unit ? `Apto. ${s.unit.number}` : s.project.name}). No se conecta a servicios externos de inteligencia artificial.</Notice>
      <div className="my-5 min-h-[18rem] space-y-4" aria-live="polite" data-testid="assistant-thread">
        {msgs.length === 0 && (
          <div className="rounded-3xl bg-sand-soft p-6"><div className="flex items-center gap-2 font-heading text-lg font-bold"><Sparkles size={18} />¿En qué te ayudo?</div><p className="mt-1 text-sm text-muted">Pregúntame por tu enganche, garantías, productos compatibles, amenidades o parqueos.</p></div>
        )}
        {msgs.map((m) => (
          <div key={m.id} className={cx('flex', m.from === 'user' && 'justify-end')}>
            <div className={cx('max-w-[88%] rounded-3xl px-4 py-3 text-[15px]', m.from === 'user' ? 'rounded-br-md bg-forest text-ivory' : 'rounded-bl-md bg-paper border border-line')}>
              <p className="whitespace-pre-line">{m.text}</p>
              {m.sources && m.sources.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{m.sources.map((x) => <Badge key={x} tone="outline">{x}</Badge>)}</div>}
              {m.link && <Link to={m.link.to}><Button size="sm" variant="secondary" className="mt-3">{m.link.label}</Button></Link>}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 scroll-thin sm:mx-0 sm:flex-wrap sm:px-0">{SUGGESTIONS.map((q) => <button key={q} type="button" onClick={() => send(q)} className="shrink-0 rounded-full border border-forest/25 bg-paper px-3.5 py-2 text-[13px] font-semibold hover:bg-forest/5">{q}</button>)}</div>
      <form className="sticky bottom-20 flex gap-2 md:bottom-4" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe tu pregunta…" aria-label="Pregunta al asistente" className="!h-12 !rounded-full !px-5" data-testid="assistant-input" />
        <Button type="submit" size="lg" aria-label="Enviar" disabled={!text.trim()}><Send size={18} /></Button>
      </form>
    </div>
  );
}
