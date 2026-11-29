// The fight's rules and state, with no drawing and no browser in it: two fighters,
// their health, meter, rounds and timer, moves with startup/active/recovery,
// blocking, projectiles, hitstop, knockback and particles. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react (sound, shake)
// without the world knowing about screens or audio. Nothing here allocates after
// createFight returns.

import {
  FIELD, GRAVITY, MAX_HEALTH, MAX_METER, MOVES, PARTICLES, ROUND_TIME,
  ROUNDS_TO_WIN, FIGHTER_DEFS, METER_ON_TAKE_HIT,
} from './config.js';

export const FIGHTER_IDLE = 'idle';
export const FIGHTER_WALK = 'walk';
export const FIGHTER_JUMP = 'jump';
export const FIGHTER_ATTACK = 'attack';
export const FIGHTER_BLOCK = 'block';
export const FIGHTER_HIT = 'hit';
export const FIGHTER_KO = 'ko';
export const FIGHTER_WIN = 'win';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_PROJECTILE = 16;
export const EVENT_JUMP = 32;

const HIT_STUN = 0.32;
const BLOCK_STUN = 0.18;
const PROJECTILE_SIZE = 26;
const MAX_PROJECTILES = 4;
const MAX_PARTICLES = 96;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function fighterHitBox(fighter) {
  return { x: fighter.x - fighter.def.width / 2, y: fighter.y - fighter.def.height, width: fighter.def.width, height: fighter.def.height };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    health: MAX_HEALTH,
    meter: 0,
    state: FIGHTER_IDLE,
    stateTime: 0,
    move: null,
    moveTime: 0,
    moveHitDone: false,
    specialCooldown: 0,
    roundsWon: 0,
    onGround: true,
    flash: 0,
    walkPhase: 0,
    stunTime: HIT_STUN,
  };
}

function createParticlePool() {
  const pool = [];
  for (let index = 0; index < MAX_PARTICLES; index += 1) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#ffffff', gravity: 0 });
  }
  return pool;
}

function createProjectilePool() {
  const pool = [];
  for (let index = 0; index < MAX_PROJECTILES; index += 1) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, damage: 0, kind: 'ember' });
  }
  return pool;
}

