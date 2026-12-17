// SHARED (core). Keyboard state. Read input.forward, input.left, etc. every frame.
const keys = new Set();
const pressedOnce = new Set();

window.addEventListener('keydown', (e) => {
  if (!keys.has(e.code)) pressedOnce.add(e.code);
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

export const input = {
  get forward() {
    return keys.has('KeyW') || keys.has('ArrowUp');
  },
  get back() {
    return keys.has('KeyS') || keys.has('ArrowDown');
  },
  get left() {
    return keys.has('KeyA') || keys.has('ArrowLeft');
  },
  get right() {
    return keys.has('KeyD') || keys.has('ArrowRight');
  },
  get drift() {
    return keys.has('ShiftLeft') || keys.has('ShiftRight');
  },
  /** True only on the first frame the key goes down (use for items, menus). */
  consume(code) {
    if (pressedOnce.has(code)) {
      pressedOnce.delete(code);
      return true;
    }
    return false;
  },
  /** Call once per frame after gameplay has read its one-shot keys. */
  endFrame() {
    pressedOnce.clear();
  },
};
