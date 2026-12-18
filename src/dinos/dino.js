// OWNER: A (dinos and animation). A racer's visual: an animated .glb dinosaur (grey box until it loads),
// plus the species data gameplay reads, the player colour, a name tag and the state visuals.
//
// Contract with gameplay (Moaz, src/gameplay/), see docs/agents/dinos-youssef.md:
//   createDino(type, { color, name }) returns
//   { root, update(dt), setAnimation(name), playAttack(weapon), stats: { speed, mass, shoveReach }, twist,
//     setColor(color), setName(text), setGhost(on), bump(strength), setGlide(on) }
//   root          gameplay moves, turns and hides it. NOTHING in src/dinos/ writes to root's transform.
//   setAnimation  'idle' | 'run' | 'shove' | 'attack' | 'hit' | 'stunned' | 'sink' | 'knockout' | 'win',
//                 safe to call every frame (animator.js decides what actually plays).
//   playAttack    'egg' | 'swipe' | 'roar' | 'meteor' (or gameplay's item ids): the right attack motion.
//   update(dt)    advances the skeleton, the body lean, the bump wobble, ghost blink and pops. Once per frame.
// Optional extras are only added when asked for, so today's gameplay keeps working unchanged:
//   colour ring + accent tint   when a colour is given (option or setColor)
//   name tag                    when a name is given (option or setName)
//   "OUT!" pop on knockout      when the dino has a colour or a name
//
// Inside root:
//   root (gameplay)
//   ├─ body (ours)               leans into turns, tilts on slopes and jumps
//   │  └─ wobble (ours)          bump(): squash and stagger
//   │     ├─ placeholder boxes   until the .glb is loaded (or if it is missing)
//   │     └─ model               skinned mesh + skeleton; clips play on its bones
//   ├─ ring (ours, optional)     player colour on the ground, notch at the front
//   ├─ tag (ours, optional)      big name above the dino, always faces the camera
//   └─ fx (gameplay effects.js)  boost flame, drift sparks
//
// Models: public/assets/models/dino_<type>.glb (1 unit = 1 m, Y up, faces -Z, origin at the feet; clips as
// above; material "accent" takes the player colour). Ours are built by src/dinos/modelgen/build.mjs; a Blender
// export with the same file name replaces them with no code change.
import * as THREE from 'three';
import { loadModelInto } from '../core/assets.js';
import { createAnimator, ANIMATIONS, ATTACK_VARIANTS } from './animator.js';
import { registerDino } from './devCheck.js';

/**
 * The species. Keys are the types gameplay passes (src/gameplay/species.js `model`): rename only with Moaz.
 *   stats     speed (top speed x), mass (bumps and shoves), shoveReach (x the normal 70 px reach),
 *             shoveStun (x the normal shove stun). Gameplay reads these; this file never applies physics.
 *   twist     'fast' | 'heavy' | 'glide' | 'longShove' (+ 'longStun' for the optional Stegosaurus)
 *   color     body colour (placeholder box); never red, orange or grey-brown (lava and stone path)
 *   dust      suggested dust colour for particles
 *   runSpeed  m/s at which the run clip plays at normal speed (lower = faster legs)
 *   scale, yOffset, rotationY   fix-ups for a model exported slightly wrong (1, 0, 0 = no change)
 * Values match the design table in docs/agents/dinos-youssef.md and src/gameplay/species.js.
 */
