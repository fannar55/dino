// Small encounters off the route. Each clip owns its geometry and uses game time.
import * as THREE from 'three';
import { BIRD, createModel } from '../world/critters/models.js';

export function clip(world, object, duration, step) {
  world.scene.add(object);
  return {
    object, duration, step,
    end() {
      object.removeFromParent();
      object.traverse(m => {
        m.geometry?.dispose();
        m.material?.dispose();
        if (m.isInstancedMesh) m.dispose();
      });
    },
  };
}

const peel = colour => new THREE.MeshStandardMaterial({ color: colour });
const plumage = () => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
/** The fruit and the bird below, for a chapter's stand-ins (engine/stand-ins.js). */
export const visitorKinds = () => [[peel('#ef5733')], [plumage()]];

export function fruit(world, point, right, size, side) {
  const apple = new THREE.Group();
  apple.name = 'FallingApple';
  for (const [part, colour] of [['fruit', '#ef5733'], ['leaf', '#83bc31']]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), peel(colour));
    if (part === 'leaf') {
      m.scale.set(0.52, 0.19, 0.3);
      m.position.set(0.33, 1, 0);
      m.rotation.z = 0.6;
    }
    apple.add(m);
  }
  const floor = world.heightAt(point.x, point.z) + size;
  const fall = Math.max(size * 2.4, point.y - floor);
  const duration = Math.min(1.45, Math.sqrt(0.2 * fall));
  return clip(world, apple, duration + 1.65, (age, t) => {
    const u = Math.min(1, age / duration);
    const bounce = Math.max(0, age - duration);
    apple.position.copy(point).addScaledVector(right, side * size * 2.7 * age);
    const ground = world.heightAt(apple.position.x, apple.position.z);
    apple.position.y = Math.max(ground + size, point.y + size * 1.8 * (1 - u) - fall * u * u)
      + size * Math.abs(Math.sin(bounce * 8)) * 4 * Math.exp(-4 * bounce);
    apple.rotation.z = -side * age * 3;
    apple.scale.setScalar(size * Math.min(1, (1 - t) * 7, t * 17));
  });
}

// Fold the two tagged wing fans about the shoulders when the robin perches.
// The same bird peeks round a trunk and lands on Mosi's moving horn.
export function visitor(world, pointOf, size, side, perched = false) {
  const { geometry } = createModel('bird');
  const bird = new THREE.Mesh(geometry, plumage());
  bird.name = perched ? 'HornGuest' : 'Peekaboo';
  const { position, aWing } = geometry.attributes;
  const wing = [];
  for (let i = 0; i < aWing.count; i++) {
    if (!aWing.getX(i)) continue;
    wing.push([i, aWing.getX(i), position.getX(i), Math.abs(position.getZ(i)) - BIRD.shoulder[2]]);
  }
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(world.camera.quaternion);
  right.y = 0;
  right.normalize();
  const length = perched ? 8 : 3.2;
  const yaw = Math.atan2(-right.z, right.x) + (side < 0 ? Math.PI : 0);
  return clip(world, bird, length, (age, t) => {
    const land = Math.max(0, 1 - age / (perched ? 1.6 : 0.36));
    const leave = Math.max(0, 1 - (length - age) / 1.8);
    const fly = land + leave;
    const spread = Math.min(1, fly * 5);
    const lift = Math.sin(age * 45) * 0.9 * spread;
    const nod = Math.sin(age * 8) * (1 - spread);
    for (const [i, sign, x, z] of wing) {
      position.setXYZ(i,
        x - (1 - spread) * z,
        BIRD.shoulder[1] + z * Math.sin(lift) - (1 - spread) * (0.021 + x),
        sign * (BIRD.shoulder[2] + z * Math.cos(lift) * spread + (1 - spread) * 0.022));
    }
    position.needsUpdate = true;
    pointOf(bird.position);
    bird.position.addScaledVector(right, size * side * (leave * 2.5 - land * (perched ? 2 : 0.18)));
    bird.position.y += size * (1.9 * fly ** 2 + 0.007 * nod);
    bird.rotation.set(0, yaw + side * (0.18 + nod * 0.25), 0.17 * nod + 0.34 * (leave - land), 'YXZ');
    bird.scale.setScalar(size * Math.min(1, t * 16, (1 - t) * 9));
  });
}
