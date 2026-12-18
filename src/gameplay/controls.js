// OWNER: C (gameplay). Local couch multiplayer input: 4 keyboard slots plus any number of gamepads.
//
//   Device       Move              Shove (action, confirm)   Weapon            Drift
//   Keyboard 1   W A S D           Q                         E                 Left Shift
//   Keyboard 2   Arrow keys        Right Shift               Right Ctrl        (none)
//   Keyboard 3   I J K L           U                         O                 (none)
//   Keyboard 4   Numpad 8 4 5 6    Numpad 7                  Numpad 9          (none)
//   Gamepad      stick / D-pad, A or RT accelerate, B or LT brake, X or RB shove, Y or LB weapon, A confirms,
//                Back/Select switches the camera, right stick orbits the chase camera
//
// readDevice(id) returns the held controls; pressed(id, 'action' | 'item' | 'left' | 'right' | 'up' | 'down')
// is true once per key press. Our own key listener (the shared src/core/input.js stays untouched).

export const KEYBOARDS = {
  kb1: { label: 'Keyboard 1 (WASD, Q shove, E weapon)', up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], action: ['KeyQ'], item: ['KeyE'], drift: ['ShiftLeft'] },
  kb2: { label: 'Keyboard 2 (arrows, Right Shift shove, Right Ctrl weapon)', up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], action: ['ShiftRight'], item: ['ControlRight'], drift: [] },
  kb3: { label: 'Keyboard 3 (IJKL, U shove, O weapon)', up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], action: ['KeyU'], item: ['KeyO'], drift: [] },
  kb4: { label: 'Keyboard 4 (numpad 8456, 7 shove, 9 weapon)', up: ['Numpad8'], down: ['Numpad5'], left: ['Numpad4'], right: ['Numpad6'], action: ['Numpad7'], item: ['Numpad9'], drift: [] },
};

const held = new Set();
const pressedKeys = new Set();
const OURS = new Set(Object.values(KEYBOARDS).flatMap((k) => [...k.up, ...k.down, ...k.left, ...k.right, ...k.action, ...k.item]));

window.addEventListener('keydown', (e) => {
  if (!held.has(e.code)) pressedKeys.add(e.code);
  held.add(e.code);
  if (OURS.has(e.code) && e.code.startsWith('Numpad')) e.preventDefault();
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => held.clear());

const anyHeld = (codes) => codes.some((c) => held.has(c));
const anyPressed = (codes) => codes.some((c) => pressedKeys.has(c));

// ---- Gamepads (standard mapping): buttons 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 9 Start, 12-15 D-pad
const padNow = new Map(); // index -> { buttons: bool[], axes: number[] }
const padPrev = new Map();

/** Call once per frame before reading gamepads. */
export function pollGamepads() {
  padPrev.clear();
  for (const [k, v] of padNow) padPrev.set(k, v);
  padNow.clear();
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p || !p.connected) continue;
    padNow.set(p.index, { buttons: p.buttons.map((b) => b.pressed || b.value > 0.5), values: p.buttons.map((b) => b.value), axes: [...p.axes] });
  }
}

const PAD_BUTTONS = { action: [2, 5], item: [3, 4], confirm: [0], up: [12], down: [13], left: [14], right: [15], start: [9], view: [8] };

/** A pad's right stick [x, y] (orbits the player camera); [0, 0] for keyboards. */
export function padStick(id) {
  const p = id?.startsWith('pad') ? padNow.get(Number(id.slice(3))) : null;
  return p ? [p.axes[2] || 0, p.axes[3] || 0] : [0, 0];
}

function padPressed(index, name) {
  const now = padNow.get(index);
  if (!now) return false;
  const prev = padPrev.get(index);
  const btn = PAD_BUTTONS[name] || [];
  if (btn.some((b) => now.buttons[b] && !prev?.buttons[b])) return true;
  // Stick flicks count as left/right/up/down presses in menus.
  const ax = { left: [0, -1], right: [0, 1], up: [1, -1], down: [1, 1] }[name];
  if (ax) {
    const v = now.axes[ax[0]] * ax[1];
    const pv = (prev?.axes[ax[0]] || 0) * ax[1];
    return v > 0.6 && pv <= 0.6;
  }
  return false;
}

/** Device ids: 'kb1'..'kb4' or 'pad0', 'pad1', ... */
export function connectedDevices() {
  return [...Object.keys(KEYBOARDS), ...[...padNow.keys()].map((i) => `pad${i}`)];
}

export function deviceLabel(id) {
  return KEYBOARDS[id]?.label || `Gamepad ${Number(id.slice(3)) + 1}`;
}

const out = new Map();

/** Held controls for a device: { throttle, steer, drift }. */
export function readDevice(id) {
  if (!out.has(id)) out.set(id, { throttle: 0, steer: 0, drift: false });
  const c = out.get(id);
  const kb = KEYBOARDS[id];
  if (kb) {
    c.throttle = (anyHeld(kb.up) ? 1 : 0) - (anyHeld(kb.down) ? 1 : 0);
    c.steer = (anyHeld(kb.left) ? 1 : 0) - (anyHeld(kb.right) ? 1 : 0);
    c.drift = anyHeld(kb.drift);
    return c;
  }
  const p = padNow.get(Number(id.slice(3)));
  if (!p) {
    c.throttle = c.steer = 0;
    c.drift = false;
    return c;
  }
  const stick = Math.abs(p.axes[0]) > 0.15 ? -p.axes[0] : 0;
  c.steer = Math.max(-1, Math.min(1, stick + (p.buttons[14] ? 1 : 0) - (p.buttons[15] ? 1 : 0)));
  c.throttle = Math.max(p.buttons[0] ? 1 : 0, p.values[7] || 0) - Math.max(p.buttons[1] ? 1 : 0, p.values[6] || 0);
  c.drift = false;
  return c;
}

/**
 * One-shot press on a device: 'action' (shove in a race), 'confirm' (menus: action key, or a pad's A or X),
 * 'item', 'left', 'right', 'up', 'down', 'start'.
 */
export function pressed(id, name) {
  const kb = KEYBOARDS[id];
  if (kb) return name === 'start' ? false : anyPressed(kb[name === 'confirm' ? 'action' : name] || []);
  const i = Number(id.slice(3));
  if (name === 'confirm') return padPressed(i, 'confirm') || padPressed(i, 'action');
  return padPressed(i, name);
}

/** Any key pressed this frame (codes), for menus: Enter, Space, Escape. */
export function keyPressed(code) {
  return pressedKeys.has(code);
}

/** Call at the end of every frame. */
export function endControlsFrame() {
  pressedKeys.clear();
}
