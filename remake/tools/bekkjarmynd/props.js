// The things that come and go in the yard: the yellow bus, the goal the photographer walks into, a plum, and the bird that hides in
// every scene. In metres. The bird stands in for the owner's own model of a goldcrest until it comes.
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

/** Chalk lines on the asphalt: chalk.line(x0, z0, x1, z1) draws one, chalk.clear() rubs them all out. */
export function chalk(scene) {
  const map = painted(1024, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const x = Math.random() * w, y = h / 2 + (Math.random() + Math.random() - 1) * h * 0.36; g.fillStyle = `rgba(255,253,245,${0.25 + Math.random() * 0.6})`; g.fillRect(x, y, 2 + Math.random() * 7, 1.5 + Math.random() * 2); }
  }, { repeat: true });
  const lines = [];
  return {
    line(x0, z0, x1, z1, wide = 0.11) {
      const long = Math.hypot(x1 - x0, z1 - z0), g = new T.PlaneGeometry(long, wide).rotateX(-PI / 2), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * long / 1.8);
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      m.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.receiveShadow = true;
      scene.add(m); lines.push(m);
    },
    clear() { for (const m of lines.splice(0)) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } },
  };
}

/** A goldcrest, 9 cm from beak to tail. It faces +x and stands on the origin; `bird.set(x, y, z, yaw, { tilt, turn })` puts it somewhere. */
export function goldcrest(scene) {
  const group = new T.Group(), bodyPart = new T.Group(), headPart = new T.Group();
  const soft = paint({ roughness: 0.95 }), wet = paint({ roughness: 0.12 });
  const b = builder(soft), h = builder(soft), e = builder(wet);
  const olive = '#8d9a45', back = '#7c8a3e', pale = '#e6dfc4', wing = '#5d5f3a', bar = '#f6f2df';
  const puff = (one, tone, x, y, z, r, o) => one.add(new T.IcosahedronGeometry(r, 4), tone, x, y, z, o);
  puff(b, olive, -0.002, 0.036, 0, 0.0235, { scale: [1.16, 1, 0.98], rz: 0.32 }); // the round body
  puff(b, pale, 0.0065, 0.0315, 0, 0.0215, { scale: [1.0, 0.98, 0.93], rz: 0.3 }); // its belly
  puff(b, back, -0.012, 0.0385, 0, 0.0185, { scale: [1.2, 0.78, 0.85], rz: 0.35 });
  for (const s of [-1, 1]) { // folded wings with two pale bars
    puff(b, wing, -0.0125, 0.0345, s * 0.0195, 0.0165, { scale: [1.45, 0.72, 0.36], rz: 0.36 });
    puff(b, bar, -0.0035, 0.0385, s * 0.0222, 0.0052, { scale: [0.45, 1.35, 0.5], rz: 0.36 }); puff(b, bar, -0.0105, 0.0352, s * 0.0238, 0.005, { scale: [0.42, 1.3, 0.42], rz: 0.36 });
    b.box('#4a4b30', -0.0315, 0.0245, s * 0.0085, 0.026, 0.0032, 0.005, 0.0012, { rz: 0.42 });
    b.stick('#8a6a4a', [0.001, 0.016, s * 0.008], [0.004, 0.0, s * 0.009], 0.0011); for (const k of [-0.5, 0, 0.5]) b.stick('#8a6a4a', [0.004, 0.0006, s * 0.009], [0.0125, 0.0006, s * 0.009 + k * 0.007], 0.0009);
  }
  b.box('#55572f', -0.0335, 0.0245, 0, 0.03, 0.0035, 0.0125, 0.0015, { rz: 0.42 }); // the short tail
  // the head, on its own so it can turn: olive, a pale face, a big black eye, and the gold crest between two black lines
  puff(h, olive, 0, 0.0085, 0, 0.0172, { scale: [1, 0.96, 0.98] });
  puff(h, pale, 0.0045, 0.0045, 0, 0.0142, { scale: [0.98, 0.86, 1.0] });
  for (const s of [-1, 1]) { puff(h, '#f4efdc', 0.0068, 0.0098, s * 0.0118, 0.0062, { scale: [1, 1, 0.5] }); puff(e, '#120f0f', 0.0082, 0.0098, s * 0.0138, 0.0038); puff(e, '#ffffff', 0.0104, 0.0115, s * 0.0164, 0.0009); puff(h, '#26231d', -0.0005, 0.0212, s * 0.0052, 0.0052, { scale: [2.3, 0.62, 0.42], rz: -0.12 }); }
  puff(h, '#ffc61a', 0.0002, 0.0228, 0, 0.0058, { scale: [2.35, 0.72, 0.72], rz: -0.12 }); puff(h, '#ff8a1e', -0.005, 0.0243, 0, 0.0034, { scale: [2.1, 0.6, 0.6] });
  h.add(new T.ConeGeometry(0.0022, 0.0115, 10).rotateZ(-PI / 2), '#2b2622', 0.0215, 0.0072, 0);
  b.mesh('goldcrest', bodyPart); h.mesh('goldcrest head', headPart); e.mesh('goldcrest eyes', headPart);
  headPart.position.set(0.0135, 0.0535, 0);
  group.add(bodyPart, headPart);
  group.traverse(o => { o.frustumCulled = false; });
  group.visible = false;
  scene.add(group);
  return {
    group,
    set(x, y, z, yaw = 60, { tilt = 0, turn = 0, size = 1 } = {}) {
      group.visible = true;
      group.position.set(x, y, z); group.scale.setScalar(size);
      group.rotation.set(0, -yaw * PI / 180, tilt * PI / 180, 'YXZ');
      headPart.rotation.set(0, -turn * PI / 180, 0);
      return group;
    },
    hide() { group.visible = false; },
  };
}
