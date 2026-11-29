/// <reference types="@webgpu/types" />
import {
  BHH, BIH, BLOCK_SAMPLES, DE, DI, FE, FI, KEEP, MISC, MODEL_SIZE, MS_PER_BLOCK, MS_PER_SAMPLE, SHIFT, STATE, TRACES, WFT, WHH, WIH,
  WIDTH, WV, packModel, type Runtime, type Simulator, type Snapshot,
} from "./runtime";

const WORKGROUP = 64;
const MAX_CHUNK = 8; // blocks per submission (128 graph steps) for one copy; fewer for perturbation branches

// Packed-model offsets in vec4 units.
const v4 = (offset: number) => offset / 4;

const COMMON = /* wgsl */ `
struct Dims { batch: u32, nodes: u32, inputs: u32, free: u32, records: u32, columns: u32, slot: u32, pad: u32 };
@group(0) @binding(0) var<uniform> dims: Dims;
`;

// Clamp the photoreceptors of every copy to its held sample in both activity buffers.
const CLAMP = COMMON + /* wgsl */ `
@group(0) @binding(1) var<storage, read> stim: array<f32>;
@group(0) @binding(2) var<storage, read_write> act0: array<f32>;
@group(0) @binding(3) var<storage, read_write> act1: array<f32>;
@compute @workgroup_size(${WORKGROUP})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= dims.batch * dims.inputs) { return; }
  let b = id / dims.inputs;
  let i = id - b * dims.inputs;
  let value = stim[b * dims.columns + i % dims.columns];
  act0[b * dims.nodes + i] = value;
  act1[b * dims.nodes + i] = value;
}`;

