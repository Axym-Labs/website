// Exported AxoSim FlyVis runtime: graph, folded small-model neuron update and protocol.
// Produced by `python -m axosim_demo.browser_small export` (Axym-Labs/axosim-demo).

/** The trained cell of the small AxoSim model with its site rows, cell embedding and layer-norm affine maps folded in. */
export interface SmallModel {
  keep: number[]; // 64 filter decays
  Fe: number[]; // 64
  Fi: number[]; // 64
  De: number[]; // 32
  Di: number[]; // 32
  shift: number[]; // 32
  Wf: number[][]; // 32 x 64
  Wih: number[][]; // 96 x 32
  bih: number[];
  Whh: number[][]; // 96 x 32
  bhh: number[];
  wv: number[]; // 64
  bv: number[]; // 1
}

export interface Protocol {
  warmup_seconds: number;
  hold_seconds: number;
  descriptor_seconds: [number, number];
  speed_seconds: [number, number];
  orbit: {
    transition_seconds: [number, number];
    post_transition_seconds: [number, number];
    reference_orbit_seconds: [number, number];
    oscillation_seconds: [number, number];
    approach_pca_components: number;
    minimum_orbit_approach_ratio: number;
    maximum_peak_frequency_drift_hz: number;
    minimum_peak_power_fraction: number;
    amplitude_ratio: [number, number];
  };
  perturbation: {
    sigma_window_seconds: [number, number];
    distance_orbit_seconds: [number, number];
    amplitude_sigma: number;
    seeds: number[];
    continuation_seconds: number;
    late_seconds: number;
    return_threshold: number;
    sigma_floor: number;
  };
}

export interface StimulusConfig {
  sample_seconds: number;
  block_samples: number;
  frame_width: number;
  frame_height: number;
  lattice_scale: number;
  luminance: [number, number, number];
  normalization: { mean: number; standard_deviation: number; clip: [number, number] };
  gray_level: number;
}

export interface Runtime {
  nodes: number;
  edges: number;
  inputCells: number;
  columns: number;
  recordIndex: Int32Array;
  latticeX: Float64Array;
  latticeY: Float64Array;
  stimulus: StimulusConfig;
  protocol: Protocol;
  model: SmallModel;
  rowPtr: Int32Array;
  col: Int32Array;
  weight: Float32Array;
}

// The circuit steps every ms; the analysis reads it every 4 ms (a sample, the activity after the sample's
// last ms) in blocks of four samples (16 ms).
export const SAMPLE_SECONDS = 0.004;
export const BLOCK_SAMPLES = 4;
export const BLOCK_SECONDS = SAMPLE_SECONDS * BLOCK_SAMPLES;
export const MS_PER_SAMPLE = 4;
export const MS_PER_BLOCK = MS_PER_SAMPLE * BLOCK_SAMPLES;
export const WIDTH = 32; // GRU state values per cell
export const TRACES = 64; // synaptic filter traces per cell
export const STATE = WIDTH + TRACES + 1; // free recurrent values per cell (GRU, traces, activity)

export const blocksFor = (seconds: number) => Math.ceil(seconds / BLOCK_SECONDS - 1e-9);
export const sampleIndex = (seconds: number) => Math.round(seconds / SAMPLE_SECONDS);

