"""Cover for the research update "A Large Model's Fisher from a Small Model's Gradients".

A plain 16:9 matplotlib drawing of the update's own data, as for the KPSA updates; not built by build.py.

    ~/main/workspace/kpsa/.venv/bin/python scripts/covers/fisher_covers.py

Data: $WORKSPACE/fisher-atlas-internal/01_estimate_exploration/artifacts/language/update_set_size.json
(default WORKSPACE ~/main/workspace).
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from covers import BRAND, BRAND_LIGHT, OUT, plt  # noqa: E402

ART = Path(os.environ.get("WORKSPACE", Path.home() / "main/workspace")) / "fisher-atlas-internal/01_estimate_exploration/artifacts/language"
OTHER = "#C9C4D6"  # Fishers computed on other data
SITE_PAPER = "#F7F5F1"  # the site's panel colour


def fisher_from_a_small_model() -> None:
    """Error factor of the predicted perturbation costs against the set size (1 to 64 examples, both axes
    logarithmic): the three variants of the estimate in violet, the three Fishers computed on other data in grey."""
    d = json.loads((ART / "update_set_size.json").read_text())["by_size"]
    sizes = sorted(int(k) for k in d)
    fig, ax = plt.subplots(figsize=(16, 9))
    fig.patch.set_facecolor(SITE_PAPER)
    ax.set_facecolor(SITE_PAPER)
    series = [("Fisher of another task", OTHER, 5), ("Fisher of a sibling set", OTHER, 5), ("generic Fisher", OTHER, 5),
              ("large model, forward only", BRAND_LIGHT, 6), ("small model, forward only", BRAND_LIGHT, 6),
              ("small model, forward + backward", BRAND, 9)]
    for key, color, lw in series:
        ax.plot(sizes, [d[str(n)][key]["error_factor"] for n in sizes], color=color, lw=lw, marker="o", ms=lw * 2.2, solid_capstyle="round")
    ax.set_xscale("log", base=2)
    ax.set_yscale("log")
    ax.axis("off")
    fig.savefig(OUT / "fisher-from-a-small-model.svg", bbox_inches="tight", pad_inches=0.6, facecolor=fig.get_facecolor())
    fig.savefig(OUT / "fisher-from-a-small-model.png", dpi=80, bbox_inches="tight", pad_inches=0.6, facecolor=fig.get_facecolor())
    plt.close(fig)


if __name__ == "__main__":
    fisher_from_a_small_model()
    print("wrote fisher-from-a-small-model")
