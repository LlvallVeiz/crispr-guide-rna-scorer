'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'src', 'cli.js');
const TARGET = path.join(ROOT, 'examples', 'target.fasta');
const BACKGROUND = path.join(ROOT, 'examples', 'background.fasta');

function runCli(...args) {
  return execFileSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
}

test('scan prints a ranked table for the example target', () => {
  const out = runCli('scan', '--input', TARGET, '--background', BACKGROUND);
  assert.match(out, /13 candidate guide\(s\) from 2 record\(s\), 277 bp total/);
  assert.match(out, /GACATCGTACCTGAAGTACG/);
});

test('scan --format json emits parseable JSON with the verified top guide', () => {
  const report = JSON.parse(runCli('scan', '--input', TARGET, '--background', BACKGROUND, '--format', 'json'));
  assert.equal(report.summary.totalGuides, 13);
  assert.equal(report.summary.topGuide, 'GACATCGTACCTGAAGTACG');
  assert.equal(report.summary.topScore, 74);
  assert.equal(report.guides[0].offTargetCount, 6);
});

test('scan --format tsv and --top work together', () => {
  const lines = runCli('scan', '--input', TARGET, '--format', 'tsv', '--top', '2')
    .trim()
    .split('\n');
  assert.equal(lines.length, 3);
});

test('score subcommand itemises the breakdown', () => {
  const out = runCli('score', '--guide', 'GACATCGTACCTGAAGTACG');
  assert.match(out, /score\s+74 \/ 100/);
  assert.match(out, /hairpin\s+-6/);
  const json = JSON.parse(runCli('score', '--guide', 'TTTTGCTAACGTAGCTAGCA', '--format', 'json'));
  assert.equal(json.breakdown.polyT, -20);
});

test('offtarget subcommand finds the planted candidates including exact', () => {
  const out = runCli('offtarget', '--guide', 'GACATCGTACCTGAAGTACG', '--background', BACKGROUND);
  assert.match(out, /100 \(high\)/);
  assert.match(out, /90 \(high\)/);
  assert.match(out, /65 \(medium\)/);
  assert.match(out, /45 \(medium\)/);
  const json = JSON.parse(
    runCli('offtarget', '--guide', 'GACATCGTACCTGAAGTACG', '--background', BACKGROUND, '--format', 'json'),
  );
  assert.equal(json.candidates.length, 7);
});

test('invalid usage exits non-zero with an error on stderr', () => {
  assert.throws(
    () => runCli('score', '--guide', 'ACGT'),
    (err) => err.status === 1 && /exactly 20 nt/.test(err.stderr.toString()),
  );
  assert.throws(
    () => runCli('scan', '--input', path.join(ROOT, 'examples', 'missing.fasta')),
    (err) => err.status === 1 && /cannot read/.test(err.stderr.toString()),
  );
  assert.throws(
    () => runCli('frobnicate'),
    (err) => err.status === 1 && /unknown command/.test(err.stderr.toString()),
  );
});

test('--help prints usage', () => {
  assert.match(runCli('--help'), /scan\s+Find every NGG-adjacent/);
});
