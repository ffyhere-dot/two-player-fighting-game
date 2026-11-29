// Boot and the one loop: input is read once per animation frame, the fight advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title, fight,
// paused and match over.
//
// ?shot=title|fight|special|ko (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createSeededRandom } from './random.js';
import { createFight, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_PROJECTILE, EVENT_ROUND_END, EVENT_JUMP } from './world.js';
import {
  ACTION_CONFIRM, ACTION_HEAVY_P1, ACTION_HEAVY_P2, ACTION_JAB_P1, ACTION_JAB_P2,
  ACTION_JUMP_P1, ACTION_JUMP_P2, ACTION_PAUSE, ACTION_SPECIAL_P1, ACTION_SPECIAL_P2,
  createInput,
} from './input.js';
import { BUTTONS, createRenderer, SCREEN_FIGHT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const fight = createFight(createSeededRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, fight);
  let painted = 0;
  function paint() {
    renderer.draw(fight.state, scene.screen, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let showHelp = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each knockout.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    fight.resetMatch();
    screen = SCREEN_FIGHT;
    sound.unlock();
    sound.playBell();
    announce('Round 1. Fight!');
  }

  function backToTitle() {
    fight.resetMatch();
    screen = SCREEN_TITLE;
    showHelp = false;
    announce('Ember Clash. Press Enter or click Start to play.');
  }

  function handleEvents(events) {
    if (events & EVENT_KO) {
      sound.playKo();
      announce('Knockout!');
    } else if (events & EVENT_HIT) {
      sound.playHit(true);
    } else if (events & EVENT_BLOCKED) {
      sound.playBlock();
    }
    if (events & EVENT_PROJECTILE) sound.playProjectile();
    if (events & EVENT_JUMP) sound.playJump();
    if (events & EVENT_ROUND_END) {
      const winner = fight.state.fighters[fight.state.roundWinner];
      if (winner) announce(`${winner.def.name} takes round ${fight.state.round}.`);
    }
  }

  function fighterInput(index, actions) {
    const isP1 = index === 0;
    const held = {
      direction: isP1 ? input.directionP1() : input.directionP2(),
      block: isP1 ? input.blockingP1() : input.blockingP2(),
      jump: false,
      jab: false,
      heavy: false,
      special: false,
    };
    if (isP1) {
      if (actions & ACTION_JUMP_P1) held.jump = true;
      if (actions & ACTION_JAB_P1) held.jab = true;
      if (actions & ACTION_HEAVY_P1) held.heavy = true;
      if (actions & ACTION_SPECIAL_P1) held.special = true;
    } else {
      if (actions & ACTION_JUMP_P2) held.jump = true;
      if (actions & ACTION_JAB_P2) held.jab = true;
      if (actions & ACTION_HEAVY_P2) held.heavy = true;
      if (actions & ACTION_SPECIAL_P2) held.special = true;
    }
    return held;
  }

  /** One fixed step, fed the one-shot presses this animation frame captured. */
  function stepFixed(actions) {
    const events = fight.step(STEP, [fighterInput(0, actions), fighterInput(1, actions)]);
    handleEvents(events);
    if (fight.state.phase === 'matchEnd' && screen === SCREEN_FIGHT) {
      screen = SCREEN_OVER;
      const winner = fight.state.fighters[fight.state.matchWinner];
      if (winner) announce(`${winner.def.name} wins the match!`);
    }
  }

  function pointInButton(point, button) {
    return point !== null
      && point.x >= button.x && point.x <= button.x + button.width
      && point.y >= button.y && point.y <= button.y + button.height;
  }

  function handleMenuActions(actions, click) {
    const point = click === null ? null : renderer.toLogical(click.x, click.y);
    sound.unlock();

    if (screen === SCREEN_TITLE) {
      if (point !== null && pointInButton(point, BUTTONS.help)) {
        showHelp = true;
        return;
      }
      if ((actions & ACTION_CONFIRM) || (point !== null && pointInButton(point, BUTTONS.start))) {
        startMatch();
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if ((actions & ACTION_CONFIRM) || (point !== null && pointInButton(point, BUTTONS.rematch))) {
        startMatch();
      } else if (point !== null && pointInButton(point, BUTTONS.menu)) {
        backToTitle();
      }
      return;
    }
    if (screen === SCREEN_FIGHT || screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE) {
        if (screen === SCREEN_FIGHT) {
          screen = SCREEN_PAUSED;
          announce('Paused.');
        } else {
          screen = SCREEN_FIGHT;
          announce('Playing.');
        }
      }
    }
  }

  function tick(now) {
    requestAnimationFrame(tick);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Read this frame's presses and click once, then share them with the menu and
    // with every fixed step, so a jab pressed between frames still lands.
    const actions = input.takeActions();
    const click = input.takeClick();
    handleMenuActions(actions, click);
    if (screen !== SCREEN_FIGHT) {
      accumulator = 0;
      renderer.draw(fight.state, screen, showHelp);
      return;
    }
    while (accumulator >= STEP && screen === SCREEN_FIGHT) {
      stepFixed(actions);
      accumulator -= STEP;
    }
    renderer.draw(fight.state, screen, showHelp);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Enter or click Start to play.');
  requestAnimationFrame(tick);
}

if (shot) runShot(shot);
else runGame();
