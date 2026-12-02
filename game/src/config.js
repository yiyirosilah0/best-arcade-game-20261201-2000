// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 540,
  /** Seconds of invulnerability after a hit. */
  invulnerable: 2,
  /** Seconds between bolts while firing. */
  fireInterval: 0.14,
  /** Seconds a double-shot power-up lasts. */
  doubleShotSeconds: 12,
};

export const LIVES = 3;
export const MAX_LIVES = 5;

/** Enemy kinds, each with its own shape, motion and score value. */
export const ENEMY = {
  rock: { hp: 1, radius: 26, points: 50, speedMin: 95, speedMax: 165, weight: 10 },
  spinner: { hp: 2, radius: 20, points: 100, speedMin: 120, speedMax: 170, weight: 6 },
  comet: { hp: 1, radius: 16, points: 75, speedMin: 260, speedMax: 340, weight: 5 },
  mine: { hp: 3, radius: 22, points: 150, speedMin: 55, speedMax: 80, weight: 3 },
};

/** A star-parcel: the cargo the courier is paid to deliver. */
export const PARCEL = {
  radius: 14,
  speed: 72,
  points: 100,
  /** Seconds between parcel spawns. */
  interval: 2.1,
};

/** Combo: each score within the window adds to the chain; the multiplier grows with it. */
export const COMBO = { windowSeconds: 4, perMultiplier: 8, maxMultiplier: 5 };

/** Wave tuning: kills needed to clear a wave, and how spawns speed up with it. */
export const WAVE = {
  killsBase: 8,
  killsPerWave: 6,
  spawnIntervalStart: 0.72,
  spawnIntervalPerWave: 0.06,
  spawnIntervalMin: 0.28,
  speedPerWave: 9,
  /** Seconds the WAVE N banner holds between waves. */
  bannerSeconds: 2.5,
  /** Wave-clear bonus: 200 + 100 per wave just cleared. */
  bonusBase: 200,
  bonusPerWave: 100,
  /** Mines start shooting orbs at this wave. */
  minesShootAtWave: 3,
};

/** Power-ups dropped by destroyed enemies. */
export const POWERUP = {
  radius: 13,
  speed: 85,
  /** Chance a destroyed enemy drops any power-up. */
  dropChance: 0.08,
  /** Chance a dropped power-up is an extra life (the rest split shield / double-shot). */
  lifeChance: 0.2,
  kinds: ['shield', 'double', 'life'],
};

export const PALETTE = {
  backdropTop: '#0b1026',
  backdropBottom: '#1a0b2e',
  nebulaPink: '#ff2e88',
  nebulaTeal: '#00e5c7',
  nebulaViolet: '#7b2fff',
  star: '#ffffff',
  player: '#37e6ff',
  playerGlow: '#00b3d6',
  bullet: '#ffe45e',
  rock: '#b08968',
  rockDark: '#6b4a2f',
  spinner: '#ff4fd8',
  comet: '#ff9f1c',
  mine: '#ff3b30',
  orb: '#ff5c8a',
  parcel: '#ffd23f',
  parcelGlow: '#ff9d00',
  shield: '#4dffc3',
  life: '#ff5c7a',
  panel: '#12172b',
  panelEdge: '#2c3a5e',
  text: '#f2f5ff',
  muted: '#9aa7c7',
  danger: '#ff5c5c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'comet-courier.best';
