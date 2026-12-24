'use strict';

/**
 * FASTA / plain-text sequence parsing.
 *
 * Accepts standard FASTA (one or many records, wrapped lines, CRLF) and, as a
 * convenience for quick CLI use, a bare DNA string with no header line.
 */

const { assertValidDna } = require('./sequence');

/**
 * Parse FASTA text into records.
 *
 * @param {string} text raw file contents
 * @returns {Array<{id:string, description:string, sequence:string}>}
 *   Sequences are uppercase with all whitespace removed.
 * @throws on empty input, a header with no sequence, or invalid bases.
 */
function parseFasta(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('input is empty: expected FASTA text or a DNA sequence');
  }

  const lines = text.split(/\r?\n/);
  const records = [];
  let current = null;

  const flush = () => {
    if (!current) return;
    if (current.sequence.length === 0) {
      throw new Error(`FASTA record '${current.id}' has no sequence`);
    }
    assertValidDna(current.sequence, `record '${current.id}'`);
    records.push(current);
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith(';')) continue; // blank / FASTA comment
    if (line.startsWith('>')) {
      flush();
      const header = line.slice(1).trim();
      if (header === '') throw new Error('FASTA header line is missing an identifier');
      const [id, ...rest] = header.split(/\s+/);
      current = { id, description: rest.join(' '), sequence: '' };
    } else {
      if (!current) {
        // Bare sequence with no header: treat the whole input as one record.
        current = { id: 'sequence', description: 'plain-text input', sequence: '' };
      }
      current.sequence += line.replace(/\s+/g, '').toUpperCase();
    }
  }
  flush();

  if (records.length === 0) throw new Error('no sequence records found in input');
  return records;
}

/** Normalise a user-supplied guide: strip whitespace, uppercase, validate. */
function normaliseGuide(raw) {
  if (typeof raw !== 'string') throw new Error('guide must be a string');
  const guide = raw.replace(/\s+/g, '').toUpperCase();
  assertValidDna(guide, 'guide');
  if (guide.length !== 20) {
    throw new Error(`guide spacer must be exactly 20 nt, got ${guide.length} nt`);
  }
  return guide;
}

module.exports = { parseFasta, normaliseGuide };
