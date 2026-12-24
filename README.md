# CRISPR Guide RNA Scorer

A zero-dependency Node.js tool that finds candidate SpCas9 guide RNAs in a
DNA sequence, scores and ranks them with a fully transparent heuristic, and
scans a background sequence for likely off-target sites. Give it a FASTA
file; it returns every 20-nt spacer next to an NGG PAM on both strands, an
itemised score breakdown for each guide (GC window, poly-T terminator,
homopolymers, position-specific nucleotide preferences, self-complementarity),
and a position-weighted off-target risk annotation — as a table, TSV, or JSON.

Built by [Muhammad Rivaldy Pratama](https://github.com/LlvallVeiz) (LlvallVeiz).

![preview](assets/preview.png)

*Preview generated from a real run: `tools/make_preview.py` reads the JSON
report produced by the CLI on the bundled synthetic example (13 candidate
guides). Bar colour = worst off-target risk in the supplied background.*

> **Honest scope:** the score is an educational heuristic assembled from
> published qualitative design guidelines. It is **not** a validated efficacy
> predictor like Rule Set 2 / Azimuth, and the off-target scan covers only
> the background sequence you supply — it is not a genome-wide search.
> See [docs/RESEARCH.md](docs/RESEARCH.md) for sources and limitations.

## Why this is interesting

The bundled example makes the central trade-off of guide design visible.
The top-scoring guide (`GACATCGTACCTGAAGTACG`, score **74**, 50% GC) carries
**6 off-target candidates** in the background, the worst at risk **90/100**
(a single PAM-distal mismatch, which Cas9 tolerates comparatively well).
The rank-2 guide (`GAGTCCGAGCAGAAGAAGAA`, score **71**) has **zero**
off-target candidates. Three points of score for a clean background is
usually the right trade — and a tool that only reported the score would
never show you that.

## Quick start

Requires Node.js >= 18. No dependencies to install.

```bash
# Ranked scan of the bundled synthetic example, with off-target annotation
node src/cli.js scan --input examples/target.fasta --background examples/background.fasta

# Machine-readable report (also feeds the preview figure)
node src/cli.js scan --input examples/target.fasta --background examples/background.fasta \
  --format json --output examples/report.json

# Score one spacer and see exactly where its points come from
node src/cli.js score --guide GACATCGTACCTGAAGTACG

# Off-target candidates for one guide against a background sequence
node src/cli.js offtarget --guide GACATCGTACCTGAAGTACG --background examples/background.fasta

# Everything, end to end
bash examples/run.sh

# Test suite (44 tests, node:test)
npm test
```

## Verified example output

Real output from the commands above on the bundled synthetic sequences
(277 bp target across 2 FASTA records, 254 bp background):

```
$ node src/cli.js scan --input examples/target.fasta --background examples/background.fasta
13 candidate guide(s) from 2 record(s), 277 bp total, off-targets vs supplied background

rank  record                strand  start   spacer (5'->3')         PAM   GC    score  off-targets
--------------------------------------------------------------------------------------------------
1     synthetic_target_1    +       0       GACATCGTACCTGAAGTACG    AGG   50%   74     6 (max risk 90)
2     synthetic_target_1    +       165     GAGTCCGAGCAGAAGAAGAA    AGG   50%   71     0 (max risk 0)
3     synthetic_target_1    -       201     GCTAACGGTTCAGCTAACGT    AGG   50%   66     0 (max risk 0)
4     synthetic_target_1    -       37      TCCAAGTCAGTCAGTCAGTC    AGG   50%   66     0 (max risk 0)
5     synthetic_target_1    +       33      ACCTGACTGACTGACTGACT    TGG   50%   63     0 (max risk 0)
6     synthetic_target_2    +       0       CGTACGTAGCTAGCTACGTA    TGG   50%   61     0 (max risk 0)
7     synthetic_target_2    -       36      GATCGTACGATCGATCGATC    CGG   50%   60     0 (max risk 0)
8     synthetic_target_1    -       12      TATATATATCCTCGTACTTC    AGG   30%   51     4 (max risk 80)
9     synthetic_target_1    -       172     ATATCCTTTCTTCTTCTGCT    CGG   35%   47     0 (max risk 0)
10    synthetic_target_2    +       14      TACGTATGGATATATATATC    CGG   25%   34     0 (max risk 0)
11    synthetic_target_1    +       66      GCGCGCGCGCGCGCGCGCGC    AGG   100%  32     0 (max risk 0)
12    synthetic_target_1    +       99      TTTTGCTAACGTAGCTAGCA    CGG   40%   31     0 (max risk 0)
13    synthetic_target_1    +       132     ATATATATATATATATATAT    AGG   0%    25     0 (max risk 0)
```

The off-target listing for
the top guide (exact self-hit included in this subcommand):

```
$ node src/cli.js offtarget --guide GACATCGTACCTGAAGTACG --background examples/background.fasta
record                strand  start   candidate spacer        PAM       mismatches    positions       risk
----------------------------------------------------------------------------------------------------------
synthetic_background  +       0       GACATCGTACCTGAAGTACG    AGG (NGG) 0             -               100 (high)
synthetic_background  +       33      AACATCGTACCTGAAGTACG    TGG (NGG) 1             1               90 (high)
synthetic_background  -       201     CACATCGTACCTGAAGTACG    AGG (NGG) 1             1               90 (high)
synthetic_background  +       99      GTCAACGTACCTGAAGTACG    AGG (NGG) 2             2,5             80 (high)
synthetic_background  +       66      GACATCGTACCTGAAGTACA    CGG (NGG) 1             20              65 (medium)
synthetic_background  +       132     GATATCGTACCTGAAGTACG    AAG (NAG) 1             3               45 (medium)
synthetic_background  +       165     GACATCGTACCTGAAATATA    AGG (NGG) 3             16,19,20        0 (low)
```

Note the asymmetry the risk model encodes: one PAM-distal mismatch
(position 1) keeps risk at 90, while one seed mismatch at position 20 drops
it to 65 and three seed mismatches drop it to 0 — PAM-proximal mismatches
disrupt Cas9 binding far more than distal ones (Hsu et al., 2013).

## How scoring works

Base 40 points, then itemised components (full table in
[docs/SCORING.md](docs/SCORING.md)):

- **GC content** — full +20 inside the classic 40–60% window, tapering
  outside it; plus up to +8 for moderate GC in the PAM-proximal seed
  (positions 11–20).
- **Position preferences** — G at position 20: +8; A: +3; C: −2; T: −5;
  G at position 1 (U6 transcription): +4.
- **Homopolymers** — run of 4: −8; run of 5+: −15.
- **Poly-T terminator** — `TTTT`: −20 (Pol-III terminator, stacks with the
  homopolymer penalty); `TTT`: −5.
- **Dinucleotides** — each `TT` step −2 (cap −6), each `GG` step +1 (cap +3).
- **Hairpin proxy** — longest self-complementary stretch of 4/5/6+ nt:
  −3/−6/−10.

Top guide breakdown: `40 + 20 (GC) + 8 (seed GC) + 12 (position) − 6 (hairpin) = 74`.

Off-target risk: `100 − Σ mismatch penalties` (positions 1–8: 10 each,
9–14: 20, 15–20: 35), halved for non-canonical NAG PAMs, over all
PAM-adjacent 20-mers within Hamming distance ≤ 3 in the background.

## CLI reference

```
node src/cli.js scan --input <target.fasta> [--background <bg.fasta>]
                     [--format table|tsv|json] [--top N]
                     [--max-mismatches 3] [--output <file>]
node src/cli.js score --guide <20nt spacer> [--format table|json]
node src/cli.js offtarget --guide <20nt spacer> --background <bg.fasta>
                          [--max-mismatches 3] [--format table|json]
```

- `scan` supports batch FASTA (multiple records) and plain-text sequences.
  Coordinates are 0-based half-open on the forward sequence; spacers are
  always printed in guide orientation (5'→3'), whichever strand they were
  found on. With `--background`, each guide is annotated with its off-target
  count and worst risk (exact self-hits excluded, since the background may
  contain the target locus).
- Ambiguous IUPAC bases (N, R, Y, …) are rejected with the offending
  position rather than guessed.

## Library use

```js
const { parseFasta, scanRecords, scoreGuide, scanOffTargets } = require('./src');

const records = parseFasta(fastaText);
const background = parseFasta(backgroundText);
const guides = scanRecords(records, { backgroundRecords: background, top: 5 });
console.log(guides[0].spacer, guides[0].score, guides[0].breakdown);
```

## Project layout

```
src/sequence.js    DNA primitives (rev-comp, GC, Hamming, self-complementarity)
src/fasta.js       FASTA / plain-text parsing, guide normalisation
src/pam.js         SpCas9 PAM discovery on both strands (NGG, optional NAG)
src/scoring.js     Transparent heuristic score + deterministic ranking
src/offtarget.js   Position-weighted off-target candidate scan
src/report.js      Table / TSV / JSON rendering
src/index.js       Public API (scanRecords orchestration)
src/cli.js         scan / score / offtarget subcommands
tests/             44 node:test tests (unit + integration + CLI end-to-end)
examples/          Synthetic target/background FASTA, run script, JSON report
tools/             make_preview.py — preview figure from the JSON report
docs/              RESEARCH.md (sources/limits), DESIGN.md, SCORING.md
assets/preview.png Figure generated from the verified example run
```

## Skills

- **Bioinformatics / genome editing:** CRISPR-Cas9 guide RNA (sgRNA) design,
  PAM site detection on both DNA strands, GC-content and seed-region
  analysis, off-target prediction concepts (seed vs PAM-distal mismatches,
  NGG/NAG PAMs), FASTA parsing
- **JavaScript / Node.js:** zero-dependency modular design, CLI development
  with subcommands, `node:test` unit/integration/end-to-end testing,
  deterministic ranking, JSON/TSV report generation
- **Data visualisation:** Python + Matplotlib figure generated from real
  program output (ranked bar chart + GC-vs-score scatter)
- **Scientific communication:** literature-grounded design rules with cited
  sources (Jinek 2012, Cong 2013, Hsu 2013, Doench 2014, Wang 2014) and
  explicitly stated model limitations

## Limitations

Educational heuristic, not a validated predictor (no Rule Set 2/Azimuth);
background scan is brute-force over the supplied sequence only (no genome
index, no DNA/RNA bulges, no CFD/MIT scores); SpCas9 NGG/NAG only; no
chromatin or repair-outcome modelling. Details in
[docs/RESEARCH.md](docs/RESEARCH.md).

## License

MIT — see [LICENSE](LICENSE).
