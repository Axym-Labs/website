"""Covers for the two research updates on the Fisher atlas.

Plain 16:9 matplotlib drawings of the updates' own data, as for the KPSA updates; not built by build.py.

    ~/main/workspace/kpsa/.venv/bin/python scripts/covers/fisher_covers.py

Data: $WORKSPACE/fisher-atlas-internal/03_research_updates/artifacts/data/summary.json (default WORKSPACE ~/main/workspace).
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from covers import BRAND, BRAND_LIGHT, OUT, plt  # noqa: E402

ART = Path(os.environ.get("WORKSPACE", Path.home() / "main/workspace")) / "fisher-atlas-internal/03_research_updates/artifacts/data"
OTHER = "#C9C4D6"  # exact and generic Fishers
SITE_PAPER = "#F7F5F1"  # the site's panel colour
S = json.loads((ART / "summary.json").read_text())


def canvas():
    fig, ax = plt.subplots(figsize=(16, 9))
    fig.patch.set_facecolor(SITE_PAPER)
    ax.set_facecolor(SITE_PAPER)
    ax.axis("off")
    return fig, ax


def save(fig, slug):
    fig.savefig(OUT / f"{slug}.svg", bbox_inches="tight", pad_inches=0.6, facecolor=fig.get_facecolor())
    fig.savefig(OUT / f"{slug}.png", dpi=80, bbox_inches="tight", pad_inches=0.6, facecolor=fig.get_facecolor())
    plt.close(fig)


def fisher_atlas() -> None:
    """Rank correlation with the task's Fisher against the number of texts (1 to 64, logarithmic): the exact Fisher of
    the texts and the generic Fisher in grey, the atlas from the small model in light violet, the atlas in violet."""
    d = S["fidelity_size"]
    sizes = sorted(int(m) for m in d["exact"])
    fig, ax = canvas()
    ax.plot(sizes, [d["generic"][0]] * len(sizes), color=OTHER, lw=5, solid_capstyle="round")
    for key, color, lw in (("exact", OTHER, 5), ("fwd_small", BRAND_LIGHT, 6), ("fwd", BRAND, 9)):
        ax.plot(sizes, [d[key][str(m)][0] for m in sizes], color=color, lw=lw, marker="o", ms=lw * 2.2, solid_capstyle="round")
    ax.set_xscale("log", base=2)
    save(fig, "fisher-atlas")


def fisher_from_a_small_model() -> None:
    """Rank correlation with the exact Fisher inside each of the 36 layers of the large model: a second exact Fisher
    and the generic Fisher in grey, the estimate from the small model in violet."""
    d = S["fidelity_layers"]
    x = range(1, len(d["fwd_small"]) + 1)
    fig, ax = canvas()
    for key, color, lw in (("generic", OTHER, 5), ("sibling", OTHER, 5), ("fwd_small", BRAND, 9)):
        ax.plot(x, d[key], color=color, lw=lw, solid_capstyle="round")
    save(fig, "fisher-from-a-small-model")


if __name__ == "__main__":
    fisher_atlas()
    fisher_from_a_small_model()
    print("wrote the covers of fisher-atlas and fisher-from-a-small-model")
