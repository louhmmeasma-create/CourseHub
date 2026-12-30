import { useState } from 'react';
import { t } from './i18n';
import { FileText, Paperclip } from 'lucide-react';

const url = (id: number, student: number) => `/api/assignments/${id}/file/${student}`;

export function PdfDownload({ id, student, token }: { id: number; student: number; token: string }) {
  const [msg, setMsg] = useState('');
  const get = async () => {
    setMsg('');
    const r = await fetch(url(id, student), { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) return setMsg(r.status === 404 ? 'Aucun fichier' : 'Téléchargement impossible');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await r.blob()); a.download = `devoir-${id}-${student}.pdf`; a.click();
    URL.revokeObjectURL(a.href);
  };
  return <span className="inline-flex flex-wrap items-center gap-2"><button type="button" className="link" onClick={get}>{t('Télécharger le PDF')}</button>{msg && <span className="muted text-sm">{t(msg)}</span>}</span>;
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
  const get = async () => {
    const r = await fetch(`/api/lessons/${id}/file`, { headers }).catch(() => null);
    if (!r?.ok) return setMsg(r?.status === 404 ? 'Aucun fichier' : 'Téléchargement impossible');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await r.blob()); a.download = `support-${id}.pdf`; a.click();
    URL.revokeObjectURL(a.href); setMsg('');
  };
  const send = async (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setMsg('Le PDF doit faire moins de 5 Mo.');
    const r = await fetch(`/api/lessons/${id}/file?name=${encodeURIComponent(file.name)}`, { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/pdf' }, body: file }).catch(() => null);
    setMsg(r?.ok ? 'PDF envoyé' : 'Envoi impossible');
  };
  return <span className="flex flex-wrap items-center gap-3">
    <button type="button" className="link" onClick={get}>{edit ? <FileText size={18} aria-label="PDF" /> : t('Support PDF')}</button>
    {edit && <label className="link"><Paperclip size={18} aria-label={t('Joindre')} /><input type="file" accept="application/pdf" className="sr-only" onChange={e => { send(e.target.files?.[0]); e.target.value = ''; }} /></label>}
    {msg && <span role="status" className="muted text-sm">{t(msg)}</span>}
  </span>;
}
