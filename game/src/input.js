// Keyboard and mouse input for both fighters, plus the menu.
// Held keys give each fighter a steering direction; one-shot presses (jab, heavy,
// special, jump, start, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
//
// Player 1 — Kite: A/D move, W jump, S block, F jab, G heavy, H special.
// Player 2 — Tusk: Arrow keys move/jump/block, Comma jab, Period heavy, Slash special.
// Mouse: click the on-screen buttons (Start, How to play, Rematch) or press Enter.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP_P1 = 4;
export const ACTION_JAB_P1 = 8;
export const ACTION_HEAVY_P1 = 16;
export const ACTION_SPECIAL_P1 = 32;
export const ACTION_JUMP_P2 = 64;
export const ACTION_JAB_P2 = 128;
export const ACTION_HEAVY_P2 = 256;
export const ACTION_SPECIAL_P2 = 512;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_BLOCK = new Set(['KeyS']);
const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_BLOCK = new Set(['ArrowDown']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

const ONE_SHOT = new Map([
  ['KeyW', ACTION_JUMP_P1],
  ['KeyF', ACTION_JAB_P1],
  ['KeyG', ACTION_HEAVY_P1],
  ['KeyH', ACTION_SPECIAL_P1],
  ['ArrowUp', ACTION_JUMP_P2],
  ['Comma', ACTION_JAB_P2],
  ['Period', ACTION_HEAVY_P2],
  ['Slash', ACTION_SPECIAL_P2],
]);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (P1_LEFT.has(event.code) || P1_RIGHT.has(event.code) || P1_BLOCK.has(event.code)
      || P2_LEFT.has(event.code) || P2_RIGHT.has(event.code) || P2_BLOCK.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (ONE_SHOT.has(event.code)) {
      if (!event.repeat) actions |= ONE_SHOT.get(event.code);
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  function hasAny(codes) {
    for (const code of codes) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Player 1 steering: -1 left, 1 right, 0 neither or both. */
    directionP1() {
      return (hasAny(P1_RIGHT) ? 1 : 0) - (hasAny(P1_LEFT) ? 1 : 0);
    },
    /** Player 2 steering: -1 left, 1 right, 0 neither or both. */
    directionP2() {
      return (hasAny(P2_RIGHT) ? 1 : 0) - (hasAny(P2_LEFT) ? 1 : 0);
    },
    blockingP1() {
      return hasAny(P1_BLOCK);
    },
    blockingP2() {
      return hasAny(P2_BLOCK);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer click in canvas CSS pixels, or null; consumed on read. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
