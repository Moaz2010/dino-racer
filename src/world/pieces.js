// OWNER: B (world and graphics). The catalogue of road pieces players pick between rounds.
//
// Round flow (gameplay, Moaz): every round each racer picks ONE piece from this list. The picks are added to the
// end of the course, so it grows every round. Each piece ends with a checkpoint gate; passing it scores points.
//
// A piece is just data:
//   segments:  how the centre line moves, one after another, in the piece's own frame.
//              { straight: metres, rise: metres up or down over that length (optional), gap: true = no road }
//              { turn: degrees (+ = first turn direction, - = the other way), radius: metres }
//   obstacles: what stands on the piece. `at` = 0..1 along the piece, `lane` = -1 (left edge) .. 1 (right edge).
//   theme:     colours and roadside decoration: 'jungle', 'volcano' or 'canyon'.
//
// Turn direction is chosen by the course builder (course.js) so the road never loops back over itself: the first
// turn of a piece always steers the road back towards the main driving direction. Designers only say "turns 90".
//
// All piece and obstacle designs here are our own. Add a new piece by copying one and changing the numbers.

export const PIECES = [
  // ---- Easy roads
  {
    id: 'straight',
    name: 'Fern Straight',
    theme: 'jungle',
    segments: [{ straight: 45 }],
    obstacles: [{ type: 'boostpad', at: 0.5, lane: 0 }],
  },
  {
    id: 'curve',
    name: 'Palm Bend',
    theme: 'jungle',
    segments: [{ straight: 8 }, { turn: 60, radius: 30 }, { straight: 8 }],
    obstacles: [{ type: 'tar', at: 0.5, lane: 0.45 }],
  },
  {
    id: 'sbend',
    name: 'Vine Snake',
    theme: 'jungle',
    segments: [{ straight: 6 }, { turn: 45, radius: 26 }, { turn: -45, radius: 26 }, { straight: 6 }],
    obstacles: [
      { type: 'bones', at: 0.35, lane: -0.55 },
      { type: 'bones', at: 0.7, lane: 0.55 },
    ],
  },

  // ---- Volcano pass
  {
    id: 'lava',
    name: 'Lava Crossing',
    theme: 'volcano',
    segments: [{ straight: 50 }],
    obstacles: [
      { type: 'lava', at: 0.35, lane: -0.5, length: 14 },
      { type: 'lava', at: 0.7, lane: 0.5, length: 14 },
    ],
  },
  {
    id: 'geysers',
    name: 'Steam Vents',
    theme: 'volcano',
    segments: [{ straight: 10 }, { turn: 30, radius: 40 }, { straight: 20 }],
    obstacles: [
      { type: 'geyser', at: 0.3, lane: -0.4, period: 3, offset: 0 },
      { type: 'geyser', at: 0.55, lane: 0.4, period: 3, offset: 1 },
      { type: 'geyser', at: 0.8, lane: -0.1, period: 3, offset: 2 },
    ],
  },
  {
    id: 'stomper',
    name: 'Stomp Alley',
    theme: 'volcano',
    segments: [{ straight: 48 }],
    obstacles: [
      { type: 'stomper', at: 0.3, lane: -0.45, period: 2.4, offset: 0 },
      { type: 'stomper', at: 0.55, lane: 0.45, period: 2.4, offset: 1.2 },
      { type: 'stomper', at: 0.8, lane: -0.2, period: 2.4, offset: 0.6 },
    ],
  },

  // ---- Canyon
  {
    id: 'jump',
    name: 'Canyon Jump',
    theme: 'canyon',
    segments: [{ straight: 14 }, { straight: 12, rise: 2.5 }, { straight: 11, gap: true }, { straight: 16 }],
    obstacles: [{ type: 'boostpad', at: 0.12, lane: 0 }],
  },
  {
    id: 'boulders',
    name: 'Boulder Run',
    theme: 'canyon',
    segments: [{ straight: 50 }],
    obstacles: [
      { type: 'boulder', at: 0.35, period: 3.2, offset: 0 },
      { type: 'boulder', at: 0.7, period: 3.2, offset: 1.6 },
    ],
  },
  {
    id: 'logs',
    name: 'Swinging Logs',
    theme: 'canyon',
    segments: [{ straight: 6 }, { turn: 90, radius: 28 }, { straight: 10 }],
    obstacles: [
      { type: 'log', at: 0.2, period: 2.6, offset: 0 },
      { type: 'log', at: 0.85, period: 2.6, offset: 1.3 },
    ],
  },
];

/** Start piece (always first): the starting grid. Not pickable. */
export const START_PIECE = {
  id: 'start',
  name: 'Start',
  theme: 'jungle',
  segments: [{ straight: 30 }],
  obstacles: [],
};

/** Finish piece (always last): a short run-out after the finish line. Not pickable. */
export const FINISH_PIECE = {
  id: 'finish',
  name: 'Finish',
  theme: 'jungle',
  segments: [{ straight: 25 }],
  obstacles: [],
};

export function getPiece(id) {
  return PIECES.find((p) => p.id === id) || (id === 'start' ? START_PIECE : id === 'finish' ? FINISH_PIECE : null);
}

/** Random piece ids, handy for AI picks and for testing. */
export function randomPieceIds(count, random = Math.random) {
  return Array.from({ length: count }, () => PIECES[Math.floor(random() * PIECES.length)].id);
}
