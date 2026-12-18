// OWNER: C (gameplay). The build phase of a round, and the hazards that stay on the course between rounds.
//
// Builders take turns (the first builder rotates each round). Each gets a hand from B's drawHand(course):
// 2 road pieces that fit at the end of the course + 1 hazard, and BUILD_TIME seconds.
//   * A road piece shows a ghost preview (a see-through strip in the builder's colour) where it would go; playing
//     it calls course.addPiece(id), so the course grows and the finish moves to the new end.
//   * A hazard opens a cursor that moves cell by cell along the course (left/right) and across it (up/down);
//     the action key drops it. One hazard per cell, never on the first 2 cells or the finish.
// When time runs out the highlighted card is played automatically. AI builders play by themselves.
//
// Hazards go onto the course with B's course.placeHazard (hazards.js draws and hit-tests them); the effects reach
// the racers through data.hazardsAt (courseData.js).
import * as THREE from 'three';
import { drawHand, getStoneTexture } from '../world/course.js';
import { getPiece } from '../world/pieces.js';
import { createHazard } from '../world/hazards.js';
import { buildCourseData } from './courseData.js';
import { cardForPiece, cardForHazard, aiChooseCard } from './picks.js';

export const BUILD_TIME = 12; // seconds to choose a card
export const PLACE_TIME = 10; // seconds to place a hazard
const SAFE_CELLS = 2; // no hazards on the first cells
const LANES = [-0.8, 0, 0.8];

// Grid helpers (the same rules as B's course.js: dir 0 = -Z, 1 = -X, 2 = +Z, 3 = +X).
const DX = [0, -1, 0, 1];
const DZ = [-1, 0, 1, 0];
const turnDir = (dir, move) => (move === 'L' ? (dir + 1) % 4 : move === 'R' ? (dir + 3) % 4 : dir);

