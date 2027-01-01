import { ReactNode, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  User,
  BookOpen,
  ClipboardList,
  BrainCircuit,
  CalendarDays,
  History,
  Bell,
  Settings,
  Users,
  UserCog,
  GraduationCap,
  Award,
  Sun,
  Moon,
  LogOut,
  Search,
  Menu,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCircle2,
  X,
  Calendar,
  ArrowUpRight,
  MessageCircle,
} from 'lucide-react';
import { t, Lang } from './i18n';
import {
  WeeklyProgressChart,
  CourseStatsChart,
  CourseDistributionChart,
} from '@/components/DashboardCharts';

const flags: [Lang, string, ReactNode][] = [
  ['fr', 'Français', <><path fill="#fff" d="M0 0h30v20H0z" /><path fill="#0055A4" d="M0 0h10v20H0z" /><path fill="#EF4135" d="M20 0h10v20H20z" /></>],
  ['en', 'English', <><path fill="#012169" d="M0 0h30v20H0z" /><path stroke="#fff" strokeWidth="4" d="m0 0 30 20M30 0 0 20" /><path stroke="#fff" strokeWidth="7" d="M15 0v20M0 10h30" /><path stroke="#C8102E" strokeWidth="4" d="M15 0v20M0 10h30" /></>],
  ['ar', 'العربية', <><path fill="#C1272D" d="M0 0h30v20H0z" /><path fill="none" stroke="#006233" d="M15 4.5l3.2 10-8.4-6.2h10.4l-8.4 6.2z" /></>],
];
const Flag = ({ art }: { art: ReactNode }) => (
  <svg viewBox="0 0 30 20" className="h-4 w-6 rounded-[3px] shadow-2xs ring-1 ring-black/5">
    {art}
  </svg>
);

