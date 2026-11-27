import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shadeScale } from '../lib/rank.js';

const res = (v) => ({ project: 'a', deck: 'red', stake: 'white', runs: 1, game_version: 'x', date: '2026-01-01', win_rate: v, mean_ante: v + 1 });

test('shadeScale maps best score to 1 and floor to 0', () => {
  const s = shadeScale({ results: [res(0.2), res(0.4)] }, 'win_rate');
  assert.equal(s(0.4), 1);
  assert.equal(s(0), 0);
  assert.equal(s(0.2), 0.5);
});

test('shadeScale uses ante 1 as floor for mean ante', () => {
  const s = shadeScale({ results: [res(4)] }, 'mean_ante');
  assert.equal(s(5), 1);
  assert.equal(s(1), 0);
});

test('shadeScale gives no shading when every score is the floor', () => {
  const s = shadeScale({ results: [res(0), res(0)] }, 'win_rate');
  assert.equal(s(0), 0);
});