// One ms of one free cell of one copy: CSR gather of its signed input, then the folded small-model update.
const STEP = COMMON + /* wgsl */ `
@group(0) @binding(1) var<uniform> m: array<vec4<f32>, ${MODEL_SIZE / 4}>;
@group(0) @binding(2) var<storage, read> rowPtr: array<u32>;
@group(0) @binding(3) var<storage, read> col: array<u32>;
@group(0) @binding(4) var<storage, read> weight: array<f32>;
@group(0) @binding(5) var<storage, read> actIn: array<f32>;
@group(0) @binding(6) var<storage, read_write> actOut: array<f32>;
@group(0) @binding(7) var<storage, read_write> h: array<f32>;
@group(0) @binding(8) var<storage, read_write> tr: array<f32>;
var<private> x: array<vec4<f32>, 8>;
var<private> nx: array<vec4<f32>, 8>;
var<private> hv: array<vec4<f32>, 8>;
fn sigmoid(v: f32) -> f32 { return 1.0 / (1.0 + exp(-clamp(v, -80.0, 80.0))); }
// GRU unit u; returns its new state.
fn unit(u: u32, hold: f32) -> f32 {
  let q4 = u / 4u;
  let c4 = u % 4u;
  var gr = m[${v4(BIH)}u + q4][c4] + m[${v4(BHH)}u + q4][c4];
  var gz = m[${v4(BIH + WIDTH)}u + q4][c4] + m[${v4(BHH + WIDTH)}u + q4][c4];
  var gin = m[${v4(BIH + 2 * WIDTH)}u + q4][c4];
  var ghn = m[${v4(BHH + 2 * WIDTH)}u + q4][c4];
  let ir = ${v4(WIH)}u + u * 8u;
  let iz = ${v4(WIH + WIDTH * WIDTH)}u + u * 8u;
  let ic = ${v4(WIH + 2 * WIDTH * WIDTH)}u + u * 8u;
  let hr = ${v4(WHH)}u + u * 8u;
  let hz = ${v4(WHH + WIDTH * WIDTH)}u + u * 8u;
  let hc = ${v4(WHH + 2 * WIDTH * WIDTH)}u + u * 8u;
  for (var q = 0u; q < 8u; q = q + 1u) {
    gr = gr + dot(m[ir + q], nx[q]) + dot(m[hr + q], hv[q]);
    gz = gz + dot(m[iz + q], nx[q]) + dot(m[hz + q], hv[q]);
    gin = gin + dot(m[ic + q], nx[q]);
    ghn = ghn + dot(m[hc + q], hv[q]);
  }
  let reset = sigmoid(gr);
  let update = sigmoid(gz);
  let cand = tanh(clamp(gin + reset * ghn, -20.0, 20.0));
  return (1.0 - update) * cand + update * hold;
}
@compute @workgroup_size(${WORKGROUP})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  let F = dims.free;
  if (id >= dims.batch * F) { return; }
  let b = id / F;
  let k = id - b * F;
  let cell = dims.inputs + k;
  let abase = b * dims.nodes;
  var s = 0.0;
  let end = rowPtr[cell + 1u];
  for (var e = rowPtr[cell]; e < end; e = e + 1u) { s = s + weight[e] * actIn[abase + col[e]]; }
  let ex = max(s, 0.0);
  let inh = max(-s, 0.0);
  for (var q = 0u; q < 8u; q = q + 1u) { x[q] = vec4<f32>(0.0); }
  let tbase = b * ${TRACES}u * F + k;
  for (var jj = 0u; jj < 16u; jj = jj + 1u) {
    let i0 = tbase + jj * 4u * F;
    let old = vec4<f32>(tr[i0], tr[i0 + F], tr[i0 + 2u * F], tr[i0 + 3u * F]);
    let t = m[${v4(KEEP)}u + jj] * old + ex * m[${v4(FE)}u + jj] - inh * m[${v4(FI)}u + jj];
    tr[i0] = t.x;
    tr[i0 + F] = t.y;
    tr[i0 + 2u * F] = t.z;
    tr[i0 + 3u * F] = t.w;
    let w = ${v4(WFT)}u + jj * 32u;
    for (var q = 0u; q < 8u; q = q + 1u) {
      x[q] = x[q] + m[w + q] * t.x + m[w + 8u + q] * t.y + m[w + 16u + q] * t.z + m[w + 24u + q] * t.w;
    }
  }
  var mean = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) {
    x[q] = x[q] + ex * m[${v4(DE)}u + q] - inh * m[${v4(DI)}u + q] + m[${v4(SHIFT)}u + q];
    mean = mean + x[q].x + x[q].y + x[q].z + x[q].w;
  }
  mean = mean / 32.0;
  var variance = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) { let d = x[q] - vec4<f32>(mean); variance = variance + dot(d, d); }
  variance = variance / 32.0;
  let inv = 1.0 / sqrt(variance + 1e-5);
  let hbase = b * ${WIDTH}u * F + k;
  for (var q = 0u; q < 8u; q = q + 1u) {
    nx[q] = (x[q] - vec4<f32>(mean)) * inv;
    let i0 = hbase + q * 4u * F;
    hv[q] = vec4<f32>(h[i0], h[i0 + F], h[i0 + 2u * F], h[i0 + 3u * F]);
  }
  var sy = 0.0;
  var syy = 0.0;
  var swy = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) {
    let xq = x[q];
    let hq = hv[q];
    let n = vec4<f32>(unit(q * 4u, hq.x), unit(q * 4u + 1u, hq.y), unit(q * 4u + 2u, hq.z), unit(q * 4u + 3u, hq.w));
    let i0 = hbase + q * 4u * F;
    h[i0] = n.x;
    h[i0 + F] = n.y;
    h[i0 + 2u * F] = n.z;
    h[i0 + 3u * F] = n.w;
    let yc = xq + n - vec4<f32>(mean);
    sy = sy + yc.x + yc.y + yc.z + yc.w;
    syy = syy + dot(yc, yc);
    swy = swy + dot(m[${v4(WV)}u + q], yc);
  }
  var sx = 0.0;
  var sxx = 0.0;
  var swx = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) {
    let d = x[q] - vec4<f32>(mean);
    sx = sx + d.x + d.y + d.z + d.w;
    sxx = sxx + dot(d, d);
    swx = swx + dot(m[${v4(WV + WIDTH)}u + q], d);
  }
  let m2 = (sy + sx) / 64.0;
  let var2 = (syy + sxx) / 64.0 - m2 * m2;
  let misc = m[${v4(MISC)}u];
  actOut[abase + cell] = (swy + swx - m2 * misc.y) / sqrt(var2 + 1e-5) + misc.x;
}`;

// Copy the recorded cells of every copy into sample slot dims.slot of the block record (B, 4, R).
const RECORD = COMMON + /* wgsl */ `
@group(0) @binding(1) var<storage, read> recIndex: array<u32>;
@group(0) @binding(2) var<storage, read> act: array<f32>;
@group(0) @binding(3) var<storage, read_write> rec: array<f32>;
@compute @workgroup_size(${WORKGROUP})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= dims.batch * dims.records) { return; }
  let b = id / dims.records;
  let r = id - b * dims.records;
  rec[(b * ${BLOCK_SAMPLES}u + dims.slot) * dims.records + r] = act[b * dims.nodes + recIndex[r]];
}`;

