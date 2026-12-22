// The things that come and go in the yard: the yellow bus, the goal the photographer walks into, a bough and a bench. In metres. (The
// chalk is krit.js, the bird that hides in every scene fugl.js.)
import * as T from 'three';
import { seededRandom } from '../../engine/random.js';
import { builder, paint, painted, pipe, roundBox, slab, v3 } from './kit.js';

const { sin, cos, min, PI } = Math;

/** A town bus: exactly 12 m long, 3.05 high, 2.55 wide. Its front is at +x, its doors towards the viewer (+z), its middle at the origin. */
export function bus(scene) {
  const group = new T.Group(), L = 12, W = 2.55, y0 = 0.34, y1 = 3.0;
  const b = builder(paint({ roughness: 0.34 })), m = builder(paint({ roughness: 0.5 })), glass = builder(paint({ roughness: 0.05, metalness: 0.55, envMapIntensity: 1.4 })), lamp = builder(paint({ roughness: 0.2, emissive: '#fff1c8', emissiveIntensity: 0.25 }));
  const yellow = '#f6c012', deep = '#e0a90a', dark = '#23272d', white = '#fbf8ee';
  // the shell: rounded in section and at its ends, with the wheel arches cut out of its sides
  const front = 2.72, rear = 3.35, R = 0.49, arch = 0.63;
  const side = [];
  const cut = cx => { for (let i = 0; i <= 14; i++) { const a = PI - i * PI / 14; side.push([cx + cos(a) * arch, y0 + 0.08 + sin(a) * (arch + 0.02)]); } };
  side.push([-L / 2, y0 + 0.1]); cut(-L / 2 + rear); cut(L / 2 - front); side.push([L / 2, y0 + 0.1]);
  side.push([L / 2, 1.2], [L / 2 - 0.05, 2.1], [L / 2 - 0.17, y1 - 0.22], [L / 2 - 0.4, y1], [-L / 2 + 0.22, y1], [-L / 2, y1 - 0.24]);
  b.add(slab(side, W, 0.13), yellow);
  m.box(dark, 0, y0 + 0.28, 0, L - 0.6, 0.62, W - 0.5, 0.05); // what is seen under it and in the arches
  // the glass all the way round, with thin posts
  glass.add(roundBox(L - 1.05, 1.18, W + 0.035, 0.05, 2), '#3f5a72', -0.1, 1.98, 0);
  glass.add(roundBox(0.1, 1.55, W - 0.26, 0.05, 2), '#3f5a72', L / 2 - 0.045, 1.72, 0, { rz: 0.075 });
  glass.add(roundBox(0.06, 0.95, W - 0.5, 0.05, 1), '#3f5a72', -L / 2 - 0.005, 2.12, 0);
  for (const s of [-1, 1]) for (const x of [-4.6, -3.1, -1.6, -0.1, 1.4, 2.9]) b.box(dark, x, 1.98, s * (W / 2 + 0.012), 0.07, 1.16, 0.035, 0.012);
  for (const s of [-1, 1]) b.box(yellow, 4.75 * s - (s > 0 ? 0 : 0.05), 1.98, 0, 0.16, 1.2, W + 0.045, 0.02);
  // two pairs of doors towards us
  for (const x of [4.05, -0.75]) {
    m.box(dark, x, 1.44, W / 2 + 0.012, 1.34, 2.16, 0.045, 0.03);
    for (const s of [-1, 1]) { glass.box('#54758f', x + s * 0.325, 1.55, W / 2 + 0.03, 0.55, 1.74, 0.035, 0.03); m.box('#e9b414', x + s * 0.325, 0.5, W / 2 + 0.035, 0.56, 0.24, 0.03, 0.02); }
  }
  // a white line, the skirt and the seams in it
  for (const s of [-1, 1]) {
    b.box(white, -0.05, 1.22, s * (W / 2 + 0.004), L - 0.5, 0.09, 0.02, 0.008);
    for (const x of [-5.1, -1.75, 0.55, 2.2, 5.1]) b.box(deep, x, 0.8, s * (W / 2 + 0.003), 0.025, 0.66, 0.012, 0.004);
    for (let x = -5.4; x < 5.6; x += 1.55) lamp.box('#f08a2a', x, 0.62, s * (W / 2 + 0.012), 0.1, 0.05, 0.03, 0.01);
  }
  // the roof's boxes, the lights, the bumpers
  b.box('#eceae0', -2.6, y1 + 0.1, 0, 2.9, 0.26, 1.75, 0.09); b.box('#eceae0', 2.3, y1 + 0.07, 0, 1.4, 0.2, 1.4, 0.07);
  m.box(dark, L / 2 + 0.02, 0.5, 0, 0.14, 0.24, W - 0.24, 0.06); m.box(dark, -L / 2 - 0.02, 0.5, 0, 0.12, 0.22, W - 0.24, 0.05);
  for (const s of [-1, 1]) {
    lamp.add(new T.SphereGeometry(0.15, 20, 12), '#fffdf2', L / 2 - 0.02, 0.84, s * 0.93, { scale: [0.45, 0.85, 1.25] }); lamp.box('#f08a2a', L / 2 + 0.005, 0.84, s * 1.16, 0.06, 0.18, 0.1, 0.02);
    lamp.box('#d8383a', -L / 2 - 0.02, 1.1, s * 1.08, 0.05, 0.5, 0.15, 0.03);
    // the mirrors, out in front like a hare's ears
    m.add(pipe([[L / 2 - 0.4, y1 - 0.1, s * (W / 2 - 0.12)], [L / 2 + 0.12, y1 - 0.06, s * (W / 2 + 0.05)], [L / 2 + 0.34, y1 - 0.28, s * (W / 2 + 0.1)]], 0.035, { steps: 16 }), dark);
    m.box(dark, L / 2 + 0.36, y1 - 0.55, s * (W / 2 + 0.1), 0.13, 0.52, 0.27, 0.05); glass.box('#9fb9cc', L / 2 + 0.29, y1 - 0.55, s * (W / 2 + 0.1), 0.02, 0.42, 0.2, 0.01);
  }
  // wheels
  for (const x of [L / 2 - front, -L / 2 + rear]) for (const s of [-1, 1]) {
    m.add(new T.TorusGeometry(R - 0.13, 0.135, 14, 40), '#24262a', x, R, s * (W / 2 - 0.17), { scale: [1, 1, 1.05] });
    b.add(new T.CylinderGeometry(0.29, 0.29, 0.1, 28).rotateX(PI / 2), '#cfd4d6', x, R, s * (W / 2 - 0.1)); b.add(new T.CylinderGeometry(0.11, 0.13, 0.08, 18).rotateX(PI / 2), '#aeb5b9', x, R, s * (W / 2 - 0.03));
    for (let i = 0; i < 8; i++) b.add(new T.SphereGeometry(0.022, 8, 6), '#8f979c', x + cos(i * PI / 4) * 0.2, R + sin(i * PI / 4) * 0.2, s * (W / 2 - 0.045));
  }
  for (const [name, one] of [['bus', b], ['bus dark', m], ['bus glass', glass], ['bus lamps', lamp]]) one.mesh(name, group);
  // where it is going, in lamps, over the windscreen and by the door
  const sign = painted(1024, 160, g => {
    g.fillStyle = '#121417'; g.beginPath(); g.roundRect(0, 0, 1024, 160, 26); g.fill();
    g.font = '900 112px Nunito, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#ffb02e'; g.textAlign = 'left'; g.fillText('5', 60, 88); g.textAlign = 'center'; g.fillText('SKÓLINN', 560, 88);
    g.fillStyle = 'rgba(18,20,23,.5)'; for (let x = 0; x < 1024; x += 8) g.fillRect(x, 0, 2, 160); for (let y = 0; y < 160; y += 8) g.fillRect(0, y, 1024, 2);
  });
  const lit = new T.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: '#ffffff', emissiveIntensity: 0.75, roughness: 0.4 });
  const plate = (w, x, y, z, ry, rz = 0) => { const p = new T.Mesh(new T.PlaneGeometry(w, w * 0.156), lit); p.position.set(x, y, z); p.rotation.set(0, ry, rz, 'YXZ'); group.add(p); };
  plate(1.95, L / 2 - 0.045, y1 - 0.36, 0, PI / 2); plate(1.3, 2.15, 2.36, W / 2 + 0.024, 0);
  const word = painted(1024, 256, g => { g.clearRect(0, 0, 1024, 256); g.font = '900 210px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText('strætó', 512, 128); });
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(1.9, 0.475), new T.MeshStandardMaterial({ map: word, transparent: true, roughness: 0.4 })); p.position.set(-3.95 + (s < 0 ? 0 : 0.35), 0.83, s * (W / 2 + 0.012)); p.rotation.y = s > 0 ? 0 : PI; p.position.x = s > 0 ? -4.68 : 4.4; group.add(p); }
  group.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.geometry.type !== 'PlaneGeometry'; } });
  scene.add(group);
  /** Where the bird sits on it: on top of the mirror nearest to us. */
  group.userData.mirror = v3(L / 2 + 0.36, y1 - 0.29, W / 2 + 0.1);
  return group;
}

