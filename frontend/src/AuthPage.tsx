import { FormEvent, useEffect, useState } from 'react';
import { t, lang } from './i18n';
import { RainbowButton } from '@/components/ui/rainbow-button';
import { ScrollVelocityContainer, ScrollVelocityRow } from '@/components/ui/scroll-based-velocity';
import { MeshLettering } from '@/components/ui/mesh-lettering';

const CLIP_LOGIN = 'polygon(0 0, 100% 0, 100% 100%, 6% 100%)';
const CLIP_REGISTER = 'polygon(0 0, 100% 0, 94% 100%, 0 100%)';
const input = 'flex h-12 w-full rounded-xl border border-[#570D2B]/10 bg-white px-4 text-[15px] text-[#570D2B] shadow-sm placeholder:text-[#570D2B]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#570D2B]';

export default function AuthPage({ onAuth }: { onAuth: (r: { token: string; user: any }) => void }) {
  const [path, setPath] = useState(location.pathname);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [noVideo, setNoVideo] = useState(false);
  const reg = path.startsWith('/register');
  const forgot = path === '/forgot';
  const reset = path === '/reset';
  useEffect(() => { const f = () => setPath(location.pathname); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const go = (p: string) => { history.pushState(null, '', p); setPath(p); setError(''); setInfo(''); setShow(false); };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setInfo('');
    const fields = new FormData(e.currentTarget);
    if ((reg || reset) && fields.get('password') !== fields.get('confirm')) return setError(t('Les mots de passe ne correspondent pas'));
    setBusy(true);
    if (reset) fields.set('token', new URLSearchParams(location.search).get('token') ?? '');
    try {
      const r = await fetch(`/api/auth/${reg ? 'register' : forgot ? 'forgot' : reset ? 'reset' : 'login'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(fields)) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      if (forgot) return setInfo(data.message);
      if (reset) { go('/login'); return setInfo('Mot de passe modifié. Connectez-vous.'); }
      if (data.pending) { go('/login'); setInfo('Compte créé. Attendez la validation de l’administrateur avant de vous connecter.'); return; }
      history.replaceState(null, '', '/'); onAuth(data);
    } catch (x: any) { setError(t(x.message)); } finally { setBusy(false); }
  }

  return (
    <div dir="ltr" className="relative flex min-h-screen w-full bg-[#FCFAFB] text-[#570D2B] md:h-screen md:overflow-hidden">
      <div className={`absolute left-0 top-0 hidden h-full w-1/2 transition-[translate,clip-path] duration-[800ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none md:block ${reg ? 'translate-x-full' : 'translate-x-0'}`}
        style={{ clipPath: reg ? CLIP_LOGIN : CLIP_REGISTER }}>
        <div className="relative h-full w-full overflow-hidden bg-[#4A0C28]">
          <video autoPlay loop muted playsInline aria-hidden="true" className="h-full w-full object-cover"><source src="/study.mp4" type="video/mp4" onError={() => setNoVideo(true)} /></video>
          {noVideo && <p className="absolute left-16 top-10 z-10 text-sm text-white">Vidéo introuvable ou illisible : frontend/public/study.mp4</p>}
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" y1="0" x2="6" y2="100" stroke="#D8B56A" strokeWidth="4" vectorEffect="non-scaling-stroke" className={`transition-opacity duration-700 ${reg ? 'opacity-60' : 'opacity-0'}`} />
            <line x1="100" y1="0" x2="94" y2="100" stroke="#D8B56A" strokeWidth="4" vectorEffect="non-scaling-stroke" className={`transition-opacity duration-700 ${reg ? 'opacity-0' : 'opacity-60'}`} />
          </svg>
          <div className="absolute inset-0 flex flex-col justify-center pb-32 text-white [text-shadow:0_2px_10px_rgba(40,5,22,0.9)]">
            <p className="self-start pl-[9%] text-center text-6xl leading-snug tracking-wide text-[#5A0F33] [text-shadow:0_0_6px_#fff,0_0_14px_#fff,0_0_28px_#fff]" style={{ fontFamily: "Algerian, 'Cinzel Decorative', Georgia, serif" }}>Welcome<br />to</p>
            <MeshLettering text="AZULE" className="ml-[8%] mt-10 h-44 w-[80%] touch-none [filter:drop-shadow(0_0_6px_#fff)_drop-shadow(0_0_18px_#fff)]" />
            <ScrollVelocityContainer className="absolute inset-x-0 bottom-4 text-2xl font-semibold text-white/90">
              <ScrollVelocityRow baseVelocity={4} direction={1}><span className="px-3">Welcome To Azule • Learn • Progress • Succeed •</span></ScrollVelocityRow>
              <ScrollVelocityRow baseVelocity={4} direction={-1}><span className="px-3">{t('Apprenez, progressez, obtenez votre certificat.')} •</span></ScrollVelocityRow>
            </ScrollVelocityContainer>
          </div>
        </div>
      </div>

      <div className={`relative z-10 flex min-h-screen w-full flex-col transition-[translate] duration-[800ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none md:h-screen md:w-1/2 md:overflow-y-auto ${reg ? 'md:translate-x-0' : 'md:translate-x-full'}`}>
        <div className="my-auto flex w-full justify-center px-6 py-8">
          <div key={path} dir={lang() === 'ar' ? 'rtl' : 'ltr'} className="w-full max-w-[420px] space-y-5">
            <header className="animate-fade-up space-y-1.5">
              <img src="/azule-logo.png" alt="Azule" className="mx-auto h-16 w-auto drop-shadow-[0_0_16px_rgba(214,51,132,0.75)]" />
              <h1 className="text-4xl font-bold tracking-tight">{t(reg ? 'Créer un compte' : forgot ? 'Mot de passe oublié' : reset ? 'Nouveau mot de passe' : 'Connexion')}</h1>
              <p className="text-[15px] text-[#570D2B]/70">{t(reg ? 'Rejoignez la communauté.' : forgot ? 'Recevez un lien par e-mail.' : reset ? 'Au moins 8 caractères.' : 'Heureux de vous revoir.')}</p>
            </header>
            {info && <div role="status" className="rounded-xl border border-[#EBD3DE] bg-[#F6E8EF] px-4 py-3 text-center text-sm text-[#7B2147]">{info}</div>}
            {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-600">{error}</div>}
            <form onSubmit={submit} className="animate-fade-up space-y-4 [animation-delay:150ms]">
              {reg && <label className="block space-y-1 text-sm font-medium">{t('Nom complet')}<input name="name" required minLength={2} maxLength={80} autoComplete="name" placeholder="Jean Dupont" className={input} /></label>}
              {reg && <label className="block space-y-1 text-sm font-medium">{t('Je suis')}
                <select name="role" defaultValue="STUDENT" className={input}><option value="STUDENT">{t('Étudiant')}</option><option value="INSTRUCTOR">{t('Formateur')}</option></select></label>}
              {!reset && <label className="block space-y-1 text-sm font-medium">{t('Email')}<input name="email" type="email" required autoComplete="email" placeholder="vous@exemple.com" className={input} /></label>}
              {!forgot && <label className="block space-y-1 text-sm font-medium">{t('Mot de passe')}
                <span className="relative block">
                  <input name="password" type={show ? 'text' : 'password'} required minLength={reg || reset ? 8 : 1} autoComplete={reg ? 'new-password' : 'current-password'} placeholder="••••••••" className={`${input} pr-24`} />
                  <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#570D2B]/60">{t(show ? 'Masquer' : 'Afficher')}</button>
                </span>
              </label>}
              {!forgot && !reset && !reg && <button type="button" onClick={() => go('/forgot')} className="cursor-pointer text-sm underline">{t('Mot de passe oublié ?')}</button>}
              {(reg || reset) && <label className="block space-y-1 text-sm font-medium">{t('Confirmer le mot de passe')}<input name="confirm" type={show ? 'text' : 'password'} required minLength={8} autoComplete="new-password" className={input} /></label>}
              <RainbowButton type="submit" disabled={busy} size="lg" className="h-12 w-full text-base">
                {t(busy ? 'Patientez…' : reg ? 'Créer un compte' : forgot ? 'Envoyer le lien' : reset ? 'Enregistrer' : 'Se connecter')}
              </RainbowButton>
            </form>
            <p className="animate-fade-up text-center text-[15px] text-[#570D2B]/70 [animation-delay:300ms]">
              {forgot || reset ? '' : t(reg ? 'Déjà un compte ?' : 'Pas encore de compte ?') + ' '}
              <button type="button" onClick={() => go(reg || forgot || reset ? '/login' : '/register')} className="cursor-pointer font-semibold text-[#570D2B] hover:underline">{t(forgot || reset ? 'Retour à la connexion' : reg ? 'Se connecter' : 'S’inscrire')}</button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
