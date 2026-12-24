'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scanOffTargets, riskScore, riskBand, mismatchPenalty } = require('../src/offtarget');
const { parseFasta } = require('../src/fasta');

const GUIDE = 'GACATCGTACCTGAAGTACG';
const FILLER = 'ATATATATAT';

function background(...cassettes) {
  return parseFasta(`>bg\n${cassettes.join(FILLER)}\n`);
}

test('mismatch penalty grows towards the PAM-proximal seed', () => {
  assert.equal(mismatchPenalty(1), 10); // PAM-distal
  assert.equal(mismatchPenalty(10), 20); // middle
  assert.equal(mismatchPenalty(20), 35); // deep seed
});

test('riskScore: distal mismatch stays high risk, seed mismatch drops it', () => {
  assert.equal(riskScore([], 'NGG'), 100);
  assert.equal(riskScore([1], 'NGG'), 90);
  assert.equal(riskScore([20], 'NGG'), 65);
  assert.equal(riskScore([16, 19, 20], 'NGG'), 0);
  assert.equal(riskScore([1], 'NAG'), 45); // NAG PAM halves the risk
  assert.equal(riskBand(90), 'high');
  assert.equal(riskBand(65), 'medium');
  assert.equal(riskBand(0), 'low');
});

test('scan finds exact, distal, seed and NAG candidates sorted by risk', () => {
  const records = background(
    `${GUIDE}AGG`, // exact
    'AACATCGTACCTGAAGTACGTGG', // 1 distal mismatch (pos 1)
    'GACATCGTACCTGAAGTACACGG', // 1 seed mismatch (pos 20)
    'GATATCGTACCTGAAGTACGAAG', // 1 distal mismatch, NAG PAM
    'ATATATATATATATATATATAGG', // unrelated, beyond budget
  );
  const candidates = scanOffTargets(GUIDE, records);
  assert.equal(candidates.length, 4);
  assert.deepEqual(candidates.map((c) => c.risk), [100, 90, 65, 45]);
  assert.deepEqual(candidates[1].mismatchPositions, [1]);
  assert.deepEqual(candidates[2].mismatchPositions, [20]);
  assert.equal(candidates[3].pamType, 'NAG');
});

test('includeExact=false drops the intended site itself', () => {
  const records = background(`${GUIDE}AGG`, 'AACATCGTACCTGAAGTACGTGG');
  const candidates = scanOffTargets(GUIDE, records, { includeExact: false });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].mismatches, 1);
});

test('maxMismatches budget is respected and validated', () => {
  const records = background('GTCAACGTACCTGAAGTACGAGG'); // 2 mismatches (pos 2, 5)
  assert.equal(scanOffTargets(GUIDE, records, { maxMismatches: 1 }).length, 0);
  assert.equal(scanOffTargets(GUIDE, records, { maxMismatches: 2 }).length, 1);
  assert.throws(() => scanOffTargets(GUIDE, records, { maxMismatches: 21 }), /maxMismatches/);
});

test('reverse-strand near-matches are found in guide orientation', () => {
  // Forward strand: CCT + revcomp(CACATCGTACCTGAAGTACG) = 1 distal mismatch.
  const records = background('CCTCGTACTTCAGGTACGATGTG');
  const candidates = scanOffTargets(GUIDE, records);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].strand, '-');
  assert.equal(candidates[0].candidateSpacer, 'CACATCGTACCTGAAGTACG');
  assert.equal(candidates[0].risk, 90);
});
