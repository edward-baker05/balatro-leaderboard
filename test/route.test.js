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

import { safeHref } from '../lib/route.js';

test('safeHref only allows http(s) urls', () => {
  assert.equal(safeHref('https://github.com/x'), 'https://github.com/x');
  assert.equal(safeHref('HTTP://example.com'), 'HTTP://example.com');
  assert.equal(safeHref('javascript:alert(1)'), null);
  assert.equal(safeHref(' javascript:alert(1)'), null);
  assert.equal(safeHref('data:text/html,x'), null);
  assert.equal(safeHref(undefined), null);
});

test('project hash parses to a project view', () => {
  assert.deepEqual(parseHash('#mean_ante/project/jokerzero'), { metric: 'mean_ante', deck: null, stake: null, project: 'jokerzero' });
  assert.deepEqual(parseHash('#win_rate/project/a%20b'), { metric: 'win_rate', deck: null, stake: null, project: 'a b' });
});

test('project hash with no id falls back to grid', () => {
  assert.deepEqual(parseHash('#win_rate/project/'), GRID);
});

test('toHash round-trips project views', () => {
  assert.equal(toHash({ metric: 'win_rate', project: 'a b' }), '#win_rate/project/a%20b');
  assert.equal(toHash(parseHash('#mean_ante/project/jokerzero')), '#mean_ante/project/jokerzero');
});

test('malformed percent-encoding falls back to grid', () => {
  assert.deepEqual(parseHash('#win_rate/project/%E0%A4%A'), GRID);
});

test('extra hash segments fall back to the metric grid', () => {
  assert.deepEqual(parseHash('#mean_ante/red/white/extra'), { metric: 'mean_ante', deck: null, stake: null });
  assert.deepEqual(parseHash('#win_rate/project/a/b'), GRID);
});
