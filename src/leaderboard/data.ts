import raw from "@/data/axobench-private-test.json";

/** Data of the AxoBench private test leaderboard, written by scripts/leaderboard/export_axobench_private_test.py. */

export type Split = "training" | "heldout";
export type MetricKey = "mean_f1" | "event_error_mv" | "subthreshold_error_mv" | "event_skill" | "subthreshold_skill";

export interface Estimate {
  value: number;
  /** 95% bootstrap interval over test traces. */
  ci: [number, number];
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
  training?: Record<MetricKey, Estimate>;
  heldout?: Record<MetricKey, Estimate>;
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
  reference: { name: string; color: string } & Record<Split, { event_error_mv: number; subthreshold_error_mv: number }>;
  population_runtime: { model: string; neurons: number; contacts: number; neuron_ms_per_s: number };
  models: Model[];
}

export const leaderboard = raw as unknown as Leaderboard;

export interface MetricSpec {
  key: MetricKey;
  label: string;
  /** Short line under the chart title. */
  note: string;
  higherIsBetter: boolean;
  digits: number;
  unit?: string;
  /** Definition, shown in the info tooltip. */
  definition: string;
}

export const METRICS: Record<MetricKey, MetricSpec> = {
  mean_f1: {
    key: "mean_f1",
    label: "Mean F1",
    note: "Spike timing · higher is better",
    higherIsBetter: true,
    digits: 3,
    definition: "F1 of predicted against true spikes, matched one-to-one within 0, 1, …, 5 ms and averaged over the six tolerances.",
  },
  event_skill: {
    key: "event_skill",
    label: "Event skill",
    note: "Voltage near spikes · higher is better",
    higherIsBetter: true,
    digits: 2,
    definition: "1 − event error / event error of each trace's mean voltage. 1 is exact; 0 is as good as the per-trace mean.",
  },
  subthreshold_skill: {
    key: "subthreshold_skill",
    label: "Subthreshold skill",
    note: "Voltage between spikes · higher is better",
    higherIsBetter: true,
    digits: 2,
    definition: "1 − subthreshold error / subthreshold error of each trace's mean voltage. Below 0 is worse than the per-trace mean.",
  },
  event_error_mv: {
    key: "event_error_mv",
    label: "Event error",
    note: "RMSE near spikes, mV · lower is better",
    higherIsBetter: false,
    digits: 2,
    unit: "mV",
    definition: "Voltage RMSE on steps within 5 ms of a spike or at extreme voltage or voltage change.",
  },
  subthreshold_error_mv: {
    key: "subthreshold_error_mv",
    label: "Subthreshold error",
    note: "RMSE between spikes, mV · lower is better",
    higherIsBetter: false,
    digits: 2,
    unit: "mV",
    definition: "Voltage RMSE on all other steps.",
  },
};
