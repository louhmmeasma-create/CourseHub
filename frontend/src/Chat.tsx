import { FileActions } from './pdf';
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCheck, FileText, MessageCircle, Paperclip, Search, Send, Smile } from 'lucide-react';
import { t, lang } from './i18n';

type Api = (url: string, method?: string, body?: unknown) => Promise<any>;
const EMOJIS = ['😀', '😂', '😊', '😍', '🤔', '😅', '👍', '👏', '🙏', '🎉', '❤️', '🔥', '✅', '📚', '🎓', '💪'];
const tr = (fr: string, en: string, ar: string) => lang() === 'en' ? en : lang() === 'ar' ? ar : fr;

const auth = () => {
  const list = JSON.parse(localStorage.accounts ?? '[]');
  return { Authorization: 'Bearer ' + (list.find((a: any) => String(a.user.id) === localStorage.active) ?? list[0])?.token };
};
const blobOf = async (id: number) => {
  const r = await fetch('/api/chat/file/' + id, { headers: auth() });
  if (!r.ok) throw new Error('Téléchargement impossible');
  return r.blob();
};

// Fichier recu ou envoye : apercu pour les images, clic pour telecharger
function Attachment({ id, name }: { id: number; name: string }) {
  const [src, setSrc] = useState('');
  const image = /\.(png|jpe?g|gif|webp)$/i.test(name);
  useEffect(() => {
    if (!image) return;
    let url = '';
    blobOf(id).then(b => setSrc(url = URL.createObjectURL(b))).catch(() => {});
    return () => URL.revokeObjectURL(url);
  }, [id]);
  if (/\.pdf$/i.test(name)) return <span className="flex flex-col gap-1"><span className="break-all">{name}</span><FileActions path={'/api/chat/file/' + id} name={name} token={auth().Authorization.slice(7)} /></span>;
  const save = async () => {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await blobOf(id)); a.download = name; a.click();
      URL.revokeObjectURL(a.href);
    } catch { alert(t('Téléchargement impossible')); }
  };
  return (
    <button type="button" onClick={save} className="block cursor-pointer text-start">
      {src ? <img src={src} alt={name} className="max-h-60 rounded-xl" />
        : <span className="flex items-center gap-2 rounded-xl bg-black/10 px-3 py-2"><FileText size={24} className="shrink-0" /><span className="break-all underline">{name}</span></span>}
    </button>
  );
}

function Avatar({ name }: { name: string }) {
  return <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#A3244F] to-[#590D2B] text-lg font-bold uppercase text-white">{name[0]}</span>;
}

