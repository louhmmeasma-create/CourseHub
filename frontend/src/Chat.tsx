import { FormEvent, useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { t } from './i18n';

type Api = (url: string, method?: string, body?: unknown) => Promise<any>;

export default function Chat({ api, me }: { api: Api; me: number }) {
  const [people, setPeople] = useState<any[]>([]);
  const [peer, setPeer] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const current = useRef<number>(0);

  const refresh = async () => {
    try {
      const id = current.current;
      if (id) { const m = await api('/chat/' + id); if (current.current === id) setRows(m); }
      setPeople(await api('/chat/contacts')); setError('');
    } catch (e: any) { setError(t(e.message)); }
  };
  useEffect(() => { refresh(); const timer = setInterval(refresh, 3000); return () => clearInterval(timer); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [rows.length]);

  const open = (p: any) => { current.current = p.id; setPeer(p); setRows([]); refresh(); };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    try { await api('/chat/' + current.current, 'POST', { body }); setText(''); await refresh(); } catch (x: any) { setError(t(x.message)); }
  };

  return (
    <div className="space-y-4">
      <h2 className="font-editorial text-[22px] font-semibold">{t('Messages')}</h2>
      {error && <p role="alert" className="card">{error}</p>}
      <div className="grid gap-4 md:grid-cols-[260px_1fr]">
        <div className="card space-y-1 self-start">
          {!people.length && <p className="muted text-sm">{t('Aucun contact pour le moment.')}</p>}
          {people.map(p => (
            <button key={p.id} type="button" onClick={() => open(p)} className={`flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-start ${peer?.id === p.id ? 'bg-[#F6E8EF] dark:bg-[#381E2C]' : ''}`}>
              <span className="grid size-9 place-items-center rounded-full bg-[#590D2B] font-bold text-white">{p.name[0]}</span>
              <span className="flex-1 truncate">{p.name}</span>
              {p.unread > 0 && <span className="rounded-full bg-[#A3244F] px-2 text-xs text-white">{p.unread}</span>}
            </button>
          ))}
        </div>
        <div className="card flex h-[60vh] flex-col gap-3">
          {!peer ? <p className="muted m-auto">{t('Choisissez une conversation.')}</p> : <>
            <b>{peer.name}</b>
            <div className="flex-1 space-y-2 overflow-y-auto">
              {rows.map(m => (
                <div key={m.id} className={`flex ${m.from === me ? 'justify-end' : 'justify-start'}`}>
                  <div dir="auto" className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 ${m.from === me ? 'bg-[#590D2B] text-white' : 'bg-[#F1EDE6] dark:bg-white/10'}`}>
                    {m.body}<div className="text-[11px] opacity-70">{m.at}</div>
                  </div>
                </div>
              ))}
              <div ref={end} />
            </div>
            <form onSubmit={send} className="flex gap-2">
              <input value={text} onChange={e => setText(e.target.value)} maxLength={1000} placeholder={t('Écrire un message')} aria-label={t('Écrire un message')} />
              <button type="submit" className="btn" aria-label={t('Envoyer')}><Send size={18} /></button>
            </form>
          </>}
        </div>
      </div>
    </div>
  );
}
