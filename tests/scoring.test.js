'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreGuide, rankGuides } = require('../src/scoring');

test('a well-formed guide scores high with an itemised breakdown', () => {
  const result = scoreGuide('GACATCGTACCTGAAGTACG');
  assert.equal(result.gcContent, 0.5);
  assert.equal(result.breakdown.gc, 20); // inside the 40-60% window
  assert.equal(result.breakdown.position, 12); // G at pos 1 and pos 20
  assert.equal(result.breakdown.polyT, 0);
  assert.equal(result.score, 74);
  const sum = Object.values(result.breakdown).reduce((a, b) => a + b, 0);
  assert.equal(sum, result.score);
});

test('extreme GC content loses the GC component', () => {
  assert.equal(scoreGuide('GCGCGCGCGCGCGCGCGCGC').breakdown.gc, 0);
  assert.equal(scoreGuide('ATATATATATATATATATAT').breakdown.gc, 0);
  assert.ok(scoreGuide('GCGCGCGCGCGCGCGCGCGC').score < 40);
});

test('poly-T terminator is penalised on top of the homopolymer penalty', () => {
  const result = scoreGuide('TTTTGCTAACGTAGCTAGCA');
  assert.equal(result.breakdown.polyT, -20);
  assert.equal(result.breakdown.homopolymer, -8);
  assert.equal(scoreGuide('ACGTTTGCTAACGTAGCTAG').breakdown.polyT, -5);
});

test('position 20 nucleotide preference: G > A > C > T', () => {
  const base = 'GACATCGTACCTGAAGTAC';
  const scores = ['G', 'A', 'C', 'T'].map((b) => scoreGuide(base + b).breakdown.position);
  assert.deepEqual(scores, [12, 7, 2, -1]); // includes +4 for G at position 1
});

test('homopolymer runs of 4 and 5+ are penalised', () => {
  assert.equal(scoreGuide('AAAACGTACGTACGTACGTA').breakdown.homopolymer, -8);
  assert.equal(scoreGuide('AAAAACGTACGTACGTACGT').breakdown.homopolymer, -15);
  assert.equal(scoreGuide('GACATCGTACCTGAAGTACG').breakdown.homopolymer, 0);
});

test('score is clamped to [0, 100] and length is enforced', () => {
  const worst = scoreGuide('TTTTTTTTTTTTTTTTTTTT');
  assert.ok(worst.score >= 0);
  assert.throws(() => scoreGuide('ACGT'), /exactly 20 nt/);
});

test('rankGuides sorts by score and assigns deterministic ranks', () => {
  const guides = [
    scoreGuide('ATATATATATATATATATAT'),
    scoreGuide('GACATCGTACCTGAAGTACG'),
    scoreGuide('GAGTCCGAGCAGAAGAAGAA'),
  ];
  const ranked = rankGuides(guides);
  assert.equal(ranked[0].spacer, 'GACATCGTACCTGAAGTACG');
  assert.deepEqual(ranked.map((g) => g.rank), [1, 2, 3]);
  assert.ok(ranked[0].score >= ranked[1].score && ranked[1].score >= ranked[2].score);
});
