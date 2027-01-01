'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { recommend, violatesSilverRule } = require('../lib/recommend');

test('clean, recently detailed car -> Silver', () => {
  const r = recommend({ petHair: 'none', stains: 'none', odor: false, sand: false, lastDetail: 'recent', scope: 'full' });
  assert.equal(r.tier, 'silver');
  assert.equal(r.serviceKey, 'full-silver');
});

test('pet hair -> Gold or higher, never Silver', () => {
  for (const petHair of ['light', 'heavy']) {
    const r = recommend({ petHair, stains: 'none' });
    assert.notEqual(r.tier, 'silver');
    assert.ok(['gold', 'platinum'].includes(r.tier));
  }
});

test('stains/spills -> Gold or higher, never Silver', () => {
  for (const stains of ['some', 'heavy']) assert.notEqual(recommend({ petHair: 'none', stains }).tier, 'silver');
});

test('sand and odors -> Gold or higher', () => {
  assert.notEqual(recommend({ sand: true }).tier, 'silver');
  assert.notEqual(recommend({ odor: true }).tier, 'silver');
});

test('heavy issues combined -> Platinum', () => {
  assert.equal(recommend({ petHair: 'heavy', stains: 'heavy' }).tier, 'platinum');
  assert.equal(recommend({ odor: true, stains: 'heavy' }).tier, 'platinum');
});

test('long time since last detail -> Gold', () => {
  assert.equal(recommend({ lastDetail: 'year' }).tier, 'gold');
  assert.equal(recommend({ lastDetail: 'never' }).tier, 'gold');
});

test('scope maps to interior/exterior service keys', () => {
  assert.equal(recommend({ stains: 'some', scope: 'interior' }).serviceKey, 'int-gold');
  assert.equal(recommend({ scope: 'exterior' }).serviceKey, 'ext-silver');
});

test('silver rule holds across all condition combinations', () => {
  const pets = ['none', 'light', 'heavy'], stains = ['none', 'some', 'heavy'], bools = [false, true], last = ['recent', 'months', 'year', 'never'];
  let n = 0;
  for (const p of pets) for (const s of stains) for (const o of bools) for (const sd of bools) for (const l of last) {
    const c = { petHair: p, stains: s, odor: o, sand: sd, lastDetail: l };
    assert.equal(violatesSilverRule(c, recommend(c)), false);
    n++;
  }
  assert.equal(n, 144);
});
