// Ember Clash — every tuning number, fighter definition and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round timer; a timeout gives the round to the healthier fighter. */
export const ROUND_TIME = 60;

/** Rounds a fighter must win to take the match (best of 3). */
export const ROUNDS_TO_WIN = 2;

export const MAX_HEALTH = 100;
export const MAX_METER = 100;

/** Walk speed, jump power and gravity, per fighter (the fox is quicker, the boar heavier). */
export const FIGHTER_DEFS = {
  kite: {
    id: 'kite',
    name: 'KITE',
    title: 'the Ember Fox',
    body: '#e07830',
    belly: '#f7c873',
    dark: '#8a3d16',
    accent: '#ffb347',
    width: 64,
    height: 132,
    walkSpeed: 340,
    jumpSpeed: 820,
    weight: 1.0,
  },
  tusk: {
    id: 'tusk',
    name: 'TUSK',
    title: 'the Stone Boar',
    body: '#7a6a58',
    belly: '#a89880',
    dark: '#453a2e',
    accent: '#d8c49a',
    width: 92,
    height: 148,
    walkSpeed: 250,
    jumpSpeed: 700,
    weight: 1.35,
  },
};

/**
 * Every move, per fighter. startup/active/recovery are in seconds.
 * range is the reach of the hit box in front of the fighter's chest.
 * damage is health lost on a clean hit; blockChip is what a block still lets through.
 * knockback is the shove in px/s; hitstop is the freeze on a clean hit, in seconds.
 */
export const MOVES = {
  jab: {
    name: 'Quick Jab',
    startup: 0.07,
    active: 0.08,
    recovery: 0.16,
    range: 78,
    damage: 5,
    blockChip: 1,
    knockback: 140,
    hitstop: 0.05,
    meterGain: 7,
  },
  heavy: {
    name: 'Heavy Swing',
    startup: 0.20,
    active: 0.10,
    recovery: 0.34,
    range: 118,
    damage: 13,
    blockChip: 2,
    knockback: 320,
    hitstop: 0.09,
    meterGain: 12,
  },
  special: {
    name: 'Ember Toss',
    startup: 0.16,
    active: 0.06,
    recovery: 0.30,
    range: 52,
    damage: 0,
    blockChip: 0,
    knockback: 60,
    hitstop: 0.04,
    meterGain: 0,
    meterCost: 30,
    projectileSpeed: 620,
    projectileDamage: 9,
    cooldown: 1.1,
  },
};

export const GRAVITY = 2100;
export const BLOCK_DAMAGE_FACTOR = 0;
export const METER_ON_TAKE_HIT = 5;

/** Hit sparks and dust: how many particles a burst makes and how long they live. */
export const PARTICLES = { hitBurst: 24, blockBurst: 10, dustBurst: 6, life: 0.45 };

export const PALETTE = {
  backdrop: '#1a1226',
  skyTop: '#2b1d4e',
  skyMid: '#7a3b5e',
  skyLow: '#e07830',
  sun: '#ffd9a0',
  mountainFar: '#4a2c5e',
  mountainNear: '#33204a',
  bridgeWood: '#6b4226',
  bridgeWoodDark: '#4a2c18',
  bridgeRope: '#c9a86a',
  ground: '#2e1f38',
  groundLine: '#4a3358',
  lanternGlow: '#ffb347',
  lanternRed: '#c93b2e',
  panel: '#241a33',
  panelEdge: '#ffb347',
  text: '#fdf6e9',
  muted: '#c9b8d8',
  healthBack: '#3a2b4a',
  healthKite: '#ff8c2e',
  healthTusk: '#8fb8d8',
  meter: '#ffd23f',
  koRed: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
