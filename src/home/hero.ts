import { onThemeTokensChange, readThemeTokens } from './tokens';

export function createFilamentPath(depth = 5, roughness = 0.16): Array<[number, number]> {
  function sub(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    d: number,
    r: number
  ): Array<[number, number]> {
    if (d === 0) return [[x0, y0], [x1, y1]];
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5 + (Math.random() - 0.5) * r;
    return sub(x0, y0, mx, my, d - 1, r * 0.55).concat(sub(mx, my, x1, y1, d - 1, r * 0.55).slice(1));
  }
  return sub(0, 0, 1, 0, depth, roughness);
}

/**
 * Act I Hero Live Filament Baseline:
 * Renders the bridged filament from Act 0 with subtle breathing and a traveling electron pulse.
 */
export function mountHeroBaseline(
  canvas: HTMLCanvasElement,
  path: Array<[number, number]>
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tokens = readThemeTokens();
  let disposed = false;
  let isVisible = true;
  let rafId = 0;

  const unsub = onThemeTokensChange((t) => {
    tokens = t;
    if (reduced) draw(0);
  });

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
      if (isVisible && !reduced && !rafId && !disposed) {
        rafId = requestAnimationFrame(loop);
      }
    },
    { threshold: 0.01 }
  );
  observer.observe(canvas);

  function draw(now: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 56;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    ctx!.save();
    ctx!.scale(dpr, dpr);
    ctx!.clearRect(0, 0, w, h);

    // Faint micro-grid tick marks
    ctx!.strokeStyle = tokens.major;
    ctx!.lineWidth = 1;
    ctx!.beginPath();
    for (let x = 0; x <= w; x += 40) {
      ctx!.moveTo(x, h * 0.5 - 3);
      ctx!.lineTo(x, h * 0.5 + 3);
    }
    ctx!.stroke();

    const breath = reduced ? 0 : Math.sin(now * 0.0022) * 3.5;

    // Filament trace
    ctx!.strokeStyle = tokens.ink;
    ctx!.globalAlpha = 0.65;
    ctx!.lineWidth = 1.25;
    ctx!.beginPath();
    for (let i = 0; i < path.length; i++) {
      const [px, py] = path[i];
      const x = px * w;
      const y = h * 0.5 + py * (46 + breath);
      if (i === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    ctx!.stroke();
    ctx!.globalAlpha = 1;

    // Traveling electron pulse
    if (!reduced) {
      const pulseT = (now * 0.00035) % 1;
      const idx = Math.min(path.length - 1, Math.floor(pulseT * path.length));
      const [px, py] = path[idx];
      const ex = px * w;
      const ey = h * 0.5 + py * (46 + breath);

      ctx!.fillStyle = tokens.acc;
      ctx!.beginPath();
      ctx!.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx!.fill();
    }

    ctx!.restore();
  }

  function loop(now: number) {
    if (disposed || !isVisible) {
      rafId = 0;
      return;
    }
    draw(now);
    rafId = requestAnimationFrame(loop);
  }

  if (reduced) {
    draw(0);
  } else {
    rafId = requestAnimationFrame(loop);
  }

  return () => {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    observer.disconnect();
    unsub();
  };
}
