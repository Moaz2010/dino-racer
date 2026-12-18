// OWNER: B (world and graphics). The grid course: a stone path over a lava floor that grows every round.
//
//   const course = createCourse(scene);      // 8 straight cells + 2 random pieces + a checkered finish cell
//   course.canPlace('left')                  // would this piece fit at the end? (no overlap, no touching)
//   course.addPiece('left')                  // append it; the finish cell moves to the new end
//   const hand = drawHand(course);           // { pieces: [id, id], hazard: id } for the build phase
//
// Fields and functions gameplay (Moaz) uses. Tell him before changing any of them:
//   samples        centre line points { pos, tangent, side, heading, cell, along, total } in driving order
//   width          path width in metres (2 x 44% of a cell)
//   cells          [{ x, z, dir, entry, move, finish }] grid cells in order; dir = exit direction (0 = -Z,
//                  1 = -X, 2 = +Z, 3 = +X, the same turning sense as racer.heading: + = left)
//   endFrame       { pos, heading } where the last cell ends
//   spawns         4 slots { pos, heading, index } side by side on the first cell
//   itemBoxes      [{ pos, cell }] item box spots for the whole course (rebuilt when a piece is added)
//   closed         false: the course has a start and an end, indices never wrap
//   nearest(pos, hint)      { index, distance } nearest sample; hint = last index, searches 20 either side
//   onTrack(pos)            true within 44% of a cell of the centre line; off = into the lava
//   progressAt(pos, hint)   { segment, along, total, distance }; segment = cell index, hint = last segment
//   heightAt(i)             { y, gap } (flat for now)
//   hazards                 [{ type, cell, pos, radius, phase }] placed hazards (geyser phase: off, warn, on)
//   canPlaceHazard(type, cell)  true on any cell but the first 2, the finish cell and a cell with a hazard
//   placeHazard(type, cell)     put one there (returns the hazard, or null); item boxes on that cell go away
//   hazardsAt(pos)          effects for a dino at pos: slow | boost | wall | knock | launch (see hazards.js)
//   lava.contains(pos)      true off the path (old API: everything that is not path is lava)
//   showGhost(id)           build phase: see-through cells of piece `id` at the track end, red if it does not
//                           fit; showGhost(null) hides it. Returns canPlace(id).
//   showHazardCursor(cell, type)  build phase: glowing marker on a cell (orange = allowed, red = not), with the
//                           hazard's area when `type` is given; showHazardCursor(-1) hides it.
//   hazardCells(type)       cell indices where that hazard may go (for moving the cursor along the track)
//   update(dt, time)        every frame
import * as THREE from 'three';
import { CELL, PIECES, START_PIECE, HAZARD_IDS, getPiece } from './pieces.js';
import { createLava } from './lava.js';
import { getStoneTextures } from './stoneTextures.js';
import { createHazard, updateHazardShaders, HAZARDS, hazardLane } from './hazards.js';
import { getTheme } from './themes.js';
import { buildProps } from './props.js';

export { CELL };
export const ON_TRACK = 0.44 * CELL; // metres from the centre line that still count as on the path
const HALF = ON_TRACK; // the stone path is drawn exactly as wide as the on-track zone: what you see is what counts
const PER_CELL = 8; // centre-line samples per cell
const PATH_Y = 0; // top of the stone path (dinos drive at y = 0)
const LAVA_Y = -0.9; // lava floor surface, below the path
const NO_ITEM_CELLS = 2; // never item boxes or hazards on the first cells

// Direction helpers. dir 0 = -Z (heading 0), 1 = -X, 2 = +Z, 3 = +X (heading = dir * 90 degrees, + = left).
const DX = [0, -1, 0, 1];
const DZ = [-1, 0, 1, 0];
const turn = (dir, move) => (move === 'L' ? (dir + 1) % 4 : move === 'R' ? (dir + 3) % 4 : dir);
const key = (x, z) => `${x},${z}`;

