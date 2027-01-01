import { createPortal } from 'react-dom';
import { useState } from 'react';
import { t } from './i18n';
import { Paperclip } from 'lucide-react';

const url = (id: number, student: number) => `/api/assignments/${id}/file/${student}`;

// Ouvrir un PDF dans l'application ou le télécharger
export function FileActions({ path, name, token, label }: { path: string; name: string; token: string; label?: string }) {
  const [view, setView] = useState('');
  const [msg, setMsg] = useState('');
  const load = async () => {
    setMsg('');
    const r = await fetch(path, { headers: { Authorization: 'Bearer ' + token } }).catch(() => null);
    if (!r?.ok) { setMsg(r?.status === 404 ? 'Aucun fichier' : 'Téléchargement impossible'); return ''; }
    return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'application/pdf' }));
  };
  const download = async () => {
    const url = await load();
    if (!url) return;
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const close = () => { URL.revokeObjectURL(view); setView(''); };
  return <span className="inline-flex flex-wrap items-center gap-3">
    {label && <span className="font-semibold">{label}</span>}
    <button type="button" className="link" onClick={async () => setView(await load())}>{t('Ouvrir')}</button>
    <button type="button" className="link" onClick={download}>{t('Télécharger')}</button>
    {msg && <span role="status" className="muted text-sm">{t(msg)}</span>}
    {view && createPortal(<div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[100] flex flex-col gap-2 bg-black/70 p-4">
      <button type="button" className="self-end rounded-xl bg-white px-4 py-2 font-semibold text-[#481329]" onClick={close}>{t('Fermer')}</button>
      <iframe title={name} src={view} className="w-full flex-1 rounded-xl bg-white" />
    </div>, document.body)}
  </span>;
}

export function PdfDownload({ id, student, token }: { id: number; student: number; token: string }) {
  return <FileActions path={url(id, student)} name={`devoir-${id}-${student}.pdf`} token={token} />;
}

export function SubjectFile({ id, token, edit }: { id: number; token: string; edit?: boolean }) {
  const [msg, setMsg] = useState('');
  const send = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setMsg('Le PDF doit faire moins de 5 Mo.');
    const r = await fetch(`/api/assignments/${id}/subject?name=${encodeURIComponent(file.name)}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/pdf' }, body: file }).catch(() => null);
    setMsg(r?.ok ? 'PDF envoyé' : 'Envoi impossible');
  };
  return <div className="flex flex-wrap items-center gap-3">
    <FileActions path={`/api/assignments/${id}/subject`} name={`sujet-${id}.pdf`} token={token} label={t('Sujet PDF')} />
    {edit && <label className="btn-soft cursor-pointer">{t('Joindre un PDF')}<input type="file" accept="application/pdf" className="sr-only" onChange={e => { send(e.target.files?.[0]); e.target.value = ''; }} /></label>}
    {msg && <span role="status" className="muted text-sm">{t(msg)}</span>}
  </div>;
}

export function PdfUpload({ id, token, done }: { id: number; token: string; done: () => void }) {
  const [msg, setMsg] = useState('');
  const send = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setMsg('Le PDF doit faire moins de 5 Mo.');
    setMsg('Envoi en cours');
    const r = await fetch(`/api/assignments/${id}/file?name=${encodeURIComponent(file.name)}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/pdf' }, body: file }).catch(() => null);
    setMsg(r?.ok ? 'PDF envoyé' : 'Envoi impossible');
    if (r?.ok) done();
  };
  return <div className="flex flex-wrap items-center gap-3">
    <label className="btn-soft cursor-pointer">{t('Joindre un PDF')}<input type="file" accept="application/pdf" className="sr-only" onChange={e => { send(e.target.files?.[0]); e.target.value = ''; }} /></label>
    {msg && <span role="status" className="muted text-sm">{t(msg)}</span>}
  </div>;
}

export function LessonFile({ id, token, edit }: { id: number; token: string; edit?: boolean }) {
  const [msg, setMsg] = useState('');
  const headers = { Authorization: 'Bearer ' + token };
  const send = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setMsg('Le PDF doit faire moins de 5 Mo.');
    const r = await fetch(`/api/lessons/${id}/file?name=${encodeURIComponent(file.name)}`, { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/pdf' }, body: file }).catch(() => null);
    setMsg(r?.ok ? 'PDF envoyé' : 'Envoi impossible');
  };
  return <span className="flex flex-wrap items-center gap-3">
    <FileActions path={`/api/lessons/${id}/file`} name={`support-${id}.pdf`} token={token} label={edit ? undefined : t('Support PDF')} />
    {edit && <label className="link"><Paperclip size={18} aria-label={t('Joindre')} /><input type="file" accept="application/pdf" className="sr-only" onChange={e => { send(e.target.files?.[0]); e.target.value = ''; }} /></label>}
    {msg && <span role="status" className="muted text-sm">{t(msg)}</span>}
  </span>;
}
