import { ReactNode } from 'react';
import { Check, Trophy } from 'lucide-react';
import { t } from './i18n';

type Lesson = { id: number; title: string; done: unknown };

// Anneau anime + parcours des lecons
export default function Progress({ percent, lessons, actions }: { percent: number; lessons: Lesson[]; actions: (l: Lesson, next: boolean) => ReactNode }) {
  const done = lessons.filter(l => l.done).length, next = lessons.find(l => !l.done)?.id;
  const message = percent >= 100 ? 'Bravo, cours terminé !' : percent >= 50 ? 'Plus de la moitié, continuez !' : percent > 0 ? 'Bon début !' : 'Commencez votre première leçon.';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative size-28" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <svg viewBox="0 0 36 36" className="size-full -rotate-90">
            <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.2" className="stroke-[#F1E4EA] dark:stroke-white/10" />
            <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.2" strokeLinecap="round" className="stroke-[#8C1A3F] transition-[stroke-dasharray] duration-1000 dark:stroke-[#E58AAA]" strokeDasharray={`${percent} 100`} />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-xl font-bold">{percent >= 100 ? <Trophy size={32} /> : `${Math.round(percent)} %`}</span>
        </div>
        <div>
          <p className="font-editorial text-[20px] font-semibold">{t(message)}</p>
          <p className="muted">{done} / {lessons.length} {t('leçons terminées')}</p>
        </div>
      </div>
      <ol>
        {lessons.map((l, i) => (
          <li key={l.id} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className={`grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${l.done ? 'border-[#8C1A3F] bg-[#8C1A3F] text-white' : l.id === next ? 'border-[#8C1A3F] ring-4 ring-[#8C1A3F]/20' : 'border-[#D9DCE4] opacity-60'}`}>
                {l.done ? <Check size={16} /> : i + 1}
              </span>
              {i < lessons.length - 1 && <span className={`w-0.5 flex-1 ${l.done ? 'bg-[#8C1A3F]' : 'bg-[#D9DCE4] dark:bg-white/10'}`} />}
            </div>
            <div className="flex flex-1 flex-wrap items-center justify-between gap-2 pb-5">
              <span className={l.id === next ? 'font-bold' : ''}>{l.title}</span>
              {actions(l, l.id === next)}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
