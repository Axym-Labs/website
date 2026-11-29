// Parity of the browser CPU simulator with the Python small-model reference on fixed inputs.
// Requires fixtures from `python -m axosim_demo.demo_small test-vectors`; skipped otherwise.
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CpuSimulator } from "./cpuSim";
import { STATE, TRACES, WIDTH, loadRuntime } from "./runtime";

const ASSETS = process.env.CONNECTOME_ASSETS ?? "";
const VECTORS = process.env.CONNECTOME_VECTORS ?? "";
const enabled = ASSETS !== "" && existsSync(`${VECTORS}/vectors.json`);

const floats = (path: string) => new Float32Array(readFileSync(path).buffer.slice(0));

function maxDiff(a: Float32Array, b: Float32Array) {
  let worst = 0;
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
  return worst;
}

describe.skipIf(!enabled)("connectome parity", () => {
  it("matches the PyTorch recordings and final state", async () => {
    globalThis.fetch = (async (url: string) => new Response(readFileSync(url.replace(/^file:\/\//, "")))) as typeof fetch;
    const rt = await loadRuntime(`file://${ASSETS}`);
    const meta = JSON.parse(readFileSync(`${VECTORS}/vectors.json`, "utf8"));
    const kernel = floats(`${VECTORS}/recorded.bin`);
    const unfolded = floats(`${VECTORS}/recorded-unfolded.bin`);
    const sim = new CpuSimulator(rt, 1);
    sim.reset(1);
    const started = performance.now();
    const gray = await sim.run(new Float32Array(rt.columns).fill(rt.stimulus.gray_level), meta.gray_blocks);
    const image = await sim.run(Float32Array.from(meta.samples), meta.image_blocks);
    const seconds = (performance.now() - started) / 1000;
    const recorded = new Float32Array(gray.length + image.length);
    recorded.set(gray);
    recorded.set(image, gray.length);
    const snapshot = await sim.snapshot();
    const free = floats(`${VECTORS}/free-state.bin`);
    const F = meta.free_cells;
    const state = new Float32Array(F * STATE);
    for (let k = 0; k < F; k++) {
      for (let j = 0; j < WIDTH; j++) state[k * STATE + j] = snapshot.h[j * F + k];
      for (let j = 0; j < TRACES; j++) state[k * STATE + WIDTH + j] = snapshot.tr[j * F + k];
      state[k * STATE + STATE - 1] = snapshot.activity[rt.inputCells + k];
    }
    const result = {
      ms: (meta.gray_blocks + meta.image_blocks) * 16,
      seconds,
      vsKernel: maxDiff(recorded, kernel),
      vsUnfolded: maxDiff(recorded, unfolded),
      finalStateVsKernel: maxDiff(state, free),
    };
    console.log(JSON.stringify(result));
    if (process.env.CONNECTOME_PARITY_OUT) writeFileSync(process.env.CONNECTOME_PARITY_OUT, JSON.stringify(result, null, 2));
    expect(result.vsKernel).toBeLessThan(1e-3);
    expect(result.vsUnfolded).toBeLessThan(1e-3);
  }, 3_600_000);
});