export function createCourse(scene, { random = Math.random, startPieces = 2 } = {}) {
  const group = new THREE.Group();
  group.name = 'course';
  scene.add(group);

  const course = {
    group,
    closed: false,
    width: HALF * 2,
    cell: CELL,
    cells: [],
    placed: [], // pieces in order: { id, firstCell, count }
    samples: [],
    itemBoxes: [],
    hazards: [],
    lavaLook: { flow: 0.04, glow: 1 }, // floor shader settings (kept when the floor is rebuilt)
    theme: getTheme('volcano'), // environment (themes.js): floor colours, path tint, walls, props
    spawns: [],
    endFrame: null,
    length: 0,
    lava: { contains: (p) => !course.onTrack(p) },

    canPlace(id) {
      return plan(course, id) !== null;
    },

    /** True if piece `id` fits and still leaves the track room to keep growing (it does not box itself in). */
    isOpenAfter(id, depth = 2) {
      return openAfter(course.cells, id, depth);
    },

    /** Switch the environment (themes.js id): floor shader colours, path tint, walls and props. */
    setTheme(id) {
      const t = getTheme(id);
      if (course.theme === t && course.floor) return;
      course.theme = t;
      course.lavaLook.flow = t.floor.flow;
      course.lavaLook.glow = t.floor.glow;
      rebuild(course);
    },

    /** Append a piece (returns false if it does not fit). The finish cell moves to the new end. */
    addPiece(id) {
      const cells = plan(course, id);
      if (!cells) return false;
      course.cells.pop(); // old finish cell
      course.placed.push({ id, firstCell: course.cells.length, count: cells.length - 1 });
      course.cells.push(...cells);
      rebuild(course);
      return true;
    },

    /** Back to the start track: 8 straight cells + `startPieces` random pieces + finish. */
    reset(rand = random) {
      // A long start track can box itself in, so try a few random tracks and keep the first that fits every
      // piece (or the longest one).
      let best = null;
      for (let attempt = 0; attempt < 30; attempt++) {
        course.cells = [];
        course.placed = [];
        appendRaw(course, START_PIECE);
        let lastId = null;
        for (let i = 0; i < startPieces; i++) {
          // Never the same corner piece twice in a row: the track flows instead of spiralling.
          const fits = PIECES.filter((p) => course.isOpenAfter(p.id) && !(p.id === lastId && p.id !== 'straight'));
          const pick = fits[Math.floor(rand() * fits.length)];
          if (!pick) break;
          const cells = plan(course, pick.id);
          course.cells.pop(); // old finish cell
          course.placed.push({ id: pick.id, firstCell: course.cells.length, count: cells.length - 1 });
          course.cells.push(...cells);
          lastId = pick.id;
        }
        if (!best || course.placed.length > best.placed.length) best = { cells: course.cells, placed: course.placed };
        if (course.placed.length >= startPieces + 1) break;
      }
      course.cells = best.cells;
      course.placed = best.placed;
      rebuild(course);
    },

    nearest(position, hint = -1) {
      const s = course.samples;
      const from = hint < 0 ? 0 : Math.max(0, hint - 20);
      const to = hint < 0 ? s.length - 1 : Math.min(s.length - 1, hint + 20);
      let best = from;
      let bestD = Infinity;
      for (let i = from; i <= to; i++) {
        const dx = s[i].pos.x - position.x;
        const dz = s[i].pos.z - position.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return { index: best, distance: Math.sqrt(bestD) };
    },

    /** Exact distance to the centre line, using the grid cells around the position. */
    distanceToCentre(position) {
      const gx = Math.round(position.x / CELL);
      const gz = Math.round(position.z / CELL);
      let best = Infinity;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const i = course.lookup.get(key(gx + ox, gz + oz));
          if (i !== undefined) best = Math.min(best, queryCell(course.cells[i], position).distance);
        }
      }
      return best;
    },

    onTrack(position) {
      return course.distanceToCentre(position) <= ON_TRACK;
    },

    /**
     * Closest point on the centre line (exact, from the grid cells around the position), written into `out`.
     * Returns the distance. Walls (gameplay) push a dino back along (position - out).
     */
    closestOnCentre(position, out) {
      const gx = Math.round(position.x / CELL);
      const gz = Math.round(position.z / CELL);
      let best = Infinity;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const i = course.lookup.get(key(gx + ox, gz + oz));
          if (i === undefined) continue;
          const d = closestInCell(course.cells[i], position, tmpClosest);
          if (d < best) {
            best = d;
            out.copy(tmpClosest);
          }
        }
      }
      return best;
    },

    /** Guard rails along both edges (gameplay's lobby option "Walls"). Off = open edges over the lava. */
    walls: false,
    setWalls(on) {
      if (course.walls === !!on && course.floor) return;
      course.walls = !!on;
      rebuild(course);
    },

    /**
     * How far along the course a position is. Only cells near `hint` (the last segment) are searched,
     * so a dino cannot jump ahead across a bend. Use hint = -1 the first time.
     */
    progressAt(position, hint = -1) {
      const n = course.cells.length;
      const from = hint < 0 ? 0 : Math.max(0, hint - 1);
      const to = hint < 0 ? n - 1 : Math.min(n - 1, hint + 2);
      let best = { segment: from, along: 0, total: 0, distance: Infinity };
      for (let i = from; i <= to; i++) {
        const q = queryCell(course.cells[i], position);
        if (q.distance < best.distance) best = { segment: i, along: q.along, total: course.cells[i].start + q.along, distance: q.distance };
      }
      return best;
    },

    heightAt() {
      return { y: PATH_Y, gap: false };
    },

    canPlaceHazard(type, cellIndex) {
      const c = course.cells[cellIndex];
      return !!HAZARDS[type] && !!c && cellIndex >= NO_ITEM_CELLS && !c.finish && !c.hazard;
    },

    /** Place a hazard on a cell. lane (optional) = sideways shift in metres; the default depends on the type. */
    placeHazard(type, cellIndex, { lane } = {}) {
      if (!course.canPlaceHazard(type, cellIndex)) return null;
      course.cells[cellIndex].hazard = { type, lane };
      rebuild(course);
      return course.hazards.find((h) => h.cell === cellIndex);
    },

    /** Effects from every hazard touching a dino at `position` (usually none or one). */
    hazardsAt(position, out = []) {
      out.length = 0;
      for (const h of course.hazards) {
        const dx = h.pos.x - position.x;
        const dz = h.pos.z - position.z;
        const reach = h.radius + 3; // cheap check first
        if (dx * dx + dz * dz > reach * reach) continue;
        const e = h.hits(position);
        if (e) {
          e.hazard = h;
          e.obstacle = h.type; // racer.js keys "first touch" and sound events on this
          out.push(e);
        }
      }
      return out;
    },

    showGhost(id) {
      course.ghostId = id || null;
      drawOverlay(course);
      return course.ghostId ? course.canPlace(course.ghostId) : false;
    },

    showHazardCursor(cellIndex = -1, type = null) {
      course.cursorCell = cellIndex ?? -1;
      course.cursorType = type;
      drawOverlay(course);
      return cellIndex >= 0 && course.canPlaceHazard(type || 'tar', cellIndex);
    },

    hazardCells(type) {
      return course.cells.map((_, i) => i).filter((i) => course.canPlaceHazard(type, i));
    },

    /** Show or hide thin outlines of every grid cell (preview and debugging). */
    showCells(on) {
      course.cellLines.visible = on;
    },

    update(dt, time) {
      if (course.floor) {
        course.floor.update(dt, time);
        course.floor.material.uniforms.uFlowSpeed.value = course.lavaLook.flow;
        course.floor.material.uniforms.uGlow.value = course.lavaLook.glow;
      }
      updateHazardShaders(time);
      for (const h of course.hazards) h.update(dt, time);
      animateOverlay(course, time);
    },

    dispose() {
      clearGroup(group);
      clearGroup(course.overlay);
      scene.remove(group, course.overlay);
    },
  };
  // Build-phase overlay (ghost piece, hazard cursor) lives outside `group`, so a rebuild does not wipe its state.
  course.overlay = new THREE.Group();
  course.overlay.name = 'buildOverlay';
  scene.add(course.overlay);
  course.ghostId = null;
  course.cursorCell = -1;
  course.cursorType = null;
  course.reset();
  return course;
}

/**
 * Hand for the build phase: 2 track pieces that fit at the end right now + 1 hazard id.
 * If the track is boxed in, `pieces` can hold fewer than 2 (or none): gameplay then skips to the hazard.
 */
