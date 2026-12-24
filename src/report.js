'use strict';

/**
 * Report rendering: human table, TSV for spreadsheets, and a JSON document
 * that downstream tooling (e.g. tools/make_preview.py) can consume.
 */

function pct(fraction) {
  return `${(fraction * 100).toFixed(0)}%`;
}

function pad(value, width) {
  return String(value).padEnd(width);
}

/** Fixed-width table of ranked guides. */
function formatGuideTable(guides) {
  const header =
    `${pad('rank', 6)}${pad('record', 22)}${pad('strand', 8)}${pad('start', 8)}` +
    `${pad('spacer (5\'->3\')', 24)}${pad('PAM', 6)}${pad('GC', 6)}${pad('score', 7)}off-targets`;
  const rows = guides.map((g) => {
    const off =
      g.offTargetCount === undefined
        ? '-'
        : `${g.offTargetCount} (max risk ${g.maxOffTargetRisk})`;
    return (
      `${pad(g.rank, 6)}${pad(g.recordId, 22)}${pad(g.strand, 8)}${pad(g.start, 8)}` +
      `${pad(g.spacer, 24)}${pad(g.pam, 6)}${pad(pct(g.gcContent), 6)}${pad(g.score, 7)}${off}`
    );
  });
  return [header, '-'.repeat(header.length), ...rows].join('\n');
}

/** Tab-separated guide report, one guide per row, breakdown flattened. */
function formatGuideTsv(guides) {
  const columns = [
    'rank', 'record', 'strand', 'start', 'end', 'spacer', 'pam', 'gc_content',
    'score', 'base', 'gc_points', 'seed_gc_points', 'position_points',
    'homopolymer_points', 'poly_t_points', 'dinucleotide_points',
    'hairpin_points', 'off_target_count', 'max_off_target_risk',
  ];
  const rows = guides.map((g) =>
    [
      g.rank, g.recordId, g.strand, g.start, g.end, g.spacer, g.pam,
      g.gcContent, g.score, g.breakdown.base, g.breakdown.gc,
      g.breakdown.seedGc, g.breakdown.position, g.breakdown.homopolymer,
      g.breakdown.polyT, g.breakdown.dinucleotide, g.breakdown.hairpin,
      g.offTargetCount ?? '', g.maxOffTargetRisk ?? '',
    ].join('\t'),
  );
  return [columns.join('\t'), ...rows].join('\n');
}

/** Fixed-width table of off-target candidates for one guide. */
function formatOffTargetTable(guide, candidates) {
  const lines = [`Off-target candidates for ${guide} (Hamming <= budget, NGG/NAG PAM):`];
  if (candidates.length === 0) {
    lines.push('  none found in the supplied background sequence');
    return lines.join('\n');
  }
  const header =
    `${pad('record', 22)}${pad('strand', 8)}${pad('start', 8)}${pad('candidate spacer', 24)}` +
    `${pad('PAM', 10)}${pad('mismatches', 14)}${pad('positions', 16)}risk`;
  lines.push(header, '-'.repeat(header.length));
  for (const c of candidates) {
    lines.push(
      `${pad(c.recordId, 22)}${pad(c.strand, 8)}${pad(c.start, 8)}${pad(c.candidateSpacer, 24)}` +
        `${pad(`${c.pam} (${c.pamType})`, 10)}${pad(c.mismatches, 14)}` +
        `${pad(c.mismatchPositions.join(',') || '-', 16)}${c.risk} (${c.riskBand})`,
    );
  }
  return lines.join('\n');
}

/**
 * Build the JSON report document for a scan run. Kept deliberately flat and
 * stable so scripts can rely on the field names.
 */
function buildJsonReport({ records, guides, backgroundRecords = null, maxMismatches = 3 }) {
  return {
    tool: 'crispr-guide-rna-scorer',
    version: '1.0.0',
    note: 'Heuristic educational score; not a validated efficacy predictor. See docs/RESEARCH.md.',
    summary: {
      targetRecords: records.map((r) => ({ id: r.id, length: r.sequence.length })),
      totalGuides: guides.length,
      backgroundRecords: backgroundRecords
        ? backgroundRecords.map((r) => ({ id: r.id, length: r.sequence.length }))
        : null,
      offTargetMaxMismatches: backgroundRecords ? maxMismatches : null,
      topGuide: guides.length ? guides[0].spacer : null,
      topScore: guides.length ? guides[0].score : null,
    },
    guides,
  };
}

module.exports = { formatGuideTable, formatGuideTsv, formatOffTargetTable, buildJsonReport };
