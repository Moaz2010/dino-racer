// OWNER: C (gameplay). Item boxes and weapons. Only the Egg Bomb exists so far (placeholder art).
// The egg flies with cannon-es physics (gravity + bounce on the ground).
// To add Tail Swipe, Roar Wave, Speed Meteor: add a case in useItem() and a name in ITEMS.
// A can swap the egg/box looks by dropping weapon_egg.glb / item_box.glb into public/assets/models/.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { tuning } from './racer.js';

export const ITEMS = ['eggBomb'];
export const ITEM_LABELS = { eggBomb: 'Egg Bomb' };

const RESPAWN = 3; // seconds before a used box comes back
const EGG_LIFE = 4;
const HIT_RADIUS = 2;

export function createItems(scene, track) {
  // Physics world just for projectiles; racers use the simple arcade code in racer.js.
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -20, 0) });
  const groundMat = new CANNON.Material('ground');
  const eggMat = new CANNON.Material('egg');
  world.addContactMaterial(new CANNON.ContactMaterial(groundMat, eggMat, { restitution: 0.45, friction: 0.3 }));
  const ground = new CANNON.Body({ mass: 0, material: groundMat, shape: new CANNON.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);

  // Item boxes: rows of 3 across the road at two places on the lap.
  const boxGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xffd23f,
    emissive: 0x664400,
    transparent: true,
    opacity: 0.85,
  });
  const boxes = [];
  for (const at of [120, 270]) {
    const s = track.samples[at];
    for (const lane of [-4, 0, 4]) {
      const mesh = new THREE.Mesh(boxGeo, boxMat);
      mesh.position.copy(s.pos).addScaledVector(s.side, lane).setY(1.2);
      mesh.castShadow = true;
      scene.add(mesh);
      boxes.push({ mesh, cooldown: 0 });
    }
  }

  const eggGeo = new THREE.SphereGeometry(0.4, 16, 12);
  eggGeo.scale(1, 1.3, 1);
  const eggMatVis = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.5 });
  const eggs = [];
  const blasts = [];

  function useItem(racer) {
    if (racer.item !== 'eggBomb') return;
    racer.item = null;
    const fwd = racer.forward(new THREE.Vector3());
    const start = racer.position.clone().addScaledVector(fwd, 2.5).setY(1.5);
    const body = new CANNON.Body({ mass: 1, material: eggMat, shape: new CANNON.Sphere(0.4) });
    body.position.set(start.x, start.y, start.z);
    const v = Math.max(racer.speed, 0) + 28;
    body.velocity.set(fwd.x * v, 6, fwd.z * v);
    world.addBody(body);
    const mesh = new THREE.Mesh(eggGeo, eggMatVis);
    mesh.castShadow = true;
    scene.add(mesh);
    eggs.push({ body, mesh, owner: racer, age: 0 });
  }

  function explode(egg, position) {
    world.removeBody(egg.body);
    scene.remove(egg.mesh);
    // Placeholder blast: an orange sphere that grows and fades. B can replace with particles.
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.8 }),
    );
    mesh.position.copy(position);
    scene.add(mesh);
    blasts.push({ mesh, age: 0 });
  }

  return {
    useItem,
    update(dt, racers) {
      // Boxes spin and give an item to whoever touches them.
      for (const box of boxes) {
        box.mesh.rotation.y += dt * 1.5;
        box.mesh.rotation.x += dt * 0.7;
        if (box.cooldown > 0) {
          box.cooldown -= dt;
          box.mesh.visible = box.cooldown <= 0;
          continue;
        }
        for (const r of racers) {
          if (r.position.distanceTo(box.mesh.position) < 2.2) {
            box.cooldown = RESPAWN;
            box.mesh.visible = false;
            if (!r.item) r.item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
            break;
          }
        }
      }

      world.step(1 / 60, dt, 3);

      for (let i = eggs.length - 1; i >= 0; i--) {
        const egg = eggs[i];
        egg.age += dt;
        egg.mesh.position.copy(egg.body.position);
        egg.mesh.quaternion.copy(egg.body.quaternion);
        const victim = racers.find(
          (r) => r !== egg.owner && r.position.distanceTo(egg.mesh.position) < HIT_RADIUS + 1,
        );
        if (victim || egg.age > EGG_LIFE) {
          if (victim) victim.stun = tuning.stunTime;
          explode(egg, egg.mesh.position);
          eggs.splice(i, 1);
        }
      }

      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.age += dt;
        b.mesh.scale.setScalar(1 + b.age * 10);
        b.mesh.material.opacity = Math.max(0, 0.8 - b.age * 2);
        if (b.age > 0.4) {
          scene.remove(b.mesh);
          b.mesh.geometry.dispose();
          b.mesh.material.dispose();
          blasts.splice(i, 1);
        }
      }
    },
  };
}