export function createBuild({ scene, course, data }) {
  const state = {
    order: [],
    turn: 0,
    builder: null,
    hand: [],
    highlight: 0,
    mode: 'idle', // idle | cards | place | done
    timer: 0,
    think: 0,
    cursor: { cell: 0, lane: 1 },
    repeat: 0,
    log: [],
    hazards: [], // { type, card, cell, lane, obj }
  };

  const LANE_M = course.width / 2 - 2.2; // metres per lane step for the hazard cursor

  // ---- Hazard cursor marker: a glowing ring the size of the hazard, a light beam you can see from the high
  // build camera, and a bobbing pin. Green = you can drop it here, red = not allowed (start, finish, taken).
  const marker = new THREE.Group();
  const markMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.2, 48), markMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.2;
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 26, 16, 1, true), beamMat); // a thin light pillar
  beam.position.y = 13;
  const pin = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.6, 4), markMat);
  pin.rotation.x = Math.PI;
  marker.add(ring, beam, pin);
  marker.visible = false;
  scene.add(marker);

  // ---- Ghost preview of a road piece: the real stones, tinted and see-through in the builder's colour, floating
  // a little above the lava with glowing edges and chevrons flowing along it. It drops into place when played.
  const ghostMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(1, 1, 1) },
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uMap: { value: getStoneTexture() },
      uWidth: { value: course.width },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime, uFlash, uWidth;
      uniform sampler2D uMap;
      varying vec2 vUv;
      void main() {
        vec3 stone = texture2D(uMap, vec2(1.0 - vUv.x, vUv.y / uWidth)).rgb;
        float edge = smoothstep(0.07, 0.0, vUv.x) + smoothstep(0.93, 1.0, vUv.x);
        // Tip at the largest distance along the piece = pointing the driving way (was minus: pointing back).
        float chev = fract((vUv.y * 0.12 + abs(vUv.x - 0.5) * 0.9) - uTime * 0.9);
        float arrow = smoothstep(0.0, 0.06, chev) * (1.0 - smoothstep(0.22, 0.3, chev));
        float pulse = 0.75 + 0.25 * sin(uTime * 6.0);
        // Kept at or below 1.0 (no bloom) so the ghost keeps its colour over bright floors; only the drop flash blooms.
        vec3 col = min(mix(stone, uColor, 0.55) * 0.75 + uColor * (arrow * 0.7 + edge * 1.3 * pulse), vec3(1.0)) + uFlash * 3.0;
        float a = clamp(0.62 + arrow * 0.2 + edge + uFlash, 0.0, 1.0);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  let ghost = null;
  let ghostPts = [];
  // Hazard preview: the real hazard (B's createHazard), standing where the cursor is.
  const previewGroup = new THREE.Group();
  previewGroup.name = 'hazard_preview';
  scene.add(previewGroup);
  let hzPreview = null; // { key, obj }
  function clearPreview() {
    if (!hzPreview) return;
    previewGroup.remove(hzPreview.obj.object);
    hzPreview.obj.object.traverse((o) => {
      if (o.material && !o.material.userData?.keep) o.material.dispose?.();
    });
    hzPreview = null;
  }
  function syncPreview(card) {
    const key = card ? `${card.type}|${state.cursor.cell}|${state.cursor.lane}` : '';
    if (hzPreview?.key === key) return;
    clearPreview();
    if (!card) return;
    const s = cellSample(state.cursor.cell);
    // B's real hazard, built into the preview group at the cursor (same lane maths as course.placeHazard below).
    const obj = createHazard(previewGroup, card.type, s, state.cursor.cell, LANES[state.cursor.lane] * LANE_M);
    if (obj) hzPreview = { key, obj };
  }
  const stamps = []; // flashes where a piece was just placed

  // The course owns the placed hazards now (B's course.placeHazard): it draws, animates and hit-tests them.
  function refresh() {
    buildCourseData(course, data, { obstacles: course.hazards, hazardsAt: null });
  }

  /** Centre-line points a piece would add after the current last cell (its finish cell moves to the end). */
  function ghostPoints(id) {
    const piece = getPiece(id);
    const cells = course.cells;
    const body = cells.slice(0, -1);
    let prev = body.at(-1);
    const pts = [];
    const C = course.cell;
    const h = C / 2;
    for (const m of [...piece.moves, 'F']) {
      const entry = prev.dir;
      const c = { x: prev.x + DX[prev.dir], z: prev.z + DZ[prev.dir], entry, dir: turnDir(entry, m) };
      const ax = c.x * C - DX[c.entry] * h;
      const az = c.z * C - DZ[c.entry] * h;
      const bx = c.x * C + DX[c.dir] * h;
      const bz = c.z * C + DZ[c.dir] * h;
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        if (c.entry === c.dir) pts.push(new THREE.Vector3(ax + (bx - ax) * t, 0.06, az + (bz - az) * t));
        else {
          const kx = ax + DX[c.dir] * h;
          const kz = az + DZ[c.dir] * h;
          const a0 = Math.atan2(az - kz, ax - kx);
          let sweep = Math.atan2(bz - kz, bx - kx) - a0;
          sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep));
          pts.push(new THREE.Vector3(kx + Math.cos(a0 + sweep * t) * h, 0.06, kz + Math.sin(a0 + sweep * t) * h));
        }
      }
      prev = c;
    }
    return pts;
  }

  function ghostGeometry(pts, half, y = 0.08) {
    const pos = [];
    const uv = [];
    const idx = [];
    const side = new THREE.Vector3();
    let dist = 0;
    pts.forEach((p, i) => {
      const next = pts[Math.min(i + 1, pts.length - 1)];
      const prev = pts[Math.max(i - 1, 0)];
      if (i > 0) dist += p.distanceTo(prev);
      side.set(-(next.z - prev.z), 0, next.x - prev.x).normalize();
      pos.push(p.x - side.x * half, y, p.z - side.z * half, p.x + side.x * half, y, p.z + side.z * half);
      uv.push(1, dist, 0, dist);
      if (i > 0) {
        const b = i * 2;
        idx.push(b - 2, b - 1, b, b - 1, b + 1, b);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    return geo;
  }

  function showGhost(id, color) {
    if (ghost) {
      scene.remove(ghost);
      ghost.geometry.dispose();
      ghost = null;
    }
    ghostPts = [];
    if (!id) return;
    ghostPts = ghostPoints(id);
    ghostMat.uniforms.uColor.value.set(color);
    ghost = new THREE.Mesh(ghostGeometry(ghostPts, course.width / 2), ghostMat);
    ghost.renderOrder = 2;
    ghost.position.y = 1.2; // floats above the lava until it is played
    scene.add(ghost);
  }

  /** A bright flash of the piece that was just played, sinking onto the new stones. */
  function stamp(id, color) {
    const pts = ghostPoints(id);
    const mat = ghostMat.clone();
    mat.uniforms.uColor.value.set(color);
    mat.uniforms.uFlash.value = 1;
    const mesh = new THREE.Mesh(ghostGeometry(pts, course.width / 2 + 0.6, 0.12), mat);
    mesh.renderOrder = 3;
    scene.add(mesh);
    stamps.push({ mesh, age: 0 });
  }

  // ---- Hazard spots
  const cellSample = (ci) => course.samples[Math.min(course.samples.length - 1, ci * data.perCell + Math.floor(data.perCell / 2))];
  function validCell(ci) {
    const c = course.cells[ci];
    return !!c && ci >= SAFE_CELLS && !c.finish && !c.hazard;
  }
  /** Why a hazard cannot go on cell ci (shown under the cursor), or '' when it can. */
  function whyNot(ci) {
    const c = course.cells[ci];
    if (!c) return 'off the course';
    if (ci < SAFE_CELLS) return 'start zone stays clear';
    if (c.finish) return 'not on the finish line';
    if (c.hazard) return 'a hazard is already here';
    return '';
  }
  /** The valid cell nearest to ci (ties go towards the end of the course), or -1. */
  function nearestValid(ci) {
    const n = course.cells.length;
    for (let d = 0; d < n; d++) {
      if (validCell(ci + d)) return ci + d;
      if (validCell(ci - d)) return ci - d;
    }
    return -1;
  }
  function randomValidCell() {
    const n = course.cells.length;
    for (let k = 0; k < 100; k++) {
      const ci = Math.floor(n * (0.3 + Math.random() * 0.68)); // prefer the newer, later part of the course
      if (validCell(ci)) return ci;
    }
    for (let ci = n - 2; ci >= SAFE_CELLS; ci--) if (validCell(ci)) return ci;
    return -1;
  }

  function addHazard(card, ci, lane) {
    const obj = course.placeHazard(card.type, ci, { lane: lane * LANE_M }); // also clears item boxes on that cell
    if (!obj) return;
    state.hazards.push({ type: card.type, card: card.id, cell: ci, lane, obj });
  }

  // ---- Turn flow
  function startTurn() {
    state.builder = state.order[state.turn];
    // Every card in the hand can be played: road pieces that fit (and keep the track open), hazards that have a
    // free cell. drawHand fills the hand with extra hazards when fewer pieces fit.
    const hand = drawHand(course);
    state.hand = [...hand.pieces.map(cardForPiece), ...hand.hazards.map(cardForHazard)];
    state.denied = 0;
    if (!state.hand.length) return nextTurn(); // nothing at all can be played (never seen in 2400 test turns)
    state.highlight = 0;
    state.mode = 'cards';
    state.timer = BUILD_TIME;
    state.think = 0.8 + Math.random() * 0.6;
    preview();
  }

  function preview() {
    const card = state.hand[state.highlight];
    showGhost(state.mode === 'cards' && card?.kind === 'piece' ? card.id : null, state.builder?.color || '#fff');
    marker.visible = state.mode === 'place';
  }

  function playCard() {
    const card = state.hand[state.highlight];
    showGhost(null);
    if (card.kind === 'piece') {
      if (course.canPlace(card.id)) stamp(card.id, state.builder?.color || '#fff');
      if (course.addPiece(card.id)) state.log.push({ racer: state.builder, card, at: course.endFrame.pos.clone() });
      refresh();
      nextTurn();
      return;
    }
    const spot = randomValidCell();
    if (spot < 0) return nextTurn(); // no free cell: skip
    state.mode = 'place';
    state.timer = PLACE_TIME;
    state.think = 0.7 + Math.random() * 0.5;
    const human = state.builder.isHuman && !state.auto;
    // A human's cursor starts on a free cell near the end of the course (never on a red, forbidden cell).
    state.cursor.cell = human ? nearestValid(course.cells.length - 3) : spot;
    state.cursor.lane = human ? 1 : Math.floor(Math.random() * 3);
    preview();
  }

  function placeHazard() {
    let ci = state.cursor.cell;
    if (!validCell(ci)) ci = randomValidCell();
    const card = state.hand[state.highlight];
    if (ci >= 0) {
      addHazard(card, ci, LANES[state.cursor.lane]);
      state.log.push({ racer: state.builder, card, at: marker.position.clone() });
    }
    marker.visible = false;
    clearPreview();
    refresh();
    nextTurn();
  }

  function nextTurn() {
    state.turn++;
    if (state.turn >= state.order.length) {
      state.mode = 'done';
      state.builder = null;
      marker.visible = false;
      showGhost(null);
      return;
    }
    startTurn();
  }

  // Arrow keys jump over cells that cannot take a hazard (start zone, finish, taken), so the cursor always sits
  // on a free cell; at the last free cell it stays put.
  function moveCursor(step) {
    const n = course.cells.length;
    for (let ci = state.cursor.cell + step; ci >= 0 && ci < n; ci += step) {
      if (validCell(ci)) {
        state.cursor.cell = ci;
        return;
      }
    }
  }

  return {
    state,
    refresh,
    validCell,
    whyNot,
    /** Mouse: point the hazard cursor at a cell and lane (cell may be forbidden: the label then says why). */
    pointAt(cell, lane) {
      if (state.mode !== 'place' || cell < 0 || cell >= course.cells.length) return;
      state.cursor.cell = cell;
      state.cursor.lane = THREE.MathUtils.clamp(lane, 0, 2);
    },
    laneWidth: () => LANES[2] * LANE_M,
    /** Place a hazard card directly (tests and tools): id from picks.js HAZARDS, cell index, lane 0..2. */
    place(id, cell, lane = 1) {
      if (!validCell(cell)) return false;
      addHazard(cardForHazard(id), cell, LANES[lane]);
      refresh();
      return true;
    },
    /** New match: B's start track (8 straight cells + 2 random pieces + finish), no hazards. */
    newMatch() {
      state.hazards = []; // course.reset() below drops the cells, and their hazards with them
      course.reset();
      refresh();
    },
    /** Start a round's build phase. builders: racers in seat order (isHuman, device, color, name). */
    start(round, builders, auto = false) {
      state.round = round;
      state.auto = auto;
      const first = (round - 1) % builders.length;
      state.order = [...builders.slice(first), ...builders.slice(0, first)];
      state.turn = 0;
      state.log = [];
      startTurn();
    },
    /**
     * Per frame. input = one-shot presses of the active (human) builder { left, right, up, down, confirm },
     * held = { steer } for a held cursor. auto = true plays human turns like the AI (autopilot).
     */
    update(dt, input, held, auto = false) {
      state.auto = auto;
      if (state.mode !== 'cards' && state.mode !== 'place') return;
      const human = state.builder.isHuman && !auto;
      state.timer -= dt;
      if (state.mode === 'cards') {
        if (human) {
          const n = state.hand.length;
          if (input.left) state.highlight = (state.highlight + n - 1) % n;
          if (input.right) state.highlight = (state.highlight + 1) % n;
          if (input.left || input.right) preview();
          if (input.confirm || state.timer <= 0) playCard();
        } else {
          state.think -= dt;
          if (state.think <= 0) {
            state.highlight = aiChooseCard(state.hand, state.standings?.(state.builder) || {});
            preview();
            playCard();
          }
        }
      } else if (human) {
        // Cursor: left/right a cell at a time (hold to keep moving), up/down change the lane.
        state.repeat -= dt;
        if (input.left || input.right) {
          moveCursor(input.left ? -1 : 1);
          state.repeat = 0.35;
        } else if (Math.abs(held.steer) > 0.5 && state.repeat <= 0) {
          moveCursor(held.steer > 0 ? -1 : 1);
          state.repeat = 0.12;
        }
        if (input.up) state.cursor.lane = Math.max(0, state.cursor.lane - 1);
        if (input.down) state.cursor.lane = Math.min(2, state.cursor.lane + 1);
        // Drop it: only on a free cell. On a forbidden cell (pointed at with the mouse) the label says why.
        if (input.confirm) {
          if (validCell(state.cursor.cell)) placeHazard();
          else state.denied = 0.7;
        } else if (state.timer <= 0) placeHazard(); // time is up: a free cell is used
      } else {
        state.think -= dt;
        if (state.think <= 0) placeHazard();
      }
      state.denied = Math.max(0, (state.denied || 0) - dt);
      if (state.mode !== 'place') return;
      const s = cellSample(state.cursor.cell);
      marker.position.copy(s.pos).addScaledVector(s.side, LANES[state.cursor.lane] * (course.width / 2 - 2.2));
      const ok = validCell(state.cursor.cell);
      markMat.color.set(ok ? 0x5cff7a : 0xff4a3a);
      syncPreview(state.hand[state.highlight]);
      beamMat.color.set(ok ? 0x5cff7a : 0xff4a3a);
      const t = performance.now() / 1000;
      pin.position.y = 7 + Math.sin(t * 6) * 0.8;
      pin.rotation.y = t * 2;
      ring.scale.setScalar(1 + 0.08 * Math.sin(t * 8));
    },
    /** Animate the placed hazards (call every frame). */
    tick(dt, time) {
      ghostMat.uniforms.uTime.value = time;
      if (ghost) ghost.position.y = 1.0 + Math.sin(time * 3) * 0.35;
      if (hzPreview) hzPreview.obj.update(dt, time);
      for (let i = stamps.length - 1; i >= 0; i--) {
        const st = stamps[i];
        st.age += dt;
        const k = st.age / 0.6;
        st.mesh.material.uniforms.uFlash.value = Math.max(0, 1 - k);
        st.mesh.material.uniforms.uTime.value = time;
        st.mesh.position.y = 1.5 * Math.max(0, 1 - k * 2);
        if (k >= 1) {
          scene.remove(st.mesh);
          st.mesh.geometry.dispose();
          st.mesh.material.dispose();
          stamps.splice(i, 1);
        }
      }
    },
    /** Where the hazard cursor is (for its label). */
    cursorPoint() {
      return marker.position;
    },
    /** Points the build camera keeps on screen (the ghost piece, the hazard cursor). */
    extraPoints() {
      const out = ghostPts.length ? [ghostPts[0], ghostPts.at(-1)] : [];
      if (marker.visible) out.push(marker.position, marker.position.clone().add(new THREE.Vector3(0, 0, -22))); // room for its label
      return out;
    },
    get done() {
      return state.mode === 'done';
    },
    /** World position the build camera should look at. */
    focus() {
      if (state.mode === 'place') return marker.position;
      return course.endFrame?.pos || data.centre.at(data.centre.count - 1).pos;
    },
  };
}
