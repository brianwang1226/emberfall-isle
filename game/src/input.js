// Keyboard and mouse input, read once per frame. Movement is WASD or the
// arrow keys; the mouse aims the axe; click swings it (or places the
// selected building); E eats a berry; 1/2/3 pick a building; P pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_1 = 8;
export const ACTION_BUILD_2 = 16;
export const ACTION_BUILD_3 = 32;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  e: ACTION_EAT,
  E: ACTION_EAT,
  1: ACTION_BUILD_1,
  2: ACTION_BUILD_2,
  3: ACTION_BUILD_3,
};

/**
 * @param {HTMLCanvasElement} canvas the game canvas (mouse position is read on it)
 * @param {() => { x: number, y: number }} toWorld converts a screen point to world coordinates
 */
export function createInput(canvas, toWorld) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, down: false, clicked: false };
  let clickedAt = null;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    const action = KEY_ACTIONS[event.key];
    if (action) {
      actions |= action;
      event.preventDefault();
    }
    if (event.key === ' ') event.preventDefault();
  }
  function onKeyUp(event) {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
    clickedAt = toWorld(mouse.x, mouse.y);
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Movement direction this frame, normalised ({x, y} each in -1..1). */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    /** Where the mouse aims, in world coordinates. */
    aim() {
      return toWorld(mouse.x, mouse.y);
    },
    /** The world point of this frame's click, or null when there was none. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      const at = clickedAt;
      clickedAt = null;
      return at;
    },
    mouseDown() {
      return mouse.down;
    },
    /** One-shot actions pressed since the last call (confirm, pause, eat, build). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
