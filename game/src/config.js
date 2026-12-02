// VOID BLOOM tuning: every number and colour the game uses, in one place. The arena is a fixed
// 1280x720 logical field; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720, wall: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 330,
  accel: 2600,
  fireRate: 7.5, // shots per second
  rapidFireRate: 13,
  bulletSpeed: 780,
  bulletRadius: 5,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.15,
  invulnerable: 2.0,
  lives: 3,
  maxLives: 5,
};

export const COMBO = {
  window: 3.2, // seconds a chain survives without a kill or a seed
  perStep: 8, // kills per multiplier step
  maxMultiplier: 8,
  grazePoints: 5,
  grazeRadius: 34,
};

/** Enemy kinds: hit points, speed, size, score and the wave budget each one costs. */
export const ENEMIES = {
  drifter: { hp: 2, speed: 118, radius: 16, score: 60, cost: 1, color: '#ff5d8f' },
  mite: { hp: 1, speed: 205, radius: 10, score: 30, cost: 1, color: '#ffb35d' },
  weaver: { hp: 3, speed: 132, radius: 15, score: 90, cost: 2, color: '#c792ff' },
  splitter: { hp: 3, speed: 88, radius: 21, score: 120, cost: 3, color: '#5dffb0' },
  spitter: { hp: 3, speed: 96, radius: 17, score: 150, cost: 3, color: '#5dd6ff' },
  bulwark: { hp: 14, speed: 52, radius: 30, score: 320, cost: 6, color: '#ffe45d' },
  boss: { hp: 170, speed: 62, radius: 54, score: 5000, cost: 0, color: '#ff3d5e' },
};

export const WAVE = {
  baseBudget: 8,
  budgetPerWave: 7,
  spawnInterval: 0.38,
  bannerTime: 2.0,
  intermission: 2.6,
  bossEvery: 5,
};

export const PICKUPS = {
  seed: { score: 10, radius: 9, life: 9 },
  spread: { seconds: 14 },
  rapid: { seconds: 12 },
  shield: { seconds: 999 },
  magnet: { seconds: 12 },
  bomb: { seconds: 0 },
  life: { seconds: 0 },
  dropChance: 0.11,
  magnetRadius: 190,
  magnetSpeed: 460,
};

export const PALETTE = {
  void: '#0a0618',
  deep: '#140b2e',
  nebulaA: 'rgba(124,58,237,0.20)',
  nebulaB: 'rgba(219,39,119,0.13)',
  nebulaC: 'rgba(14,116,233,0.14)',
  wall: '#3b2a6e',
  wallGlow: '#7c5cff',
  player: '#8ef7ff',
  playerCore: '#e8feff',
  flame: '#ffb35d',
  bullet: '#aefcff',
  orb: '#ff4dd2',
  seed: '#ffe97a',
  text: '#f4f0ff',
  muted: '#a79fd0',
  panel: 'rgba(16,10,38,0.88)',
  danger: '#ff3d5e',
  good: '#5dffb0',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Segoe UI", system-ui, sans-serif';

export const BEST_KEY = 'voidbloom.best';
export const MUTE_KEY = 'voidbloom.muted';
