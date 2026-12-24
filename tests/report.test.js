'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseFasta } = require('../src/fasta');
const { scanRecords } = require('../src/index');
const {
  formatGuideTable,
  formatGuideTsv,
  formatOffTargetTable,
  buildJsonReport,
} = require('../src/report');

const EXAMPLES = path.join(__dirname, '..', 'examples');
const target = parseFasta(fs.readFileSync(path.join(EXAMPLES, 'target.fasta'), 'utf8'));
const background = parseFasta(fs.readFileSync(path.join(EXAMPLES, 'background.fasta'), 'utf8'));

test('scanRecords over the bundled example finds 13 guides, top score 74', () => {
  const guides = scanRecords(target, { backgroundRecords: background });
  assert.equal(guides.length, 13);
  assert.equal(guides[0].spacer, 'GACATCGTACCTGAAGTACG');
  assert.equal(guides[0].score, 74);
  assert.equal(guides[0].recordId, 'synthetic_target_1');
  // Exact self-hit excluded, planted near-matches remain: 6 candidates.
  assert.equal(guides[0].offTargetCount, 6);
  assert.equal(guides[0].maxOffTargetRisk, 90);
  // Rank 2 trades 3 points of score for a clean background.
  assert.equal(guides[1].spacer, 'GAGTCCGAGCAGAAGAAGAA');
  assert.equal(guides[1].score, 71);
  assert.equal(guides[1].offTargetCount, 0);
});

test('scanRecords honours --top style slicing after ranking', () => {
  const guides = scanRecords(target, { top: 3 });
  assert.equal(guides.length, 3);
  assert.deepEqual(guides.map((g) => g.rank), [1, 2, 3]);
});

test('table and TSV reports contain the ranked spacers', () => {
  const guides = scanRecords(target, { backgroundRecords: background, top: 2 });
  const table = formatGuideTable(guides);
  assert.match(table, /GACATCGTACCTGAAGTACG/);
  assert.match(table, /6 \(max risk 90\)/);
  const tsvLines = formatGuideTsv(guides).split('\n');
  assert.equal(tsvLines.length, 3); // header + 2 guides
  assert.match(tsvLines[0], /^rank\trecord\tstrand/);
  assert.match(tsvLines[1], /GACATCGTACCTGAAGTACG\tAGG\t0\.5\t74/);
});

test('JSON report carries summary and guides', () => {
  const guides = scanRecords(target, { backgroundRecords: background });
  const report = buildJsonReport({
    records: target,
    guides,
    backgroundRecords: background,
    maxMismatches: 3,
  });
  assert.equal(report.summary.totalGuides, 13);
  assert.equal(report.summary.topGuide, 'GACATCGTACCTGAAGTACG');
  assert.equal(report.summary.topScore, 74);
  assert.equal(report.guides.length, 13);
  assert.match(report.note, /not a validated efficacy predictor/);
});

test('off-target table handles the empty case', () => {
  assert.match(formatOffTargetTable('GACATCGTACCTGAAGTACG', []), /none found/);
});