export function createFight(random) {
  const fighters = [
    createFighter(FIGHTER_DEFS.kite, FIELD.width * 0.32, 1),
    createFighter(FIGHTER_DEFS.tusk, FIELD.width * 0.68, -1),
  ];
  const particles = createParticlePool();
  const projectiles = createProjectilePool();
  const state = {
    fighters,
    particles,
    projectiles,
    round: 1,
    timer: ROUND_TIME,
    phase: 'intro',
    phaseTime: 0,
    roundWinner: -1,
    matchWinner: -1,
    hitstop: 0,
    shake: 0,
    time: 0,
  };

  function resetFighterPositions() {
    fighters[0].x = FIELD.width * 0.32;
    fighters[1].x = FIELD.width * 0.68;
    for (const fighter of fighters) {
      fighter.y = FIELD.groundY;
      fighter.vx = 0;
      fighter.vy = 0;
      fighter.health = MAX_HEALTH;
      fighter.meter = 0;
      fighter.state = FIGHTER_IDLE;
      fighter.stateTime = 0;
      fighter.move = null;
      fighter.moveTime = 0;
      fighter.specialCooldown = 0;
      fighter.onGround = true;
      fighter.flash = 0;
    }
    fighters[0].facing = 1;
    fighters[1].facing = -1;
    for (const projectile of projectiles) projectile.active = false;
    for (const particle of particles) particle.active = false;
    state.timer = ROUND_TIME;
    state.roundWinner = -1;
    state.hitstop = 0;
    state.shake = 0;
  }

  function resetMatch() {
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    state.round = 1;
    state.matchWinner = -1;
    resetFighterPositions();
    state.phase = 'intro';
    state.phaseTime = 0;
  }

  function startRound() {
    resetFighterPositions();
    state.phase = 'intro';
    state.phaseTime = 0;
  }

  function spawnParticles(x, y, count, color, speed, gravity) {
    let made = 0;
    for (let index = 0; index < particles.length && made < count; index += 1) {
      const particle = particles[index];
      if (particle.active) continue;
      particle.active = true;
      particle.x = x;
      particle.y = y;
      const angle = random() * Math.PI * 2;
      const power = speed * (0.4 + random() * 0.8);
      particle.vx = Math.cos(angle) * power;
      particle.vy = Math.sin(angle) * power - speed * 0.35;
      particle.life = PARTICLES.life * (0.6 + random() * 0.7);
      particle.maxLife = particle.life;
      particle.size = 4 + random() * 7;
      particle.color = color;
      particle.gravity = gravity;
      made += 1;
    }
  }

  function spawnHitSparks(x, y, blocked) {
    if (blocked) spawnParticles(x, y, PARTICLES.blockBurst, '#9fd8ff', 260, 500);
    else spawnParticles(x, y, PARTICLES.hitBurst, '#ffd23f', 420, 700);
  }

  function spawnDust(x, y) {
    spawnParticles(x, y, PARTICLES.dustBurst, '#b9a8c9', 90, -40);
  }

  function startAttack(fighter, moveKey) {
    const move = MOVES[moveKey];
    if (moveKey === 'special') {
      if (fighter.meter < move.meterCost || fighter.specialCooldown > 0) return false;
      fighter.meter -= move.meterCost;
      fighter.specialCooldown = move.cooldown;
    }
    fighter.state = FIGHTER_ATTACK;
    fighter.stateTime = 0;
    fighter.move = moveKey;
    fighter.moveTime = 0;
    fighter.moveHitDone = false;
    return true;
  }

  function fireProjectile(fighter, ownerIndex) {
    for (const projectile of projectiles) {
      if (projectile.active) continue;
      projectile.active = true;
      projectile.x = fighter.x + fighter.facing * (fighter.def.width / 2 + 20);
      projectile.y = fighter.y - fighter.def.height * 0.62;
      projectile.vx = fighter.facing * MOVES.special.projectileSpeed;
      projectile.owner = ownerIndex;
      projectile.damage = MOVES.special.projectileDamage;
      projectile.kind = fighter.def.id === 'kite' ? 'ember' : 'stone';
      return;
    }
  }

  function applyHit(attackerIndex, defender, move, hitX, hitY) {
    const blocked = defender.state === FIGHTER_BLOCK && defender.onGround;
    let events = 0;
    if (blocked) {
      defender.health = Math.max(0, defender.health - move.blockChip);
      defender.state = FIGHTER_HIT;
      defender.stateTime = 0;
      defender.stunTime = BLOCK_STUN;
      defender.move = null;
      defender.vx = move.knockback * 0.4 * attackerIndexSign(attackerIndex, defender);
      spawnHitSparks(hitX, hitY, true);
      events |= EVENT_BLOCKED;
    } else {
      defender.health = Math.max(0, defender.health - move.damage);
      defender.state = FIGHTER_HIT;
      defender.stateTime = 0;
      defender.stunTime = HIT_STUN;
      defender.move = null;
      defender.vx = move.knockback * attackerIndexSign(attackerIndex, defender);
      defender.flash = 0.12;
      spawnHitSparks(hitX, hitY, false);
      events |= EVENT_HIT;
    }
    attackerMeterGain(attackerIndex, move.meterGain);
    defender.meter = Math.min(MAX_METER, defender.meter + METER_ON_TAKE_HIT);
    state.hitstop = Math.max(state.hitstop, move.hitstop);
    state.shake = Math.max(state.shake, blocked ? 3 : 7);
    if (defender.health <= 0) {
      defender.state = FIGHTER_KO;
      defender.stateTime = 0;
      events |= EVENT_KO;
    }
    return events;
  }

  function attackerIndexSign(attackerIndex, defender) {
    return fighters[attackerIndex].x < defender.x ? 1 : -1;
  }

  function attackerMeterGain(attackerIndex, amount) {
    fighters[attackerIndex].meter = Math.min(MAX_METER, fighters[attackerIndex].meter + amount);
  }

  function endRound(winnerIndex) {
    state.roundWinner = winnerIndex;
    fighters[winnerIndex].roundsWon += 1;
    fighters[winnerIndex].state = FIGHTER_WIN;
    fighters[winnerIndex].stateTime = 0;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    if (fighters[winnerIndex].roundsWon >= ROUNDS_TO_WIN) state.matchWinner = winnerIndex;
  }

  function tryMoveHit(attackerIndex, dt) {
    const attacker = fighters[attackerIndex];
    const defender = fighters[1 - attackerIndex];
    if (attacker.state !== FIGHTER_ATTACK || attacker.move === null || attacker.moveHitDone) return 0;
    const move = MOVES[attacker.move];
    if (attacker.moveTime < move.startup || attacker.moveTime > move.startup + move.active) return 0;
    if (attacker.move === 'special') {
      if (!attacker.moveHitDone) {
        attacker.moveHitDone = true;
        fireProjectile(attacker, attackerIndex);
        return EVENT_PROJECTILE;
      }
      return 0;
    }
    const reach = attacker.def.width / 2 + move.range;
    const hitBox = {
      x: attacker.facing === 1 ? attacker.x : attacker.x - reach,
      y: attacker.y - attacker.def.height * 0.95,
      width: reach,
      height: attacker.def.height * 0.75,
    };
    if (!boxesOverlap(hitBox, fighterHitBox(defender))) return 0;
    if (defender.state === FIGHTER_KO) return 0;
    attacker.moveHitDone = true;
    const hitX = defender.x - defender.facing * defender.def.width * 0.3;
    const hitY = defender.y - defender.def.height * 0.6;
    return applyHit(attackerIndex, defender, move, hitX, hitY);
  }

  function stepFighter(fighter, index, dt, input) {
    if (fighter.state === FIGHTER_KO || fighter.state === FIGHTER_WIN) {
      fighter.stateTime += dt;
      return;
    }
    if (fighter.specialCooldown > 0) fighter.specialCooldown -= dt;
    if (fighter.flash > 0) fighter.flash -= dt;
    fighter.stateTime += dt;

    if (fighter.state === FIGHTER_ATTACK) {
      const move = MOVES[fighter.move];
      fighter.moveTime += dt;
      fighter.vx = 0;
      if (fighter.moveTime >= move.startup + move.active + move.recovery) {
        fighter.state = FIGHTER_IDLE;
        fighter.stateTime = 0;
        fighter.move = null;
      }
      return;
    }
    if (fighter.state === FIGHTER_HIT) {
      // Knockback slides the fighter, then friction stops it; the stun ends on its own clock.
      fighter.vx *= Math.max(0, 1 - dt * 6);
      if (fighter.stateTime >= fighter.stunTime) {
        fighter.state = FIGHTER_IDLE;
        fighter.stateTime = 0;
        fighter.vx = 0;
      }
      return;
    }

    const other = fighters[1 - index];
    fighter.facing = other.x >= fighter.x ? 1 : -1;

    if (!fighter.onGround) {
      fighter.state = FIGHTER_JUMP;
      return;
    }
    if (input.block) {
      fighter.state = FIGHTER_BLOCK;
      fighter.vx = 0;
      return;
    }
    if (input.jump) {
      fighter.vy = -fighter.def.jumpSpeed;
      fighter.onGround = false;
      fighter.state = FIGHTER_JUMP;
      fighter.stateTime = 0;
      spawnDust(fighter.x, FIELD.groundY);
      return EVENT_JUMP;
    }
    if (input.jab) {
      startAttack(fighter, 'jab');
      return 0;
    }
    if (input.heavy) {
      startAttack(fighter, 'heavy');
      return 0;
    }
    if (input.special) {
      startAttack(fighter, 'special');
      return 0;
    }
    if (input.direction !== 0) {
      fighter.state = FIGHTER_WALK;
      fighter.vx = input.direction * fighter.def.walkSpeed;
      fighter.walkPhase += dt * 10;
    } else {
      fighter.state = FIGHTER_IDLE;
      fighter.vx = 0;
    }
    return 0;
  }

  function stepPhysics(fighter, dt) {
    if (fighter.state === FIGHTER_KO) return;
    fighter.vy += GRAVITY * dt;
    fighter.x += fighter.vx * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= FIELD.groundY) {
      if (!fighter.onGround && fighter.vy > 300) spawnDust(fighter.x, FIELD.groundY);
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === FIGHTER_JUMP) {
        fighter.state = FIGHTER_IDLE;
        fighter.stateTime = 0;
      }
    } else {
      fighter.onGround = false;
    }
    // Keep fighters on the bridge and apart: bodies never pass through each other.
    const half = fighter.def.width / 2;
    fighter.x = clamp(fighter.x, 60 + half, FIELD.width - 60 - half);
  }

  function separateFighters() {
    const a = fighters[0];
    const b = fighters[1];
    const minGap = (a.def.width + b.def.width) / 2 + 6;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap && a.state !== FIGHTER_KO && b.state !== FIGHTER_KO) {
      const push = (minGap - Math.abs(gap)) / 2;
      const sign = gap >= 0 ? 1 : -1;
      a.x = clamp(a.x - push * sign, 60 + a.def.width / 2, FIELD.width - 60 - a.def.width / 2);
      b.x = clamp(b.x + push * sign, 60 + b.def.width / 2, FIELD.width - 60 - b.def.width / 2);
    }
  }

  function stepProjectiles(dt) {
    let events = 0;
    for (const projectile of projectiles) {
      if (!projectile.active) continue;
      projectile.x += projectile.vx * dt;
      if (projectile.x < 30 || projectile.x > FIELD.width - 30) {
        projectile.active = false;
        continue;
      }
      const target = fighters[1 - projectile.owner];
      if (target.state === FIGHTER_KO) continue;
      const box = {
        x: projectile.x - PROJECTILE_SIZE / 2,
        y: projectile.y - PROJECTILE_SIZE / 2,
        width: PROJECTILE_SIZE,
        height: PROJECTILE_SIZE,
      };
      if (!boxesOverlap(box, fighterHitBox(target))) continue;
      projectile.active = false;
      const blocked = target.state === FIGHTER_BLOCK && target.onGround;
      if (blocked) {
        target.health = Math.max(0, target.health - 1);
        target.state = FIGHTER_HIT;
        target.stateTime = 0;
        target.stunTime = BLOCK_STUN;
        spawnHitSparks(projectile.x, projectile.y, true);
        events |= EVENT_BLOCKED;
      } else {
        target.health = Math.max(0, target.health - projectile.damage);
        target.state = FIGHTER_HIT;
        target.stateTime = 0;
        target.stunTime = HIT_STUN;
        target.vx = (projectile.vx > 0 ? 1 : -1) * 220;
        target.flash = 0.12;
        spawnHitSparks(projectile.x, projectile.y, false);
        state.hitstop = Math.max(state.hitstop, 0.06);
        state.shake = Math.max(state.shake, 6);
        events |= EVENT_HIT;
      }
      fighters[projectile.owner].meter = Math.min(MAX_METER, fighters[projectile.owner].meter + 8);
      target.meter = Math.min(MAX_METER, target.meter + METER_ON_TAKE_HIT);
      if (target.health <= 0) {
        target.state = FIGHTER_KO;
        target.stateTime = 0;
        events |= EVENT_KO;
      }
    }
    return events;
  }

  function stepParticles(dt) {
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
  }

  /**
   * One fixed step. `inputs` is [{direction, block, jump, jab, heavy, special} x2].
   * During the intro the fighters cannot move; during roundEnd the winner poses.
   * Returns EVENT_* flags for the caller (sound, announcements).
   */
  function step(dt, inputs) {
    let events = 0;
    state.time += dt;
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      stepParticles(dt);
      return 0;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);

    if (state.phase === 'intro') {
      state.phaseTime += dt;
      stepParticles(dt);
      if (state.phaseTime >= 1.1) {
        state.phase = 'fight';
        state.phaseTime = 0;
      }
      return 0;
    }
    if (state.phase === 'roundEnd') {
      state.phaseTime += dt;
      for (const fighter of fighters) {
        fighter.stateTime += dt;
        if (fighter.flash > 0) fighter.flash -= dt;
      }
      stepParticles(dt);
      if (state.phaseTime >= 2.2) {
        if (state.matchWinner >= 0) {
          state.phase = 'matchEnd';
          state.phaseTime = 0;
        } else {
          state.round += 1;
          startRound();
        }
      }
      return 0;
    }
    if (state.phase === 'matchEnd') {
      state.phaseTime += dt;
      stepParticles(dt);
      return 0;
    }

    // Fight phase: the timer runs, then the fighters move and hit.
    state.phaseTime += dt;
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = 0;
      const winner = fighters[0].health === fighters[1].health
        ? (fighters[0].x < fighters[1].x ? 0 : 1)
        : (fighters[0].health > fighters[1].health ? 0 : 1);
      endRound(winner);
      return EVENT_ROUND_END;
    }

    for (let index = 0; index < 2; index += 1) {
      const result = stepFighter(fighters[index], index, dt, inputs[index]);
      if (typeof result === 'number') events |= result;
    }
    for (let index = 0; index < 2; index += 1) {
      events |= tryMoveHit(index, dt);
      stepPhysics(fighters[index], dt);
    }
    separateFighters();
    events |= stepProjectiles(dt);
    stepParticles(dt);

    // A knockout ends the round at once.
    for (let index = 0; index < 2; index += 1) {
      if (fighters[index].state === FIGHTER_KO && state.phase === 'fight') {
        endRound(1 - index);
        events |= EVENT_ROUND_END;
        break;
      }
    }
    return events;
  }

  resetMatch();
  return { state, resetMatch, startRound, step, spawnHitSparks, spawnDust };
}
