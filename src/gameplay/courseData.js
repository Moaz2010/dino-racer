// OWNER: C (gameplay). Turns B's grid course (src/world/course.js) into gameplay data.
//
// The course is a start-to-finish stone path over lava (course.closed = false) that grows every round.
// Call buildCourseData(course, data, extra) after every course change: it refills the same `data` object, so
// every module that holds `data` (racers, AI, items) sees the new course.
//
//   centre       open path along the path's centre line (indices are clamped, never wrapped)
//   racingLine   open path for the AI, shifted to the inside of corners
//   checkpoints  [finish line index] (crossing it ends the round)
//   spawns       4 slots side by side { position, heading }, spawnIndex
//   itemSpots    item box positions
//   obstacles    { type, position, index } of placed hazards, for the AI
//   onTrack(pos) / distanceToCentre(pos)   B's exact test (off the path = into the lava)
//   groundHeight(pos, hint)   path height (flat for now; B's heightAt)
//   hazardsAt(pos)            obstacle effects at pos: B's course plus the hazards placed in the build phase
//   lava                      lava.contains(pos) (everything off the path)
import * as THREE from 'three';
import { createPath } from './path.js';

export function buildCourseData(course, data = {}, extra = { obstacles: [], hazardsAt: null }) {
  const width = course.width;
  const pts = course.samples.map((s) => s.pos.clone().setY(0));
  const centre = createPath(pts, { closed: false });
  // Keep B's own tangents and sides (they are exact for the arcs).
  centre.samples.forEach((s, i) => {
    s.tangent.copy(course.samples[i].tangent);
    s.side.copy(course.samples[i].side);
  });
  const perCell = Math.max(1, Math.round((course.samples.length - 1) / Math.max(1, course.cells.length)));
  const finishCell = course.cells.length - 1;
  const finishIndex = Math.min(course.samples.length - 1, finishCell * perCell + 2);

  const hazardList = [];
  function hazardsAt(pos, out = hazardList) {
    const list = course.hazardsAt(pos, out);
    if (extra.hazardsAt) for (const e of extra.hazardsAt(pos)) list.push(e);
    return list;
  }

  return Object.assign(data, {
    course,
    closed: false,
    centre,
    racingLine: createPath(racingLinePoints(centre, width), { closed: false }),
    width,
    perCell,
    checkpoints: [finishIndex],
    finishIndex,
    spawnIndex: course.spawns[0].index,
    spawns: course.spawns.map((s) => ({ position: s.pos.clone(), heading: s.heading })),
    itemSpots: course.itemBoxes.map((b) => (b.pos || b).clone()),
    obstacles: extra.obstacles.map((o) => ({ type: o.type, position: o.position.clone(), index: centre.nearest(o.position) })),
    gaps: [],
    onTrack: (p) => course.onTrack(p),
    distanceToCentre: (p) => course.distanceToCentre(p),
    groundHeight: (pos, hint = -1) => course.heightAt(hint < 0 ? centre.nearest(pos) : hint).y,
    hazardsAt,
    lava: course.lava,
  });
}

/** Racing line: shift the centre line towards the inside of each corner, then smooth it (clamped at the ends). */
function racingLinePoints(centre, width) {
  const maxShift = width / 2 - 2.2;
  let shift = centre.samples.map((s, i) => {
    const ahead = centre.at(i + 5).tangent;
    const turn = ahead.dot(s.side); // > 0 means the road turns right
    return THREE.MathUtils.clamp(turn * 10, -maxShift, maxShift);
  });
  for (let pass = 0; pass < 2; pass++) {
    shift = shift.map((_, i) => {
      let sum = 0;
      for (let k = -5; k <= 5; k++) sum += shift[centre.index(i + k)];
      return sum / 11;
    });
  }
  return centre.samples.map((s, i) => s.pos.clone().addScaledVector(s.side, shift[i]));
}
