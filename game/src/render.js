// Drawing only: the fight's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Every fighter is drawn from canvas shapes (no image files): Kite
// the ember fox is slim, orange and pointy-eared; Tusk the stone boar is broad,
// grey-brown and tusked, so the two read apart at a glance. The stage is a lantern
// bridge at dusk: gradient sky, low sun, mountain ridges, wooden planks and ropes,
// paper lanterns swaying over the fighters.

import { FIELD, FONT, MAX_HEALTH, MAX_METER, PALETTE, ROUNDS_TO_WIN } from './config.js';
import { FIGHTER_ATTACK, FIGHTER_BLOCK, FIGHTER_HIT, FIGHTER_JUMP, FIGHTER_KO, FIGHTER_WALK, FIGHTER_WIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** On-screen buttons, in logical coordinates; main.js tests clicks against them. */
export const BUTTONS = {
  start: { id: 'start', x: 490, y: 560, width: 300, height: 64 },
  help: { id: 'help', x: 490, y: 636, width: 300, height: 44 },
  rematch: { id: 'rematch', x: 490, y: 520, width: 300, height: 64 },
  menu: { id: 'menu', x: 490, y: 600, width: 300, height: 44 },
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Convert a click in canvas CSS pixels to logical playfield coordinates. */
  function toLogical(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (clientX * ratio - view.x) / view.scale,
      y: (clientY * ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.arcTo(x + width, y, x + width, y + radius, radius);
    context.lineTo(x + width, y + height - radius);
    context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
    context.lineTo(x + radius, y + height);
    context.arcTo(x, y + height, x, y + height - radius, radius);
    context.lineTo(x, y + radius);
    context.arcTo(x, y, x + radius, y, radius);
    context.closePath();
  }

  // ---- the stage: dusk sky, sun, ridges, bridge, lanterns ----

  function drawSky(time) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.45, PALETTE.skyMid);
    sky.addColorStop(0.75, PALETTE.skyLow);
    sky.addColorStop(1, PALETTE.ground);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Low sun with a soft halo.
    const sunX = 640;
    const sunY = 330;
    const halo = context.createRadialGradient(sunX, sunY, 10, sunX, sunY, 180);
    halo.addColorStop(0, 'rgba(255, 217, 160, 0.85)');
    halo.addColorStop(1, 'rgba(255, 217, 160, 0)');
    context.fillStyle = halo;
    context.fillRect(sunX - 180, sunY - 180, 360, 360);
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(sunX, sunY, 54, 0, Math.PI * 2);
    context.fill();

    // Two mountain ridges, the near one darker.
    context.fillStyle = PALETTE.mountainFar;
    context.beginPath();
    context.moveTo(0, 470);
    context.lineTo(180, 330);
    context.lineTo(360, 450);
    context.lineTo(560, 300);
    context.lineTo(760, 450);
    context.lineTo(960, 320);
    context.lineTo(1140, 440);
    context.lineTo(1280, 380);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.mountainNear;
    context.beginPath();
    context.moveTo(0, 520);
    context.lineTo(140, 420);
    context.lineTo(320, 510);
    context.lineTo(520, 410);
    context.lineTo(720, 520);
    context.lineTo(920, 430);
    context.lineTo(1120, 520);
    context.lineTo(1280, 460);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.closePath();
    context.fill();
    void time;
  }

  function drawLantern(x, y, time, phase) {
    const sway = Math.sin(time * 1.2 + phase) * 4;
    context.save();
    context.translate(x + sway, y);
    context.strokeStyle = PALETTE.bridgeRope;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -46);
    context.lineTo(0, -18);
    context.stroke();
    const glow = context.createRadialGradient(0, 0, 4, 0, 0, 46);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    context.fillStyle = glow;
    context.fillRect(-46, -46, 92, 92);
    context.fillStyle = PALETTE.lanternRed;
    context.beginPath();
    context.ellipse(0, 0, 17, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffd9a0';
    context.fillRect(-3, -22, 6, 44);
    context.fillStyle = '#7a1f16';
    context.fillRect(-8, -26, 16, 5);
    context.fillRect(-8, 21, 16, 5);
    context.restore();
  }

  function drawBridge(time) {
    // Wooden planks across the fighting ground, ropes along the sides.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
    for (let x = 0; x < FIELD.width; x += 64) {
      context.fillStyle = x % 128 === 0 ? PALETTE.bridgeWood : PALETTE.bridgeWoodDark;
      context.fillRect(x + 2, FIELD.groundY + 4, 60, 116);
      context.fillStyle = 'rgba(0, 0, 0, 0.25)';
      context.fillRect(x + 2, FIELD.groundY + 4, 60, 5);
    }
    // Side ropes sagging between posts.
    context.strokeStyle = PALETTE.bridgeRope;
    context.lineWidth = 4;
    for (const y of [540, 566]) {
      context.beginPath();
      context.moveTo(0, y);
      for (let x = 0; x <= FIELD.width; x += 160) {
        context.quadraticCurveTo(x + 80, y + 14, x + 160, y);
      }
      context.stroke();
    }
    for (const x of [40, 320, 640, 960, 1240]) {
      context.fillStyle = PALETTE.bridgeWoodDark;
      context.fillRect(x - 5, 520, 10, 84);
    }
    drawLantern(200, 500, time, 0);
    drawLantern(1080, 500, time, 2.1);
    drawLantern(640, 470, time, 4.2);
  }

  // ---- the fighters: hand-drawn canvas figures ----

  function drawFighterShadow(fighter) {
    const lift = clamp((FIELD.groundY - fighter.y) / 220, 0, 1);
    const width = fighter.def.width * (1 - lift * 0.35);
    context.fillStyle = `rgba(0, 0, 0, ${0.35 - lift * 0.2})`;
    context.beginPath();
    context.ellipse(fighter.x, FIELD.groundY + 8, width / 2, 8, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawKite(fighter, time) {
    const def = fighter.def;
    const bob = fighter.state === FIGHTER_WALK ? Math.abs(Math.sin(fighter.walkPhase)) * 4 : Math.sin(time * 2.2) * 2;
    const lean = fighter.state === FIGHTER_HIT ? -0.35 : fighter.state === FIGHTER_ATTACK && fighter.move === 'heavy' ? 0.22 : 0.06;
    context.save();
    context.translate(fighter.x, fighter.y - bob);
    context.scale(fighter.facing, 1);
    context.rotate(lean);
    if (fighter.flash > 0) context.globalAlpha = 0.55;
    const body = fighter.flash > 0 ? '#ffffff' : def.body;
    const belly = fighter.flash > 0 ? '#ffe9c9' : def.belly;
    // Tail, sweeping behind.
    context.strokeStyle = body;
    context.lineWidth = 13;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-14, -58);
    context.quadraticCurveTo(-52, -66 + Math.sin(time * 3) * 5, -58, -34);
    context.stroke();
    context.fillStyle = belly;
    context.beginPath();
    context.arc(-58, -34, 8, 0, Math.PI * 2);
    context.fill();
    // Legs.
    const step = fighter.state === FIGHTER_WALK ? Math.sin(fighter.walkPhase) * 10 : 0;
    context.fillStyle = def.dark;
    context.fillRect(-12 + step, -34, 9, 34);
    context.fillRect(4 - step, -34, 9, 34);
    // Body: slim torso leaning forward.
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(-16, -96);
    context.quadraticCurveTo(18, -100, 20, -62);
    context.quadraticCurveTo(16, -30, -14, -30);
    context.quadraticCurveTo(-22, -64, -16, -96);
    context.fill();
    context.fillStyle = belly;
    context.beginPath();
    context.ellipse(6, -62, 9, 26, 0.1, 0, Math.PI * 2);
    context.fill();
    // Head with pointy ears and a snout.
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(-6, -132);
    context.lineTo(-2, -158);
    context.lineTo(8, -134);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(14, -132);
    context.lineTo(20, -156);
    context.lineTo(28, -130);
    context.closePath();
    context.fill();
    context.beginPath();
    context.arc(10, -112, 17, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = belly;
    context.beginPath();
    context.moveTo(22, -116);
    context.lineTo(38, -110);
    context.lineTo(22, -104);
    context.closePath();
    context.fill();
    context.fillStyle = '#1c1210';
    context.beginPath();
    context.arc(36, -110, 3, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(14, -116, 3.4, 0, Math.PI * 2);
    context.fill();
    // Arms by pose.
    drawKiteArms(fighter, body, def);
    context.restore();
  }

  function drawKiteArms(fighter, body, def) {
    context.strokeStyle = body;
    context.lineCap = 'round';
    if (fighter.state === FIGHTER_BLOCK) {
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(8, -88);
      context.lineTo(30, -96);
      context.moveTo(6, -72);
      context.lineTo(28, -76);
      context.stroke();
      context.strokeStyle = def.accent;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(32, -86, 22, -1.2, 1.2);
      context.stroke();
      return;
    }
    if (fighter.state === FIGHTER_ATTACK && fighter.move === 'jab') {
      const reach = fighter.moveTime < MOVES_JAB_ACTIVE ? 34 : 26;
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(10, -84);
      context.lineTo(10 + reach, -84);
      context.stroke();
      context.fillStyle = def.accent;
      context.beginPath();
      context.arc(10 + reach, -84, 7, 0, Math.PI * 2);
      context.fill();
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(6, -70);
      context.lineTo(20, -58);
      context.stroke();
      return;
    }
    if (fighter.state === FIGHTER_ATTACK && fighter.move === 'heavy') {
      const swing = Math.sin(Math.min(1, fighter.moveTime / 0.3) * Math.PI) * 30;
      context.lineWidth = 10;
      context.beginPath();
      context.moveTo(8, -88);
      context.quadraticCurveTo(30, -120 - swing, 44, -84);
      context.stroke();
      context.fillStyle = def.accent;
      context.beginPath();
      context.arc(44, -84, 8, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (fighter.state === FIGHTER_ATTACK && fighter.move === 'special') {
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(10, -84);
      context.lineTo(36, -92);
      context.stroke();
      context.fillStyle = '#ff9a2e';
      context.beginPath();
      context.arc(42, -94, 9 + Math.sin(fighter.moveTime * 30) * 2, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (fighter.state === FIGHTER_HIT) {
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(6, -88);
      context.lineTo(-14, -104);
      context.moveTo(6, -70);
      context.lineTo(-10, -56);
      context.stroke();
      return;
    }
    if (fighter.state === FIGHTER_WIN) {
      context.lineWidth = 9;
      context.beginPath();
      context.moveTo(8, -88);
      context.lineTo(16, -122);
      context.stroke();
      context.fillStyle = def.accent;
      context.beginPath();
      context.arc(17, -128, 7, 0, Math.PI * 2);
      context.fill();
      return;
    }
    // Idle / walk guard.
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(8, -86);
    context.lineTo(24, -72);
    context.moveTo(6, -70);
    context.lineTo(18, -56);
    context.stroke();
  }

  function drawTusk(fighter, time) {
    const def = fighter.def;
    const bob = fighter.state === FIGHTER_WALK ? Math.abs(Math.sin(fighter.walkPhase)) * 3 : Math.sin(time * 1.8 + 1) * 1.5;
    const lean = fighter.state === FIGHTER_HIT ? -0.3 : fighter.state === FIGHTER_ATTACK && fighter.move === 'heavy' ? 0.25 : 0.03;
    context.save();
    context.translate(fighter.x, fighter.y - bob);
    context.scale(fighter.facing, 1);
    context.rotate(lean);
    if (fighter.flash > 0) context.globalAlpha = 0.55;
    const body = fighter.flash > 0 ? '#ffffff' : def.body;
    const belly = fighter.flash > 0 ? '#e8dcc8' : def.belly;
    // Short tail.
    context.strokeStyle = def.dark;
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-30, -96);
    context.quadraticCurveTo(-44, -88, -40, -72);
    context.stroke();
    // Legs: thick columns.
    const step = fighter.state === FIGHTER_WALK ? Math.sin(fighter.walkPhase) * 8 : 0;
    context.fillStyle = def.dark;
    context.fillRect(-24 + step, -44, 13, 44);
    context.fillRect(10 - step, -44, 13, 44);
    // Broad barrel body.
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(-34, -118);
    context.quadraticCurveTo(6, -132, 30, -104);
    context.quadraticCurveTo(38, -66, 26, -40);
    context.quadraticCurveTo(-6, -34, -30, -44);
    context.quadraticCurveTo(-42, -80, -34, -118);
    context.fill();
    context.fillStyle = belly;
    context.beginPath();
    context.ellipse(4, -72, 16, 30, 0.08, 0, Math.PI * 2);
    context.fill();
    // Bristled back ridge.
    context.strokeStyle = def.dark;
    context.lineWidth = 4;
    for (let i = 0; i < 5; i += 1) {
      const x = -28 + i * 12;
      context.beginPath();
      context.moveTo(x, -118 + i * 1.5);
      context.lineTo(x + 3, -130 + i * 1.5);
      context.stroke();
    }
    // Head: low, wide, with a snout and curved tusks.
    context.fillStyle = body;
    context.beginPath();
    context.arc(30, -116, 21, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = belly;
    context.beginPath();
    context.ellipse(46, -110, 11, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2a2019';
    context.beginPath();
    context.arc(50, -112, 2.6, 0, Math.PI * 2);
    context.beginPath();
    context.arc(50, -106, 2.6, 0, Math.PI * 2);
    context.fill();
    // Tusks: white arcs curving up from the jaw.
    context.strokeStyle = '#f5ecd8';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(38, -100);
    context.quadraticCurveTo(52, -96, 54, -110);
    context.stroke();
    // Ear.
    context.fillStyle = def.dark;
    context.beginPath();
    context.moveTo(18, -134);
    context.lineTo(24, -148);
    context.lineTo(32, -134);
    context.closePath();
    context.fill();
    context.fillStyle = '#1c1210';
    context.beginPath();
    context.arc(32, -122, 3.6, 0, Math.PI * 2);
    context.fill();
    drawTuskArms(fighter, body, def);
    context.restore();
  }

  function drawTuskArms(fighter, body, def) {
    context.strokeStyle = body;
    context.lineCap = 'round';
    if (fighter.state === FIGHTER_BLOCK) {
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(18, -96);
      context.lineTo(40, -104);
      context.moveTo(16, -76);
      context.lineTo(38, -80);
      context.stroke();
      context.strokeStyle = def.accent;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(42, -90, 24, -1.2, 1.2);
      context.stroke();
      return;
    }
    if (fighter.state === FIGHTER_ATTACK && fighter.move === 'jab') {
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(20, -92);
      context.lineTo(52, -92);
      context.stroke();
      context.fillStyle = def.accent;
      context.beginPath();
      context.arc(54, -92, 9, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (fighter.state === FIGHTER_ATTACK && fighter.move === 'heavy') {
      const swing = Math.sin(Math.min(1, fighter.moveTime / 0.3) * Math.PI) * 26;
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(18, -96);
      context.quadraticCurveTo(44, -130 - swing, 58, -92);
      context.stroke();
      context.fillStyle = def.accent;
      context.beginPath();
      context.arc(60, -92, 10, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (fighter.state === FIGHTER_ATTACK && fighter.move === 'special') {
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(20, -92);
      context.lineTo(48, -100);
      context.stroke();
      context.fillStyle = '#cfd8dc';
      context.beginPath();
      context.arc(54, -102, 10, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (fighter.state === FIGHTER_HIT) {
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(16, -96);
      context.lineTo(-6, -112);
      context.moveTo(14, -74);
      context.lineTo(-4, -60);
      context.stroke();
      return;
    }
    if (fighter.state === FIGHTER_WIN) {
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(18, -96);
      context.lineTo(28, -132);
      context.stroke();
      context.fillStyle = def.accent;
      context.beginPath();
      context.arc(29, -138, 9, 0, Math.PI * 2);
      context.fill();
      return;
    }
    context.lineWidth = 12;
    context.beginPath();
    context.moveTo(18, -94);
    context.lineTo(34, -78);
    context.moveTo(16, -74);
    context.lineTo(28, -58);
    context.stroke();
  }

  /** A knocked-out fighter lying flat on the planks, head to the side, stars circling. */
  function drawFighterKO(fighter) {
    const def = fighter.def;
    context.save();
    context.translate(fighter.x, FIELD.groundY + 6);
    context.scale(fighter.facing, 1);
    context.fillStyle = def.body;
    roundRect(-def.width / 2 - 10, -34, def.width + 20, 34, 14);
    context.fill();
    context.fillStyle = def.belly;
    roundRect(-def.width / 2 + 6, -26, def.width - 12, 16, 8);
    context.fill();
    context.fillStyle = def.body;
    context.beginPath();
    context.arc(def.width / 2 + 8, -18, 18, 0, Math.PI * 2);
    context.fill();
    // Closed eye: a crossed-out eye says knocked out at a glance.
    context.strokeStyle = '#1c1210';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(def.width / 2 - 2, -24);
    context.lineTo(def.width / 2 + 18, -12);
    context.moveTo(def.width / 2 + 18, -24);
    context.lineTo(def.width / 2 - 2, -12);
    context.stroke();
    // Dizzy stars circling the head.
    for (let i = 0; i < 3; i += 1) {
      const angle = fighter.stateTime * 2 + (i * Math.PI * 2) / 3;
      const sx = def.width / 2 + 8 + Math.cos(angle) * 32;
      const sy = -18 + Math.sin(angle) * 14 - 16;
      context.fillStyle = '#ffd23f';
      context.beginPath();
      context.arc(sx, sy, 5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawFighter(fighter, time) {
    drawFighterShadow(fighter);
    if (fighter.state === FIGHTER_KO) {
      drawFighterKO(fighter);
      return;
    }
    if (fighter.def.id === 'kite') drawKite(fighter, time);
    else drawTusk(fighter, time);
  }

  function drawProjectiles(fight) {
    for (const projectile of fight.projectiles) {
      if (!projectile.active) continue;
      const ember = projectile.kind === 'ember';
      const glow = context.createRadialGradient(projectile.x, projectile.y, 2, projectile.x, projectile.y, 30);
      glow.addColorStop(0, ember ? 'rgba(255, 154, 46, 0.9)' : 'rgba(207, 216, 220, 0.9)');
      glow.addColorStop(1, 'rgba(255, 154, 46, 0)');
      context.fillStyle = glow;
      context.fillRect(projectile.x - 30, projectile.y - 30, 60, 60);
      context.fillStyle = ember ? '#ff9a2e' : '#b0bec5';
      context.beginPath();
      context.arc(projectile.x, projectile.y, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = ember ? '#ffd23f' : '#eceff1';
      context.beginPath();
      context.arc(projectile.x, projectile.y, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(fight) {
    for (const particle of fight.particles) {
      if (!particle.active) continue;
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      context.globalAlpha = alpha;
      context.fillStyle = particle.color;
      if (particle.color === '#ffd23f') {
        // Hit sparks draw as four-point stars.
        const s = particle.size;
        context.beginPath();
        context.moveTo(particle.x, particle.y - s);
        context.lineTo(particle.x + s * 0.35, particle.y - s * 0.35);
        context.lineTo(particle.x + s, particle.y);
        context.lineTo(particle.x + s * 0.35, particle.y + s * 0.35);
        context.lineTo(particle.x, particle.y + s);
        context.lineTo(particle.x - s * 0.35, particle.y + s * 0.35);
        context.lineTo(particle.x - s, particle.y);
        context.lineTo(particle.x - s * 0.35, particle.y - s * 0.35);
        context.closePath();
        context.fill();
      } else {
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size / 2, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  // ---- the HUD: health, names, timer, round pips, meter ----

  function drawHealthBar(x, y, width, fighter, alignRight, color) {
    context.fillStyle = PALETTE.healthBack;
    roundRect(x, y, width, 26, 6);
    context.fill();
    const fill = clamp(fighter.health / MAX_HEALTH, 0, 1) * (width - 6);
    context.fillStyle = color;
    if (alignRight) {
      roundRect(x + width - 3 - fill, y + 3, fill, 20, 4);
    } else {
      roundRect(x + 3, y + 3, fill, 20, 4);
    }
    context.fill();
    context.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    context.lineWidth = 2;
    roundRect(x, y, width, 26, 6);
    context.stroke();
    // Damage ticks every 25 health.
    context.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    context.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      const tx = x + (width * i) / 4;
      context.beginPath();
      context.moveTo(tx, y + 3);
      context.lineTo(tx, y + 23);
      context.stroke();
    }
  }

  function drawMeterBar(x, y, width, fighter, alignRight, color) {
    context.fillStyle = 'rgba(0, 0, 0, 0.4)';
    roundRect(x, y, width, 10, 5);
    context.fill();
    const fill = clamp(fighter.meter / MAX_METER, 0, 1) * (width - 4);
    context.fillStyle = color;
    if (alignRight) roundRect(x + width - 2 - fill, y + 2, fill, 6, 3);
    else roundRect(x + 2, y + 2, fill, 6, 3);
    context.fill();
  }

  function drawRoundPips(x, y, won, alignRight) {
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      const px = alignRight ? x - i * 26 : x + i * 26;
      context.fillStyle = i < won ? PALETTE.lanternGlow : 'rgba(0, 0, 0, 0.45)';
      context.beginPath();
      context.arc(px, y, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.lanternGlow;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(px, y, 9, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawHud(fight) {
    const left = fight.fighters[0];
    const right = fight.fighters[1];
    text(left.def.name, 40, 30, 26, PALETTE.text, 'left', '700 ');
    text(`${left.def.title}  ·  P1`, 40, 56, 15, PALETTE.muted, 'left');
    text(right.def.name, 1240, 30, 26, PALETTE.text, 'right', '700 ');
    text(`P2  ·  ${right.def.title}`, 1240, 56, 15, PALETTE.muted, 'right');
    drawHealthBar(40, 64, 480, left, false, PALETTE.healthKite);
    drawHealthBar(760, 64, 480, right, true, PALETTE.healthTusk);
    drawMeterBar(40, 96, 200, left, false, PALETTE.meter);
    drawMeterBar(1040, 96, 200, right, true, PALETTE.meter);
    text('METER', 40, 122, 12, PALETTE.muted, 'left');
    text('METER', 1240, 122, 12, PALETTE.muted, 'right');
    drawRoundPips(40, 142, left.roundsWon, false);
    drawRoundPips(1240, 142, right.roundsWon, true);

    // Timer in a hexagon between the bars.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.moveTo(600, 58);
    context.lineTo(680, 58);
    context.lineTo(696, 82);
    context.lineTo(680, 106);
    context.lineTo(600, 106);
    context.lineTo(584, 82);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(String(Math.ceil(fight.timer)), 640, 96, 30, PALETTE.text, 'center', '700 ');
    text(`ROUND ${fight.round}`, 640, 128, 15, PALETTE.muted, 'center');

    // Move list, small, along the bottom.
    text('P1  A/D move · W jump · S block · F jab · G heavy · H ember (30 meter)', 40, 700, 14, 'rgba(253, 246, 233, 0.75)', 'left');
    text('P2  ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / stone (30 meter)', 1240, 700, 14, 'rgba(253, 246, 233, 0.75)', 'right');
  }

  function drawBanner(main, sub, color) {
    context.textBaseline = 'alphabetic';
    context.fillStyle = 'rgba(20, 12, 30, 0.55)';
    context.fillRect(0, 250, FIELD.width, 130);
    text(main, FIELD.width / 2, 330, 72, color, 'center', '900 ');
    if (sub) text(sub, FIELD.width / 2, 368, 22, PALETTE.text, 'center');
  }

  function drawButton(button, label, sublabel) {
    context.fillStyle = PALETTE.panelEdge;
    roundRect(button.x, button.y, button.width, button.height, 10);
    context.fill();
    context.fillStyle = PALETTE.panel;
    roundRect(button.x + 3, button.y + 3, button.width - 6, button.height - 6, 8);
    context.fill();
    text(label, button.x + button.width / 2, button.y + (sublabel ? 30 : 40), 26, PALETTE.text, 'center', '700 ');
    if (sublabel) text(sublabel, button.x + button.width / 2, button.y + 54, 14, PALETTE.muted, 'center');
  }

  function drawTitle(fight, showHelp) {
    drawSky(fight.time);
    drawBridge(fight.time);
    // Both fighters stand on the bridge behind the title panel.
    drawFighter(fight.fighters[0], fight.time);
    drawFighter(fight.fighters[1], fight.time);
    context.fillStyle = 'rgba(20, 12, 30, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('EMBER CLASH', FIELD.width / 2, 150, 84, PALETTE.lanternGlow, 'center', '900 ');
    text('A two-player duel on the lantern bridge', FIELD.width / 2, 196, 24, PALETTE.text, 'center');
    text('KITE the Ember Fox  vs  TUSK the Stone Boar  ·  first to 2 rounds · 60-second rounds', FIELD.width / 2, 232, 18, PALETTE.muted, 'center');
    if (showHelp) {
      context.fillStyle = PALETTE.panel;
      roundRect(340, 260, 600, 270, 12);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      roundRect(340, 260, 600, 270, 12);
      context.stroke();
      text('HOW TO PLAY', 640, 300, 26, PALETTE.text, 'center', '700 ');
      const lines = [
        'P1 — KITE (left):  A / D move · W jump · S block',
        '      F jab (fast, short) · G heavy (slow, long) · H ember toss',
        'P2 — TUSK (right):  ← / → move · ↑ jump · ↓ block',
        '      , jab (fast, short) · . heavy (slow, long) · / stone throw',
        '',
        'Jab is quick but short. Heavy reaches further and hits harder,',
        'but leaves you open. Specials cost 30 meter — meter grows',
        'when you land hits and when you take them. Block to cut a hit',
        'down to a chip. Win 2 rounds to take the match.',
      ];
      lines.forEach((line, i) => text(line, 640, 336 + i * 22, 16, PALETTE.muted, 'center'));
      drawButton(BUTTONS.start, 'START THE DUEL', 'or press Enter');
    } else {
      drawButton(BUTTONS.start, 'START THE DUEL', 'or press Enter');
      drawButton(BUTTONS.help, 'HOW TO PLAY', null);
    }
    text('Original game · art, fighters and stage drawn in code · no network', FIELD.width / 2, 706, 13, PALETTE.muted, 'center');
  }

  function drawMatchEnd(fight) {
    const winner = fight.fighters[fight.matchWinner];
    drawSky(fight.time);
    drawBridge(fight.time);
    drawFighter(fight.fighters[0], fight.time);
    drawFighter(fight.fighters[1], fight.time);
    context.fillStyle = 'rgba(20, 12, 30, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text(`${winner.def.name} WINS THE MATCH!`, FIELD.width / 2, 220, 56, PALETTE.lanternGlow, 'center', '900 ');
    text(`${winner.def.name} ${winner.def.title} takes it ${winner.roundsWon}–${fight.fighters[1 - fight.matchWinner].roundsWon}`, FIELD.width / 2, 268, 22, PALETTE.text, 'center');
    text('KITE — fast jabs, ember toss  ·  TUSK — long heavy swings, stone throw', FIELD.width / 2, 300, 16, PALETTE.muted, 'center');
    drawButton(BUTTONS.rematch, 'REMATCH', 'or press Enter');
    drawButton(BUTTONS.menu, 'BACK TO TITLE', null);
  }

  /** Paint one frame: the stage, the fighters, the HUD or a panel for the screen. */
  function draw(fight, screen, showHelp) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = fight.shake > 0 ? (Math.random() - 0.5) * fight.shake : 0;
    const shakeY = fight.shake > 0 ? (Math.random() - 0.5) * fight.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    context.textBaseline = 'alphabetic';

    if (screen === SCREEN_TITLE) {
      drawTitle(fight, showHelp);
      return;
    }
    drawSky(fight.time);
    drawBridge(fight.time);
    drawFighter(fight.fighters[0], fight.time);
    drawFighter(fight.fighters[1], fight.time);
    drawProjectiles(fight);
    drawParticles(fight);
    drawHud(fight);

    if (fight.phase === 'intro') {
      drawBanner(`ROUND ${fight.round}`, 'First to 2 rounds takes the match', PALETTE.text);
    } else if (fight.phase === 'fight' && fight.phaseTime < 0.7) {
      drawBanner('FIGHT!', null, PALETTE.lanternGlow);
    } else if (fight.phase === 'roundEnd') {
      const winner = fight.fighters[fight.roundWinner];
      const isKo = fight.fighters[1 - fight.roundWinner].health <= 0;
      drawBanner(isKo ? 'K.O.!' : 'TIME!', `${winner.def.name} takes round ${fight.round}`, PALETTE.koRed);
    } else if (fight.phase === 'matchEnd' || screen === SCREEN_OVER) {
      drawMatchEnd(fight);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(20, 12, 30, 0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawBanner('PAUSED', 'Press P or Esc to resume · Enter to restart the match', PALETTE.text);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}

// Used only to size the jab arm extension in drawKiteArms; kept beside the move table.
const MOVES_JAB_ACTIVE = 0.08;
