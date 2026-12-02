// Keyboard and mouse, read as plain state the world consumes each step: a move vector (WASD or
// arrows), the mouse aim point in arena coordinates, fire held (mouse button or Space), and
// one-shot actions (dash, pause, confirm, mute) the main loop drains once per frame.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas, toArena) {
  const keys = new Set();
  const mouse = { x: 640, y: 200, down: false, rightDown: false, seen: false };
  let actions = 0;
  let dashQueued = false;

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyM') actions |= ACTION_MUTE;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') dashQueued = true;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const p = toArena(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.seen = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    if (event.button === 0) {
      mouse.down = true;
      actions |= ACTION_CONFIRM;
    }
    if (event.button === 2) {
      mouse.rightDown = true;
      dashQueued = true;
    }
  }

  function onMouseUp(event) {
    if (event.button === 0) mouse.down = false;
    if (event.button === 2) mouse.rightDown = false;
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
    mouse.rightDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** The frame's move vector, normalised so diagonals are not faster. */
  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: x / length, y: y / length };
  }

  function firing() {
    return mouse.down || keys.has('Space') || keys.has('KeyJ');
  }

  /** True once per dash press; the world checks the cooldown. */
  function takeDash() {
    const queued = dashQueued;
    dashQueued = false;
    return queued;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { moveVector, firing, takeDash, takeActions, mouse };
}