/** A small goal: 3 m wide, 2 m high, its mouth towards -z (the yard), its net behind. */
export function goal(scene) {
  const group = new T.Group(), b = builder(paint({ roughness: 0.4 })), n = builder(paint({ roughness: 0.9 })), w = 1.5, h = 2, d = 0.95;
  for (const s of [-1, 1]) { b.stick('#fdfbf4', [s * w, 0, 0], [s * w, h, 0], 0.05); b.stick('#cfd3d4', [s * w, h, 0], [s * w, h - 0.05, 0.45], 0.025); b.stick('#cfd3d4', [s * w, h - 0.05, 0.45], [s * w, 0.03, d], 0.025); b.stick('#cfd3d4', [s * w, 0.03, 0], [s * w, 0.03, d], 0.025); }
  b.stick('#fdfbf4', [-w - 0.05, h, 0], [w + 0.05, h, 0], 0.05); b.stick('#cfd3d4', [-w, 0.03, d], [w, 0.03, d], 0.025);
  const back = (u, v) => [u, h - 0.05 - v * (h - 0.08), 0.45 + v * (d - 0.45)];
  for (let i = 0; i <= 20; i++) { const u = -w + i * w / 10; n.stick('#f4f4f0', back(u, 0), back(u, 1), 0.006); n.stick('#f4f4f0', [u, h, 0], back(u, 0), 0.006); }
  for (let j = 0; j <= 13; j++) n.stick('#f4f4f0', back(-w, j / 13), back(w, j / 13), 0.006);
  for (const s of [-1, 1]) for (let j = 1; j < 13; j++) { const [x, y, z] = back(s * w, j / 13); n.stick('#f4f4f0', [x, y, 0], [x, y, z], 0.006); }
  b.mesh('goal', group); n.mesh('goal net', group);
  scene.add(group);
  return group;
}

