// Keyboard and mouse input for Kampung Derby. Movement keys give a
// steering vector every frame; shoot, pass and sprint are held states;
// start / restart / pause are one-shot actions queued as flags and taken
// once by the loop, so a press between two frames is never lost or
// counted twice. The mouse aims the shot: the canvas reports the pointer
// in pitch coordinates, and a click shoots that way.
export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX', 'KeyC']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const START = new Set(['Enter', 'Space']);
const RESTART = new Set(['KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toPitch) {
  const held = new Set();
  let actions = 0;
  let mousePitch = null;
  let mouseDown = false;

  function onKeyDown(event) {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)
      || SHOOT.has(event.code) || PASS.has(event.code) || SPRINT.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
    }
    if (START.has(event.code) && !event.repeat) actions |= ACTION_START;
    if (RESTART.has(event.code) && !event.repeat) actions |= ACTION_RESTART;
    if (PAUSE.has(event.code) && !event.repeat) actions |= ACTION_PAUSE;
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointer(event) {
    const rect = canvas.getBoundingClientRect();
    mousePitch = toPitch(event.clientX - rect.left, event.clientY - rect.top);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    held.clear();
    mouseDown = false;
  });
  canvas.addEventListener('pointermove', onPointer);
  canvas.addEventListener('pointerdown', (event) => {
    onPointer(event);
    mouseDown = true;
    actions |= ACTION_START;
  });
  canvas.addEventListener('pointerup', () => {
    mouseDown = false;
  });

  const has = (set) => {
    for (const code of set) if (held.has(code)) return true;
    return false;
  };

  return {
    /** Normalised steering vector from the movement keys. */
    moveVector() {
      const x = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0);
      const y = (has(DOWN) ? 1 : 0) - (has(UP) ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    shooting() {
      return has(SHOOT) || mouseDown;
    },
    passing() {
      return has(PASS);
    },
    sprinting() {
      return has(SPRINT);
    },
    /** Last pointer position in pitch coordinates, or null. */
    aim() {
      return mousePitch;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
