import {
  BHH, BIH, DE, DI, FE, FI, KEEP, MISC, MS_PER_BLOCK, MS_PER_SAMPLE, BLOCK_SAMPLES, SHIFT, STATE, TRACES, WFT, WHH, WIH, WIDTH, WV,
  hashNormal, packModel, type Runtime, type Simulator, type Snapshot,
} from "./runtime";

/**
 * Reference CPU implementation of the small-model circuit; mirrors the WGSL kernels and the Python
 * SmallSimulator (folded update of browser_small.fold_small, one graph step per ms).
 */
export class CpuSimulator implements Simulator {
  readonly kind = "cpu" as const;
  readonly maxBatch: number;
  private batch = 1;
  private readonly free: number;
  private readonly h: Float32Array;
  private readonly tr: Float32Array;
  private activity: Float32Array;
  private next: Float32Array;
  private readonly sigmaShift: Float32Array;
  private readonly sigmaSum: Float64Array;
  private readonly sigmaSquare: Float64Array;
  private sigmaCount = 0;
  private readonly m: Float32Array;
  private readonly x = new Float64Array(WIDTH);
  private readonly nx = new Float64Array(WIDTH);
  private readonly hv = new Float64Array(WIDTH);

  constructor(private readonly rt: Runtime, maxBatch = 9) {
    this.maxBatch = maxBatch;
    this.free = rt.nodes - rt.inputCells;
    this.h = new Float32Array(maxBatch * WIDTH * this.free);
    this.tr = new Float32Array(maxBatch * TRACES * this.free);
    this.activity = new Float32Array(maxBatch * rt.nodes);
    this.next = new Float32Array(maxBatch * rt.nodes);
    this.sigmaShift = new Float32Array(this.free * STATE);
    this.sigmaSum = new Float64Array(this.free * STATE);
    this.sigmaSquare = new Float64Array(this.free * STATE);
    this.m = packModel(rt);
  }

  reset(batch: number) {
    this.batch = batch;
    this.h.fill(0);
    this.tr.fill(0);
    this.activity.fill(0);
    this.next.fill(0);
  }

  async broadcast(batch: number) {
    const { free } = this;
    const n = this.rt.nodes;
    for (let b = 1; b < batch; b++) {
      this.h.copyWithin(b * WIDTH * free, 0, WIDTH * free);
      this.tr.copyWithin(b * TRACES * free, 0, TRACES * free);
      this.activity.copyWithin(b * n, 0, n);
    }
    this.batch = batch;
  }

  resetSigma() {
    this.sigmaCount = 0;
    this.sigmaSum.fill(0);
    this.sigmaSquare.fill(0);
  }

  private clamp(stimulus: Float32Array) {
    const { nodes: n, inputCells, columns } = this.rt;
    const shared = stimulus.length === columns;
    for (let b = 0; b < this.batch; b++) {
      const offset = shared ? 0 : b * columns;
      for (let i = 0; i < inputCells; i++) {
        const value = stimulus[offset + (i % columns)];
        this.activity[b * n + i] = value;
        this.next[b * n + i] = value;
      }
    }
  }

  /** One ms of every free cell of every copy: activity -> next, then swap. */
  private stepMs() {
    const { nodes: n, inputCells, rowPtr, col, weight } = this.rt;
    const { free, m, x, nx, hv } = this;
    for (let b = 0; b < this.batch; b++) {
      const act = b * n;
      const hBase = b * WIDTH * free;
      const tBase = b * TRACES * free;
      for (let k = 0; k < free; k++) {
        const cell = inputCells + k;
        let s = 0;
        for (let e = rowPtr[cell]; e < rowPtr[cell + 1]; e++) s += weight[e] * this.activity[act + col[e]];
        s = Math.fround(s);
        const ex = Math.max(s, 0);
        const inh = Math.max(-s, 0);
        x.fill(0);
        for (let j = 0; j < TRACES; j++) {
          const index = tBase + j * free + k;
          const t = Math.fround(m[KEEP + j] * this.tr[index] + ex * m[FE + j] - inh * m[FI + j]);
          this.tr[index] = t;
          const w = WFT + j * WIDTH;
          for (let q = 0; q < WIDTH; q++) x[q] += m[w + q] * t;
        }
        let mean = 0;
        for (let q = 0; q < WIDTH; q++) {
          x[q] = x[q] + ex * m[DE + q] - inh * m[DI + q] + m[SHIFT + q];
          mean += x[q];
        }
        mean /= WIDTH;
        let variance = 0;
        for (let q = 0; q < WIDTH; q++) variance += (x[q] - mean) ** 2;
        variance /= WIDTH;
        const inv = 1 / Math.sqrt(variance + 1e-5);
        for (let q = 0; q < WIDTH; q++) {
          nx[q] = (x[q] - mean) * inv;
          hv[q] = this.h[hBase + q * free + k];
        }
        let sy = 0, syy = 0, swy = 0;
        for (let u = 0; u < WIDTH; u++) {
          let gr = m[BIH + u] + m[BHH + u];
          let gz = m[BIH + WIDTH + u] + m[BHH + WIDTH + u];
          let gin = m[BIH + 2 * WIDTH + u];
          let ghn = m[BHH + 2 * WIDTH + u];
          const ir = WIH + u * WIDTH, iz = WIH + (WIDTH + u) * WIDTH, ic = WIH + (2 * WIDTH + u) * WIDTH;
          const hr = WHH + u * WIDTH, hz = WHH + (WIDTH + u) * WIDTH, hc = WHH + (2 * WIDTH + u) * WIDTH;
          for (let q = 0; q < WIDTH; q++) {
            gr += m[ir + q] * nx[q] + m[hr + q] * hv[q];
            gz += m[iz + q] * nx[q] + m[hz + q] * hv[q];
            gin += m[ic + q] * nx[q];
            ghn += m[hc + q] * hv[q];
          }
          const reset = 1 / (1 + Math.exp(-gr));
          const update = 1 / (1 + Math.exp(-gz));
          const cand = Math.tanh(gin + reset * ghn);
          const hn = Math.fround((1 - update) * cand + update * hv[u]);
          this.h[hBase + u * free + k] = hn;
          const yc = x[u] + hn - mean;
          sy += yc;
          syy += yc * yc;
          swy += m[WV + u] * yc;
        }
        let sx = 0, sxx = 0, swx = 0;
        for (let q = 0; q < WIDTH; q++) {
          const d = x[q] - mean;
          sx += d;
          sxx += d * d;
          swx += m[WV + WIDTH + q] * d;
        }
        const m2 = (sy + sx) / 64;
        const var2 = (syy + sxx) / 64 - m2 * m2;
        this.next[act + cell] = (swy + swx - m2 * m[MISC + 1]) / Math.sqrt(var2 + 1e-5) + m[MISC];
      }
    }
    const swap = this.activity;
    this.activity = this.next;
    this.next = swap;
  }

