import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Mail } from "lucide-react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { setPageMetadata } from "@/lib/seo";
import SegmentedToggle from "@/demo/kpsa/SegmentedToggle";
import BarChart, { type Bar } from "@/leaderboard/BarChart";
import { ChartCard } from "@/leaderboard/ChartCard";
import ScatterChart, { FRONTIER, QUADRANT, type Dot } from "@/leaderboard/ScatterChart";
import { leaderboard, METRICS, type MetricKey, type Model, type Split } from "@/leaderboard/data";
import { compact, fixed, formatDate } from "@/leaderboard/format";

export const LEADERBOARD_SLUG = "axobench-private-test";
const TITLE = "AxoBench Private Test Leaderboard";
const SUMMARY = "Learned neuron models scored on 1,875 unreleased AxoBench v2 test traces: spike timing, voltage accuracy and efficiency.";
const { test_set: SET, models: MODELS, reference: REFERENCE } = leaderboard;

const SPLITS: { value: Split; label: string; short: string }[] = [
  { value: "training", label: `Seen cells (${SET.seen_cells})`, short: `Seen (${SET.seen_cells})` },
  { value: "heldout", label: `Held-out cells (${SET.heldout_cells})`, short: `Held out (${SET.heldout_cells})` },
];
const SPLIT_LINE: Record<Split, string> = {
  training: "Cells with public training data. Every model was trained on them.",
  heldout: "Cells that no model was trained on. The TCN learns one embedding per training cell and cannot run on them.",
};
type VoltageView = "skill" | "mv";
const VOLTAGE_VIEWS: { value: VoltageView; label: string }[] = [
  { value: "skill", label: "Skill" },
  { value: "mv", label: "mV" },
];

const detail = (m: Model) =>
  `${m.source}${m.note ? ` · ${m.note}` : ""}${m.efficiency ? ` · ${compact(m.efficiency.parameters)} parameters` : ""}`;

function bars(split: Split, key: MetricKey, withReference = false): Bar[] {
  const out: Bar[] = MODELS.filter((m) => m[split]).map((m) => ({
    id: m.id,
    name: m.name,
    color: m.color,
    value: m[split]![key].value,
    ci: m[split]![key].ci,
    detail: detail(m),
  }));
  if (withReference && (key === "event_error_mv" || key === "subthreshold_error_mv")) {
    out.push({ id: "reference", name: REFERENCE.name, color: REFERENCE.color, value: REFERENCE[split][key], reference: true, detail: "Predicts each trace's mean voltage" });
  }
  return out;
}

function MetricCard({ split, metric, voltage }: { split: Split; metric: MetricKey; voltage?: { view: VoltageView; setView: (v: VoltageView) => void; mv: MetricKey } }) {
  const key = voltage?.view === "mv" ? voltage.mv : metric;
  const spec = METRICS[key];
  return (
    <ChartCard
      title={spec.label}
      note={spec.note}
      definition={spec.definition}
      actions={voltage ? <SegmentedToggle<VoltageView> label={`${METRICS[metric].label} view`} options={VOLTAGE_VIEWS} value={voltage.view} onChange={voltage.setView} /> : undefined}
    >
      <BarChart bars={bars(split, key, true)} higherIsBetter={spec.higherIsBetter} digits={spec.digits} unit={spec.unit} />
    </ChartCard>
  );
}

const EFFICIENCY: { key: "throughput" | "memory_mib" | "macs_per_ms"; title: string; note: string; axis: string; higher: boolean; format: (v: number) => string }[] = [
  { key: "throughput", title: "Mean F1 vs. throughput", note: "Neuron-milliseconds simulated per second", axis: "Neuron-ms per second", higher: true, format: compact },
  { key: "memory_mib", title: "Mean F1 vs. memory", note: "Peak GPU memory per simulated neuron", axis: "MiB per neuron", higher: false, format: (v) => compact(v) },
  { key: "macs_per_ms", title: "Mean F1 vs. compute", note: "Multiply-adds per simulated millisecond", axis: "Multiply-adds per ms", higher: false, format: compact },
];

function dots(split: Split, key: (typeof EFFICIENCY)[number]["key"]): Dot[] {
  return MODELS.filter((m) => m[split] && m.efficiency).map((m) => ({
    id: m.id,
    name: m.name,
    color: m.color,
    x: m.efficiency![key],
    y: m[split]!.mean_f1.value,
    ci: m[split]!.mean_f1.ci,
  }));
}

