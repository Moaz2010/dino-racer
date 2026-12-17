// OWNER: A (dinos and animation). Helpers to build a rigged low-poly model in code.
//
// Not part of the game bundle: build.mjs (run with Node) uses these to write the .glb files in
// public/assets/models/. The game only ever loads the .glb files.
//
// How a dino is made:
//   1. bones: a skeleton, each bone given by its position in model space (metres, Y up, head toward -Z).
//   2. parts: simple low-poly shapes (squashed spheres, tapered tubes, cones, boxes). Every part is glued
//      to ONE bone (rigid skinning: weight 1.0), so it moves with that bone. That is real skeletal
//      animation, just with stiff segments, which suits the low-poly style.
//   3. all parts are merged into ONE mesh with ONE material; colours live in the vertex colours.
//      Parts marked { accent: true } go into a second mesh with the material named "accent": the game
//      tints it with the player's colour (saddle, crest, frill, plates). Both meshes share one skeleton.
//   4. clips: functions of time that give each bone a rotation, sampled into keyframe tracks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (a) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);

/** A squashed sphere: size [w, h, d] in metres. Few segments = faceted low-poly look. */
export function blob(size, pos, rot = [0, 0, 0], seg = [8, 6]) {
  const g = new THREE.SphereGeometry(0.5, seg[0], seg[1]);
  return place(g, pos, rot, size);
}

/**
 * A thin flat plate in the XZ plane at height y (wing membranes): `points` are [x, z] corners in order.
 */
export function plate(points, y, thickness = 0.03) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); // shape (x, -z) -> world (x, z); extrusion goes up in Y
  g.translate(0, y - thickness / 2, 0);
  return g;
}

/** A box: size [w, h, d]. */
export function box(size, pos, rot = [0, 0, 0]) {
  return place(new THREE.BoxGeometry(...size), pos, rot);
}

/** A cone with its tip toward `rot` applied to +Y. */
export function cone(radius, height, pos, rot = [0, 0, 0], seg = 5) {
  return place(new THREE.ConeGeometry(radius, height, seg), pos, rot);
}

/** A cone from point `a` (base) to point `b` (tip). */
export function spike(a, b, radius, seg = 5) {
  return tube(a, b, radius, 0, seg);
}

/** A tapered tube from point a (radius r1) to point b (radius r2). Good for legs, necks, arms. */
export function tube(a, b, r1, r2, seg = 6) {
  const A = V(a);
  const B = V(b);
  const dir = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r2, r1, dir.length(), seg, 1);
  const m = new THREE.Matrix4().compose(
    A.clone().add(B).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
    new THREE.Vector3(1, 1, 1),
  );
  return g.applyMatrix4(m);
}

