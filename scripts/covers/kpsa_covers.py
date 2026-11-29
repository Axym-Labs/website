"""Covers for the KPSA demo and the two KPSA research updates.

These three covers are plain 16:9 matplotlib drawings of the demo's and the
updates' own data, made when the demo and the updates were published; they are
not built by build.py. Colours come from the cover palette in covers.py.

    ~/main/workspace/kpsa/.venv/bin/python scripts/covers/kpsa_covers.py

Data: the KPSA adoption-demo artifacts in
$WORKSPACE/kpsa-paper-internal/05_adoption_demo/artifacts (default WORKSPACE
~/main/workspace) and the demo's vision queries in public/demo/kpsa/vision/q.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402

from covers import BRAND, BRAND_LIGHT, OUT, PAPER, SITE, plt  # noqa: E402

ART = Path(os.environ.get("WORKSPACE", Path.home() / "main/workspace")) / "kpsa-paper-internal/05_adoption_demo/artifacts"
QUERIES = SITE / "public/demo/kpsa/vision/q"
RAMP_MID = BRAND_LIGHT  # middle stop of the class-sensitivity heatmap ramp
RULE = "#D8D3E6"  # block rules on the demo cover
OTHER = "#C9C4D6"  # bars of the features outside the hubs
SITE_PAPER = "#F7F5F1"  # the site's panel colour, behind the hubs cover


def class_sensitivity() -> None:
    """Class x block sensitivity mass of both ViT-B/16 models, side by side
    (classes sorted by mean depth, every fourth class)."""
    S = json.loads((ART / "update/stats.json").read_text())
    cmap = LinearSegmentedColormap.from_list("ax", [PAPER, RAMP_MID, BRAND])
    fig = plt.figure(figsize=(16, 9), facecolor=PAPER)
    for i, m in enumerate(("supervised", "dino")):
        ax = fig.add_axes([0.08 + 0.45 * i, 0.12, 0.39, 0.76])
        cm = np.array(S[m]["q3"]["class_layer_mass"])
        d = np.array(S[m]["q3"]["depth"]["class_means"])
        img = cm[np.argsort(d)][::4].T
        ax.imshow(img, aspect="auto", cmap=cmap, interpolation="nearest", vmin=0, vmax=np.percentile(img, 99))
        ax.axis("off")
    fig.savefig(OUT / "kpsa-class-sensitivity.svg", facecolor=PAPER)
    fig.savefig(OUT / "kpsa-class-sensitivity.png", facecolor=PAPER, dpi=100)
    plt.close(fig)


def demo() -> None:
    """Circuit features of the first six vision queries, overlaid by block and
    rank, sized by KPSA score."""
    fig = plt.figure(figsize=(16, 9), facecolor=PAPER)
    ax = fig.add_axes([0.06, 0.1, 0.88, 0.8])
    ax.axis("off")
    for j, q in enumerate(sorted(QUERIES.glob("*.json"))[:6]):
        by: dict[int, list[float]] = {}
        for f in json.loads(q.read_text())["features"]:
            by.setdefault(f["l"], []).append(f["s"])
        for l, ss in by.items():
            for r, s in enumerate(sorted(ss, reverse=True)):
                ax.scatter(l + (j - 2.5) * 0.11, r, s=2400 * s, color=BRAND, alpha=0.35 + 0.1 * (j % 3), lw=0)
    for l in range(12):
        ax.plot([l, l], [-0.8, 14], color=RULE, lw=1.2, zorder=0)
    ax.set_xlim(-0.8, 11.8)
    ax.set_ylim(14, -1)
    fig.savefig(OUT / "kpsa-demo.svg", facecolor=PAPER)
    fig.savefig(OUT / "kpsa-demo.png", facecolor=PAPER, dpi=100)
    plt.close(fig)


def hubs() -> None:
    """Mean loss-sensitivity share of the 60 largest Qwen3-0.6B MLP features,
    the 15 always-sensitive ones in violet."""
    S = json.loads((ART / "hubs/shares.json").read_text())
    n = 60
    m = np.array(S["mean_sorted"][:n])
    hub = np.array(S["mean_sorted_is_hub"][:n])
    fig, ax = plt.subplots(figsize=(16, 9))
    fig.patch.set_facecolor(SITE_PAPER)
    ax.set_facecolor(SITE_PAPER)
    ax.bar(np.arange(n), m, color=np.where(hub, BRAND, OTHER), width=0.78)
    ax.set_xlim(-1.5, n + 0.5)
    ax.axis("off")
    fig.savefig(OUT / "qwen-sensitivity-hubs.svg", bbox_inches="tight", pad_inches=0.6, facecolor=fig.get_facecolor())
    fig.savefig(OUT / "qwen-sensitivity-hubs.png", dpi=80, bbox_inches="tight", pad_inches=0.6, facecolor=fig.get_facecolor())
    plt.close(fig)


if __name__ == "__main__":
    class_sensitivity()
    demo()
    hubs()
    print("wrote kpsa-class-sensitivity, kpsa-demo, qwen-sensitivity-hubs")
