// Run bake-character.mjs --page book-render --query "who=pteranodon&sloedla=1&width=320&quality=0.88"
// --out remake/assets/sloedla/pteranodon.webp. Repeat for stegosaurus-tail, parasaurolophus and brontosaurus.
// Same rigs, camera, contact shadows and colours as the button portraits. Render once, so playing the round
// costs a single canvas blit per friend, including on machines without WebGL.
import * as THREE from 'three';
import { createEyelids } from '../../engine/eyelids.js';

function headphones(head) {
  const band = new THREE.MeshStandardMaterial({ color: '#20204e', metalness: 0.48, roughness: 0.34 });
  const shell = new THREE.MeshStandardMaterial({ color: '#862ecf', metalness: 0.32, roughness: 0.22 });
  const gold = new THREE.MeshStandardMaterial({ color: '#ffb938', emissive: '#ff8200', emissiveIntensity: 0.28 });
  function add(shape, surface, x, y, z) {
    const obj = new THREE.Mesh(shape, surface);
    obj.position.set(x, y, z);
    head.add(obj);
    return obj;
  }
  for (const side of [-1, 1]) {
    const pad = (radius, length) => new THREE.CylinderGeometry(radius, radius, length, 32);
    add(pad(0.245, 0.159), band, 0.042, 0.22, side * 0.257).rotation.x = Math.PI / 2;
    add(pad(0.211, 0.107), shell, 0.042, 0.22, side * 0.385).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.184, 0.022, 8, 32), gold, 0.042, 0.22, side * 0.442);
    const shape = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.049 : 0.099,
        angle = (k * Math.PI) / 5;
      shape[k ? 'lineTo' : 'moveTo'](r * Math.sin(angle), r * Math.cos(angle));
    }
    const star = add(new THREE.ShapeGeometry(shape), gold, 0.042, 0.22, side * 0.446);
    star.scale.setScalar(1.32);
    if (side > 0) star.rotation.y = Math.PI;
  }
  const arch = new THREE.TorusGeometry(0.335, 0.052, 10, 32, Math.PI);
  add(arch, band, 0.085, 0.2, 0).rotation.y = Math.PI / 2;
  add(new THREE.TorusGeometry(0.366, 0.026, 8, 32, Math.PI), gold, 0.085, 0.2, 0).rotation.y = Math.PI / 2;
}

export function portraits({ who, actor, camera, scene, renderer, width, rotateBoneWorld, fit, posedPoints }) {
  const { model, mixer, clip, root } = actor;
  const dj = who === 'pteranodon';
  const bass = who === 'stegosaurus-tail',
    horn = who === 'parasaurolophus';
  const target = document.createElement('canvas'),
    g = target.getContext('2d');
  const h = width * 0.75;
  target.width = width * 5;
  target.height = h * 4;
  renderer.setSize(width * 2, h * 2, false);
  const lids = createEyelids(model, { seed: who });
  const base = new Map();
  const bone = (name) => model.getObjectByName(name);
  if (dj) headphones(bone('Head'));
  model.traverse((b) => {
    if (b.isBone) base.set(b, b.quaternion.clone());
  });
  const turn = (name, axis, degrees) =>
    rotateBoneWorld(bone(name), new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(degrees)));
  const y = new THREE.Vector3(0, 1, 0),
    z = new THREE.Vector3(0, 0, 1);
  // One row of glances, three of movement, and a sleeping pose. DJ gets a full 20-frame flight loop.
  function pose(i) {
    if (dj) {
      // Some bones have no track in the flight clip. Reset them before applying the nod.
      for (const [b, q] of base) b.quaternion.copy(q);
      mixer.setTime((0.25 + (i / 20) * clip.duration) % clip.duration);
      const pulse = Math.sin((i * Math.PI) / 5);
      root.rotation.x = THREE.MathUtils.degToRad(14 + 9 * pulse);
      root.updateMatrixWorld(true);
      turn('Neck', y, -6);
      turn('Head', y, -7);
      turn('Head', z, 8 * pulse);
      turn('Jaw', z, -9 - 8 * Math.cos((i * Math.PI) / 5));
      lids?.blink.rest(i === 15 ? 1 : 0, 0);
    } else {
      for (const [b, q] of base) b.quaternion.copy(q);
      root.updateMatrixWorld(true);
      const angle = i <= 4 ? 0 : (Math.PI * (i - 5)) / 14;
      const lift = Math.sin(angle),
        wag = Math.sin(2 * angle);
      const glance = [0, -15, 14, 0, 0][i] ?? 0;
      turn('Neck', y, glance * 0.48 + wag * 3);
      turn('Head', y, glance * 0.52 - wag * 5);
      turn('Neck', z, (i === 4 ? -10 : 0) + lift * (horn ? 8 : bass ? 1 : -8));
      turn('Head', z, (i === 4 ? -12 : 0) + lift * (horn ? 15 : bass ? 6 : -6));
      turn('Jaw', z, -lift * (horn ? 19 : 6));
      for (let k = 1; k <= 6; k++) {
        turn('Tail' + k, y, (bass ? 4 : 1.4) * wag);
        turn('Tail' + k, z, (bass ? 7 : 1.8) * lift);
      }
      lids?.blink.rest(i === 3 || i === 4 ? 1 : 0, 0);
    }
    lids?.update(0.01);
  }
  if (dj) {
    // Frame the entire wing cycle once. A different crop every frame looks like a zoom.
    const all = [];
    for (let i = 0; i < 20; i++) {
      pose(i);
      const points = posedPoints([actor]);
      for (let p = 0; p < points.length; p += 9) all.push(points[p], points[p + 1], points[p + 2]);
    }
    fit(all);
  }
  for (let i = 0; i < 20; i++) {
    pose(i);
    renderer.render(scene, camera);
    g.drawImage(renderer.domElement, (i % 5) * width, Math.floor(i / 5) * h, width, h);
  }
  return target;
}
