# Scoring reference

Every guide starts at a base of **40 points**. Components below add or
subtract; the total is clamped to **[0, 100]**. Position 1 is the PAM-distal
5' end of the spacer, position 20 is PAM-proximal (next to the NGG).

This is a transparent educational heuristic assembled from qualitative
published guidelines — **not** a validated efficacy predictor like
Rule Set 2 / Azimuth. See `docs/RESEARCH.md` for sources and limitations.

## Components

| Component | Rule | Points |
| --- | --- | --- |
| `base` | starting point for every guide | +40 |
| `gc` | GC content inside 40–60% | +20 |
| | outside the window | tapers by 1 point per percentage point of distance, floor 0 (e.g. 30% or 70% GC → +10; 0% or 100% GC → 0) |
| `seedGc` | GC of positions 11–20 (seed) within 40–70% | +8 |
| | seed GC within 30–80% | +4 |
| | otherwise | 0 |
| `position` | G at position 20 | +8 |
| | A at position 20 | +3 |
| | C at position 20 | −2 |
| | T at position 20 | −5 |
| | G at position 1 (helps U6 transcription) | +4 |
| `homopolymer` | longest single-base run = 4 | −8 |
| | longest run ≥ 5 | −15 |
| `polyT` | contains `TTTT` (Pol-III terminator) | −20 |
| | contains `TTT` | −5 |
| `dinucleotide` | each `TT` step | −2 (cap −6) |
| | each `GG` step | +1 (cap +3) |
| `hairpin` | longest self-complementary stretch ≥ 6 nt | −10 |
| | 5 nt | −6 |
| | 4 nt | −3 |

`TTTT` intentionally stacks the poly-T and homopolymer penalties: it is
both a synthesis/sequencing nuisance and a transcription terminator.

## Worked example (verified run)

`GACATCGTACCTGAAGTACG` — the top guide of the bundled example:

```
base          +40
gc            +20   (50% GC, inside the window)
seedGc         +8   (seed positions 11-20 are 50% GC)
position      +12   (G at position 1 and G at position 20)
homopolymer    +0   (longest run 2 nt)
polyT          +0
dinucleotide   +0   (no TT, no GG steps)
hairpin        -6   (5-nt self-complementary stretch)
------------------
score          74 / 100
```

## Off-target risk (separate from the guide score)

For each background candidate within Hamming distance ≤ 3 of the spacer
(NGG or NAG PAM, both strands):

```
risk = 100 − Σ mismatch penalties        (then × 0.5 if the PAM is NAG)
mismatch penalty by position:  1–8 → 10   9–14 → 20   15–20 → 35
bands:  high ≥ 70   medium ≥ 40   low < 40
```

Rationale: PAM-proximal seed mismatches disrupt Cas9 binding far more than
PAM-distal ones (Hsu et al., 2013), so distal mismatches keep risk high.
Examples from the bundled background: 1 distal mismatch → risk 90 (high);
1 seed mismatch at position 20 → 65 (medium); 1 distal mismatch with an
NAG PAM → 45 (medium); 3 seed mismatches → 0 (low).