export default function Chat({ api, me }: { api: Api; me: number }) {
  const [people, setPeople] = useState<any[]>([]);
  const [peer, setPeer] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [find, setFind] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const current = useRef(0);

  const refresh = async () => {
    try {
      const id = current.current;
      if (id) { const m = await api('/chat/' + id); if (current.current === id) setRows(m); }
      setPeople(await api('/chat/contacts')); setError('');
    } catch (e: any) { setError(t(e.message)); }
  };
  useEffect(() => { refresh(); const timer = setInterval(refresh, 3000); return () => clearInterval(timer); }, []);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [rows.length, peer?.id]);

  const open = (p: any) => { current.current = p.id; setPeer(p); setRows([]); setText(''); setEmoji(false); refresh(); };
  const close = () => { current.current = 0; setPeer(null); };
  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try { await api('/chat/' + current.current, 'POST', { body }); setText(''); setEmoji(false); await refresh(); }
    catch (x: any) { setError(t(x.message)); }
    finally { setSending(false); }
  };
  const attach = async (file?: File) => {
    if (!file || sending) return;
    if (file.size > 5 * 1024 * 1024) return setError(tr('Le fichier doit faire moins de 5 Mo.', 'The file must be under 5 MB.', 'يجب أن يكون الملف أقل من 5 ميغابايت.'));
    setSending(true);
    try {
      const r = await fetch(`/api/chat/${current.current}/file?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/octet-stream' }, body: file });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'Envoi impossible');
      await refresh();
    } catch (x: any) { setError(t(x.message)); }
    finally { setSending(false); }
  };
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  const list = people.filter(p => p.name.toLowerCase().includes(find.toLowerCase()));

  return (
    <div className="space-y-3">
      <h2 className="font-editorial text-[22px] font-semibold">{t('Messages')}</h2>
      {error && <p role="alert" className="card">{error}</p>}
      <div className="flex h-[72vh] min-h-[420px] overflow-hidden rounded-2xl border border-[#E6E0DB] bg-white shadow-lg dark:border-white/10 dark:bg-[#1C171C]">
        <aside className={`${peer ? 'hidden md:flex' : 'flex'} w-full flex-col border-e border-[#EEE6EA] md:w-[320px] dark:border-white/10`}>
          <label className="m-3 flex items-center gap-2 rounded-full bg-[#F6F1F4] px-4 dark:bg-white/[0.06]">
            <Search size={17} className="opacity-60" />
            <input value={find} onChange={e => setFind(e.target.value)} placeholder={tr('Rechercher', 'Search', 'بحث')} aria-label={tr('Rechercher', 'Search', 'بحث')} className="!border-0 !bg-transparent !shadow-none" />
          </label>
          <div className="flex-1 overflow-y-auto">
            {!people.length && <p className="muted p-4 text-sm">{t('Aucun contact pour le moment.')}</p>}
            {list.map(p => (
              <button key={p.id} type="button" onClick={() => open(p)} className={`flex w-full cursor-pointer items-center gap-3 px-3 py-3 text-start transition-colors hover:bg-[#FAF5F7] dark:hover:bg-white/[0.04] ${peer?.id === p.id ? 'bg-[#F6E8EF] dark:bg-[#381E2C]' : ''}`}>
                <Avatar name={p.name} />
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2"><b className="truncate">{p.name}</b><span className="text-xs opacity-60">{p.time}</span></span>
                  <span className="flex items-center justify-between gap-2">
                    <span dir="auto" className={`truncate text-sm ${p.unread > 0 ? 'font-semibold' : 'opacity-60'}`}>{p.last ? (p.lastFrom === me ? tr('Vous : ', 'You: ', 'أنت: ') : '') + p.last : ''}</span>
                    {p.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#A3244F] px-1.5 text-xs font-bold text-white">{p.unread}</span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className={`${peer ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
          {!peer ? (
            <div className="m-auto space-y-3 p-6 text-center">
              <MessageCircle size={52} className="mx-auto text-[#A3244F]" />
              <p className="muted">{t('Choisissez une conversation.')}</p>
            </div>
          ) : <>
            <header className="flex items-center gap-3 border-b border-[#EEE6EA] px-4 py-2.5 dark:border-white/10">
              <button type="button" onClick={close} className="cursor-pointer md:hidden" aria-label={tr('Retour', 'Back', 'رجوع')}><ArrowLeft className="rtl:rotate-180" /></button>
              <Avatar name={peer.name} />
              <b>{peer.name}</b>
            </header>
            <div ref={box} className="flex-1 space-y-1 overflow-y-auto bg-[#F5EEF1] px-4 py-3 [background-image:radial-gradient(rgba(89,13,43,0.08)_1px,transparent_1px)] [background-size:18px_18px] dark:bg-[#151015]">
              {rows.map((m, i) => {
                const mine = m.from === me, first = rows[i - 1]?.from !== m.from || rows[i - 1]?.day !== m.day;
                return (
                  <div key={m.id}>
                    {rows[i - 1]?.day !== m.day && <p className="my-3 text-center"><span className="rounded-lg bg-white px-3 py-1 text-xs shadow-sm dark:bg-[#2A222A]">{m.day}</span></p>}
                    <div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${first ? 'pt-2' : ''}`}>
                      <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 shadow-sm ${mine ? 'bg-[#6D0F2E] text-white' : 'bg-white text-[#241F25] dark:bg-[#2A222A] dark:text-[#F6F1F4]'} ${first ? (mine ? 'rounded-se-sm' : 'rounded-ss-sm') : ''}`}>
                        {m.file ? <Attachment id={m.id} name={m.file} /> : <span dir="auto" className="block whitespace-pre-wrap break-words">{m.body}</span>}
                        <span className="flex items-center justify-end gap-1 text-[11px] opacity-70">{m.time}{mine && (m.read ? <CheckCheck size={15} className="text-[#7DD3FC]" /> : <Check size={15} />)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {emoji && <div className="flex flex-wrap gap-1 border-t border-[#EEE6EA] p-2 dark:border-white/10">
              {EMOJIS.map(x => <button key={x} type="button" className="cursor-pointer rounded-lg p-1 text-2xl hover:bg-[#F6E8EF]" onClick={() => setText(v => v + x)}>{x}</button>)}
            </div>}
            <form onSubmit={send} className="flex items-end gap-2 border-t border-[#EEE6EA] p-3 dark:border-white/10">
              <button type="button" onClick={() => setEmoji(!emoji)} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-[#F6E8EF] dark:hover:bg-white/10" aria-label="Emoji"><Smile /></button>
              <label className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-[#F6E8EF] dark:hover:bg-white/10" title={tr('Joindre un fichier', 'Attach a file', 'إرفاق ملف')}>
                <Paperclip />
                <input type="file" className="sr-only" aria-label={tr('Joindre un fichier', 'Attach a file', 'إرفاق ملف')} accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip"
                  onChange={e => { attach(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <textarea rows={1} dir="auto" value={text} onChange={e => setText(e.target.value)} onKeyDown={key} maxLength={1000} placeholder={t('Écrire un message')} aria-label={t('Écrire un message')}
                className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl bg-[#F6F1F4] px-4 py-2.5 outline-none [field-sizing:content] focus:ring-2 focus:ring-[#A3244F] dark:bg-white/[0.06]" />
              <button type="submit" disabled={!text.trim() || sending} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[#6D0F2E] text-white disabled:opacity-40" aria-label={t('Envoyer')}><Send size={19} className="rtl:-scale-x-100" /></button>
            </form>
          </>}
        </section>
      </div>
    </div>
  );
}
