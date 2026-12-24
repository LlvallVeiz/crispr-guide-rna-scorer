# Examples

Both sequences here are **synthetic** — designed base-by-base for this
project, not taken from any real gene or genome. They exist so every number
in the README, tests and preview figure can be reproduced exactly.

## `target.fasta` (277 bp, 2 records)

`synthetic_target_1` (221 bp) plants seven SpCas9 cassettes separated by
`ATATATATAT` filler, each exercising a different scoring rule:

| Planted spacer | PAM | What it demonstrates |
| --- | --- | --- |
| `GACATCGTACCTGAAGTACG` | AGG | Well-formed guide: 50% GC, G at positions 1 and 20 → rank 1, score 74 |
| `ACCTGACTGACTGACTGACT` | TGG | T at position 20 (unfavourable) |
| `GCGCGCGCGCGCGCGCGCGC` | AGG | 100% GC → loses the whole GC component |
| `TTTTGCTAACGTAGCTAGCA` | CGG | Poly-T Pol-III terminator penalty |
| `ATATATATATATATATATAT` | AGG | 0% GC |
| `GAGTCCGAGCAGAAGAAGAA` | AGG | Strong runner-up (score 71) with a clean background |
| `GCTAACGGTTCAGCTAACGT` | AGG (reverse strand) | Found via the `CCN` reverse-strand pattern |

`synthetic_target_2` (56 bp) adds one forward and one reverse cassette to
demonstrate batch FASTA mode. Junction windows between cassettes create a
few extra incidental candidates, so the scan reports **13 guides** in total.

## `background.fasta` (254 bp, 1 record)

Planted near-matches of the top guide `GACATCGTACCTGAAGTACG`, showing how
mismatch *position* drives the risk score:

| Candidate | Mismatches | PAM | Risk |
| --- | --- | --- | --- |
| identical spacer | 0 | AGG (NGG) | 100 (high) |
| `AACATCGTACCTGAAGTACG` | 1 at position 1 (PAM-distal) | TGG (NGG) | 90 (high) |
| `CACATCGTACCTGAAGTACG` (reverse strand) | 1 at position 1 | AGG (NGG) | 90 (high) |
| `GTCAACGTACCTGAAGTACG` | 2 at positions 2, 5 | AGG (NGG) | 80 (high) |
| `GACATCGTACCTGAAGTACA` | 1 at position 20 (seed) | CGG (NGG) | 65 (medium) |
| `GATATCGTACCTGAAGTACG` | 1 at position 3 | AAG (NAG) | 45 (medium) |
| `GACATCGTACCTGAAATATA` | 3 at positions 16, 19, 20 (seed) | AGG (NGG) | 0 (low) |
| `ATATATATATATATATATAT` | > 3 | AGG | not reported (over budget) |

Note the teaching point: the rank-1 guide by score carries 6 off-target
candidates (max risk 90, exact self-hit excluded during `scan`), while the
rank-2 guide scores only 3 points less and has none. Score alone should
never pick the guide.

## Run it

```bash
bash examples/run.sh
```

This prints the ranked table, writes `examples/report.json`, scores the top
guide, lists its off-target candidates, and regenerates
`assets/preview.png` from the JSON report.
