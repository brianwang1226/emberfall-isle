// Emberfall Isle: every tuning number and colour in one place.
// The camera shows a 1280x720 window onto a larger island; no rule below
// depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1500 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day: dawn, day, dusk, then night. Survive 5 nights to win. */
export const DAY_LENGTH = 150;
export const DAYS_TO_WIN = 5;

export const PLAYER = {
  radius: 16,
  speed: 230,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second; an empty belly starts eating health. */
  hungerDrain: 0.42,
  starveDrain: 4,
  /** Health regained per second beside a lit campfire or inside a shelter. */
  restHeal: 1.6,
  axeDamage: 12,
  axeRange: 78,
  swingSeconds: 0.32,
  invulnerable: 0.8,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 3,
  rockHits: 3,
  rockStone: 3,
  bushBerries: 2,
  tuftFiber: 1,
  /** Seconds before a picked bush grows berries again. */
  bushRegrow: 45,
};

/** What each building costs and does. */
export const BUILD = {
  campfire: { wood: 5, stone: 3, fiber: 0, label: 'Campfire', light: 260, repel: 150 },
  shelter: { wood: 8, stone: 0, fiber: 4, label: 'Shelter', light: 0, repel: 0 },
  spikes: { wood: 3, stone: 2, fiber: 0, label: 'Spike trap', light: 0, repel: 0 },
};

export const WOLF = {
  radius: 15,
  health: 36,
  speed: 155,
  biteDamage: 8,
  biteCooldown: 0.9,
  /** Wolves will not step inside a lit campfire's repel ring. */
  nightSpawn: 2,
  spikeDamage: 20,
};

export const SCORE = { perDay: 100, perWolf: 25, perBuild: 15, perGather: 2 };

export const PALETTE = {
  grass: '#5d8a4a',
  grassDark: '#527a41',
  grassLight: '#6b9a55',
  sand: '#d9c184',
  water: '#3f7fae',
  waterDeep: '#2f6a94',
  tree: '#2f6b33',
  treeDark: '#245627',
  trunk: '#6b4a2b',
  rock: '#8d9299',
  rockDark: '#6f747b',
  berry: '#c94f6d',
  bush: '#3e7a3a',
  fiber: '#b7c25e',
  player: '#e8b04b',
  playerDark: '#8a5a2b',
  wolf: '#5a5f6b',
  wolfDark: '#3c4048',
  fire: '#ff9a2a',
  fireCore: '#ffd94d',
  shelterWood: '#8a6238',
  shelterRoof: '#5d7a3a',
  spike: '#d8d3c3',
  night: '#0b1026',
  dusk: '#b45a3c',
  dawn: '#e8a56b',
  panel: 'rgba(12, 16, 24, 0.78)',
  panelEdge: '#3a4356',
  text: '#f2f0e6',
  muted: '#b9c0cc',
  health: '#e5534b',
  hunger: '#f2a541',
  day: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-isle.best';
