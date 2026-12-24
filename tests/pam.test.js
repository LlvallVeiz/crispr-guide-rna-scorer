'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { findPamSites, isCanonicalPam, isNagPam } = require('../src/pam');
const { reverseComplement } = require('../src/sequence');

const SPACER = 'GACATCGTACCTGAAGTACG';

test('isCanonicalPam / isNagPam classify PAMs', () => {
  assert.equal(isCanonicalPam('AGG'), true);
  assert.equal(isCanonicalPam('TGG'), true);
  assert.equal(isCanonicalPam('AAG'), false);
  assert.equal(isNagPam('AAG'), true);
  assert.equal(isNagPam('AGG'), false);
});

test('finds a forward-strand NGG site with 0-based coordinates', () => {
  const sites = findPamSites(`TTTT${SPACER}AGGTTTT`);
  const site = sites.find((s) => s.spacer === SPACER);
  assert.ok(site);
  assert.equal(site.strand, '+');
  assert.equal(site.pam, 'AGG');
  assert.equal(site.pamType, 'NGG');
  assert.equal(site.start, 4);
  assert.equal(site.end, 24);
});

test('finds a reverse-strand site and reports the spacer in guide orientation', () => {
  // Forward strand carries CCN + reverse complement of the spacer.
  const forward = `ATAT${reverseComplement('AGG')}${reverseComplement(SPACER)}ATAT`;
  const sites = findPamSites(forward);
  const site = sites.find((s) => s.spacer === SPACER);
  assert.ok(site);
  assert.equal(site.strand, '-');
  assert.equal(site.pam, 'AGG');
  assert.equal(forward.slice(site.start, site.end), reverseComplement(SPACER));
});

test('NAG sites are excluded by default and included on request', () => {
  const seq = `${SPACER}AAG`;
  assert.equal(findPamSites(seq).filter((s) => s.spacer === SPACER).length, 0);
  const withNag = findPamSites(seq, { includeNag: true });
  assert.equal(withNag.find((s) => s.spacer === SPACER).pamType, 'NAG');
});

test('sequences shorter than spacer+PAM yield no sites', () => {
  assert.deepEqual(findPamSites('ACGTACGT'), []);
  assert.deepEqual(findPamSites(SPACER), []); // spacer but no PAM room
});

test('a spacer flush against the sequence end still needs its PAM', () => {
  assert.equal(findPamSites(`${SPACER}AG`).length, 0);
  assert.equal(findPamSites(`${SPACER}AGG`).length >= 1, true);
});
