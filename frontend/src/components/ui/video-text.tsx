import { cn } from '@/lib/utils';

type Props = { src: string; children: string; className?: string };

// Vidéo visible uniquement à travers les lettres (principe de VideoText, Magic UI)
export function VideoText({ src, children, className }: Props) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160"><text x="300" y="84" text-anchor="middle" dominant-baseline="middle" textLength="580" lengthAdjust="spacingAndGlyphs" font-family="Algerian, 'Cinzel Decorative', Georgia, serif" font-size="150" font-weight="700">${children}</text></svg>`;
  const mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / contain no-repeat`;
  return (
    <div className={cn('relative w-full drop-shadow-[0_0_18px_rgba(232,220,236,0.95)]', className)}>
      <div className="absolute inset-0 bg-white" style={{ mask, WebkitMask: mask }}>
        <video autoPlay loop muted playsInline aria-hidden="true" className="h-full w-full object-cover brightness-150 saturate-150">
          <source src={src} type="video/webm" />
        </video>
      </div>
      <span className="sr-only">{children}</span>
    </div>
  );
}
