import { DECKS, STAKES, PROJECT_TYPES, SEED_MODES } from './catalog.js';

const deckIds = new Set(DECKS.map((d) => d.id));
const stakeIds = new Set(STAKES.map((s) => s.id));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const isDate = (v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;

export function validate(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['data must be an object with projects and results'];
  if (!Array.isArray(data.projects)) errors.push('projects must be an array');
  if (!Array.isArray(data.results)) errors.push('results must be an array');
  if (errors.length) return errors;

  const projectIds = new Set();
  data.projects.forEach((p, i) => {
    const at = `projects[${i}]`;
    if (!p || typeof p !== 'object') return errors.push(`${at}: must be an object`);
    if (!isStr(p.id)) errors.push(`${at}: missing id`);
    else if (projectIds.has(p.id)) errors.push(`${at}: duplicate project id "${p.id}"`);
    else projectIds.add(p.id);
    if (!isStr(p.name)) errors.push(`${at}: missing name`);
    if (p.author !== undefined && typeof p.author !== 'string') errors.push(`${at}: author must be text`);
    if (p.method !== undefined && typeof p.method !== 'string') errors.push(`${at}: method must be text`);
    if (p.type !== undefined && !PROJECT_TYPES.some((t) => t.id === p.type))
      errors.push(`${at}: type must be one of ${PROJECT_TYPES.map((t) => t.id).join(', ')}`);
    if (p.url !== undefined && !/^https?:\/\//.test(p.url)) errors.push(`${at}: url must start with http(s)://`);
  });

  const cells = new Set();
  data.results.forEach((r, i) => {
    const at = `results[${i}]`;
    if (!r || typeof r !== 'object') return errors.push(`${at}: must be an object`);
    if (!projectIds.has(r.project)) errors.push(`${at}: unknown project "${r.project}"`);
    if (!deckIds.has(r.deck)) errors.push(`${at}: unknown deck "${r.deck}"`);
    if (!stakeIds.has(r.stake)) errors.push(`${at}: unknown stake "${r.stake}"`);
    const key = `${r.project}/${r.deck}/${r.stake} on ${r.date}`;
    if (cells.has(key)) errors.push(`${at}: duplicate result for ${key}`);
    cells.add(key);
    if (!Number.isInteger(r.runs) || r.runs < 1) errors.push(`${at}: runs must be a positive integer`);
    if (!isStr(r.game_version)) errors.push(`${at}: missing game_version`);
    if (!isDate(r.date))
      errors.push(`${at}: date must be YYYY-MM-DD`);
    if (r.notes !== undefined && typeof r.notes !== 'string') errors.push(`${at}: notes must be text`);
    if (r.mean_ante_sd !== undefined) {
      if (!(isNum(r.mean_ante_sd) && r.mean_ante_sd >= 0)) errors.push(`${at}: mean_ante_sd must be a number from 0 up`);
      else if (r.mean_ante === undefined) errors.push(`${at}: mean_ante_sd needs mean_ante`);
    }
    if (r.seeds !== undefined && !SEED_MODES.includes(r.seeds)) errors.push(`${at}: seeds must be one of ${SEED_MODES.join(', ')}`);
    if (r.seed_count !== undefined) {
      if (r.seeds !== 'fixed') errors.push(`${at}: seed_count only applies when seeds is "fixed"`);
      else if (!Number.isInteger(r.seed_count) || r.seed_count < 1) errors.push(`${at}: seed_count must be a positive integer`);
    }
    if (r.win_rate === undefined && r.mean_ante === undefined) errors.push(`${at}: needs at least one metric (win_rate or mean_ante)`);
    if (r.win_rate !== undefined && !(isNum(r.win_rate) && r.win_rate >= 0 && r.win_rate <= 1))
      errors.push(`${at}: win_rate must be a number from 0 to 1`);
    if (r.mean_ante !== undefined && !(isNum(r.mean_ante) && r.mean_ante > 0))
      errors.push(`${at}: mean_ante must be a number above 0`);
  });
  return errors;
}
