import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECKS, STAKES, METRICS } from '../lib/catalog.js';
import { rankBoard, cellSummary, formatScore } from '../lib/rank.js';

const proj = (id) => ({ id, name: id.toUpperCase() });
const res = (project, extra) => ({
  project, deck: 'red', stake: 'white', runs: 100, game_version: '1.0.1o', date: '2026-11-01', ...extra,
});

test('catalog has 15 decks and 8 stakes in game order', () => {
  assert.equal(DECKS.length, 15);
  assert.equal(STAKES.length, 8);
  assert.equal(DECKS[0].id, 'red');
  assert.equal(DECKS[14].id, 'erratic');
  assert.equal(STAKES[0].id, 'white');
  assert.equal(STAKES[7].id, 'gold');
  assert.deepEqual(METRICS.map((m) => m.id), ['win_rate', 'mean_ante']);
});

test('rankBoard sorts by score desc', () => {
  const data = {
    projects: [proj('a'), proj('b'), proj('c')],
    results: [res('a', { win_rate: 0.1 }), res('b', { win_rate: 0.3 }), res('c', { win_rate: 0.2 })],
  };
  const board = rankBoard(data, 'win_rate', 'red', 'white');
  assert.deepEqual(board.map((r) => r.project.id), ['b', 'c', 'a']);
  assert.deepEqual(board.map((r) => r.rank), [1, 2, 3]);
  assert.deepEqual(board.map((r) => r.score), [0.3, 0.2, 0.1]);
});

test('ties broken by runs, then earlier date, then name', () => {
  const data = {
    projects: [proj('d'), proj('c'), proj('b'), proj('a')],
    results: [
      res('d', { win_rate: 0.5, runs: 100, date: '2026-11-02' }),
      res('c', { win_rate: 0.5, runs: 100, date: '2026-11-01' }),
      res('b', { win_rate: 0.5, runs: 500, date: '2026-11-09' }),
      res('a', { win_rate: 0.5, runs: 100, date: '2026-11-02' }),
    ],
  };
  const board = rankBoard(data, 'win_rate', 'red', 'white');
  assert.deepEqual(board.map((r) => r.project.id), ['b', 'c', 'a', 'd']);
});

test('results missing the metric are excluded', () => {
  const data = {
    projects: [proj('a'), proj('b')],
    results: [res('a', { mean_ante: 5 }), res('b', { win_rate: 0.2 })],
  };
  assert.deepEqual(rankBoard(data, 'win_rate', 'red', 'white').map((r) => r.project.id), ['b']);
  assert.deepEqual(cellSummary(data, 'mean_ante', 'red', 'white'), { count: 1, top: 5 });
});

test('results for other cells are excluded', () => {
  const data = { projects: [proj('a')], results: [res('a', { win_rate: 0.2, stake: 'gold' })] };
  assert.equal(rankBoard(data, 'win_rate', 'red', 'white').length, 0);
  assert.equal(rankBoard(data, 'win_rate', 'red', 'gold').length, 1);
});

test('cellSummary on empty data returns {count:0, top:null}', () => {
  assert.deepEqual(cellSummary({ projects: [], results: [] }, 'win_rate', 'red', 'white'), { count: 0, top: null });
});

test('formatScore formats each metric', () => {
  assert.equal(formatScore('win_rate', 0.124), '12.4%');
  assert.equal(formatScore('win_rate', 1), '100.0%');
  assert.equal(formatScore('mean_ante', 5.8), '5.80');
});

import { defaultBoard } from '../lib/rank.js';

test('defaultBoard picks the board with the most entries for the metric', () => {
  const data = {
    projects: [proj('a'), proj('b')],
    results: [
      res('a', { win_rate: 0.1, deck: 'blue', stake: 'red' }),
      res('b', { win_rate: 0.2, deck: 'blue', stake: 'red' }),
      res('a', { win_rate: 0.3, deck: 'red', stake: 'white' }),
      res('a', { mean_ante: 3, deck: 'red', stake: 'gold' }),
      res('b', { mean_ante: 4, deck: 'red', stake: 'gold' }),
    ],
  };
  assert.deepEqual(defaultBoard(data, 'win_rate'), { deck: 'blue', stake: 'red' });
  assert.deepEqual(defaultBoard(data, 'mean_ante'), { deck: 'red', stake: 'gold' });
});

