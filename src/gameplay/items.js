// OWNER: C (gameplay). Item boxes and the 4 weapons from PLAN.md.
//   Egg Bomb     thrown forward in an arc (cannon-es physics), explodes on landing or on a racer
//   Tail Swipe   instant hit on racers right beside you
//   Roar Wave    pushes everyone nearby away; very close racers also spin
//   Speed Meteor a long boost; ramming a racer while it lasts knocks them out
// Catch-up: racers at the back get stronger items more often (see ODDS).
// A's models appear automatically when present: item_box.glb, weapon_egg.glb, weapon_meteor.glb.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { loadModelInto } from '../core/assets.js';
import { hitRacer, giveBoost } from './racer.js';

export const ITEMS = ['eggBomb', 'tailSwipe', 'roarWave', 'speedMeteor'];
export const ITEM_LABELS = { eggBomb: 'Egg Bomb', tailSwipe: 'Tail Swipe', roarWave: 'Roar Wave', speedMeteor: 'Speed Meteor' };
export const ITEM_COLORS = { eggBomb: '#f4ecd8', tailSwipe: '#7ddc6a', roarWave: '#6ac7ff', speedMeteor: '#ff8a2a' };

// Weights per race position (1st..4th) for [egg, swipe, roar, meteor].
const ODDS = [
  [5, 4, 1, 0],
  [4, 3, 2, 1],
  [2, 2, 3, 3],
  [1, 1, 3, 5],
];

const RESPAWN = 3; // seconds before a used box comes back
const EGG_LIFE = 3;
const EGG_BLAST = 4; // blast radius in metres
const SWIPE_RANGE = 4.2;
const ROAR_RANGE = 14;
const METEOR_TIME = 1.5; // was 2.2 s: one meteor at the start used to decide the whole round (play-test, Fri 18)

