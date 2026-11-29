"""Figures for the research update "Prepretraining is not ready yet".

Data: the three-seed Qwen3-0.6B proxy run of pptrain,
  $PPTRAIN_RUN/replication_results.json
(default: ~/main/workspace/pptrain/internal/runs/paper_proxy_qwen06b_adamw_ckpt_liger_12k_20261117_1609).
Every plotted value is read from that file; nothing is smoothed or interpolated. All three
initializations of a seed see the same downstream batches, so per-seed differences are paired.

Run from the repository root:  python3 scripts/figures/prepretraining_figures.py
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D

import axym_style as st

SLUG = "prepretraining-not-ready-yet"
RUN = Path(
    os.environ.get(
        "PPTRAIN_RUN",
        Path.home() / "main/workspace/pptrain/internal/runs/paper_proxy_qwen06b_adamw_ckpt_liger_12k_20261117_1609",
    )
)

TASKS = [
    ("nca", "NCA"),
    ("lime", "LIME"),
    ("simpler_tasks", "Simpler tasks"),
    ("procedural", "Procedural"),
    ("dyck", "Dyck"),
    ("summarization", "Summarization"),
]
# (variant key, label, color, linestyle)
WARM_STARTS = [
    ("transferred", "Synthetic prepretraining", st.METHOD, "-"),
    ("nlp_prepretraining", "Natural-text prepretraining", st.BASELINE_DARK, (0, (4, 2))),
]
SIZES = {"font.size": 10, "axes.labelsize": 10, "axes.titlesize": 10.5, "xtick.labelsize": 9, "ytick.labelsize": 9, "legend.fontsize": 10}


def load() -> dict:
    with open(RUN / "replication_results.json") as fh:
        return json.load(fh)["tasks"]


def train_loss(seed_run: dict, variant: str) -> tuple[np.ndarray, np.ndarray]:
    log = [e for e in seed_run["variants"][variant]["log_history"] if "loss" in e]
    return np.array([e["step"] for e in log]), np.array([e["loss"] for e in log])


def loss_differences(tasks: dict) -> None:
    """Downstream training loss of each warm start minus random init on the same seed."""
    fig, axes = plt.subplots(2, 3, figsize=(6.4, 4.3), sharex=True, sharey=True)
    for ax, (key, label) in zip(axes.flat, TASKS):
        for variant, _name, color, ls in WARM_STARTS:
            rows, steps = [], None
            for seed_run in tasks[key]["seed_runs"]:
                s, base = train_loss(seed_run, "scratch")
                s2, loss = train_loss(seed_run, variant)
                assert np.array_equal(s, s2)
                steps = s
                rows.append(loss - base)
            rows = np.array(rows)
            ax.fill_between(steps, rows.min(axis=0), rows.max(axis=0), color=color, alpha=0.16, lw=0)
            ax.plot(steps, rows.mean(axis=0), color=color, ls=ls, lw=1.3)
        ax.axhline(0, color=st.BASELINE, lw=0.9, zorder=1)
        ax.set_title(label)
        ax.set_xlim(0, 1764)
        ax.set_xticks([0, 500, 1000, 1500])
        ax.set_yticks([-0.4, -0.2, 0.0, 0.2])
        ax.set_ylim(-0.5, 0.2)
    fig.supylabel("Training loss minus random init (nats)", fontsize=10, x=0.01)
    for ax in axes[1]:
        ax.set_xlabel("Downstream step")
    handles = [Line2D([], [], color=c, ls=ls, lw=1.4) for _k, _n, c, ls in WARM_STARTS]
    fig.legend(handles, [n for _k, n, *_ in WARM_STARTS], loc="lower center", ncol=2,
               bbox_to_anchor=(0.5, 0.985), handlelength=2.4, columnspacing=2.0)
    fig.tight_layout(h_pad=1.0, w_pad=0.8)
    st.save(fig, SLUG, "loss-differences")


def perplexity_changes(tasks: dict) -> None:
    """Relative change of final evaluation perplexity from synthetic prepretraining."""
    fig, ax = plt.subplots(figsize=(6.2, 3.0))
    refs = [
        ("scratch", "vs. random init", st.METHOD, -0.16),
        ("nlp_prepretraining", "vs. natural-text prepretraining", st.BASELINE_DARK, 0.16),
    ]
    for i, (key, _label) in enumerate(TASKS):
        runs = tasks[key]["seed_runs"]
        synthetic = np.array([r["variants"]["transferred"]["metrics"]["eval_loss"] for r in runs])
        for ref, _name, color, dy in refs:
            reference = np.array([r["variants"][ref]["metrics"]["eval_loss"] for r in runs])
            change = 100.0 * (np.exp(synthetic - reference) - 1.0)
            y = i + dy
            ax.plot([change.min(), change.max()], [y, y], color=color, lw=1.0, alpha=0.45, zorder=2)
            ax.scatter(change, [y] * len(change), s=12, facecolor="white", edgecolor=color, lw=0.9, zorder=3)
            ax.scatter([change.mean()], [y], s=36, color=color, zorder=4)
    ax.axvline(0, color=st.BASELINE, lw=0.9, zorder=1)
    ax.set_yticks(range(len(TASKS)), [label for _k, label in TASKS])
    ax.set_ylim(len(TASKS) - 0.5, -0.5)
    ax.grid(axis="y", visible=False)
    ax.set_xlabel("Change in final perplexity from synthetic prepretraining (%)")
    handles = [Line2D([], [], marker="o", ls="", color=c, ms=5) for _r, _n, c, _d in refs]
    ax.legend(handles, [n for _r, n, _c, _d in refs], loc="lower left", bbox_to_anchor=(0.0, 1.0), ncol=2,
              handletextpad=0.3, columnspacing=1.6)
    fig.tight_layout()
    st.save(fig, SLUG, "perplexity-changes")


def main() -> None:
    st.apply()
    plt.rcParams.update(SIZES)
    tasks = load()
    loss_differences(tasks)
    perplexity_changes(tasks)


if __name__ == "__main__":
    main()
