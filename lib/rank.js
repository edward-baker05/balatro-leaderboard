const compare = (a, b) =>
  b.score - a.score ||
  b.result.runs - a.result.runs ||
  a.result.date.localeCompare(b.result.date) ||
  a.project.name.localeCompare(b.project.name);

export function rankBoard(data, metric, deck, stake) {
  const projects = new Map(data.projects.map((p) => [p.id, p]));
  return data.results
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
