import { ReactNode, useEffect, useState } from 'react';
import { LayoutDashboard, User, BookOpen, ClipboardList, BrainCircuit, CalendarDays, History, Bell, Settings, Users, Sun, Moon, LogOut, PanelLeftClose, PanelLeftOpen, Search, Menu, ChevronDown } from 'lucide-react';
import { t, Lang } from './i18n';

const flags: [Lang, string, ReactNode][] = [
  ['fr', 'Français', <><path fill="#fff" d="M0 0h30v20H0z" /><path fill="#0055A4" d="M0 0h10v20H0z" /><path fill="#EF4135" d="M20 0h10v20H20z" /></>],
  ['en', 'English', <><path fill="#012169" d="M0 0h30v20H0z" /><path stroke="#fff" strokeWidth="4" d="m0 0 30 20M30 0 0 20" /><path stroke="#fff" strokeWidth="7" d="M15 0v20M0 10h30" /><path stroke="#C8102E" strokeWidth="4" d="M15 0v20M0 10h30" /></>],
  ['ar', 'العربية', <><path fill="#C1272D" d="M0 0h30v20H0z" /><path fill="none" stroke="#006233" d="M15 4.5l3.2 10-8.4-6.2h10.4l-8.4 6.2z" /></>],
];
const Flag = ({ art }: { art: ReactNode }) => <svg viewBox="0 0 30 20" className="h-4 w-6 rounded-sm">{art}</svg>;

// Un seul drapeau visible ; les autres s'ouvrent au clic
export function LangMenu({ code, onChange }: { code: Lang; onChange: (l: Lang) => void }) {
  const current = flags.find(f => f[0] === code)!;
  return <details className="relative">
    <summary className="icon-btn" aria-label={t('Langue')}><Flag art={current[2]} /><ChevronDown size={14} /></summary>
    <div className="pop">{flags.map(([id, name, art]) => <button key={id} type="button" className="pop-item" onClick={e => { e.currentTarget.closest('details')!.open = false; onChange(id); }}><Flag art={art} />{name}</button>)}</div>
  </details>;
}

export function Sidebar({ page, go, admin, small, setSmall, logout, mobile }: { page: string; go: (p: string) => void; admin: boolean; small: boolean; setSmall: (s: boolean) => void; logout: () => void; mobile: boolean }) {
  const menu = [['Tableau de bord', LayoutDashboard], ['Mon profil', User], ['Mes cours', BookOpen], ['Devoirs', ClipboardList], ['Tests', BrainCircuit], ['Événements', CalendarDays], ['Historique', History], ['Notifications', Bell], ...(admin ? [['Étudiants', Users]] : []), ['Paramètres', Settings]] as [string, typeof Bell][];
  const label = small ? 'md:hidden' : '';
  return <nav className={`${mobile ? 'fixed inset-y-0 start-0 z-40 flex' : 'hidden'} w-64 shrink-0 flex-col gap-1.5 overflow-y-auto bg-[#481329] p-4 text-white md:sticky md:top-0 md:flex md:h-screen dark:bg-[#2A0C19] ${small ? 'md:w-20' : ''}`}>
    <div className="mb-6 flex items-center justify-center gap-3"><img src="/azule-logo.png" alt="Azule" className="h-10 w-auto brightness-0 invert" /><b className={`text-xl tracking-[0.18em] ${label}`}>AZULE</b></div>
    {menu.map(([p, Icon]) => <button key={p} title={t(p)} aria-current={page === p} onClick={() => go(p)} className={`side ${page === p ? 'side-on' : ''}`}><Icon size={19} className="shrink-0" /><span className={label}>{t(p)}</span></button>)}
    <div className="mt-auto space-y-1.5 border-t border-white/15 pt-3">
      <button className="side hidden md:flex" title={t(small ? 'Agrandir' : 'Réduire')} onClick={() => setSmall(!small)}>{small ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}<span className={label}>{t('Réduire')}</span></button>
      <button className="side" title={t('Déconnexion')} onClick={logout}><LogOut size={19} /><span className={label}>{t('Déconnexion')}</span></button>
    </div>
  </nav>;
}

