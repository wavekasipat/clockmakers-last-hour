// Keyboard + pointer input, translated into a small action set the main loop consumes.
// Movement is held-key (arrow or WASD), E/Space interacts, F toggles the UV lamp, M mutes,
// Escape pauses; clicks act on the prop under the cursor when it is in range, and confirm
// dialogs. Nothing here touches the world: main.js applies the returned intent.
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_UV = 1 << 2;
export const ACTION_MUTE = 1 << 3;

export function createInput(canvas) {
  const held = new Set();
  const pressed = [];
  let clicks = [];
  let mouse = { x: -1, y: -1, inside: false };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) { held.add(KEYMAP[e.code]); e.preventDefault(); return; }
    if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { pressed.push(ACTION_CONFIRM); e.preventDefault(); }
    else if (e.code === 'Escape') pressed.push(ACTION_PAUSE);
    else if (e.code === 'KeyF') pressed.push(ACTION_UV);
    else if (e.code === 'KeyM') pressed.push(ACTION_MUTE);
    // Keypad dialog typing is read directly from these key events by puzzles.js via listenKeystroke.
    for (const fn of keystrokeListeners) fn(e);
  });
  window.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) held.delete(KEYMAP[e.code]); });
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top, inside: true };
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    clicks.push({ x: e.clientX - r.left, y: e.clientY - r.top });
    pressed.push(ACTION_CONFIRM);
  });

  const keystrokeListeners = [];
  return {
    /** Unit vector of held movement keys. */
    direction() {
      let x = 0, y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    /** Bits of one-shot actions pressed since the last call. */
    takeActions() {
      let bits = 0;
      while (pressed.length) bits |= pressed.pop();
      return bits;
    },
    /** Clicks since the last call, in canvas pixels. */
    takeClicks() {
      const out = clicks;
      clicks = [];
      return out;
    },
    mouse,
    /** Subscribe to raw key events (the keypad dialog reads digits this way). */
    listenKeystroke(fn) { keystrokeListeners.push(fn); },
  };
}
