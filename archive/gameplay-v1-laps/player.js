// OWNER: C (gameplay). Keyboard -> controls for the player racer.
// W/Up throttle, S/Down brake and reverse, A/D or Left/Right steer, Shift drift (hold while turning).
import { input } from '../core/input.js';

const controls = { throttle: 0, steer: 0, drift: false };

export function readPlayerControls() {
  controls.throttle = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
  controls.steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  controls.drift = input.drift;
  return controls;
}
