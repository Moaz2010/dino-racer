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
//   hazardsAt(pos)          effects for a dino at pos: slow | boost | wall | bumper | knockout (see hazards.js)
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
import { createHazard, updateHazardShaders, HAZARDS, hazardLane } from './hazards.js';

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
    lavaLook: { flow: 0.35, glow: 1 }, // lava floor settings (kept when the floor is rebuilt)
    spawns: [],
    endFrame: null,
    length: 0,
    lava: { contains: (p) => !course.onTrack(p) },

    canPlace(id) {
      return plan(course, id) !== null;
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
      course.cells = [];
      course.placed = [];
      appendRaw(course, START_PIECE);
      for (let i = 0; i < startPieces; i++) {
        const fits = PIECES.filter((p) => plan(course, p.id));
        const pick = fits[Math.floor(rand() * fits.length)];
        if (!pick) break;
        const cells = plan(course, pick.id);
        course.cells.pop(); // old finish cell
        course.placed.push({ id: pick.id, firstCell: course.cells.length, count: cells.length - 1 });
        course.cells.push(...cells);
      }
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
  const pool = PIECES.filter((p) => course.canPlace(p.id)).map((p) => p.id);
  const pieces = [];
  while (pieces.length < 2 && pool.length) pieces.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return { pieces, hazard: HAZARD_IDS[Math.floor(random() * HAZARD_IDS.length)] };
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
  group.add(buildPath(samples));
  group.add(buildFinish(last));
  group.add(buildStartLine(samples[PER_CELL]));
  course.cellLines = buildCellLines(cells);
  group.add(course.cellLines);
  course.floor = buildLavaFloor(group, samples);
  if (course.overlay) drawOverlay(course);
}

// ---------------------------------------------------------------- visuals

let stoneTexture = null;
/** Canvas texture: cobblestones with dark mortar, darker rock along both edges. Made once. */
function getStoneTexture() {
  if (stoneTexture) return stoneTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3b332d'; // mortar
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 8; row++) {
    const shift = row % 2 ? 16 : 0;
    for (let col = -1; col < 8; col++) {
      const v = 120 + rand() * 50;
      g.fillStyle = `rgb(${v + 12},${v + 2},${v - 14})`; // warm grey-brown (no red, blue, yellow or green)
      g.beginPath();
      g.roundRect(col * 32 + shift + 2, row * 32 + 2, 28, 28, 7);
      g.fill();
    }
  }
  const edge = g.createLinearGradient(0, 0, 256, 0); // dark rock edges
  edge.addColorStop(0, 'rgba(25,18,14,0.95)');
  edge.addColorStop(0.08, 'rgba(25,18,14,0)');
  edge.addColorStop(0.92, 'rgba(25,18,14,0)');
  edge.addColorStop(1, 'rgba(25,18,14,0.95)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 256, 256);
  stoneTexture = new THREE.CanvasTexture(c);
  stoneTexture.wrapS = stoneTexture.wrapT = THREE.RepeatWrapping;
  stoneTexture.colorSpace = THREE.SRGBColorSpace;
  stoneTexture.anisotropy = 4;
  stoneTexture.userData.keep = true;
  return stoneTexture;
}

/** The stone path: top surface plus rock sides that drop into the lava. One mesh for the whole course. */
function buildPath(samples) {
  const pos = [];
  const uv = [];
  const idx = [];
  const l = new THREE.Vector3();
  const r = new THREE.Vector3();
  let dist = 0;
  samples.forEach((s, i) => {
    if (i > 0) dist += s.pos.distanceTo(samples[i - 1].pos);
    l.copy(s.pos).addScaledVector(s.side, -HALF);
    r.copy(s.pos).addScaledVector(s.side, HALF);
    const v = dist / (HALF * 2);
    const base = pos.length / 3;
    // top left, top right, bottom left (wider: the rock flares out), bottom right
    pos.push(l.x, PATH_Y, l.z, r.x, PATH_Y, r.z);
    l.addScaledVector(s.side, -0.8);
    r.addScaledVector(s.side, 0.8);
    pos.push(l.x, LAVA_Y - 0.6, l.z, r.x, LAVA_Y - 0.6, r.z);
    uv.push(0.04, v, 0.96, v, 0, v, 1, v);
    if (i > 0) {
      const p = base - 4;
      idx.push(p, p + 1, base, p + 1, base + 1, base); // top (faces up)
      idx.push(p + 2, p, base + 2, p, base, base + 2); // left side
      idx.push(p + 1, p + 3, base + 1, p + 3, base + 3, base + 1); // right side
    }
  });
  // Close the start and the end of the path with rock caps.
  const n = samples.length;
  idx.push(0, 2, 1, 1, 2, 3);
  const e = (n - 1) * 4;
  idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: getStoneTexture(), roughness: 0.9, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'path';
  return mesh;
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 - 0.6, 0.8), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = s.heading;
  mesh.position.copy(s.pos).setY(PATH_Y + 0.02);
  mesh.receiveShadow = true;
  return mesh;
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
function buildLavaFloor(group, samples) {
  const box = new THREE.Box3();
  samples.forEach((s) => box.expandByPoint(s.pos));
  box.expandByScalar(120);
  const sizeX = box.max.x - box.min.x;
  const sizeZ = box.max.z - box.min.z;
  const centre = new THREE.Vector3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2);
  return createLava(group, {
    width: sizeX,
    depth: sizeZ,
    position: centre,
    y: LAVA_Y,
    light: false,
    scale: [sizeX / 30, sizeZ / 30], // the same pattern size however big the floor is
    segments: [Math.ceil(sizeX / 6), Math.ceil(sizeZ / 6)],
  });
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
    if (o.geometry && !keep(o.geometry)) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) if (!keep(m)) m.dispose();
  });
  group.clear();
}
