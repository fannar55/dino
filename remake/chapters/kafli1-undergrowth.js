import * as THREE from 'three';
import { createRng } from '../world/forest/random.js';
import { shedLeaves } from './kafli1-touch.js';
import { HERO } from '../world/forest/butterflies.js';
import { groupInstances } from '../world/forest/instances.js';

// Ground detail in a single draw. Place clover and daisies in small drifts
// either side of the walk, leaving the story path and the hidden blooms clear.
const banks = [
  [8.5, 4.5], [5.3, 3.6], [6.7, -3.7], [-0.8, 3.1], [-5.7, 4.7],
  [-10.7, 1.2], [16.5, -3], [19.3, -3.25], [23.2, -4.45], [25.5, -8.85],
  [30.2, -6.9], [33.5, -8], [39.8, -10.28], [41.8, -10.48],
];
const glade = [
  [-6.5, 6.1], [-4.3, 1.2], [-2.6, 6.53], [1.3, 1.9], [3.7, 6.2],
  [2.1, 8.5], [4.7, 9.4], [8.6, 8.1], [8.9, -0.2], [6.4, 3.5], [4.8, -1.6],
];
export function undergrowth(c, meadow = false) {
  const { world, s } = c;
  const { group, info, butterflies } = world.forest ?? {};
  if (!group || !info?.placementList) return () => {};
  const random = createRng(meadow ? 7 : 11, 'wayside');
  const centres = meadow ? glade : banks;
  const pieces = [];
  function add(colour, x, y, z, w, h, d, angle = 0, tilt = 0) {
    pieces.push({ colour, x, y, z, w, h, d, angle, tilt });
  }
  for (const [x0, z0] of centres) {
    const tint = random.pick(['#ffad45', '#fff9cb', '#f8e6ff', '#fffad5']);
    for (let i = 0; i < 8; i++) {
      const x = x0 + random.range(-0.59, 0.59), z = z0 + random.range(-0.36, 0.36);
      const y = world.heightAt(x, z);
      if (i < 3) {
        const r = random.range(0.063, 0.19);
        add(random.pick(['#9f946c', '#827d61', '#666957']), x, y + 0.023, z, r, r * 0.66, r * 0.81, random.angle());
        continue;
      }
      const h = random.range(0.19, 0.38);
      const a = random.angle();
      add('#799632', x, y + h / 2, z, 0.011, h * 0.57, 0.011);
      for (const sign of [-1, 1]) {
        add(sign > 0 ? '#bad553' : '#72a540', x + sign * 0.047 * Math.cos(a), y + h * 0.47, z - sign * 0.047 * Math.sin(a),
          0.088, 0.016, 0.038, a, sign * 0.68);
      }
      if (i === 3) continue;
      for (let k = 0; k < 5; k++) {
        const turn = a + k * Math.PI * 0.4;
        add(tint, x + 0.038 * Math.cos(turn), y + h, z - 0.038 * Math.sin(turn), 0.043, 0.021, 0.025, turn, 0.27);
      }
      add('#ffae17', x, y + h + 0.021, z, 0.034, 0.026, 0.034);
    }
  }
  for (const p of info.placementList) {
    if (!(p.trunk > 0.12) || p.x ** 2 + p.z ** 2 > 33 ** 2) continue;
    const a = random.angle();
    for (let n = 0; n < 3; n++) {
      const angle = a + n * 0.55;
      const r = p.trunk * 1.17;
      const x = p.x + r * Math.cos(angle), z = p.z - r * Math.sin(angle);
      add(n === 1 ? '#6c853b' : '#89973c', x, world.heightAt(x, z) + 0.05, z, r * 0.98, r * 0.49, r * 0.53, angle, -0.36);
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.96 }), pieces.length);
  mesh.name = 'Wayside';
  mesh.receiveShadow = true;
  const pose = new THREE.Object3D(), tint = new THREE.Color();
  pieces.forEach(({ colour, x, y, z, w, h, d, angle, tilt }, i) => {
    pose.position.set(x, y, z);
    pose.rotation.set(0, angle, tilt, 'YXZ');
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, tint.set(colour));
  });
  mesh.userData.close = true; // too small to be missed where a soft background begins (engine/soft-focus.js)
  group.add(mesh);
  const uncull = world.forest.addInstances?.(groupInstances(mesh));

  const canvas = world.renderer?.domElement;
  const p = new THREE.Vector3();
  let last = -Infinity;
  function approach(e) {
    if (c.reduced || s.seeking || c.tutorial || s.journal.isOpen || world.clock?.paused || s.time - last < 2.5 ||
        ![1, 2, 6, 7].includes(c.scene)) return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const x = (e.clientX - left) / width * 2 - 1, y = 1 - (e.clientY - top) / height * 2;
    for (const b of butterflies?.targets ?? []) {
      if (b.name === HERO) continue;
      p.copy(b.point).project(world.camera);
      if (p.z > 1 || Math.hypot((x - p.x) * width, (y - p.y) * height) > 106) continue;
      last = s.time;
      butterflies.flutter(b.name);
      s.sfx('butterfly');
      break;
    }
  }
  canvas?.addEventListener?.('pointermove', approach);
  let alive = true, next = s.time + (meadow ? 7 : 13);
  if (!c.reduced) world.effects.add({
    update() {
      if (!alive) return false;
      if (s.time < next || s.journal.isOpen || !c.animate) return true;
      next = s.time + random.range(11, 19);
      if (![1, 2, 6, 7, 8].includes(c.scene)) return true;
      const camera = world.camera;
      const side = random.sign();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const at = new THREE.Vector3(side * 3, 2.5, -5.5).applyQuaternion(camera.quaternion).add(camera.position);
      const leaves = shedLeaves(world, at, right, 0.061, side);
      c.animate({ ...leaves, duration: 3.9, step(age, t) {
        const path = 0.45 * Math.sin(age * 1.78);
        at.y -= path + t * 1.56;
        at.addScaledVector(right, -side * t * 1.5);
        leaves.step(t * 1.65, t);
        at.y += path + t * 1.56;
        at.addScaledVector(right, side * t * 1.5);
      } }, 'drift');
      return true;
    },
  });
  return () => {
    alive = false;
    uncull?.();
    canvas?.removeEventListener?.('pointermove', approach);
    mesh.removeFromParent();
    mesh.material.dispose();
    mesh.geometry.dispose();
    mesh.dispose();
  };
}
