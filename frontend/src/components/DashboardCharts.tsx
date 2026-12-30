import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { lang, t } from '@/i18n';

const BURGUNDY = '#570D2B';
// Contraste naturel avec le bordeaux : sauge doux, lisible et contemporain.
const ROSE = '#718B83';
const PALE_ROSE = '#C3D3CE';

function startOfWeek(d: Date) {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function toIsoDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const EmptyChart = () => (
  <div className="flex h-[170px] items-center justify-center rounded-xl border border-dashed border-[#E6E0DB] px-4 text-center text-[15px] text-[#665E68] dark:border-white/12 dark:text-[#BDB3BC]">
    {t('Aucun élément disponible')}
  </div>
);

export function WeeklyProgressChart({
  works,
  events,
}: {
  works: any[];
  events: any[];
}) {
  const locale = lang() === 'ar' ? 'ar' : lang() === 'en' ? 'en-US' : 'fr-FR';

  const data = useMemo(() => {
    const base = startOfWeek(new Date());
    const fmt = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short' });
    return [-2, -1, 0, 1, 2].map((offset) => {
      const start = new Date(base);
      start.setDate(base.getDate() + offset * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const startIso = toIsoDate(start);
      const endIso = toIsoDate(end);

      const devoirs = works.filter((w) => {
        const d = String(w.due ?? '').slice(0, 10);
        return d >= startIso && d <= endIso;
      }).length;

      const evenements = events.filter((e) => {
        const d = String(e.date ?? '').slice(0, 10);
        return d >= startIso && d <= endIso;
      }).length;

      return { week: fmt.format(start), devoirs, evenements };
    });
  }, [works, events, locale]);

  if (!data.some((d) => d.devoirs > 0 || d.evenements > 0)) {
    return <EmptyChart />;
  }

  const config = {
    devoirs: { label: t('Devoirs'), color: BURGUNDY },
    evenements: { label: t('Événements'), color: ROSE },
  } satisfies ChartConfig;

  return (
    <ChartContainer config={config} className="h-[225px] w-full">
      <LineChart data={data} margin={{ top: 10, right: 14, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" strokeOpacity={0.65} />
        <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={10} fontSize={13} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickMargin={8} fontSize={13} />
        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Line
          isAnimationActive={true}
          animationDuration={900}
          type="monotone"
          dataKey="devoirs"
          stroke={BURGUNDY}
          strokeWidth={2.75}
          dot={{ r: 4.5, fill: BURGUNDY, strokeWidth: 0 }}
          activeDot={{ r: 6.5, fill: BURGUNDY }}
        />
        <Line
          isAnimationActive={true}
          animationDuration={900}
          type="monotone"
          dataKey="evenements"
          stroke={ROSE}
          strokeWidth={2.75}
          dot={{ r: 4.5, fill: ROSE, strokeWidth: 0 }}
          activeDot={{ r: 6.5, fill: ROSE }}
        />
      </LineChart>
    </ChartContainer>
  );
}

export function CourseStatsChart({
  staff,
  courses,
  pct,
}: {
  staff: boolean;
  courses: any[];
  pct: Record<number, number>;
}) {
  const mine = courses.filter((c) => c.regId);
  const studentProgressMode = !staff && mine.some((c) => pct[c.regId] != null);

  const data = useMemo(() => {
    if (studentProgressMode) {
      return mine
        .filter((c) => pct[c.regId] != null)
        .slice(0, 6)
        .map((c) => {
          const done = Math.min(100, Math.max(0, Number(pct[c.regId]) || 0));
          return {
            name: c.title.length > 14 ? c.title.slice(0, 14) + '…' : c.title,
            fullName: c.title,
            primary: done,
            secondary: 100 - done,
          };
        });
    }
    return courses.slice(0, 6).map((c) => {
      const cap = Math.max(0, Number(c.capacity) || 0);
      const seats = Math.max(0, Number(c.seats) || 0);
      return {
        name: c.title.length > 14 ? c.title.slice(0, 14) + '…' : c.title,
        fullName: c.title,
        primary: Math.max(0, cap - seats),
        secondary: seats,
      };
    });
  }, [courses, mine, pct, studentProgressMode]);

  if (!data.length) {
    return <EmptyChart />;
  }

  const config = (
    studentProgressMode
      ? {
          primary: { label: t('Progression'), color: BURGUNDY },
          secondary: { label: t('Restant'), color: PALE_ROSE },
        }
      : {
          primary: { label: t('Inscrits'), color: BURGUNDY },
          secondary: { label: t('Places libres'), color: ROSE },
        }
  ) satisfies ChartConfig;

  return (
    <ChartContainer config={config} className="h-[225px] w-full">
      <BarChart data={data} margin={{ top: 10, right: 14, left: -12, bottom: 0 }} barGap={6}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" strokeOpacity={0.65} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={10} fontSize={13} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickMargin={8} fontSize={13} />
        <ChartTooltip
          cursor={{ fill: 'rgba(113, 52, 81, 0.05)' }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ''}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar isAnimationActive={true} animationDuration={850} dataKey="primary" fill={BURGUNDY} radius={[6, 6, 0, 0]} maxBarSize={30} />
        <Bar
          isAnimationActive={true}
          animationDuration={850}
          dataKey="secondary"
          fill={studentProgressMode ? PALE_ROSE : ROSE}
          radius={[6, 6, 0, 0]}
          maxBarSize={30}
        />
      </BarChart>
    </ChartContainer>
  );
}

export function CourseDistributionChart({
  staff,
  courses,
}: {
  staff: boolean;
  courses: any[];
}) {
  const data = useMemo(() => {
    const mine = courses.filter((c) => c.regId);
    const completed = staff
      ? courses.filter((c) => c.status === 'COMPLETED').length
      : mine.filter((c) => c.regStatus === 'COMPLETED').length;
    const active = staff
      ? courses.filter((c) => c.status === 'PUBLISHED').length
      : mine.filter((c) => c.regStatus === 'CONFIRMED').length;
    const pending = staff
      ? courses.filter((c) => c.status === 'DRAFT').length
      : mine.filter((c) => c.regStatus === 'PENDING').length;

    return [
      { key: 'completed', name: t('Terminés'), value: completed, fill: BURGUNDY },
      { key: 'active', name: t('Actifs'), value: active, fill: ROSE },
      { key: 'pending', name: t('En attente'), value: pending, fill: PALE_ROSE },
    ];
  }, [staff, courses]);

  const total = data.reduce((acc, item) => acc + item.value, 0);
  if (total === 0) {
    return <EmptyChart />;
  }

  const config = {
    completed: { label: t('Terminés'), color: BURGUNDY },
    active: { label: t('Actifs'), color: ROSE },
    pending: { label: t('En attente'), color: PALE_ROSE },
  } satisfies ChartConfig;

  return (
    <div className="relative">
      <ChartContainer config={config} className="mx-auto h-[225px] w-full">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent nameKey="key" hideLabel />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="key"
            cx="50%"
            cy="45%"
            innerRadius={54}
            outerRadius={80}
            paddingAngle={3}
            strokeWidth={0}
            isAnimationActive={true}
            animationBegin={120}
            animationDuration={1100}
            animationEasing="ease-out"
          >
            {data.map((entry) => (
              <Cell key={entry.key} fill={entry.fill} />
            ))}
          </Pie>
          <ChartLegend content={<ChartLegendContent nameKey="key" />} />
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-x-0 top-[45%] -translate-y-1/2 text-center">
        <span className="font-editorial block text-2xl font-bold text-[#241F25] dark:text-[#F6F1F4]">
          {total}
        </span>
        <span className="text-[13px] font-medium text-[#665E68] dark:text-[#BDB3BC]">
          {t('Total')}
        </span>
      </div>
    </div>
  );
}
