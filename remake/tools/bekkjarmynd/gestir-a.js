// Guests of lines 55-73 and 97-109: Grameðla's hatchling, a newborn child in its blanket and their little seesaw, what Grameðla eats, a
// giant's sandwich and the elephant who sits down on it, water that is splashed about, thirteen goldcrests and fourteen more plums.
// guests(film, { now, scene }) answers with things that can all hide(); main.js puts them in film.props.
import * as T from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { goldcrest } from './fugl.js';
import { plum, soft, thing } from './hlutir.js';
import { sea, SEA } from './land.js';
import { builder, hills, paint, pipe, ridges, roundBox, v3 } from './kit.js';

const { PI, sin, cos, max, min, abs, sqrt } = Math, rad = d => d * PI / 180;
const smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const chance = seed => { const s = sin(seed * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Grameðla newly hatched, 70 cm from nose to tail, on two legs: look(turn, look, tilt), tail(turn), walk(metres come, how fast 0 to 1). */
async function hatchling(scene) {
  const one = await soft(scene, 'ungi', { long: 0.7, ratio: 0.3, joints: [[0.03, 0.17, 0], [0.115, 0.19, 0, 0], [-0.05, 0.19, 0, 0], [0.035, 0.13, -0.055, 0], [0.035, 0.13, 0.055, 0]], weigh: (x, y, z) => {
    const head = smooth(0.06, 0.18, x + 0.6 * (y - 0.2)) * smooth(0.13, 0.18, y), tail = 1 - smooth(-0.21, -0.02, x), leg = (1 - head) * (1 - tail) * (1 - smooth(0.06, 0.135, y));
    return [max(0, 1 - head - tail - leg), head, tail, z < 0 ? leg : 0, z >= 0 ? leg : 0];
  } });
  return {
    ...one,
    look(turn = 0, look = 0, tilt = 0) { one.bend(1, tilt, -turn, look); }, tail(turn = 0, up = 0) { one.bend(2, 0, -turn, -up); },
    walk(far, fast = 1) { const a = far / 0.34 * 2 * PI; one.bend(3, 0, 0, 30 * sin(a) * fast); one.bend(4, 0, 0, -30 * sin(a) * fast); one.bones[0].position.copy(one.rest[0]).y += 0.012 * abs(sin(a)) * fast; one.bend(0, 4 * sin(a) * fast, 0, 0); },
  };
}

/** A newborn child wrapped in a blanket, 50 cm tall, its face (little sister's) towards +x; it stands on the origin like a small bundle. look(turn, look, tilt). */
async function newborn(scene) {
  const face = await soft(scene, 'litla-systir', { long: 0.6, straight: -16.7, aside: 0.022, ratio: 0.5, joints: [[0.19, 0.3, 0]], weigh: () => [1] });
  let skin = null; face.group.traverse(o => { if (o.isSkinnedMesh) skin = o; });
  const p = skin.geometry.attributes.position, all = skin.geometry.index.array, kept = [], isHead = i => { const x = p.getX(i), y = p.getY(i); return smooth(0.05, 0.13, x) * smooth(0.225, 0.29, y + 0.3 * (x - 0.12)) > 0.45 || (x > 0.215 && y > 0.17); };
  for (let i = 0; i < all.length; i += 3) if (isHead(all[i]) && isHead(all[i + 1]) && isHead(all[i + 2])) kept.push(all[i], all[i + 1], all[i + 2]);
  skin.geometry.setIndex(kept);
  const group = new T.Group(), head = new T.Group(); face.group.removeFromParent(); face.group.visible = true; face.group.position.set(-0.195, -0.315, 0); head.add(face.group); head.scale.setScalar(0.76); head.position.set(0.004, 0.408, 0); group.add(head);
  const cloth = '#fbe9b8', hem = '#f6d98a', dot = '#e8836b', b = builder(paint({ roughness: 0.95 }));
  // the hood, open round the face, its rolled hem, and the body, folded round and tucked in
  const wrinkle = (g, deep, turns) => { const q = g.attributes.position, v = v3(0, 0, 0); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const a = Math.atan2(v.z, v.x), k = 1 + deep * (ridges(a * 0.9 + v.y * turns + 4, v.y * 5 + a * 0.4, 3) - 0.35); q.setXYZ(i, v.x * k, v.y, v.z * k); } g.computeVertexNormals(); return g; };
  b.add(new T.SphereGeometry(0.108, 72, 44, 0, 2 * PI, 0.9, PI - 0.9).rotateZ(-PI / 2), cloth, -0.012, 0.41, 0, { scale: [1, 1.03, 0.98] });
  b.add(new T.TorusGeometry(0.0845, 0.0125, 12, 72).rotateY(PI / 2), hem, 0.055, 0.41, 0, { scale: [1, 1.03, 0.98] });
  const outline = [[0.001, 0], [0.045, 0.004], [0.07, 0.03], [0.088, 0.09], [0.1, 0.17], [0.102, 0.24], [0.09, 0.3], [0.07, 0.345], [0.04, 0.37]].map(([r, y]) => new T.Vector2(r, y));
  b.add(wrinkle(new T.LatheGeometry(new T.SplineCurve(outline).getPoints(60), 72), 0.16, 9), cloth);
  for (const [a0, y0, a1, y1] of [[-0.9, 0.33, 1.7, 0.06], [1.0, 0.31, -1.2, 0.14]]) { const line = Array.from({ length: 12 }, (_, i) => { const k = i / 11, a = a0 + (a1 - a0) * k, y = y0 + (y1 - y0) * k, r = 0.1 - 0.35 * abs(y - 0.2) ** 1.5; return [r * cos(a), y, r * sin(a)]; }); b.add(pipe(line, 0.0075, { steps: 40, sides: 10 }), hem); }
  for (let i = 0; i < 34; i++) { const a = -2.2 + 4.4 * chance(i), y = 0.05 + 0.26 * chance(i + 50), r = 0.0995 - 0.3 * abs(y - 0.2) ** 1.6; b.ball(dot, r * cos(a), y, r * sin(a), 0.0055, { ry: -a, scale: [0.45, 1, 1] }); }
  b.mesh('blanket', group);
  return { ...thing(scene, group), look(turn = 0, look = 0, tilt = 0) { head.rotation.set(rad(tilt), -rad(turn), rad(look), 'YZX'); group.updateMatrixWorld(true); } };
}

/** The smallest seesaw: 1.5 m long, its bearing 23 cm high. tilt(k): 1 is the left end (-x) down, -1 the right one; end(s, along) is a place on top of the plank. */
function tiny(scene) {
  const group = new T.Group(), plank = new T.Group(), wood = builder(paint({ roughness: 0.6 })), base = builder(paint({ roughness: 0.5 })), high = 0.23;
  wood.box('#f2b233', 0, 0.016, 0, 1.5, 0.03, 0.17, 0.012); for (const s of [-1, 1]) { wood.box('#e4484d', s * 0.6, 0.036, 0, 0.23, 0.014, 0.19, 0.007); wood.stick('#3f86c4', [s * 0.42, 0.03, 0], [s * 0.42, 0.15, 0], 0.011); wood.stick('#3f86c4', [s * 0.42, 0.15, -0.06], [s * 0.42, 0.15, 0.06], 0.012); }
  for (const s of [-1, 1]) for (const z of [-1, 1]) base.stick('#3f86c4', [s * 0.13, 0.01, z * 0.12], [0, high, z * 0.075], 0.015); base.stick('#2d6f9f', [0, high, -0.095], [0, high, 0.095], 0.019); for (const z of [-1, 1]) base.stick('#3f86c4', [-0.13, 0.012, z * 0.12], [0.13, 0.012, z * 0.12], 0.012);
  wood.mesh('plank', plank); plank.position.y = high; group.add(plank); base.mesh('bearing', group);
  const one = thing(scene, group), most = Math.asin((high - 0.02) / 0.75);
  return { ...one, tilt(k) { plank.rotation.z = most * k; group.updateMatrixWorld(true); return plank.rotation.z * 180 / PI; }, end: (s, up = 0.044, along = 0.6) => plank.localToWorld(v3(s * along, up, 0)) };
}

/** Meat on its bone, 24 cm long at size 1, lying along x with the bone's end towards -x. */
function ham(scene) {
  const group = new T.Group(), g = new T.SphereGeometry(1, 64, 44), p = g.attributes.position, tone = new Float32Array(p.count * 3), c = new T.Color(), m = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = hills(x * 2.1 + 5, z * 2 + y * 2.3, 3), fat = 1 - 0.55 * smooth(0.1, -1, x);
    p.setXYZ(i, 0.045 + x * 0.075, y * 0.062 * fat * (0.93 + 0.16 * n), z * 0.058 * fat * (0.93 + 0.16 * n));
    c.set('#b5563c').lerp(m.set('#8c3426'), smooth(0.4, 0.6, n)).lerp(m.set('#e9b08a'), smooth(0.35, 0.8, y + 0.4 * (n - 0.45)) * 0.55); tone.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(tone, 3)); g.computeVertexNormals();
  group.add(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 })));
  const b = builder(paint({ roughness: 0.55 })); b.stick('#fbf3df', [-0.1, 0, 0], [0.02, 0, 0], 0.0125, 0.016); for (const s of [-1, 1]) b.ball('#fbf3df', -0.106, 0, s * 0.0125, 0.0175); b.mesh('bone', group);
  return thing(scene, group);
}