test('defaultBoard breaks ties by deck then stake order', () => {
  const data = {
    projects: [proj('a')],
    results: [res('a', { win_rate: 0.1, deck: 'blue', stake: 'white' }), res('a', { win_rate: 0.1, deck: 'red', stake: 'gold' })],
  };
  assert.deepEqual(defaultBoard(data, 'win_rate'), { deck: 'red', stake: 'gold' });
});

test('defaultBoard is null with no results for the metric', () => {
  assert.equal(defaultBoard({ projects: [], results: [] }, 'win_rate'), null);
});

import { projectCells } from '../lib/rank.js';

test('projectCells gives score and rank for each cell the project has', () => {
  const data = {
    projects: [proj('a'), proj('b')],
    results: [
      res('a', { win_rate: 0.1 }),
      res('b', { win_rate: 0.3 }),
      res('a', { win_rate: 0.2, deck: 'blue', stake: 'gold' }),
      res('a', { mean_ante: 4, deck: 'plasma', stake: 'red' }),
    ],
  };
  const cells = projectCells(data, 'win_rate', 'a');
  assert.deepEqual(cells.get('red/white'), { score: 0.1, rank: 2, of: 2 });
  assert.deepEqual(cells.get('blue/gold'), { score: 0.2, rank: 1, of: 1 });
  assert.equal(cells.has('plasma/red'), false);
  assert.equal(cells.size, 2);
});

import { projectHistory } from '../lib/rank.js';

test('rankBoard uses only the latest result per project on a board', () => {
  const data = {
    projects: [proj('a'), proj('b')],
    results: [
      res('a', { win_rate: 0.9, date: '2026-01-01' }),
      res('a', { win_rate: 0.1, date: '2026-03-01' }),
      res('b', { win_rate: 0.5, date: '2026-02-01' }),
    ],
  };
  const board = rankBoard(data, 'win_rate', 'red', 'white');
  assert.deepEqual(board.map((r) => [r.project.id, r.score]), [['b', 0.5], ['a', 0.1]]);
  assert.deepEqual(cellSummary(data, 'win_rate', 'red', 'white'), { count: 2, top: 0.5 });
});

test('latest result counts even when it lacks the metric', () => {
  const data = {
    projects: [proj('a')],
    results: [res('a', { win_rate: 0.9, date: '2026-01-01' }), res('a', { mean_ante: 3, date: '2026-03-01' })],
  };
  assert.equal(rankBoard(data, 'win_rate', 'red', 'white').length, 0);
});

test('projectHistory lists a project results newest first and flags superseded ones', () => {
  const data = {
    projects: [proj('a'), proj('b')],
    results: [
      res('a', { win_rate: 0.2, date: '2026-01-01' }),
      res('a', { win_rate: 0.3, date: '2026-03-01' }),
      res('a', { win_rate: 0.4, date: '2026-02-01', deck: 'blue' }),
      res('b', { win_rate: 0.5, date: '2026-02-01' }),
    ],
  };
  const hist = projectHistory(data, 'a');
  assert.deepEqual(hist.map((x) => [x.result.date, x.result.deck, x.current]), [
    ['2026-03-01', 'red', true],
    ['2026-02-01', 'blue', true],
    ['2026-01-01', 'red', false],
  ]);
});

import { projectSummary } from '../lib/rank.js';

test('projectSummary counts boards, firsts and podiums per project and sorts by firsts', () => {
  const data = {
    projects: [proj('a'), proj('b'), proj('c')],
    results: [
      res('a', { win_rate: 0.5 }),
      res('b', { win_rate: 0.6 }),
      res('c', { win_rate: 0.1 }),
      res('a', { win_rate: 0.4, deck: 'blue', date: '2026-12-01' }),
      res('b', { win_rate: 0.2, deck: 'plasma' }),
      res('b', { mean_ante: 4, deck: 'ghost' }),
    ],
  };
  const rows = projectSummary(data, 'win_rate');
  assert.deepEqual(rows.map((r) => [r.project.id, r.boards, r.firsts, r.podiums, r.latest]), [
    ['b', 2, 2, 2, '2026-11-01'],
    ['a', 2, 1, 2, '2026-12-01'],
    ['c', 1, 0, 1, '2026-11-01'],
  ]);
});

test('projectSummary includes projects with no results for the metric last', () => {
  const data = { projects: [proj('z'), proj('a')], results: [res('a', { win_rate: 0.1 })] };
  assert.deepEqual(projectSummary(data, 'win_rate').map((r) => [r.project.id, r.boards, r.latest]), [['a', 1, '2026-11-01'], ['z', 0, null]]);
});