type Acc = { user: { id: number; name: string } };
const initials = (n: string) => n.split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();
export function Header(p: { user: Acc['user'] & { role: string }; accounts: Acc[]; query: string; search: (q: string) => void; langs: ReactNode; dark: boolean; toggleDark: () => void; unread: number; go: (p: string) => void; switchTo: (id: number) => void; add: () => void; logout: () => void; burger: () => void }) {
  return <header className="flex flex-wrap items-center gap-3">
    <button className="icon-btn md:hidden" aria-label="Menu" onClick={p.burger}><Menu size={20} /></button>
    <div className="me-auto"><h1 className="text-2xl font-bold">{t('Bonjour')}, {p.user.name.split(' ')[0]} !</h1><p className="muted text-sm">{t('Heureux de vous revoir sur Azule.')}</p></div>
    <label className="relative w-full sm:w-64"><Search size={17} className="muted absolute start-3 top-3" /><input className="!ps-10" value={p.query} onChange={e => p.search(e.target.value)} placeholder={t('Rechercher un cours')} /></label>
    {p.langs}
    <button type="button" role="switch" aria-checked={p.dark} aria-label={t('Mode sombre')} onClick={p.toggleDark} className="flex h-8 w-14 cursor-pointer items-center rounded-full bg-[#E9DCCB] p-1 dark:justify-end dark:bg-[#6D1F3B]"><span className="grid size-6 place-items-center rounded-full bg-white text-[#481329]">{p.dark ? <Moon size={14} /> : <Sun size={14} />}</span></button>
    <button className="icon-btn relative" aria-label={t('Notifications')} onClick={() => p.go('Notifications')}><Bell size={19} />{p.unread > 0 && <span className="absolute -end-1 -top-1 rounded-full bg-[#6D1F3B] px-1.5 text-xs text-white">{p.unread}</span>}</button>
    <details className="relative">
      <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full bg-[#6D1F3B] text-sm font-bold text-white" aria-label={t('Compte')}>{initials(p.user.name)}</summary>
      <div className="pop" onClick={e => { e.currentTarget.closest('details')!.open = false; }}>
        <p className="px-3 py-1 text-sm font-semibold">{p.user.name}<br /><span className="muted font-normal">{p.user.role}</span></p>
        {p.accounts.filter(a => a.user.id !== p.user.id).map(a => <button key={a.user.id} className="pop-item" onClick={() => p.switchTo(a.user.id)}>{a.user.name}</button>)}
        <button className="pop-item" onClick={() => p.go('Mon profil')}>{t('Mon profil')}</button>
        <button className="pop-item" onClick={p.add}>+ {t('Ajouter un compte')}</button>
        <button className="pop-item" onClick={p.logout}>{t('Déconnexion')}</button>
      </div>
    </details>
  </header>;
}

const Box = ({ title, page, go, children, wide }: { title: string; page: string; go: (p: string) => void; children: ReactNode; wide?: boolean }) =>
  <section className={`card space-y-3 ${wide ? 'xl:col-span-2' : ''}`}><div className="flex justify-between gap-3"><h2 className="font-bold">{t(title)}</h2><button className="link" onClick={() => go(page)}>{t('Voir tout')}</button></div>{children}</section>;

export function Dashboard({ staff, courses, works, events, notes, api, go, openCourse }: { staff: boolean; courses: any[]; works: any[]; events: any[]; notes: any[]; api: (u: string) => Promise<any>; go: (p: string) => void; openCourse: (regId: number) => void }) {
  const mine = courses.filter(c => c.regId), active = mine.filter(c => c.regStatus === 'CONFIRMED');
  const [pct, setPct] = useState<Record<number, number>>({});
  const ids = staff ? '' : mine.filter(c => ['CONFIRMED', 'COMPLETED'].includes(c.regStatus)).map(c => c.regId).join();
  useEffect(() => { if (ids) Promise.all(ids.split(',').map(async i => [i, (await api('/progress/' + i)).percent])).then(r => setPct(Object.fromEntries(r))).catch(() => {}); }, [ids]);
  const today = new Date().toLocaleDateString('en-CA');
  const next = events.filter(e => String(e.date).slice(0, 10) >= today).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 4);
  const tasks = works.filter(w => w.kind === 'TASK').slice(0, 4);
  const status = (w: any) => staff ? 'Publié' : w.grade != null ? 'Noté' : w.answer ? 'Rendu' : String(w.due).slice(0, 10) < today ? 'En retard' : 'À faire';
  const stats = [['Cours', courses.length, BookOpen], ['Cours actifs', staff ? courses.filter(c => c.status === 'PUBLISHED').length : active.length, BrainCircuit], ['Devoirs', works.length, ClipboardList], ['Terminés', staff ? courses.filter(c => c.status === 'COMPLETED').length : mine.filter(c => c.regStatus === 'COMPLETED').length, History]] as const;
  const none = <p className="muted text-sm">{t('Aucun élément.')}</p>;
  return <>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.filter(s => !(staff && s[0] === 'Terminés')).map(([k, v, Icon]) => <div className="card flex items-center gap-4 transition hover:-translate-y-0.5 hover:shadow-md" key={k}><span className="rounded-xl bg-[#F3E7EC] p-3 text-[#6D1F3B]"><Icon size={22} /></span><div><p className="text-3xl font-bold">{v}</p><p className="muted text-sm">{t(k)}</p></div></div>)}</div>
    <div className="grid items-start gap-4 xl:grid-cols-3">
      <Box wide title={staff ? 'Cours' : 'Continuer l’apprentissage'} page="Mes cours" go={go}>
        <div className="grid gap-3 sm:grid-cols-2">{(staff ? courses : active).slice(0, 4).map(c => <article key={c.id} className="overflow-hidden rounded-2xl border border-black/5 dark:border-white/10">
          <div className="grid h-24 place-items-center bg-linear-to-br from-[#6D1F3B] to-[#481329] text-[#E9DCCB]"><BookOpen size={30} /></div>
          <div className="space-y-2 p-3"><h3 className="font-semibold">{c.title}</h3>
            {!staff && pct[c.regId] != null && <><progress className="bar" value={pct[c.regId]} max={100} /><p className="muted text-xs">{pct[c.regId]} %</p></>}
            <button className="btn" onClick={() => staff ? go('Mes cours') : openCourse(c.regId)}>{t(staff ? 'Voir' : 'Continuer')}</button></div>
        </article>)}</div>{!(staff ? courses : active).length && none}
      </Box>
      <Box title="Prochains événements" page="Événements" go={go}>{next.length ? next.map(e => <p key={e.id} className="row"><b>{e.title}</b><span className="muted">{String(e.date).slice(0, 10)} {e.place}</span></p>) : none}</Box>
      {!staff && <Box wide title="Ma progression" page="Mes cours" go={go}>{Object.keys(pct).length ? mine.filter(c => pct[c.regId] != null).map(c => <div key={c.id} className="space-y-1 text-sm"><p className="flex justify-between"><span>{c.title}</span><b>{pct[c.regId]} %</b></p><progress className="bar" value={pct[c.regId]} max={100} /></div>) : none}</Box>}
      <Box title="Activité récente" page="Notifications" go={go}>{notes.length ? [...notes].reverse().slice(0, 4).map(n => <p key={n.id} className="row">{n.message}</p>) : none}</Box>
      <Box wide={staff} title="Devoirs à rendre" page="Devoirs" go={go}>{tasks.length ? tasks.map(w => <p key={w.id} className="row"><b>{w.title}</b><span className="muted">{String(w.due).slice(0, 10)}</span><span className="rounded-full bg-[#F3E7EC] px-2 text-xs text-[#6D1F3B]">{t(status(w))}</span></p>) : none}</Box>
    </div>
  </>;
}
