import { DECKS, STAKES, METRICS, PROJECT_TYPES } from './lib/catalog.js';
import { rankBoard, cellSummary, formatScore, defaultBoard, projectCells, shadeScale, projectHistory, formatMargin, projectSummary } from './lib/rank.js';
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
const projectType = (p) => PROJECT_TYPES.find((t) => t.id === p.type);
const seedText = (r) => (r.seeds === 'fixed' ? (r.seed_count ? `fixed ×${r.seed_count.toLocaleString('en-US')}` : 'fixed') : r.seeds ?? '–');

function dataPath() {
  const name = new URLSearchParams(location.search).get('data');
  return name && /^[a-z0-9-]+$/.test(name) ? `data/${name}.json` : 'data/results.json';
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

// Deck x stake matrix. cellFor(deck, stake) returns null for an empty cell, or
// { value, sub, href, title, selected, highlight } for a filled one.
function renderMatrix(data, metric, cellFor) {
  const shade = shadeScale(data, metric);
  const head = h('tr', {},
    h('th', { scope: 'col', class: 'corner' }, 'Deck \\ Stake'),
    STAKES.map((s) => h('th', { scope: 'col' }, h('span', { class: `chip stake-${s.id}`, 'aria-hidden': 'true' }), s.name)),
  );
  const rows = DECKS.map((d) =>
    h('tr', {},
      h('th', { scope: 'row' }, d.name),
      STAKES.map((s) => {
        const cell = cellFor(d, s);
        if (!cell) return h('td', { class: 'empty' }, h('span', { 'aria-hidden': 'true' }, '·'), h('span', { class: 'sr-only' }, 'no results'));
        return h('td', { style: `--t:${(shade(cell.value) * 100).toFixed(0)}%`, class: cell.selected ? 'selected' : null },
          h('a', { href: cell.href, 'aria-current': cell.selected ? 'true' : null, title: cell.title },
            h('span', { class: 'score' }, formatScore(metric, cell.value)),
            h('span', { class: cell.highlight ? 'count lead' : 'count' }, cell.sub)),
        );
      }),
    ),
  );
  return h('div', { class: 'grid-wrap' }, h('table', { class: 'grid' }, h('thead', {}, head), h('tbody', {}, rows)));
}

function renderGrid(data, metric, selected) {
  return renderMatrix(data, metric, (d, s) => {
    const { count, top } = cellSummary(data, metric, d.id, s.id);
    if (!count) return null;
    const leader = rankBoard(data, metric, d.id, s.id)[0].project.name;
    return {
      value: top,
      sub: String(count),
      href: toHash({ metric, deck: d.id, stake: s.id }),
      selected: selected && selected.deck === d.id && selected.stake === s.id,
      title: `${d.name} Deck, ${s.name} Stake: ${leader} leads with ${formatScore(metric, top)} (${count} ${count === 1 ? 'entry' : 'entries'})`,
    };
  });
}

function renderProject(data, metric, project) {
  const cells = projectCells(data, metric, project.id);
  const href = safeHref(project.url);
  const firsts = [...cells.values()].filter((c) => c.rank === 1).length;
  return [
    h('section', { class: 'project-head' },
      h('p', { class: 'crumbs' }, h('a', { href: toHash({ metric }) }, '← All projects')),
      h('h2', {}, project.name),
      h('p', { class: 'project-meta' },
        [
          projectType(project) ? h('span', {}, projectType(project).long) : null,
          project.method ? h('span', {}, project.method) : null,
          project.author ? h('span', {}, `by ${project.author}`) : null,
          href ? h('a', { href, rel: 'noopener' }, href.replace(/^https?:\/\//i, '')) : null,
          h('span', {}, `${cells.size} ${cells.size === 1 ? 'board' : 'boards'}, first on ${firsts}`),
        ].filter(Boolean).flatMap((el, i) => [i ? ' / ' : '', el]))),
    renderMatrix(data, metric, (d, s) => {
      const c = cells.get(`${d.id}/${s.id}`);
      if (!c) return null;
      return {
        value: c.score,
        sub: `${c.rank}/${c.of}`,
        highlight: c.rank === 1,
        href: toHash({ metric, deck: d.id, stake: s.id }),
        title: `${d.name} Deck, ${s.name} Stake: ${formatScore(metric, c.score)}, rank ${c.rank} of ${c.of}`,
      };
    }),
    cells.size ? null : h('p', { class: 'nothing' }, `No ${metricName(metric).toLowerCase()} results for this project.`),
    renderHistory(data, project),
  ];
}

function renderHistory(data, project) {
  const rows = projectHistory(data, project.id);
  if (!rows.length) return null;
  const fmt = (m, v) => (typeof v === 'number' ? formatScore(m, v) : '–');
  return h('section', { class: 'history' },
    h('h3', {}, 'All submitted results'),
    h('div', { class: 'board-wrap' }, h('table', { class: 'board history-table' },
      h('colgroup', {}, ['date', 'deck', 'stake', 'other', 'other', 'runs', 'seeds', 'version', 'notes'].map((c) => h('col', { class: `col-${c}` }))),
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col' }, 'Date'),
        h('th', { scope: 'col' }, 'Deck'),
        h('th', { scope: 'col' }, 'Stake'),
        h('th', { scope: 'col', class: 'num' }, 'Win rate'),
        h('th', { scope: 'col', class: 'num' }, 'Mean ante'),
        h('th', { scope: 'col', class: 'num' }, 'Runs'),
        h('th', { scope: 'col' }, 'Seeds'),
        h('th', { scope: 'col' }, 'Version'),
        h('th', { scope: 'col' }, 'Notes'),
      )),
      h('tbody', {}, rows.map(({ result: r, current }) =>
        h('tr', { class: current ? null : 'superseded' },
          h('td', { class: 'mono' }, r.date),
          h('td', {}, deckName(r.deck)),
          h('td', {}, stakeName(r.stake)),
          h('td', { class: 'num' }, fmt('win_rate', r.win_rate)),
          h('td', { class: 'num' }, fmt('mean_ante', r.mean_ante)),
          h('td', { class: 'num' }, r.runs.toLocaleString('en-US')),
          h('td', { class: 'mono' }, seedText(r)),
          h('td', { class: 'mono' }, r.game_version),
          h('td', { class: 'notes' }, current ? (r.notes ?? '') : ['replaced by a newer result', r.notes ? `; ${r.notes}` : '']),
        ),
      )),
    )),
  );
}

function renderOverview(data, metric) {
  const rows = projectSummary(data, metric);
  if (!rows.length) return null;
  return h('section', { class: 'overview' },
    h('h2', {}, 'Projects'),
    h('div', { class: 'board-wrap' }, h('table', { class: 'board overview-table' },
      h('colgroup', {}, ['project', 'type', 'count', 'count', 'count', 'date'].map((c) => h('col', { class: `col-${c}` }))),
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col' }, 'Project'),
        h('th', { scope: 'col' }, 'Type'),
        h('th', { scope: 'col', class: 'num', title: `Boards with a ${metricName(metric).toLowerCase()} result` }, 'Boards'),
        h('th', { scope: 'col', class: 'num' }, '1st'),
        h('th', { scope: 'col', class: 'num' }, 'Top 3'),
        h('th', { scope: 'col' }, 'Last entry'),
      )),
      h('tbody', {}, rows.map(({ project, boards, firsts, podiums, latest }) => {
        const type = projectType(project);
        return h('tr', {},
          h('td', { class: 'project', title: project.name }, h('a', { href: toHash({ metric, project: project.id }) }, project.name)),
          h('td', { class: 'muted', title: type ? type.long : null }, type ? type.name : '–'),
          h('td', { class: 'num' }, String(boards)),
          h('td', { class: firsts ? 'num score' : 'num' }, String(firsts)),
          h('td', { class: 'num' }, String(podiums)),
          h('td', { class: 'mono' }, latest ?? '–'),
        );
      })),
    )),
  );
}

