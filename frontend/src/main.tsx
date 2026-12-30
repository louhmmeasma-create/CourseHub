import { useEffect, useState, FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import AuthPage from './AuthPage';
import { LayoutDashboard, BookOpen, Bell, Sun, Moon, LogOut, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';

const api = async (url: string, method = 'GET', body?: unknown) => {
  const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionStorage.token }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  return data;
};
const form = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

function App() {
  const [user, setUser] = useState<any>(JSON.parse(sessionStorage.user ?? 'null'));
  const [page, setPage] = useState('Tableau de bord');
  const [courses, setCourses] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [regs, setRegs] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [open, setOpen] = useState<any>(null);
  const [error, setError] = useState('');
  const [small, setSmall] = useState(localStorage.sidebar === 'small');
  const [query, setQuery] = useState('');
  useEffect(() => { localStorage.sidebar = small ? 'small' : 'large'; }, [small]);
  const [dark, setDark] = useState(localStorage.theme === 'dark');
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.theme = dark ? 'dark' : 'light'; }, [dark]);

  const load = async () => {
    setCourses(await api('/courses')); setNotes(await api('/notifications'));
    if (user.role === 'ADMIN') { setRegs(await api('/registrations')); setPending(await api('/users/pending')); }
  };
  const run = async (f: () => Promise<unknown>) => { try { setError(''); await f(); } catch (e: any) { setError(e.message); } };
  const act = (url: string, method: string, body?: unknown) => run(async () => { await api(url, method, body); await load(); });
  useEffect(() => { if (user) run(load); }, [user]);

  if (!user) return <AuthPage onAuth={r => { sessionStorage.token = r.token; sessionStorage.user = JSON.stringify(r.user); setUser(r.user); }} />;

  const showLessons = (id: number) => run(async () => setOpen({ id, ...(await api('/progress/' + id)) }));
  const certificate = (id: number) => run(async () => {
    const r = await fetch(`/api/certificates/${id}/download`, { headers: { Authorization: 'Bearer ' + sessionStorage.token } });
    if (!r.ok) throw new Error('Certificat indisponible');
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'certificat.pdf'; a.click();
  });
  const unread = notes.filter(n => !n.read).length;
  const mine = courses.filter(c => c.regId);
  const staff = user.role !== 'STUDENT';

  const item = `flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${small ? 'md:justify-center' : ''}`;

  return (
    <div className="min-h-screen md:flex">
      <nav className={`flex flex-wrap gap-1 border-r border-[#D9DCE4] bg-white p-3 transition-[width] duration-300 md:sticky md:top-0 md:h-screen md:flex-col md:flex-nowrap dark:border-[#4A2945] dark:bg-[#241022] ${small ? 'md:w-20' : 'md:w-60'}`}>
        <div className="mb-4 flex items-center justify-center gap-2">
          <img src="/azule-logo.png" alt="Azule" className="h-10 w-auto drop-shadow-[0_0_10px_rgba(142,102,137,0.6)] dark:brightness-0 dark:invert" />
          {!small && <b className="text-xl tracking-wide">AZULE</b>}
        </div>
        {([['Tableau de bord', LayoutDashboard], ['Cours', BookOpen], ['Notifications', Bell]] as const).map(([p, Icon]) => (
          <button key={p} title={p} aria-label={p} onClick={() => setPage(p)} className={`${item} ${page === p ? 'bg-[#E8DCEC] font-semibold text-[#3B1237]' : 'text-[#817581] hover:bg-[#F3F5F8] dark:hover:bg-[#3B1237]'}`}>
            <Icon size={20} />{!small && p}</button>))}
        <button className={`${item} md:mt-auto`} title="Thème" aria-label="Thème" onClick={() => setDark(!dark)}>{dark ? <Sun size={20} /> : <Moon size={20} />}{!small && (dark ? 'Mode clair' : 'Mode sombre')}</button>
        <button className={item} title={small ? 'Agrandir' : 'Réduire'} aria-label={small ? 'Agrandir' : 'Réduire'} onClick={() => setSmall(!small)}>{small ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}{!small && 'Réduire'}</button>
        <button className={item} title="Déconnexion" aria-label="Déconnexion" onClick={() => { sessionStorage.clear(); location.reload(); }}><LogOut size={20} />{!small && 'Déconnexion'}</button>
      </nav>
      <main className="min-w-0 flex-1 space-y-4 p-6">
        <header className="flex flex-wrap items-center gap-3">
          <div className="mr-auto"><h1 className="text-2xl font-bold">Bonjour, {user.name}</h1><p className="text-sm text-[#817581]">Heureux de vous revoir sur Azule.</p></div>
          <label className="flex items-center gap-2"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un cours" aria-label="Rechercher un cours" /></label>
          <button className="card relative cursor-pointer !p-2" aria-label="Notifications" onClick={() => setPage('Notifications')}><Bell size={20} />{unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#521B4A] px-1.5 text-xs text-white">{unread}</span>}</button>
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#F2DCE8] font-bold text-[#3B1237]">{user.name[0]}</span>
        </header>
        {error && <p role="alert" className="card">{error}</p>}
        {page === 'Tableau de bord' && <div className="grid gap-4 sm:grid-cols-3">
          {[['Cours', courses.length], ['Mes inscriptions', mine.length], ['Terminés', mine.filter(c => c.regStatus === 'COMPLETED').length]].map(([k, v]) =>
            <div className="card" key={k}><p className="text-3xl font-bold">{v}</p>{k}</div>)}
        </div>}
        {page !== 'Notifications' && <div className="grid gap-4 lg:grid-cols-3">
          {courses.filter(c => c.title.toLowerCase().includes(query.toLowerCase())).map(c => <div className="card space-y-2" key={c.id}>
            <div className="h-2 rounded bg-[#F2DCE8]" />
            <h2 className="font-semibold">{c.title}</h2>
            <p className="text-sm">{c.instructor}, {c.seats} places, {c.status}<br />{c.features}</p>
            {!staff && !c.regId && <button className="btn" onClick={() => act('/registrations', 'POST', { courseId: c.id })}>S’inscrire</button>}
            {c.regStatus && <p className="text-sm">Inscription : {c.regStatus}</p>}
            {['CONFIRMED', 'COMPLETED'].includes(c.regStatus) && <button className="btn" onClick={() => showLessons(c.regId)}>Voir les leçons</button>}
            {c.regStatus === 'COMPLETED' && <button className="btn ml-2" onClick={() => certificate(c.regId)}>Télécharger le certificat</button>}
            {staff && <div className="flex gap-2">
              <button className="btn" onClick={() => act(`/courses/${c.id}/duplicate`, 'POST')}>Dupliquer</button>
              {c.status === 'DRAFT' && <button className="btn" onClick={() => act(`/courses/${c.id}/publish`, 'PUT')}>Publier</button>}</div>}
          </div>)}
        </div>}
        {open && page !== 'Notifications' && <div className="card space-y-2"><b>Progression : {open.percent} %</b>
          <progress className="w-full" value={open.percent} max={100} />
          {open.lessons.map((l: any) => <div key={l.id} className="flex justify-between">{l.module} : {l.title}
            {l.done ? <span>Terminée</span> : !staff && <button className="btn" onClick={() => run(async () => { await api(`/progress/${open.id}/lessons/${l.id}`, 'PUT'); await load(); await showLessons(open.id); })}>Terminer</button>}</div>)}
        </div>}
        {page === 'Cours' && staff && <form className="card max-w-md space-y-2" onSubmit={e => { const b = form(e); act('/courses', 'POST', { title: b.title, type: b.type, capacity: +b.capacity, durationH: +b.durationH, mentoring: !!b.mentoring,
          instructorId: b.instructorId ? +b.instructorId : undefined }); }}>
          <b>Nouveau cours</b><input name="title" placeholder="Titre" required minLength={3} />
          <select name="type"><option value="ONLINE">En ligne</option><option value="INPERSON">Présentiel</option><option value="HYBRID">Hybride</option></select>
          <input name="capacity" type="number" min={1} placeholder="Capacité" required /><input name="durationH" type="number" min={1} placeholder="Durée (heures)" required />
          {user.role === 'ADMIN' && <input name="instructorId" type="number" placeholder="ID du formateur" />}
          <label className="block"><input name="mentoring" type="checkbox" className="!w-auto" /> Mentorat</label><button className="btn">Créer le cours</button>
        </form>}
        {page === 'Tableau de bord' && pending.map(u => <div className="card flex flex-wrap gap-2" key={u.id}><span className="flex-1">Nouveau compte : {u.name} ({u.email})</span>
          <button className="btn" onClick={() => act(`/users/${u.id}/approve`, 'PUT')}>Valider</button><button className="btn" onClick={() => act(`/users/${u.id}`, 'DELETE')}>Refuser</button></div>)}
        {page === 'Tableau de bord' && regs.map(r => <div className="card flex flex-wrap gap-2" key={r.id}><span className="flex-1">{r.student}, {r.course} : {r.status}</span>
          {r.status === 'PENDING' && <><button className="btn" onClick={() => act(`/registrations/${r.id}/approve`, 'PUT')}>Approuver</button><button className="btn" onClick={() => act(`/registrations/${r.id}/reject`, 'PUT')}>Refuser</button></>}</div>)}
        {page === 'Notifications' && <><button className="btn" onClick={() => act('/notifications/read-all', 'PUT')}>Tout marquer comme lu</button>
          {notes.length ? notes.map(n => <div key={n.id} className={`card ${n.read ? 'opacity-60' : 'font-semibold'}`}>{n.message}</div>) : <p>Aucune notification.</p>}</>}
      </main>
    </div>);
}
createRoot(document.getElementById('root')!).render(<App />);
