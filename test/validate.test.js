import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../lib/validate.js';

const base = () => ({
  projects: [{ id: 'a', name: 'A', url: 'https://example.com' }],
  results: [{ project: 'a', deck: 'red', stake: 'white', win_rate: 0.1, mean_ante: 4.2, runs: 100, game_version: '1.0.1o', date: '2026-11-01' }],
});

test('valid minimal data has no errors', () => {
  assert.deepEqual(validate(base()), []);
  assert.deepEqual(validate({ projects: [], results: [] }), []);
});

const cases = [
  ['unknown deck', (d) => { d.results[0].deck = 'purple'; }, 'deck'],
  ['unknown stake', (d) => { d.results[0].stake = 'platinum'; }, 'stake'],
  ['unknown project ref', (d) => { d.results[0].project = 'zzz'; }, 'project'],
  ['duplicate result cell', (d) => { d.results.push({ ...d.results[0] }); }, 'duplicate'],
  ['duplicate project id', (d) => { d.projects.push({ id: 'a', name: 'A2' }); }, 'duplicate'],
  ['win_rate out of range', (d) => { d.results[0].win_rate = 1.5; }, 'win_rate'],
  ['mean_ante not positive', (d) => { d.results[0].mean_ante = 0; }, 'mean_ante'],
  ['missing runs', (d) => { delete d.results[0].runs; }, 'runs'],
  ['bad date format', (d) => { d.results[0].date = '2026/11/01'; }, 'date'],
  ['missing game_version', (d) => { delete d.results[0].game_version; }, 'game_version'],
  ['no metric', (d) => { delete d.results[0].win_rate; delete d.results[0].mean_ante; }, 'metric'],
  ['project missing name', (d) => { delete d.projects[0].name; }, 'name'],
  ['projects not an array', (d) => { d.projects = {}; }, 'projects'],
];

for (const [name, mutate, needle] of cases) {
  test(`rejects ${name}`, () => {
    const d = base();
    mutate(d);
    const errors = validate(d);
    assert.ok(errors.some((e) => e.includes(needle)), `expected error mentioning "${needle}", got ${JSON.stringify(errors)}`);
  });
}

test('null entries are reported, not thrown', () => {
  assert.doesNotThrow(() => validate({ projects: [null], results: [null] }));
  const errors = validate({ projects: [null], results: [null] });
  assert.ok(errors.some((e) => e.startsWith('projects[0]')));
  assert.ok(errors.some((e) => e.startsWith('results[0]')));
});

test('null data is reported, not thrown', () => {
  assert.ok(validate(null).length > 0);
});

test('rejects impossible calendar dates', () => {
  const d = base();
  d.results[0].date = '2026-02-30';
  assert.ok(validate(d).some((e) => e.includes('date')));
});

test('rejects non-string author and notes', () => {
  const d = base();
  d.projects[0].author = { x: 1 };
  d.results[0].notes = 5;
  const errors = validate(d);
  assert.ok(errors.some((e) => e.includes('author')));
  assert.ok(errors.some((e) => e.includes('notes')));
});

test('allows several results for one board on different dates', () => {
  const d = base();
  d.results.push({ ...d.results[0], date: '2026-11-02' });
  assert.deepEqual(validate(d), []);
});

test('accepts the optional evaluation fields', () => {
  const d = base();
  Object.assign(d.projects[0], { type: 'hybrid', method: 'PPO + rules' });
  Object.assign(d.results[0], { mean_ante_sd: 1.2, seeds: 'fixed', seed_count: 100 });
  assert.deepEqual(validate(d), []);
  d.results[0].seeds = 'random';
  delete d.results[0].seed_count;
  assert.deepEqual(validate(d), []);
});

const optionalCases = [
  ['negative mean_ante_sd', (d) => { d.results[0].mean_ante_sd = -1; }, 'mean_ante_sd'],
  ['mean_ante_sd without mean_ante', (d) => { delete d.results[0].mean_ante; d.results[0].mean_ante_sd = 1; }, 'mean_ante_sd'],
  ['unknown seeds value', (d) => { d.results[0].seeds = 'some'; }, 'seeds'],
  ['seed_count without fixed seeds', (d) => { d.results[0].seed_count = 10; }, 'seed_count'],
  ['seed_count not a positive integer', (d) => { d.results[0].seeds = 'fixed'; d.results[0].seed_count = 1.5; }, 'seed_count'],
  ['unknown project type', (d) => { d.projects[0].type = 'llm'; }, 'type'],
  ['non-text method', (d) => { d.projects[0].method = 3; }, 'method'],
];
for (const [name, mutate, needle] of optionalCases) {
  test(`rejects ${name}`, () => {
    const d = base();
    mutate(d);
    assert.ok(validate(d).some((e) => e.includes(needle)), JSON.stringify(validate(d)));
  });
}