/** A birch bough that hangs into a shot from the side, for a wide view to look past: put it by `place(camera, x, y, away)`. It returns where a bird can sit. */
export function bough(scene) {
  const group = new T.Group(), r = seededRandom('grein'), wood = builder(paint({ roughness: 0.85 }));
  const at = [], n = [], tone = [], c = new T.Color(), green = ['#6f9d33', '#82ad3e', '#5c8b2e', '#98bb4b', '#77a639'];
  const limb = (points, r0, r1, shade) => {
    const curve = new T.CatmullRomCurve3(points.map(p => v3(...p))), g = new T.TubeGeometry(curve, 26, 1, 8, false), p = g.attributes.position, q = v3(0, 0, 0), o = v3(0, 0, 0);
    for (let i = 0; i <= 26; i++) { curve.getPointAt(i / 26, o); const w = r0 + (r1 - r0) * (i / 26) ** 0.8; for (let k = 0; k <= 8; k++) { const j = i * 9 + k; q.fromBufferAttribute(p, j).sub(o).multiplyScalar(w).add(o); p.setXYZ(j, q.x, q.y, q.z); } }
    g.computeVertexNormals(); g.deleteAttribute('uv'); wood.add(g, shade);
    return curve;
  };
  const leaf = (p, size) => { // a birch leaf: a kite folded along its middle, hanging from its stalk
    const down = v3((r() - 0.5) * 1.1, -0.9 - r() * 0.4, (r() - 0.5) * 1.1).normalize(), side = v3(r() - 0.5, (r() - 0.5) * 0.5, r() - 0.5); side.addScaledVector(down, -side.dot(down)).normalize();
    const face = side.clone().cross(down).normalize(); if (face.y < 0) face.negate();
    const root = p.clone().addScaledVector(down, size * 0.3);
    const point = (along, out) => root.clone().addScaledVector(down, size * along).addScaledVector(side, size * out).addScaledVector(face, -size * 0.1 * (1 - Math.abs(out) * 2) + size * 0.06 * along * along);
    const rib = [0, 0.16, 0.32, 0.5, 0.7, 0.9, 1.22], edge = [0, 0.3, 0.46, 0.45, 0.33, 0.19, 0]; // broad below, drawn out to a point
    c.set(green[Math.floor(r() * green.length)]).multiplyScalar(0.8 + 0.35 * r());
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const a = point(rib[i], 0), b = point(rib[i + 1], 0), d = point(rib[i] - 0.03, s * edge[i]), e = point(rib[i + 1] - 0.03, s * edge[i + 1]), m = face.clone().addScaledVector(side, 0.3 * s).normalize();
      for (const v of s > 0 ? [a, b, d, b, e, d] : [a, d, b, b, d, e]) { at.push(v.x, v.y, v.z); n.push(m.x, m.y, m.z); tone.push(c.r, c.g, c.b); }
    }
  };
  const main = limb([[-1.5, 0.5, 0], [-0.7, 0.36, 0.05], [-0.05, 0.13, 0], [0.45, -0.12, -0.04]], 0.026, 0.005, '#e9e0cd');
  for (let i = 0; i < 15; i++) {
    const u = 0.16 + 0.82 * i / 14, from = main.getPointAt(u), a = (i % 2 ? 1 : -1) * (0.5 + r() * 0.8), long = 0.3 + r() * 0.3;
    if (i > 5 && i < 10) continue; // the bird's place stays open
    const to = from.clone().add(v3(0.25 * long + 0.1, long * (a > 0 ? 0.35 : -0.95), (r() - 0.5) * 0.5)), twig = limb([from.toArray(), from.clone().lerp(to, 0.5).add(v3(0.03, long * 0.1, 0)).toArray(), to.toArray()], 0.006, 0.002, '#7d6350');
    for (let k = 0; k < 13; k++) leaf(twig.getPointAt(min(1, 0.16 + 0.84 * r())).add(v3((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.05)), 0.055 + r() * 0.025);
  }
  wood.mesh('bough', group);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
  const leaves = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }));
  leaves.castShadow = leaves.receiveShadow = true; leaves.frustumCulled = false;
  group.add(leaves); group.visible = false;
  scene.add(group);
  return {
    group,
    /** Its middle `x` to the right of what the camera looks at, `y` up and `away` metres off. */
    place(camera, x, y, away) {
      group.visible = true;
      group.position.copy(camera.localToWorld(v3(x, y, -away)));
      group.rotation.set(0, new T.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y, 0);
      group.updateMatrixWorld(true);
      return group.localToWorld(main.getPointAt(0.16 + 0.82 * 8 / 14).add(v3(0, 0.012, 0)));
    },
    hide() { group.visible = false; },
  };
}

