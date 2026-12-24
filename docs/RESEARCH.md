# Research notes

## What this tool is — and is not

This project implements the *mechanics* of SpCas9 guide discovery (find
20-nt protospacers next to an NGG PAM, on both strands) plus a transparent,
rule-based heuristic score and a brute-force near-match off-target scan over
a sequence you supply.

**The heuristic score is educational. It is NOT a validated efficacy
predictor.** Real guide selection uses models trained on large experimental
datasets — e.g. Rule Set 2 / Azimuth and its successor tooling such as
CRISPick — and genome-wide off-target search against a reference genome with
mismatch/bulge-aware scoring (CFD, MIT specificity score, GUIDE-seq
validation, etc.). None of that is claimed here. The value of this code is
that every point of the score is itemised and every rule is inspectable,
which makes it useful for learning, teaching, and first-pass triage of a
short synthetic or cloned sequence — not for designing a real experiment on
its own.

## Biology the code encodes

- **SpCas9 + NGG PAM.** *Streptococcus pyogenes* Cas9 is guided by a 20-nt
  spacer and requires an NGG protospacer-adjacent motif immediately
  downstream on the non-target strand. The same site on the opposite strand
  reads CCN on the forward sequence, so both strands are scanned.
  (Jinek et al., 2012; Cong et al., 2013.)
- **GC window 40–60%.** Guides with moderate GC content tend to perform
  better; very low GC weakens target binding, very high GC can impede
  unwinding and increase off-target tolerance. This is one of the most
  consistently reported qualitative rules in guide-design studies.
  (Doench et al., 2014; Wang et al., 2014.)
- **Position-specific nucleotide preferences.** Large pooled screens found,
  among other signals, that a G at the PAM-proximal position 20 is favourable
  and a T there is not; a 5' G also helps U6 Pol-III transcription.
  (Doench et al., 2014.)
- **Poly-T terminator.** Four or more consecutive T's act as a Pol-III
  terminator, so a U6-expressed guide containing `TTTT` can be truncated.
  Penalised explicitly, on top of the generic homopolymer penalty.
- **Seed region and off-targets.** Mismatches in the PAM-proximal "seed"
  (roughly the 8–12 nt next to the PAM) disrupt Cas9 binding far more than
  PAM-distal mismatches. The off-target risk weights encode exactly that
  asymmetry: a single PAM-distal mismatch keeps risk at 90/100, a single
  deep-seed mismatch drops it to 65/100, and three seed mismatches drop it
  to 0. Non-canonical NAG PAMs are cleaved much less efficiently than NGG,
  so NAG candidates are down-weighted by half. (Hsu et al., 2013.)
- **Self-complementarity proxy.** A guide that can fold back on itself may
  load or function poorly. The code uses the longest reverse-complement
  repeat inside the spacer as a cheap proxy — it is not a secondary-structure
  prediction (no folding energies, no scaffold context).

## Known limitations

- No bulges (DNA/RNA indels) in the off-target scan — Hamming distance only.
- No genome index: the background is exactly the FASTA you pass in, scanned
  brute-force. That is fine for a plasmid/clone-sized sequence and hopeless
  for a whole genome; use a real genome-wide tool for that.
- Ambiguous IUPAC bases (N, R, Y, …) are rejected rather than guessed.
- Only SpCas9 NGG (plus NAG for off-targets). No Cas12a, SaCas9, base/prime
  editing windows, or nickase pairs.
- No chromatin, expression, repair-outcome (e.g. inDelphi-style) or
  frameshift modelling.
- Scoring weights are hand-set from qualitative guidelines, not fitted to
  data. Two guides within a few points of each other should be treated as
  effectively tied — as the bundled example shows, the rank-2 guide
  (score 71, zero off-target candidates) is arguably the better pick than
  rank 1 (score 74, six candidates, max risk 90).

## References

1. Jinek M, Chylinski K, Fonfara I, Hauer M, Doudna JA, Charpentier E.
   A programmable dual-RNA-guided DNA endonuclease in adaptive bacterial
   immunity. *Science*. 2012;337(6096):816–821.
   doi:10.1126/science.1225829
2. Cong L, Ran FA, Cox D, et al. Multiplex genome engineering using
   CRISPR/Cas systems. *Science*. 2013;339(6121):819–823.
   doi:10.1126/science.1231143
3. Hsu PD, Scott DA, Weinstein JA, et al. DNA targeting specificity of RNA-
   guided Cas9 nucleases. *Nature Biotechnology*. 2013;31(9):827–832.
   doi:10.1038/nbt.2647
4. Doench JG, Hartenian E, Graham DB, et al. Rational design of highly active
   sgRNAs for CRISPR-Cas9-mediated gene inactivation.
   *Nature Biotechnology*. 2014;32(12):1262–1267.
   doi:10.1038/nbt.3026
5. Wang T, Wei JJ, Sabatini DM, Lander ES. Genetic screens in human cells
   using the CRISPR-Cas9 system. *Science*. 2014;343(6166):80–84.
   doi:10.1126/science.1247005
