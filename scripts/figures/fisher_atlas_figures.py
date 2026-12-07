"""Figures for the two research updates on the Fisher atlas:
  fisher-atlas                 "Forward Passes Match the Fisher in Its Own Applications, Even Through Platonic Representations"
  fisher-from-a-small-model    "Platonic Fisher Atlas: A Large Model's Fisher from a Small Model"

Data (default WORKSPACE ~/main/workspace), each written by the summarize module of its project:
  $WORKSPACE/forward-fisher-internal/04_standalone_code/artifacts/data/summary.json
  $WORKSPACE/platonic-fisher-atlas-internal/01_research_update/artifacts/data/summary.json
Every plotted value is read from these two files; the small-model series of the first update come from the second.
The overviews are drawn in TikZ (scripts/figures/fisher_atlas/, needs tectonic and pdftocairo).

Run from the repository root:  python3 scripts/figures/fisher_atlas_figures.py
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

FWD, SMALL = "fisher-atlas", "fisher-from-a-small-model"
WS = Path(os.environ.get("WORKSPACE", Path.home() / "main/workspace"))
HERE = Path(__file__).resolve().parent
ORANGE, BLUE = "#D95F02", "#1F6FB5"


def load():
    """The two summaries in one layout per update, with the series names used below (fwd, fwd_small, ...)."""
    sf = json.loads((WS / "forward-fisher-internal/04_standalone_code/artifacts/data/summary.json").read_text())
    sp = json.loads((WS / "platonic-fisher-atlas-internal/01_research_update/artifacts/data/summary.json").read_text())

    def named(src, names):
        """The tables of one summary with its arm names replaced; arms that are not listed keep their name."""
        arm = lambda a: names.get(a, a)
        return {"prune": {"|".join(k.split("|")[:2] + [arm(k.split("|")[2])]): v for k, v in src["prune"].items()},
                "sparse": {k.split("|")[0] + "|" + arm(k.split("|")[1]): v for k, v in src["sparse"].items()},
                **{t: {arm(a): v for a, v in src[t].items()} for t in ("unlearn_curve", "merge", "fidelity_size")}}

    fwd, small = named(sf, {"atlas": "fwd"}), named(sp, {"platonic": "fwd_small", "own": "fwd"})
    for t in fwd:  # the small-model series of the forward update
        fwd[t].update({k: v for k, v in small[t].items() if "fwd_small" in k})
    lay = sp["fidelity_layers"]
    small["fidelity_layers"] = {"sibling": lay["second_exact"], "fwd_small": lay["platonic"], "generic": lay["generic"], "map_explained": lay["map_explained"]}
    small["transfer_scan"] = sp["transfer_scan"]
    return {FWD: fwd, SMALL: small}


S = load()

# one look per score, shared by every panel of both updates
LOOK = {
    "exact": ("Exact Fisher (backward passes)", st.BASELINE_DARK, "-", 1.5, "s"),
    "fwd": ("Fisher atlas, forward pass of the model", st.METHOD, "-", 2.0, "o"),
    "fwd_small": ("Fisher atlas, forward pass of the small model", ORANGE, "-", 2.0, "o"),
    "generic": ("Generic Fisher (no texts of the task)", st.BASELINE, "-", 1.3, "s"),
    "act": ("Activation score", BLUE, (0, (3, 2)), 1.3, "^"),
    "random": ("Random", st.BASELINE, (0, (1, 2)), 1.3, None),
}


def handle(key, label=None):
    lab, color, ls, lw, marker = LOOK[key]
    return Line2D([], [], color=color, ls=ls, lw=lw, marker=marker, ms=3.2, label=label or lab)


def line(ax, x, y, key, **kw):
    _, color, ls, lw, marker = LOOK[key]
    ax.plot(x, y, color=color, ls=ls, lw=lw, marker=marker, ms=3.2, zorder=3 if key.startswith("fwd") else 2, **kw)


def legend_row(fig, handles, y=1.0, ncol=None):
    fig.legend(handles=handles, loc="lower center", bbox_to_anchor=(0.5, y), ncol=ncol or len(handles), handlelength=1.8,
               columnspacing=1.4, handletextpad=0.5, borderaxespad=0.0)


def overview(slug, name) -> None:
    src = HERE / "fisher_atlas"
    subprocess.run(["tectonic", f"{name}.tex"], cwd=src, check=True, capture_output=True)
    svg = st.REPO / "public" / "work" / slug / "fig1-overview.svg"
    svg.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["pdftocairo", "-svg", f"{name}.pdf", str(svg)], cwd=src, check=True)
    st._fill_width(svg)
    png = st.REPO / "src/content/latex/work/figures" / f"{slug}-fig1-overview"
    subprocess.run(["pdftocairo", "-png", "-r", "200", "-singlefile", f"{name}.pdf", str(png)], cwd=src, check=True)


def fidelity(slug, keys) -> None:
    """Rank correlation with the task's Fisher against the number of texts the score is computed from."""
    d = S[slug]["fidelity_size"]
    sizes = sorted(int(m) for m in d["exact"])
    fig, ax = plt.subplots(figsize=(5.6, 3.2))
    for key in keys:
        if key == "generic":
            ax.axhline(d["generic"][0], color=LOOK[key][1], lw=LOOK[key][3], zorder=1)
        else:
            line(ax, sizes, [d[key][str(m)][0] for m in sizes], key)
    ax.set_xscale("log", base=2)
    ax.set_xticks(sizes, [str(n) for n in sizes])
    ax.minorticks_off()
    ax.set_ylim(0.4, 0.85)
    ax.set_xlabel("Texts of the task used for the score")
    ax.set_ylabel("Rank correlation with the task's Fisher")
    hs = [handle(k) for k in keys]
    hs[keys.index("generic")] = Line2D([], [], color=LOOK["generic"][1], lw=LOOK["generic"][3], label=LOOK["generic"][0])
    legend_row(fig, hs, y=0.93, ncol=2)
    st.save(fig, slug, "fig2-fidelity")


