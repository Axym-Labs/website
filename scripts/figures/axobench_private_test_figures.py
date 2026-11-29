"""Figures and tables for the page "Results on the AxoBench Private Test Set".

Data (every plotted value is read from these files; nothing is smoothed):
  $AXOBENCH_PRIVATE_RESULTS/aggregate.json   per-model metrics with 95% bootstrap intervals over test traces
  $AXOBENCH_PRIVATE_RESULTS/../cost-free-gpu/*.json   parameters, multiply-adds, memory and throughput per
      model, measured with every other GPU job paused (cost-shared-gpu/ holds the earlier timings on a shared GPU)
(default: ~/main/workspace/axobench-internal/private-test-results/artifacts/results). The scripts that
produce them are in axobench-internal/private-test-results/scripts.

Style: leaderboard cards in the manner of artificialanalysis.ai: one chart per card with a short title and a
one-line explanation, bars sorted best first with the value on each bar, score-against-cost scatter plots with
the attractive quadrant shaded, clean axes. AxoSim in #3F007D and its shades, baselines in greys.

Run from the repository root:  python3 scripts/figures/axobench_private_test_figures.py
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.patches import FancyBboxPatch, Rectangle

import axym_style as st

SLUG = "axobench-private-test"
RESULTS = Path(os.environ.get("AXOBENCH_PRIVATE_RESULTS",
                              Path.home() / "main/workspace/axobench-internal/private-test-results/artifacts/results"))
COST = RESULTS.parent / "cost-free-gpu"
TABLES = st.REPO / "src" / "content" / "latex" / "work" / "figures" / f"{SLUG}-tables"

# (group in aggregate.json, label, cost file, colour, marker)
MODELS = [
    ("DBNN", "DBNN", "dbnn", "#D9D9D9", "v"),
    ("TCN, cell identity", "TCN", "tcn_id", "#B0B0B0", "s"),
    ("Branch-ELM, per cell", "Branch-ELM", "branch_elm_percell", "#7A7A7A", "D"),
    ("AxoSim small", "AxoSim small", "axosim_small", "#9E9AC8", "o"),
    ("AxoSim medium", "AxoSim medium", "axosim_medium", "#6950A3", "o"),
    ("AxoSim high-fidelity", "AxoSim high-fidelity", "axosim_high_fidelity", "#3F007D", "o"),
]
REFERENCE = ("Per-trace mean", "#FFFFFF")  # the trivial predictor, drawn hatched
INK, MUTED, GRID, CARD_EDGE, SHADE = "#1A1A1A", "#6B6B6B", "#EDEDED", "#E3E3E3", "#ECEBF5"
W = 5.4  # inches; the page column is about 540 px wide


def apply() -> None:
    st.apply()
    plt.rcParams.update({
        "font.family": "sans-serif", "font.sans-serif": ["Nimbus Sans", "Liberation Sans", "DejaVu Sans"],
        "mathtext.fontset": "dejavusans", "font.size": 8, "axes.labelsize": 8, "xtick.labelsize": 7.5,
        "ytick.labelsize": 7.5, "legend.fontsize": 8, "axes.linewidth": 0.6, "axes.edgecolor": "#BDBDBD",
        "axes.spines.left": False, "axes.spines.bottom": True, "grid.color": GRID, "grid.linewidth": 0.6,
        "xtick.color": INK, "ytick.color": MUTED, "axes.labelcolor": MUTED})


def load():
    agg = json.loads((RESULTS / "aggregate.json").read_text())
    models = [m for m in MODELS if m[0] in agg["groups"]]
    cost = {m[2]: json.loads((COST / f"{m[2]}.json").read_text()) for m in models if (COST / f"{m[2]}.json").exists()}
    return agg, models, cost


def cards(nrows: int, ncols: int, card_h: float, top: float = 0.0, bottom_pad: float = 0.42,
          left_pad: float = 0.42, head: float = 0.42, gap: float = 0.12):
    """A figure of nrows x ncols cards; returns the figure and the axes of each card (row-major).
    Sizes in inches: card height, legend band on top, space for x labels, y labels and the title block."""
    height = top + nrows * card_h + (nrows - 1) * gap
    fig = plt.figure(figsize=(W, height))
    card_w = (W - (ncols - 1) * gap) / ncols
    axes = []
    for r in range(nrows):
        for c in range(ncols):
            x0, y0 = c * (card_w + gap), height - top - (r + 1) * card_h - r * gap
            fig.patches.append(FancyBboxPatch((x0 / W, y0 / height), card_w / W, card_h / height,
                                              boxstyle="round,pad=0,rounding_size=0.012", transform=fig.transFigure,
                                              facecolor="white", edgecolor=CARD_EDGE, linewidth=0.8, zorder=-10))
            ax = fig.add_axes([(x0 + left_pad) / W, (y0 + bottom_pad) / height,
                               (card_w - left_pad - 0.12) / W, (card_h - bottom_pad - head) / height])
            ax.card = (x0 / W, (y0 + card_h) / height)  # top-left corner of the card, figure fraction
            ax.fig_height = height
            axes.append(ax)
    return fig, axes


def title(ax, text: str, note: str) -> None:
    fig = ax.figure
    x, y = ax.card
    fig.text(x + 0.1 / W, y - 0.1 / ax.fig_height, text, ha="left", va="top", fontsize=9.5, fontweight="bold", color=INK)
    fig.text(x + 0.1 / W, y - 0.29 / ax.fig_height, note, ha="left", va="top", fontsize=7.5, color=MUTED)


def sorted_bars(ax, items, digits: int, higher_better: bool) -> None:
    """items: (label, colour, value, (lo, hi) or None, hatched). Horizontal bars, best on top, value at each bar."""
    items = sorted(items, key=lambda t: -t[2] if higher_better else t[2])
    values = [t[2] for t in items]
    low, high = min(min(values), 0), max(max(values), 0)
    span = high - low
    for i, (label, colour, value, ci, hatched) in enumerate(items):
        ax.barh(i, value, 0.66, color=colour, edgecolor="#9A9A9A" if hatched or colour == "#D9D9D9" else colour,
                linewidth=0.6, hatch="////" if hatched else None, zorder=2)
        end = value
        if ci is not None:
            ax.errorbar(value, i, xerr=[[value - ci[0]], [ci[1] - value]], color="#3A3A3A", elinewidth=0.6,
                        capsize=1.5, capthick=0.6, zorder=3)
            end = ci[1] if value >= 0 else ci[0]
        offset = 0.025 * span
        ax.text(end + offset if value >= 0 else end - offset, i, f"{value:.{digits}f}".replace("-", "\u2212"),
                ha="left" if value >= 0 else "right", va="center", fontsize=7.5, color=INK, zorder=4)
    ax.set_yticks(range(len(items)), [t[0] for t in items])
    ax.invert_yaxis()
    ax.tick_params(axis="y", length=0, pad=4, labelcolor=INK)
    ax.grid(axis="y", visible=False)
    ax.set_ylim(len(items) - 0.4, -0.6)
    ax.set_xlim(low - (0.3 * span if low < 0 else 0), high + (0.2 * span if high > 0 else 0.02 * span))
    ax.spines["bottom"].set_visible(False)
    ax.spines["left"].set_visible(low >= 0)
    ax.tick_params(axis="x", labelsize=7)
    if low < 0:
        ax.axvline(0, color="#BDBDBD", linewidth=0.6, zorder=1)


def items_for(agg, models, cellset, key):
    out = []
    for group, label, _, colour, _ in models:
        e = agg["groups"][group].get(cellset)
        if e is not None:
            out.append((label, colour, e[key]["value"], e[key]["ci95"], False))
    return out


SETS = {"training": "12 training neurons", "heldout": "3 held-out neurons"}  # neurons, in the text: cells


def mean_f1(agg, models) -> None:
    fig, axes = cards(1, 2, 2.2, head=0.5, left_pad=0.95, bottom_pad=0.25)
    for ax, cellset in zip(axes, ["training", "heldout"]):
        sorted_bars(ax, items_for(agg, models, cellset, "mean_f1"), 3, higher_better=True)
        title(ax, "Mean F$_1$", f"{SETS[cellset]} \u00b7 spike timing")
    st.save(fig, SLUG, "fig1-mean-f1")


def voltage_skill(agg, models) -> None:
    fig, axes = cards(2, 2, 2.2, head=0.5, left_pad=0.95, bottom_pad=0.25)
    specs = [("event_skill", "Event skill", "voltage near spikes"),
             ("subthreshold_skill", "Subthreshold skill", "voltage between spikes")]
    for r, (key, name, note) in enumerate(specs):
        for c, cellset in enumerate(["training", "heldout"]):
            ax = axes[2 * r + c]
            sorted_bars(ax, items_for(agg, models, cellset, key), 2, higher_better=True)
            title(ax, name, f"{SETS[cellset]} \u00b7 {note}")
    st.save(fig, SLUG, "fig2-voltage-skill")


def voltage_mv(agg, models) -> None:
    fig, axes = cards(2, 2, 2.35, head=0.5, left_pad=0.95, bottom_pad=0.25)
    specs = [("event_error_mv", "Event error", "RMSE near spikes"),
             ("subthreshold_error_mv", "Subthreshold error", "RMSE between spikes")]
    for r, (key, name, note) in enumerate(specs):
        for c, cellset in enumerate(["training", "heldout"]):
            ax = axes[2 * r + c]
            items = items_for(agg, models, cellset, key) + [(REFERENCE[0], REFERENCE[1], agg["null"][cellset][key], None, True)]
            sorted_bars(ax, items, 2, higher_better=False)
            title(ax, f"{name} (mV)", f"{SETS[cellset]} · {note}")
    st.save(fig, SLUG, "fig3-voltage-mv")


def pareto(agg, models, cost) -> None:
    fig, axes = cards(2, 2, 2.5, top=0.42, bottom_pad=0.5, head=0.48)
    specs = [("throughput_neuron_ms_per_s", 1.0, "Neuron-ms per second", "Mean F$_1$ against speed",
              "Batched prediction on an RTX 5090", True),
             ("memory_bytes_per_neuron", 2.0**-20, "MiB per neuron", "Mean F$_1$ against memory",
              "Peak GPU memory of that prediction", False),
             ("macs_per_ms", 1.0, "Multiply-adds per ms", "Mean F$_1$ against compute",
              "Arithmetic per simulated millisecond", False),
             ("parameters", 1.0, "Parameters", "Mean F$_1$ against size",
              "Trained parameters", False)]
    points = [(group, label, name, colour, marker) for group, label, name, colour, marker in models if name in cost]
    ys = [agg["groups"][g]["training"]["mean_f1"]["value"] for g, *_ in points]
    for ax, (key, scale, xlabel, name, note, more_is_better) in zip(axes, specs):
        xs = [cost[n][key] * scale for _, _, n, _, _ in points]
        for (group, label, _, colour, marker), x, y in zip(points, xs, ys):
            ci = agg["groups"][group]["training"]["mean_f1"]["ci95"]
            ax.errorbar(x, y, yerr=[[y - ci[0]], [ci[1] - y]], fmt=marker, color=colour, markersize=6.5,
                        markeredgecolor="#8A8A8A" if colour == "#D9D9D9" else colour, markeredgewidth=0.6,
                        elinewidth=0.6, ecolor="#5A5A5A", capsize=0, zorder=3)
        ax.set_xscale("log")
        ax.set_xlabel(xlabel)
        lo, hi = min(xs), max(xs)
        ax.set_xlim(lo / 3, hi * 3)
        ax.set_ylim(0, max(ys) * 1.18)
        mx, my = sorted(xs)[len(xs) // 2], sorted(ys)[len(ys) // 2]  # median model on each axis
        x0, x1 = (mx, hi * 3) if more_is_better else (lo / 3, mx)
        ax.add_patch(Rectangle((x0, my), x1 - x0, max(ys) * 1.18 - my, facecolor=SHADE, edgecolor="none", zorder=0))
        ax.grid(axis="x", which="minor", visible=False)
        ax.spines["left"].set_visible(True)
        title(ax, name, note)
    for ax in axes:
        ax.set_ylabel("Mean F$_1$, training")
    handles = [Line2D([], [], marker=m, linestyle="none", color=c, markersize=6,
                      markeredgecolor="#8A8A8A" if c == "#D9D9D9" else c, label=label) for _, label, _, c, m in points]
    fig.legend(handles=handles, loc="upper center", bbox_to_anchor=(0.5, 1.0), ncol=min(3, len(handles)), frameon=False,
               handletextpad=0.3, columnspacing=1.4)
    st.save(fig, SLUG, "fig4-cost")


def signed(v: float, digits: int = 2) -> str:
    return f"${v:.{digits}f}$" if v < 0 else f"{v:.{digits}f}"


def tables(agg, models, cost) -> None:
    """Complete tabular environments, \\input by the page: one per neuron set, and the cost."""
    TABLES.mkdir(parents=True, exist_ok=True)
    for cellset in ("training", "heldout"):
        lines = [r"\begin{tabular}{@{}lccccc@{}}", r"\toprule",
                 r"Model & Mean $F_1$ & Event (mV) & Subthr. (mV) & Event skill & Subthr. skill \\", r"\midrule"]
        for group, label, _, _, _ in models:
            e = agg["groups"][group].get(cellset)
            if e is not None:
                lines.append(" & ".join([label, f"{e['mean_f1']['value']:.3f}", f"{e['event_error_mv']['value']:.2f}",
                                         f"{e['subthreshold_error_mv']['value']:.2f}", signed(e['event_skill']['value']),
                                         signed(e['subthreshold_skill']['value'])]) + r" \\")
        n = agg["null"][cellset]
        lines += [r"\midrule", " & ".join(["Per-trace mean", "--", f"{n['event_error_mv']:.2f}",
                                            f"{n['subthreshold_error_mv']:.2f}", "0", "0"]) + r" \\",
                  r"\bottomrule", r"\end{tabular}"]
        (TABLES / f"{cellset}.tex").write_text("\n".join(lines) + "\n")
    lines = [r"\begin{tabular}{@{}lrrrr@{}}", r"\toprule",
             r"Model & Parameters & Multiply-adds/ms & MiB/neuron & Neuron-ms/s \\", r"\midrule"]
    for _, label, name, _, _ in models:
        if name in cost:
            c = cost[name]
            t = c["throughput_neuron_ms_per_s"]
            lines.append(" & ".join([label, f"{c['parameters']:,}", f"{c['macs_per_ms']:,.0f}",
                                     f"{c['memory_bytes_per_neuron'] / 2**20:,.1f}",
                                     f"{t / 1e6:.3g}\\,M" if t >= 1e6 else f"{t / 1e3:.3g}\\,k"]) + r" \\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TABLES / "cost.tex").write_text("\n".join(lines) + "\n")


def main() -> None:
    apply()
    agg, models, cost = load()
    mean_f1(agg, models)
    voltage_skill(agg, models)
    pareto(agg, models, cost)
    voltage_mv(agg, models)
    tables(agg, models, cost)


if __name__ == "__main__":
    main()
