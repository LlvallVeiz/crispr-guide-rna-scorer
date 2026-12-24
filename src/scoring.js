'use strict';

/**
 * Transparent heuristic guide scoring.
 *
 * IMPORTANT: this is an educational, rule-based score assembled from
 * well-known qualitative design guidelines (GC window, poly-T terminator,
 * PAM-proximal nucleotide preferences, homopolymers, self-complementarity).
 * It is NOT a validated efficacy predictor and is not comparable to trained
 * models such as Rule Set 2 / Azimuth (Doench et al., 2016) or CRISPick.
 * Every point is itemised in `breakdown` so a user can see exactly why a
 * guide ranked where it did. See docs/RESEARCH.md and docs/SCORING.md.
 *
 * Position numbering: position 1 is the PAM-distal 5' end of the spacer,
 * position 20 is PAM-proximal (adjacent to the NGG).
 */

const {
  gcContent,
  longestHomopolymer,
  countMotif,
  longestSelfComplement,
  assertValidDna,
} = require('./sequence');

const BASE_SCORE = 40;

/** GC component: full marks inside the classic 40-60% window, tapering out. */
function gcComponent(spacer) {
  const gc = gcContent(spacer);
  if (gc >= 0.4 && gc <= 0.6) return 20;
  const distance = gc < 0.4 ? 0.4 - gc : gc - 0.6;
  return Math.max(0, Math.round(20 - distance * 100));
}

/** PAM-proximal seed (positions 11-20) GC: moderate GC favours R-loop growth. */
function seedGcComponent(spacer) {
  const seedGc = gcContent(spacer.slice(10));
  if (seedGc >= 0.4 && seedGc <= 0.7) return 8;
  if (seedGc >= 0.3 && seedGc <= 0.8) return 4;
  return 0;
}

/**
 * Position-specific nucleotide preferences (qualitative, after Doench 2014):
 *  - G at position 20 (PAM-proximal) is favourable, T there is not.
 *  - G at position 1 helps U6 Pol-III transcription initiation.
 */
function positionComponent(spacer) {
  let points = 0;
  const pos20 = spacer[19];
  if (pos20 === 'G') points += 8;
  else if (pos20 === 'A') points += 3;
  else if (pos20 === 'C') points -= 2;
  else if (pos20 === 'T') points -= 5;
  if (spacer[0] === 'G') points += 4;
  return points;
}

/** Long homopolymer runs hurt synthesis / sequencing and guide activity. */
function homopolymerComponent(spacer) {
  const run = longestHomopolymer(spacer);
  if (run >= 5) return -15;
  if (run === 4) return -8;
  return 0;
}

/**
 * Poly-T: TTTT is a Pol-III terminator, so a U6-expressed guide containing it
 * can be truncated. Penalised on top of the generic homopolymer penalty.
 */
function polyTComponent(spacer) {
  if (spacer.includes('TTTT')) return -20;
  if (spacer.includes('TTT')) return -5;
  return 0;
}

/** Dinucleotide nudges: TT steps are mildly unfavourable, GG mildly good. */
function dinucleotideComponent(spacer) {
  const tt = Math.max(-6, -2 * countMotif(spacer, 'TT'));
  const gg = Math.min(3, countMotif(spacer, 'GG'));
  return tt + gg;
}

/** Hairpin proxy from the longest self-complementary stretch. */
function hairpinComponent(spacer) {
  const { length } = longestSelfComplement(spacer);
  if (length >= 6) return -10;
  if (length === 5) return -6;
  if (length === 4) return -3;
  return 0;
}

/**
 * Score one 20-nt spacer.
 * @returns {{spacer:string, score:number, gcContent:number,
 *   longestHomopolymer:number, selfComplement:number, breakdown:object}}
 *   `score` is clamped to [0, 100]; `breakdown` values sum (with `base`)
 *   to the unclamped total.
 */
function scoreGuide(spacer) {
  assertValidDna(spacer, 'guide');
  if (spacer.length !== 20) {
    throw new Error(`guide spacer must be exactly 20 nt, got ${spacer.length} nt`);
  }
  const breakdown = {
    base: BASE_SCORE,
    gc: gcComponent(spacer),
    seedGc: seedGcComponent(spacer),
    position: positionComponent(spacer),
    homopolymer: homopolymerComponent(spacer),
    polyT: polyTComponent(spacer),
    dinucleotide: dinucleotideComponent(spacer),
    hairpin: hairpinComponent(spacer),
  };
  const raw = Object.values(breakdown).reduce((sum, v) => sum + v, 0);
  return {
    spacer,
    score: Math.max(0, Math.min(100, raw)),
    gcContent: Number(gcContent(spacer).toFixed(4)),
    longestHomopolymer: longestHomopolymer(spacer),
    selfComplement: longestSelfComplement(spacer).length,
    breakdown,
  };
}

/**
 * Rank scored guides: score descending, then GC closest to 50%, then spacer
 * alphabetically so ties are deterministic across runs.
 */
function rankGuides(guides) {
  const sorted = [...guides].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const gcDiff = Math.abs(a.gcContent - 0.5) - Math.abs(b.gcContent - 0.5);
    if (gcDiff !== 0) return gcDiff;
    return a.spacer < b.spacer ? -1 : a.spacer > b.spacer ? 1 : 0;
  });
  sorted.forEach((guide, i) => {
    guide.rank = i + 1;
  });
  return sorted;
}

module.exports = { scoreGuide, rankGuides, BASE_SCORE };