export function drawHand(course, random = Math.random) {
  // Only pieces that fit AND leave the track open space to keep growing (play-test, Fri 18: the track spiralled
  // into a pocket, then no road piece fitted any more and hands came with a single hazard card). Fall back to
  // pieces that merely fit only if no safe one exists.
  const fits = PIECES.filter((p) => course.canPlace(p.id)).map((p) => p.id);
  const safe = fits.filter((id) => course.isOpenAfter(id));
  const pool = safe.length ? safe : fits;
  const pieces = [];
  while (pieces.length < 2 && pool.length) pieces.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  // The hand is always 3 playable cards: if fewer road pieces fit, extra (different) hazards fill the hand.
  const hzPool = HAZARD_IDS.filter((id) => course.hazardCells(id).length);
  const hazards = [];
  while (pieces.length + hazards.length < 3 && hzPool.length) hazards.push(hzPool.splice(Math.floor(random() * hzPool.length), 1)[0]);
  return { pieces, hazard: hazards[0] || null, hazards };
}

/**
 * Free room in front of the track end after `cells` were added: a flood fill over grid cells that are neither
 * taken nor touching a taken cell (the placement rule), from the new finish cell. Stops counting at `cap`.
 * The grid is endless, so a fill that reaches `cap` means the track is not boxed in.
 */
/**
 * Does piece `id` fit after `cells` and leave the track open? Open = the flood fill below reaches its cap AND
 * (looking `depth` pieces ahead) some next piece is open too, so a hand never runs out of road pieces.
 */
function openAfter(cells, id, depth, cap = 260) {
  const p = planCells({ cells }, id);
  if (!p || !p.ok) return false;
  const body = cells.slice(0, -1);
  const taken = new Set(body.map((c) => key(c.x, c.z)));
  for (const c of p.cells.slice(0, -1)) taken.add(key(c.x, c.z));
  if (openRoom(taken, p.cells.at(-1), cap) < cap) return false;
  if (depth <= 0) return true;
  const next = [...body, ...p.cells];
  return PIECES.some((q) => openAfter(next, q.id, depth - 1, cap));
}

function openRoom(takenKeys, finish, cap = 260) {
  const free = (x, z) => {
    if (takenKeys.has(key(x, z))) return false;
    for (let d = 0; d < 4; d++) if (takenKeys.has(key(x + DX[d], z + DZ[d]))) return false;
    return true;
  };
  const seen = new Set();
  const queue = [];
  for (let d = 0; d < 4; d++) {
    const x = finish.x + DX[d];
    const z = finish.z + DZ[d];
    if (free(x, z)) {
      seen.add(key(x, z));
      queue.push([x, z]);
    }
  }
  while (queue.length && seen.size < cap) {
    const [x, z] = queue.shift();
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d];
      const nz = z + DZ[d];
      const k = key(nx, nz);
      if (seen.has(k) || !free(nx, nz)) continue;
      seen.add(k);
      queue.push([nx, nz]);
    }
  }
  return seen.size;
}

// ---------------------------------------------------------------- the grid

/** Make a cell after `prev` (or the very first cell, entering from +Z). */
function nextCell(prev, move) {
  const entry = prev ? prev.dir : 0;
  const x = prev ? prev.x + DX[prev.dir] : 0;
  const z = prev ? prev.z + DZ[prev.dir] : 0;
  return { x, z, entry, dir: turn(entry, move), move, finish: false };
}

/** Add a piece's cells without the placement check (only the start piece uses this), then a finish cell. */
function appendRaw(course, piece) {
  course.placed.push({ id: piece.id, firstCell: course.cells.length, count: piece.moves.length });
  for (const m of piece.moves) course.cells.push(nextCell(course.cells.at(-1), m));
  const finish = nextCell(course.cells.at(-1), 'F');
  finish.finish = true;
  course.cells.push(finish);
}

/**
 * The cells a piece would add (plus the new finish cell), or null if they break the placement rule:
 * a new cell may not overlap or touch (share an edge with) any cell except the one it extends from.
 */
function plan(course, id) {
  const p = planCells(course, id);
  return p && p.ok ? p.cells : null;
}

/** Like plan, but always returns all the cells, with `bad: true` on each cell that breaks the rule (for the ghost). */
function planCells(course, id) {
  const piece = getPiece(id);
  if (!piece) return null;
  const body = course.cells.slice(0, -1); // the current finish cell will move, so it does not count
  const taken = new Set(body.map((c) => key(c.x, c.z)));
  const cells = [];
  let ok = true;
  let prev = body.at(-1);
  const moves = [...piece.moves, 'F']; // the finish cell must fit too
  for (const m of moves) {
    const c = nextCell(prev, m);
    c.bad = taken.has(key(c.x, c.z));
    for (let d = 0; d < 4; d++) {
      const nk = key(c.x + DX[d], c.z + DZ[d]);
      if (taken.has(nk) && nk !== key(prev.x, prev.z)) c.bad = true;
    }
    if (c.bad) ok = false;
    taken.add(key(c.x, c.z));
    cells.push(c);
    prev = c;
  }
  cells.at(-1).finish = true;
  return { cells, ok };
}

/** Path sizes for other tools (exportUnreal.js): half width, path top and lava height, in metres. */
export const PATH = { HALF, PATH_Y, LAVA_Y, PER_CELL };

/**
 * Centre line of one cell at the origin, entered from +Z and driven towards -Z, for move 'F', 'L' or 'R':
 * n + 1 points { pos, heading }. Used to export the cell meshes for Unreal.
 */
export function cellCentreLine(move, n = PER_CELL) {
  const c = nextCell(null, move);
  c.geo = cellGeometry(c);
  return Array.from({ length: n + 1 }, (_, k) => {
    const { pos, heading } = pointInCell(c, k / n);
    return { pos: pos.clone(), heading };
  });
}