/** A thigh bone as long as a father is tall (1.9 m), along z, its middle at the origin; two halves that a bite parts. `halves[i]` are groups in its own metres. */
function thighbone(scene) {
  const group = new T.Group(), halves = [-1, 1].map(s => {
    const half = new T.Group(), b = builder(paint({ roughness: 0.6 })), tone = '#f4e8cd', dark = '#c9a981';
    const line = [[0.105, 0.02], [0.098, 0.15], [0.1, 0.4], [0.118, 0.62], [0.15, 0.74], [0.16, 0.8]].map(([r, z]) => new T.Vector2(r, z));
    b.add(new T.LatheGeometry(new T.SplineCurve(line).getPoints(40), 40).rotateX(PI / 2 * s), tone, 0, 0, 0);
    for (const [x, y, r] of [[0.085, 0.02, 0.145], [-0.085, 0.0, 0.135], [0, -0.05, 0.12]]) b.ball(tone, x, y, s * 0.83, r, { scale: [1, 1.05, 0.9] });
    b.add(new T.CircleGeometry(0.1, 36).rotateY(s > 0 ? PI : 0), dark, 0, 0, s * 0.045); // the marrow
    for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI, r = 0.088, long = 0.05 + 0.13 * chance(i + s * 9); b.stick(i % 3 ? tone : '#e6d3ad', [r * cos(a), r * sin(a), s * 0.06], [r * 0.96 * cos(a + 0.05), r * 0.96 * sin(a + 0.05), s * (0.05 - long)], 0.026, 0.002); }
    b.mesh('half a bone', half); group.add(half); return half;
  });
  const one = thing(scene, group);
  return { ...one, halves, whole() { for (const h of halves) { h.position.set(0, 0, 0); h.rotation.set(0, 0, 0); } }, hide() { one.hide(); this.whole?.(); } };
}

