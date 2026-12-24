'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  reverseComplement,
  gcContent,
  longestHomopolymer,
  countMotif,
  hamming,
  longestSelfComplement,
  assertValidDna,
} = require('../src/sequence');

test('reverseComplement complements and reverses', () => {
  assert.equal(reverseComplement('GACATCGTACCTGAAGTACG'), 'CGTACTTCAGGTACGATGTC');
  assert.equal(reverseComplement('AAAA'), 'TTTT');
  assert.equal(reverseComplement(reverseComplement('ACGTACGT')), 'ACGTACGT');
});

test('gcContent returns a fraction', () => {
  assert.equal(gcContent('GACATCGTACCTGAAGTACG'), 0.5);
  assert.equal(gcContent('ATAT'), 0);
  assert.equal(gcContent('GCGC'), 1);
  assert.equal(gcContent(''), 0);
});

test('longestHomopolymer finds the longest run', () => {
  assert.equal(longestHomopolymer('ACGTACGT'), 1);
  assert.equal(longestHomopolymer('AAAACGT'), 4);
  assert.equal(longestHomopolymer('ACGTTTTT'), 5);
});

test('countMotif counts overlapping occurrences', () => {
  assert.equal(countMotif('TTTT', 'TT'), 3);
  assert.equal(countMotif('ACGT', 'GG'), 0);
});

test('hamming reports distance and 1-based positions', () => {
  assert.deepEqual(hamming('ACGT', 'ACGT'), { distance: 0, positions: [] });
  assert.deepEqual(hamming('ACGT', 'TCGA'), { distance: 2, positions: [1, 4] });
  assert.throws(() => hamming('ACG', 'ACGT'), /equal lengths/);
});

test('longestSelfComplement detects a reverse-complement repeat', () => {
  // GACATC ... GATGTC are reverse complements of each other.
  const result = longestSelfComplement('GACATCGTACCTGAAGTACG');
  assert.equal(result.length, 5);
  assert.equal(longestSelfComplement('AAAAAAAAAAAAAAAAAAAA').length, 0);
});

test('assertValidDna rejects ambiguous bases with position info', () => {
  assert.throws(() => assertValidDna('ACNT'), /invalid base 'N' at position 3/);
  assert.throws(() => assertValidDna(''), /non-empty/);
});
