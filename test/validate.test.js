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
