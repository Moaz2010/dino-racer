// OWNER: C (gameplay). Cards for the build phase: what each card shows, and how the AI chooses one.
// The hand itself comes from B: drawHand(course) -> { pieces: [2 ids that fit], hazard: id }.
import { getPiece } from '../world/pieces.js';

/**
 * Hazard cards (B's hazard ids). `type` = the obstacle type built with obstacles.js today.
 * B's task 9 adds a real fallen log and bumper; until then Bone Pile (solid) and Stomper (throws you away)
 * stand in for them. Change `type` here when they land.
 */
export const HAZARDS = {
  tar: { type: 'tar', name: 'Tar Pit', text: 'Top speed x0.45 inside', danger: 1 },
  boostpad: { type: 'boostpad', name: 'Boost Pad', text: 'Top speed x1.45 for 0.9 s', danger: 0 },
  log: { type: 'bones', name: 'Fallen Log', text: 'Solid: dinos bounce off', danger: 1 },
  bumper: { type: 'stomper', name: 'Bumper', text: 'Launches dinos away', danger: 2 },
  geyser: { type: 'geyser', name: 'Lava Geyser', text: 'Erupts every 3 s: knocks you out', danger: 3 },
};

const PIECE_TEXT = {
  straight: ['2 cells straight', 0],
  long: ['3 cells straight, room for speed', 0],
  left: ['A tight left corner', 1],
  right: ['A tight right corner', 1],
  sLeft: ['Left then right, punishes wide drifts', 2],
  sRight: ['Right then left, punishes wide drifts', 2],
};

export function cardForPiece(id) {
  const p = getPiece(id);
  const [text, danger] = PIECE_TEXT[id] || [`${p.moves.length} cells`, 1];
  return { kind: 'piece', id, name: p.name, text, danger };
}

export function cardForHazard(id) {
  const h = HAZARDS[id] || HAZARDS.tar;
  return { kind: 'hazard', id, ...h };
}

/**
 * AI card choice: a leader in points likes to make the course harder (hazards, corners),
 * a racer at the back prefers easy pieces and boost pads.
 */
export function aiChooseCard(hand, { leading = false, trailing = false } = {}, random = Math.random) {
  const weights = hand.map((c) => {
    let w = 1;
    if (leading) w += c.danger * 0.6;
    if (trailing) w += (3 - c.danger) * 0.4;
    if (c.kind === 'hazard') w += 0.4; // hazards are fun to place
    return w;
  });
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < hand.length; i++) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return 0;
}
