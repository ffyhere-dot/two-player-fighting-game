// The screenshot scenes behind ?shot=title|fight|special|ko (with &seed=N).
// Each one stages a real fight state — the title screen, a jab landing with sparks,
// a special projectile mid-flight, a knockout with the winner posing — then paints
// it twice and sets window.__shotReady, so a screenshot is the same frame every run.

import { FIELD } from './config.js';
import { FIGHTER_ATTACK, FIGHTER_HIT, FIGHTER_KO, FIGHTER_WIN } from './world.js';
import { SCREEN_FIGHT, SCREEN_TITLE } from './render.js';

function setFighter(fighter, x, facing, state, move, moveTime, health, meter) {
  fighter.x = x;
  fighter.y = FIELD.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.state = state;
  fighter.stateTime = 0.2;
  fighter.move = move;
  fighter.moveTime = moveTime;
  fighter.moveHitDone = true;
  fighter.health = health;
  fighter.meter = meter;
  fighter.onGround = true;
  fighter.flash = 0;
}

/**
 * Set `fight` to the named scene and return the screen to draw over it.
 * Unknown names stage the title, as ?shot= with no name does.
 */
export function stageShot(name, fight) {
  const state = fight.state;
  const kite = state.fighters[0];
  const tusk = state.fighters[1];

  if (name === 'fight') {
    // Mid-round: Kite's jab connects on Tusk's guard, sparks flying, both bars hurt.
    state.phase = 'fight';
    state.phaseTime = 1.5;
    state.round = 1;
    state.timer = 47;
    setFighter(kite, 500, 1, FIGHTER_ATTACK, 'jab', 0.1, 82, 42);
    setFighter(tusk, 600, -1, FIGHTER_HIT, null, 0, 64, 55);
    tusk.vx = 120;
    kite.roundsWon = 0;
    tusk.roundsWon = 0;
    // A dense burst at the point of contact, so the hit reads at a glance.
    fight.spawnHitSparks(600, 470, false);
    fight.spawnHitSparks(612, 486, false);
    return { screen: SCREEN_FIGHT };
  }

  if (name === 'special') {
    // Round 2: Tusk hurls a stone while Kite's ember is already in the air.
    state.phase = 'fight';
    state.phaseTime = 2.0;
    state.round = 2;
    state.timer = 38;
    setFighter(kite, 430, 1, FIGHTER_ATTACK, 'special', 0.2, 58, 12);
    setFighter(tusk, 850, -1, FIGHTER_ATTACK, 'special', 0.18, 71, 8);
    kite.roundsWon = 1;
    tusk.roundsWon = 0;
    const ember = state.projectiles[0];
    ember.active = true;
    ember.x = 560;
    ember.y = 470;
    ember.vx = 620;
    ember.owner = 0;
    ember.damage = 9;
    ember.kind = 'ember';
    const stone = state.projectiles[1];
    stone.active = true;
    stone.x = 730;
    stone.y = 460;
    stone.vx = -620;
    stone.owner = 1;
    stone.damage = 9;
    stone.kind = 'stone';
    return { screen: SCREEN_FIGHT };
  }

  if (name === 'ko') {
    // Match point: Tusk is down, Kite raises a fist, the K.O. banner is up.
    state.phase = 'roundEnd';
    state.phaseTime = 0.4;
    state.round = 3;
    state.timer = 21;
    setFighter(kite, 520, 1, FIGHTER_WIN, null, 0, 46, 88);
    setFighter(tusk, 800, -1, FIGHTER_KO, null, 0, 0, 60);
    tusk.stateTime = 1.2;
    kite.roundsWon = 1;
    tusk.roundsWon = 1;
    state.roundWinner = 0;
    state.matchWinner = 0;
    fight.spawnHitSparks(800, 540, false);
    fight.spawnDust(800, 600);
    return { screen: SCREEN_FIGHT };
  }

  // Title: both fighters idle on the bridge under the lanterns.
  state.phase = 'intro';
  state.phaseTime = 0;
  state.round = 1;
  state.timer = 60;
  setFighter(kite, 330, 1, 'idle', null, 0, 100, 0);
  setFighter(tusk, 950, -1, 'idle', null, 0, 100, 0);
  kite.roundsWon = 0;
  tusk.roundsWon = 0;
  return { screen: SCREEN_TITLE };
}
