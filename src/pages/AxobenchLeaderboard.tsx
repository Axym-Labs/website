import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { setPageMetadata } from "@/lib/seo";
import BarChart, { type Bar } from "@/leaderboard/BarChart";
import { ChartCard } from "@/leaderboard/ChartCard";
import LineChart from "@/leaderboard/LineChart";
import ScatterChart, { FRONTIER, type Dot } from "@/leaderboard/ScatterChart";
import Toggle from "@/leaderboard/Toggle";
import { FIDELITY_KEYS, leaderboard, METRICS, type FidelityKey, type Model, type Scale, type Split } from "@/leaderboard/data";
import { compact, fixed, formatDate } from "@/leaderboard/format";

export const LEADERBOARD_SLUG = "axobench-private-test";
const TITLE = "AxoBench Leaderboard";
const DATASET_URL = "https://huggingface.co/datasets/Axym-Labs/axobench";
const SUMMARY = "Learned neuron models scored on 1,875 unreleased AxoBench v2 test traces: spike timing, voltage accuracy and efficiency.";
const { test_set: SET, models: MODELS, trivial: TRIVIAL, ceiling: CEILING } = leaderboard;

/** Prose on this page uses the paragraph style of the research-update pages. */
const PROSE = "text-[1.0625rem] leading-[1.66] text-foreground";

const SPLITS: { value: Split; label: string }[] = [
  { value: "training", label: "Training-Set Cells" },
  { value: "heldout", label: "Held-Out Cells" },
];
const SPLIT_LINE: Record<Split, string> = {
  training: "",
  heldout: "No model was trained on the held-out cells. The TCN learns one embedding per training cell and cannot run on them.",
};
const SCALES: { value: Scale; label: string }[] = [
  { value: "skill", label: "Skill" },
  { value: "absolute", label: "Absolute" },
];

type EfficiencyKey = "throughput" | "memory_mib" | "macs_per_ms";
const EFFICIENCY: { key: EfficiencyKey; label: string; axis: string; higher: boolean }[] = [
  { key: "throughput", label: "throughput", axis: "Neuron-ms per second", higher: true },
  { key: "memory_mib", label: "memory", axis: "MiB per neuron", higher: false },
  { key: "macs_per_ms", label: "multiply-adds", axis: "Multiply-adds per ms", higher: false },
];

const shown = (split: Split) => MODELS.filter((m) => m[split]);
const detail = (m: Model) => `${m.source}${m.note ? ` · ${m.note}` : ""}${m.efficiency ? ` · ${compact(m.efficiency.parameters)} parameters` : ""}`;

function bars(split: Split, key: FidelityKey, scale: Scale): Bar[] {
  const out: Bar[] = shown(split).map((m) => ({ id: m.id, name: m.name, color: m.color, value: m[split]![scale][key], detail: detail(m) }));
  if (scale === "absolute") {
    if (key !== "mean_f1") out.push({ id: "trivial", name: TRIVIAL.name, color: "", value: TRIVIAL[split][key], reference: "trivial", detail: "Predicts each trace's mean voltage" });
    out.push({ id: "ceiling", name: CEILING.name, color: "", value: CEILING[split][key], reference: "ceiling",
      detail: `NEURON re-run at half its time step, mean over the ${split === "training" ? "eleven Allen training-set" : "three held-out"} cells` });
  }
  return out;
}

function dots(split: Split, key: FidelityKey, scale: Scale, efficiency: EfficiencyKey): Dot[] {
  return shown(split)
    .filter((m) => m.efficiency)
    .map((m) => ({ id: m.id, name: m.name, color: m.color, x: m.efficiency![efficiency], y: m[split]![scale][key] }));
}

function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="mt-20 lg:mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="font-serif text-[1.75rem] leading-tight text-foreground">{title}</h2>
        {aside}
      </div>
      <div className="mt-8">{children}</div>
    </section>
  );
}

