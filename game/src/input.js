// Keyboard and mouse input, read every frame. Movement keys give a normalized direction;
// Space (or Z, or a held mouse button) fires; Enter/Space confirms; P or Escape pauses; M mutes.
// Actions are edge-triggered: takeActions() returns what was pressed since the last call.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseDown = false;
  let pointerX = 0;
  let pointerY = 0;
  let pointerSeenAt = -1e9;

  function onKeyDown(event) {
    if (event.code in MOVE_KEYS || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyZ' || event.code === 'KeyR') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width) * 1280;
    pointerY = ((event.clientY - rect.top) / rect.height) * 720;
    pointerSeenAt = performance.now() / 1000;
  }

  function onPointerDown(event) {
    onPointer(event);
    mouseDown = true;
  }

  function onPointerUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointer);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    /** Normalized { x, y } movement from the keys held down. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** True while the fire key or the mouse button is held. */
    firing() {
      return keys.has('Space') || keys.has('KeyZ') || mouseDown;
    },
    /** The pointer's playfield position, and whether it moved recently. */
    pointer() {
      return { x: pointerX, y: pointerY, fresh: performance.now() / 1000 - pointerSeenAt < 2 };
    },
    /** Actions pressed since the last call, as a bitmask; the call clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