export const DINO_TYPES = {
  raptor: {
    name: 'Raptor', file: 'dino_raptor.glb', color: 0x3b7dd8, dust: 0xd9c9a0, runSpeed: 18,
    stats: { speed: 1.12, mass: 0.8, shoveReach: 1, shoveStun: 1 }, twist: 'fast',
  },
  triceratops: {
    name: 'Triceratops', file: 'dino_triceratops.glb', color: 0x2c9c8f, dust: 0xc9b98a, runSpeed: 16,
    stats: { speed: 0.92, mass: 1.5, shoveReach: 1, shoveStun: 1 }, twist: 'heavy',
  },
  pteranodon: {
    name: 'Pteranodon', file: 'dino_pteranodon.glb', color: 0x8c63d6, dust: 0xe0d6f0, runSpeed: 17,
    stats: { speed: 1.0, mass: 0.9, shoveReach: 1, shoveStun: 1 }, twist: 'glide',
  },
  trex: {
    name: 'T-Rex', file: 'dino_trex.glb', color: 0x4f9e3c, dust: 0xbfae80, runSpeed: 18,
    stats: { speed: 1.0, mass: 1.2, shoveReach: 95 / 70, shoveStun: 1 }, twist: 'longShove',
  },
  // Optional fifth species (kept because src/gameplay/species.js still offers it).
  stegosaurus: {
    name: 'Stegosaurus', file: 'dino_stegosaurus.glb', color: 0xd05aa5, dust: 0xcdb7c4, runSpeed: 17,
    stats: { speed: 0.97, mass: 1.35, shoveReach: 1, shoveStun: 2 }, twist: 'longStun',
  },
};
for (const def of Object.values(DINO_TYPES)) Object.assign(def, { scale: 1, yOffset: 0, rotationY: 0 }, def);
const DEFAULT_TYPE = 'trex';

// Gameplay's item ids (src/gameplay/items.js) accepted by playAttack as well.
const WEAPON_IDS = { eggBomb: 'egg', tailSwipe: 'swipe', roarWave: 'roar', speedMeteor: 'meteor' };

/** Visual polish, shared by all dinos (live-tunable from the browser console: __dinos.tuning). */
export const dinoTuning = {
  lean: 0.12, // how much the body leans into a turn
  maxLean: 0.22, // radians
  pitch: 0.025, // nose up per m/s of climbing
  maxPitch: 0.3, // radians
  runScaleMin: 0.6, // slowest and fastest run cycle
  runScaleMax: 1.8,
  ghostOpacity: 0.65, // was 0.4: respawned dinos read as washed-out ghosts in review (Sat 19, gameplay pass)
  bumpSquash: 0.45, // how much bump(1) squashes a mass-1 dino
  tagHeight: 3, // name tag anchor above the feet (metres); the tag is drawn above it on screen
  tagSize: 5, // name tag width (metres): readable from the high shared camera
  displayScale: 1.7, // model size on screen (1.7 since the 17 Dec play-test: readable from the race camera); gameplay's collision circle (radius 1.1 m) does not change
};

const warned = new Set();
function warnOnce(key, message) {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(message);
}

/** Grey box stand-in: body + head at the front (-Z) so you can see which way it faces (+ wings for the Pteranodon). */
function makePlaceholder(type, color) {
  const placeholder = new THREE.Group();
  placeholder.name = 'placeholder';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const parts = [
    [[1.6, 1.2, 2.6], [0, 0.8, 0]],
    [[1, 0.8, 1], [0, 1.6, -1.4]],
  ];
  if (type === 'pteranodon') parts.push([[4.2, 0.15, 1.1], [0, 1.3, 0]]);
  for (const [size, at] of parts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...at);
    m.castShadow = true;
    m.receiveShadow = true;
    placeholder.add(m);
  }
  return placeholder;
}