export function createItems(scene, data, sound, feel = {}) {
  const fx = feel.fx;
  // Physics world just for projectiles; racers use the arcade code in racer.js.
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
  const groundMat = new CANNON.Material('ground');
  const eggMat = new CANNON.Material('egg');
  world.addContactMaterial(new CANNON.ContactMaterial(groundMat, eggMat, { restitution: 0.3, friction: 0.4 }));
  const ground = new CANNON.Body({ mass: 0, material: groundMat, shape: new CANNON.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);

  // ---- Item boxes
  const boxPlaceholder = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.4, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x664400, transparent: true, opacity: 0.85 }),
  );
  boxPlaceholder.castShadow = true;
  const boxTemplate = new THREE.Group();
  boxTemplate.add(boxPlaceholder);
  // A warm halo behind every box (bright enough to bloom) and a glowing spot on the road under it.
  const haloTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,240,170,1)');
    grd.addColorStop(0.35, 'rgba(255,200,60,0.55)');
    grd.addColorStop(1, 'rgba(255,160,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(1.6, 1.3, 0.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.setScalar(4.2);
  halo.name = 'halo';
  boxTemplate.add(halo);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ map: haloTex, color: 0xffc040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = -1.1; // the box floats 1.2 m above the road
  spot.name = 'spot';
  boxTemplate.add(spot);
  let shown = true;
  // Boxes are rebuilt from data.itemSpots whenever the course changes (setSpots), one row per road piece.
  const boxes = [];
  let boxModel = null;
  let enabled = true; // false = "clean race" (no item boxes, no weapons)
  function setSpots() {
    for (const b of boxes) scene.remove(b.holder);
    boxes.length = 0;
    if (!enabled) return;
    for (const pos of data.itemSpots) {
      const holder = boxTemplate.clone();
      holder.position.copy(pos);
      if (boxModel) {
        holder.children[0].visible = false;
        const m = boxModel.clone();
        m.traverse((o) => (o.castShadow = false)); // dozens of boxes: shadows cost more draw calls than they add
        holder.add(m);
      }
      holder.visible = shown;
      scene.add(holder);
      boxes.push({ holder, base: pos.clone(), cooldown: 0 });
    }
  }
  setSpots();
  // When item_box.glb exists, swap every box (clones share the loaded model).
  const boxSwap = new THREE.Group();
  loadModelInto(boxSwap, 'item_box.glb').then((res) => {
    if (!res) return;
    boxModel = res.model;
    setSpots();
  });

  // ---- Egg and meteor templates (grey-box shapes until A's models exist)
  const eggTemplate = new THREE.Group();
  const eggGeo = new THREE.SphereGeometry(0.4, 16, 12);
  eggGeo.scale(1, 1.3, 1);
  const eggPlaceholder = new THREE.Mesh(eggGeo, new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.5 }));
  eggPlaceholder.castShadow = true;
  eggTemplate.add(eggPlaceholder);
  loadModelInto(eggTemplate, 'weapon_egg.glb', { placeholder: eggPlaceholder });

  const meteorTemplate = new THREE.Group();
  const meteorPlaceholder = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.7, 0),
    new THREE.MeshStandardMaterial({ color: 0x8a3b12, emissive: 0xff5a00, emissiveIntensity: 0.8, flatShading: true }),
  );
  meteorTemplate.add(meteorPlaceholder);
  loadModelInto(meteorTemplate, 'weapon_meteor.glb', { placeholder: meteorPlaceholder });

  const eggs = [];
  const effects = []; // short-lived visuals: { mesh, age, life, update(e, t) }
  const meteors = new Map(); // racer -> meteor visual while boosting

  function addEffect(mesh, life, update) {
    scene.add(mesh);
    effects.push({ mesh, age: 0, life, update });
  }

  function blastAt(position, owner, racers) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85 }),
    );
    mesh.position.copy(position);
    addEffect(mesh, 0.4, (e, t) => {
      e.mesh.scale.setScalar(1 + t * EGG_BLAST * 2);
      e.mesh.material.opacity = 0.85 * (1 - t);
    });
    sound?.play('explosion');
    fx?.sparks(position, 0xffa030, 30, 14);
    fx?.dust(position, 0x3a2a24, 10, 3);
    fx?.shockwave(position, 0xff8a2a, EGG_BLAST * 2.2, 0.45);
    feel.shake?.(0.55);
    for (const r of racers) {
      if (r.out) continue;
      const d = r.position.distanceTo(position);
      if (d < EGG_BLAST) {
        const away = new THREE.Vector3().subVectors(r.position, position).setY(0).normalize().multiplyScalar(6);
        if (hitRacer(r, away)) sound?.play('hit');
      }
    }
  }

  // ---- Using an item
  function useItem(racer, racers) {
    const item = racer.item;
    if (!item || racer.stun > 0 || racer.respawnTimer > 0 || racer.out) return false;
    racer.item = null;
    racer.itemHeld = 0;
    if (racer.dino.playAttack) racer.dino.playAttack(item);
    else racer.dino.setAnimation('attack');
    const fwd = racer.forward(new THREE.Vector3());

    if (item === 'eggBomb') {
      const start = racer.position.clone().addScaledVector(fwd, 2.5).setY(racer.position.y + 1.5);
      const body = new CANNON.Body({ mass: 1, material: eggMat, shape: new CANNON.Sphere(0.4) });
      body.position.set(start.x, start.y, start.z);
      // Aim assist: if a rival is roughly ahead, lob the egg so it lands on them.
      const vy = 7;
      const g = -world.gravity.y;
      const flight = (vy + Math.sqrt(vy * vy + 2 * g * start.y)) / g; // seconds until it lands
      let dir = fwd.clone();
      let v = Math.max(racer.speed, 0) + 22;
      const target = findTargetAhead(racer, racers, fwd);
      if (target) {
        const to = new THREE.Vector3().subVectors(target.position, start).setY(0);
        const lead = target.forward(new THREE.Vector3()).multiplyScalar(Math.max(0, target.speed) * flight);
        to.add(lead);
        dir = to.clone().normalize();
        v = THREE.MathUtils.clamp(to.length() / flight, 10, 45);
      }
      body.velocity.set(dir.x * v, vy, dir.z * v);
      body.angularVelocity.set(fwd.z * 8, 0, -fwd.x * 8);
      let landed = false;
      body.addEventListener('collide', (e) => {
        if (e.body === ground) landed = true;
      });
      world.addBody(body);
      const mesh = eggTemplate.clone();
      scene.add(mesh);
      eggs.push({ body, mesh, owner: racer, age: 0, get landed() { return landed; } });
      sound?.play('egg_throw');
    }

    if (item === 'tailSwipe') {
      for (const r of racers) {
        if (r === racer || r.out) continue;
        const to = new THREE.Vector3().subVectors(r.position, racer.position).setY(0);
        if (to.length() < SWIPE_RANGE && Math.abs(r.position.y - racer.position.y) < 2) {
          const away = to.normalize().multiplyScalar(10);
          if (hitRacer(r, away)) {
            sound?.play('hit');
            fx?.sparks(r.position, 0x7ddc6a, 18, 10);
            feel.shake?.(0.35);
          }
        }
      }
      // Visual: a half ring sweeping around the racer.
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(SWIPE_RANGE * 0.8, 0.25, 8, 24, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0x7ddc6a, transparent: true, opacity: 0.9 }),
      );
      arc.rotation.x = -Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.add(arc);
      pivot.position.copy(racer.position).setY(racer.position.y + 0.8);
      addEffect(pivot, 0.35, (e, t) => {
        e.mesh.position.copy(racer.position).setY(racer.position.y + 0.8);
        e.mesh.rotation.y = racer.heading + t * Math.PI * 2;
        arc.material.opacity = 0.9 * (1 - t);
      });
      sound?.play('swipe');
    }

    if (item === 'roarWave') {
      for (const r of racers) {
        if (r === racer || r.respawnTimer > 0 || r.out) continue;
        const to = new THREE.Vector3().subVectors(r.position, racer.position).setY(0);
        const d = to.length();
        if (d < ROAR_RANGE && d > 0.01) {
          const strength = 18 * (1 - d / ROAR_RANGE);
          to.normalize();
          if (d < 6) {
            if (hitRacer(r, to.clone().multiplyScalar(strength))) sound?.play('hit');
          } else if (r.invuln <= 0 && r.ghost <= 0) {
            r.push.addScaledVector(to, strength / r.mass);
            r.vel.multiplyScalar(0.6);
          }
        }
      }
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1.2, 48),
        new THREE.MeshBasicMaterial({ color: 0x6ac7ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(racer.position).setY(racer.position.y + 0.3);
      addEffect(ring, 0.5, (e, t) => {
        e.mesh.scale.setScalar(1 + t * ROAR_RANGE);
        e.mesh.material.opacity = 0.8 * (1 - t);
      });
      fx?.shockwave(racer.position, 0x6ac7ff, ROAR_RANGE, 0.5);
      fx?.shockwave(racer.position, 0xffffff, ROAR_RANGE * 0.6, 0.35);
      feel.shake?.(0.3);
      sound?.play('roar');
    }

    if (item === 'speedMeteor') {
      giveBoost(racer, METEOR_TIME, 'meteor');
      racer.boost = METEOR_TIME;
      racer.boostKind = 'meteor';
      if (!meteors.has(racer)) {
        const m = meteorTemplate.clone();
        scene.add(m);
        meteors.set(racer, m);
      }
      fx?.sparks(racer.position, 0xff6a1a, 24, 9);
      feel.kick?.(5);
      sound?.play('boost');
    }
    return true;
  }

  function findTargetAhead(racer, racers, fwd) {
    let best = null;
    let bestD = 45;
    for (const r of racers) {
      if (r === racer || r.respawnTimer > 0 || r.out) continue;
      const to = new THREE.Vector3().subVectors(r.position, racer.position).setY(0);
      const d = to.length();
      if (d > 4 && d < bestD && to.dot(fwd) / d > 0.9) {
        best = r;
        bestD = d;
      }
    }
    return best;
  }

  function rollItem(place) {
    const w = ODDS[Math.min(place, ODDS.length) - 1];
    let roll = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) {
      roll -= w[i];
      if (roll < 0) return ITEMS[i];
    }
    return ITEMS[0];
  }

  return {
    useItem,
    setSpots,
    /** Show or hide every box (hidden in the build view: a cleaner map, fewer draw calls). */
    setVisible(on) {
      shown = on;
      for (const b of boxes) b.holder.visible = on && b.cooldown <= 0;
    },
    /** Turn item boxes and weapons on or off ("clean race"). */
    setEnabled(on) {
      enabled = on;
      setSpots();
    },
    get enabled() {
      return enabled;
    },
    /** Meteor ram: called by the race for racers that bumped. */
    ram(a, b) {
      for (const [att, vic] of [[a, b], [b, a]]) {
        if (att.boostKind === 'meteor' && att.boost > 0) {
          const away = new THREE.Vector3().subVectors(vic.position, att.position).setY(0).normalize().multiplyScalar(10);
          if (hitRacer(vic, away)) {
            sound?.play('hit');
            fx?.sparks(vic.position, 0xff6a1a, 22, 12);
            feel.shake?.(0.45);
          }
        }
      }
    },
    reset() {
      for (const e of eggs) {
        world.removeBody(e.body);
        scene.remove(e.mesh);
      }
      eggs.length = 0;
      for (const e of effects) scene.remove(e.mesh);
      effects.length = 0;
      for (const m of meteors.values()) scene.remove(m);
      meteors.clear();
      for (const b of boxes) {
        b.cooldown = 0;
        b.holder.visible = true;
      }
    },
    /** placeOf(racer) gives the race position, for catch-up item odds. */
    update(dt, time, racers, placeOf) {
      // Boxes bob and spin, and give an item to whoever touches them.
      for (const [i, box] of boxes.entries()) {
        box.holder.rotation.y += dt * 2.4;
        box.holder.position.y = box.base.y + Math.sin(time * 2.5 + i) * 0.3;
        const halo = box.holder.getObjectByName('halo');
        if (halo) halo.scale.setScalar(4 + Math.sin(time * 5 + i) * 0.5);
        if (box.cooldown > 0) {
          box.cooldown -= dt;
          box.holder.visible = box.cooldown <= 0;
          continue;
        }
        for (const r of racers) {
          if (r.respawnTimer > 0 || r.out) continue;
          if (r.position.distanceTo(box.holder.position) < 2.4) {
            box.cooldown = RESPAWN;
            box.holder.visible = false;
            fx?.sparks(box.holder.position.clone().setY(0), 0xffd23f, 16, 7);
            if (!r.item) {
              r.item = rollItem(placeOf(r));
              r.itemHeld = 0;
              if (r.isPlayer) sound?.play('item');
            }
            break;
          }
        }
      }
      for (const r of racers) if (r.item) r.itemHeld += dt;

      world.step(1 / 60, dt, 3);

      for (let i = eggs.length - 1; i >= 0; i--) {
        const egg = eggs[i];
        egg.age += dt;
        egg.mesh.position.copy(egg.body.position);
        egg.mesh.quaternion.copy(egg.body.quaternion);
        const p = egg.mesh.position;
        const victim = racers.find(
          (r) => r !== egg.owner && r.respawnTimer <= 0 && !r.out && p.y - r.position.y < 2.6 &&
            Math.hypot(r.position.x - p.x, r.position.z - p.z) < 2,
        );
        if (victim || (egg.landed && egg.age > 0.2) || egg.age > EGG_LIFE) {
          const at = egg.mesh.position.clone();
          world.removeBody(egg.body);
          scene.remove(egg.mesh);
          eggs.splice(i, 1);
          blastAt(at, egg.owner, racers);
        }
      }

      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i];
        e.age += dt;
        e.update(e, Math.min(1, e.age / e.life));
        if (e.age >= e.life) {
          scene.remove(e.mesh);
          effects.splice(i, 1);
        }
      }

      // Meteor visual: a burning rock spinning above the boosting racer.
      for (const [r, m] of meteors) {
        if (r.boostKind !== 'meteor' || r.boost <= 0 || r.respawnTimer > 0 || r.out) {
          scene.remove(m);
          meteors.delete(r);
          continue;
        }
        m.position.copy(r.position).setY(r.position.y + 3.2);
        m.rotation.x += dt * 6;
        m.rotation.y += dt * 4;
        if (fx && Math.random() < 0.8) fx.trail(m.position, 0xff6a1a, 1.6, 1);
      }
    },
  };
}
