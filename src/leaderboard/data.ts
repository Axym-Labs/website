import raw from "@/data/axobench-private-test.json";

/** Data of the AxoBench private test leaderboard, written by scripts/leaderboard/export_axobench_private_test.py. */

export type Split = "training" | "heldout";
export type FidelityKey = "mean_f1" | "event_error_mv" | "subthreshold_error_mv";
export type Scale = "skill" | "absolute";

export interface SplitResult {
  absolute: Record<FidelityKey, number>;
  /** 0 = trivial prediction, 100 = the simulator re-run at half its time step. */
  skill: Record<FidelityKey, number>;
  /** F1 at matching tolerances of 0, 1, ..., 5 ms; its mean is Mean F1. */
  f1_curve: number[];
}

export interface Efficiency {
  parameters: number;
  macs_per_ms: number;
  memory_mib: number;
  /** Neuron-milliseconds simulated per second in batched prediction. */
  throughput: number;
  batch: number;
}

export interface Model {
  id: string;
  name: string;
  source: string;
  url: string;
  color: string;
  family: "axosim" | "baseline";
  note?: string;
  /** Training data, one line. */
  data: string;
  training?: SplitResult;
  heldout?: SplitResult;
  efficiency?: Efficiency;
}

export interface Leaderboard {
  updated: string;
  test_set: {
    traces: number;
    cells: number;
    seen_cells: number;
    heldout_cells: number;
    traces_per_cell: number;
    trace_ms: number;
    channels: number;
  };
  trivial: { name: string } & Record<Split, { event_error_mv: number; subthreshold_error_mv: number }>;
  /** The simulator re-run at half its time step, per view (mean over that view's cells). */
  ceiling: { name: string } & Record<Split, Record<FidelityKey, number>>;
  population_runtime: { model: string; neurons: number; contacts: number; neuron_ms_per_s: number };
  models: Model[];
}

export const leaderboard = raw as unknown as Leaderboard;

export interface MetricSpec {
  key: FidelityKey;
  /** Chart title in each scale; absolute errors carry a down arrow. */
  title: Record<Scale, string>;
  /** Short line under the chart title. */
  note: string;
  higherIsBetter: Record<Scale, boolean>;
  digits: Record<Scale, number>;
}

export const METRICS: Record<FidelityKey, MetricSpec> = {
  mean_f1: {
    key: "mean_f1",
    title: { skill: "Mean F1 skill", absolute: "Mean F1" },
    note: "Spike timing",
    higherIsBetter: { skill: true, absolute: true },
    digits: { skill: 0, absolute: 3 },
  },
  event_error_mv: {
    key: "event_error_mv",
    title: { skill: "Event skill", absolute: "Event error (mV) \u2193" },
    note: "Voltage at action potentials and other rare events",
    higherIsBetter: { skill: true, absolute: false },
    digits: { skill: 0, absolute: 2 },
  },
  subthreshold_error_mv: {
    key: "subthreshold_error_mv",
    title: { skill: "Subthreshold skill", absolute: "Subthreshold error (mV) \u2193" },
    note: "Voltage at all other times",
    higherIsBetter: { skill: true, absolute: false },
    digits: { skill: 0, absolute: 2 },
  },
};

export const FIDELITY_KEYS: FidelityKey[] = ["mean_f1", "event_error_mv", "subthreshold_error_mv"];
