// OWNER: B (world and graphics). Grid track pieces, written as turn sequences.
//
// The track is a chain of grid cells (CELL metres square). Every move adds ONE cell after the current end:
//   'F' = the new cell goes straight through
//   'L' = the new cell turns left  (the path curves inside the cell, a quarter circle)
//   'R' = the new cell turns right
// `items` = item box rows on this piece: { cell: which cell of the piece (0 = first), count: boxes across }.
// The course never puts boxes on the first 2 cells of the track, on the finish cell or on a hazard cell.
//
// Piece = tool and weapon: every piece leaves a skilled line. What each one is good for is in its comment.
// The 9 older themed pieces (lava crossing, canyon jump, ...) are in archive/world-v1-themed/ and can come
// back later as unlockable pieces with a `tier`.

/** Size of one grid cell in metres (10 px in the design doc = 1 m, so 120 px = 12 m). Tune here only. */
export const CELL = 12;

export const PIECES = [
  // Easy speed: a short straight. Safe to place when you are leading.
  { id: 'straight', name: 'Stone Run', moves: ['F', 'F'], items: [{ cell: 1, count: 3 }] },
  // Long straight: rewards the fastest dino; a good place for a hazard later.
  { id: 'long', name: 'Long Causeway', moves: ['F', 'F', 'F'], items: [{ cell: 1, count: 3 }] },
  // Left and right turns: one tight rounded corner. Take it on the inside line or slide into the lava.
  { id: 'left', name: 'Left Hook', moves: ['L', 'F'], items: [{ cell: 1, count: 2 }] },
  { id: 'right', name: 'Right Hook', moves: ['R', 'F'], items: [{ cell: 1, count: 2 }] },
  // S-bends: two corners back to back. A trap for anyone drifting wide out of the first corner.
  { id: 'sLeft', name: 'Snake Left', moves: ['L', 'R'], items: [] },
  { id: 'sRight', name: 'Snake Right', moves: ['R', 'L'], items: [] },
];

/** Hazards a hand can offer (their look and effects are built in obstacles.js, task 9). */
export const HAZARD_IDS = ['tar', 'boostpad', 'log', 'bumper', 'geyser'];

/** The first piece of every track: 8 straight cells; dinos start side by side on the first one. */
export const START_PIECE = { id: 'start', name: 'Start', moves: ['F', 'F', 'F', 'F', 'F', 'F', 'F', 'F'], items: [{ cell: 5, count: 3 }] };

export function getPiece(id) {
  return PIECES.find((p) => p.id === id) || (id === 'start' ? START_PIECE : null);
}
