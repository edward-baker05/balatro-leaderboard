import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interval, formatMargin, rankBoard } from '../lib/rank.js';

const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('win rate interval is a 95% Wilson interval', () => {
  const [lo, hi] = interval('win_rate', { win_rate: 0.5, runs: 100 });
  close(lo, 0.4038);
  close(hi, 0.5962);
});

test('win rate interval stays inside 0..1 at the extremes', () => {
  const [lo0, hi0] = interval('win_rate', { win_rate: 0, runs: 50 });
  assert.equal(lo0, 0);
  assert.ok(hi0 > 0 && hi0 < 0.1);
  const [lo1, hi1] = interval('win_rate', { win_rate: 1, runs: 50 });
  close(hi1, 1);
  assert.ok(lo1 > 0.9);
});

test('mean ante interval uses sd when given', () => {
  const [lo, hi] = interval('mean_ante', { mean_ante: 5, mean_ante_sd: 2, runs: 400 });
  close(lo, 5 - 1.96 * 0.1);
  close(hi, 5 + 1.96 * 0.1);
});

test('mean ante interval is null without sd', () => {
  assert.equal(interval('mean_ante', { mean_ante: 5, runs: 400 }), null);
});

test('formatMargin gives half-width in display units', () => {
  assert.equal(formatMargin('win_rate', [0.4038, 0.5962]), '±9.6');
  assert.equal(formatMargin('mean_ante', [4.804, 5.196]), '±0.20');
  assert.equal(formatMargin('mean_ante', null), '');
});

const proj = (id) => ({ id, name: id });
const res = (project, extra) => ({ project, deck: 'red', stake: 'white', runs: 100, game_version: 'x', date: '2026-01-01', ...extra });

test('rankBoard marks rows within the margin of error of the row above', () => {
  const data = {
    projects: [proj('a'), proj('b'), proj('c')],
    results: [
      res('a', { win_rate: 0.50, runs: 100 }),
      res('b', { win_rate: 0.48, runs: 100 }),
      res('c', { win_rate: 0.05, runs: 5000 }),
    ],
  };
  const board = rankBoard(data, 'win_rate', 'red', 'white');
  assert.deepEqual(board.map((r) => r.closeToAbove), [false, true, false]);
});

test('closeToAbove is false when either row has no interval', () => {
  const data = {
    projects: [proj('a'), proj('b')],
    results: [res('a', { mean_ante: 5, mean_ante_sd: 2 }), res('b', { mean_ante: 4.9 })],
  };
  assert.deepEqual(rankBoard(data, 'mean_ante', 'red', 'white').map((r) => r.closeToAbove), [false, false]);
});
