'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseFasta, normaliseGuide } = require('../src/fasta');

test('parses a single wrapped FASTA record', () => {
  const records = parseFasta('>gene1 some description\nACGTACGT\nACGT\n');
  assert.equal(records.length, 1);
  assert.equal(records[0].id, 'gene1');
  assert.equal(records[0].description, 'some description');
  assert.equal(records[0].sequence, 'ACGTACGTACGT');
});

test('parses batch FASTA with multiple records and CRLF', () => {
  const records = parseFasta('>a\r\nACGT\r\n>b\r\nTTTT\r\n');
  assert.deepEqual(records.map((r) => r.id), ['a', 'b']);
  assert.deepEqual(records.map((r) => r.sequence), ['ACGT', 'TTTT']);
});

test('lowercase and internal whitespace are normalised', () => {
  const [record] = parseFasta('>x\nacgt acgt\n');
  assert.equal(record.sequence, 'ACGTACGT');
});

test('bare sequence without a header becomes one record', () => {
  const [record] = parseFasta('ACGTACGTACGT');
  assert.equal(record.id, 'sequence');
  assert.equal(record.sequence, 'ACGTACGTACGT');
});

test('rejects empty input, header without sequence, and bad bases', () => {
  assert.throws(() => parseFasta('   '), /empty/);
  assert.throws(() => parseFasta('>lonely\n'), /has no sequence/);
  assert.throws(() => parseFasta('>x\nACNT\n'), /invalid base 'N'/);
  assert.throws(() => parseFasta('>\nACGT\n'), /missing an identifier/);
});

test('normaliseGuide enforces exactly 20 nt', () => {
  assert.equal(normaliseGuide(' gacatcgtacctgaagtacg '), 'GACATCGTACCTGAAGTACG');
  assert.throws(() => normaliseGuide('ACGT'), /exactly 20 nt, got 4/);
  assert.throws(() => normaliseGuide('GACATCGTACCTGAAGTACN'), /invalid base/);
});
