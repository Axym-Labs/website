"""Figures for the research update "A Large Model's Fisher from a Small Model's Gradients".

Data: the artifacts of the fisher-atlas arc,
  $WORKSPACE/fisher-atlas-internal/01_estimate_exploration/artifacts/language
(default WORKSPACE ~/main/workspace): update_set_size.json, platos_scan_Qwen2.5-0.5B.json, cost_model.json.
Every plotted value is read from these files. The overview is drawn in TikZ
(scripts/figures/fisher_transfer/overview.tex, needs tectonic and pdftocairo).

Run from the repository root:  python3 scripts/figures/fisher_transfer_figures.py
"""
from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D

import axym_style as st

SLUG = "fisher-from-a-small-model"
ART = Path(os.environ.get("WORKSPACE", Path.home() / "main/workspace")) / "fisher-atlas-internal/01_estimate_exploration/artifacts/language"
HERE = Path(__file__).resolve().parent
ORANGE, BLUE = "#D95F02", "#1F6FB5"


def legend_row(fig, handles, y=1.0, ncol=None):
    fig.legend(handles=handles, loc="lower center", bbox_to_anchor=(0.5, y), ncol=ncol or len(handles), handlelength=1.6,
               columnspacing=1.4, handletextpad=0.5, borderaxespad=0.0)


def overview() -> None:
    src = HERE / "fisher_transfer"
    subprocess.run(["tectonic", "overview.tex"], cwd=src, check=True, capture_output=True)
    svg = st.REPO / "public" / "work" / SLUG / "fig1-overview.svg"
    svg.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["pdftocairo", "-svg", "overview.pdf", str(svg)], cwd=src, check=True)
    st._fill_width(svg)
    png = st.REPO / "src/content/latex/work/figures" / f"{SLUG}-fig1-overview"
    subprocess.run(["pdftocairo", "-png", "-r", "200", "-singlefile", "overview.pdf", str(png)], cwd=src, check=True)


def set_size() -> None:
    d = json.loads((ART / "update_set_size.json").read_text())["by_size"]
    sizes = sorted(int(k) for k in d)
    series = [
        ("small model, forward + backward", "Small model, forward + backward (ours)", st.METHOD, "-", 2.0),
        ("small model, forward only", "Small model, forward only (ours)", ORANGE, "-", 1.5),
        ("large model, forward only", "Large model's own forward pass (ours)", BLUE, "-", 1.5),
        ("generic Fisher", "Generic Fisher of the large model", st.BASELINE_DARK, "-", 1.3),
        ("Fisher of a sibling set", "Exact Fisher, other set of the task", st.BASELINE_DARK, (0, (3, 2)), 1.3),
        ("Fisher of another task", "Exact Fisher, set of another task", st.BASELINE, "-", 1.3),
    ]
    fig, ax = plt.subplots(figsize=(5.6, 3.3))
    handles = []
    for key, label, color, ls, lw in series:
        y = [d[str(n)][key]["error_factor"] for n in sizes]
        ax.plot(sizes, y, color=color, ls=ls, lw=lw, marker="o", ms=3.2, zorder=3 if "ours" in label else 2)
        handles.append(Line2D([], [], color=color, ls=ls, lw=lw, marker="o", ms=3.2, label=label))
    ax.set_xscale("log", base=2)
    ax.set_yscale("log")
    ax.set_xticks(sizes, [str(n) for n in sizes])
    ticks = [1.25, 1.5, 2, 3, 5, 10, 20]
    ax.set_yticks(ticks, [f"{t:g}" for t in ticks])
    ax.minorticks_off()
    ax.set_ylim(1.2, 22)
    ax.set_xlabel("Examples in the set")
    ax.set_ylabel("Error factor of the predicted cost")
    legend_row(fig, handles, y=0.93, ncol=2)
    st.save(fig, SLUG, "fig2-set-size")


def transfer() -> None:
    d = json.loads((ART / "platos_scan_Qwen2.5-0.5B.json").read_text())
    states, errors = d["x"]["test_cos_at_best"], d["delta"]["test_cos_at_best"]
    layers = np.arange(1, len(states) + 1)
    fig, ax = plt.subplots(figsize=(5.6, 3.0))
    ax.plot(layers, states, color=st.METHOD, lw=2.0, marker="o", ms=3)
    ax.plot(layers, errors, color=st.BASELINE_DARK, lw=1.5, marker="o", ms=3)
    ax.set_ylim(0, 1)
    ax.set_xlim(0.5, len(states) + 0.5)
    ax.set_xticks([1, 7, 14, 21, 28])
    ax.set_xlabel("Block of Qwen3-0.6B")
    ax.set_ylabel("Cosine after rotation")
    legend_row(fig, [Line2D([], [], color=st.METHOD, lw=2.0, marker="o", ms=3, label="Hidden states (forward)"),
                     Line2D([], [], color=st.BASELINE_DARK, lw=1.5, marker="o", ms=3, label="Backpropagated errors")], y=0.93)
    st.save(fig, SLUG, "fig3-transfer")


def speedup() -> None:
    c = json.loads((ART / "cost_model.json").read_text())
    s, fixed = c["seconds_per_example"], c["fixed_seconds"]["total"]
    total = np.logspace(3.5, 7, 200)
    series = [("Small model, forward + backward", s["donor forward + backward"] + s["apply"], st.METHOD, 2.0),
              ("Small model, forward only", s["donor forward"] + s["apply"], ORANGE, 1.5),
              ("Large model's own forward pass", s["target forward"] + s["apply"], BLUE, 1.5)]
    fig, ax = plt.subplots(figsize=(5.6, 3.0))
    handles = []
    for label, per, color, lw in series:
        ax.plot(total, total * s["target exact"] / (fixed + total * per), color=color, lw=lw)
        ax.axhline(s["target exact"] / per, color=color, lw=0.8, ls=(0, (2, 3)))
        handles.append(Line2D([], [], color=color, lw=lw, label=label))
    ax.axhline(1.0, color=st.BASELINE_DARK, lw=0.9)
    ax.set_xscale("log")
    ax.set_ylim(0, 13.5)
    ax.set_yticks([1, 2, 4, 6, 8, 10, 12])
    ax.set_xlabel("Examples whose Fisher is estimated")
    ax.set_ylabel("Speedup over exact gradients")
    legend_row(fig, handles, y=0.93, ncol=2)
    st.save(fig, SLUG, "fig4-speedup")


if __name__ == "__main__":
    st.apply()
    overview()
    set_size()
    transfer()
    speedup()
    print("wrote figures for", SLUG)