// Free state value j of cell k in copy 0: GRU (0..31), traces (32..95), activity (96).
const STATE_VALUE = /* wgsl */ `
fn value(k: u32, j: u32) -> f32 {
  if (j < ${WIDTH}u) { return h[j * dims.free + k]; }
  if (j < ${WIDTH + TRACES}u) { return tr[(j - ${WIDTH}u) * dims.free + k]; }
  return act[dims.inputs + k];
}`;

const SIGMA = COMMON + /* wgsl */ `
@group(0) @binding(1) var<storage, read> act: array<f32>;
@group(0) @binding(2) var<storage, read> h: array<f32>;
@group(0) @binding(3) var<storage, read> tr: array<f32>;
@group(0) @binding(4) var<storage, read_write> shift: array<f32>;
@group(0) @binding(5) var<storage, read_write> total: array<f32>;
@group(0) @binding(6) var<storage, read_write> square: array<f32>;
${STATE_VALUE}
@compute @workgroup_size(${WORKGROUP})
fn init(@builtin(global_invocation_id) gid: vec3<u32>) {
  let k = gid.x;
  if (k >= dims.free) { return; }
  for (var j = 0u; j < ${STATE}u; j = j + 1u) {
    shift[k * ${STATE}u + j] = value(k, j);
    total[k * ${STATE}u + j] = 0.0;
    square[k * ${STATE}u + j] = 0.0;
  }
}
@compute @workgroup_size(${WORKGROUP})
fn accumulate(@builtin(global_invocation_id) gid: vec3<u32>) {
  let k = gid.x;
  if (k >= dims.free) { return; }
  for (var j = 0u; j < ${STATE}u; j = j + 1u) {
    let delta = value(k, j) - shift[k * ${STATE}u + j];
    total[k * ${STATE}u + j] = total[k * ${STATE}u + j] + delta;
    square[k * ${STATE}u + j] = square[k * ${STATE}u + j] + delta * delta;
  }
}`;

const PERTURB = /* wgsl */ `
struct Perturb { batch: u32, nodes: u32, inputs: u32, free: u32, count: f32, amplitude: f32, pad0: u32, pad1: u32, seeds: array<vec4<u32>, 2> };
@group(0) @binding(0) var<uniform> p: Perturb;
@group(0) @binding(1) var<storage, read> total: array<f32>;
@group(0) @binding(2) var<storage, read> square: array<f32>;
@group(0) @binding(3) var<storage, read_write> act: array<f32>;
@group(0) @binding(4) var<storage, read_write> h: array<f32>;
@group(0) @binding(5) var<storage, read_write> tr: array<f32>;
fn pcg(v: u32) -> u32 {
  let state = v * 747796405u + 2891336453u;
  let word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
fn normal(seed: u32, index: u32) -> f32 {
  let a = pcg((index * 2u) ^ pcg(seed));
  let b = pcg((index * 2u + 1u) ^ pcg(seed + 0x9e3779b9u));
  let u1 = (f32(a) + 1.0) / 4294967297.0;
  let u2 = f32(b) / 4294967296.0;
  return sqrt(-2.0 * log(u1)) * cos(6.283185307179586 * u2);
}
@compute @workgroup_size(${WORKGROUP})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= (p.batch - 1u) * p.free) { return; }
  let copy = 1u + id / p.free;
  let k = id % p.free;
  let seedIndex = copy - 1u;
  let seed = p.seeds[seedIndex / 4u][seedIndex % 4u];
  for (var j = 0u; j < ${STATE}u; j = j + 1u) {
    let index = k * ${STATE}u + j;
    let mean = total[index] / p.count;
    let sigma = sqrt(max(square[index] / p.count - mean * mean, 0.0));
    let noise = p.amplitude * sigma * normal(seed, index);
    if (j < ${WIDTH}u) {
      let at = (copy * ${WIDTH}u + j) * p.free + k;
      h[at] = h[at] + noise;
    } else if (j < ${WIDTH + TRACES}u) {
      let at = (copy * ${TRACES}u + j - ${WIDTH}u) * p.free + k;
      tr[at] = tr[at] + noise;
    } else {
      let at = copy * p.nodes + p.inputs + k;
      act[at] = act[at] + noise;
    }
  }
}`;