function renderBoard(data, view) {
  const { metric, deck, stake } = view;
  const other = METRICS.find((m) => m.id !== metric).id;
  const board = rankBoard(data, metric, deck, stake);
  const title = `${deckName(deck)} Deck, ${stakeName(stake)} Stake`;
  const body = board.length
    ? h('table', { class: 'board' },
        h('colgroup', {}, ['rank', 'project', 'metric', 'other', 'runs', 'seeds', 'version', 'date', 'notes'].map((c) => h('col', { class: `col-${c}` }))),
        h('thead', {}, h('tr', {},
          h('th', { scope: 'col', class: 'num' }, '#'),
          h('th', { scope: 'col' }, 'Project'),
          h('th', { scope: 'col', class: 'num', title: 'With 95% margin of error' }, metricName(metric)),
          h('th', { scope: 'col', class: 'num muted' }, metricName(other)),
          h('th', { scope: 'col', class: 'num' }, 'Runs'),
          h('th', { scope: 'col' }, 'Seeds'),
          h('th', { scope: 'col' }, 'Version'),
          h('th', { scope: 'col' }, 'Date'),
          h('th', { scope: 'col' }, 'Notes'),
        )),
        h('tbody', {}, board.map(({ rank, project, result, score, interval, closeToAbove }) => {
          const type = projectType(project);
          return h('tr', {},
            h('td', { class: 'num rank' },
              closeToAbove ? h('span', { class: 'tie', title: 'Within the margin of error of the entry above' }, '≈') : null,
              String(rank)),
            h('td', { class: 'project', title: type ? `${project.name} (${type.long})` : project.name },
              h('a', { href: toHash({ metric, project: project.id }) }, project.name),
              type ? h('span', { class: 'kind' }, type.name) : null),
            h('td', { class: 'num score' },
              formatScore(metric, score),
              interval ? h('span', { class: 'margin', title: '95% margin of error' }, formatMargin(metric, interval)) : null),
            h('td', { class: 'num muted' }, typeof result[other] === 'number' ? formatScore(other, result[other]) : '–'),
            h('td', { class: 'num' }, result.runs.toLocaleString('en-US')),
            h('td', { class: 'mono' }, seedText(result)),
            h('td', { class: 'mono' }, result.game_version),
            h('td', { class: 'mono' }, result.date),
            h('td', { class: 'notes' }, result.notes ?? ''),
          );
        })),
      )
    : h('p', { class: 'nothing' }, `No ${metricName(metric).toLowerCase()} results on this board yet.`);
  return h('section', { class: 'board-section', id: 'board', 'aria-label': title },
    h('h2', {}, title),
    h('div', { class: 'board-wrap' }, body),
  );
}

