// Keyboard and pointer input. One-shot presses (start, pause, hint, mute, restart,
// tile picks) are queued as bit flags or tile numbers and taken once by the loop, so a
// press between two frames is never lost and never counted twice. Pointer clicks are
// reported in the playfield's logical coordinates (1280x720), converted from the canvas
// rectangle, so a click lands on the tile it looks like it lands on.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const HINT = new Set(['KeyH']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);
/** Tile keys in anvil order: 1-9, 0, -, =. */
const TILE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

export function createInput(canvas) {
  let actions = 0;
  let picks = [];
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (HINT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HINT;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else {
      const tile = TILE_KEYS.indexOf(event.code);
      if (tile >= 0 && !event.repeat) picks.push(tile);
      else return;
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    clicks.push({ x, y });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Tile indices picked by number keys since the last call, in order. */
    takePicks() {
      const taken = picks;
      picks = [];
      return taken;
    },
    /** Pointer clicks since the last call, in logical playfield coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
