// EMBER TIDE — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to fit
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 390,
  invulnerable: 1.6,
  trailEvery: 0.05,
};

export const LIVES = 3;

/** Embers are the score: collect the wave quota to raise the tide. */
export const EMBER = {
  radius: 11,
  collectRadius: 30,
  points: 10,
  maxOnField: 9,
  spawnInterval: 0.9,
  drift: 26,
};

/** Combo: every 5 embers in a row without a hit raises the multiplier, cap x5. */
export const COMBO = { perStreak: 5, max: 5 };

/** Wave quota: embers to collect before the tide rises. If the quota is not
 *  met within `seconds`, the tide rises anyway, so the game always escalates. */
export const WAVE = { baseQuota: 8, quotaPerWave: 2, clearBonus: 50, max: 12, seconds: 45 };

/** Void orbs drift across the arena and bounce off the walls. */
export const ORB = {
  radius: 20,
  speed: 105,
  speedPerWave: 16,
  spawnInterval: 2.6,
  intervalScale: 0.9,
  minInterval: 1.1,
  maxOnField: 8,
  maxPerWave: 2,
};

/** Hunter drones spawn from wave 2 and steer toward the moth. */
export const HUNTER = {
  radius: 17,
  speed: 165,
  speedPerWave: 14,
  spawnInterval: 5.5,
  intervalScale: 0.88,
  minInterval: 2.4,
  firstWave: 2,
};

/** Spike mines spawn from wave 3: they sit still, arm when you come close, then burst. */
export const MINE = {
  radius: 15,
  armRadius: 78,
  burstRadius: 96,
  armTime: 0.65,
  spawnInterval: 7.0,
  intervalScale: 0.9,
  minInterval: 3.6,
  firstWave: 3,
};

export const POWERUP = {
  radius: 15,
  spawnInterval: 11,
  lifetime: 11,
  shieldSeconds: 0, // shield lasts until it absorbs one hit
  magnetSeconds: 8,
  slowSeconds: 6,
  doubleSeconds: 10,
};

/** Seconds of slow-time: hazards move at this fraction of their speed. */
export const SLOW_FACTOR = 0.45;

export const PARTICLE_MAX = 220;

export const PALETTE = {
  backdrop: '#070a1e',
  deep: '#0b1030',
  tideA: '#123a5e',
  tideB: '#1b2a6b',
  star: '#cfe4ff',
  player: '#ffb347',
  playerCore: '#fff3c4',
  playerWing: '#ff8a3d',
  ember: '#ffd23f',
  emberGlow: '#ff9d00',
  orb: '#2a0a4a',
  orbRim: '#b45cff',
  hunter: '#ff3b5c',
  hunterEye: '#ffe9ec',
  mine: '#8f7bff',
  mineHot: '#ff4d6d',
  shield: '#4de8ff',
  magnet: '#c77dff',
  slow: '#3dffc8',
  double: '#ffe14d',
  panel: '#101736',
  panelEdge: '#3d5afe',
  text: '#f4f7ff',
  muted: '#9fb0d8',
  danger: '#ff5c7a',
  gold: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-tide.best';