/** The leader of a metric and the next two, as in the summary cards of artificialanalysis.ai. */
function Leader({ label, ranked, digits, format }: { label: string; ranked: { model: Model; value: number }[]; digits?: number; format?: (v: number) => string }) {
  const show = (v: number) => (format ? format(v) : fixed(v, digits ?? 3));
  const [first, ...rest] = ranked;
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

function rank(split: Split, pick: (m: Model) => number | undefined, higherIsBetter = true) {
  return MODELS.flatMap((m) => {
    const value = pick(m);
    return value === undefined ? [] : [{ model: m, value }];
  }).sort((a, b) => (higherIsBetter ? b.value - a.value : a.value - b.value));
}

const AxobenchLeaderboard = () => {
  const [split, setSplit] = useState<Split>("training");
  const [eventView, setEventView] = useState<VoltageView>("skill");
  const [subView, setSubView] = useState<VoltageView>("skill");

  useEffect(() => {
    setPageMetadata({ title: `${TITLE} | Axym Labs`, description: SUMMARY, path: `/work/${LEADERBOARD_SLUG}/`, type: "article" });
  }, []);

  const leaders = useMemo(
    () => [
      { label: "Mean F1", ranked: rank(split, (m) => m[split]?.mean_f1.value), digits: 3 },
      { label: "Event skill", ranked: rank(split, (m) => m[split]?.event_skill.value), digits: 2 },
      { label: "Subthreshold skill", ranked: rank(split, (m) => m[split]?.subthreshold_skill.value), digits: 2 },
      { label: "Throughput, neuron-ms/s", ranked: rank(split, (m) => (m[split] ? m.efficiency?.throughput : undefined)), format: compact },
    ],
    [split],
  );
  const population = MODELS.find((m) => m.id === leaderboard.population_runtime.model);

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="pt-[var(--nav-h)]">
        <div className="mx-auto w-full max-w-[84rem] px-4 pb-20 pt-10 sm:px-8 sm:pt-14 lg:px-12">
          <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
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
              <ul className="mt-4 flex flex-wrap gap-2 text-[0.8rem] text-foreground">
                {[
                  `${SET.traces.toLocaleString("en-US")} traces`,
                  `${SET.cells} cells, ${SET.traces_per_cell} traces each`,
                  `${SET.seen_cells} seen · ${SET.heldout_cells} held out`,
                  `${SET.trace_ms / 1000} s per trace, 1 ms steps`,
                  `Updated ${formatDate(leaderboard.updated)}`,
                ].map((fact) => (
                  <li key={fact} className="rounded-full border border-border bg-white px-3 py-1">
                    {fact}
                  </li>
                ))}
              </ul>
            </div>
            <a
              href="#submit"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-primary px-4 py-2 text-[0.9rem] font-medium text-primary-foreground transition-colors hover:bg-primary/90 lg:self-auto"
            >
              Submit a model <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
          </header>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <SegmentedToggle<Split> label="Cells" options={SPLITS} value={split} onChange={setSplit} />
            <p className="text-[0.85rem] text-muted-foreground">{SPLIT_LINE[split]}</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {leaders.map((l) => (
              <Leader key={l.label} {...l} />
            ))}
          </div>

          <h2 className="mt-12 font-serif text-[1.6rem] leading-tight text-foreground">Scores</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <MetricCard split={split} metric="mean_f1" />
            <MetricCard split={split} metric="event_skill" voltage={{ view: eventView, setView: setEventView, mv: "event_error_mv" }} />
            <MetricCard split={split} metric="subthreshold_skill" voltage={{ view: subView, setView: setSubView, mv: "subthreshold_error_mv" }} />
          </div>

          <div className="mt-12 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 className="font-serif text-[1.6rem] leading-tight text-foreground">Efficiency</h2>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-3 w-4 rounded-[2px]" style={{ background: QUADRANT }} /> Better than the median model on both axes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="22" height="10" aria-hidden>
                  <line x1="1" x2="21" y1="5" y2="5" stroke={FRONTIER} strokeWidth="1.3" strokeDasharray="2 3" />
                </svg>
                Pareto frontier
              </span>
            </p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {EFFICIENCY.map((e) => (
              <ChartCard key={e.key} title={e.title} note={e.note}>
                <ScatterChart dots={dots(split, e.key)} higherXIsBetter={e.higher} xLabel={e.axis} yLabel="Mean F1" formatX={e.format} />
              </ChartCard>
            ))}
          </div>
          <p className="mt-3 text-[0.8rem] leading-relaxed text-muted-foreground">
            One RTX 5090 with no other jobs, single precision, batches of 6 s traces, fastest batch size up to 8 GB.
            {population ? (
              <>
                {" "}
                In its population runtime, {population.name} runs {(leaderboard.population_runtime.neurons / 2 ** 20).toFixed(0)}M neurons with{" "}
                {leaderboard.population_runtime.contacts} contacts each at about real time ({compact(leaderboard.population_runtime.neuron_ms_per_s, 2)}{" "}
                neuron-ms/s).
              </>
            ) : null}
          </p>

          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
            <section>
              <h2 className="font-serif text-[1.35rem] leading-tight text-foreground">How models are evaluated</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[0.9rem] leading-relaxed text-foreground/85 marker:text-muted-foreground">
                <li>Input: 6 s of synaptic events on {SET.channels.toLocaleString("en-US")} channels at 1 ms. Target: the spikes and somatic voltage of a detailed NEURON model.</li>
                <li>Test set: {SET.traces_per_cell} unreleased traces per cell from the same simulations as the public splits; the first 500 ms of each trace are not scored.</li>
                <li>Mean F1: predicted spikes matched to true spikes within 0 to 5 ms, F1 averaged over the six tolerances; each model's spike threshold is set on the cell's public validation traces.</li>
                <li>Voltage: RMSE near spikes and voltage extremes (event error) and at all other steps (subthreshold error); skill compares each error with predicting the trace's mean voltage.</li>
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

          <aside id="submit" className="mt-12 flex scroll-mt-28 flex-col gap-4 rounded-2xl border border-primary/20 bg-[#F6F3FB] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="font-serif text-[1.35rem] leading-tight text-foreground">Get your model on the leaderboard</h2>
              <p className="mt-1 max-w-[44rem] text-[0.9rem] leading-relaxed text-foreground/80">
                Send a checkpoint with inference code, or a NumPy prediction function as AxoBench evaluates it. We score it on the private traces and add it
                here.
              </p>
            </div>
            <a
              href="mailto:dw@axym.org?subject=AxoBench%20private%20test%20submission"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-primary px-5 py-2.5 text-[0.95rem] font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:self-auto"
            >
              <Mail className="h-4 w-4" aria-hidden /> dw@axym.org
            </a>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AxobenchLeaderboard;
