import { DECKS, STAKES, METRICS } from './catalog.js';

const has = (list, id) => list.some((x) => x.id === id);

export function parseHash(hash) {
  const [metric, deck, stake] = hash.replace(/^#/, '').split('/');
  if (!has(METRICS, metric)) return { metric: METRICS[0].id, deck: null, stake: null };
  if (has(DECKS, deck) && has(STAKES, stake)) return { metric, deck, stake };
  return { metric, deck: null, stake: null };
}

export function toHash({ metric, deck, stake }) {
  return deck && stake ? `#${metric}/${deck}/${stake}` : `#${metric}`;
}

export function safeHref(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null;
}
