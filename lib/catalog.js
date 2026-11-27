const slugged = (names) => names.map((name) => ({ id: name.toLowerCase(), name }));

export const DECKS = slugged([
  'Red', 'Blue', 'Yellow', 'Green', 'Black', 'Magic', 'Nebula', 'Ghost',
  'Abandoned', 'Checkered', 'Zodiac', 'Painted', 'Anaglyph', 'Plasma', 'Erratic',
]);

export const STAKES = slugged(['White', 'Red', 'Green', 'Black', 'Blue', 'Purple', 'Orange', 'Gold']);

export const METRICS = [
  { id: 'win_rate', name: 'Win rate' },
  { id: 'mean_ante', name: 'Mean ante' },
];

// What kind of agent a project is, shown next to its name on boards.
export const PROJECT_TYPES = [
  { id: 'rl', name: 'RL', long: 'Learned policy only' },
  { id: 'hybrid', name: 'hybrid', long: 'Learned policy plus hand-written rules or search' },
  { id: 'rules', name: 'rules', long: 'Hand-written rules or search, no learning' },
];

export const SEED_MODES = ['fixed', 'random'];
