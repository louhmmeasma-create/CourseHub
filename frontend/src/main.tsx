import { useEffect, useState, FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import AuthPage from './AuthPage';
import { t, lang, Lang } from './i18n';
import { RainbowButton } from '@/components/ui/rainbow-button';
import { AnimatedList } from '@/components/ui/animated-list';
import { LayoutDashboard, User, BookOpen, ClipboardList, BrainCircuit, CalendarDays, History, Bell, Settings, Users, Sun, Moon, LogOut, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';

type Account = { token: string; user: { id: number; name: string; role: string } };
const read = (): Account[] => { try { return JSON.parse(localStorage.accounts ?? '[]'); } catch { return []; } };
const form = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
const Btn = ({ children, onClick, type = 'button' }: { children: ReactNode; onClick?: () => void; type?: 'button' | 'submit' }) =>
  <RainbowButton type={type} size="sm" onClick={onClick}>{children}</RainbowButton>;

function Root() {
  const [accounts, setAccounts] = useState<Account[]>(read);
  const [active, setActive] = useState<number | undefined>(() => Number(localStorage.active) || undefined);
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState<Lang>(lang());
  const [dark, setDark] = useState(localStorage.theme === 'dark');
  localStorage.lang = code;
  useEffect(() => { document.documentElement.lang = code; document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr'; }, [code]);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.theme = dark ? 'dark' : 'light'; }, [dark]);
  const save = (list: Account[], id?: number) => { localStorage.accounts = JSON.stringify(list); localStorage.active = id ?? ''; setAccounts(list); setActive(id); };
  const account = accounts.find(a => a.user.id === active) ?? accounts[0];
  const langs = <select aria-label={t('Langue')} value={code} onChange={e => { localStorage.lang = e.target.value; setCode(e.target.value as Lang); }} className="!w-auto bg-white dark:bg-[#241022]">
    <option value="fr">FR</option><option value="en">EN</option><option value="ar">عربية</option></select>;

  if (!account || adding) return <>
    <div className="fixed right-3 top-3 z-50 flex gap-2">{langs}{adding && account && <Btn onClick={() => { history.replaceState(null, '', '/'); setAdding(false); }}>{t('Annuler')}</Btn>}</div>
    <AuthPage key={code} onAuth={r => { save([...accounts.filter(a => a.user.id !== r.user.id), r], r.user.id); setAdding(false); }} />
  </>;
  const logout = () => { const rest = accounts.filter(a => a !== account); save(rest, rest[0]?.user.id); };
  return <App key={account.user.id} account={account} accounts={accounts} langs={langs} dark={dark} toggleDark={() => setDark(!dark)}
    switchTo={id => save(accounts, id)} add={() => setAdding(true)} logout={logout}
    rename={name => save(accounts.map(a => a === account ? { ...a, user: { ...a.user, name } } : a), account.user.id)} />;
}

type Props = { account: Account; accounts: Account[]; langs: ReactNode; dark: boolean; toggleDark: () => void; switchTo: (id: number) => void; add: () => void; logout: () => void; rename: (n: string) => void };

function App({ account, accounts, langs, dark, toggleDark, switchTo, add, logout, rename }: Props) {
  const { user, token } = account;
  const staff = user.role !== 'STUDENT', admin = user.role === 'ADMIN';
  const [page, setPage] = useState('Tableau de bord');
  const [courses, setCourses] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [regs, setRegs] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [works, setWorks] = useState<any[]>([]);
  const [subs, setSubs] = useState<{ id: number; rows: any[] } | null>(null);
  const [open, setOpen] = useState<any>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [small, setSmall] = useState(localStorage.sidebar === 'small');
  const [query, setQuery] = useState('');
  useEffect(() => { localStorage.sidebar = small ? 'small' : 'large'; }, [small]);

  const api = async (url: string, method = 'GET', body?: unknown) => {
    const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401) { logout(); throw new Error('Session expirée'); }
    const data = await r.json().catch(() => ({ error: 'Serveur indisponible' }));
    if (!r.ok) throw new Error(data.error);
    return data;
  };
  const run = async (f: () => Promise<unknown>) => { try { setError(''); setInfo(''); await f(); } catch (e: any) { setError(t(e.message)); } };
  const load = async () => {
    setCourses(await api('/courses')); setNotes(await api('/notifications'));
    if (admin) { setRegs(await api('/registrations')); setPending(await api('/users/pending')); setStudents(await api('/students')); }
    setEvents(await api('/events')); setWorks(await api('/assignments'));
  };
  const act = (url: string, method: string, body?: unknown) => run(async () => { await api(url, method, body); await load(); });
  const submit = (url: string, method: string) => (e: FormEvent<HTMLFormElement>) => { const el = e.currentTarget, b = form(e); run(async () => { await api(url, method, b); el.reset(); await load(); setInfo(t('Modification enregistrée')); }); };
  useEffect(() => { run(load); const timer = setInterval(() => api('/notifications').then(setNotes).catch(() => {}), 10000); return () => clearInterval(timer); }, []);

  const showLessons = (id: number) => run(async () => setOpen({ id, ...(await api('/progress/' + id)) }));
  const certificate = (id: number) => run(async () => {
    const r = await fetch(`/api/certificates/${id}/download`, { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) throw new Error('Certificat indisponible');
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'certificat.pdf'; a.click();
  });
  const unread = notes.filter(n => !n.read).length;
  const mine = courses.filter(c => c.regId);
  const found = (page === 'Mes cours' && !staff ? mine : courses).filter(c => c.title.toLowerCase().includes(query.toLowerCase()));
  const empty = <p className="text-[#817581]">{t('Aucun élément.')}</p>;

  const menu = [['Tableau de bord', LayoutDashboard], ['Mon profil', User], ['Mes cours', BookOpen], ['Devoirs', ClipboardList], ['Tests', BrainCircuit], ['Événements', CalendarDays], ['Historique', History], ['Notifications', Bell], ...(admin ? [['Étudiants', Users]] : []), ['Paramètres', Settings]] as [string, typeof Bell][];
  const item = `flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${small ? 'md:justify-center' : ''}`;
  const idle = 'text-[#817581] hover:bg-[#F3F5F8] dark:hover:bg-[#3B1237]';

  return (
    <div className="min-h-screen md:flex">
      <nav className={`flex flex-wrap gap-1 border-e border-[#D9DCE4] bg-white p-3 transition-[width] duration-300 md:sticky md:top-0 md:h-screen md:flex-col md:flex-nowrap md:overflow-y-auto dark:border-[#4A2945] dark:bg-[#241022] ${small ? 'md:w-20' : 'md:w-60'}`}>
        <div className="mb-4 flex items-center justify-center gap-2">
          <img src="/azule-logo.png" alt="Azule" className="h-10 w-auto drop-shadow-[0_0_10px_rgba(142,102,137,0.6)] dark:brightness-0 dark:invert" />
          {!small && <b className="text-xl tracking-wide">AZULE</b>}
        </div>
        {menu.map(([p, Icon]) => <button key={p} title={t(p)} aria-label={t(p)} onClick={() => { setPage(p); setOpen(null); setSubs(null); setError(''); setInfo(''); }}
          className={`${item} ${page === p ? 'bg-[#E8DCEC] font-semibold text-[#3B1237]' : idle}`}><Icon size={20} />{!small && t(p)}</button>)}
        <button className={`${item} ${idle} md:mt-auto`} title={t(dark ? 'Mode clair' : 'Mode sombre')} onClick={toggleDark}>{dark ? <Sun size={20} /> : <Moon size={20} />}{!small && t(dark ? 'Mode clair' : 'Mode sombre')}</button>
        <button className={`${item} ${idle}`} title={t(small ? 'Agrandir' : 'Réduire')} onClick={() => setSmall(!small)}>{small ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}{!small && t('Réduire')}</button>
        <button className={`${item} ${idle}`} title={t('Déconnexion')} onClick={logout}><LogOut size={20} />{!small && t('Déconnexion')}</button>
      </nav>
      <main className="min-w-0 flex-1 space-y-4 p-6">
        <header className="flex flex-wrap items-center gap-3">
          <div className="me-auto"><h1 className="text-2xl font-bold">{t('Bonjour')}, {user.name}</h1><p className="text-sm text-[#817581]">{t('Heureux de vous revoir sur Azule.')}</p></div>
          <label className="flex items-center gap-2"><Search size={18} /><input value={query} onChange={e => { setQuery(e.target.value); setPage('Mes cours'); }} placeholder={t('Rechercher un cours')} /></label>
          {langs}
          <button className="card relative cursor-pointer !p-2" aria-label={t('Notifications')} onClick={() => setPage('Notifications')}><Bell size={20} />{unread > 0 && <span className="absolute -end-1 -top-1 rounded-full bg-[#521B4A] px-1.5 text-xs text-white">{unread}</span>}</button>
          <select aria-label={t('Compte')} className="!w-auto bg-white dark:bg-[#241022]" value={user.id} onChange={e => e.target.value === 'add' ? add() : switchTo(+e.target.value)}>
            {accounts.map(a => <option key={a.user.id} value={a.user.id}>{a.user.name}</option>)}<option value="add">+ {t('Ajouter un compte')}</option>
          </select>
        </header>
        {error && <p role="alert" className="card text-red-600">{error}</p>}
        {info && <p role="status" className="card text-green-700">{info}</p>}

        {page === 'Tableau de bord' && <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {([['Cours', courses.length], ['Cours actifs', (staff ? courses.filter(c => c.status === 'PUBLISHED') : mine.filter(c => c.regStatus === 'CONFIRMED')).length], ['Devoirs', works.length], ['Terminés', mine.filter(c => c.regStatus === 'COMPLETED').length]] as const).map(([k, v]) =>
              <div className="card" key={k}><p className="text-3xl font-bold">{v}</p>{t(k)}</div>)}
          </div>
          {pending.map(u => <div className="card flex flex-wrap gap-2" key={u.id}><span className="flex-1">{t('Nouveau compte')} : {u.name} ({u.email})</span>
            <Btn onClick={() => act(`/users/${u.id}/approve`, 'PUT')}>{t('Valider')}</Btn><Btn onClick={() => act(`/users/${u.id}`, 'DELETE')}>{t('Refuser')}</Btn></div>)}
          {regs.filter(r => r.status === 'PENDING').map(r => <div className="card flex flex-wrap gap-2" key={r.id}><span className="flex-1">{r.student}, {r.course}</span>
            <Btn onClick={() => act(`/registrations/${r.id}/approve`, 'PUT')}>{t('Approuver')}</Btn><Btn onClick={() => act(`/registrations/${r.id}/reject`, 'PUT')}>{t('Refuser')}</Btn></div>)}
        </>}

        {page === 'Mes cours' && <>
          <div className="grid gap-4 lg:grid-cols-3">{found.length ? found.map(c => <div className="card space-y-2" key={c.id}>
            <h2 className="font-semibold">{c.title}</h2>
            <p className="text-sm">{c.instructor}, {c.seats} {t('places')}, {c.status}<br />{c.features}</p>
            <div className="flex flex-wrap gap-2">
              {!staff && !c.regId && <Btn onClick={() => act('/registrations', 'POST', { courseId: c.id })}>{t('S’inscrire')}</Btn>}
              {['CONFIRMED', 'COMPLETED'].includes(c.regStatus) && <Btn onClick={() => showLessons(c.regId)}>{t('Voir les leçons')}</Btn>}
              {c.regStatus === 'COMPLETED' && <Btn onClick={() => certificate(c.regId)}>{t('Télécharger le certificat')}</Btn>}
              {staff && <><Btn onClick={() => act(`/courses/${c.id}/duplicate`, 'POST')}>{t('Dupliquer')}</Btn>
                {c.status === 'DRAFT' && <Btn onClick={() => act(`/courses/${c.id}/publish`, 'PUT')}>{t('Publier')}</Btn>}
                <Btn onClick={() => { const title = prompt(t('Titre'), c.title); const capacity = title && prompt(t('Capacité'), '30'); if (title && capacity) act(`/courses/${c.id}`, 'PUT', { title, capacity }); }}>{t('Modifier')}</Btn>
                <Btn onClick={() => confirm(t('Supprimer') + ' ?') && act(`/courses/${c.id}`, 'DELETE')}>{t('Supprimer')}</Btn></>}
            </div>
          </div>) : empty}</div>
          {open && <div className="card space-y-2"><b>{t('Progression')} : {open.percent} %</b><progress className="w-full" value={open.percent} max={100} />
            {open.lessons.map((l: any) => <div key={l.id} className="flex justify-between">{l.module} : {l.title}
              {l.done ? <span>{t('Terminée')}</span> : !staff && <Btn onClick={() => run(async () => { await api(`/progress/${open.id}/lessons/${l.id}`, 'PUT'); await load(); await showLessons(open.id); })}>{t('Terminer')}</Btn>}</div>)}
          </div>}
          {staff && <form className="card max-w-md space-y-2" onSubmit={e => { const b = form(e); act('/courses', 'POST', { title: b.title, type: b.type, capacity: +b.capacity, durationH: +b.durationH, mentoring: !!b.mentoring, instructorId: b.instructorId ? +b.instructorId : undefined }); }}>
            <b>{t('Nouveau cours')}</b><input name="title" placeholder={t('Titre')} required minLength={3} />
            <select name="type"><option value="ONLINE">{t('En ligne')}</option><option value="INPERSON">{t('Présentiel')}</option><option value="HYBRID">{t('Hybride')}</option></select>
            <input name="capacity" type="number" min={1} placeholder={t('Capacité')} required /><input name="durationH" type="number" min={1} placeholder={t('Durée (heures)')} required />
            {admin && <input name="instructorId" type="number" placeholder={t('ID du formateur')} />}
            <label className="block"><input name="mentoring" type="checkbox" className="!w-auto" /> {t('Mentorat')}</label><Btn type="submit">{t('Créer le cours')}</Btn>
          </form>}
        </>}

        {(page === 'Devoirs' || page === 'Tests') && <>
          {works.filter(w => w.kind === (page === 'Tests' ? 'TEST' : 'TASK')).map(w => <div className="card space-y-2" key={w.id}>
            <b>{w.title}</b><p className="text-sm text-[#817581]">{w.course}, {w.due}</p><p>{w.instructions}</p>
            {!staff && (w.grade != null ? <p>{t('Note')} : {w.grade}/20. {w.feedback}</p> : <form className="space-y-2" onSubmit={submit(`/assignments/${w.id}/submit`, 'PUT')}>
              <textarea name="answer" required maxLength={2000} defaultValue={w.answer ?? ''} placeholder={t('Votre réponse')} className="w-full rounded-xl border border-[#D9DCE4] bg-transparent p-2" /><Btn type="submit">{t('Rendre')}</Btn></form>)}
            {staff && <Btn onClick={() => run(async () => setSubs({ id: w.id, rows: await api(`/assignments/${w.id}/submissions`) }))}>{t('Voir les rendus')}</Btn>}
            {subs?.id === w.id && (subs!.rows.length ? subs!.rows.map(s => <form key={s.studentId} className="space-y-1 border-t border-[#D9DCE4] pt-2" onSubmit={submit(`/assignments/${w.id}/grade/${s.studentId}`, 'PUT')}>
              <p><b>{s.student}</b> : {s.answer}</p><input name="grade" type="number" min={0} max={20} step="0.25" required defaultValue={s.grade ?? ''} placeholder={t('Note')} /><input name="feedback" defaultValue={s.feedback ?? ''} placeholder={t('Commentaire')} /><Btn type="submit">{t('Enregistrer')}</Btn></form>) : empty)}
          </div>)}
          {!works.some(w => w.kind === (page === 'Tests' ? 'TEST' : 'TASK')) && empty}
          {staff && <form className="card max-w-md space-y-2" onSubmit={submit('/assignments', 'POST')}>
            <select name="courseId" required>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
            <input type="hidden" name="kind" value={page === 'Tests' ? 'TEST' : 'TASK'} />
            <input name="title" required minLength={2} placeholder={t('Titre')} /><input name="instructions" placeholder={t('Consignes')} /><input name="due" type="date" required aria-label={t('Date')} /><Btn type="submit">{t('Ajouter')}</Btn>
          </form>}
        </>}

        {page === 'Événements' && <>
          {events.length ? events.map(v => <div className="card flex flex-wrap gap-2" key={v.id}><span className="flex-1"><b>{v.title}</b><br />{v.date} {v.place}</span>
            {staff && <><Btn onClick={() => { const title = prompt(t('Titre'), v.title); if (title) act(`/events/${v.id}`, 'PUT', { title, date: v.date, place: v.place ?? '' }); }}>{t('Modifier')}</Btn><Btn onClick={() => act(`/events/${v.id}`, 'DELETE')}>{t('Supprimer')}</Btn></>}</div>) : empty}
          {staff && <form className="card max-w-md space-y-2" onSubmit={submit('/events', 'POST')}><input name="title" required minLength={2} placeholder={t('Titre')} /><input name="date" type="date" required /><input name="place" placeholder={t('Lieu')} /><Btn type="submit">{t('Ajouter')}</Btn></form>}
        </>}

        {page === 'Historique' && ((admin ? regs : mine).length ? (admin ? regs : mine).map(r => <div className="card flex flex-wrap gap-2" key={r.id}>
          <span className="flex-1">{admin ? `${r.student}, ${r.course} : ${r.status}` : `${r.title} : ${r.regStatus}`}</span>
          {!staff && ['PENDING', 'CONFIRMED'].includes(r.regStatus) && <Btn onClick={() => act(`/registrations/${r.regId}/cancel`, 'PUT')}>{t('Annuler')}</Btn>}</div>) : empty)}

        {page === 'Notifications' && <>
          <Btn onClick={() => act('/notifications/read-all', 'PUT')}>{t('Tout marquer comme lu')}</Btn>
          {notes.length ? <AnimatedList delay={250}>{[...notes].reverse().map(n => <div key={n.id} className={`card flex w-full items-center gap-3 ${n.read ? 'opacity-60' : 'font-semibold'}`}><Bell size={18} />{n.message}</div>)}</AnimatedList> : empty}
        </>}

        {page === 'Étudiants' && students.filter(s => s.name.toLowerCase().includes(query.toLowerCase())).map(s => <div className="card" key={s.id}><b>{s.name}</b><p className="text-sm">{s.email}, {s.courses} {t('Cours')}</p></div>)}

        {page === 'Mon profil' && <form className="card max-w-md space-y-2" onSubmit={e => { const b = form(e); run(async () => { await api('/me', 'PUT', b); rename(b.name); setInfo(t('Modification enregistrée')); }); }}>
          <label>{t('Nom complet')}<input name="name" defaultValue={user.name} required minLength={2} /></label><p>{user.role}</p><Btn type="submit">{t('Enregistrer')}</Btn></form>}

        {page === 'Paramètres' && <>
          <form className="card max-w-md space-y-2" onSubmit={submit('/me/password', 'PUT')}>
            <input name="current" type="password" required placeholder={t('Mot de passe actuel')} /><input name="next" type="password" required minLength={8} placeholder={t('Nouveau mot de passe')} /><Btn type="submit">{t('Enregistrer')}</Btn></form>
          <div className="card flex max-w-md flex-wrap items-center gap-2">{t('Langue')} {langs}<Btn onClick={toggleDark}>{t(dark ? 'Mode clair' : 'Mode sombre')}</Btn><Btn onClick={() => setSmall(!small)}>{t(small ? 'Agrandir' : 'Réduire')}</Btn></div>
        </>}
      </main>
    </div>);
}
createRoot(document.getElementById('root')!).render(<Root />);
