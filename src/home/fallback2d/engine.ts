import { CrossbarSNN, SNN_COLS, SNN_ROWS } from '../snn';
import { onThemeTokensChange, readThemeTokens } from '../tokens';

export interface Fallback2DController {
  snn: CrossbarSNN;
  dispose: () => void;
}

/**
 * T1 2D Canvas Fallback for Acts II, III, and IV when WebGL2 is unavailable or forced (?tier=T1).
 */
export function mountFallback2D(
  canvas: HTMLCanvasElement,
  sceneZone: HTMLElement
): Fallback2DController {
  const ctx = canvas.getContext('2d');
  const snn = new CrossbarSNN();
  if (!ctx) {
    return { snn, dispose: () => {} };
  }

  let disposed = false;
  let isVisible = false;
  let rafId = 0;
  let tokens = readThemeTokens();
  let targetProgress = 0;
  let visualProgress = 0;
  let lastTime = performance.now();
  let snnAccum = 0;
  let activeChapter = -1;

  const scaleEl = document.querySelector('[data-scale-bar]');
  const unsub = onThemeTokensChange((t) => {
    tokens = t;
  });

  function updateScroll() {
    const rect = sceneZone.getBoundingClientRect();
    const total = Math.max(1, rect.height - window.innerHeight);
    targetProgress = Math.min(1, Math.max(0, -rect.top / total));
  }
  window.addEventListener('scroll', updateScroll, { passive: true });
  updateScroll();

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
      if (isVisible && !rafId && !disposed) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    },
    { threshold: 0.01 }
  );
  observer.observe(sceneZone);

  function loop(now: number) {
    if (disposed || !isVisible) {
      rafId = 0;
      return;
    }

    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    visualProgress += (targetProgress - visualProgress) * (1 - Math.exp(-dt * 5.7));

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    ctx!.save();
    ctx!.scale(dpr, dpr);
    ctx!.clearRect(0, 0, w, h);

    const cx = w * 0.62;
    const cy = h * 0.5;

    if (visualProgress < 0.40) {
      const p = visualProgress / 0.40;
      const chIdx = Math.min(2, Math.floor(p * 3));
      if (chIdx !== activeChapter) {
        activeChapter = chIdx;
        window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: chIdx } }));
      }
      if (scaleEl) scaleEl.textContent = 'SCALE · 50 NM (2D)';
      // Act II: 2D cross-section stack
      ctx!.strokeStyle = tokens.ink;
      ctx!.fillStyle = tokens.surface;
      ctx!.lineWidth = 1.25;
      ctx!.fillRect(cx - 110, cy - 60, 220, 32);
      ctx!.strokeRect(cx - 110, cy - 60, 220, 32);
      ctx!.fillStyle = tokens.minor;
      ctx!.fillRect(cx - 110, cy - 28, 220, 56);
      ctx!.strokeRect(cx - 110, cy - 28, 220, 56);
      ctx!.fillStyle = tokens.surface;
      ctx!.fillRect(cx - 110, cy + 28, 220, 32);
      ctx!.strokeRect(cx - 110, cy + 28, 220, 32);

      // Filament
      ctx!.strokeStyle = tokens.acc;
      ctx!.lineWidth = 3;
      ctx!.beginPath();
      ctx!.moveTo(cx, cy - 28);
      ctx!.lineTo(cx, cy + 28);
      ctx!.stroke();
    } else if (visualProgress < 0.72) {
      if (scaleEl) scaleEl.textContent = 'SCALE · 5 µM (2D)';
      snnAccum += dt;
      if (snnAccum >= 0.025) {
        snnAccum = 0;
        snn.step();
        window.dispatchEvent(new CustomEvent('matis:snn-tick', { detail: { snn } }));
      }
      // Act III: 8x5 Crossbar grid
      const cell = 28;
      const startX = cx - ((SNN_COLS - 1) * cell) / 2;
      const startY = cy - ((SNN_ROWS - 1) * cell) / 2;
      for (let r = 0; r < SNN_ROWS; r++) {
        for (let c = 0; c < SNN_COLS; c++) {
          const wVal = snn.weights[r * SNN_COLS + c];
          ctx!.fillStyle = wVal > 0.55 ? tokens.acc : tokens.mute;
          const rad = 4 + wVal * 6;
          ctx!.beginPath();
          ctx!.arc(startX + c * cell, startY + r * cell, rad, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
    } else {
      if (scaleEl) scaleEl.textContent = 'SCALE · 100 MM WAFER (2D)';
      // Act IV: Wafer circle + die + needles
      ctx!.strokeStyle = tokens.ink;
      ctx!.lineWidth = 1.25;
      ctx!.beginPath();
      ctx!.arc(cx, cy, 140, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.strokeRect(cx - 28, cy - 28, 56, 56);
      ctx!.strokeStyle = tokens.acc;
      ctx!.beginPath();
      ctx!.moveTo(cx - 170, cy - 40);
      ctx!.lineTo(cx - 28, cy - 10);
      ctx!.moveTo(cx + 170, cy + 40);
      ctx!.lineTo(cx + 28, cy + 10);
      ctx!.stroke();
    }

    ctx!.restore();
    rafId = requestAnimationFrame(loop);
  }

  return {
    snn,
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('scroll', updateScroll);
      unsub();
    },
  };
}