def layers() -> None:
    """Fidelity inside every layer of the large model, and how much of the layer's input the map explains."""
    d = S[SMALL]["fidelity_layers"]
    x = np.arange(1, len(d["fwd_small"]) + 1)
    fig, ax = plt.subplots(figsize=(5.6, 3.0))
    ax.plot(x, d["sibling"], color=st.BASELINE_DARK, lw=1.5)
    ax.plot(x, d["fwd_small"], color=ORANGE, lw=2.0)
    ax.plot(x, d["generic"], color=st.BASELINE, lw=1.3)
    ax.plot(x, d["map_explained"], color=st.SECONDARY, lw=1.2, ls=(0, (3, 2)))
    ax.set_ylim(0, 1)
    ax.set_xlim(0.5, len(x) + 0.5)
    ax.set_xticks([1, 9, 18, 27, 36])
    ax.set_xlabel("Layer of Qwen3-4B")
    ax.set_ylabel("Rank correlation within the layer")
    legend_row(fig, [Line2D([], [], color=st.BASELINE_DARK, lw=1.5, label="Exact Fisher of 64 other texts"),
                     Line2D([], [], color=ORANGE, lw=2.0, label="Fisher atlas, small model"),
                     Line2D([], [], color=st.BASELINE, lw=1.3, label="Generic Fisher"),
                     Line2D([], [], color=st.SECONDARY, lw=1.2, ls=(0, (3, 2)), label="Variance explained by the map")], y=0.93, ncol=2)
    st.save(fig, SMALL, "fig3-layers")


def transfer() -> None:
    d = S[SMALL]["transfer_scan"]
    states, errors = d["x"]["test_cos_at_best"], d["delta"]["test_cos_at_best"]
    layers_ = np.arange(1, len(states) + 1)
    fig, ax = plt.subplots(figsize=(5.6, 3.0))
    ax.plot(layers_, states, color=st.METHOD, lw=2.0, marker="o", ms=3)
    ax.plot(layers_, errors, color=st.BASELINE_DARK, lw=1.5, marker="o", ms=3)
    ax.set_ylim(0, 1)
    ax.set_xlim(0.5, len(states) + 0.5)
    ax.set_xticks([1, 7, 14, 21, 28])
    ax.set_xlabel("Block of Qwen3-0.6B")
    ax.set_ylabel("Cosine after rotation")
    legend_row(fig, [Line2D([], [], color=st.METHOD, lw=2.0, marker="o", ms=3, label="Hidden states (forward)"),
                     Line2D([], [], color=st.BASELINE_DARK, lw=1.5, marker="o", ms=3, label="Backpropagated errors")], y=0.93)
    st.save(fig, SMALL, "fig5-transfer")


