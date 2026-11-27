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
    .map((row, i) => ({ rank: i + 1, ...row, interval: interval(metric, row.result) }))
    .map((row, i, rows) => {
      const above = rows[i - 1];
      const closeToAbove = Boolean(above && above.interval && row.interval && row.interval[1] >= above.interval[0]);
      return { ...row, closeToAbove };
    });
}

const Z = 1.96;

// 95% interval for a result's score: Wilson for win rate, normal approximation
// for mean ante (needs mean_ante_sd). Null when it can't be computed.
export function interval(metric, result) {
  const n = result.runs;
  if (metric === 'win_rate') {
    const p = result.win_rate;
    const denom = 1 + (Z * Z) / n;
    const centre = (p + (Z * Z) / (2 * n)) / denom;
    const half = (Z * Math.sqrt((p * (1 - p)) / n + (Z * Z) / (4 * n * n))) / denom;
    return [Math.max(0, centre - half), Math.min(1, centre + half)];
  }
  if (typeof result.mean_ante_sd !== 'number') return null;
  const half = (Z * result.mean_ante_sd) / Math.sqrt(n);
  return [result.mean_ante - half, result.mean_ante + half];
}

export function formatMargin(metric, iv) {
  if (!iv) return '';
  const half = (iv[1] - iv[0]) / 2;
  return metric === 'win_rate' ? `±${(half * 100).toFixed(1)}` : `±${half.toFixed(2)}`;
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

// Per-project totals on one metric tab, most first places first.
export function projectSummary(data, metric) {
  return data.projects
    .map((project) => {
      const cells = [...projectCells(data, metric, project.id).values()];
      const dates = data.results.filter((r) => r.project === project.id).map((r) => r.date).sort();
      return {
        project,
        boards: cells.length,
        firsts: cells.filter((c) => c.rank === 1).length,
        podiums: cells.filter((c) => c.rank <= 3).length,
        latest: dates.at(-1) ?? null,
      };
    })
    .sort((a, b) => b.firsts - a.firsts || b.boards - a.boards || a.project.name.localeCompare(b.project.name));
}