/** Centre-line geometry of one cell: entry and exit points, and for turns the arc centre. */
function cellGeometry(c) {
  const cx = c.x * CELL;
  const cz = c.z * CELL;
  const h = CELL / 2;
  const a = new THREE.Vector3(cx - DX[c.entry] * h, PATH_Y, cz - DZ[c.entry] * h); // entry edge midpoint
  const b = new THREE.Vector3(cx + DX[c.dir] * h, PATH_Y, cz + DZ[c.dir] * h); // exit edge midpoint
  if (c.entry === c.dir) return { a, b, straight: true, length: CELL };
  const k = new THREE.Vector3(a.x + DX[c.dir] * h, PATH_Y, a.z + DZ[c.dir] * h); // shared corner = arc centre
  const a0 = Math.atan2(a.z - k.z, a.x - k.x);
  let sweep = Math.atan2(b.z - k.z, b.x - k.x) - a0;
  sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep)); // +-90 degrees
  return { a, b, k, a0, sweep, straight: false, length: (Math.PI / 2) * h };
}

const tmp = new THREE.Vector3();
const tmpClosest = new THREE.Vector3();
/** Closest point to p on one cell's centre line (into out); returns the distance. */
function closestInCell(c, p, out) {
  const g = c.geo;
  if (g.straight) {
    const len = g.length;
    const ux = (g.b.x - g.a.x) / len;
    const uz = (g.b.z - g.a.z) / len;
    const along = THREE.MathUtils.clamp((p.x - g.a.x) * ux + (p.z - g.a.z) * uz, 0, len);
    out.set(g.a.x + ux * along, PATH_Y, g.a.z + uz * along);
    return Math.hypot(p.x - out.x, p.z - out.z);
  }
  const r = CELL / 2;
  const ang = Math.atan2(p.z - g.k.z, p.x - g.k.x);
  let rel = ang - g.a0;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel)) * Math.sign(g.sweep);
  if (rel >= 0 && rel <= Math.PI / 2) out.set(g.k.x + Math.cos(ang) * r, PATH_Y, g.k.z + Math.sin(ang) * r);
  else {
    const da = Math.hypot(p.x - g.a.x, p.z - g.a.z);
    const db = Math.hypot(p.x - g.b.x, p.z - g.b.z);
    out.copy(da < db ? g.a : g.b).setY(PATH_Y);
  }
  return Math.hypot(p.x - out.x, p.z - out.z);
}
/** Distance from p to a cell's centre line, and how far along the cell the closest point is. */
function queryCell(c, p) {
  const g = c.geo;
  if (g.straight) {
    const len = g.length;
    const ux = (g.b.x - g.a.x) / len;
    const uz = (g.b.z - g.a.z) / len;
    const along = THREE.MathUtils.clamp((p.x - g.a.x) * ux + (p.z - g.a.z) * uz, 0, len);
    const dx = p.x - (g.a.x + ux * along);
    const dz = p.z - (g.a.z + uz * along);
    return { distance: Math.hypot(dx, dz), along };
  }
  const r = CELL / 2;
  const ang = Math.atan2(p.z - g.k.z, p.x - g.k.x);
  let rel = ang - g.a0;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel)) * Math.sign(g.sweep); // 0..PI/2 inside the corner
  if (rel >= 0 && rel <= Math.PI / 2) {
    return { distance: Math.abs(Math.hypot(p.x - g.k.x, p.z - g.k.z) - r), along: rel * r };
  }
  const da = tmp.set(p.x - g.a.x, 0, p.z - g.a.z).length();
  const db = tmp.set(p.x - g.b.x, 0, p.z - g.b.z).length();
  return da < db ? { distance: da, along: 0 } : { distance: db, along: g.length };
}

/** Point and heading at fraction t (0..1) through a cell. */
function pointInCell(c, t, out = new THREE.Vector3()) {
  const g = c.geo;
  const he = c.entry * (Math.PI / 2);
  let dh = c.dir * (Math.PI / 2) - he;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  if (g.straight) out.lerpVectors(g.a, g.b, t);
  else {
    const a = g.a0 + g.sweep * t;
    out.set(g.k.x + Math.cos(a) * (CELL / 2), PATH_Y, g.k.z + Math.sin(a) * (CELL / 2));
  }
  return { pos: out, heading: he + dh * t };
}

// ---------------------------------------------------------------- rebuild everything from the cells

function rebuild(course) {
  clearGroup(course.group);
  const cells = course.cells;
  course.lookup = new Map(cells.map((c, i) => [key(c.x, c.z), i]));

  // Centre line samples.
  const samples = (course.samples = []);
  let total = 0;
  const UP = new THREE.Vector3(0, 1, 0);
  const push = (c, i, t, along) => {
    const { pos, heading } = pointInCell(c, t);
    const tangent = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const side = new THREE.Vector3().crossVectors(tangent, UP).normalize(); // right
    samples.push({ pos: pos.clone(), tangent, side, heading, cell: i, along, total: c.start + along });
  };
  cells.forEach((c, i) => {
    c.geo = cellGeometry(c);
    c.start = total;
    if (i === 0) push(c, 0, 0, 0);
    for (let k = 1; k <= PER_CELL; k++) push(c, i, k / PER_CELL, (k / PER_CELL) * c.geo.length);
    total += c.geo.length;
  });
  course.length = total;

  const last = cells.at(-1);
  course.endFrame = { pos: last.geo.b.clone(), heading: last.dir * (Math.PI / 2) };

  // Starting slots: side by side across the first cell, facing down the track.
  const first = samples[PER_CELL / 2];
  course.spawns = [-3.6, -1.2, 1.2, 3.6].map((lane) => ({
    pos: first.pos.clone().addScaledVector(first.side, lane),
    heading: first.heading,
    index: PER_CELL / 2,
  }));

  // Item box spots from each placed piece's `items`.
  course.itemBoxes = [];
  for (const placed of course.placed) {
    for (const row of getPiece(placed.id).items || []) {
      const ci = placed.firstCell + row.cell;
      const c = cells[ci];
      if (!c || ci < NO_ITEM_CELLS || c.finish || c.hazard) continue;
      const s = samples[ci * PER_CELL + PER_CELL / 2]; // middle of that cell
      const spread = row.count === 3 ? [-3.2, 0, 3.2] : row.count === 2 ? [-2.2, 2.2] : [0];
      for (const lane of spread) course.itemBoxes.push({ pos: s.pos.clone().addScaledVector(s.side, lane).setY(PATH_Y + 1.2), cell: ci });
    }
  }

  // Visuals.
  const group = course.group;
  course.hazards = [];
  cells.forEach((c, i) => {
    if (!c.hazard) return;
    const h = createHazard(group, c.hazard.type, samples[i * PER_CELL + PER_CELL / 2], i, c.hazard.lane);
    if (h) course.hazards.push(h);
  });
  group.add(buildPath(samples, course.theme));
  if (course.walls) group.add(buildRails(samples, course.theme));
  group.add(buildFinish(last));
  group.add(buildStartLine(samples[PER_CELL]));
  group.add(buildGate(samples[PER_CELL], 'START', '#ffc25a'));
  group.add(buildGate(samples[samples.length - 1 - PER_CELL / 2], 'FINISH', '#ffffff'));
  course.cellLines = buildCellLines(cells);
  group.add(course.cellLines);
  course.floor = buildLavaFloor(group, samples, course.theme);
  group.add(buildProps(course.theme.props, samples, (p) => course.distanceToCentre(p), HALF));
  if (course.overlay) drawOverlay(course);
}

