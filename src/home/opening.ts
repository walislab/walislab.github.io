import type { DbmCell } from './dbm.worker';
import { onThemeTokensChange, readThemeTokens } from './tokens';

export interface OpeningController {
  replay: () => void;
  dispose: () => void;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Single persistent canvas for Act 0 (DBM Electroforming Loader) -> Act I (Hero Filament under MATIS Lab).
 * Eliminates the two-canvas seam and flash.
 */
export function mountOpeningCanvas(opts: {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  skipBtn: HTMLButtonElement;
  statusEl: HTMLElement;
  voltageEl: HTMLElement;
  currentEl: HTMLElement;
  heroTitleEl: HTMLElement;
  waitForScene: Promise<unknown>;
}): OpeningController {
  const { canvas, hud, skipBtn, statusEl, voltageEl, currentEl, heroTitleEl, waitForScene } = opts;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { replay: () => {}, dispose: () => {} };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(window.location.search);
  const forceReplay = params.get('replay') === '1';
  const alreadySeen = sessionStorage.getItem('matis-intro-seen') === '1';

  let tokens = readThemeTokens();
  const unsubTokens = onThemeTokensChange((t) => {
    tokens = t;
  });

  let cells: DbmCell[] = [];
  let workerReady = false;
  let sceneReady = false;
  let disposed = false;
  let rafId = 0;

  // Phase: 'forming' | 'settling' | 'hero'
  let phase: 'forming' | 'settling' | 'hero' =
    reduced || (alreadySeen && !forceReplay) ? 'hero' : 'forming';
  let startTime = performance.now();
  let settleStart = 0;

  if (phase === 'hero') {
    hud.hidden = true;
    document.body.style.overflow = '';
  } else {
    document.body.style.overflow = 'hidden';
  }

  // Run DBM solver in Web Worker
  const worker = new Worker(new URL('./dbm.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<{ cells: DbmCell[] }>) => {
    cells = e.data.cells;
    workerReady = true;
  };
  worker.postMessage({ seed: 4219 });

  // Timeout guard (6s max) so slow network never stalls intro
  Promise.race([
    Promise.all([document.fonts?.ready ?? Promise.resolve(), waitForScene.catch(() => undefined)]),
    new Promise((res) => setTimeout(res, 6000)),
  ]).then(() => {
    sceneReady = true;
  });

  function startSettle() {
    if (phase !== 'forming') return;
    phase = 'settling';
    settleStart = performance.now();
    statusEl.textContent = 'SET · FILAMENT BRIDGED';
    sessionStorage.setItem('matis-intro-seen', '1');
  }

  skipBtn.addEventListener('click', () => {
    phase = 'hero';
    hud.hidden = true;
    document.body.style.overflow = '';
    sessionStorage.setItem('matis-intro-seen', '1');
  });

  const electrons = [0.08, 0.32, 0.58, 0.84];

  function draw(now: number) {
    if (disposed) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    // Hide canvas once user scrolls past Hero into Act II+
    const scrollY = window.scrollY;
    const heroFade = Math.max(0, 1 - scrollY / (h * 0.75));
    canvas.style.opacity = phase === 'forming' || phase === 'settling' ? '1' : String(heroFade);
    if (phase === 'hero' && heroFade <= 0.01) {
      rafId = requestAnimationFrame(draw);
      return;
    }

    ctx!.save();
    ctx!.scale(dpr, dpr);
    ctx!.clearRect(0, 0, w, h);

    // Paint opaque open-space background during Act 0 / settling so Hero never flashes
    if (phase === 'forming' || phase === 'settling') {
      const bgAlpha = phase === 'forming' ? 1 : Math.max(0, 1 - (now - settleStart) / 650);
      ctx!.fillStyle = tokens.paper;
      ctx!.globalAlpha = bgAlpha;
      ctx!.fillRect(0, 0, w, h);
      ctx!.globalAlpha = 1;
    }

    // Measure exact target baseline directly below MATIS Lab h1
    const titleRect = heroTitleEl.getBoundingClientRect();
    const targetLeft = titleRect.left;
    const targetWidth = Math.max(240, titleRect.width);
    const targetY = titleRect.bottom + 18;

    const padX = Math.max(48, w * 0.14);
    const formSpan = w - padX * 2;
    const formY = h * 0.5;

    let settleT = 0;
    if (phase === 'settling') {
      settleT = easeOutCubic(Math.min(1, (now - settleStart) / 650));
      if (settleT >= 1) {
        phase = 'hero';
        hud.hidden = true;
        document.body.style.overflow = '';
      }
    } else if (phase === 'hero') {
      settleT = 1;
    }

    const elapsed = now - startTime;
    const minDone = elapsed >= 2200;
    const progress =
      phase === 'forming'
        ? Math.min(1, elapsed / 2200) * (workerReady && sceneReady ? 1 : 0.9)
        : 1;

    if (phase === 'forming' && minDone && workerReady && sceneReady) {
      startSettle();
    }

    // Electrodes slide off-screen during settle
    if (phase === 'forming' || (phase === 'settling' && settleT < 0.95)) {
      const retract = settleT * (padX + 40);
      ctx!.strokeStyle = tokens.ink;
      ctx!.globalAlpha = 1 - settleT;
      ctx!.lineWidth = 1.6;
      ctx!.beginPath();
      ctx!.moveTo(padX - retract, formY - 36);
      ctx!.lineTo(padX - retract, formY + 36);
      ctx!.moveTo(w - padX + retract, formY - 36);
      ctx!.lineTo(w - padX + retract, formY + 36);
      ctx!.stroke();
      ctx!.globalAlpha = 1;
    }

    // Draw DBM cells: tween smoothly from forming center to Hero baseline under MATIS Lab
    const curLeft = padX + (targetLeft - padX) * settleT;
    const curWidth = formSpan + (targetWidth - formSpan) * settleT;
    const curCenterY = formY + (targetY - formY) * settleT;
    const ampY = (h * 0.24) * (1 - settleT * 0.82);

    const visibleCount = Math.floor(progress * cells.length);

    // Pass 1: wide soft additive glow
    // Pass 2: crisp bright core
    const trunkCells: DbmCell[] = [];
    for (let i = 0; i < visibleCount; i++) {
      const c = cells[i];
      if (c.order === 0) trunkCells.push(c);
      else if (settleT < 0.85) {
        // Fade side branches after SET
        const cx = curLeft + ((c.x + 1) * 0.5) * curWidth;
        const cy = curCenterY + c.y * ampY;
        ctx!.fillStyle = tokens.acc;
        ctx!.globalAlpha = (1 - settleT) * 0.45;
        ctx!.fillRect(cx - 1, cy - 1, 2, 2);
      }
    }

    trunkCells.sort((a, b) => a.x - b.x);
    if (trunkCells.length > 1) {
      // Wide faint glow pass
      ctx!.strokeStyle = tokens.acc;
      ctx!.globalAlpha = 0.22;
      ctx!.lineWidth = 6;
      ctx!.beginPath();
      for (let i = 0; i < trunkCells.length; i++) {
        const cx = curLeft + ((trunkCells[i].x + 1) * 0.5) * curWidth;
        const cy = curCenterY + trunkCells[i].y * ampY;
        if (i === 0) ctx!.moveTo(cx, cy);
        else ctx!.lineTo(cx, cy);
      }
      ctx!.stroke();

      // Thin bright core pass
      ctx!.globalAlpha = 0.95;
      ctx!.lineWidth = 1.6;
      ctx!.stroke();
      ctx!.globalAlpha = 1;

      // Moving electrons along the dominant channel
      if (!reduced) {
        for (const off of electrons) {
          const t = (now * 0.00032 + off) % 1;
          const idx = Math.min(trunkCells.length - 1, Math.floor(t * trunkCells.length));
          const c = trunkCells[idx];
          const ex = curLeft + ((c.x + 1) * 0.5) * curWidth;
          const ey = curCenterY + c.y * ampY;

          ctx!.fillStyle = tokens.acc;
          ctx!.globalAlpha = 0.3;
          ctx!.beginPath();
          ctx!.arc(ex, ey, 6.5, 0, Math.PI * 2);
          ctx!.fill();

          ctx!.fillStyle = tokens.ink;
          ctx!.globalAlpha = 1;
          ctx!.beginPath();
          ctx!.arc(ex, ey, 2.4, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
    }

    if (phase === 'forming') {
      const vForm = (progress * 2.4).toFixed(2);
      const jitter = progress < 0.96 ? (0.4 + Math.random() * 14.2).toFixed(1) : '100.0';
      voltageEl.textContent = `V_FORM +${vForm} V`;
      currentEl.textContent = progress >= 0.96 ? 'I_CC = 100 µA (CLAMP)' : `I_PRE = ${jitter} µA`;
    }

    ctx!.restore();
    rafId = requestAnimationFrame(draw);
  }

  rafId = requestAnimationFrame(draw);

  return {
    replay() {
      phase = 'forming';
      startTime = performance.now();
      hud.hidden = false;
      document.body.style.overflow = 'hidden';
      statusEl.textContent = 'ELECTROFORMING · RAMPING';
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      worker.terminate();
      unsubTokens();
    },
  };
}
