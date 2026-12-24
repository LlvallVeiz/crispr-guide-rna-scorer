'use strict';

/**
 * Simple off-target candidate scan.
 *
 * Every PAM-adjacent 20-mer in a user-supplied background sequence (both
 * strands, NGG and the weaker NAG PAM) is compared with the query spacer.
 * Candidates within a Hamming distance budget (default <= 3) are reported
 * with a position-weighted risk score.
 *
 * Biology encoded in the weights (Hsu et al., 2013): mismatches in the
 * PAM-proximal "seed" region (roughly positions 11-20) disrupt Cas9 binding
 * far more than PAM-distal mismatches. So a candidate whose only mismatch is
 * PAM-distal keeps a HIGH risk score, while seed mismatches pull risk down
 * steeply. NAG PAM sites are down-weighted because Cas9 cleaves them much
 * less efficiently than NGG sites.
 *
 * This is a brute-force scan of the sequence you provide. It is not a genome
 * search: no bulges/indels, no chromatin, no CFD/MIT score. See RESEARCH.md.
 */

const { findPamSites } = require('./pam');
const { hamming } = require('./sequence');
const { normaliseGuide } = require('./fasta');

/** Risk points removed by one mismatch at a 1-based spacer position. */
function mismatchPenalty(position) {
  if (position >= 15) return 35; // deep seed, PAM-proximal
  if (position >= 9) return 20; // middle / outer seed
  return 10; // PAM-distal: Cas9 tolerates these comparatively well
}

/**
 * Position-weighted risk in [0, 100] for one candidate site.
 * 100 = identical spacer next to a canonical NGG PAM.
 */
function riskScore(mismatchPositions, pamType) {
  let risk = 100;
  for (const position of mismatchPositions) risk -= mismatchPenalty(position);
  if (pamType === 'NAG') risk *= 0.5;
  return Math.max(0, Math.round(risk));
}

/** Coarse risk band for display: high >= 70, medium >= 40, else low. */
function riskBand(risk) {
  if (risk >= 70) return 'high';
  if (risk >= 40) return 'medium';
  return 'low';
}

/**
 * Scan background records for off-target candidates of one guide.
 *
 * @param {string} guide 20-nt spacer
 * @param {Array<{id:string, sequence:string}>} backgroundRecords parsed FASTA
 * @param {object} [options]
 * @param {number} [options.maxMismatches=3] Hamming distance budget
 * @param {boolean} [options.includeExact=true] keep identical-spacer sites
 *   (set false when the background contains the intended target itself)
 * @returns {Array<object>} candidates sorted by risk desc, mismatches asc
 */
function scanOffTargets(guide, backgroundRecords, options = {}) {
  const { maxMismatches = 3, includeExact = true } = options;
  const spacer = normaliseGuide(guide);
  if (!Number.isInteger(maxMismatches) || maxMismatches < 0 || maxMismatches > 20) {
    throw new Error(`maxMismatches must be an integer in [0, 20], got ${maxMismatches}`);
  }

  const candidates = [];
  for (const record of backgroundRecords) {
    for (const site of findPamSites(record.sequence, { includeNag: true })) {
      const { distance, positions } = hamming(spacer, site.spacer);
      if (distance > maxMismatches) continue;
      if (distance === 0 && !includeExact) continue;
      const risk = riskScore(positions, site.pamType);
      candidates.push({
        recordId: record.id,
        strand: site.strand,
        start: site.start,
        end: site.end,
        candidateSpacer: site.spacer,
        pam: site.pam,
        pamType: site.pamType,
        mismatches: distance,
        mismatchPositions: positions,
        risk,
        riskBand: riskBand(risk),
      });
    }
  }

  candidates.sort(
    (a, b) =>
      b.risk - a.risk ||
      a.mismatches - b.mismatches ||
      (a.candidateSpacer < b.candidateSpacer ? -1 : 1),
  );
  return candidates;
}

/** Compact summary used when annotating ranked guides with background risk. */
function summariseOffTargets(candidates) {
  return {
    offTargetCount: candidates.length,
    highRiskCount: candidates.filter((c) => c.riskBand === 'high').length,
    maxOffTargetRisk: candidates.length ? candidates[0].risk : 0,
  };
}

module.exports = { scanOffTargets, summariseOffTargets, riskScore, riskBand, mismatchPenalty };
