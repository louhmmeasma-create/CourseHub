import { useEffect, useState, FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { FileUp, FileCheck } from 'lucide-react';
import './index.css';
import AuthPage from './AuthPage';
import { t, lang, Lang } from './i18n';
import { PdfUpload, PdfDownload, LessonFile } from './pdf';
import Chat from './Chat';
import Progress from './Progress';
import { AnimatedList } from '@/components/ui/animated-list';
import {
  Bell,
  Calendar,
  ShieldAlert,
  UserCheck,
  Clock,
  BookOpen,
  Award,
  Download,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { Sidebar, Header, Dashboard, LangMenu, menuForRole } from './shell';

type Account = { token: string; user: { id: number; name: string; role: string } };
const read = (): Account[] => { try { return JSON.parse(localStorage.accounts ?? '[]'); } catch { return []; } };
const form = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
const Btn = ({
  children,
  onClick,
  type = 'button',
  tone,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  tone?: 'ok' | 'danger' | 'gray' | 'soft';
}) => (
  <button
    className={tone ? (tone === 'soft' ? 'btn-soft' : `btn btn-${tone}`) : 'btn'}
    type={type}
    onClick={onClick}
  >
    {children}
  </button>
);
const roles: Record<string, string> = { ADMIN: 'Admin', INSTRUCTOR: 'Formateur', STUDENT: 'Étudiant' };

// Réduit la photo avant de l'envoyer au serveur
const shrink = async (src: string) => {
  const img = new Image(); img.src = src; await img.decode();
  const k = Math.min(1, 256 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
};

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
  const langs = <LangMenu code={code} onChange={l => { localStorage.lang = l; setCode(l); }} />;

  if (!account || adding) return <>
    <div className="fixed right-3 top-3 z-50 flex gap-2">{langs}{adding && account && <Btn tone="gray" onClick={() => { history.replaceState(null, '', '/'); setAdding(false); }}>{t('Annuler')}</Btn>}</div>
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
  const staff = user.role !== 'STUDENT', admin = user.role === 'ADMIN', instructor = user.role === 'INSTRUCTOR';
  const [page, setPage] = useState('Tableau de bord');
  const [courseModal, setCourseModal] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<string>(() => localStorage.getItem(`azule-avatar-${user.id}`) || '');
  const [courses, setCourses] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [regs, setRegs] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [instructors, setInstructors] = useState<any[]>([]);
  const [certs, setCerts] = useState<any[]>([]);
  const [certRules, setCertRules] = useState<{ minLessonPct: number; minAvgGrade: number; requireValidation: boolean }>({
    minLessonPct: 100,
    minAvgGrade: 10,
    requireValidation: true,
  });
  const [events, setEvents] = useState<any[]>([]);
  const [works, setWorks] = useState<any[]>([]);
  const [subs, setSubs] = useState<{ id: number; rows: any[] } | null>(null);
  const [open, setOpen] = useState<any>(null);
  const [plan, setPlan] = useState<{ id: number; title: string; rows: any[] } | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [usersFilter, setUsersFilter] = useState<'ALL' | 'STUDENT' | 'INSTRUCTOR'>('ALL');
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<any>(null);
  const [myProfile, setMyProfile] = useState<any>(null);
  const [info, setInfo] = useState('');
  const [small, setSmall] = useState(localStorage.sidebar === 'small');
  const [query, setQuery] = useState('');
  const [mobile, setMobile] = useState(false);
  useEffect(() => { localStorage.sidebar = small ? 'small' : 'large'; }, [small]);

  const api = async (url: string, method = 'GET', body?: unknown) => {
    const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401) { logout(); throw new Error('Session expirée'); }
    const data = await r.json().catch(() => null);
    if (r.status >= 500 || data === null) throw new Error('Impossible de charger les données. Réessayez dans un instant.');
    if (!r.ok) throw new Error(data.error);
    return data;
  };
  const run = async (f: () => Promise<unknown>) => { try { setError(''); setInfo(''); await f(); } catch (e: any) { setError(t(e.message)); } };
  const load = async () => {
    setCourses(await api('/courses'));
    setNotes(await api('/notifications'));
    setCerts(await api('/certificates'));
    setCertRules(await api('/certificates/rules'));
    if (admin) {
      setPending(await api('/users/pending'));
      setStudents(await api('/students'));
      setInstructors(await api('/instructors'));
      setUsers(await api('/accounts'));
    } else if (instructor) {
      setRegs(await api('/registrations'));
      setStudents(await api('/students'));
    }
    setEvents(await api('/events'));
    if (user.role === 'STUDENT') api('/me/profile').then(setMyProfile).catch(e => setError(t(e.message)));
    setWorks(await api('/assignments'));
  };
  const act = (url: string, method: string, body?: unknown) => run(async () => { await api(url, method, body); await load(); });
  const submit = (url: string, method: string) => (e: FormEvent<HTMLFormElement>) => { const el = e.currentTarget, b = form(e); run(async () => { await api(url, method, b); el.reset(); await load(); setInfo(t('Modification enregistrée')); }); };
  useEffect(() => { run(load); const timer = setInterval(() => api('/notifications').then(setNotes).catch(() => {}), 10000); return () => clearInterval(timer); }, []);

  const allowedPages = menuForRole(user.role).map(m => m[0]);
  useEffect(() => {
    if (!allowedPages.includes(page)) setPage('Tableau de bord');
  }, [user.role, page]);

  useEffect(() => {
    if (user.role === 'STUDENT' && profilePhoto) shrink(profilePhoto).then(photo => api('/me/photo', 'PUT', { photo })).catch(() => {});
  }, []);

  const showLessons = (id: number) => run(async () => setOpen({ id, ...(await api('/progress/' + id)) }));
  const showPlan = async (id: number, title: string) => setPlan({ id, title, rows: await api(`/courses/${id}/lessons`) });
  const addLesson = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const el = e.currentTarget, data = new FormData(el), current = plan!;
    const module = current.title.slice(0, 100), title = String(data.get('title')).trim();
    const pdf = data.get('pdf') as File;
    run(async () => {
      if (pdf.size > 5 * 1024 * 1024) throw new Error('Le PDF doit faire moins de 5 Mo.');
      await api(`/courses/${current.id}/lessons`, 'POST', { module, title });
      el.reset();
      el.querySelector('.pdf-pick')!.classList.remove('has-file');
      const rows: any[] = await api(`/courses/${current.id}/lessons`);
      setPlan({ ...current, rows });
      if (pdf.size) {
        const lesson = rows.filter(l => l.module === module && l.title === title).pop();
        const r = await fetch(`/api/lessons/${lesson.id}/file?name=${encodeURIComponent(pdf.name)}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/pdf' }, body: pdf }).catch(() => null);
        if (!r?.ok) throw new Error('Leçon ajoutée, mais le PDF n’a pas été envoyé. Utilisez « Joindre un PDF » sur la leçon.');
      }
      setInfo(t('Modification enregistrée'));
    });
  };
  const certificate = (id: number) => run(async () => {
    const r = await fetch(`/api/certificates/${id}/download`, { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) {
      const d = await r.json().catch(() => null);
      throw new Error(d?.error || 'Certificat indisponible');
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await r.blob());
    a.download = `certificat-azule-${id}.pdf`;
    a.click();
  });

  const unread = notes.filter(n => !n.read).length;
  const mine = courses.filter(c => c.regId);
  const availableCourses = courses.filter(c => !c.regId && c.status === 'PUBLISHED');
  const qLower = query.toLowerCase();
  const foundStaffCourses = courses.filter(c => c.title.toLowerCase().includes(qLower));
  const foundMine = mine.filter(c => c.title.toLowerCase().includes(qLower));
  const foundCatalog = availableCourses.filter(c => c.title.toLowerCase().includes(qLower));
  const pendingRegs = regs.filter(r => r.status === 'PENDING');
  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(qLower) || (s.course && s.course.toLowerCase().includes(qLower))
  );
  const filteredUsers = users.filter(u => String(u.name || '').toLowerCase().includes(qLower) || String(u.email || '').toLowerCase().includes(qLower));
  const empty = <p className="muted text-[15px]">{t('Aucun élément disponible')}</p>;

  const go = (p: string) => {
    if (!allowedPages.includes(p)) return;
    setPage(p);
    setOpen(null);
    setSubs(null);
    setPlan(null);
    setProfile(null);
    setError('');
    setInfo('');
    setMobile(false);
  };

  const handleSearch = (q: string) => {
    setQuery(q);
    if (page === 'Utilisateurs' || page === 'Catalogue' || (!admin && page === 'Étudiants')) return;
    setPage(admin ? 'Cours' : 'Mes cours');
  };

  const statusLabel = (s: string) =>
    s === 'PUBLISHED' ? t('Publié')
      : s === 'COMPLETED' ? t('Terminés')
      : s === 'DRAFT' ? t('Brouillon')
      : s === 'CONFIRMED' ? t('Approuvé')
      : s === 'PENDING' ? t('En attente')
      : s === 'REJECTED' ? t('Refusé')
      : s === 'CANCELLED' ? t('Annulé')
      : s;

  const PendingRequestsBlock = () => {
    if (!staff || (!pending.length && !pendingRegs.length)) return null;
    return (
      <section className="card space-y-4 border-[#590D2B]/20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
              <ShieldAlert size={19} />
            </span>
            <div>
              <h2 className="font-editorial text-[20px] font-semibold">{t('Demandes et validations')}</h2>
              <p className="muted text-[14px]">{t('Alertes administratives')}</p>
            </div>
          </div>
          <span className="badge bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
            {pending.length + pendingRegs.length} {t('En attente')}
          </span>
        </div>

        {pending.length > 0 && (
          <div className="space-y-2.5">
            <p className="muted flex items-center gap-2 text-[14px] font-semibold">
              <UserCheck size={16} /> {t('Nouvelles demandes de création de compte')}
            </p>
            <div className="space-y-2.5">
              {pending.map(u => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E9E7] bg-[#FAF8F5]/75 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.02]"
                >
                  <span className="flex-1 text-[15px]">
                    <b className="text-[#292329] dark:text-[#F6F1F4]">{u.name}</b>{' '}
                    <span className="muted">({u.email})</span> ·{' '}
                    <span className="badge bg-[#F1EDE6] text-[#430A20] dark:bg-[#332B23] dark:text-[#EEE5D4]">
                      {t(roles[u.role])}
                    </span>
                  </span>
                  <div className="flex gap-2">
                    <Btn tone="ok" onClick={() => act(`/users/${u.id}/approve`, 'PUT')}>{t('Valider')}</Btn>
                    <Btn tone="danger" onClick={() => act(`/users/${u.id}`, 'DELETE')}>{t('Refuser')}</Btn>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {pendingRegs.length > 0 && (
          <div className="space-y-2.5">
            <p className="muted flex items-center gap-2 text-[14px] font-semibold">
              <Clock size={16} /> {t('Demandes en attente de validation')}
            </p>
            <div className="space-y-2.5">
              {pendingRegs.map(r => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E9E7] bg-[#FAF8F5]/75 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.02]"
                >
                  <span className="flex-1 text-[15px]">
                    <b>{r.student}</b> <span className="muted">→</span> {r.course}
                  </span>
                  <div className="flex gap-2">
                    <Btn tone="soft" onClick={() => { setProfile(r); api(`/registrations/${r.id}/photo`).then(d => setProfile((p: any) => p && p.id === r.id ? { ...p, photo: d.photo } : p)).catch(() => {}); run(async () => { const details = await api(`/registrations/${r.id}/profile`); setProfile((p: any) => p && p.id === r.id ? { ...p, details } : p); }); }}>{t('Voir le profil')}</Btn>
                    <Btn tone="ok" onClick={() => act(`/registrations/${r.id}/approve`, 'PUT')}>{t('Approuver')}</Btn>
                    <Btn tone="danger" onClick={() => act(`/registrations/${r.id}/reject`, 'PUT')}>{t('Refuser')}</Btn>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  };

  const renderCourseCard = (c: any) => (
    <div className="card flex flex-col justify-between gap-4 transition-all hover:border-[#590D2B]/25" key={c.id}>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
            <BookOpen size={18} />
          </span>
          <span className="badge bg-[#F1EDE6] text-[#430A20] dark:bg-[#332B23] dark:text-[#EEE5D4]">
            {statusLabel(!staff && c.regStatus ? c.regStatus : c.status)}
          </span>
        </div>
        <h3 className="font-editorial text-[19px] font-semibold leading-snug">{c.title}</h3>
        <p className="muted text-[14.5px]">
          {c.instructor} · {c.seats} {t('places')}
          {c.features ? <><br /><span className="text-[14px]">{c.features}</span></> : null}
        </p>
        {c.mentoring === true && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#B9CBC5] bg-[#E8EFEC] px-2.5 py-1 text-xs font-semibold text-[#590D2B] dark:border-[#3D524C] dark:bg-[#22302C] dark:text-[#B5CCC5]">
            <span aria-hidden="true">✦</span> Mentorat inclus
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-[#E4E9E7] pt-3 dark:border-white/[0.08]">
        {!staff && ['PENDING', 'CONFIRMED'].includes(c.regStatus) && (
          <Btn tone="gray" onClick={() => confirm(t('Annuler') + ' ?') && act(`/registrations/${c.regId}/cancel`, 'PUT')}>{t('Annuler')}</Btn>
        )}
        {!staff && !c.regId && <Btn onClick={() => act('/registrations', 'POST', { courseId: c.id })}>{t('S’inscrire')}</Btn>}
        {!staff && ['CONFIRMED', 'COMPLETED'].includes(c.regStatus) && (
          <Btn tone="soft" onClick={() => showLessons(c.regId)}>{t('Voir les leçons')}</Btn>
        )}
        {instructor && (
          <>
            {instructor && <><Btn tone="soft" onClick={() => run(() => showPlan(c.id, c.title))}>{t('Leçons')}</Btn>
            <Btn tone="gray" onClick={() => act(`/courses/${c.id}/duplicate`, 'POST')}>{t('Dupliquer')}</Btn></>}
            {c.status === 'DRAFT' && <Btn tone="ok" onClick={() => run(async () => { await api(`/courses/${c.id}/publish`, 'PUT'); await load(); setInfo(t('Cours publié avec succès')); })}>{t('Publier')}</Btn>}
            <Btn tone="gray" onClick={() => { const title = prompt(t('Titre'), c.title); const capacity = title && prompt(t('Capacité'), String(c.capacity)); if (title && capacity) act(`/courses/${c.id}`, 'PUT', { title, capacity }); }}>{t('Modifier')}</Btn>
            <Btn tone="danger" onClick={() => confirm(t('Supprimer') + ' ?') && act(`/courses/${c.id}`, 'DELETE')}>{t('Supprimer')}</Btn>
          </>
        )}
      </div>
    </div>
  );

  const CertRulesBanner = () => (
    <div className="card flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5]/70 dark:bg-white/[0.03]">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-xl bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
          <Award size={19} />
        </span>
        <div>
          <p className="text-[15px] font-semibold">{t('Conditions de délivrance des certificats')}</p>
          <p className="muted text-[14px]">
            {t('Progression minimale (%)')} : <b>{certRules.minLessonPct}%</b> · {t('Note minimale (/20)')} : <b>{certRules.minAvgGrade}/20</b>
            {certRules.requireValidation ? ` · ${t('Validation par le formateur requise')}` : ''}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-bg min-h-screen md:flex" style={localStorage.getItem(`azule-bg-${user.id}`) ? { '--app-bg': `url(${localStorage.getItem(`azule-bg-${user.id}`)})` } as Record<string, string> : undefined}>
      {mobile && <div className="fixed inset-0 z-30 bg-[#292329]/40 backdrop-blur-[1px] md:hidden" onClick={() => setMobile(false)} />}
      <Sidebar
        page={page}
        go={go}
        role={user.role}
        small={small}
        setSmall={setSmall}
        dark={dark}
        toggleDark={toggleDark}
        logout={logout}
        mobile={mobile}
        closeMobile={() => setMobile(false)}
        unread={unread}
      />

      <main className="min-w-0 flex-1 space-y-6 px-4 py-5 sm:px-7 md:px-9 md:py-7">
        <Header
          user={user}
          accounts={accounts}
          query={query}
          search={handleSearch}
          langs={langs}
          dark={dark}
          toggleDark={toggleDark}
          unread={unread}
          go={go}
          switchTo={switchTo}
          add={add}
          logout={logout}
          burger={() => setMobile(true)}
        />

        {error && (
          <div role="alert" className="card flex flex-wrap items-center gap-3 border-[#F5D2DA] bg-[#FBE6EB]/70 text-[#8E233F] dark:border-[#4B222E] dark:bg-[#3B1B24]/60 dark:text-[#F4A7B9]">
            <span className="flex-1 text-[15px] font-medium">{error}</span>
            <Btn tone="soft" onClick={() => run(load)}>{t('Réessayer')}</Btn>
          </div>
        )}
        {info && (
          <p role="status" className="card border-[#D8E4E0] bg-[#E8EFEC]/80 text-[15px] font-medium text-[#590D2B] dark:border-[#23422E] dark:bg-[#24312D]/60 dark:text-[#B5CCC5]">
            {info}
          </p>
        )}

        {page === 'Tableau de bord' && (
          <div className="space-y-5">
                        <Dashboard
              role={user.role}
              courses={courses}
              works={works}
              events={events}
              notes={notes}
              certs={certs}
              studentsCount={students.length}
              users={users}
              api={api}
              go={go}
              openCourse={id => { go('Mes cours'); setQuery(''); showLessons(id); }}
            />
          </div>
        )}

        {(page === 'Cours' || page === 'Mes cours' || page === 'Catalogue') && (
          <div className="space-y-6">
            {staff ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-editorial text-[22px] font-semibold">{t(admin ? 'Cours' : 'Mes cours')}</h2>
                    <p className="muted mt-1 text-sm">{admin ? t('Consultation des cours de la plateforme.') : t('Gérez vos formations.')}</p>
                  </div>
                  {instructor && <Btn onClick={() => setCourseModal(true)}><span className="inline-flex items-center gap-2">＋ {t('Ajouter un cours')}</span></Btn>}
                </div>
                <section className="course-overview grid gap-3 sm:grid-cols-3" aria-label={t('Aperçu des cours')}>
                  <div className="course-metric">
                    <span className="course-metric-label">{t('Total des cours')}</span>
                    <strong>{courses.length}</strong>
                    <span className="course-metric-note">{t('Toutes les formations')}</span>
                  </div>
                  <div className="course-metric">
                    <span className="course-metric-label">{t('Cours publiés')}</span>
                    <strong>{courses.filter(c => c.status === 'PUBLISHED').length}</strong>
                    <span className="course-metric-note">{t('Disponibles aux étudiants')}</span>
                  </div>
                  <div className="course-metric">
                    <span className="course-metric-label">{t('Brouillons')}</span>
                    <strong>{courses.filter(c => c.status === 'DRAFT').length}</strong>
                    <span className="course-metric-note">{t('À finaliser')}</span>
                  </div>
                </section>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {foundStaffCourses.length ? foundStaffCourses.map(renderCourseCard) : <div className="card col-span-full">{empty}</div>}
                </div>
              </>
            ) : (
              <>
                {page !== 'Catalogue' ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-editorial text-[22px] font-semibold">{t('Mes formations')}</h2>
                    <span className="badge bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
                      {foundMine.length} {t('Cours')}
                    </span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {foundMine.length ? foundMine.map(renderCourseCard) : <div className="card col-span-full">{empty}</div>}
                  </div>
                </div>
                ) : (
                <div className="space-y-4">
                  <h2 className="font-editorial text-[22px] font-semibold">{t('Catalogue des cours disponibles')}</h2>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {foundCatalog.length ? foundCatalog.map(renderCourseCard) : <div className="card col-span-full">{empty}</div>}
                  </div>
                </div>
                )}
              </>
            )}

            {open && (
              <div className="card space-y-3">
                {!open.lessons.length && <p className="muted py-3">{t('Aucune leçon pour le moment. Le formateur doit en ajouter.')}</p>}
                <Progress percent={open.percent} lessons={open.lessons} actions={(l, next) => (
                  <span className="flex flex-wrap items-center gap-3">
                    <LessonFile id={l.id} token={token} />
                    {l.done ? <span className="badge bg-[#F6E8EF] text-[#590D2B] dark:bg-[#381E2C] dark:text-[#E8B4CB]">{t('Terminée')}</span>
                      : !staff && <Btn tone={next ? undefined : 'soft'} onClick={() => run(async () => { await api(`/progress/${open.id}/lessons/${l.id}`, 'PUT'); await load(); await showLessons(open.id); })}>{t('Terminer')}</Btn>}
                  </span>)} />
              </div>
            )}

            {plan && (
              createPortal(<div className="azule-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setPlan(null); }}>
                <section role="dialog" aria-modal="true" className="azule-modal card max-h-[88vh] w-full max-w-lg space-y-4 overflow-y-auto">
                  <div className="flex items-start justify-between gap-3">
                    <b className="font-editorial text-[24px]">{plan.title}</b>
                    <button type="button" className="icon-btn" aria-label={t('Annuler')} onClick={() => setPlan(null)}>×</button>
                  </div>
                  {error && <p role="alert" className="text-sm font-medium text-[#8E233F] dark:text-[#F4A7B9]">{error}</p>}
                  <div className="space-y-2">
                    {plan.rows.length ? plan.rows.map(l => (
                      <div key={l.id} className="row items-center">
                        <span className="flex-1">{l.title}</span>
                        <LessonFile id={l.id} token={token} edit />
                        <button type="button" className="btn btn-danger !px-3" aria-label={t('Supprimer')} title={t('Supprimer')} onClick={() => confirm(t('Supprimer') + ' ?') && run(async () => { await api(`/courses/${plan.id}/lessons/${l.id}`, 'DELETE'); await showPlan(plan.id, plan.title); })}><Trash2 size={17} /></button>
                      </div>
                    )) : empty}
                  </div>
                  <form key={plan.id} className="space-y-2.5 border-t border-[#E4E9E7] pt-3 dark:border-white/[0.08]" onSubmit={addLesson}>
                    <input name="title" required minLength={2} maxLength={120} placeholder={t('Titre de la leçon')} />
                    <div className="grid grid-cols-2 gap-2.5">
                    <label className="pdf-pick" title="PDF" aria-label="PDF">
                      <input name="pdf" type="file" accept="application/pdf" className="sr-only" onChange={e => { const l = e.currentTarget.parentElement!; l.classList.toggle('has-file', !!e.currentTarget.files?.length); l.title = e.currentTarget.files?.[0]?.name ?? 'PDF'; }} />
                      <FileUp size={22} className="pdf-empty" aria-hidden="true" /><FileCheck size={22} className="pdf-full" aria-hidden="true" />
                    </label>
                    <button type="submit" className="btn btn-ok w-full">{t('Ajouter')}</button>
                    </div>
                  </form>
                </section>
              </div>, document.body)
            )}

            {staff && courseModal && (
              createPortal(<div className="azule-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setCourseModal(false); }}>
                <section role="dialog" aria-modal="true" aria-labelledby="course-modal-title" className="azule-modal card w-full max-w-xl space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#5C756D]">AZULE · FORMATION</p>
                      <h3 id="course-modal-title" className="font-editorial text-2xl font-semibold">{t('Nouveau cours')}</h3>
                      <p className="muted mt-1 text-sm">Ajoutez les informations essentielles et choisissez le formateur.</p>
                    </div>
                    <button type="button" className="icon-btn" aria-label="Fermer" onClick={() => setCourseModal(false)}>×</button>
                  </div>
                  <form className="space-y-3" onSubmit={e => { const el = e.currentTarget, b = form(e); run(async () => { await api('/courses', 'POST', { title: b.title, type: b.type, capacity: +b.capacity, durationH: +b.durationH, mentoring: !!b.mentoring, instructorId: b.instructorId ? +b.instructorId : undefined }); el.reset(); setCourseModal(false); await load(); setInfo(t('Modification enregistrée')); }); }}>
                    <label className="block space-y-1 text-sm font-medium"><span>{t('Titre')}</span><input name="title" placeholder="Ex. Développement Web" required minLength={3} /></label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block space-y-1 text-sm font-medium"><span>Format</span><select name="type"><option value="ONLINE">{t('En ligne')}</option><option value="INPERSON">{t('Présentiel')}</option><option value="HYBRID">{t('Hybride')}</option></select></label>
                      <label className="block space-y-1 text-sm font-medium"><span>{t('Capacité')}</span><input name="capacity" type="number" min={1} placeholder="30" required /></label>
                      <label className="block space-y-1 text-sm font-medium"><span>{t('Durée (heures)')}</span><input name="durationH" type="number" min={1} placeholder="20" required /></label>
                      {admin && <label className="block space-y-1 text-sm font-medium"><span>Formateur responsable</span><select name="instructorId" required defaultValue=""><option value="" disabled>{t('Choisir un formateur')}</option>{(instructors.length ? instructors : users.filter(u => u.role === 'INSTRUCTOR')).map(u => <option key={u.id} value={u.id}>{u.name} {u.email ? `(${u.email})` : ''}</option>)}</select></label>}
                    </div>
                    <label className="flex items-center gap-2 rounded-xl bg-[#FAF8F5] p-3 text-sm dark:bg-white/[0.04]"><input name="mentoring" type="checkbox" className="size-4 accent-[#590D2B]" /><span>Inclure un accompagnement / mentorat</span></label>
                    <div className="flex justify-end gap-2 border-t border-[#E4E9E7] pt-3 dark:border-white/10"><Btn tone="gray" onClick={() => setCourseModal(false)}>{t('Annuler')}</Btn><Btn type="submit">{t('Créer le cours')}</Btn></div>
                  </form>
                </section>
              </div>, document.body)
            )}
          </div>
        )}

        {(page === 'Devoirs' || page === 'Tests') && (
          <div className="space-y-4">
            <h2 className="font-editorial text-[22px] font-semibold">{t(page)}</h2>
            {works.map(w => (
              <div className="card space-y-3" key={w.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[17px] font-semibold text-[#292329] dark:text-[#F6F1F4]">{w.title}</h3>
                    <p className="muted text-[14.5px]">{w.course} · {w.due}</p>
                  </div>
                  <span className="badge bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
                    {String(w.due).slice(0, 10)}
                  </span>
                </div>
                {w.instructions && <p className="text-[15px] leading-relaxed">{w.instructions}</p>}
                {!staff && (w.grade != null ? (
                  <p className="rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 text-[15px] dark:bg-white/[0.04]">
                    <b>{t('Note')} :</b> {w.grade}/20 {w.feedback ? `— ${w.feedback}` : ''}
                  </p>
                ) : (
                  <form className="space-y-2.5" onSubmit={submit(`/assignments/${w.id}/submit`, 'PUT')}>
                    <textarea name="answer" required maxLength={2000} defaultValue={w.answer ?? ''} placeholder={t('Votre réponse')} />
                    <Btn type="submit">{t('Rendre')}</Btn>
                  </form>
                ))}
                {!staff && <div className="flex flex-wrap items-center gap-3">
                  {w.grade == null && <PdfUpload id={w.id} token={token} done={() => run(load)} />}
                  {w.answer && <PdfDownload id={w.id} student={user.id} token={token} />}
                </div>}
                {staff && <Btn tone="soft" onClick={() => run(async () => setSubs({ id: w.id, rows: await api(`/assignments/${w.id}/submissions`) }))}>{t('Voir les rendus')}</Btn>}
                {subs?.id === w.id && (subs!.rows.length ? subs!.rows.map(s => (
                  <form key={s.studentId} className="space-y-2.5 border-t border-[#E4E9E7] pt-3 dark:border-white/[0.08]" onSubmit={submit(`/assignments/${w.id}/grade/${s.studentId}`, 'PUT')}>
                    <p className="text-[15px]"><b>{s.student}</b> : {s.answer}</p>
                    {page === 'Devoirs' && <PdfDownload id={w.id} student={s.studentId} token={token} />}
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input name="grade" type="number" min={0} max={20} step="0.25" required defaultValue={s.grade ?? ''} placeholder={t('Note')} />
                      <input name="feedback" defaultValue={s.feedback ?? ''} placeholder={t('Commentaire')} />
                    </div>
                    <Btn type="submit" tone="ok">{t('Enregistrer')}</Btn>
                  </form>
                )) : empty)}
              </div>
            ))}
            {!works.length && <div className="card">{empty}</div>}
            {staff && (
              <form className="card max-w-md space-y-3" onSubmit={submit('/assignments', 'POST')}>
                <h3 className="font-editorial text-[20px] font-semibold">{t('Ajouter')}</h3>
                <select name="courseId" required>{courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
                <input type="hidden" name="kind" value={page === 'Tests' ? 'TEST' : 'TASK'} />
                <input name="title" required minLength={2} placeholder={t('Titre')} />
                <input name="instructions" placeholder={t('Consignes')} />
                <input name="due" type="date" required aria-label={t('Date')} />
                <Btn type="submit">{t('Ajouter')}</Btn>
              </form>
            )}
          </div>
        )}

        {page === 'Messages' && !admin && <Chat api={api} me={user.id} />}

        {page === 'Certificats' && (
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
                <Award size={19} />
              </span>
              <h2 className="font-editorial text-[22px] font-semibold">{t('Certificats')}</h2>
            </div>

            <CertRulesBanner />

            {certs.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {certs.map(c => (
                  <div className="card flex flex-col justify-between gap-4" key={c.regId}>
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="badge bg-[#F1EDE6] text-[#430A20] dark:bg-[#332B23] dark:text-[#EEE5D4]">
                          {c.certStatus === 'ISSUED'
                            ? t('Certificat délivré')
                            : c.certStatus === 'REVOKED'
                              ? t('Certificat révoqué')
                              : c.eligible
                                ? t(c.requested ? 'Certificat demandé' : 'En attente de validation')
                                : t('Conditions non satisfaites')}
                        </span>
                        {c.certNumber && (
                          <span className="font-mono text-[13.5px] font-semibold text-[#590D2B] dark:text-[#B5CCC5]">
                            {c.certNumber}
                          </span>
                        )}
                      </div>
                      <h3 className="font-editorial text-[19px] font-semibold">{c.course}</h3>
                      <p className="muted text-[14.5px]">
                        {staff ? <><b>{c.student}</b> ({c.studentEmail}) · </> : null}
                        {t('Formateur')} : <b>{c.instructor}</b>
                      </p>
                      <div className="flex flex-wrap gap-3 text-[14px]">
                        <span>{t('Progression')} : <b>{c.lessonPct}%</b></span>
                        {c.totalAssignments > 0 && (
                          <span>
                            {t('Moyenne')} : <b>{c.avgGrade != null ? `${c.avgGrade}/20` : '—'}</b> ({c.gradedCount}/{c.totalAssignments})
                          </span>
                        )}
                        {c.issuedAt && <span>{t('Date d’obtention')} : <b>{c.issuedAt}</b></span>}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-[#E4E9E7] pt-3 dark:border-white/[0.08]">
                      {c.certStatus === 'ISSUED' && (
                        <Btn onClick={() => certificate(c.regId)}>
                          <Download size={16} />
                          {t('Télécharger le PDF')}
                        </Btn>
                      )}
                      {instructor && c.certStatus !== 'ISSUED' && c.eligible && (
                        <Btn tone="ok" onClick={() => act(`/certificates/${c.regId}/validate`, 'POST')}>
                          <CheckCircle2 size={16} />
                          {t(c.requested ? 'Délivrer le certificat' : 'Valider l’éligibilité')}
                        </Btn>
                      )}
                      {!staff && c.certStatus !== 'ISSUED' && c.certStatus !== 'REVOKED' && c.regStatus === 'COMPLETED' && (
                        c.requested ? <span className="muted">{t('Demande envoyée au formateur')}</span>
                          : <Btn onClick={() => act(`/certificates/${c.regId}/request`, 'POST')}>{t('Demander le certificat')}</Btn>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : <div className="card">{empty}</div>}
          </div>
        )}

        {page === 'Événements' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
                <Calendar size={19} />
              </span>
              <h2 className="font-editorial text-[22px] font-semibold">{t('Événements')}</h2>
            </div>
            {instructor && <form className="card grid gap-3 sm:grid-cols-4" onSubmit={submit('/events', 'POST')}>
              <input name="title" required minLength={2} aria-label={t('Titre')} placeholder={t('Titre')} />
              <input name="date" type="date" required aria-label="Date" />
              <input name="place" aria-label={t('Lieu')} placeholder={t('Lieu')} />
              <Btn type="submit">{t('Ajouter')}</Btn>
            </form>}
            {events.length ? events.map(v => (
              <div className="card flex flex-wrap items-center gap-3" key={v.id}>
                <span className="rounded-xl bg-[#E8EFEC] px-3 py-1.5 text-[13.5px] font-semibold text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
                  {v.date}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[16px]">{v.title}</b>
                  {v.place && <span className="muted text-[14px]">{v.place}</span>}
                </span>
              </div>
            )) : (
              <div className="card flex flex-col items-center justify-center gap-2 py-8 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
                  <Calendar size={20} />
                </span>
                <p className="muted text-[15px]">{t('Aucun élément disponible')}</p>
              </div>
            )}
          </div>
        )}

        {profile && (() => {
          const rows = students.filter(x => x.name === profile.student);
          const info = rows.find(x => x.regId === profile.id) ?? rows[0];
          const mineRows = rows.filter(x => x.email === info?.email);
          const decide = (action: string) => { setProfile(null); act(`/registrations/${profile.id}/${action}`, 'PUT'); };
          return (
            <div className="azule-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setProfile(null); }}>
              <section role="dialog" aria-modal="true" className="azule-modal card w-full max-w-md space-y-4 text-center">
                <div className="flex justify-end"><button type="button" className="icon-btn" aria-label={t('Annuler')} onClick={() => setProfile(null)}>×</button></div>
                <div className="settings-avatar mx-auto">{profile.photo ? <img src={profile.photo} alt="" /> : String(profile.student).charAt(0).toUpperCase()}</div>
                <div>
                  <h3 className="font-editorial text-[24px] font-semibold">{profile.student}</h3>
                  <p className="muted">{info?.email}</p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {mineRows.map(x => <span key={x.regId} className="badge bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">{x.course} · {statusLabel(x.regStatus)}</span>)}
                </div>
                <dl className="space-y-2 text-start">
                  {([['Établissement et filière', 'school'], ['Niveau d’études', 'studyLevel'], ['Présentation', 'bio']] as const).map(([label, key]) => (
                    <div key={key} className="rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 dark:bg-white/[0.04]">
                      <dt className="muted text-sm">{t(label)}</dt>
                      <dd className="whitespace-pre-wrap break-words">{profile.details ? profile.details[key] || t('Non renseigné') : '…'}</dd>
                    </div>
                  ))}
                </dl>
                <div className="grid grid-cols-2 gap-2.5">
                  <Btn tone="ok" onClick={() => decide('approve')}>{t('Approuver')}</Btn>
                  <Btn tone="danger" onClick={() => decide('reject')}>{t('Refuser')}</Btn>
                </div>
              </section>
            </div>
          );
        })()}

        {page === 'Notifications' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-[#E8EFEC] text-[#590D2B] dark:bg-[#24312D] dark:text-[#B5CCC5]">
                  <Bell size={19} />
                </span>
                <h2 className="font-editorial text-[22px] font-semibold">{t('Notifications')}</h2>
              </div>
              <Btn tone="gray" onClick={() => act('/notifications/read-all', 'PUT')}>{t('Tout marquer comme lu')}</Btn>
            </div>

            <PendingRequestsBlock />

            <div className="space-y-3">
              <h3 className="muted text-[14px] font-semibold uppercase tracking-wider">{t('Notifications classiques')}</h3>
              {notes.length ? (
                <AnimatedList delay={200} className="items-stretch gap-2.5">
                  {[...notes].reverse().map(n => (
                    <div
                      key={n.id}
                      className={`card flex w-full items-center gap-3 py-3.5 ${
                        n.read
                          ? 'opacity-70'
                          : 'border-[#590D2B]/25 bg-white font-medium dark:border-[#8FAAA1]/25'
                      }`}
                    >
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${
                          n.read ? 'bg-[#E6E0DB] dark:bg-white/20' : 'bg-[#590D2B] dark:bg-[#B5CCC5]'
                        }`}
                      />
                      <Bell size={17} className="shrink-0 text-[#590D2B] dark:text-[#B5CCC5]" />
                      <span className="flex-1 text-[15px]">{n.message}</span>
                      <span className="badge bg-[#FAF8F5] text-[#746B70] dark:bg-white/[0.07] dark:text-[#BDB3BC]">
                        {t(n.read ? 'Lu' : 'Non lu')}
                      </span>
                    </div>
                  ))}
                </AnimatedList>
              ) : <div className="card">{empty}</div>}
            </div>
          </div>
        )}

        {page === 'Étudiants' && !admin && (
          <div className="space-y-4">
            <h2 className="font-editorial text-[22px] font-semibold">{t('Étudiants')}</h2>
            {filteredStudents.length ? (
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredStudents.map((s, idx) => (
                  <div className="card user-card flex flex-col justify-between gap-3" key={`${s.id}-${s.regId ?? idx}`}>
                    <div className="space-y-1.5">
                      <b className="text-[16px]">{s.name}</b>
                      <p className="muted text-[14.5px]">{s.email}</p>
                      {s.course ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="badge bg-[#E8EFEC] text-[#3F554E] dark:bg-[#24312D] dark:text-[#B5CCC5]">{s.course}</span>
                          <span className="badge bg-[#F1EDE6] text-[#430A20] dark:bg-[#332B23] dark:text-[#EEE5D4]">{statusLabel(s.regStatus)}</span>
                        </div>
                      ) : (
                        <span className="badge bg-[#E8EFEC] text-[#3F554E] dark:bg-[#24312D] dark:text-[#B5CCC5]">{s.courses} {t('Cours')}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : <div className="card">{empty}</div>}
          </div>
        )}

        {page === 'Utilisateurs' && admin && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-editorial text-[22px] font-semibold">{t('Utilisateurs')}</h2>
                <p className="muted mt-1 text-sm">Gérez les étudiants et les formateurs depuis un seul espace.</p>
              </div>
              <span className="badge bg-[#E8EFEC] text-[#3F554E] dark:bg-[#24312D] dark:text-[#B5CCC5]">{users.length} {t('Utilisateurs')}</span>
            </div>
            <div className="user-filter-bar flex flex-wrap items-center gap-2" role="tablist" aria-label="Filtrer les utilisateurs">
              {([
                ['ALL', 'Tous'],
                ['STUDENT', 'Étudiants'],
                ['INSTRUCTOR', 'Formateurs'],
              ] as const).map(([value, label]) => (
                <button key={value} type="button" role="tab" aria-selected={usersFilter === value}
                  className={`user-filter ${usersFilter === value ? 'user-filter-active' : ''}`}
                  onClick={() => setUsersFilter(value)}>
                  {t(label)}
                  <span>{value === 'ALL' ? users.filter(u => u.role !== 'ADMIN').length : users.filter(u => u.role === value).length}</span>
                </button>
              ))}
            </div>
            {(() => {
              const visibleUsers = filteredUsers.filter(u => usersFilter === 'ALL' || u.role === usersFilter);
              return visibleUsers.length ? (
                <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleUsers.map(u => (
                    <div className="card user-card flex flex-col justify-between gap-4" key={u.id}>
                      <div className="flex items-start gap-3">
                        <span className="user-avatar" aria-hidden="true">{String(u.name || '?').trim().charAt(0).toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                          <b className="block truncate text-[16px]">{u.name}</b>
                          <span className="muted block truncate text-[13.5px]">{u.email}</span>
                          <span className={`badge mt-2 ${u.role === 'INSTRUCTOR' ? 'user-role-instructor' : 'user-role-student'}`}>{t(roles[u.role])}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8E4E0] pt-3 dark:border-white/[0.08]">
                        <label className="flex items-center gap-2 text-xs font-medium text-[#625A5E] dark:text-[#C8C0C5]">
                          <span>{t('Rôle')}</span>
                          <select aria-label={t('Rôle')} value={u.role}
                            onChange={e => act(`/accounts/${u.id}/role`, 'PUT', { role: e.target.value })}
                            className="!w-auto min-w-[130px] !rounded-lg !border-[#D8E4E0] !bg-white !py-1.5 !text-sm">
                            <option value="STUDENT">{t('Étudiant')}</option>
                            <option value="INSTRUCTOR">{t('Formateur')}</option>
                            <option value="ADMIN">{t('Admin')}</option>
                          </select>
                        </label>
                        <Btn tone="danger" onClick={() => confirm(t('Supprimer') + ' ' + u.name + ' ?') && act(`/accounts/${u.id}`, 'DELETE')}>{t('Supprimer')}</Btn>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <div className="card">{empty}</div>;
            })()}
          </div>
        )}

        {page === 'Paramètres' && (
          <div className="space-y-5">
            <h2 className="font-editorial text-[22px] font-semibold">{t('Paramètres')}</h2>
            <div className="settings-surface">
              <div className="settings-section">
                <div className="settings-section-heading">
                  <div>
                    <h3>{t('Profil')}</h3>
                    <p>{t('Gérez vos informations personnelles.')}</p>
                  </div>
                </div>
                <div className="settings-profile-row">
                  <div className="settings-avatar">
                    {profilePhoto ? <img src={profilePhoto} alt="Photo de profil" /> : user.name.split(' ').map(x => x[0]).slice(0,2).join('').toUpperCase()}
                  </div>
                  <label className="btn-soft inline-flex cursor-pointer items-center gap-2">
                    {profilePhoto ? t('Changer la photo') : t('Ajouter une photo')}
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 2 * 1024 * 1024) { setError('La photo doit faire moins de 2 Mo.'); e.target.value = ''; return; }
                      const reader = new FileReader();
                      reader.onload = () => { const value = String(reader.result); setProfilePhoto(value); localStorage.setItem(`azule-avatar-${user.id}`, value); setInfo(t('Photo de profil mise à jour')); if (user.role === 'STUDENT') run(async () => { await api('/me/photo', 'PUT', { photo: await shrink(value) }); setInfo(t('Photo de profil mise à jour')); }); };
                      reader.readAsDataURL(file);
                    }} />
                  </label>
                </div>
                <form className="settings-form" onSubmit={e => { const b = form(e); run(async () => { await api('/me', 'PUT', b); rename(b.name); setInfo(t('Profil mis à jour')); }); }}>
                  <label className="settings-field"><span>{t('Nom complet')}</span><input name="name" defaultValue={user.name} required minLength={2} /></label>
                  <div className="settings-meta">{t('Rôle')} : {t(roles[user.role] ?? user.role)}</div>
                  <div><Btn type="submit">{t('Enregistrer le profil')}</Btn></div>
                </form>
              </div>
              {user.role === 'STUDENT' && myProfile && <>
                <div className="settings-divider" />
                <form className="settings-section settings-form" onSubmit={e => { const b = form(e); run(async () => { await api('/me/profile', 'PUT', b); setMyProfile(b); setInfo(t('Profil mis à jour')); }); }}>
                  <div className="settings-section-heading"><div><h3>{t('Mon parcours')}</h3><p>{t('Visible par le formateur quand vous vous inscrivez.')}</p></div></div>
                  <label className="settings-field"><span>{t('Établissement et filière')}</span><input name="school" maxLength={120} defaultValue={myProfile.school ?? ''} /></label>
                  <label className="settings-field"><span>{t('Niveau d’études')}</span><input name="studyLevel" maxLength={60} defaultValue={myProfile.studyLevel ?? ''} /></label>
                  <label className="settings-field"><span>{t('Présentation')}</span><textarea name="bio" rows={3} maxLength={500} defaultValue={myProfile.bio ?? ''} /></label>
                  <div><Btn type="submit">{t('Enregistrer')}</Btn></div>
                </form>
              </>}
              <div className="settings-divider" />
              <form className="settings-section settings-form" onSubmit={e => { const b = form(e), el = e.currentTarget; if (b.next !== b.confirm) { setError(t('Les mots de passe ne correspondent pas')); return; } run(async () => { await api('/me/password', 'PUT', { current: b.current, next: b.next }); el.reset(); setInfo(t('Mot de passe modifié')); }); }}>
                <div className="settings-section-heading">
                  <div>
                    <h3>{t('Sécurité')}</h3>
                    <p>{t('Modifiez votre mot de passe pour protéger votre compte.')}</p>
                  </div>
                </div>
                <div className="settings-password-grid">
                  <label className="settings-field"><span>{t('Mot de passe actuel')}</span><input name="current" type="password" required placeholder={t('Mot de passe actuel')} /></label>
                  <label className="settings-field"><span>{t('Nouveau mot de passe')}</span><input name="next" type="password" required minLength={8} placeholder={t('Nouveau mot de passe')} /></label>
                  <label className="settings-field"><span>{t('Confirmer le mot de passe')}</span><input name="confirm" type="password" required minLength={8} placeholder={t('Confirmer le mot de passe')} /></label>
                </div>
                <div><Btn type="submit">{t('Enregistrer')}</Btn></div>
              </form>
            </div>

            <div className="settings-surface">
              <div className="settings-section settings-form">
                <div className="settings-section-heading"><div><h3>{t('Arrière-plan')}</h3><p>{t('Choisissez une image de fond.')}</p></div></div>
                <div className="flex flex-wrap gap-3">
                  <label className="btn-soft cursor-pointer">{t('Choisir une image')}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={e => {
                    const input = e.target, file = input.files?.[0], key = `azule-bg-${user.id}`;
                    if (!file) return;
                    run(async () => {
                      try {
                        const img = await createImageBitmap(file), k = Math.min(1, 1920 / img.width), c = document.createElement('canvas');
                        c.width = img.width * k; c.height = img.height * k;
                        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
                        localStorage.setItem(key, c.toDataURL('image/jpeg', 0.82));
                        setInfo(t('Arrière-plan modifié'));
                      } catch { throw new Error(t('Image illisible ou trop lourde.')); }
                      finally { input.value = ''; }
                    });
                  }} /></label>
                  <Btn onClick={() => { localStorage.removeItem(`azule-bg-${user.id}`); setInfo(t('Arrière-plan par défaut rétabli')); }}>{t('Image par défaut')}</Btn>
                </div>
              </div>
            </div>

            {admin && (
              <div className="settings-surface">
                <form
                  className="settings-section max-w-3xl space-y-3.5"
                  onSubmit={e => {
                    const b = form(e);
                    act('/certificates/rules', 'PUT', {
                      minLessonPct: Number(b.minLessonPct),
                      minAvgGrade: Number(b.minAvgGrade),
                      requireValidation: !!b.requireValidation,
                    });
                  }}
                >
                  <h3 className="font-editorial text-[20px] font-semibold">{t('Conditions de délivrance des certificats')}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-[14.5px] font-medium">
                      <span>{t('Progression minimale (%)')}</span>
                      <input name="minLessonPct" type="number" min={0} max={100} defaultValue={certRules.minLessonPct} required />
                    </label>
                    <label className="block space-y-1 text-[14.5px] font-medium">
                      <span>{t('Note minimale (/20)')}</span>
                      <input name="minAvgGrade" type="number" min={0} max={20} step="0.5" defaultValue={certRules.minAvgGrade} required />
                    </label>
                  </div>
                  <label className="flex items-center gap-2.5 text-[15px]">
                    <input name="requireValidation" type="checkbox" defaultChecked={certRules.requireValidation} className="size-4 accent-[#590D2B]" />
                    <span>{t('Validation par le formateur requise')}</span>
                  </label>
                  <Btn type="submit">{t('Enregistrer')}</Btn>
                </form>

                {certs.length > 0 && <><div className="settings-divider" /><div className="settings-section space-y-4">
                  <h3 className="font-editorial text-[20px] font-semibold">{t('Supervision des certificats')}</h3>
                  <div className="space-y-2.5">
                      {certs.map(c => (
                        <div key={c.regId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E9E7] bg-[#FAF8F5]/70 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.02]">
                          <div className="min-w-[220px] flex-1 space-y-0.5">
                            <p className="text-[15px] font-semibold">
                              {c.student} · <span className="text-[#590D2B] dark:text-[#B5CCC5]">{c.course}</span>
                            </p>
                            <p className="muted text-[14px]">
                              {t('Formateur')} : {c.instructor} · {c.lessonPct}%
                              {c.totalAssignments > 0 ? ` · ${t('Moyenne')} : ${c.avgGrade ?? '—'}/20` : ''}
                              {c.certNumber ? ` · ${c.certNumber} (${c.issuedAt})` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="badge bg-[#F1EDE6] text-[#430A20] dark:bg-[#332B23] dark:text-[#EEE5D4]">
                              {c.certStatus === 'ISSUED'
                                ? t('Certificat délivré')
                                : c.certStatus === 'REVOKED'
                                  ? t('Certificat révoqué')
                                  : c.eligible
                                    ? t('En attente de validation')
                                    : t('Conditions non satisfaites')}
                            </span>
                            {c.certStatus === 'ISSUED' && (
                              <>
                                <Btn tone="soft" onClick={() => certificate(c.regId)}>{t('Télécharger le PDF')}</Btn>
                                <Btn tone="danger" onClick={() => act(`/certificates/${c.certId}/status`, 'PUT', { status: 'REVOKED' })}>{t('Révoquer')}</Btn>
                              </>
                            )}
                            {c.certStatus === 'REVOKED' && (
                              <Btn tone="ok" onClick={() => act(`/certificates/${c.certId}/status`, 'PUT', { status: 'ISSUED' })}>{t('Rétablir')}</Btn>
                            )}
                            {instructor && !c.certStatus && c.eligible && (
                              <Btn tone="ok" onClick={() => act(`/certificates/${c.regId}/validate`, 'POST')}>{t('Valider l’éligibilité')}</Btn>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div></>}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Root />);
