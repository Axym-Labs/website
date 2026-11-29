import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { setPageMetadata } from "@/lib/seo";
import BarChart, { type Bar } from "@/leaderboard/BarChart";
import { ChartCard } from "@/leaderboard/ChartCard";
import ScatterChart, { FRONTIER, REGION, type Dot } from "@/leaderboard/ScatterChart";
import Toggle from "@/leaderboard/Toggle";
import { leaderboard, METRICS, type Efficiency, type MetricKey, type Model, type Split } from "@/leaderboard/data";
import { compact, fixed, formatDate } from "@/leaderboard/format";

export const LEADERBOARD_SLUG = "axobench-private-test";
const TITLE = "AxoBench Private Test Leaderboard";
const SUMMARY = "Learned neuron models scored on 1,875 unreleased AxoBench v2 test traces: spike timing, voltage accuracy and efficiency.";
const { test_set: SET, models: MODELS, reference: REFERENCE } = leaderboard;

const SPLITS: { value: Split; label: string }[] = [
  { value: "training", label: `Seen (${SET.seen_cells})` },
  { value: "heldout", label: `Held out (${SET.heldout_cells})` },
];
const SPLIT_LINE: Record<Split, string> = {
  training: "Seen cells have public training data; every model was trained on them.",
  heldout: "Held-out cells were used by no model in training. The TCN learns one embedding per training cell and cannot run on them.",
};
type VoltageView = "skill" | "error";
const VOLTAGE_VIEWS: { value: VoltageView; label: string }[] = [
  { value: "skill", label: "Skill" },
  { value: "error", label: "Absolute error" },
];

/** The three fidelity metrics shown, following the voltage toggle. */
const fidelityKeys = (view: VoltageView): MetricKey[] =>
  view === "skill" ? ["mean_f1", "event_skill", "subthreshold_skill"] : ["mean_f1", "event_error_mv", "subthreshold_error_mv"];

type EfficiencyKey = "throughput" | "memory_mib" | "macs_per_ms";
const EFFICIENCY: { key: EfficiencyKey; label: string; axis: string; higher: boolean; format: (v: number) => string; unit: string }[] = [
  { key: "throughput", label: "Throughput", axis: "Neuron-ms per second", higher: true, format: compact, unit: "neuron-ms/s" },
  { key: "memory_mib", label: "Memory", axis: "MiB per neuron", higher: false, format: compact, unit: "MiB per neuron" },
  { key: "macs_per_ms", label: "Multiply-adds", axis: "Multiply-adds per ms", higher: false, format: compact, unit: "per ms" },
];

const detail = (m: Model) =>
  `${m.source}${m.note ? ` · ${m.note}` : ""}${m.efficiency ? ` · ${compact(m.efficiency.parameters)} parameters` : ""}`;

const shown = (split: Split) => MODELS.filter((m) => m[split]);

function bars(split: Split, key: MetricKey): Bar[] {
  const out: Bar[] = shown(split).map((m) => ({
    id: m.id,
    name: m.name,
    color: m.color,
    value: m[split]![key].value,
    ci: m[split]![key].ci,
    detail: detail(m),
  }));
  if (key === "event_error_mv" || key === "subthreshold_error_mv") {
    out.push({ id: "reference", name: REFERENCE.name, color: REFERENCE.color, value: REFERENCE[split][key], reference: true, detail: "Predicts each trace's mean voltage" });
  }
  return out;
}

function dots(split: Split, metric: MetricKey, key: EfficiencyKey): Dot[] {
  return shown(split)
    .filter((m) => m.efficiency)
    .map((m) => ({ id: m.id, name: m.name, color: m.color, x: m.efficiency![key], y: m[split]![metric].value, ci: m[split]![metric].ci }));
}

/** Corner of the region that is better than every baseline on both axes. */
function baselineCorner(split: Split, metric: MetricKey, key: EfficiencyKey, higherX: boolean): { x: number; y: number } | null {
  const baselines = shown(split).filter((m) => m.family === "baseline" && m.efficiency);
  if (!baselines.length) return null;
  const ys = baselines.map((m) => m[split]![metric].value);
  const xs = baselines.map((m) => m.efficiency![key]);
  return {
    x: higherX ? Math.max(...xs) : Math.min(...xs),
    y: METRICS[metric].higherIsBetter ? Math.max(...ys) : Math.min(...ys),
  };
}

function ranked(models: Model[], pick: (m: Model) => number | undefined, higherIsBetter: boolean) {
  return models
    .flatMap((m) => {
      const value = pick(m);
      return value === undefined ? [] : [{ model: m, value }];
    })
    .sort((a, b) => (higherIsBetter ? b.value - a.value : a.value - b.value));
}