const AxobenchLeaderboard = () => {
  const [split, setSplit] = useState<Split>("training");
  const [scale, setScale] = useState<Scale>("skill");

  useEffect(() => {
    setPageMetadata({ title: `${TITLE} | Axym Labs`, description: SUMMARY, path: `/work/${LEADERBOARD_SLUG}/`, type: "article" });
  }, []);

  const card = (key: FidelityKey) => {
    const spec = METRICS[key];
    return (
      <ChartCard key={key} title={spec.title[scale]} note={spec.note} plain={key === "mean_f1"}>
        <BarChart
          bars={bars(split, key, scale)}
          higherIsBetter={spec.higherIsBetter[scale]}
          digits={spec.digits[scale]}
          unit={scale === "absolute" && key !== "mean_f1" ? "mV" : undefined}
          max={scale === "skill" ? 100 : undefined}
          height={key === "mean_f1" ? 300 : 260}
        />
      </ChartCard>
    );
  };
  const population = MODELS.find((m) => m.id === leaderboard.population_runtime.model);
  const facts: [string, string][] = [
    ["Traces", SET.traces.toLocaleString("en-US")],
    ["Training-set / held-out cells", `${SET.seen_cells} / ${SET.heldout_cells}`],
    ["Trace", `${SET.trace_ms / 1000} s at 1 ms`],
    ["Updated", formatDate(leaderboard.updated)],
  ];

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="pt-[var(--nav-h)]">
        <div className="mx-auto w-full max-w-[84rem] px-4 pb-20 pt-10 sm:px-8 sm:pt-14 lg:px-12">
          <header className="max-w-[52rem]">
            <p className="text-[0.8rem] font-medium uppercase tracking-[0.12em] text-primary">
              Leaderboard <span className="mx-1.5 text-muted-foreground/60">·</span>
              <Link to="/work/axobench/" className="hover:underline">
                AxoBench v2
              </Link>
            </p>
            <h1 className="mt-2 font-serif text-[2rem] leading-[1.1] text-foreground sm:text-[2.6rem]">{TITLE}</h1>
            <p className={`mt-4 ${PROSE}`}>
              Learned models of biological neurons, trained on AxoBench and evaluated on our private test set. Each model processes synaptic inputs and
              predicts the spikes and somatic voltage at millisecond resolution. The ground truth is a detailed simulator of a cortical neuron. Skills run
              from 0, a constant prediction, to 100, the simulator re-run at half its time step.
            </p>
            <p className={`mt-3 ${PROSE}`}>
              {facts.map(([key, value], i) => (
                <Fragment key={key}>
                  {i > 0 ? <span className="mx-1.5 text-muted-foreground"> · </span> : null}
                  <span className="whitespace-nowrap">
                    {key}: <span className="font-semibold">{value}</span>
                  </span>
                </Fragment>
              ))}
            </p>
          </header>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Toggle<Split> label="Cells" options={SPLITS} value={split} onChange={setSplit} />
            <Toggle<Scale> label="Scale" options={SCALES} value={scale} onChange={setScale} />
          </div>
          {SPLIT_LINE[split] ? <p className={`mt-3 ${PROSE} text-muted-foreground`}>{SPLIT_LINE[split]}</p> : null}

          <Section title="Fidelity">
            <div className="mx-auto w-full lg:w-3/4">{card("mean_f1")}</div>
            <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
              {card("event_error_mv")}
              {card("subthreshold_error_mv")}
            </div>
          </Section>

          <Section
            title="Efficiency"
            aside={
              <p className="inline-flex items-center gap-2 text-[0.95rem] text-muted-foreground">
                <svg width="24" height="10" aria-hidden>
                  <line x1="1" x2="23" y1="5" y2="5" stroke={FRONTIER} strokeWidth="1.3" strokeDasharray="2 3" />
                </svg>
                Pareto frontier
                <span className="mx-1"> · </span>
                Throughput on an RTX 5090
              </p>
            }
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
              {FIDELITY_KEYS.flatMap((key) =>
                EFFICIENCY.map((e) => {
                  const spec = METRICS[key];
                  return (
                    <ChartCard key={`${key}-${e.key}`} title={`${spec.title[scale]} vs. ${e.label}`}>
                      <ScatterChart
                        dots={dots(split, key, scale, e.key)}
                        higherXIsBetter={e.higher}
                        higherYIsBetter={spec.higherIsBetter[scale]}
                        xLabel={e.axis}
                        yLabel={spec.title[scale]}
                        yDigits={spec.digits[scale]}
                        formatX={compact}
                        yMax={scale === "skill" ? 100 : undefined}
                      />
                    </ChartCard>
                  );
                }),
              )}
            </div>
          </Section>

          <div className="mx-auto mt-20 w-full lg:mt-24 lg:w-3/4">
            <ChartCard title="Spike F1 against matching tolerance" note="Mean F1 is the average of each curve" plain>
              <LineChart
                series={shown(split).map((m) => ({ id: m.id, name: m.name, color: m.color, values: m[split]!.f1_curve }))}
                xs={[0, 1, 2, 3, 4, 5]}
                xLabel="Matching tolerance (ms)"
                yLabel="F1"
                formatX={(v) => `${v} ms`}
              />
            </ChartCard>
          </div>

          <div className="mt-20 grid grid-cols-1 gap-10 lg:mt-24 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
            <section>
              <h2 className="font-serif text-[1.75rem] leading-tight text-foreground">Evaluation</h2>
              <ul className={`mt-4 list-disc space-y-2 pl-5 marker:text-muted-foreground ${PROSE}`}>
                <li>Input: 6 s of synaptic events on {SET.channels.toLocaleString("en-US")} channels at 1 ms. Target: the spikes and somatic voltage of a detailed NEURON model.</li>
                <li>
                  Data: all models are trained on the public{" "}
                  <a href={DATASET_URL} className="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary">
                    AxoBench dataset
                  </a>
                  . The AxoSim models were trained on additional traces from the same simulator configuration. The test set has {SET.traces_per_cell}{" "}
                  unreleased traces per cell from the same simulations as the public splits; the first 500 ms of each trace are not scored.
                </li>
                <li>Mean F1: predicted spikes are matched to true spikes within 0 to 5 ms, and F1 is averaged over the six tolerances. Each model's spike threshold is set on the cell's public validation traces.</li>
                <li>Voltage: RMSE near spikes and voltage extremes (event error) and at all other time steps (subthreshold error).</li>
                <li>
                  Efficiency: one RTX 5090, single precision, batches of 6 s traces at the fastest batch size up to 8 GB; memory is the peak GPU memory per
                  simulated neuron.
                  {population ? ` In its population runtime, ${population.name} runs ${Math.round(leaderboard.population_runtime.neurons / 2 ** 20)}M neurons with ${leaderboard.population_runtime.contacts} contacts each at about real time.` : ""}
                </li>
                <li>Skill: 0 is a prediction without spikes at each trace's mean voltage, 100 the simulator re-run at half its time step on the cells of the view.</li>
                <li>Scores are averaged over cells, and over three training seeds for the TCN and the Branch-ELM.</li>
              </ul>
              <p className={`mt-4 ${PROSE}`}>
                More about the benchmark on the{" "}
                <Link to="/work/axobench/" className="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary">
                  AxoBench project page
                </Link>
                .
              </p>
            </section>
            <section>
              <h2 className="font-serif text-[1.75rem] leading-tight text-foreground">Models</h2>
              <ul className={`mt-4 space-y-2 ${PROSE}`}>
                {MODELS.map((m) => (
                  <li key={m.id} className="flex gap-2.5">
                    <span aria-hidden className="mt-[0.55rem] h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: m.color }} />
                    <span>
                      <a href={m.url} className="font-medium text-foreground hover:text-primary hover:underline">
                        {m.name}
                      </a>
                      <span className="text-muted-foreground"> · {detail(m)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <p className={`mt-14 ${PROSE}`}>
            Further models can be scored on the private traces on request, from a checkpoint with inference code that maps AxoBench inputs to spikes and
            somatic voltage:{" "}
            <a href="mailto:dw@axym.org" className="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary">
              dw@axym.org
            </a>
            .
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AxobenchLeaderboard;
