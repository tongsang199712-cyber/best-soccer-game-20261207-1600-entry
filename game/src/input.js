// Keyboard and pointer input. Held keys steer the controlled player;
// one-shot presses (shoot, pass, tackle, start, pause) are queued as bit
// flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. The mouse aims: a click on the pitch shoots
// toward that point, a click on a menu button starts the game.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;
export const ACTION_TACKLE = 16;
export const ACTION_SPRINT = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX', 'KeyK']);
const TACKLE = new Set(['KeyC', 'KeyJ']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let actions = 0;
  // Where the mouse last pointed, in logical pitch coordinates (set by main).
  let aimX = 0;
  let aimY = 0;
  let aimSet = false;
  let clickX = 0;
  let clickY = 0;
  let clickPending = false;

  function keydown(event) {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (SHOOT.has(event.code)) { if (!event.repeat) actions |= ACTION_SHOOT; }
    else if (PASS.has(event.code)) { if (!event.repeat) actions |= ACTION_PASS; }
    else if (TACKLE.has(event.code)) { if (!event.repeat) actions |= ACTION_TACKLE; }
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  }
  function keyup(event) {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
  }
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', () => { up = down = left = right = sprint = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clickX = event.clientX - rect.left;
    clickY = event.clientY - rect.top;
    clickPending = true;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    aimX = event.clientX - rect.left;
    aimY = event.clientY - rect.top;
    aimSet = true;
  });

  return {
    /** Normalised steering vector from the held movement keys. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      const len = Math.hypot(x, y);
      return len === 0 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
    },
    get sprinting() { return sprint; },
    get aim() { return { x: aimX, y: aimY, set: aimSet }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A pending pitch click (screen pixels); consumed by the caller. */
    takeClick() {
      if (!clickPending) return null;
      clickPending = false;
      return { x: clickX, y: clickY };
    },
  };
}