  async run(stimulus: Float32Array, blocks: number, options?: { sigma?: { from: number; to: number; offset: number } }) {
    const { recordIndex, nodes: n } = this.rt;
    const B = this.batch;
    const R = recordIndex.length;
    const recorded = new Float32Array(blocks * B * BLOCK_SAMPLES * R);
    this.clamp(stimulus);
    for (let k = 0; k < blocks; k++) {
      for (let ms = 0; ms < MS_PER_BLOCK; ms++) {
        this.stepMs();
        if (ms % MS_PER_SAMPLE === MS_PER_SAMPLE - 1) {
          const sample = Math.floor(ms / MS_PER_SAMPLE);
          for (let b = 0; b < B; b++) {
            const out = ((k * B + b) * BLOCK_SAMPLES + sample) * R;
            for (let r = 0; r < R; r++) recorded[out + r] = this.activity[b * n + recordIndex[r]];
          }
        }
      }
      const sigma = options?.sigma;
      if (sigma) {
        const index = sigma.offset + k;
        if (index >= sigma.from && index < sigma.to) this.accumulateSigma();
      }
    }
    return recorded;
  }

  /** Free state value j (GRU 0..31, traces 32..95, activity 96) of cell k in copy b. */
  private value(b: number, k: number, j: number) {
    const { free } = this;
    if (j < WIDTH) return this.h[(b * WIDTH + j) * free + k];
    if (j < WIDTH + TRACES) return this.tr[(b * TRACES + j - WIDTH) * free + k];
    return this.activity[b * this.rt.nodes + this.rt.inputCells + k];
  }

  private accumulateSigma() {
    const first = this.sigmaCount === 0;
    for (let k = 0; k < this.free; k++) {
      for (let j = 0; j < STATE; j++) {
        const index = k * STATE + j;
        const value = this.value(0, k, j);
        if (first) this.sigmaShift[index] = value;
        const delta = value - this.sigmaShift[index];
        this.sigmaSum[index] += delta;
        this.sigmaSquare[index] += delta * delta;
      }
    }
    this.sigmaCount++;
  }

  async perturb(amplitude: number, seeds: number[], _floor: number) {
    const { free } = this;
    const n = this.rt.nodes;
    for (let copy = 1; copy < this.batch; copy++) {
      const seed = seeds[copy - 1];
      for (let k = 0; k < free; k++) {
        for (let j = 0; j < STATE; j++) {
          const index = k * STATE + j;
          const mean = this.sigmaSum[index] / this.sigmaCount;
          const sigma = Math.sqrt(Math.max(this.sigmaSquare[index] / this.sigmaCount - mean * mean, 0));
          const noise = amplitude * sigma * hashNormal(seed, index);
          if (j < WIDTH) this.h[(copy * WIDTH + j) * free + k] += noise;
          else if (j < WIDTH + TRACES) this.tr[(copy * TRACES + j - WIDTH) * free + k] += noise;
          else this.activity[copy * n + this.rt.inputCells + k] += noise;
        }
      }
    }
  }

  async snapshot(): Promise<Snapshot> {
    const { free } = this;
    return {
      h: this.h.slice(0, WIDTH * free),
      tr: this.tr.slice(0, TRACES * free),
      activity: this.activity.slice(0, this.rt.nodes),
    };
  }

  async restore(snapshot: Snapshot) {
    this.h.set(snapshot.h, 0);
    this.tr.set(snapshot.tr, 0);
    this.activity.set(snapshot.activity, 0);
    this.next.set(snapshot.activity, 0);
    this.batch = 1;
  }

  destroy() {}
}