// ---------------------------------------------------------------- visuals

let stoneTexture = null;
/**
 * Canvas texture: big warm sandstone flagstones (4 across the path) with thin dark joints, a soft bevel on
 * every stone and a dark basalt kerb along both edges, so the path reads clearly against the lava. Made once.
 */
export function getStoneTexture() {
  if (stoneTexture) return stoneTexture;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#5a4536'; // joints
  g.fillRect(0, 0, S, S);
  const KERB = 30; // px of dark kerb on each side
  const inner = S - KERB * 2;
  const rows = 4;
  const rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    // Stones of random width per row (a running bond, never a grid).
    let x = KERB - (row % 2 ? inner / 8 : 0);
    while (x < S - KERB) {
      const w = inner / 4 * (0.75 + rand() * 0.6);
      const x0 = Math.max(KERB, x) + 4;
      const x1 = Math.min(S - KERB, x + w) - 4;
      const y0 = row * rowH + 4;
      const y1 = row * rowH + rowH - 4;
      if (x1 - x0 > 12) {
        const v = rand();
        const base = [214 + v * 22, 184 + v * 20, 140 + v * 18]; // sandstone, slightly varied
        const grd = g.createLinearGradient(x0, y0, x1, y1);
        grd.addColorStop(0, `rgb(${base[0] + 14},${base[1] + 12},${base[2] + 10})`);
        grd.addColorStop(1, `rgb(${base[0] - 22},${base[1] - 24},${base[2] - 24})`);
        g.fillStyle = grd;
        g.beginPath();
        g.roundRect(x0, y0, x1 - x0, y1 - y0, 14);
        g.fill();
        // A few speckles and one crack line so the stone is not flat plastic.
        g.fillStyle = 'rgba(90,60,40,0.10)';
        for (let k = 0; k < 14; k++) g.fillRect(x0 + rand() * (x1 - x0), y0 + rand() * (y1 - y0), 3, 3);
        if (rand() < 0.35) {
          g.strokeStyle = 'rgba(80,55,40,0.25)';
          g.lineWidth = 2;
          g.beginPath();
          const cx = x0 + rand() * (x1 - x0);
          g.moveTo(cx, y0 + 6);
          g.lineTo(cx + (rand() - 0.5) * 30, (y0 + y1) / 2);
          g.lineTo(cx + (rand() - 0.5) * 40, y1 - 8);
          g.stroke();
        }
      }
      x += w;
    }
  }
  // Basalt kerb along both edges, with a warm lit lip on the inside.
  for (const [x0, dir] of [[0, 1], [S - KERB, -1]]) {
    g.fillStyle = '#2a1d19';
    g.fillRect(x0, 0, KERB, S);
    g.fillStyle = 'rgba(255,170,90,0.35)';
    g.fillRect(dir > 0 ? KERB - 5 : S - KERB, 0, 5, S);
  }
  stoneTexture = new THREE.CanvasTexture(c);
  stoneTexture.wrapS = stoneTexture.wrapT = THREE.RepeatWrapping;
  stoneTexture.colorSpace = THREE.SRGBColorSpace;
  stoneTexture.anisotropy = 8;
  stoneTexture.userData.keep = true;
  return stoneTexture;
}

let pathMaterial = null;
/** One PBR material for the path (base colour, normal map, roughness map from stoneTextures.js), shared by rebuilds. */
export function getPathMaterial() {
  if (pathMaterial) return pathMaterial;
  const { map, normalMap, roughnessMap } = getStoneTextures();
  pathMaterial = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(1, 1), // bump strength; the preview has a slider
    roughnessMap,
    roughness: 1, // multiplied by the roughness map
    side: THREE.DoubleSide,
  });
  pathMaterial.userData.keep = true;
  return pathMaterial;
}

let sideGlow = null;
/** Vertical gradient for the rock walls: dark at the top, glowing lava orange where they meet the lava. */
function getSideGlowTexture() {
  if (sideGlow) return sideGlow;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 64);
  // White ramp: the theme's wall glow colour tints it (emissive colour x this map).
  grd.addColorStop(0, '#000000');
  grd.addColorStop(0.45, '#0c0c0c');
  grd.addColorStop(0.8, '#a0a0a0');
  grd.addColorStop(1, '#ffffff');
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 64);
  sideGlow = new THREE.CanvasTexture(c);
  sideGlow.colorSpace = THREE.SRGBColorSpace;
  sideGlow.userData.keep = true;
  return sideGlow;
}