def applications(slug, small_first) -> None:
    """The four Fisher methods, one panel each. small_first: the update on the cross-model estimate (one budget in pruning)."""
    D = S[slug]
    alloc = "global" if small_first else "layer"
    keys = ["exact", "fwd_small", "none"] if small_first else ["exact", "fwd", "fwd_small", "pub", "none"]
    look = dict(LOOK, pub=("Forward-only alternative", BLUE, (0, (3, 2)), 1.3, "^"), none=("No information about the task", st.BASELINE, "-", 1.3, "s"))

    def draw(ax, x, y, key):
        _, color, ls, lw, marker = look[key]
        ax.plot(x, y, color=color, ls=ls, lw=lw, marker=marker, ms=3.0, zorder=3 if key.startswith("fwd") else 2)

    fig, axes = plt.subplots(2, 2, figsize=(5.8, 4.9))
    fig.subplots_adjust(wspace=0.36, hspace=0.55)
    # pruning
    ax = axes[0, 0]
    fr = sorted({k.split("|")[1] for k in D["prune"] if k.startswith(alloc)}, key=float)
    arm = {"pub": "wandasp", "none": "generic"}
    for key in keys:
        ys = [D["prune"].get(f"{alloc}|{f}|{arm.get(key, key)}") for f in fr]
        pts = [(100 * float(f), y) for f, y in zip(fr, ys) if y is not None]
        draw(ax, [p[0] for p in pts], [p[1] for p in pts], key)
    ax.set_yscale("log")
    ax.set_yticks([0.1, 0.3, 1, 3], ["0.1", "0.3", "1", "3"])
    ax.minorticks_off()
    ax.set_ylim(0.04, 3)
    ax.set_xticks([100 * float(f) for f in fr])
    ax.set_xlabel("Features removed (%)")
    ax.set_ylabel("Loss increase (nats)")
    ax.set_title("Pruning, one budget" if small_first else "Pruning, budget per layer", loc="left")
    # unlearning
    ax = axes[0, 1]
    arm = {"pub": "selprune", "none": "generic"}
    for key in keys:
        pts = [p for p in D["unlearn_curve"][arm.get(key, key)] if p[0] <= 0.1]
        draw(ax, [p[0] for p in pts], [p[1] for p in pts], key)
    ax.set_xlim(0, 0.1)
    ax.set_ylim(0, 2.0)
    ax.set_xlabel("Loss increase on the other tasks (nats)")
    ax.set_ylabel("Loss increase on the forget task")
    ax.set_title("Unlearning", loc="left")
    # merging
    ax = axes[1, 0]
    arm = {"pub": "act", "none": "uniform"}
    for key in keys:
        d = D["merge"][arm.get(key, key)]
        ks = sorted(int(k) for k in d)
        draw(ax, ks, [-d[str(k)][0] for k in ks], key)
    ax.set_xticks([2, 3, 5, 7, 10])
    ax.set_ylim(0, 0.5)
    ax.set_xlabel("Fine-tuned models merged")
    ax.set_ylabel("Loss reduction kept (nats)")
    ax.set_title("Merging", loc="left")
    # sparse fine-tuning
    ax = axes[1, 1]
    arm = {"pub": "act", "none": "random"}
    shares = sorted({k.split("|")[0] for k in D["sparse"]}, key=float)
    for key in keys:
        pts = [(100 * float(s_), -D["sparse"][f"{s_}|{arm.get(key, key)}"]) for s_ in shares if f"{s_}|{arm.get(key, key)}" in D["sparse"]]
        draw(ax, [p[0] for p in pts], [p[1] for p in pts], key)
    ax.set_xscale("log")
    ax.set_xticks([100 * float(s_) for s_ in shares], [f"{100 * float(s_):g}" for s_ in shares])
    ax.minorticks_off()
    ax.set_ylim(0, 0.5)
    ax.set_xlabel("Gains trained (%)")
    ax.set_ylabel("Loss reduction (nats)")
    ax.set_title("Sparse fine-tuning", loc="left")
    hs = [Line2D([], [], color=look[k][1], ls=look[k][2], lw=look[k][3], marker=look[k][4], ms=3.0, label=look[k][0]) for k in keys]
    legend_row(fig, hs, y=0.93, ncol=2)
    st.save(fig, slug, "fig4-applications" if small_first else "fig3-applications")


if __name__ == "__main__":
    st.apply()
    overview(FWD, "overview_forward")
    overview(SMALL, "overview_platonic")
    fidelity(FWD, ["exact", "fwd", "fwd_small", "generic"])
    fidelity(SMALL, ["exact", "fwd_small", "fwd", "generic"])
    layers()
    transfer()
    applications(FWD, False)
    applications(SMALL, True)
    print("wrote figures")