/** A giant's sandwich, 2.1 m wide and 0.86 high: squash(k) flattens it (1 is a pancake). */
function sandwich(scene) {
  const group = new T.Group(), body = new T.Group(), b = builder(paint({ roughness: 0.85 })), wet = builder(paint({ roughness: 0.35 })), W = 2.1, crust = '#b9793a', crumb = '#f3ddb0';
  const slice = y => { b.box(crust, 0, y, 0, W, 0.24, W, 0.11); b.box(crumb, 0, y + 0.012, 0, W - 0.13, 0.238, W - 0.13, 0.09); b.box(crumb, 0, y - 0.012, 0, W - 0.13, 0.238, W - 0.13, 0.09); };
  slice(0.12); slice(0.74);
  // salad: a wavy leaf that hangs out all round
  const leaf = (y, tone, deep, seed) => { const g = new T.RingGeometry(0.2, 1, 120, 10).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), sq = min(1.32, 1 / max(abs(cos(a)), abs(sin(a)))), edge = smooth(0.72, 1, r); p.setXYZ(i, x * sq * (1.1 + 0.05 * sin(a * 9 + seed)), edge * (deep * sin(a * 26 + seed) + 0.03 * sin(a * 11 + seed * 2) - 0.05), z * sq * (1.1 + 0.05 * sin(a * 9 + seed))); } g.computeVertexNormals(); wet.add(g, tone, 0, y, 0); };
  leaf(0.3, '#7fb23a', 0.045, 1); leaf(0.565, '#93c247', 0.05, 4);
  wet.box('#ffc93c', 0, 0.34, 0, W + 0.1, 0.045, W + 0.1, 0.02, { ry: 0.06 }); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) wet.add(new T.ConeGeometry(0.24, 0.34, 4).rotateY(PI / 4), '#ffc93c', x * (W / 2 - 0.05), 0.24, z * (W / 2 - 0.05), { rx: PI, scale: [0.9, 1, 0.9] });
  wet.box('#ef8f8a', 0, 0.41, 0, W + 0.04, 0.07, W + 0.04, 0.03, { ry: -0.05 });
  for (const [x, z] of [[-0.62, 0.72], [0.1, 0.8], [0.76, 0.62], [0.74, -0.1], [-0.78, -0.04], [-0.6, -0.7], [0.12, -0.75], [0.7, -0.74]]) { wet.add(new T.CylinderGeometry(0.34, 0.34, 0.07, 36), '#d8382c', x, 0.49, z); wet.add(new T.CylinderGeometry(0.28, 0.28, 0.074, 36), '#ee6a52', x, 0.49, z); }
  b.mesh('bread', body); wet.mesh('filling', body); for (const o of body.children) o.material.side = T.DoubleSide; group.add(body);
  return { ...thing(scene, group), squash(k) { body.scale.set(1 + 0.2 * k, 1 - 0.8 * k, 1 + 0.2 * k); group.updateMatrixWorld(true); } };
}

