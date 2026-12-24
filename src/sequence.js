'use strict';

/**
 * Low-level DNA sequence helpers.
 *
 * Everything in this project works on uppercase A/C/G/T strings. Ambiguous
 * IUPAC bases (N, R, Y, ...) are rejected at parse time rather than guessed,
 * because a guide spacer containing an ambiguous base is not a real guide.
 */

const COMPLEMENT = { A: 'T', C: 'G', G: 'C', T: 'A' };

/** Return true when every character of `seq` is A, C, G or T. */
function isValidDna(seq) {
  return typeof seq === 'string' && /^[ACGT]*$/.test(seq);
}

/**
 * Validate a DNA string, throwing a descriptive error on the first bad base.
 * @param {string} seq uppercase candidate sequence
 * @param {string} label human-readable name used in the error message
 * @returns {string} the validated sequence
 */
function assertValidDna(seq, label = 'sequence') {
  if (typeof seq !== 'string' || seq.length === 0) {
    throw new Error(`${label} must be a non-empty DNA string`);
  }
  for (let i = 0; i < seq.length; i += 1) {
    if (!COMPLEMENT[seq[i]]) {
      throw new Error(
        `${label} contains invalid base '${seq[i]}' at position ${i + 1} (only A, C, G, T are supported)`,
      );
    }
  }
  return seq;
}

/** Reverse complement of a DNA string (the opposite strand, 5'->3'). */
function reverseComplement(seq) {
  assertValidDna(seq, 'sequence');
  let out = '';
  for (let i = seq.length - 1; i >= 0; i -= 1) out += COMPLEMENT[seq[i]];
  return out;
}

/** Fraction of G+C bases, in [0, 1]. Returns 0 for an empty string. */
function gcContent(seq) {
  if (!seq || seq.length === 0) return 0;
  let gc = 0;
  for (const base of seq) if (base === 'G' || base === 'C') gc += 1;
  return gc / seq.length;
}

/** Length of the longest run of one repeated base (e.g. AAAAT -> 4). */
function longestHomopolymer(seq) {
  let best = 0;
  let run = 0;
  let prev = '';
  for (const base of seq) {
    run = base === prev ? run + 1 : 1;
    prev = base;
    if (run > best) best = run;
  }
  return best;
}

/** Count (possibly overlapping) occurrences of a short motif. */
function countMotif(seq, motif) {
  let count = 0;
  for (let i = 0; i + motif.length <= seq.length; i += 1) {
    if (seq.startsWith(motif, i)) count += 1;
  }
  return count;
}

/**
 * Hamming distance between two equal-length strings.
 * Returns the list of 1-based mismatch positions as well, because *where* a
 * mismatch sits (seed vs PAM-distal) matters for off-target risk.
 */
function hamming(a, b) {
  if (a.length !== b.length) {
    throw new Error(`hamming distance needs equal lengths, got ${a.length} and ${b.length}`);
  }
  const positions = [];
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) positions.push(i + 1); // 1-based, position 1 = PAM-distal
  }
  return { distance: positions.length, positions };
}

/**
 * Self-complementarity proxy: the longest k-mer of the spacer whose reverse
 * complement also occurs somewhere else in the spacer. A long match suggests
 * the guide RNA could fold back on itself (hairpin), which can interfere with
 * Cas9 loading. This is a cheap proxy, not a secondary-structure prediction.
 *
 * @returns {{length:number, kmer:(string|null)}} longest match found
 */
function longestSelfComplement(seq) {
  const n = seq.length;
  for (let k = Math.min(10, n); k >= 4; k -= 1) {
    for (let i = 0; i + k <= n; i += 1) {
      const kmer = seq.slice(i, i + k);
      const rc = reverseComplement(kmer);
      // Look for the reverse complement at a non-overlapping offset.
      for (let j = 0; j + k <= n; j += 1) {
        if (Math.abs(j - i) < k) continue;
        if (seq.startsWith(rc, j)) return { length: k, kmer };
      }
    }
  }
  return { length: 0, kmer: null };
}

module.exports = {
  isValidDna,
  assertValidDna,
  reverseComplement,
  gcContent,
  longestHomopolymer,
  countMotif,
  hamming,
  longestSelfComplement,
};
