#!/usr/bin/env python3
"""Generate assets/preview.png from a real CLI JSON report.

Usage:
    node src/cli.js scan --input examples/target.fasta \
        --background examples/background.fasta \
        --format json --output examples/report.json
    python3 tools/make_preview.py [examples/report.json] [assets/preview.png]

Left panel: heuristic score of the top 10 ranked guides, coloured by their
worst off-target risk in the supplied background (green = none/low,
amber = medium, red = high). Right panel: GC content vs score for every
candidate guide, with the classic 40-60% GC window shaded. All numbers come
from the JSON report, so the figure always matches the verified CLI run.
"""

import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
REPORT_PATH = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "examples" / "report.json"
OUTPUT_PATH = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "assets" / "preview.png"


def risk_colour(max_risk):
    if max_risk >= 70:
        return "#c0392b"  # high off-target risk
    if max_risk >= 40:
        return "#e67e22"  # medium
    return "#1e8449"  # none / low


def main():
    if not REPORT_PATH.exists():
        sys.exit(
            f"report not found: {REPORT_PATH}\n"
            "Generate it first:\n"
            "  node src/cli.js scan --input examples/target.fasta "
            "--background examples/background.fasta "
            "--format json --output examples/report.json"
        )
    report = json.loads(REPORT_PATH.read_text())
    guides = report["guides"]
    top = guides[:10]

    fig, (ax_bar, ax_scatter) = plt.subplots(1, 2, figsize=(12, 4.8))

    # --- Left: ranked scores, coloured by worst off-target risk -----------
    labels = [f"#{g['rank']} {g['spacer'][:10]}…" for g in reversed(top)]
    scores = [g["score"] for g in reversed(top)]
    colours = [risk_colour(g.get("maxOffTargetRisk", 0)) for g in reversed(top)]
    bars = ax_bar.barh(labels, scores, color=colours, edgecolor="white")
    for bar, guide in zip(bars, reversed(top)):
        ax_bar.text(
            bar.get_width() + 1,
            bar.get_y() + bar.get_height() / 2,
            f"{guide['score']}  (off-targets: {guide.get('offTargetCount', 0)}, "
            f"max risk {guide.get('maxOffTargetRisk', 0)})",
            va="center",
            fontsize=8,
        )
    ax_bar.set_xlim(0, 118)
    ax_bar.set_xlabel("Heuristic guide score (0-100, educational)")
    ax_bar.set_title("Top 10 guides by score\n(bar colour = worst off-target risk)", fontsize=10)
    ax_bar.tick_params(labelsize=8)
    ax_bar.grid(axis="x", alpha=0.25)
    ax_bar.set_axisbelow(True)

    # --- Right: GC content vs score for every candidate -------------------
    ax_scatter.axvspan(40, 60, color="#1e8449", alpha=0.12, label="40-60% GC window")
    ax_scatter.scatter(
        [g["gcContent"] * 100 for g in guides],
        [g["score"] for g in guides],
        c=[risk_colour(g.get("maxOffTargetRisk", 0)) for g in guides],
        edgecolors="white",
        s=70,
        zorder=3,
    )
    best = guides[0]
    ax_scatter.annotate(
        f"#1 score {best['score']}, GC {best['gcContent'] * 100:.0f}%",
        (best["gcContent"] * 100, best["score"]),
        textcoords="offset points",
        xytext=(14, -18),
        fontsize=8,
        arrowprops={"arrowstyle": "->", "lw": 0.8},
    )
    ax_scatter.set_xlim(-5, 105)
    ax_scatter.set_ylim(20, 82)
    ax_scatter.set_xlabel("GC content (%)")
    ax_scatter.set_ylabel("Heuristic guide score")
    ax_scatter.set_title(f"All {len(guides)} candidate guides: GC vs score", fontsize=10)
    ax_scatter.tick_params(labelsize=8)
    ax_scatter.grid(alpha=0.25)
    ax_scatter.set_axisbelow(True)
    ax_scatter.legend(fontsize=8, loc="lower left")

    fig.suptitle(
        "CRISPR guide RNA scorer — example scan of examples/target.fasta "
        f"({report['summary']['totalGuides']} guides, synthetic sequence)",
        fontsize=11,
        fontweight="bold",
    )
    fig.tight_layout(rect=(0, 0, 1, 0.94))
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUTPUT_PATH, dpi=150)
    print(f"wrote {OUTPUT_PATH} from {REPORT_PATH} ({len(guides)} guides)")


if __name__ == "__main__":
    main()
