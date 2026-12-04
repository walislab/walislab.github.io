import { readThemeTokens } from './tokens';

export interface LoaderOptions {
  canvas: HTMLCanvasElement;
  root: HTMLElement;
  skipBtn: HTMLButtonElement;
  statusEl: HTMLElement;
  voltageEl: HTMLElement;
  currentEl: HTMLElement;
  waitForChunk: Promise<unknown>;
  onComplete: () => void;
}

function midpointFilament(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  depth: number,
  roughness: number
): Array<[number, number]> {
  if (depth === 0) return [[x0, y0], [x1, y1]];
  const mx = (x0 + x1) * 0.5;
  const my = (y0 + y1) * 0.5 + (Math.random() - 0.5) * roughness;
  const left = midpointFilament(x0, y0, mx, my, depth - 1, roughness * 0.55);
  const right = midpointFilament(mx, my, x1, y1, depth - 1, roughness * 0.55);
  return left.concat(right.slice(1));
}

export function initElectroformingLoader(opts: LoaderOptions): void {
  const { canvas, root, skipBtn, statusEl, voltageEl, currentEl, waitForChunk, onComplete } = opts;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(window.location.search);
  const forceReplay = params.get('replay') === '1';
  const alreadySeen = sessionStorage.getItem('matis-intro-seen') === '1';

  if (reduced || (alreadySeen && !forceReplay)) {
    root.hidden = true;
    document.body.style.overflow = '';
    onComplete();
    return;
  }

  document.body.style.overflow = 'hidden';
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    root.hidden = true;
    document.body.style.overflow = '';
    onComplete();
    return;
  }

  let finished = false;
  let realReady = false;
  const startTime = performance.now();
  const MIN_MS = 2200;

  Promise.all([
    document.fonts?.ready ?? Promise.resolve(),
    new Promise<void>((res) => {
      if (document.readyState === 'complete') res();
      else window.addEventListener('load', () => res(), { once: true });
    }),
    waitForChunk.catch(() => undefined),
  ]).then(() => {
    realReady = true;
  });

  const path = midpointFilament(0, 0, 1, 0, 5, 0.16);

  function finish() {
    if (finished) return;
    finished = true;
    sessionStorage.setItem('matis-intro-seen', '1');
    root.classList.add('is-bridged');
    setTimeout(() => {
      root.hidden = true;
      document.body.style.overflow = '';
      onComplete();
    }, 320);
  }

  skipBtn.addEventListener('click', finish);

  function frame(now: number) {
    if (finished) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const elapsed = now - startTime;
    const timeFrac = Math.min(1, elapsed / MIN_MS);
    const progress = realReady ? timeFrac : Math.min(0.88, timeFrac * 0.9);

    const tokens = readThemeTokens();
    ctx!.save();
    ctx!.scale(dpr, dpr);
    ctx!.clearRect(0, 0, w, h);

    const padX = Math.max(48, w * 0.14);
    const yMid = h * 0.5;
    const gapLeft = padX;
    const gapRight = w - padX;
    const span = gapRight - gapLeft;

    // Electrodes
    ctx!.strokeStyle = tokens.ink;
    ctx!.lineWidth = 1.5;
    ctx!.beginPath();
    ctx!.moveTo(gapLeft, yMid - 28);
    ctx!.lineTo(gapLeft, yMid + 28);
    ctx!.moveTo(gapRight, yMid - 28);
    ctx!.lineTo(gapRight, yMid + 28);
    ctx!.stroke();

    // Dendritic filament growth
    const count = Math.max(2, Math.floor(progress * path.length));
    ctx!.strokeStyle = tokens.acc;
    ctx!.lineWidth = 1.75;
    ctx!.beginPath();
    for (let i = 0; i < count; i++) {
      const [px, py] = path[i];
      const x = gapLeft + px * span;
      const y = yMid + py * 120;
      if (i === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    ctx!.stroke();
    ctx!.restore();

    const vForm = (progress * 2.4).toFixed(2);
    const jitter = progress < 0.96 ? (0.4 + Math.random() * 14.2).toFixed(1) : '100.0';
    voltageEl.textContent = `V_FORM +${vForm} V`;
    currentEl.textContent = progress >= 0.96 ? 'I_CC = 100 µA (CLAMP)' : `I_PRE = ${jitter} µA`;

    if (progress >= 1 && realReady) {
      statusEl.textContent = 'SET · FILAMENT BRIDGED';
      setTimeout(finish, 260);
      return;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