/** The stone path: top surface plus rock walls that drop into the lava (glowing at the bottom). */
function buildPath(samples, theme) {
  const top = { pos: [], uv: [], idx: [] };
  const wall = { pos: [], uv: [], idx: [] };
  const l = new THREE.Vector3();
  const r = new THREE.Vector3();
  const lb = new THREE.Vector3();
  const rb = new THREE.Vector3();
  let dist = 0;
  samples.forEach((s, i) => {
    if (i > 0) dist += s.pos.distanceTo(samples[i - 1].pos);
    l.copy(s.pos).addScaledVector(s.side, -HALF);
    r.copy(s.pos).addScaledVector(s.side, HALF);
    lb.copy(l).addScaledVector(s.side, -0.9);
    rb.copy(r).addScaledVector(s.side, 0.9);
    const t0 = top.pos.length / 3;
    top.pos.push(l.x, PATH_Y, l.z, r.x, PATH_Y, r.z);
    // World-space (planar) UVs, one texture tile per path width: the stones keep one size everywhere. Along-the-road
    // UVs squeezed the whole texture into a fan on the inside of every corner (finishing pass, Fri 18).
    top.uv.push(l.x / (HALF * 2), -l.z / (HALF * 2), r.x / (HALF * 2), -r.z / (HALF * 2));
    if (i > 0) top.idx.push(t0 - 2, t0 - 1, t0, t0 - 1, t0 + 1, t0);
    // walls: left top, left bottom, right top, right bottom
    const w0 = wall.pos.length / 3;
    const wy = LAVA_Y - 0.4;
    wall.pos.push(l.x, PATH_Y, l.z, lb.x, wy, lb.z, r.x, PATH_Y, r.z, rb.x, wy, rb.z);
    const u = dist / 4;
    wall.uv.push(u, 0, u, 1, u, 0, u, 1);
    if (i > 0) {
      const p = w0 - 4;
      wall.idx.push(p + 1, p, w0 + 1, p, w0, w0 + 1); // left wall faces outwards
      wall.idx.push(p + 2, p + 3, w0 + 2, p + 3, w0 + 3, w0 + 2); // right wall
    }
  });
  // Close the start and the end of the path with rock caps.
  const n = samples.length;
  wall.idx.push(0, 2, 1, 2, 3, 1);
  const e = (n - 1) * 4;
  wall.idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2);

  const make = (d) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
    geo.setIndex(d.idx);
    geo.computeVertexNormals();
    return geo;
  };
  const group = new THREE.Group();
  group.name = 'path';
  const pathMat = getPathMaterial();
  pathMat.color.set(theme.path); // theme tint over B's stone texture (mossy, red sandstone, weathered wood)
  const surface = new THREE.Mesh(make(top), pathMat);
  surface.receiveShadow = true;
  const walls = new THREE.Mesh(
    make(wall),
    new THREE.MeshStandardMaterial({ color: theme.wall.color, roughness: 0.95, emissive: theme.wall.glow, emissiveMap: getSideGlowTexture(), emissiveIntensity: theme.wall.glowPower * 1.6, side: THREE.DoubleSide }),
  );
  walls.castShadow = true;
  group.add(surface, walls);
  return group;
}

let kerbTexture = null;
/** Kerb blocks for the rail stripe: white blocks with dark seams; the theme's stripe colour tints them. */
function getKerbTexture() {
  if (kerbTexture) return kerbTexture;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 8;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 32, 8);
  g.fillStyle = '#5a5a5a'; // every other block darker: reads as a racing kerb from the high camera
  g.fillRect(32, 0, 32, 8);
  g.fillStyle = '#141414';
  g.fillRect(30, 0, 2, 8); // seams between blocks
  g.fillRect(62, 0, 2, 8);
  kerbTexture = new THREE.CanvasTexture(c);
  kerbTexture.colorSpace = THREE.SRGBColorSpace;
  kerbTexture.wrapS = THREE.RepeatWrapping;
  kerbTexture.userData.keep = true;
  return kerbTexture;
}

// Guard rail profile (metres out from the path edge, heights above the path top).
const RAIL = { in: 0.05, out: 0.8, top: 0.9, bottom: -0.9, stripeLo: 0.4, stripeHi: 0.7 };
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Guard rails on both edges of the path (the "Walls: On" option): a low wall in the theme's stone or wood,
 * a kerb stripe on the inside face (it blooms where the theme's stripe colour is above 1), squat posts every
 * 6 m with a glowing cap, and end walls behind the start and past the finish. A few draw calls in total.
 */
function buildRails(samples, theme) {
  const look = theme.rail || { color: 0x3a302a, stripe: [1, 1, 1], band: 0x222222, post: [1.5, 1.2, 0.8] };
  const body = { pos: [], uv: [], idx: [] };
  const stripe = { pos: [], uv: [], idx: [] };
  const P = new THREE.Vector3();
  // rows: per sample a pair of points [x, y, z, u, v]; consecutive samples are joined into quads.
  const quadStrip = (d, rows) => {
    const base = d.pos.length / 3;
    rows.forEach(([a, b], i) => {
      d.pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      d.uv.push(a[3], a[4], b[3], b[4]);
      if (i > 0) {
        const q = base + (i - 1) * 2;
        d.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    });
  };
  for (const sx of [-1, 1]) {
    const faces = { inner: [], top: [], outer: [], stripe: [] };
    let dist = 0;
    samples.forEach((s, i) => {
      if (i > 0) dist += s.pos.distanceTo(samples[i - 1].pos);
      const at = (lat, y, u, v) => {
        P.copy(s.pos).addScaledVector(s.side, sx * (HALF + lat));
        return [P.x, PATH_Y + y, P.z, u, v];
      };
      const u = dist / 3;
      faces.inner.push([at(RAIL.in, RAIL.bottom, u, 0), at(RAIL.in, RAIL.top, u, 1)]);
      faces.top.push([at(RAIL.in, RAIL.top, u, 0), at(RAIL.out, RAIL.top, u, 1)]);
      faces.outer.push([at(RAIL.out, RAIL.top, u, 0), at(RAIL.out, RAIL.bottom, u, 1)]);
      faces.stripe.push([at(RAIL.in - 0.03, RAIL.stripeLo, u, 0), at(RAIL.in - 0.03, RAIL.stripeHi, u, 1)]);
    });
    quadStrip(body, faces.inner);
    quadStrip(body, faces.outer);
    quadStrip(stripe, faces.top); // the top is the kerb: it is what the high race camera sees
    quadStrip(stripe, faces.stripe);
  }
  const make = (d) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
    geo.setIndex(d.idx);
    geo.computeVertexNormals();
    return geo;
  };
  const group = new THREE.Group();
  group.name = 'rails';
  const rail = new THREE.Mesh(make(body), new THREE.MeshStandardMaterial({ color: look.color, roughness: 0.85, side: THREE.DoubleSide }));
  rail.castShadow = true;
  rail.receiveShadow = true;
  const stripeMat = new THREE.MeshBasicMaterial({ map: getKerbTexture(), color: new THREE.Color(...look.stripe), side: THREE.DoubleSide });
  group.add(rail, new THREE.Mesh(make(stripe), stripeMat));

  // Posts every 4 samples (6 m) on both sides, each with a glowing cap: two instanced draw calls for all of them.
  const postH = 1.35;
  const postGeo = new THREE.BoxGeometry(0.85, postH, 0.85);
  postGeo.translate(0, postH / 2 - 0.35, 0);
  const capGeo = new THREE.BoxGeometry(0.62, 0.16, 0.62);
  const spots = [];
  for (let i = 2; i < samples.length - 1; i += 4) for (const sx of [-1, 1]) spots.push([samples[i], sx]);
  const postMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.band), roughness: 0.8, flatShading: true });
  const posts = new THREE.InstancedMesh(postGeo, postMat, spots.length);
  const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...look.post) }), spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  spots.forEach(([s, sx], k) => {
    P.copy(s.pos).addScaledVector(s.side, sx * (HALF + (RAIL.in + RAIL.out) / 2)).setY(PATH_Y);
    q.setFromAxisAngle(UP_AXIS, s.heading);
    posts.setMatrixAt(k, m.compose(P, q, one));
    P.y = PATH_Y + postH - 0.35 + 0.08;
    caps.setMatrixAt(k, m.compose(P, q, one));
  });
  posts.castShadow = true;
  group.add(posts, caps);

  // End walls: behind the start and past the finish, so nobody drives off either end.
  const endMat = new THREE.MeshStandardMaterial({ color: look.color, roughness: 0.85, flatShading: true });
  for (const [s, back] of [[samples[0], 1], [samples.at(-1), -1]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + RAIL.out * 2, RAIL.top - RAIL.bottom, RAIL.out - RAIL.in), endMat);
    wall.position.copy(s.pos).addScaledVector(s.tangent, -back * 0.3).setY(PATH_Y + (RAIL.top + RAIL.bottom) / 2);
    wall.rotation.y = s.heading;
    wall.castShadow = true;
    const glow = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, RAIL.stripeHi - RAIL.stripeLo, 0.04), stripeMat);
    glow.position.copy(s.pos).addScaledVector(s.tangent, -back * 0.3 + back * ((RAIL.out - RAIL.in) / 2 + 0.03));
    glow.position.y = PATH_Y + (RAIL.stripeLo + RAIL.stripeHi) / 2;
    glow.rotation.y = s.heading;
    group.add(wall, glow);
  }
  return group;
}

