#!/usr/bin/env node
'use strict';

/**
 * Command-line interface.
 *
 *   node src/cli.js scan      --input target.fasta [--background bg.fasta]
 *                             [--format table|tsv|json] [--top N]
 *                             [--max-mismatches 3] [--output report.json]
 *   node src/cli.js score     --guide GACATCGTACCTGAAGTACG [--format json]
 *   node src/cli.js offtarget --guide <20nt> --background bg.fasta
 *                             [--max-mismatches 3] [--format table|json]
 *
 * Exit code 0 on success, 1 on any usage/input error (message on stderr).
 */

const fs = require('node:fs');
const { parseFasta, normaliseGuide } = require('./fasta');
const { scoreGuide } = require('./scoring');
const { scanOffTargets } = require('./offtarget');
const { scanRecords } = require('./index');
const {
  formatGuideTable,
  formatGuideTsv,
  formatOffTargetTable,
  buildJsonReport,
} = require('./report');

const USAGE = `crispr-guide-rna-scorer — heuristic SpCas9 guide finder/scorer (educational)

Usage:
  node src/cli.js scan --input <target.fasta> [--background <bg.fasta>]
                       [--format table|tsv|json] [--top N]
                       [--max-mismatches 3] [--output <file>]
  node src/cli.js score --guide <20nt spacer> [--format table|json]
  node src/cli.js offtarget --guide <20nt spacer> --background <bg.fasta>
                            [--max-mismatches 3] [--format table|json]
  node src/cli.js --help

scan       Find every NGG-adjacent 20-nt spacer on both strands of the input
           FASTA (batch: multiple records supported), score and rank them.
           With --background, annotate each guide with off-target candidates.
score      Score a single spacer and show the itemised breakdown.
offtarget  Scan a background FASTA for near-match sites (NGG/NAG PAM,
           Hamming distance <= --max-mismatches, position-weighted risk).

The score is a transparent heuristic for learning/design triage, NOT a
validated efficacy predictor. See docs/RESEARCH.md.`;

/** Minimal `--flag value` parser; boolean flags are not needed here. */
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) throw new Error(`unexpected argument '${token}'`);
    const key = token.slice(2);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`flag --${key} needs a value`);
    }
    args[key] = value;
    i += 1;
  }
  return args;
}

function readFastaFile(path, flagName) {
  if (!path) throw new Error(`missing required flag --${flagName} <file.fasta>`);
  let text;
  try {
    text = fs.readFileSync(path, 'utf8');
  } catch (err) {
    throw new Error(`cannot read --${flagName} file '${path}': ${err.message}`);
  }
  return parseFasta(text);
}

function parsePositiveInt(value, flagName) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`--${flagName} must be a positive integer, got '${value}'`);
  }
  return n;
}

function emit(text, outputPath) {
  if (outputPath) {
    fs.writeFileSync(outputPath, `${text}\n`);
    console.error(`wrote ${outputPath}`);
  } else {
    console.log(text);
  }
}

function commandScan(args) {
  const records = readFastaFile(args.input, 'input');
  const backgroundRecords = args.background
    ? readFastaFile(args.background, 'background')
    : null;
  const format = args.format || 'table';
  const maxMismatches = args['max-mismatches']
    ? parsePositiveInt(args['max-mismatches'], 'max-mismatches')
    : 3;
  const top = args.top ? parsePositiveInt(args.top, 'top') : null;

  const guides = scanRecords(records, { backgroundRecords, maxMismatches, top });

  if (format === 'json') {
    const report = buildJsonReport({ records, guides, backgroundRecords, maxMismatches });
    emit(JSON.stringify(report, null, 2), args.output);
  } else if (format === 'tsv') {
    emit(formatGuideTsv(guides), args.output);
  } else if (format === 'table') {
    const totalLength = records.reduce((sum, r) => sum + r.sequence.length, 0);
    const heading =
      `${guides.length} candidate guide(s) from ${records.length} record(s), ` +
      `${totalLength} bp total` +
      (backgroundRecords ? ', off-targets vs supplied background' : '');
    emit(`${heading}\n\n${formatGuideTable(guides)}`, args.output);
  } else {
    throw new Error(`--format must be table, tsv or json, got '${format}'`);
  }
}

function commandScore(args) {
  if (!args.guide) throw new Error('missing required flag --guide <20nt spacer>');
  const result = scoreGuide(normaliseGuide(args.guide));
  const format = args.format || 'table';
  if (format === 'json') {
    emit(JSON.stringify(result, null, 2), args.output);
  } else if (format === 'table') {
    const lines = [
      `spacer          ${result.spacer}`,
      `score           ${result.score} / 100 (heuristic, educational)`,
      `GC content      ${(result.gcContent * 100).toFixed(0)}%`,
      `longest run     ${result.longestHomopolymer} nt`,
      `self-complement ${result.selfComplement} nt`,
      'breakdown:',
      ...Object.entries(result.breakdown).map(
        ([key, value]) => `  ${key.padEnd(14)}${value >= 0 ? '+' : ''}${value}`,
      ),
    ];
    emit(lines.join('\n'), args.output);
  } else {
    throw new Error(`--format must be table or json, got '${format}'`);
  }
}

function commandOffTarget(args) {
  if (!args.guide) throw new Error('missing required flag --guide <20nt spacer>');
  const guide = normaliseGuide(args.guide);
  const backgroundRecords = readFastaFile(args.background, 'background');
  const maxMismatches = args['max-mismatches']
    ? parsePositiveInt(args['max-mismatches'], 'max-mismatches')
    : 3;
  const candidates = scanOffTargets(guide, backgroundRecords, { maxMismatches });
  const format = args.format || 'table';
  if (format === 'json') {
    emit(JSON.stringify({ guide, maxMismatches, candidates }, null, 2), args.output);
  } else if (format === 'table') {
    emit(formatOffTargetTable(guide, candidates), args.output);
  } else {
    throw new Error(`--format must be table or json, got '${format}'`);
  }
}

function main(argv) {
  const [command, ...rest] = argv;
  if (!command || command === '--help' || command === '-h' || command === 'help') {
    console.log(USAGE);
    return 0;
  }
  const args = parseArgs(rest);
  if (command === 'scan') commandScan(args);
  else if (command === 'score') commandScore(args);
  else if (command === 'offtarget') commandOffTarget(args);
  else throw new Error(`unknown command '${command}' (try --help)`);
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    console.error(`error: ${err.message}`);
    process.exitCode = 1;
  }
}

module.exports = { main, parseArgs, USAGE };
