/**
 * Pure JS 8x5 Crossbar Spiking Neural Network (Section 5, Act III)
 * Renderer-independent so T3/T2 (WebGL), T1 (2D Canvas), and T0 reuse the same dynamics.
 */
export const SNN_ROWS = 8;
export const SNN_COLS = 5;
export const LIF_LEAK = 0.9;
export const LIF_THRESHOLD = 0.9;

export class CrossbarSNN {
  weights: Float32Array;
  potentials: Float32Array;
  rowSpikes: Uint8Array;
  colSpikes: Uint8Array;
  raster: number[][] = [];
  tickCount = 0;
  private burstTicks: Uint8Array;

  constructor() {
    this.weights = new Float32Array(SNN_ROWS * SNN_COLS);
    this.potentials = new Float32Array(SNN_COLS);
    this.rowSpikes = new Uint8Array(SNN_ROWS);
    this.colSpikes = new Uint8Array(SNN_COLS);
    this.burstTicks = new Uint8Array(SNN_ROWS);
    this.resetWeights();
  }

  resetWeights(): void {
    for (let i = 0; i < this.weights.length; i++) {
      this.weights[i] = 0.2 + Math.random() * 0.25;
    }
    this.potentials.fill(0);
    this.colSpikes.fill(0);
    this.raster = [];
  }

  injectRowBurst(row: number): void {
    if (row >= 0 && row < SNN_ROWS) {
      this.burstTicks[row] = 4;
    }
  }

  pulsePattern(): void {
    for (let r = 0; r < 4; r++) {
      this.burstTicks[r] = 5;
    }
  }

  step(): void {
    this.tickCount++;
    this.rowSpikes.fill(0);
    this.colSpikes.fill(0);

    // Rows 0..3: periodic pattern; Rows 4..7: random noise
    const patternPhase = this.tickCount % 6 === 0;
    for (let r = 0; r < SNN_ROWS; r++) {
      if (this.burstTicks[r] > 0) {
        this.rowSpikes[r] = 1;
        this.burstTicks[r]--;
      } else if (r < 4) {
        if (patternPhase) this.rowSpikes[r] = 1;
      } else if (Math.random() < 0.08) {
        this.rowSpikes[r] = 1;
      }
    }

    // Leaky integrate-and-fire bitline neurons
    let winner = -1;
    let maxV = -1;
    for (let c = 0; c < SNN_COLS; c++) {
      let sum = 0;
      for (let r = 0; r < SNN_ROWS; r++) {
        if (this.rowSpikes[r]) {
          sum += this.weights[r * SNN_COLS + c];
        }
      }
      this.potentials[c] = LIF_LEAK * this.potentials[c] + sum * 0.35;
      if (this.potentials[c] >= LIF_THRESHOLD && this.potentials[c] > maxV) {
        maxV = this.potentials[c];
        winner = c;
      }
    }

    // Winner-take-all reset + online STDP
    if (winner >= 0) {
      this.colSpikes[winner] = 1;
      this.potentials.fill(0);

      for (let r = 0; r < SNN_ROWS; r++) {
        const idx = r * SNN_COLS + winner;
        const w = this.weights[idx];
        if (this.rowSpikes[r]) {
          this.weights[idx] = Math.min(1, w + 0.06 * (1 - w));
        } else {
          this.weights[idx] = Math.max(0.05, w - 0.02 * w);
        }
      }
    }

    // Record compact spike raster (max 64 frames)
    const frameMask: number[] = [];
    for (let r = 0; r < SNN_ROWS; r++) {
      if (this.rowSpikes[r]) frameMask.push(r);
    }
    this.raster.push(frameMask);
    if (this.raster.length > 64) this.raster.shift();
  }
}
