import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, toHash } from '../lib/route.js';

const GRID = { metric: 'win_rate', deck: null, stake: null };

test('empty hash is the win rate grid', () => {
  assert.deepEqual(parseHash(''), GRID);
  assert.deepEqual(parseHash('#'), GRID);
});

test('full hash parses to a board', () => {
  assert.deepEqual(parseHash('#mean_ante/red/gold'), { metric: 'mean_ante', deck: 'red', stake: 'gold' });
});

test('metric-only hash is that metric grid', () => {
  assert.deepEqual(parseHash('#mean_ante'), { metric: 'mean_ante', deck: null, stake: null });
});

test('unknown metric falls back to default grid', () => {
  assert.deepEqual(parseHash('#foo/x/y'), GRID);
});

test('unknown deck or stake falls back to that metric grid', () => {
  assert.deepEqual(parseHash('#win_rate/red/nope'), GRID);
  assert.deepEqual(parseHash('#mean_ante/nope/white'), { metric: 'mean_ante', deck: null, stake: null });
});

test('toHash round-trips', () => {
  for (const h of ['#mean_ante/red/gold', '#win_rate', '#mean_ante']) assert.equal(toHash(parseHash(h)), h);
});
