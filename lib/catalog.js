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
