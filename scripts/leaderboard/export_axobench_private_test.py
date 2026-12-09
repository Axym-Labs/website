"""Data of the AxoBench private test leaderboard (src/pages/AxobenchLeaderboard.tsx).

Reads, and copies without computing new values:
  $AXOBENCH_PRIVATE_RESULTS/aggregate.json      per-model metrics with 95% bootstrap intervals over test traces
  $AXOBENCH_PRIVATE_RESULTS/../cost-free-gpu/    parameters, multiply-adds, memory, throughput (free RTX 5090)
(default: ~/main/workspace/axobench-internal/private-test-results/artifacts/results), produced by
axobench-internal/private-test-results/scripts. A model appears once its group is in aggregate.json, so a new
model (e.g. AxoSim Large) needs only the results refresh and this export.

Run from the repository root:  python3 scripts/leaderboard/export_axobench_private_test.py
"""
from __future__ import annotations

import json
import os
from datetime import date
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "src" / "data" / "axobench-private-test.json"
RESULTS = Path(os.environ.get("AXOBENCH_PRIVATE_RESULTS",
                              Path.home() / "main/workspace/axobench-internal/private-test-results/artifacts/results"))
COST = RESULTS.parent / "cost-free-gpu"

# aggregate group -> page entry; colours: AxoSim in the brand purples, baselines Okabe-Ito
MODELS = [
    dict(group="AxoSim Large", id="axosim-large", name="AxoSim Large", cost="axosim_large",
         source="Axym Labs", url="https://axym.org/work/axosim/", color="#3F007D", family="axosim",
         data="8,000 public training traces per cell, plus 24,000 to 28,000 simulated ones per cell"),
    dict(group="AxoSim medium", id="axosim-medium", name="AxoSim Medium", cost="axosim_medium",
         source="Axym Labs", url="https://axym.org/work/axosim/", color="#6950A3", family="axosim",
         data="8,000 public training traces per cell, plus 16,000 simulated ones per Allen cell"),
    dict(group="AxoSim small", id="axosim-small", name="AxoSim Small", cost="axosim_small",
         source="Axym Labs", url="https://axym.org/work/axosim/", color="#9E9AC8", family="axosim",
         data="8,000 public training traces per cell, plus 16,000 simulated ones per Allen cell"),
    dict(group="TCN, cell identity", id="tcn", name="TCN", cost="tcn_id",
         source="Beniaguev et al. 2021", url="https://doi.org/10.1016/j.neuron.2021.07.002", color="#0072B2",
         family="baseline", note="with cell identity; retrained on AxoBench's full variant, published settings, 3 seeds",
         data="8,000 public training traces per cell"),
    dict(group="Branch-ELM, per cell", id="branch-elm", name="Branch-ELM", cost="branch_elm_percell",
         source="Spieler et al. 2024", url="https://arxiv.org/abs/2306.16922", color="#E69F00", family="baseline",
         note="one model per cell; retrained on AxoBench's full variant, 87,500 steps of 32, 3 seeds",
         data="8,000 public training traces per cell"),
    dict(group="DBNN", id="dbnn", name="DBNN", cost="dbnn",
         source="Ma et al. 2023", url="https://arxiv.org/abs/2305.12471", color="#009E73", family="baseline",
         note="no cell input", data="8,000 public training traces per cell"),
]
# Practical upper bound: NEURON re-run at half its time step against the dataset, mean over the cells of each view.
# Training-set cells: the eleven Allen cells, validation traces (AxoSim technical report, table tab:ceiling in
# AxoSim-paper/sections/model-proposal.tex). Held-out cells: the three held-out cells, 16 public test traces each
# (AxoSim-internal/second-iteration/artifacts/resimulation-heldout.txt).
CEILING = {
    "training": {"mean_f1": 0.784, "event_error_mv": 8.83, "subthreshold_error_mv": 0.791},
    "heldout": {"mean_f1": 0.780, "event_error_mv": 10.417, "subthreshold_error_mv": 0.782},
}


def skills(values: dict, null: dict, ceiling: dict) -> dict:
    """0 = trivial prediction (no spikes; each trace's mean voltage), 100 = the simulator at half its time step."""
    return {
        "mean_f1": round(100 * values["mean_f1"] / ceiling["mean_f1"], 2),
        "event_error_mv": round(100 * (null["event_error_mv"] - values["event_error_mv"]) / (null["event_error_mv"] - ceiling["event_error_mv"]), 2),
        "subthreshold_error_mv": round(100 * (null["subthreshold_error_mv"] - values["subthreshold_error_mv"])
                                       / (null["subthreshold_error_mv"] - ceiling["subthreshold_error_mv"]), 2),
    }


def main() -> None:
    agg = json.loads((RESULTS / "aggregate.json").read_text())
    models = []
    for spec in MODELS:
        groups = agg["groups"].get(spec["group"])
        if groups is None:
            continue
        entry = {k: v for k, v in spec.items() if k not in ("group", "cost")}
        for split in ("training", "heldout"):
            if split in groups:
                values = {m: groups[split][m]["value"] for m in CEILING[split]}
                entry[split] = {"absolute": {m: round(v, 4) for m, v in values.items()},
                                "skill": skills(values, agg["null"][split], CEILING[split]),
                                "f1_curve": [round(v, 4) for v in groups[split]["f1_curve"]]}
        cost_file = COST / f"{spec['cost']}.json"
        if cost_file.exists():
            c = json.loads(cost_file.read_text())
            entry["efficiency"] = {"parameters": int(c["parameters"]), "macs_per_ms": round(c["macs_per_ms"]),
                                   "memory_mib": round(c["memory_bytes_per_neuron"] / 2**20, 1),
                                   "throughput": round(c["throughput_neuron_ms_per_s"], -3), "batch": int(c["batch"])}
        models.append(entry)
    null = {split: {"event_error_mv": round(v["event_error_mv"], 4), "subthreshold_error_mv": round(v["subthreshold_error_mv"], 4)}
            for split, v in agg["null"].items()}
    out = {
        "updated": os.environ.get("AXOBENCH_PRIVATE_UPDATED", date.today().isoformat()),
        "test_set": {"traces": 1875, "cells": 15, "seen_cells": 12, "heldout_cells": 3, "traces_per_cell": 125,
                     "trace_ms": 6000, "channels": 1278},
        "trivial": {"name": "Per-trace mean", **null},
        "ceiling": {"name": "Simulator, half step", **CEILING},  # per view: training / heldout
        "population_runtime": {"model": "axosim-small", "neurons": 1048576, "contacts": 500,
                               "neuron_ms_per_s": 1.08e9},
        "models": models,
    }
    OUT.write_text(json.dumps(out, indent=1) + "\n")
    print(f"wrote {OUT.relative_to(REPO)}: {len(models)} models")


if __name__ == "__main__":
    main()
