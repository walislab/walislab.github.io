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
 * Single persistent canvas for Act 0 (True Loading Buffer: TE top -> BE bottom + %)
 * -> Stretch transition -> Act I (MATIS SVG stroke-write above horizontal filament).
 */
export function mountOpeningCanvas(opts: {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  pctEl: HTMLElement;
  statusEl: HTMLElement;
  voltageEl: HTMLElement;
  pageShell: HTMLElement;
  heroSvg: SVGSVGElement | null;
  heroTitleSlot: HTMLElement;
  waitForScene: Promise<unknown>;
}): OpeningController {
  const {
    canvas,
    hud,
    pctEl,
    statusEl,
    voltageEl,
    pageShell,
    heroSvg,
    heroTitleSlot,
    waitForScene,
  } = opts;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    pageShell.classList.add('is-ready');
    hud.hidden = true;
    return { replay: () => {}, dispose: () => {} };
  }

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

  let phase: 'forming' | 'stretching' | 'hero' =
    reduced || (alreadySeen && !forceReplay) ? 'hero' : 'forming';
  let startTime = performance.now();
  let stretchStart = 0;

  function revealPage() {
    pageShell.classList.add('is-ready');
    document.body.style.overflow = '';
    if (heroSvg) heroSvg.classList.add('is-writing');
  }

  if (phase === 'hero') {
    hud.hidden = true;
    revealPage();
  } else {
    document.body.style.overflow = 'hidden';
  }

  const worker = new Worker(new URL('./dbm.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<{ cells: DbmCell[] }>) => {
    cells = e.data.cells;
    workerReady = true;
  };
  worker.postMessage({ seed: 4219 });

  Promise.race([
    Promise.all([document.fonts?.ready ?? Promise.resolve(), waitForScene.catch(() => undefined)]),
    new Promise((res) => setTimeout(res, 6000)),
  ]).then(() => {
    sceneReady = true;
  });

  function startStretch() {
    if (phase !== 'forming') return;
    phase = 'stretching';
    stretchStart = performance.now();
    statusEl.textContent = 'SET · FILAMENT BRIDGED';
    pctEl.textContent = '100%';
    sessionStorage.setItem('matis-intro-seen', '1');
    revealPage();
  }

  const electrons = [0.08, 0.34, 0.62, 0.88];

  function draw(now: number) {
    if (disposed) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const scrollY = window.scrollY;
    const heroFade = Math.max(0, 1 - scrollY / (h * 0.65));
    canvas.style.opacity = phase === 'hero' ? String(heroFade) : '1';
    if (phase === 'hero' && heroFade <= 0.01) {
      rafId = requestAnimationFrame(draw);
      return;
    }

    ctx!.save();
    ctx!.scale(dpr, dpr);
    ctx!.clearRect(0, 0, w, h);

    if (phase === 'forming' || phase === 'stretching') {
      const bgAlpha = phase === 'forming' ? 1 : Math.max(0, 1 - (now - stretchStart) / 600);
      ctx!.fillStyle = tokens.paper;
      ctx!.globalAlpha = bgAlpha;
      ctx!.fillRect(0, 0, w, h);
      ctx!.globalAlpha = 1;
    }

    const slotRect = heroTitleSlot.getBoundingClientRect();
    const targetLeft = slotRect.width > 0 ? slotRect.left : w * 0.1;
    const targetWidth = slotRect.width > 0 ? slotRect.width : w * 0.8;
    const targetY = slotRect.height > 0 ? slotRect.bottom + 14 : h * 0.56;

    const elapsed = now - startTime;
    const minDone = elapsed >= 2200;
    const progress =
      phase === 'forming'
        ? Math.min(1, elapsed / 2200) * (workerReady && sceneReady ? 1 : 0.92)
        : 1;

    if (phase === 'forming') {
      pctEl.textContent = `${Math.floor(progress * 100)}%`;
      voltageEl.textContent = `V_FORM +${(progress * 2.4).toFixed(2)} V · I_CC 100 µA`;
      if (minDone && workerReady && sceneReady) {
        startStretch();
      }
    }

    let stretchT = 0;
    if (phase === 'stretching') {
      stretchT = easeOutCubic(Math.min(1, (now - stretchStart) / 720));
      if (stretchT >= 1) {
        phase = 'hero';
        hud.hidden = true;
      }
    } else if (phase === 'hero') {
      stretchT = 1;
    }

    // Act 0 geometry: Top Electrode (top) & Bottom Electrode (bottom) with insulating gap
    // During stretchT (0 -> 1), electrodes stretch horizontally & retract off-screen while filament rotates/settles horizontally under MATIS
    const gapH = Math.min(260, h * 0.36);
    const teY = h * 0.5 - gapH * 0.5 - stretchT * (h * 0.55);
    const beY = h * 0.5 + gapH * 0.5 + stretchT * (h * 0.55);
    const elecW = 140 + stretchT * w;

    if (stretchT < 0.98) {
      ctx!.strokeStyle = tokens.ink;
      ctx!.fillStyle = tokens.surface;
      ctx!.globalAlpha = 1 - stretchT;
      ctx!.lineWidth = 1.5;
      // Top Electrode
      ctx!.fillRect(w * 0.5 - elecW * 0.5, teY - 22, elecW, 22);
      ctx!.strokeRect(w * 0.5 - elecW * 0.5, teY - 22, elecW, 22);
      // Bottom Electrode
      ctx!.fillRect(w * 0.5 - elecW * 0.5, beY, elecW, 22);
      ctx!.strokeRect(w * 0.5 - elecW * 0.5, beY, elecW, 22);
      // Insulating dielectric box
      ctx!.strokeStyle = tokens.major;
      ctx!.strokeRect(w * 0.5 - 70, teY, 140, gapH);
      ctx!.globalAlpha = 1;
    }

    // DBM cells: vertically (TE -> BE) in Act 0, rotating & stretching horizontally under MATIS in Act I
    const trunkCells: DbmCell[] = [];
    const dendriteCells: DbmCell[] = [];
    const visibleCount = Math.floor(progress * cells.length);
    for (let i = 0; i < visibleCount; i++) {
      const c = cells[i];
      if (c.order === 0) trunkCells.push(c);
      else dendriteCells.push(c);
    }
    trunkCells.sort((a, b) => a.x - b.x);

    const mapPt = (c: DbmCell): [number, number] => {
      // Vertical coord in Act 0 (TE top -> BE bottom)
      const vx = w * 0.5 + c.y * 130;
      const vy = h * 0.5 + c.x * (gapH * 0.48);
      // Horizontal coord in Act I (left to right under MATIS)
      const hx = targetLeft + ((c.x + 1) * 0.5) * targetWidth;
      const hy = targetY + c.y * 26;
      return [vx + (hx - vx) * stretchT, vy + (hy - vy) * stretchT];
    };

    // Draw side dendrites during Act 0, fading out during stretch
    if (stretchT < 0.9 && dendriteCells.length > 0) {
      ctx!.fillStyle = tokens.acc;
      ctx!.globalAlpha = (1 - stretchT) * 0.5;
      for (const c of dendriteCells) {
        const [dx, dy] = mapPt(c);
        ctx!.fillRect(dx - 1, dy - 1, 2.2, 2.2);
      }
      ctx!.globalAlpha = 1;
    }

    if (trunkCells.length > 1) {
      ctx!.strokeStyle = tokens.acc;
      ctx!.globalAlpha = 0.24;
      ctx!.lineWidth = 6;
      ctx!.beginPath();
      for (let i = 0; i < trunkCells.length; i++) {
        const [px, py] = mapPt(trunkCells[i]);
        if (i === 0) ctx!.moveTo(px, py);
        else ctx!.lineTo(px, py);
      }
      ctx!.stroke();

      ctx!.globalAlpha = 0.95;
      ctx!.lineWidth = 1.7;
      ctx!.stroke();
      ctx!.globalAlpha = 1;

      if (!reduced) {
        for (const off of electrons) {
          const t = (now * 0.00032 + off) % 1;
          const idx = Math.min(trunkCells.length - 1, Math.floor(t * trunkCells.length));
          const [ex, ey] = mapPt(trunkCells[idx]);

          ctx!.fillStyle = tokens.acc;
          ctx!.globalAlpha = 0.28;
          ctx!.beginPath();
          ctx!.arc(ex, ey, 6, 0, Math.PI * 2);
          ctx!.fill();

          ctx!.fillStyle = tokens.ink;
          ctx!.globalAlpha = 1;
          ctx!.beginPath();
          ctx!.arc(ex, ey, 2.3, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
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
      pageShell.classList.remove('is-ready');
      if (heroSvg) heroSvg.classList.remove('is-writing');
      document.body.style.overflow = 'hidden';
      statusEl.textContent = 'ELECTROFORMING · DIELECTRIC BREAKDOWN';
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      worker.terminate();
      unsubTokens();
    },
  };
}
