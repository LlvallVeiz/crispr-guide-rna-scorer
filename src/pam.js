'use strict';

/**
 * SpCas9 PAM site discovery on both strands.
 *
 * Canonical SpCas9 recognises a 20-nt protospacer immediately followed (on the
 * non-target strand, 5'->3') by an NGG PAM. On the opposite strand the same
 * site appears on the forward sequence as CCN followed by the reverse
 * complement of the spacer, so both orientations are scanned.
 *
 * Coordinates are 0-based half-open [start, end) on the forward sequence and
 * cover the 20-nt protospacer only (not the PAM).
 */

const { reverseComplement, assertValidDna } = require('./sequence');

const SPACER_LENGTH = 20;
const PAM_LENGTH = 3;

/** True for a canonical NGG PAM (any base, then GG). */
function isCanonicalPam(pam) {
  return pam.length === 3 && pam[1] === 'G' && pam[2] === 'G';
}

/** True for the weaker non-canonical NAG PAM, relevant for off-targets. */
function isNagPam(pam) {
  return pam.length === 3 && pam[1] === 'A' && pam[2] === 'G';
}

/**
 * Find every protospacer+PAM site in one sequence.
 *
 * @param {string} sequence uppercase DNA
 * @param {object} [options]
 * @param {boolean} [options.includeNag=false] also report NAG PAM sites
 *   (used by the off-target scanner; guide *design* uses canonical NGG only)
 * @returns {Array<{spacer:string, pam:string, pamType:string, strand:string,
 *   start:number, end:number}>}
 *   `spacer` and `pam` are always given in guide orientation (5'->3' on the
 *   non-target strand), regardless of which strand the site was found on.
 */
function findPamSites(sequence, options = {}) {
  const { includeNag = false } = options;
  assertValidDna(sequence, 'sequence');
  const sites = [];
  const n = sequence.length;
  const window = SPACER_LENGTH + PAM_LENGTH;
  if (n < window) return sites;

  const pamOk = (pam) => isCanonicalPam(pam) || (includeNag && isNagPam(pam));
  const pamType = (pam) => (isCanonicalPam(pam) ? 'NGG' : 'NAG');

  // Forward strand: [20 nt spacer][NGG]
  for (let i = 0; i + window <= n; i += 1) {
    const pam = sequence.slice(i + SPACER_LENGTH, i + window);
    if (!pamOk(pam)) continue;
    sites.push({
      spacer: sequence.slice(i, i + SPACER_LENGTH),
      pam,
      pamType: pamType(pam),
      strand: '+',
      start: i,
      end: i + SPACER_LENGTH,
    });
  }

  // Reverse strand: forward sequence reads [CCN][20 nt rev-comp spacer],
  // or [CTN][...] for an NAG PAM on the opposite strand.
  for (let j = 0; j + window <= n; j += 1) {
    const forwardPam = sequence.slice(j, j + PAM_LENGTH);
    const pam = reverseComplement(forwardPam);
    if (!pamOk(pam)) continue;
    const forwardSpacer = sequence.slice(j + PAM_LENGTH, j + window);
    sites.push({
      spacer: reverseComplement(forwardSpacer),
      pam,
      pamType: pamType(pam),
      strand: '-',
      start: j + PAM_LENGTH,
      end: j + window,
    });
  }

  sites.sort((a, b) => a.start - b.start || (a.strand < b.strand ? -1 : 1));
  return sites;
}

module.exports = { findPamSites, isCanonicalPam, isNagPam, SPACER_LENGTH, PAM_LENGTH };