function render(data) {
  let view = parseHash(location.hash);
  const project = view.project && data.projects.find((p) => p.id === view.project);
  if (view.project && !project) view = { metric: view.metric, deck: null, stake: null };
  renderTabs(view);
  if (project) {
    document.title = `${project.name} | Balatro RL leaderboard`;
    $view.replaceChildren(...renderProject(data, view.metric, project).filter(Boolean));
    return view;
  }
  const selected = view.deck ? view : defaultBoard(data, view.metric);
  document.title = view.deck
    ? `${deckName(view.deck)} Deck, ${stakeName(view.stake)} Stake | Balatro RL leaderboard`
    : 'Balatro RL leaderboard';
  $view.replaceChildren(
    renderGrid(data, view.metric, selected),
    selected ? renderBoard(data, { metric: view.metric, ...selected }) : h('p', { class: 'nothing' }, 'No results yet.'),
    ...[renderOverview(data, view.metric)].filter(Boolean),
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

function setupTemplateCopy() {
  const button = document.getElementById('copy-template');
  const text = document.getElementById('template').textContent;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(document.getElementById('template'));
      button.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 2000);
  });
}

async function main() {
  setupTemplateCopy();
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
  renderMeta(data);
  render(data);
  addEventListener('hashchange', () => {
    const view = render(data);
    if (view.deck) document.getElementById('board')?.scrollIntoView({ block: 'nearest' });
    else if (view.project) scrollTo(0, 0);
  });
}

main();