// Copy copy 0's free state and activity into copies 1..batch-1.
const BROADCAST = COMMON + /* wgsl */ `
@group(0) @binding(1) var<storage, read_write> act: array<f32>;
@group(0) @binding(2) var<storage, read_write> h: array<f32>;
@group(0) @binding(3) var<storage, read_write> tr: array<f32>;
@compute @workgroup_size(${WORKGROUP})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= (dims.batch - 1u) * dims.nodes) { return; }
  let copy = 1u + id / dims.nodes;
  let node = id % dims.nodes;
  act[copy * dims.nodes + node] = act[node];
  if (node < dims.inputs) { return; }
  let k = node - dims.inputs;
  for (var j = 0u; j < ${WIDTH}u; j = j + 1u) { h[(copy * ${WIDTH}u + j) * dims.free + k] = h[j * dims.free + k]; }
  for (var j = 0u; j < ${TRACES}u; j = j + 1u) { tr[(copy * ${TRACES}u + j) * dims.free + k] = tr[j * dims.free + k]; }
}`;

export async function requestDevice(): Promise<GPUDevice | null> {
  if (typeof navigator === "undefined" || !("gpu" in navigator)) return null;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return null;
    return await adapter.requestDevice({
      requiredLimits: {
        maxStorageBufferBindingSize: Math.min(adapter.limits.maxStorageBufferBindingSize, 256 * 1024 * 1024),
        maxBufferSize: Math.min(adapter.limits.maxBufferSize, 256 * 1024 * 1024),
        maxStorageBuffersPerShaderStage: Math.min(adapter.limits.maxStorageBuffersPerShaderStage, 8),
      },
    });
  } catch {
    return null;
  }
}

export class GpuSimulator implements Simulator {
  readonly kind = "webgpu" as const;
  private batch = 1;
  private parity = 0; // index of the activity buffer holding the latest outputs
  private sigmaCount = 0;
  private readonly n: number;
  private readonly free: number;
  private readonly R: number;
  private readonly bufs: Record<string, GPUBuffer> = {};
  private readonly pipelines: Record<string, GPUComputePipeline> = {};
  private readonly groups: Record<string, GPUBindGroup> = {};
  private error: string | null = null;

  private constructor(private readonly device: GPUDevice, private readonly rt: Runtime, readonly maxBatch: number) {
    this.n = rt.nodes;
    this.free = rt.nodes - rt.inputCells;
    this.R = rt.recordIndex.length;
  }

  static async create(device: GPUDevice, rt: Runtime, maxBatch = 9) {
    const sim = new GpuSimulator(device, rt, maxBatch);
    device.addEventListener("uncapturederror", (event) => {
      sim.error = (event as GPUUncapturedErrorEvent).error.message;
    });
    await sim.build();
    await device.queue.onSubmittedWorkDone();
    if (sim.error) throw new Error(`WebGPU setup failed: ${sim.error}`);
    return sim;
  }

  private check() {
    if (this.error) throw new Error(`WebGPU error: ${this.error}`);
  }

  private buffer(name: string, size: number, usage: number, data?: ArrayBufferView) {
    const buffer = this.device.createBuffer({ size: Math.ceil(size / 4) * 4, usage, mappedAtCreation: !!data });
    if (data) {
      new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      buffer.unmap();
    }
    this.bufs[name] = buffer;
    return buffer;
  }