/** The elephant, sitting, 2.4 m high; it looks towards +z when its yaw is 0. */
async function elephant(scene) {
  const { scene: file } = await new GLTFLoader().loadAsync(new URL('../../../qa/remake/bekkjarmynd/modul/fill.glb', import.meta.url).href);
  const box = new T.Box3().setFromObject(file, true), size = box.getSize(v3(0, 0, 0)), middle = box.getCenter(v3(0, 0, 0)), k = 2.4 / size.y, group = new T.Group(), inner = new T.Group();
  inner.add(file); inner.scale.setScalar(k); inner.position.set(-middle.x * k, -box.min.y * k, -middle.z * k); group.add(inner);
  group.traverse(o => { if (o.isMesh && o.material.map) o.material.map.anisotropy = 8; });
  const one = thing(scene, group);
  return { ...one, /** Sat on: `flat` 0 to 1 presses it down and out. */ sit(flat) { inner.scale.set(k * (1 + 0.13 * flat), k * (1 - 0.17 * flat), k * (1 + 0.13 * flat)); group.updateMatrixWorld(true); } };
}

/** Drops of water in the air: put(x, y, z, size, vx, vy, vz) one by one, or burst(…) a splash. */
function water(scene) {
  const N = 2600, mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: '#d5ecf7', roughness: 0.06, metalness: 0.05, envMapIntensity: 1.35, transparent: true, opacity: 0.82 }), N);
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.count = 0; mesh.visible = false; scene.add(mesh);
  const m = new T.Matrix4(), q = new T.Quaternion(), p = v3(0, 0, 0), s = v3(1, 1, 1), way = v3(0, 0, 0), UP = v3(0, 1, 0); let n = 0;
  const done = () => { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; };
  function put(x, y, z, size, vx = 0, vy = -1, vz = 0) {
    if (n >= N || size <= 0) return; const fast = Math.hypot(vx, vy, vz); way.set(vx, vy, vz); if (fast > 0.01) q.setFromUnitVectors(UP, way.multiplyScalar(1 / fast)); else q.identity();
    const long = 1 + min(1.7, fast * 0.2); s.set(size / sqrt(long), size * long, size / sqrt(long)); mesh.setMatrixAt(n++, m.compose(p.set(x, y, z), q, s)); done();
  }
  return {
    put,
    /**
     * A splash that begins at `at` in (x, z): `n` drops thrown up and out, `fast` metres a second; `wide` is how far from the middle they
     * start; `lean` [x, z] carries them to one side; they fall as things fall and are gone when they land.
     */
    burst(t, at, { x = 0, y = 0.02, z = 0, n: many = 300, fast = 5, up = 1, wide = 0.4, size = 0.03, lean = [0, 0], long = 0.16, seed = 0, floor = 0 } = {}) {
      for (let i = 0; i < many; i++) {
        const c = chance(i * 3.7 + seed), d = chance(i * 5.1 + seed + 1), e = chance(i * 7.9 + seed + 2), f = chance(i * 2.3 + seed + 3), born = at + long * f, k = t - born; if (k <= 0) continue;
        const a = c * 2 * PI, out = fast * (0.18 + 0.62 * d), vx = out * cos(a) + lean[0] * (0.5 + e), vz = out * sin(a) + lean[1] * (0.5 + e), vy = fast * up * (0.35 + 0.85 * e) * (1 - 0.35 * d);
        const py = y + vy * k - 4.9 * k * k; if (py < floor) continue;
        put(x + wide * cos(a) * (0.3 + 0.7 * d) + vx * k, py, z + wide * sin(a) * (0.3 + 0.7 * d) + vz * k, size * (0.35 + 1.1 * chance(i * 9.1 + seed) ** 2) * min(1, k * 14), vx, vy - 9.8 * k, vz);
      }
    },
    hide() { n = 0; mesh.count = 0; mesh.visible = false; },
  };
}

/** Water over a whole landscape, its surface at `y`: rise(y, t). */
function lake(scene) {
  const group = new T.Group(), waves = sea(group); group.visible = false; group.position.z = 60; scene.add(group);
  return { rise(y, t = 0) { group.position.y = y - SEA; group.visible = true; waves(t); }, hide() { group.visible = false; } };
}

export async function guests(film, { now, scene }) {
  const { bird } = film.props, [ungi, baby, fill] = await Promise.all([hatchling(scene), newborn(now), elephant(now)]);
  const birds = []; for (let i = 0; i < 13; i++) birds.push(await goldcrest(scene, bird));
  const plums = Array.from({ length: 15 }, () => plum(now));
  return {
    hatchling: { ...ungi, hide() { ungi.begin(); } }, newborn: baby, tiny: tiny(now), ham: ham(scene), thighbone: thighbone(scene), sandwich: sandwich(now), elephant: fill, water: water(scene), lake: lake(scene),
    flock: { birds, hide() { for (const one of birds) one.hide(); } }, plums: { all: plums, hide() { for (const one of plums) one.hide(); } },
  };
}
export { roundBox };
