# Design

## Goals

- Zero runtime dependencies: plain Node.js (>= 18) standard library only, so
  the tool runs anywhere Node does and every line is auditable.
- Transparent scoring: no black box. Each guide carries an itemised
  `breakdown` whose components sum to its score.
- Deterministic output: identical input always yields identical ranking
  (ties broken by GC closeness to 50%, then alphabetically by spacer).
- Library + CLI: the same modules power `require('./src')` and
  `node src/cli.js`, and the test suite exercises both layers.

## Module map

| File | Responsibility |
| --- | --- |
| `src/sequence.js` | DNA primitives: reverse complement, GC content, homopolymer runs, motif counting, Hamming distance with positions, self-complementarity proxy, validation |
| `src/fasta.js` | FASTA / plain-text parsing (batch records, wrapped lines, CRLF), guide normalisation |
| `src/pam.js` | SpCas9 PAM site discovery on both strands (NGG; NAG on request) |
| `src/scoring.js` | Heuristic score components, clamping, deterministic ranking |
| `src/offtarget.js` | Background near-match scan, position-weighted risk, risk bands |
| `src/report.js` | Table / TSV / JSON report rendering |
| `src/index.js` | Public API; `scanRecords()` orchestrates find → score → rank → annotate |
| `src/cli.js` | `scan` / `score` / `offtarget` subcommands, flag parsing, exit codes |
| `tools/make_preview.py` | Matplotlib preview figure generated from the CLI JSON report |

## Data flow

```
FASTA text ──parseFasta──▶ records[]
records[]  ──findPamSites (both strands, NGG)──▶ sites[]
sites[]    ──scoreGuide──▶ guides[] with breakdown
guides[]   ──rankGuides──▶ ranked guides (rank 1 = best)
background ──scanOffTargets per guide (NGG+NAG, Hamming ≤ 3)──▶ annotation
ranked + annotation ──report──▶ table | TSV | JSON
JSON report ──tools/make_preview.py──▶ assets/preview.png
```

Coordinates are 0-based half-open `[start, end)` on the forward sequence and
cover the 20-nt protospacer only. `spacer`/`pam` are always reported in
guide orientation (5'→3' on the non-target strand), whichever strand the
site was found on — so a reverse-strand guide can be ordered/synthesised
exactly as printed.

## Key decisions

- **Reject ambiguous bases.** A spacer containing `N` is not a real guide;
  guessing would silently fabricate candidates. Parsing fails loudly with
  the offending position instead.
- **Exact self-hit handling differs by command.** During `scan`, the
  background may legitimately contain the target locus, so identical-spacer
  sites are excluded from a guide's off-target annotation. The standalone
  `offtarget` command includes them (risk 100) because there the user is
  asking "where else does this exact spacer occur?".
- **Brute-force background scan.** For clone/plasmid-sized backgrounds the
  O(guides × background PAM sites) scan is instant and obviously correct.
  A genome-scale index (FM-index/BWT) would be a different project; the
  limitation is stated in `docs/RESEARCH.md` rather than hidden.
- **Hand-set weights, documented.** Scoring weights come from qualitative
  published guidelines (see `docs/SCORING.md`), not from fitting data the
  project does not have. The README and JSON report both carry the
  "not a validated efficacy predictor" note.

## Testing

`npm test` runs the `node:test` suite (44 tests): unit tests per module,
an integration test over the bundled synthetic example with pinned verified
numbers (13 guides, top guide `GACATCGTACCTGAAGTACG`, score 74, 6 off-target
candidates at max risk 90), and end-to-end CLI tests via `child_process`
including error exit codes.