export async function fetchBinary(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${url} (${response.status})`);
  if (url.endsWith(".gz")) {
    const stream = response.body!.pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).arrayBuffer();
  }
  return response.arrayBuffer();
}

export async function loadRuntime(base: string): Promise<Runtime> {
  const response = await fetch(`${base}/runtime.json`);
  if (!response.ok) throw new Error(`Failed to load runtime (${response.status})`);
  const descriptor = await response.json();
  const file = (name: string) => `${base}/${descriptor.files[name].path}`;
  const [rowPtr, col, weightIndex, weightTable] = await Promise.all([
    fetchBinary(file("row_ptr")),
    fetchBinary(file("col")),
    fetchBinary(file("weight_index")),
    fetchBinary(file("weight_table")),
  ]);
  const index = new Uint16Array(weightIndex);
  const table = new Float32Array(weightTable);
  const weight = new Float32Array(index.length);
  for (let e = 0; e < index.length; e++) weight[e] = table[index[e]];
  return {
    nodes: descriptor.nodes,
    edges: descriptor.edges,
    inputCells: descriptor.input_cells,
    columns: descriptor.columns,
    recordIndex: Int32Array.from(descriptor.record_index),
    latticeX: Float64Array.from(descriptor.lattice_x),
    latticeY: Float64Array.from(descriptor.lattice_y),
    stimulus: descriptor.stimulus,
    protocol: descriptor.image_protocol,
    model: descriptor.model,
    rowPtr: new Int32Array(rowPtr),
    col: new Int32Array(col),
    weight,
  };
}

// Deterministic standard normal from (seed, index): PCG hash + Box-Muller.
// Identical in the WGSL kernel so CPU and GPU perturbations agree.
export function pcgHash(value: number): number {
  const state = (Math.imul(value >>> 0, 747796405) + 2891336453) >>> 0;
  const shift = ((state >>> 28) + 4) >>> 0;
  const word = Math.imul(((state >>> shift) ^ state) >>> 0, 277803737) >>> 0;
  return ((word >>> 22) ^ word) >>> 0;
}

export function hashNormal(seed: number, index: number): number {
  const a = pcgHash((index * 2) ^ pcgHash(seed));
  const b = pcgHash((index * 2 + 1) ^ pcgHash(seed + 0x9e3779b9));
  const u1 = (a + 1) / 4294967297;
  const u2 = b / 4294967296;
  return Math.fround(Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2));
}

export interface Snapshot {
  h: Float32Array; // 32 x free (copy 0)
  tr: Float32Array; // 64 x free
  activity: Float32Array; // nodes
}

/**
 * Simulator over B independent copies of the circuit. State layout: h [b][32][free], tr [b][64][free],
 * activity [b][node]; the photoreceptors of copy b are clamped to its held stimulus.
 */
export interface Simulator {
  readonly kind: "webgpu" | "cpu";
  readonly maxBatch: number;
  /** Zero all state for `batch` copies. */
  reset(batch: number): void;
  /** Copy copy 0's state into copies 1..batch-1 (and set the active batch). */
  broadcast(batch: number): Promise<void>;
  /**
   * Advance `blocks` blocks of 16 ms with the photoreceptors held at `stimulus` (B*721 values, one
   * retinal sample per copy). Returns recorded (block, b, 4, R). With `sigma`, the free state of copy 0
   * at the end of each block whose index (relative to `offset`) lies in [from, to) is accumulated.
   */
  run(
    stimulus: Float32Array,
    blocks: number,
    options?: { sigma?: { from: number; to: number; offset: number } },
  ): Promise<Float32Array>;
  /** Reset sigma accumulators. */
  resetSigma(): void;
  /** Add amplitude*sigma*N(0,1) to the free state of copies 1..B-1 (seed per copy). */
  perturb(amplitude: number, seeds: number[], floor: number): Promise<void>;
  /** Current state of copy 0. */
  snapshot(): Promise<Snapshot>;
  restore(snapshot: Snapshot): Promise<void>;
  destroy(): void;
}

// Packed model layout (floats), shared by the CPU simulator and the WGSL uniform buffer (vec4 aligned).
export const WFT = 0; // Wf transposed, 64 x 32
export const WIH = 2048; // 96 x 32
export const WHH = 5120; // 96 x 32
export const KEEP = 8192;
export const FE = 8256;
export const FI = 8320;
export const DE = 8384;
export const DI = 8416;
export const SHIFT = 8448;
export const BIH = 8480;
export const BHH = 8576;
export const WV = 8672;
export const MISC = 8736; // bv, sum(wv)
export const MODEL_SIZE = 8740;

export function packModel(rt: Runtime): Float32Array {
  const m = new Float32Array(MODEL_SIZE);
  const model = rt.model;
  model.Wf.forEach((row, k) => row.forEach((v, j) => (m[WFT + j * WIDTH + k] = v)));
  model.Wih.forEach((row, g) => row.forEach((v, q) => (m[WIH + g * WIDTH + q] = v)));
  model.Whh.forEach((row, g) => row.forEach((v, q) => (m[WHH + g * WIDTH + q] = v)));
  m.set(model.keep, KEEP);
  m.set(model.Fe, FE);
  m.set(model.Fi, FI);
  m.set(model.De, DE);
  m.set(model.Di, DI);
  m.set(model.shift, SHIFT);
  m.set(model.bih, BIH);
  m.set(model.bhh, BHH);
  m.set(model.wv, WV);
  m[MISC] = model.bv[0];
  let total = 0;
  for (const v of model.wv) total += Math.fround(v);
  m[MISC + 1] = total;
  return m;
}
