'use strict';

/**
 * Public library entry point.
 *
 * Typical use:
 *   const { parseFasta, scanRecords } = require('./src');
 *   const guides = scanRecords(parseFasta(fastaText));
 */

const { parseFasta, normaliseGuide } = require('./fasta');
const { findPamSites } = require('./pam');
const { scoreGuide, rankGuides } = require('./scoring');
const { scanOffTargets, summariseOffTargets } = require('./offtarget');
const sequence = require('./sequence');
const report = require('./report');

/**
 * Find, score and rank every canonical-NGG guide in the given records.
 *
 * @param {Array<{id:string, sequence:string}>} records parsed FASTA records
 * @param {object} [options]
 * @param {Array} [options.backgroundRecords] when given, each guide is
 *   annotated with offTargetCount / highRiskCount / maxOffTargetRisk and its
 *   candidate list (exact self-hits excluded, since the background may
 *   legitimately contain the target locus).
 * @param {number} [options.maxMismatches=3] off-target Hamming budget
 * @param {number} [options.top] keep only the best N guides after ranking
 * @returns {Array<object>} ranked guides (rank 1 = best heuristic score)
 */
function scanRecords(records, options = {}) {
  const { backgroundRecords = null, maxMismatches = 3, top = null } = options;
  const guides = [];

  for (const record of records) {
    for (const site of findPamSites(record.sequence)) {
      const scored = scoreGuide(site.spacer);
      guides.push({
        recordId: record.id,
        strand: site.strand,
        start: site.start,
        end: site.end,
        pam: site.pam,
        pamType: site.pamType,
        ...scored,
      });
    }
  }

  const ranked = rankGuides(guides);

  if (backgroundRecords) {
    for (const guide of ranked) {
      const candidates = scanOffTargets(guide.spacer, backgroundRecords, {
        maxMismatches,
        includeExact: false,
      });
      Object.assign(guide, summariseOffTargets(candidates), { offTargets: candidates });
    }
  }

  return top === null ? ranked : ranked.slice(0, top);
}

module.exports = {
  parseFasta,
  normaliseGuide,
  findPamSites,
  scoreGuide,
  rankGuides,
  scanOffTargets,
  summariseOffTargets,
  scanRecords,
  sequence,
  report,
};