/** A canvas texture with big text, for the name tag and the OUT! pop. Null outside a browser. */
function textTexture(text, color, { width = 512, height = 192, font = 120, background = 'rgba(15,18,24,0.72)' } = {}) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (background) {
    g.fillStyle = background;
    g.beginPath();
    g.roundRect(8, 8, width - 16, height - 16, height * 0.3);
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = color;
    g.stroke();
  }
  g.font = `900 ${font}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = font * 0.12;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(text, width / 2, height / 2 + font * 0.04);
  g.fillStyle = color;
  g.fillText(text, width / 2, height / 2 + font * 0.04);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSprite(texture, width, aspect, lift = 0) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, depthWrite: false, transparent: true }));
  sprite.scale.set(width, width / aspect, 1);
  // Draw the sprite ABOVE its anchor on screen (not centred on it), so from the high top-down camera the
  // label sits above the dino instead of covering it.
  sprite.center.set(0.5, -lift);
  sprite.renderOrder = 999; // always drawn on top
  return sprite;
}

/** Player-colour ring on the ground with a notch at the front, readable from the high camera. */
function makeRing(color) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Group();
  ring.name = 'playerRing';
  const band = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.3, 40), mat);
  const notch = new THREE.Mesh(new THREE.CircleGeometry(0.6, 3), mat); // a triangle pointing forward (-Z)
  notch.position.y = 2.75; // ring plane: local +Y becomes world -Z (the front) after the rotation below
  notch.rotation.z = Math.PI / 2; // the triangle's tip points along local +Y
  ring.add(band, notch);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  ring.renderOrder = 1;
  return ring;
}

/**
 * createDino(type, { color, name }) -> the dino object described at the top of this file.
 * Unknown types fall back to the T-Rex with a warning, so the match still runs.
 */
export function createDino(type, { color = null, name = null } = {}) {
  let def = DINO_TYPES[type];
  if (!def) {
    warnOnce(`type:${type}`, `[dinos] unknown dino type "${type}", showing "${DEFAULT_TYPE}" instead. ` +
      `Valid types: ${Object.keys(DINO_TYPES).join(', ')}.`);
    def = DINO_TYPES[DEFAULT_TYPE];
  }
  const realType = DINO_TYPES[type] ? type : DEFAULT_TYPE;

  const root = new THREE.Group();
  root.name = `dino_${type}`;
  const body = new THREE.Group();
  body.name = 'body';
  const wobble = new THREE.Group();
  wobble.name = 'wobble';
  root.add(body);
  body.add(wobble);
  body.scale.setScalar(dinoTuning.displayScale);
  const placeholder = makePlaceholder(realType, def.color);
  wobble.add(placeholder);

  let model = null;
  let animator = null;
  let requested = 'idle';
  let requestedVariant = null;
  let glideOn = false;
  let playerColor = null; // THREE.Color or null
  let ring = null;
  let tag = null;
  let tagText = null;
  let ghost = false;
  let ghostTime = 0;
  let outPop = null;
  const accentMats = [];
  const allMats = []; // { mat, transparent, opacity, depthWrite, emissive } for ghost on/off
  const trackMats = (object) =>
    object.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone(); // own copies: colour and ghost never leak to another dino
      if (o.material.name === 'accent') accentMats.push(o.material);
      const m = o.material;
      allMats.push({ mat: m, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, emissive: m.emissive?.clone() });
    });
  trackMats(placeholder);

  // Swap the box for the model when the file exists (src/core/assets.js does the loading).
  const ready = loadModelInto(wobble, def.file, { placeholder }).then((result) => {
    if (!result) return null; // no file: the box stays; everything else keeps working
    model = result.model;
    model.scale.setScalar(def.scale);
    model.position.y = def.yOffset;
    model.rotation.y = def.rotationY;
    model.traverse((o) => {
      // A skinned mesh's bounds come from its rest pose; animated poses can poke out of them.
      if (o.isSkinnedMesh) o.frustumCulled = false;
    });
    trackMats(model);
    if (playerColor) for (const m of accentMats) m.color.copy(playerColor);
    if (ghost) applyGhost(true);
    // loadModelInto also made a mixer; we only need its clips and run our own animator instead.
    const clips = Object.values(result.actions).map((a) => a.getClip());
    result.mixer?.stopAllAction();
    result.mixer?.uncacheRoot(model);
    animator = createAnimator(model, clips, { label: def.file });
    animator.setGlide(glideOn);
    animator.request(requested, requestedVariant);
    return model;
  });

  // ---- Animation requests
  function setAnimation(anim) {
    if (!ANIMATIONS.includes(anim)) {
      warnOnce(`anim:${anim}`, `[dinos] unknown animation "${anim}" ignored. Use one of: ${ANIMATIONS.join(', ')}.`);
      return;
    }
    if (anim === 'knockout' && requested !== 'knockout') popOut();
    requested = anim;
    if (anim !== 'attack') requestedVariant = null;
    animator?.request(anim, requestedVariant);
  }

  function playAttack(weapon) {
    const variant = WEAPON_IDS[weapon] || weapon;
    if (!ATTACK_VARIANTS.includes(variant)) {
      warnOnce(`weapon:${weapon}`, `[dinos] unknown weapon "${weapon}"; playing the plain attack. Use: ${ATTACK_VARIANTS.join(', ')}.`);
    }
    requested = 'attack';
    requestedVariant = ATTACK_VARIANTS.includes(variant) ? variant : null;
    animator?.request('attack', requestedVariant);
  }

  function setGlide(on) {
    glideOn = !!on;
    animator?.setGlide(glideOn);
  }

  // ---- Player identity: colour (accent + ring) and name tag
  function setColor(c) {
    if (c === null || c === undefined) return;
    playerColor = new THREE.Color(c);
    for (const m of accentMats) m.color.copy(playerColor);
    if (!ring) {
      ring = makeRing(playerColor);
      root.add(ring);
    } else ring.children.forEach((m) => m.material.color.copy(playerColor));
    if (tagText) setName(tagText); // redraw the tag in the new colour
  }

  function setName(text) {
    tagText = text ? String(text) : null;
    if (tag) {
      root.remove(tag);
      tag.material.map?.dispose();
      tag.material.dispose();
      tag = null;
    }
    if (!tagText) return;
    const css = playerColor ? `#${playerColor.getHexString()}` : '#ffffff';
    const tex = textTexture(tagText, css);
    if (!tex) return; // not in a browser
    tag = makeSprite(tex, dinoTuning.tagSize, 512 / 192, 1.4);
    tag.name = 'nameTag';
    tag.position.y = dinoTuning.tagHeight;
    root.add(tag);
  }

  /** "OUT!" over the dino. Added next to root (not inside it), so it stays visible when gameplay hides root. */
  function popOut() {
    if (!(playerColor || tagText) || !root.parent || outPop) return;
    const css = playerColor ? `#${playerColor.getHexString()}` : '#ffffff';
    const tex = textTexture('OUT!', css, { width: 512, height: 256, font: 170, background: null });
    if (!tex) return;
    const sprite = makeSprite(tex, 7, 2, 0.2);
    sprite.name = 'outPop';
    root.updateMatrixWorld();
    sprite.position.setFromMatrixPosition(root.matrixWorld).add(new THREE.Vector3(0, 3.5, 0));
    root.parent.add(sprite);
    outPop = { sprite, age: 0, life: 1.4 };
  }

  // ---- Ghost (after a respawn): see-through, pulsing in the player colour
  function applyGhost(on) {
    for (const s of allMats) {
      if (on) {
        s.mat.transparent = true;
        s.mat.opacity = dinoTuning.ghostOpacity;
        s.mat.depthWrite = false;
      } else {
        s.mat.transparent = s.transparent;
        s.mat.opacity = s.opacity;
        s.mat.depthWrite = s.depthWrite;
        if (s.emissive) s.mat.emissive.copy(s.emissive);
      }
      s.mat.needsUpdate = true;
    }
  }
  function setGhost(on) {
    on = !!on;
    if (on === ghost) return;
    ghost = on;
    ghostTime = 0;
    applyGhost(on);
  }

  // ---- Bump (shoved, bounced): a squash-and-stagger spring on `wobble`; heavier dinos wobble less
  const spring = { x: 0, v: 0 };
  function bump(strength = 1) {
    spring.v += (6 * strength) / def.stats.mass;
  }

  // ---- What update() reads from root each frame (read only, never written)
  const last = { pos: new THREE.Vector3(), yaw: 0, valid: false };
  let speed = 0;

  function update(dt) {
    if (!(dt > 0)) return;
    const T = dinoTuning;
    const p = root.position;
    const yaw = root.rotation.y;
    let yawRate = 0;
    let climb = 0;
    if (last.valid) {
      const moved = Math.hypot(p.x - last.pos.x, p.z - last.pos.z);
      if (moved < 5) {
        // ignore teleports (respawn, new round)
        speed = THREE.MathUtils.damp(speed, moved / dt, 10, dt);
        yawRate = Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw)) / dt;
        climb = (p.y - last.pos.y) / dt;
      }
    }
    last.pos.copy(p);
    last.yaw = yaw;
    last.valid = true;

    // Lean into turns and tilt with climbs and falls. Not while hit, sinking or out: gameplay moves root then.
    const calm = !['hit', 'sink', 'knockout'].includes(animator?.current);
    const speedFactor = Math.min(1, speed / 15);
    const lean = calm ? THREE.MathUtils.clamp(yawRate * T.lean * speedFactor, -T.maxLean, T.maxLean) : 0;
    const pitch = calm ? THREE.MathUtils.clamp(climb * T.pitch, -T.maxPitch, T.maxPitch) : 0;
    body.rotation.z = THREE.MathUtils.damp(body.rotation.z, lean, 8, dt);
    body.rotation.x = THREE.MathUtils.damp(body.rotation.x, pitch, 6, dt);

    // Bump spring (about 2 bounces, then still)
    spring.v += (-180 * spring.x - 14 * spring.v) * dt;
    spring.x = THREE.MathUtils.clamp(spring.x + spring.v * dt, -1, 1);
    const sq = spring.x * T.bumpSquash;
    wobble.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    wobble.rotation.x = 0.25 * spring.x; // stagger back

    // Ghost pulse in the player colour
    if (ghost) {
      ghostTime += dt;
      const glow = 0.5 + 0.5 * Math.sin(ghostTime * Math.PI * 2 * 4);
      const c = playerColor || new THREE.Color(0xffffff);
      for (const s of allMats) if (s.mat.emissive) s.mat.emissive.copy(c).multiplyScalar(0.6 * glow);
    }

    // OUT! pop: grows, rises, fades
    if (outPop) {
      outPop.age += dt;
      const t = outPop.age / outPop.life;
      outPop.sprite.scale.set(7 * (0.6 + 0.6 * Math.min(1, t * 4)), 3.5 * (0.6 + 0.6 * Math.min(1, t * 4)), 1);
      outPop.sprite.position.y += dt * 1.5;
      outPop.sprite.material.opacity = 1 - Math.max(0, (t - 0.6) / 0.4);
      if (t >= 1) {
        outPop.sprite.parent?.remove(outPop.sprite);
        outPop.sprite.material.map?.dispose();
        outPop.sprite.material.dispose();
        outPop = null;
      }
    }

    animator?.update(dt, { speed, runSpeed: def.runSpeed, minScale: T.runScaleMin, maxScale: T.runScaleMax });
  }

  const dino = {
    root,
    update,
    setAnimation,
    playAttack,
    stats: { ...def.stats },
    twist: def.twist,
    setColor,
    setName,
    setGhost,
    bump,
    setGlide,
    // Extras for tools and the dev report (gameplay does not need them).
    type: realType,
    speciesName: def.name,
    dust: def.dust,
    file: def.file,
    body,
    ready,
    get model() {
      return model;
    },
    get animator() {
      return animator;
    },
    get ghost() {
      return ghost;
    },
  };
  if (color !== null && color !== undefined) setColor(color);
  if (name) setName(name);
  if (import.meta.env?.DEV) registerDino(dino, dinoTuning);
  return dino;
}