  private async build() {
    const { device, rt, n, R, maxBatch, free } = this;
    const S = GPUBufferUsage.STORAGE;
    const C = GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST;
    const U = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST;
    for (let slot = 0; slot < BLOCK_SAMPLES; slot++) this.buffer(`dims${slot}`, 32, U);
    this.buffer("perturb", 64, U);
    this.buffer("model", MODEL_SIZE * 4, GPUBufferUsage.UNIFORM, packModel(rt));
    this.buffer("rowPtr", rt.rowPtr.byteLength, S, new Uint32Array(rt.rowPtr.buffer));
    this.buffer("col", rt.col.byteLength, S, new Uint32Array(rt.col.buffer));
    this.buffer("weight", rt.weight.byteLength, S, rt.weight);
    this.buffer("recIndex", R * 4, S, new Uint32Array(rt.recordIndex.buffer));
    this.buffer("act0", maxBatch * n * 4, S | C);
    this.buffer("act1", maxBatch * n * 4, S | C);
    this.buffer("h", maxBatch * WIDTH * free * 4, S | C);
    this.buffer("tr", maxBatch * TRACES * free * 4, S | C);
    this.buffer("stim", maxBatch * rt.columns * 4, S | C);
    this.buffer("recCur", maxBatch * BLOCK_SAMPLES * R * 4, S | C);
    this.buffer("recAll", MAX_CHUNK * maxBatch * BLOCK_SAMPLES * R * 4, S | C);
    this.buffer("staging", MAX_CHUNK * maxBatch * BLOCK_SAMPLES * R * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.buffer("shift", free * STATE * 4, S);
    this.buffer("total", free * STATE * 4, S);
    this.buffer("square", free * STATE * 4, S);
    this.buffer("snapH", WIDTH * free * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.buffer("snapTr", TRACES * free * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.buffer("snapAct", n * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);

    const pipeline = async (name: string, code: string, entryPoint = "main") => {
      const module = device.createShaderModule({ code });
      this.pipelines[name] = await device.createComputePipelineAsync({ layout: "auto", compute: { module, entryPoint } });
    };
    await Promise.all([
      pipeline("clamp", CLAMP),
      pipeline("step", STEP),
      pipeline("record", RECORD),
      pipeline("sigmaInit", SIGMA, "init"),
      pipeline("sigmaAdd", SIGMA, "accumulate"),
      pipeline("perturb", PERTURB),
      pipeline("broadcast", BROADCAST),
    ]);
    const group = (key: string, pipe: string, buffers: string[]) => {
      this.groups[key] = device.createBindGroup({
        layout: this.pipelines[pipe].getBindGroupLayout(0),
        entries: buffers.map((name, binding) => ({ binding, resource: { buffer: this.bufs[name] } })),
      });
    };
    group("clamp", "clamp", ["dims0", "stim", "act0", "act1"]);
    for (const p of [0, 1]) {
      const input = `act${1 - p}`; // the step that writes act${p} reads the other buffer
      const output = `act${p}`;
      group(`step${p}`, "step", ["dims0", "model", "rowPtr", "col", "weight", input, output, "h", "tr"]);
      for (let slot = 0; slot < BLOCK_SAMPLES; slot++) group(`record${p}${slot}`, "record", [`dims${slot}`, "recIndex", output, "recCur"]);
      group(`sigmaInit${p}`, "sigmaInit", ["dims0", output, "h", "tr", "shift", "total", "square"]);
      group(`sigmaAdd${p}`, "sigmaAdd", ["dims0", output, "h", "tr", "shift", "total", "square"]);
      group(`perturb${p}`, "perturb", ["perturb", "total", "square", output, "h", "tr"]);
      group(`broadcast${p}`, "broadcast", ["dims0", output, "h", "tr"]);
    }
  }

  private writeDims() {
    const { rt } = this;
    for (let slot = 0; slot < BLOCK_SAMPLES; slot++) {
      this.device.queue.writeBuffer(
        this.bufs[`dims${slot}`],
        0,
        new Uint32Array([this.batch, this.n, rt.inputCells, this.free, this.R, rt.columns, slot, 0]),
      );
    }
  }

  reset(batch: number) {
    this.batch = batch;
    this.parity = 0;
    const encoder = this.device.createCommandEncoder();
    for (const name of ["act0", "act1", "h", "tr"]) encoder.clearBuffer(this.bufs[name]);
    this.device.queue.submit([encoder.finish()]);
  }

  private dispatch(pass: GPUComputePassEncoder, pipe: string, group: string, threads: number) {
    pass.setPipeline(this.pipelines[pipe]);
    pass.setBindGroup(0, this.groups[group]);
    pass.dispatchWorkgroups(Math.ceil(threads / WORKGROUP));
  }

  async broadcast(batch: number) {
    this.batch = batch;
    this.writeDims();
    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    this.dispatch(pass, "broadcast", `broadcast${this.parity}`, (batch - 1) * this.n);
    pass.end();
    this.device.queue.submit([encoder.finish()]);
    await this.device.queue.onSubmittedWorkDone();
    this.check();
  }

  resetSigma() {
    this.sigmaCount = 0;
  }

  async run(stimulus: Float32Array, blocks: number, options?: { sigma?: { from: number; to: number; offset: number } }) {
    const { rt, R } = this;
    const B = this.batch;
    const recorded = new Float32Array(blocks * B * BLOCK_SAMPLES * R);
    this.writeDims();
    const columns = rt.columns;
    const stim = stimulus.length === columns ? new Float32Array(B * columns).map((_, i) => stimulus[i % columns]) : stimulus;
    this.device.queue.writeBuffer(this.bufs.stim, 0, stim);
    let clamped = false;
    const blockBytes = B * BLOCK_SAMPLES * R * 4;
    const perSubmit = B > 1 ? 2 : MAX_CHUNK; // keep each submission short on slow GPUs
    for (let start = 0; start < blocks; start += perSubmit) {
      const count = Math.min(perSubmit, blocks - start);
      const encoder = this.device.createCommandEncoder();
      for (let k = 0; k < count; k++) {
        const pass = encoder.beginComputePass();
        if (!clamped) {
          this.dispatch(pass, "clamp", "clamp", B * rt.inputCells);
          clamped = true;
        }
        for (let ms = 0; ms < MS_PER_BLOCK; ms++) {
          const p = 1 - this.parity; // write the other buffer
          this.dispatch(pass, "step", `step${p}`, B * this.free);
          this.parity = p;
          if (ms % MS_PER_SAMPLE === MS_PER_SAMPLE - 1) this.dispatch(pass, "record", `record${p}${Math.floor(ms / MS_PER_SAMPLE)}`, B * R);
        }
        const sigma = options?.sigma;
        if (sigma) {
          const index = sigma.offset + start + k;
          if (index >= sigma.from && index < sigma.to) {
            if (this.sigmaCount === 0) this.dispatch(pass, "sigmaInit", `sigmaInit${this.parity}`, this.free);
            this.dispatch(pass, "sigmaAdd", `sigmaAdd${this.parity}`, this.free);
            this.sigmaCount++;
          }
        }
        pass.end();
        encoder.copyBufferToBuffer(this.bufs.recCur, 0, this.bufs.recAll, k * blockBytes, blockBytes);
      }
      const bytes = count * blockBytes;
      encoder.copyBufferToBuffer(this.bufs.recAll, 0, this.bufs.staging, 0, bytes);
      this.device.queue.submit([encoder.finish()]);
      await this.bufs.staging.mapAsync(GPUMapMode.READ, 0, bytes);
      recorded.set(new Float32Array(this.bufs.staging.getMappedRange(0, bytes)), start * B * BLOCK_SAMPLES * R);
      this.bufs.staging.unmap();
      this.check();
    }
    return recorded;
  }

  async perturb(amplitude: number, seeds: number[], _floor: number) {
    const data = new ArrayBuffer(64);
    const u = new Uint32Array(data);
    const f = new Float32Array(data);
    u[0] = this.batch;
    u[1] = this.n;
    u[2] = this.rt.inputCells;
    u[3] = this.free;
    f[4] = this.sigmaCount;
    f[5] = amplitude;
    seeds.forEach((seed, i) => (u[8 + i] = seed));
    this.device.queue.writeBuffer(this.bufs.perturb, 0, data);
    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    this.dispatch(pass, "perturb", `perturb${this.parity}`, (this.batch - 1) * this.free);
    pass.end();
    this.device.queue.submit([encoder.finish()]);
    await this.device.queue.onSubmittedWorkDone();
    this.check();
  }

  async snapshot(): Promise<Snapshot> {
    const { free, n } = this;
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(this.bufs.h, 0, this.bufs.snapH, 0, WIDTH * free * 4);
    encoder.copyBufferToBuffer(this.bufs.tr, 0, this.bufs.snapTr, 0, TRACES * free * 4);
    encoder.copyBufferToBuffer(this.bufs[`act${this.parity}`], 0, this.bufs.snapAct, 0, n * 4);
    this.device.queue.submit([encoder.finish()]);
    const names = ["snapH", "snapTr", "snapAct"];
    await Promise.all(names.map((name) => this.bufs[name].mapAsync(GPUMapMode.READ)));
    const [h, tr, activity] = names.map((name) => {
      const copy = new Float32Array(this.bufs[name].getMappedRange()).slice();
      this.bufs[name].unmap();
      return copy;
    });
    return { h, tr, activity };
  }

  async restore(snapshot: Snapshot) {
    this.device.queue.writeBuffer(this.bufs.h, 0, snapshot.h);
    this.device.queue.writeBuffer(this.bufs.tr, 0, snapshot.tr);
    this.device.queue.writeBuffer(this.bufs[`act${this.parity}`], 0, snapshot.activity);
    this.batch = 1;
  }

  destroy() {
    Object.values(this.bufs).forEach((buffer) => buffer.destroy());
  }
}
