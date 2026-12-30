import { useEffect, useRef } from 'react';

// Lettres en soie : ondulent comme dans une brise et se gonflent sous le curseur
export function MeshLettering({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, ctx = canvas.getContext('2d')!;
    const silk = document.createElement('canvas'), s = silk.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, mx = -999, force = 0, target = 0;
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      const d = Math.min(devicePixelRatio, 2);
      for (const c of [canvas, silk]) { c.width = w * d; c.height = h * d; }
      ctx.setTransform(d, 0, 0, d, 0, 0); s.setTransform(d, 0, 0, d, 0, 0);
      const g = s.createLinearGradient(0, 0, w, h);
      ['#3B0A24', '#7A1242', '#B0245F', '#7A1242', '#3B0A24'].forEach((c, i) => g.addColorStop(i / 4, c));
      s.fillStyle = g; s.textAlign = 'center'; s.textBaseline = 'middle';
      s.font = `700 ${h * 0.68}px Algerian, 'Cinzel Decorative', Georgia, serif`;
      s.fillText(text, w / 2, h / 2, w * 0.9);
    };
    const draw = (now: number) => {
      const t = still ? 0 : now / 1000, k = silk.width / (w || 1);
      force += (target - force) * 0.08;
      ctx.clearRect(0, 0, w, h);
      for (let x = 0; x < w; x += 2) {
        const near = Math.exp(-(((x - mx) / 60) ** 2)) * force;
        const wave = x * 0.025 - t * 1.6;
        const y = still ? 0 : Math.sin(wave) * h * 0.045 + Math.sin(x * 0.06 - t * 2.3) * h * 0.012;
        const grow = near * h * 0.16;
        ctx.globalAlpha = 1;
        ctx.drawImage(silk, x * k, 0, 2 * k, silk.height, x, y - grow / 2, 2.4, h + grow);
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => { mx = e.clientX - canvas.getBoundingClientRect().left; target = 1; };
    const leave = () => { target = 0; };
    const ro = new ResizeObserver(() => { resize(); if (still) draw(0); });
    ro.observe(canvas);
    document.fonts.ready.then(() => { resize(); if (still) draw(0); });
    raf = requestAnimationFrame(draw);
    canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', leave); };
  }, [text]);
  return <canvas ref={ref} role="img" aria-label={text} className={className} />;
}