function place(g, pos, rot, scale = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(V(pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(scale));
  return g.applyMatrix4(m);
}

/** Build a rigged model: bones, parts glued to bones, one skinned mesh. */
export class RigBuilder {
  constructor(name) {
    this.name = name;
    this.bones = [];
    this.byName = {};
    this.parts = [];
    this.accentParts = [];
  }

  /** Add a bone at an absolute model-space position. The first bone is the root. */
  bone(name, parent, pos) {
    const b = new THREE.Bone();
    b.name = name;
    b.userData.abs = V(pos);
    if (parent) {
      const p = this.byName[parent];
      if (!p) throw new Error(`${this.name}: bone ${name} has unknown parent ${parent}`);
      b.position.copy(b.userData.abs).sub(p.userData.abs);
      p.add(b);
    } else {
      b.position.copy(b.userData.abs);
    }
    this.bones.push(b);
    this.byName[name] = b;
    return this;
  }

  /**
   * Glue a part (already in model space) to a bone, with one colour (sRGB hex).
   * { accent: true } puts it in the player-colour mesh; use light colours there (white = full tint).
   */
  add(boneName, geometry, hex, { accent = false } = {}) {
    const index = this.bones.indexOf(this.byName[boneName]);
    if (index < 0) throw new Error(`${this.name}: unknown bone ${boneName}`);
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g.computeVertexNormals(); // non-indexed: one normal per face = flat, faceted shading
    const n = g.attributes.position.count;
    const c = new THREE.Color(hex); // three converts the sRGB hex to linear, which is what glTF stores
    const colors = new Float32Array(n * 3);
    const skinIndex = new Uint16Array(n * 4);
    const skinWeight = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      colors.set([c.r, c.g, c.b], i * 3);
      skinIndex[i * 4] = index;
      skinWeight[i * 4] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
    (accent ? this.accentParts : this.parts).push(g);
    return this;
  }

  /** Same part on both sides: `make(s)` gets s = +1 (left, +X) and -1 (right, -X). */
  pair(boneBase, make, hex, opts) {
    this.add(`${boneBase}_L`, make(1), hex, opts);
    this.add(`${boneBase}_R`, make(-1), hex, opts);
    return this;
  }

  /**
   * Merge everything into one SkinnedMesh inside a Group named after the model.
   * `scale` shrinks or grows the whole model around the origin (the feet), baked into the
   * vertices and bones so the exported file has no scale on its nodes.
   */
  build({ roughness = 0.75, scale = 1, accentColor = 0xffffff } = {}) {
    this.scale = scale;
    for (const b of this.bones) b.position.multiplyScalar(scale);
    const group = new THREE.Group();
    group.name = this.name;
    group.add(this.bones[0]);
    const skeleton = new THREE.Skeleton(this.bones);
    const meshes = [];
    const make = (parts, name, material) => {
      if (!parts.length) return;
      const geometry = mergeGeometries(parts, false);
      geometry.scale(scale, scale, scale);
      geometry.computeVertexNormals();
      const mesh = new THREE.SkinnedMesh(geometry, material);
      mesh.name = name;
      group.add(mesh);
      meshes.push(mesh);
    };
    make(this.parts, `${this.name}_mesh`,
      new THREE.MeshStandardMaterial({ name: `${this.name}_mat`, vertexColors: true, roughness, metalness: 0 }));
    // The accent material keeps its vertex shading; its base colour is the default (no player) accent.
    make(this.accentParts, `${this.name}_accent`,
      new THREE.MeshStandardMaterial({ name: 'accent', vertexColors: true, color: accentColor, roughness: 0.55, metalness: 0 }));
    group.updateMatrixWorld(true);
    for (const m of meshes) m.bind(skeleton);
    const triangles = meshes.reduce((n, m) => n + m.geometry.attributes.position.count / 3, 0);
    return { group, meshes, triangles };
  }
}

/**
 * Turn a pose function into an AnimationClip.
 * pose(t, u) returns { boneName: [rx, ry, rz] (radians) or a THREE.Quaternion, hips_offset: [dx, dy, dz] (metres) }.
 * t = seconds, u = t / duration (0..1). EVERY bone except the root gets a track in every clip, so
 * cross-fades never leave a bone stuck in the previous clip's pose.
 */
export function makeClip(name, duration, rig, pose, fps = 24) {
  const keys = Math.max(2, Math.round(duration * fps) + 1);
  const times = [];
  const rot = {};
  const hipsPos = [];
  const animated = rig.bones.slice(1);
  for (const b of animated) rot[b.name] = [];
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  for (let k = 0; k < keys; k++) {
    const t = (k / (keys - 1)) * duration;
    times.push(t);
    const p = pose(t, t / duration);
    for (const b of animated) {
      const r = p[b.name] || [0, 0, 0];
      if (r.isQuaternion) q.copy(r); // wing chains are posed with quaternions (see clips.js)
      else q.setFromEuler(e.set(r[0], r[1], r[2]));
      rot[b.name].push(q.x, q.y, q.z, q.w);
    }
    const h = p.hips_offset || [0, 0, 0];
    const s = rig.scale || 1; // offsets are written in unscaled metres, like the species shapes
    const base = rig.byName.hips.position;
    hipsPos.push(base.x + h[0] * s, base.y + h[1] * s, base.z + h[2] * s);
  }
  const tracks = animated.map((b) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, rot[b.name]));
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, hipsPos));
  return new THREE.AnimationClip(name, duration, tracks);
}

// ---- Small maths helpers for writing clips
export const TAU = Math.PI * 2;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Quick rise (by `rise`), then a smooth fall back to 0 at u = 1. Used for hit and attack. */
export const pulse = (u, rise = 0.15) => (u < rise ? Math.sin((u / rise) * Math.PI / 2) : 1 - smooth(rise, 1, u));

/** Seeded random numbers so every build gives the same file. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
