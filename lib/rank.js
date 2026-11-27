import { DECKS, STAKES } from './catalog.js';

const compare = (a, b) =>
  b.score - a.score ||
  b.result.runs - a.result.runs ||
  a.result.date.localeCompare(b.result.date) ||
  a.project.name.localeCompare(b.project.name);

const cellKey = (r) => `${r.project}/${r.deck}/${r.stake}`;

// The newest result for each project on each board; older ones are history.
const latestCache = new WeakMap();
function latestResults(data) {
  if (latestCache.has(data)) return latestCache.get(data);
  const latest = new Map();
  for (const r of data.results) {
    const prev = latest.get(cellKey(r));
    if (!prev || r.date > prev.date) latest.set(cellKey(r), r);
  }
  const out = [...latest.values()];
  latestCache.set(data, out);
  return out;
}

export function projectHistory(data, projectId) {
  const current = new Set(latestResults(data));
  return data.results
    .filter((r) => r.project === projectId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((result) => ({ result, current: current.has(result) }));
}

export function rankBoard(data, metric, deck, stake) {
  const projects = new Map(data.projects.map((p) => [p.id, p]));
  return latestResults(data)
    .filter((r) => r.deck === deck && r.stake === stake && typeof r[metric] === 'number')
    .map((r) => ({ project: projects.get(r.project), result: r, score: r[metric] }))
    .filter((row) => row.project)
    .sort(compare)
    .map((row, i) => ({ rank: i + 1, ...row }));
}

export function cellSummary(data, metric, deck, stake) {
  const board = rankBoard(data, metric, deck, stake);
  return { count: board.length, top: board.length ? board[0].score : null };
}

export function formatScore(metric, value) {
  return metric === 'win_rate' ? `${(value * 100).toFixed(1)}%` : value.toFixed(2);
}

export function defaultBoard(data, metric) {
  let best = null;
  for (const d of DECKS) for (const s of STAKES) {
    const { count } = cellSummary(data, metric, d.id, s.id);
    if (count && (!best || count > best.count)) best = { deck: d.id, stake: s.id, count };
  }
  return best && { deck: best.deck, stake: best.stake };
}

export function projectCells(data, metric, projectId) {
  const cells = new Map();
  for (const r of latestResults(data)) {
    if (r.project !== projectId || typeof r[metric] !== 'number' || cells.has(`${r.deck}/${r.stake}`)) continue;
    const board = rankBoard(data, metric, r.deck, r.stake);
    const row = board.find((b) => b.project.id === projectId);
    if (row) cells.set(`${r.deck}/${r.stake}`, { score: row.score, rank: row.rank, of: board.length });
  }
  return cells;
}

// Shade strength 0..1 for a score, relative to the best score on the metric's tab.
export function shadeScale(data, metric) {
  const scores = data.results.map((r) => r[metric]).filter((v) => typeof v === 'number');
  const min = metric === 'mean_ante' ? 1 : 0;
  const max = scores.length ? Math.max(...scores) : min;
  return (v) => (max > min ? Math.max(0, Math.min(1, (v - min) / (max - min))) : 0);
}