let checkerTexture = null;
function getCheckerTexture() {
  if (checkerTexture) return checkerTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
    g.fillStyle = (x + y) % 2 ? '#151515' : '#f4f1ea';
    g.fillRect(x * 8, y * 8, 8, 8);
  }
  checkerTexture = new THREE.CanvasTexture(c);
  checkerTexture.colorSpace = THREE.SRGBColorSpace;
  checkerTexture.magFilter = THREE.NearestFilter;
  checkerTexture.wrapS = checkerTexture.wrapT = THREE.RepeatWrapping;
  checkerTexture.userData.keep = true;
  return checkerTexture;
}

/** Checkered floor on the finish cell (always a straight cell). */
function buildFinish(c) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2 - 0.6, CELL - 0.4),
    new THREE.MeshStandardMaterial({ map: getCheckerTexture(), roughness: 0.7 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = c.dir * (Math.PI / 2);
  mesh.position.set(c.x * CELL, PATH_Y + 0.02, c.z * CELL);
  mesh.receiveShadow = true;
  mesh.name = 'finish';
  return mesh;
}

/** White start line at the end of the first cell (dinos start just behind it). */
function buildStartLine(s) {
  const tex = getCheckerTexture().clone();
  tex.repeat.set((HALF * 2 - 0.6) / 1.6, 0.8 / 1.6); // 8 squares per 1.6 m, two rows: a real chequered line
  tex.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 - 0.6, 0.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = s.heading;
  mesh.position.copy(s.pos).setY(PATH_Y + 0.02);
  mesh.receiveShadow = true;
  return mesh;
}

/** A gate over the road: two basalt pillars with glowing braziers and a banner (START or FINISH). */
function buildGate(s, text, color) {
  const gate = new THREE.Group();
  gate.name = `gate_${text.toLowerCase()}`;
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2e211c, roughness: 0.85, flatShading: true });
  const fireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.3, 0.3) }); // > 1: blooms
  const h = 6.5;
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, h, 7), pillarMat);
    pillar.position.set(sx * (HALF + 0.9), h / 2, 0);
    pillar.castShadow = true;
    const fire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), fireMat);
    fire.position.set(sx * (HALF + 0.9), h + 0.4, 0);
    gate.add(pillar, fire);
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 32; i++) {
    g.fillStyle = i % 2 ? '#1a110e' : '#f6ead2';
    g.fillRect(i * 16, 0, 16, 8);
    g.fillRect(i * 16 + 8, 56, 16, 8);
  }
  g.fillStyle = '#1a110e';
  g.fillRect(0, 8, 512, 48);
  g.font = '900 40px "Lilita One", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, 256, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Two one-sided faces back to back, so the word reads the right way round from both sides.
  const bannerGeo = new THREE.PlaneGeometry(HALF * 2 + 1.8, 1.4);
  const bannerMat = new THREE.MeshBasicMaterial({ map: tex });
  for (const turn of [0, Math.PI]) {
    const face = new THREE.Group();
    face.rotation.y = turn;
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.y = h - 0.6;
    banner.rotation.x = -0.5; // tilted towards the high race camera so it reads from above
    face.add(banner);
    gate.add(face);
  }
  gate.position.copy(s.pos);
  gate.rotation.y = s.heading;
  return gate;
}