/** A long low bench for the back row of a class photo. */
export function bench(scene) {
  const b = builder(paint());
  for (const z of [-0.13, 0.13]) b.box('#cf9d60', 0, 0.27, z, 6.0, 0.055, 0.235, 0.015);
  for (const x of [-2.6, -0.9, 0.9, 2.6]) { b.box('#8a6239', x, 0.12, 0, 0.09, 0.25, 0.42, 0.015); }
  const mesh = b.mesh('bench', scene);
  mesh.visible = false;
  return mesh;
}

/** The cart that draws white lines on a sports field: it is pushed by its bar, faces +x, and its line comes out at the origin. */
export function cart(scene) {
  const group = new T.Group(), b = builder(paint({ roughness: 0.5 })), wheels = new T.Group(), w = builder(paint({ roughness: 0.8 }));
  b.box('#e4484d', 0.02, 0.27, 0, 0.36, 0.2, 0.22, 0.03); b.box('#fffdf6', 0.02, 0.375, 0, 0.31, 0.03, 0.17, 0.01); b.box('#c93a40', 0.02, 0.15, 0, 0.16, 0.08, 0.08, 0.02);
  for (const s of [-1, 1]) b.stick('#48525c', [-0.14, 0.26, s * 0.1], [-0.42, 0.66, s * 0.13], 0.013);
  b.stick('#f2b233', [-0.42, 0.66, -0.17], [-0.42, 0.66, 0.17], 0.017);
  b.mesh('cart', group);
  for (const [x, s] of [[0.2, 1], [0.2, -1], [-0.12, 1], [-0.12, -1]]) { const one = new T.Group(); one.position.set(x, 0.075, s * 0.125); w.add(new T.TorusGeometry(0.058, 0.018, 8, 22), '#2a2e33', 0, 0, 0); w.add(new T.CylinderGeometry(0.045, 0.045, 0.012, 16).rotateX(PI / 2), '#f2b233', 0, 0, 0); w.box('#fffdf6', 0, 0.02, 0, 0.014, 0.05, 0.016, 0.004); w.mesh('wheel', one); wheels.add(one); }
  group.add(wheels); group.visible = false; scene.add(group);
  return {
    /** Its line's place, which way it is pushed (as the friends' yaw) and how far it has come (its wheels turn). */
    set(x, z, yaw = 0, far = 0) { group.visible = true; group.position.set(x, 0, z); group.rotation.y = -yaw * PI / 180; for (const one of wheels.children) one.rotation.z = -far / 0.076; group.updateMatrixWorld(true); return group; },
    /** Where the hands go, on the bar. */
    grip(s) { return group.localToWorld(v3(-0.42, 0.67, s * 0.1)).toArray(); },
    hide() { group.visible = false; },
  };
}

/** A football. */
export function ball(scene) {
  const map = painted(512, 256, (g, w, h) => { g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4484d'; for (let i = 0; i < 5; i++) for (const [v, off] of [[0.3, 0], [0.7, 0.5]]) { g.beginPath(); g.ellipse((i + off) * w / 5 + 30, v * h, 27, 32, 0, 0, 7); g.fill(); } g.fillRect(0, 0, w, 16); g.fillRect(0, h - 16, w, 16); });
  const mesh = new T.Mesh(new T.SphereGeometry(0.11, 32, 20), new T.MeshStandardMaterial({ map, roughness: 0.55 }));
  mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh);
  return mesh;
}