// Un seul drapeau visible ; les autres s'ouvrent au clic
export function LangMenu({ code, onChange }: { code: Lang; onChange: (l: Lang) => void }) {
  const current = flags.find((f) => f[0] === code)!;
  return (
    <details className="relative">
      <summary className="icon-btn" aria-label={t('Langue')}>
        <Flag art={current[2]} />
        <ChevronDown size={15} className="muted" />
      </summary>
      <div className="pop">
        {flags.map(([id, name, art]) => (
          <button
            key={id}
            type="button"
            className={`pop-item ${id === code ? 'bg-[#F6E8EF]/70 font-semibold text-[#570D2B] dark:bg-[#381E2C] dark:text-[#E8B4CB]' : ''}`}
            onClick={(e) => {
              e.currentTarget.closest('details')!.open = false;
              onChange(id);
            }}
          >
            <Flag art={art} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </details>
  );
}

const CollapsedTooltip = ({ label, show }: { label: string; show: boolean }) =>
  show ? (
    <span
      role="tooltip"
      className="pointer-events-none absolute start-full top-1/2 z-50 ms-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#241F25] px-2.5 py-1.5 text-[13px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/nav:opacity-100 md:block dark:border dark:border-white/15 dark:bg-[#2A222A]"
    >
      {label}
    </span>
  ) : null;

export function menuForRole(role: string): [string, typeof Bell][] {
  // Navigation courte et adaptée aux responsabilités de chaque rôle.
  if (role === 'ADMIN') {
    return [
      ['Tableau de bord', LayoutDashboard],
      ['Cours', BookOpen],
      ['Utilisateurs', UserCog],
      ['Événements', CalendarDays],
      ['Notifications', Bell],
      ['Paramètres', Settings],
    ];
  }
  if (role === 'INSTRUCTOR') {
    return [
      ['Tableau de bord', LayoutDashboard],
      ['Mes cours', BookOpen],
      ['Étudiants', Users],
      ['Devoirs', ClipboardList],
      ['Messages', MessageCircle],
      ['Certificats', Award],
      ['Événements', CalendarDays],
      ['Notifications', Bell],
      ['Paramètres', Settings],
    ];
  }
  return [
    ['Tableau de bord', LayoutDashboard],
    ['Mes cours', BookOpen],
    ['Devoirs', ClipboardList],
    ['Messages', MessageCircle],
    ['Certificats', Award],
    ['Événements', CalendarDays],
    ['Historique', History],
    ['Notifications', Bell],
    ['Paramètres', Settings],
  ];
}

export function Sidebar({
  page,
  go,
  role,
  small,
  setSmall,
  dark,
  toggleDark,
  logout,
  mobile,
  closeMobile,
  unread = 0,
}: {
  page: string;
  go: (p: string) => void;
  role: string;
  small: boolean;
  setSmall: (s: boolean) => void;
  dark: boolean;
  toggleDark: () => void;
  logout: () => void;
  mobile: boolean;
  closeMobile: () => void;
  unread?: number;
}) {
  const menu = menuForRole(role);
  const labelClass = small ? 'md:hidden whitespace-nowrap' : 'whitespace-nowrap';

  return (
    <nav
      aria-label="Navigation principale"
      className={`azule-side ${
        mobile ? 'fixed inset-y-0 start-0 z-40 flex shadow-2xl' : 'hidden'
      } w-[264px] shrink-0 flex-col border-e border-[#F0E4EA] bg-white px-3.5 py-5 text-[#241F25] transition-[width] duration-300 ease-in-out md:sticky md:top-0 md:flex md:h-screen dark:border-white/[0.09] dark:bg-[#1C171C] dark:text-[#F6F1F4] ${
        small ? 'md:w-[92px] md:px-2.5' : ''
      }`}
    >
      {/* En-tête : Logo identique à l'inscription + petite icône de réduction */}
      <div
        className={`mb-6 flex items-center justify-between gap-2 ${
          small ? 'md:px-0.5' : 'px-1.5'
        }`}
      >
        <button
          type="button"
          onClick={() => go('Tableau de bord')}
          title="Azule"
          className="flex min-w-0 cursor-pointer items-center gap-2.5 text-start focus:outline-none"
        >
          <img
            src="/azule-logo.png"
            alt="Azule"
            className={`${
              small ? 'h-7 md:h-7' : 'h-9'
            } w-auto shrink-0 object-contain dark:brightness-0 dark:invert`}
          />
          <span
            className={`font-editorial text-[21px] font-bold tracking-[0.16em] text-[#3F0820] dark:text-[#E8B4CB] ${labelClass}`}
          >
            AZULE
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSmall(!small)}
          title={t(small ? 'Agrandir le menu' : 'Réduire le menu')}
          aria-label={t(small ? 'Agrandir le menu' : 'Réduire le menu')}
          className="hidden size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#5D555F] transition-colors hover:bg-[#F6E8EF] hover:text-[#570D2B] md:grid dark:text-[#BDB3BC] dark:hover:bg-[#381E2C] dark:hover:text-[#E8B4CB]"
        >
          {small ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>

        {mobile && (
          <button
            type="button"
            onClick={closeMobile}
            aria-label={t('Annuler')}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#5D555F] hover:bg-[#FCFAFB] md:hidden dark:hover:bg-white/10"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Liens de navigation par rôle */}
      <div
        className={`flex-1 space-y-1 ${
          small ? 'overflow-y-auto md:overflow-visible' : 'overflow-y-auto pe-0.5'
        }`}
      >
        {menu.map(([p, Icon]) => {
          const active = page === p;
          return (
            <button
              key={p}
              type="button"
              title={t(p)}
              aria-current={active ? 'page' : undefined}
              onClick={() => go(p)}
              className={`side group/nav relative ${
                small ? 'md:justify-center md:px-2.5' : ''
              } ${active ? 'side-on' : ''}`}
            >
              <Icon
                size={20}
                strokeWidth={active ? 2.15 : 1.8}
                className={`shrink-0 transition-colors ${
                  active
                    ? 'text-[#570D2B] dark:text-[#E8B4CB]'
                    : 'text-[#5D555F] group-hover/nav:text-[#570D2B] dark:text-[#BDB3BC] dark:group-hover/nav:text-[#E8B4CB]'
                }`}
              />
              <span className={`flex-1 truncate ${labelClass}`}>{t(p)}</span>
              {p === 'Notifications' && unread > 0 && (
                <span
                  className={`${
                    small
                      ? 'md:absolute md:end-2.5 md:top-2 md:size-2 md:p-0'
                      : 'px-2 py-0.5 text-[12px]'
                  } rounded-full bg-[#570D2B] font-semibold text-white dark:bg-[#D98CB0] dark:text-[#1C171C]`}
                >
                  <span className={small ? 'md:hidden' : ''}>{unread}</span>
                </span>
              )}
              <CollapsedTooltip label={t(p)} show={small} />
            </button>
          );
        })}
      </div>

      {/* Pied de sidebar : Mode sombre & Déconnexion uniquement */}
      <div className="mt-4 space-y-1 border-t border-[#F0E4EA] pt-3.5 dark:border-white/[0.09]">
        <button
          type="button"
          title={t(dark ? 'Mode clair' : 'Mode sombre')}
          aria-pressed={dark}
          onClick={toggleDark}
          className={`side group/nav relative ${
            small ? 'md:justify-center md:px-2.5' : ''
          }`}
        >
          {dark ? (
            <Sun size={20} className="shrink-0 text-[#F2B69B]" />
          ) : (
            <Moon size={20} className="shrink-0 text-[#5D555F]" />
          )}
          <span className={`flex-1 truncate ${labelClass}`}>
            {t(dark ? 'Mode clair' : 'Mode sombre')}
          </span>
          <span
            className={`${
              small ? 'md:hidden' : ''
            } flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              dark ? 'justify-end bg-[#570D2B]' : 'justify-start bg-[#E6E0DB]'
            }`}
          >
            <span className="size-4 rounded-full bg-white shadow-2xs" />
          </span>
          <CollapsedTooltip label={t(dark ? 'Mode clair' : 'Mode sombre')} show={small} />
        </button>

        <button
          type="button"
          title={t('Déconnexion')}
          onClick={logout}
          className={`side group/nav relative text-[#5D555F] hover:bg-[#FBE6EB]/70 hover:text-[#8E233F] dark:text-[#BDB3BC] dark:hover:bg-[#3B1B24]/70 dark:hover:text-[#F4A7B9] ${
            small ? 'md:justify-center md:px-2.5' : ''
          }`}
        >
          <LogOut size={20} className="shrink-0" />
          <span className={`flex-1 truncate ${labelClass}`}>{t('Déconnexion')}</span>
          <CollapsedTooltip label={t('Déconnexion')} show={small} />
        </button>
      </div>
    </nav>
  );
}

type Acc = { user: { id: number; name: string } };
const initials = (n: string) =>
  n
    .split(' ')
    .filter(Boolean)
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function Header(p: {
  user: Acc['user'] & { role: string };
  accounts: Acc[];
  photo?: string;
  query: string;
  search: (q: string) => void;
  langs: ReactNode;
  dark: boolean;
  toggleDark: () => void;
  unread: number;
  go: (p: string) => void;
  switchTo: (id: number) => void;
  add: () => void;
  logout: () => void;
  burger: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center gap-3 pb-1">
      <button
        type="button"
        className="icon-btn md:hidden"
        aria-label="Menu"
        onClick={p.burger}
      >
        <Menu size={20} />
      </button>

      <div className="me-auto min-w-[210px]">
        <h1 className="font-editorial text-[24px] font-semibold tracking-tight text-[#241F25] sm:text-[28px] dark:text-[#F6F1F4]">
          {t('Bonjour')}, {p.user.name.split(' ')[0]} !
        </h1>
        <p className="muted mt-0.5 text-[15px]">{t('Heureux de vous revoir sur Azule.')}</p>
      </div>

      <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
        <label className="relative min-w-[210px] flex-1 sm:w-64 sm:flex-initial">
          <Search
            size={17}
            className="muted pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2"
          />
          <input
            className="!h-10 !rounded-xl !border-[#E6E0DB] !bg-white !ps-10 !text-[15px] shadow-[0_1px_4px_rgba(36,31,37,0.03)] dark:!border-white/12 dark:!bg-[#1E191E]"
            value={p.query}
            onChange={(e) => p.search(e.target.value)}
            placeholder={t('Rechercher un cours')}
          />
        </label>

        {p.langs}

        <button
          type="button"
          role="switch"
          aria-checked={p.dark}
          aria-label={t('Mode sombre')}
          onClick={p.toggleDark}
          className="icon-btn"
          title={t(p.dark ? 'Mode clair' : 'Mode sombre')}
        >
          {p.dark ? (
            <Sun size={18} className="text-[#F2B69B]" />
          ) : (
            <Moon size={18} className="text-[#4A434B]" />
          )}
        </button>

        <button
          type="button"
          className="icon-btn relative"
          aria-label={t('Notifications')}
          onClick={() => p.go('Notifications')}
        >
          <Bell size={18} className="text-[#4A434B] dark:text-[#D5CCD4]" />
          {p.unread > 0 && (
            <span className="absolute -end-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#570D2B] px-1 text-[11px] font-bold text-white ring-2 ring-[#FCFAFB] dark:bg-[#D98CB0] dark:text-[#1C171C] dark:ring-[#151115]">
              {p.unread}
            </span>
          )}
        </button>

        <details className="relative">
          <summary
            className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-[#E6E0DB] bg-white px-2 py-1 shadow-[0_1px_4px_rgba(36,31,37,0.03)] transition hover:bg-[#FCFAFB] dark:border-white/12 dark:bg-[#1E191E] dark:hover:bg-white/[0.07]"
            aria-label={t('Compte')}
          >
            <span className="grid size-7 place-items-center rounded-lg bg-[#F6E8EF] text-[13px] font-bold text-[#570D2B] dark:bg-[#381E2C] dark:text-[#E8B4CB]">
              {p.photo ? <img src={p.photo} alt="" className="size-full rounded-lg object-cover" /> : initials(p.user.name)}
            </span>
            <ChevronDown size={15} className="muted hidden sm:block" />
          </summary>
          <div
            className="pop"
            onClick={(e) => {
              e.currentTarget.closest('details')!.open = false;
            }}
          >
            <div className="border-b border-[#F0E4EA] px-3 py-2 dark:border-white/10">
              <p className="truncate text-[15px] font-semibold">{p.user.name}</p>
              <p className="muted text-[13.5px]">{p.user.role}</p>
            </div>
            <div className="py-1">
              {p.accounts
                .filter((a) => a.user.id !== p.user.id)
                .map((a) => (
                  <button
                    key={a.user.id}
                    type="button"
                    className="pop-item"
                    onClick={() => p.switchTo(a.user.id)}
                  >
                    <span className="grid size-6 place-items-center rounded-md bg-[#F2EBDD] text-[11px] font-bold text-[#3F0820]">
                      {initials(a.user.name)}
                    </span>
                    <span className="truncate">{a.user.name}</span>
                  </button>
                ))}
              <button type="button" className="pop-item" onClick={() => p.go('Paramètres')}>
                <Settings size={16} className="muted" />
                {t('Paramètres')}
              </button>
              <button type="button" className="pop-item" onClick={p.add}>
                <span className="text-base leading-none text-[#570D2B] dark:text-[#E8B4CB]">+</span>
                {t('Ajouter un compte')}
              </button>
            </div>
            <div className="border-t border-[#F0E4EA] pt-1 dark:border-white/10">
              <button
                type="button"
                className="pop-item text-[#8E233F] hover:bg-[#FBE6EB]/70 hover:text-[#8E233F] dark:text-[#F4A7B9]"
                onClick={p.logout}
              >
                <LogOut size={16} />
                {t('Déconnexion')}
              </button>
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}

const Box = ({
  title,
  subtitle,
  page,
  go,
  children,
  className = '',
  icon,
}: {
  title: string;
  subtitle?: string;
  page?: string;
  go?: (p: string) => void;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) => (
  <section className={`card flex flex-col gap-4 ${className}`}>
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && (
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#F6E8EF] text-[#570D2B] dark:bg-[#381E2C] dark:text-[#E8B4CB]">
            {icon}
          </span>
        )}
        <div>
          <h2 className="font-editorial text-[20px] font-semibold leading-snug tracking-tight text-[#241F25] dark:text-[#F6F1F4]">
            {t(title)}
          </h2>
          {subtitle && <p className="muted mt-0.5 text-[14px]">{t(subtitle)}</p>}
        </div>
      </div>
      {page && go && (
        <button
          type="button"
          className="link inline-flex shrink-0 items-center gap-1 pt-1"
          onClick={() => go(page)}
        >
          {t('Voir tout')}
          <ArrowUpRight size={15} />
        </button>
      )}
    </div>
    <div>{children}</div>
  </section>
);

const EmptyBox = ({ icon }: { icon?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E6E0DB] px-4 py-7 text-center dark:border-white/12">
    {icon && (
      <span className="grid size-10 place-items-center rounded-full bg-[#F6E8EF] text-[#570D2B] dark:bg-[#381E2C] dark:text-[#E8B4CB]">
        {icon}
      </span>
    )}
    <p className="muted text-[15px]">{t('Aucun élément disponible')}</p>
  </div>
);

export function Dashboard({
  role,
  courses,
  works,
  events,
  notes,
  certs,
  studentsCount,
  users = [],
  api,
  go,
  openCourse,
}: {
  role: string;
  courses: any[];
  works: any[];
  events: any[];
  notes: any[];
  certs: any[];
  studentsCount?: number;
  users?: { role: string }[];
  api: (u: string) => Promise<any>;
  go: (p: string) => void;
  openCourse: (regId: number) => void;
}) {
  const staff = role !== 'STUDENT';
  const admin = role === 'ADMIN';
  const mine = courses.filter((c) => c.regId);
  const active = staff
    ? courses.filter((c) => c.status === 'PUBLISHED')
    : mine.filter((c) => c.regStatus === 'CONFIRMED');
  const [pct, setPct] = useState<Record<number, number>>({});
  const ids = staff
    ? ''
    : mine
        .filter((c) => ['CONFIRMED', 'COMPLETED'].includes(c.regStatus))
        .map((c) => c.regId)
        .join();

  useEffect(() => {
    if (ids) {
      Promise.all(ids.split(',').map(async (i) => [i, (await api('/progress/' + i)).percent]))
        .then((r) => setPct(Object.fromEntries(r)))
        .catch(() => {});
    }
  }, [ids]);

  const issuedCerts = certs.filter((c) => c.certStatus === 'ISSUED').length;
  const progressValues = mine
    .filter((c) => pct[c.regId] != null)
    .map((c) => Math.min(100, Math.max(0, Number(pct[c.regId]) || 0)));
  const averageProgress = progressValues.length
    ? Math.round(progressValues.reduce((sum, value) => sum + value, 0) / progressValues.length)
    : 0;

  const stats = admin
    ? [
        { label: 'Nombre de cours', value: courses.length, Icon: BookOpen, tone: 'rose' },
        { label: 'Étudiants', value: studentsCount ?? users.filter((u) => u.role === 'STUDENT').length, Icon: Users, tone: 'rose' },
        { label: 'Formateurs', value: users.filter((u) => u.role === 'INSTRUCTOR').length, Icon: GraduationCap, tone: 'rose' },
      ]
    : role === 'INSTRUCTOR'
      ? [
          { label: 'Mes cours', value: courses.length, Icon: BookOpen, tone: 'rose' },
          { label: 'Cours actifs', value: active.length, Icon: BrainCircuit, tone: 'rose' },
          { label: 'Étudiants', value: studentsCount ?? 0, Icon: Users, tone: 'rose' },
        ]
      : [
          { label: 'Mes cours', value: mine.length, Icon: BookOpen, tone: 'rose' },
          { label: 'Cours en cours', value: active.length, Icon: BrainCircuit, tone: 'rose' },
          { label: 'Progression moyenne', value: `${averageProgress}%`, Icon: Award, tone: 'rose' },
        ];

  return (
    <div className="space-y-6">
      {/* Indicateurs essentiels : trois cartes maximum selon le rôle */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map(({ label, value, Icon, tone }) => (
          <div
            key={label}
            className="dashboard-stat-card card flex min-h-[122px] items-center justify-between gap-4 p-5 transition-all duration-200 hover:-translate-y-1"
          >
            <div>
              <p className="muted text-sm font-medium">{t(label)}</p>
              <p className="font-editorial mt-2 text-[32px] font-bold leading-none text-[#241F25] dark:text-[#F6F1F4]">
                {value}
              </p>
            </div>
            <span className={`dashboard-stat-icon dashboard-stat-${tone}`}>
              <Icon size={23} strokeWidth={1.9} />
            </span>
          </div>
        ))}
      </div>

      {/* Deux visualisations utiles, sans widgets secondaires */}
      <div className="grid items-stretch gap-5 xl:grid-cols-12">
        <Box
          className="xl:col-span-7"
          title="Statistiques des cours"
          subtitle={
            !staff && progressValues.length
              ? 'Votre progression dans les cours'
              : 'Inscriptions et places disponibles'
          }
        >
          <CourseStatsChart staff={staff} courses={courses} pct={pct} />
        </Box>
        <Box
          className="xl:col-span-5"
          title="Répartition des cours"
          subtitle={staff ? 'État des cours de la plateforme' : 'État de vos inscriptions'}
        >
          <CourseDistributionChart staff={staff} courses={courses} />
        </Box>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EEDDE5] bg-gradient-to-r from-white to-[#FBF3F6] px-5 py-4 dark:border-white/10 dark:from-[#211921] dark:to-[#2B1B25]">
        <div>
          <p className="font-semibold text-[#3F0820] dark:text-[#F6DCE7]">
            {admin ? 'Gérez votre plateforme simplement' : role === 'INSTRUCTOR' ? 'Pilotez vos formations' : 'Continuez votre apprentissage'}
          </p>
          <p className="muted mt-0.5 text-sm">
            {admin ? 'Retrouvez les cours et les utilisateurs depuis la navigation.' : role === 'INSTRUCTOR' ? 'Accédez rapidement à vos cours et à vos étudiants.' : 'Retrouvez vos formations et suivez votre progression.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-soft shrink-0"
          onClick={() => go(admin ? 'Cours' : role === 'INSTRUCTOR' ? 'Mes cours' : 'Mes cours')}
        >
          {t(admin ? 'Cours' : 'Mes cours')}
          <ArrowUpRight size={16} />
        </button>
      </div>
    </div>
  );
}