/** The leader of a metric and the next two, as in the summary cards of artificialanalysis.ai. */
function Leader({ label, rows, show }: { label: string; rows: { model: Model; value: number }[]; show: (v: number) => string }) {
  const [first, ...rest] = rows;
  if (!first) return null;
  return (
    <div className="rounded-xl border border-border bg-white px-4 py-3">
      <p className="text-[0.7rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
      <p className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="flex min-w-0 items-center gap-2 text-[0.95rem] font-semibold text-foreground">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: first.model.color }} />
          <span className="truncate">{first.model.name}</span>
        </span>
        <span className="text-[1.05rem] font-semibold tabular-nums text-foreground">{show(first.value)}</span>
      </p>
      <p className="mt-1 hidden truncate text-[0.75rem] text-muted-foreground sm:block">
        then {rest.slice(0, 2).map((r) => `${r.model.name} ${show(r.value)}`).join(" · ")}
      </p>
    </div>
  );
}

function SectionHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mt-14 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <h2 className="font-serif text-[1.6rem] leading-tight text-foreground">{title}</h2>
      {children}
    </div>
  );
}

const AxobenchLeaderboard = () => {
  const [split, setSplit] = useState<Split>("training");
  const [voltage, setVoltage] = useState<VoltageView>("skill");

  useEffect(() => {
    setPageMetadata({ title: `${TITLE} | Axym Labs`, description: SUMMARY, path: `/work/${LEADERBOARD_SLUG}/`, type: "article" });
  }, []);

  const metrics = fidelityKeys(voltage);
  const models = shown(split);
  const fidelityLeaders = metrics.map((key) => {
    const spec = METRICS[key];
    return {
      label: spec.unit ? `${spec.label}, ${spec.unit}` : spec.label,
      rows: ranked(models, (m) => m[split]?.[key].value, spec.higherIsBetter),
      show: (v: number) => fixed(v, spec.digits),
    };
  });
  const efficiencyLeaders = EFFICIENCY.map((e) => ({
    label: `${e.label}, ${e.unit}`,
    rows: ranked(models, (m) => m.efficiency?.[e.key as keyof Efficiency], e.higher),
    show: e.format,
  }));
  const population = MODELS.find((m) => m.id === leaderboard.population_runtime.model);

  const facts: [string, string][] = [
    ["Traces", SET.traces.toLocaleString("en-US")],
    ["Cells", `${SET.cells}`],
    ["Seen / held out", `${SET.seen_cells} / ${SET.heldout_cells}`],
    ["Trace", `${SET.trace_ms / 1000} s at 1 ms`],
    ["Updated", formatDate(leaderboard.updated)],
  ];

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="pt-[var(--nav-h)]">
        <div className="mx-auto w-full max-w-[84rem] px-4 pb-20 pt-10 sm:px-8 sm:pt-14 lg:px-12">
          <header>
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.12em] text-primary">
              Leaderboard <span className="mx-1.5 text-muted-foreground/60">·</span>
              <Link to="/work/axobench/" className="hover:underline">
                AxoBench v2
              </Link>
            </p>
            <h1 className="mt-2 font-serif text-[2rem] leading-[1.1] text-foreground sm:text-[2.6rem]">{TITLE}</h1>
            <p className="mt-3 max-w-[46rem] text-[1rem] leading-relaxed text-muted-foreground">
              Learned models of single neurons, scored on test traces that were never released. Each model predicts the spikes and somatic voltage of a
              detailed simulation from six seconds of synaptic input.
            </p>
            <p className="mt-3 text-[0.85rem] leading-relaxed text-muted-foreground">
              {facts.map(([key, value], i) => (
                <Fragment key={key}>
                  {i > 0 ? <span className="mx-1.5 text-muted-foreground/60"> · </span> : null}
                  <span className="whitespace-nowrap">
                    {key}: <span className="font-semibold text-foreground">{value}</span>
                  </span>
                </Fragment>
              ))}
            </p>
          </header>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Toggle<Split> label="Cells" options={SPLITS} value={split} onChange={setSplit} />
            <Toggle<VoltageView> label="Voltage" options={VOLTAGE_VIEWS} value={voltage} onChange={setVoltage} />
          </div>
          <p className="mt-2 text-[0.82rem] text-muted-foreground">{SPLIT_LINE[split]}</p>

          <SectionHeading title="Fidelity" />
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {fidelityLeaders.map((l) => (
              <Leader key={l.label} {...l} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {metrics.map((key) => {
              const spec = METRICS[key];
              return (
                <ChartCard key={key} title={spec.label} note={spec.note} definition={spec.definition}>
                  <BarChart bars={bars(split, key)} higherIsBetter={spec.higherIsBetter} digits={spec.digits} unit={spec.unit} />
                </ChartCard>
              );
            })}
          </div>

          <SectionHeading title="Efficiency">
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-3 w-4 rounded-[2px]" style={{ background: REGION }} /> More accurate and more efficient than every
                baseline
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="22" height="10" aria-hidden>
                  <line x1="1" x2="21" y1="5" y2="5" stroke={FRONTIER} strokeWidth="1.3" strokeDasharray="2 3" />
                </svg>
                Pareto frontier
              </span>
            </p>
          </SectionHeading>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {efficiencyLeaders.map((l) => (
              <Leader key={l.label} {...l} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {metrics.flatMap((metric) =>
              EFFICIENCY.map((e) => {
                const spec = METRICS[metric];
                return (
                  <ChartCard key={`${metric}-${e.key}`} title={`${spec.label} vs. ${e.label.toLowerCase()}`} note={`${spec.higherIsBetter ? "Upper" : "Lower"} ${e.higher ? "right" : "left"} is better`}>
                    <ScatterChart
                      dots={dots(split, metric, e.key)}
                      higherXIsBetter={e.higher}
                      higherYIsBetter={spec.higherIsBetter}
                      xLabel={e.axis}
                      yLabel={spec.unit ? `${spec.label} (${spec.unit})` : spec.label}
                      yDigits={spec.digits}
                      formatX={e.format}
                      region={baselineCorner(split, metric, e.key, e.higher)}
                    />
                  </ChartCard>
                );
              }),
            )}
          </div>

          <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
            <section>
              <h2 className="font-serif text-[1.35rem] leading-tight text-foreground">How models are evaluated</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[0.9rem] leading-relaxed text-foreground/85 marker:text-muted-foreground">
                <li>Input: 6 s of synaptic events on {SET.channels.toLocaleString("en-US")} channels at 1 ms. Target: the spikes and somatic voltage of a detailed NEURON model.</li>
                <li>Test set: {SET.traces_per_cell} unreleased traces per cell from the same simulations as the public splits; the first 500 ms of each trace are not scored.</li>
                <li>Mean F1: predicted spikes matched to true spikes within 0 to 5 ms, F1 averaged over the six tolerances; each model's spike threshold is set on the cell's public validation traces.</li>
                <li>Voltage: RMSE near spikes and voltage extremes (event error) and at all other steps (subthreshold error); skill compares each error with predicting the trace's mean voltage.</li>
                <li>
                  Efficiency: one RTX 5090, single precision, batches of 6 s traces at the fastest batch size up to 8 GB; memory is the peak GPU memory per
                  simulated neuron.
                  {population ? (
                    <>
                      {" "}
                      In its population runtime, {population.name} runs {(leaderboard.population_runtime.neurons / 2 ** 20).toFixed(0)}M neurons with{" "}
                      {leaderboard.population_runtime.contacts} contacts each at about real time.
                    </>
                  ) : null}
                </li>
                <li>Scores are averaged over cells; whiskers show 95% bootstrap intervals over test traces.</li>
              </ul>
            </section>
            <section>
              <h2 className="font-serif text-[1.35rem] leading-tight text-foreground">Models</h2>
              <ul className="mt-3 space-y-2 text-[0.85rem] leading-snug">
                {MODELS.map((m) => (
                  <li key={m.id} className="flex gap-2.5">
                    <span aria-hidden className="mt-[0.3rem] h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: m.color }} />
                    <span>
                      <a href={m.url} className="font-medium text-foreground hover:text-primary hover:underline">
                        {m.name}
                      </a>
                      <span className="text-muted-foreground">
                        {" "}
                        · {m.source}
                        {m.note ? `, ${m.note}` : ""}. Trained on {m.data.replace("AxoBench training traces", "the public training traces")}.
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[0.8rem] leading-relaxed text-muted-foreground">
                Held-out cells have no validation traces: models trained on several cells use the median threshold of their training cells, and the
                twelve per-cell Branch-ELMs are each applied and averaged.
              </p>
            </section>
          </div>

          <p className="mt-10 border-t border-border pt-4 text-[0.8rem] leading-relaxed text-muted-foreground">
            Further models can be scored on the private traces on request, from a checkpoint with inference code that maps AxoBench inputs to spikes and
            somatic voltage (<a href="mailto:dw@axym.org" className="text-foreground underline decoration-border underline-offset-2 hover:text-primary">dw@axym.org</a>).
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AxobenchLeaderboard;
