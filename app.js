import { DECKS, STAKES, METRICS } from './lib/catalog.js';
import { rankBoard, cellSummary, formatScore, defaultBoard } from './lib/rank.js';
import { parseHash, toHash, safeHref } from './lib/route.js';
import { validate } from './lib/validate.js';

const $view = document.getElementById('view');
const $tabs = document.getElementById('tabs');
const $meta = document.getElementById('meta');

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c);
  return el;
}

const deckName = (id) => DECKS.find((d) => d.id === id).name;
const stakeName = (id) => STAKES.find((s) => s.id === id).name;
const metricName = (id) => METRICS.find((m) => m.id === id).name;

function dataPath() {
  const name = new URLSearchParams(location.search).get('data');
  return name && /^[a-z0-9-]+$/.test(name) ? `data/${name}.json` : 'data/results.json';
}

// Shade strength for a cell: 0..1 relative to the best score on the current tab.
function scaleFor(data, metric) {
  const scores = data.results.map((r) => r[metric]).filter((v) => typeof v === 'number');
  const max = scores.length ? Math.max(...scores) : 1;
  const min = metric === 'mean_ante' ? 1 : 0;
  return (v) => (max > min ? Math.max(0, Math.min(1, (v - min) / (max - min))) : 1);
}

function renderTabs(view) {
  $tabs.replaceChildren(
    ...METRICS.map((m) =>
      h('a', {
        href: toHash({ ...view, metric: m.id }),
        'aria-current': m.id === view.metric ? 'page' : null,
      }, m.name),
    ),
  );
}

function renderGrid(data, metric, selected) {
  const shade = scaleFor(data, metric);
  const head = h('tr', {},
    h('th', { scope: 'col', class: 'corner' }, 'Deck \\ Stake'),
    STAKES.map((s) => h('th', { scope: 'col' }, h('span', { class: `chip stake-${s.id}`, 'aria-hidden': 'true' }), s.name)),
  );
  const rows = DECKS.map((d) =>
    h('tr', {},
      h('th', { scope: 'row' }, d.name),
      STAKES.map((s) => {
        const { count, top } = cellSummary(data, metric, d.id, s.id);
        if (!count) return h('td', { class: 'empty' }, h('span', { 'aria-label': 'no results' }, '·'));
        const leader = rankBoard(data, metric, d.id, s.id)[0].project.name;
        const isSelected = selected && selected.deck === d.id && selected.stake === s.id;
        return h('td', { style: `--t:${(shade(top) * 100).toFixed(0)}%`, class: isSelected ? 'selected' : null },
          h('a', {
            href: toHash({ metric, deck: d.id, stake: s.id }),
            'aria-current': isSelected ? 'true' : null,
            title: `${d.name} Deck, ${s.name} Stake: ${leader} leads with ${formatScore(metric, top)} (${count} ${count === 1 ? 'entry' : 'entries'})`,
          },
          h('span', { class: 'score' }, formatScore(metric, top)),
          h('span', { class: 'count' }, String(count))),
        );
      }),
    ),
  );
  const filled = DECKS.flatMap((d) => STAKES.map((s) => cellSummary(data, metric, d.id, s.id).count)).filter(Boolean).length;
  return [
    h('div', { class: 'grid-wrap' }, h('table', { class: 'grid' }, h('thead', {}, head), h('tbody', {}, rows))),
    h('p', { class: 'key' },
      `Each cell: best ${metricName(metric).toLowerCase()}, then number of entries. Shading runs from none`,
      h('span', { class: 'swatch', 'aria-hidden': 'true' }),
      `to the best score on this tab. ${filled} of ${DECKS.length * STAKES.length} boards have results. Pick a cell to see its ranking.`),
  ];
}

function renderBoard(data, view) {
  const { metric, deck, stake } = view;
  const other = METRICS.find((m) => m.id !== metric).id;
  const board = rankBoard(data, metric, deck, stake);
  const title = `${deckName(deck)} Deck, ${stakeName(stake)} Stake`;
  const body = board.length
    ? h('table', { class: 'board' },
        h('thead', {}, h('tr', {},
          h('th', { scope: 'col', class: 'num' }, '#'),
          h('th', { scope: 'col' }, 'Project'),
          h('th', { scope: 'col', class: 'num' }, metricName(metric)),
          h('th', { scope: 'col', class: 'num muted' }, metricName(other)),
          h('th', { scope: 'col', class: 'num' }, 'Runs'),
          h('th', { scope: 'col' }, 'Version'),
          h('th', { scope: 'col' }, 'Date'),
          h('th', { scope: 'col' }, 'Notes'),
        )),
        h('tbody', {}, board.map(({ rank, project, result, score }) =>
          h('tr', {},
            h('td', { class: 'num rank' }, String(rank)),
            h('td', { class: 'project' },
              safeHref(project.url) ? h('a', { href: safeHref(project.url), rel: 'noopener' }, project.name) : project.name,
              project.author ? h('span', { class: 'author' }, project.author) : null),
            h('td', { class: 'num score' }, formatScore(metric, score)),
            h('td', { class: 'num muted' }, typeof result[other] === 'number' ? formatScore(other, result[other]) : '–'),
            h('td', { class: 'num' }, result.runs.toLocaleString('en-US')),
            h('td', { class: 'mono' }, result.game_version),
            h('td', { class: 'mono' }, result.date),
            h('td', { class: 'notes' }, result.notes ?? ''),
          ),
        )),
      )
    : h('p', { class: 'nothing' }, `No ${metricName(metric).toLowerCase()} results on this board yet.`);
  return h('section', { class: 'board-section', id: 'board', 'aria-label': title },
    h('h2', {}, title),
    h('div', { class: 'board-wrap' }, body),
  );
}

function render(data) {
  const view = parseHash(location.hash);
  renderTabs(view);
  const selected = view.deck ? view : defaultBoard(data, view.metric);
  document.title = view.deck
    ? `${deckName(view.deck)} Deck, ${stakeName(view.stake)} Stake | Balatro RL leaderboard`
    : 'Balatro RL leaderboard';
  $view.replaceChildren(
    ...renderGrid(data, view.metric, selected),
    selected ? renderBoard(data, { metric: view.metric, ...selected }) : h('p', { class: 'nothing' }, 'No results yet.'),
  );
  return view;
}

function renderMeta(data) {
  const latest = data.results.map((r) => r.date).sort().at(-1);
  $meta.replaceChildren(...[
    `${data.projects.length} ${data.projects.length === 1 ? 'project' : 'projects'}`,
    `${data.results.length} ${data.results.length === 1 ? 'result' : 'results'}`,
    latest ? `last entry ${latest}` : null,
  ].filter(Boolean).flatMap((t, i) => [i ? ' / ' : '', h('span', {}, t)]));
}

async function main() {
  const path = dataPath();
  let data;
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
    const errors = validate(data);
    if (errors.length) throw new Error(errors.length > 1 ? `${errors[0]} (and ${errors.length - 1} more)` : errors[0]);
  } catch (err) {
    $view.replaceChildren(h('p', { class: 'error' }, `Could not load ${path}: ${err.message}`));
    return;
  }
  document.querySelector('.colophon a').setAttribute('href', path);
  document.querySelector('.colophon a').textContent = path;
  renderMeta(data);
  render(data);
  addEventListener('hashchange', () => {
    const view = render(data);
    if (view.deck) document.getElementById('board')?.scrollIntoView({ block: 'nearest' });
  });
}

main();