/** Thin outline of every cell (hidden by default; the preview has a toggle). */
function buildCellLines(cells) {
  const pts = [];
  const h = CELL / 2;
  for (const c of cells) {
    const x = c.x * CELL;
    const z = c.z * CELL;
    const y = PATH_Y + 0.05;
    const corners = [[-h, -h], [h, -h], [h, h], [-h, h]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = corners[i];
      const [bx, bz] = corners[(i + 1) % 4];
      pts.push(x + ax, y, z + az, x + bx, y, z + bz);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
  lines.visible = false;
  lines.name = 'cellLines';
  return lines;
}

/** One big lava plane under the whole course (task 10 adds glow, bloom and embers). */
function buildLavaFloor(group, samples, theme) {
  const box = new THREE.Box3();
  samples.forEach((s) => box.expandByPoint(s.pos));
  // Big enough that the high build camera never sees past the edge: at least 320 m, and more for a long course
  // (the overview of a 650 m course showed the floor's edge in the first build frames, Sat 19).
  const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
  box.expandByScalar(Math.max(320, span * 1.1));
  const sizeX = box.max.x - box.min.x;
  const sizeZ = box.max.z - box.min.z;
  const centre = new THREE.Vector3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2);
  const floor = createLava(group, {
    width: sizeX,
    depth: sizeZ,
    position: centre,
    y: LAVA_Y,
    light: false,
    scale: [sizeX / theme.floor.scale, sizeZ / theme.floor.scale], // one crust plate (or ripple cell) per few metres
    segments: [Math.min(220, Math.ceil(sizeX / 6)), Math.min(220, Math.ceil(sizeZ / 6))],
  });
  // Theme colours (themes.js): the same Voronoi shader reads as lava, a river, quicksand or tar.
  const u = floor.material.uniforms;
  u.uCrust.value.setRGB(...theme.floor.crust);
  u.uCool.value.setRGB(...theme.floor.cool);
  u.uHot.value.setRGB(...theme.floor.hot);
  u.uSeam.value = theme.floor.seam;
  return floor;
}

// ---------------------------------------------------------------- build-phase overlay

const GHOST_OK = 0xf2e6cf; // pale stone: fits
const BAD = 0xff3b2f; // red: does not fit / not allowed
const CURSOR_OK = 0xff9a2a; // hazard orange

/** Redraw the ghost piece and the hazard cursor from course.ghostId / cursorCell / cursorType. */
function drawOverlay(course) {
  const overlay = course.overlay;
  clearGroup(overlay);

  // Ghost: the piece's cells (and the finish cell that would move) as a see-through path with cell outlines.
  if (course.ghostId) {
    const p = planCells(course, course.ghostId);
    if (p) {
      const colour = p.ok ? GHOST_OK : BAD;
      const pts = [];
      p.cells.forEach((c, i) => {
        c.geo = cellGeometry(c);
        for (let k = i === 0 ? 0 : 1; k <= PER_CELL; k++) {
          const { pos, heading } = pointInCell(c, k / PER_CELL);
          pts.push({ pos: pos.clone(), heading });
        }
      });
      const mat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
      overlay.add(buildRibbon(pts, HALF, PATH_Y + 0.08, mat));
      for (const c of p.cells) overlay.add(cellSquare(c, c.bad ? BAD : colour, c.finish ? 0.35 : 0.9));
    }
  }

  // Hazard cursor: outline of the cell, the hazard's area (if a type is given) and a bobbing arrow above.
  const ci = course.cursorCell;
  if (ci >= 0 && course.cells[ci]) {
    const ok = course.canPlaceHazard(course.cursorType || 'tar', ci);
    const colour = ok ? CURSOR_OK : BAD;
    const c = course.cells[ci];
    overlay.add(cellSquare(c, colour, 1));
    const s = course.samples[ci * PER_CELL + PER_CELL / 2];
    const lane = course.cursorType ? hazardLane(course.cursorType, ci) : 0;
    const at = s.pos.clone().addScaledVector(s.side, lane);
    const radius = HAZARDS[course.cursorType]?.radius || 4;
    const area = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.5, radius, 48),
      new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }),
    );
    area.rotation.x = -Math.PI / 2;
    area.position.copy(at).setY(PATH_Y + 0.1);
    area.userData.pulse = true;
    overlay.add(area);
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 48),
      new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.copy(at).setY(PATH_Y + 0.09);
    overlay.add(fill);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 4), new THREE.MeshBasicMaterial({ color: colour }));
    arrow.rotation.x = Math.PI; // point down at the cell
    arrow.position.copy(at).setY(5);
    arrow.userData.bob = 5;
    overlay.add(arrow);
  }
}

/** Gentle pulse and bob for the overlay (called from course.update). */
function animateOverlay(course, time) {
  for (const o of course.overlay.children) {
    if (o.userData.bob) {
      o.position.y = o.userData.bob + Math.sin(time * 4) * 0.5;
      o.rotation.y = time * 2;
    }
    if (o.userData.pulse) o.material.opacity = 0.6 + 0.35 * Math.sin(time * 6);
    if (o.name === 'ghost') o.material.opacity = 0.35 + 0.15 * Math.sin(time * 3);
  }
}

/** A flat see-through ribbon along points { pos, heading } (the ghost path). */
function buildRibbon(points, half, y, material) {
  const pos = [];
  const idx = [];
  points.forEach((p, i) => {
    const sx = Math.cos(p.heading); // right-hand side vector for heading h is (cos h, 0, -sin h)
    const sz = -Math.sin(p.heading);
    pos.push(p.pos.x - sx * half, y, p.pos.z - sz * half, p.pos.x + sx * half, y, p.pos.z + sz * half);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'ghost';
  mesh.renderOrder = 2;
  return mesh;
}

/** Outline of one grid cell, slightly above the path. */
function cellSquare(c, colour, opacity) {
  const h = CELL / 2 - 0.2;
  const x = c.x * CELL;
  const z = c.z * CELL;
  const y = PATH_Y + 0.12;
  const pts = [x - h, y, z - h, x + h, y, z - h, x + h, y, z + h, x - h, y, z + h, x - h, y, z - h];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity }));
  line.renderOrder = 3;
  return line;
}

function clearGroup(group) {
  const keep = (x) => x?.userData?.keep;
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose(); // frees the per-instance matrices (geometry and material are shared)
    if (o.geometry && !keep(o.geometry)) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) if (!keep(m)) m.dispose();
  });
  group.clear();
}
