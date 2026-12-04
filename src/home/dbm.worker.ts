/**
 * Dielectric Breakdown Model (DBM) Web Worker
 * Solves Laplace potential on a 160x60 lattice between horizontal electrodes
 * and grows a stochastic dendritic filament one cell at a time with seeded RNG.
 */

export interface DbmCell {
  x: number; // normalized [-1, 1]
  y: number; // normalized [-0.375, 0.375]
  order: number; // 0 = trunk, 1+ = side branch
  step: number;
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function solveDbm(seed = 4219): DbmCell[] {
  const W = 160;
  const H = 60;
  const rand = mulberry32(seed);
  const phi = new Float32Array(W * H);
  const cluster = new Uint8Array(W * H); // 1 = left electrode/cluster, 2 = right electrode/cluster
  const cells: DbmCell[] = [];

  // Initialize left (x=0) and right (x=W-1) electrodes
  for (let y = 0; y < H; y++) {
    cluster[y * W + 0] = 1;
    cluster[y * W + (W - 1)] = 2;
    phi[y * W + (W - 1)] = 1.0;
  }

  // Linear initial potential gradient
  for (let y = 0; y < H; y++) {
    for (let x = 1; x < W - 1; x++) {
      phi[y * W + x] = x / (W - 1);
    }
  }

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  // Seed initial nucleation tips near center-y of both electrodes
  const midY = Math.floor(H / 2);
  cluster[midY * W + 1] = 1;
  phi[midY * W + 1] = 0;
  cells.push({ x: (1 / (W - 1)) * 2 - 1, y: 0, order: 0, step: 0 });

  cluster[midY * W + (W - 2)] = 2;
  phi[midY * W + (W - 2)] = 1;
  cells.push({ x: ((W - 2) / (W - 1)) * 2 - 1, y: 0, order: 0, step: 1 });

  let bridged = false;
  const eta = 1.6; // DBM exponent

  for (let iter = 2; iter < 520 && !bridged; iter++) {
    // 18 Gauss-Seidel relaxation sweeps
    for (let s = 0; s < 18; s++) {
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const idx = y * W + x;
          if (cluster[idx]) continue;
          phi[idx] = 0.25 * (phi[idx - 1] + phi[idx + 1] + phi[idx - W] + phi[idx + W]);
        }
      }
    }

    // Collect candidate perimeter cells
    const candidates: Array<{ idx: number; x: number; y: number; weight: number; side: number }> = [];
    let totalWeight = 0;

    for (let y = 4; y < H - 4; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = y * W + x;
        if (cluster[idx]) continue;

        let touchLeft = false;
        let touchRight = false;
        for (const [dx, dy] of dirs) {
          const n = cluster[(y + dy) * W + (x + dx)];
          if (n === 1) touchLeft = true;
          if (n === 2) touchRight = true;
        }
        if (!touchLeft && !touchRight) continue;

        if (touchLeft && touchRight) {
          cluster[idx] = 1;
          cells.push({
            x: (x / (W - 1)) * 2 - 1,
            y: ((y - midY) / H) * 0.85,
            order: 0,
            step: iter,
          });
          bridged = true;
          break;
        }

        const p = touchLeft ? phi[idx] : 1 - phi[idx];
        const w = Math.pow(Math.max(0.001, p), eta);
        candidates.push({ idx, x, y, weight: w, side: touchLeft ? 1 : 2 });
        totalWeight += w;
      }
      if (bridged) break;
    }

    if (bridged || candidates.length === 0) break;

    let r = rand() * totalWeight;
    let chosen = candidates[candidates.length - 1];
    for (const c of candidates) {
      r -= c.weight;
      if (r <= 0) {
        chosen = c;
        break;
      }
    }

    cluster[chosen.idx] = chosen.side;
    phi[chosen.idx] = chosen.side === 1 ? 0 : 1;
    const distFromCenter = Math.abs(chosen.y - midY);
    cells.push({
      x: (chosen.x / (W - 1)) * 2 - 1,
      y: ((chosen.y - midY) / H) * 0.85,
      order: distFromCenter <= 3 ? 0 : 1,
      step: iter,
    });
  }

  return cells;
}

self.onmessage = (e: MessageEvent<{ seed?: number }>) => {
  const cells = solveDbm(e.data?.seed ?? 4219);
  self.postMessage({ cells });
};
