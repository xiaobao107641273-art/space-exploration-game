// Keyboard and pointer input. Held keys give a steering direction; one-shot presses
// (scan/dock, map, pause, confirm) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. A mouse click
// on the playfield sets a navigation target, converted to world coordinates by the
// caller through `toWorld`.
export const ACTION_INTERACT = 1;
export const ACTION_MAP = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_ESCAPE = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const INTERACT = new Set(['KeyE']);
const MAP = new Set(['KeyM']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CONFIRM = new Set(['Enter']);

export function createInput(canvas, toWorld) {
  let left = false;
  let right = false;
  let thrust = false;
  let brake = false;
  let fire = false;
  let actions = 0;
  let dockKey = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (FIRE.has(event.code)) fire = true;
    else if (INTERACT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_INTERACT;
    } else if (MAP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MAP;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE | ACTION_ESCAPE;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (/^Digit[1-9]$/.test(event.code)) {
      dockKey = Number(event.code.slice(5));
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (FIRE.has(event.code)) fire = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    thrust = false;
    brake = false;
    fire = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    click = toWorld(x, y);
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    thrust() {
      return thrust;
    },
    brake() {
      return brake;
    },
    fireHeld() {
      return fire;
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeInteract() {
      const taken = (actions & ACTION_INTERACT) !== 0;
      actions &= ~ACTION_INTERACT;
      return taken;
    },
    takeMap() {
      const taken = (actions & ACTION_MAP) !== 0;
      actions &= ~ACTION_MAP;
      return taken;
    },
    takePause() {
      // P and Escape set both the pause and escape bits (one physical key), so
      // taking either consumes both: otherwise the leftover bit would undo the
      // pause on the very next frame.
      const taken = (actions & ACTION_PAUSE) !== 0;
      actions &= ~(ACTION_PAUSE | ACTION_ESCAPE);
      return taken;
    },
    takeConfirm() {
      const taken = (actions & ACTION_CONFIRM) !== 0;
      actions &= ~ACTION_CONFIRM;
      return taken;
    },
    takeEscape() {
      // See takePause: the same key sets both bits, so taking one takes both.
      const taken = (actions & ACTION_ESCAPE) !== 0;
      actions &= ~(ACTION_PAUSE | ACTION_ESCAPE);
      return taken;
    },
    /** A dock-menu number key (1-9) pressed since the last call, or 0. */
    takeDockKey() {
      const taken = dockKey;
      dockKey = 0;
      return taken;
    },
    /** A pointer click's world coordinates since the last call, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
