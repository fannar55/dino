// The small things of the later parts (a school desk, Egill's lunch box and its plum, Kambeðla's brain, the school's open door, a trombone,
// the way the air goes through Slóeðla's crest), the two who came without bones,
// dad and the little sister, and the camera's X-ray: a ball inside which a friend's skin is seen through.
import * as T from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { simplify } from '../../engine/simplify.js';
import { builder, hills, paint, painted, ridges, v3 } from './kit.js';

const { PI, sin, cos, max, min, abs } = Math, rad = d => d * PI / 180;
const smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** A thing that is put somewhere and put away: `place` as the friends' pose (metres, degrees, yaw 0 faces +x). */
export function thing(scene, group) {
  group.visible = false; group.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); scene.add(group);
  return {
    group,
    place(x, y, z, { yaw = 0, pitch = 0, roll = 0, size = 1 } = {}) { group.visible = true; group.matrixAutoUpdate = true; group.position.set(x, y, z); group.rotation.set(rad(roll), -rad(yaw), rad(pitch), 'YZX'); group.scale.setScalar(size); group.updateMatrixWorld(true); return group; },
    /** Held: laid by a world matrix (a hand's, a head's). */
    hold(matrix) { group.visible = true; group.matrixAutoUpdate = false; group.matrix.copy(matrix); group.updateMatrixWorld(true); return group; },
    hide() { group.visible = false; },
  };
}

/** The last boards of the bicycle shed's back wall: with them in, nobody sees who walks behind it. */
export function boards(scene) {
  const group = new T.Group(), b = builder(paint({ roughness: 0.75 })); for (let i = 9; i < 11; i++) b.box(i % 2 ? '#d7a86d' : '#cf9d60', 17.5, 0.3 + i * 0.19, -15.66, 8.6, 0.15, 0.04, 0.012);
  b.mesh('last boards', group); return thing(scene, group);
}

/** A school desk: 0.70 m wide, 0.50 deep, 0.76 high, the child's side towards +z, with an open book and a pencil on it. */
export function desk(scene) {
  const group = new T.Group(), wood = builder(paint({ roughness: 0.55 })), steel = builder(paint({ roughness: 0.35, metalness: 0.25 })), w = 0.7, d = 0.5, h = 0.76;
  wood.box('#e3b46d', 0, h - 0.014, 0, w, 0.028, d, 0.012); wood.box('#c98f4a', 0, h - 0.034, 0, w - 0.02, 0.014, d - 0.02, 0.005);
  for (const s of [-1, 1]) {
    steel.stick('#3f86c4', [s * 0.3, h - 0.04, -0.19], [s * 0.3, 0.02, -0.19], 0.016); steel.stick('#3f86c4', [s * 0.3, h - 0.04, 0.19], [s * 0.3, 0.02, 0.19], 0.016);
    steel.stick('#3f86c4', [s * 0.3, 0.12, -0.19], [s * 0.3, 0.12, 0.19], 0.012); for (const z of [-0.19, 0.19]) steel.can('#2c3440', s * 0.3, 0, z, 0.022, 0.02, 0.03);
  }
  steel.box('#59a0d8', 0, h - 0.13, 0.0, 0.56, 0.012, 0.36, 0.004); steel.box('#59a0d8', 0, h - 0.085, -0.175, 0.56, 0.09, 0.012, 0.004); steel.stick('#3f86c4', [-0.3, 0.12, -0.19], [0.3, 0.12, -0.19], 0.012);
  for (const s of [-1, 1]) { wood.box('#fffdf4', -0.06 + s * 0.085, h + 0.008, 0.02, 0.165, 0.012, 0.22, 0.004, { rz: s * -0.06 }); for (let k = 0; k < 5; k++) wood.box('#8fa3b8', -0.06 + s * 0.085, h + 0.0155, -0.05 + k * 0.034, 0.115, 0.002, 0.006, 0.001, { rz: s * -0.06 }); }
  wood.box('#d8413f', -0.06, h + 0.003, 0.02, 0.36, 0.005, 0.24, 0.002);
  wood.stick('#f2b233', [0.17, h + 0.008, -0.1], [0.26, h + 0.008, 0.06], 0.0075); wood.stick('#f7dcb0', [0.26, h + 0.008, 0.06], [0.269, h + 0.008, 0.076], 0.0075, 0.001);
  wood.mesh('desk', group); steel.mesh('desk legs', group);
  return thing(scene, group);
}

/** Egill's lunch box: a base and a lid that opens (0 to 1); in it a slice of bread, two carrots and room for a plum. Its lock faces +x. */
export function lunchbox(scene) {
  const group = new T.Group(), lid = new T.Group(), b = builder(paint({ roughness: 0.42 })), c = builder(paint({ roughness: 0.42 })), W = 0.2, D = 0.15, H = 0.062;
  const red = '#e4484d', deep = '#bb3238';
  b.box(red, 0, 0.007, 0, D, 0.014, W, 0.006); for (const s of [-1, 1]) { b.box(red, s * (D / 2 - 0.005), H / 2, 0, 0.01, H, W, 0.005); b.box(red, 0, H / 2, s * (W / 2 - 0.005), D, H, 0.01, 0.005); }
  b.box('#fff3dc', 0, 0.018, 0, D - 0.02, 0.006, W - 0.02, 0.002); b.box(deep, D / 2 + 0.002, H - 0.012, 0, 0.008, 0.02, 0.035, 0.003);
  b.box('#e7c48d', -0.014, 0.038, -0.05, 0.085, 0.024, 0.075, 0.009, { ry: 0.12 }); b.box('#7da23c', -0.014, 0.0385, -0.05, 0.09, 0.006, 0.08, 0.003, { ry: 0.12 }); b.box('#e7c48d', -0.014, 0.05, -0.05, 0.085, 0.012, 0.075, 0.006, { ry: 0.12 });
  for (const [x, z, a] of [[-0.02, 0.012, 0.08], [0.002, 0.022, -0.05]]) b.stick('#f08a2a', [x - 0.045, 0.036, z + a * 0.1], [x + 0.045, 0.036, z - a * 0.1], 0.0085, 0.006);
  b.mesh('lunch box', group);
  c.box(red, D / 2, 0.012, 0, D, 0.012, W, 0.006); for (const s of [-1, 1]) { c.box(red, D / 2, 0.004, s * (W / 2 - 0.005), D, 0.02, 0.01, 0.004); c.box(red, D / 2 + s * (D / 2 - 0.005), 0.004, 0, 0.01, 0.02, W, 0.004); }
  c.add(new T.CylinderGeometry(0.036, 0.036, 0.003, 32), '#ffd23e', D / 2, 0.019, 0); // a sun on its lid
  for (let i = 0; i < 10; i++) c.box('#ffd23e', D / 2 + cos(i * PI / 5) * 0.05, 0.019, sin(i * PI / 5) * 0.05, 0.014, 0.003, 0.006, 0.001, { ry: -i * PI / 5 });
  lid.position.set(-D / 2, H, 0); c.mesh('lid', lid); group.add(lid);
  const one = thing(scene, group);
  return { ...one, open(k) { lid.rotation.z = rad(112 * k); group.updateMatrixWorld(true); }, /** Where the plum lies in it, in its own metres. */ plum: v3(0.012, 0.047, 0.062) };
}

/** A plum: 5.6 cm long with its bloom, a crease and a stalk; its middle at the origin. */
export function plum(scene) {
  const group = new T.Group(), g = new T.SphereGeometry(0.026, 64, 44), p = g.attributes.position, tone = new Float32Array(p.count * 3), c = new T.Color(), m = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.026, y = p.getY(i) / 0.026, z = p.getZ(i) / 0.026, a = Math.atan2(z, x), crease = Math.exp(-((a / 0.22) ** 2)) * max(0, 1 - y * y) ** 0.5;
    const r = 0.026 * (1 - 0.075 * crease - 0.12 * Math.exp(-(((y - 1) / 0.16) ** 2)));
    p.setXYZ(i, x * r, y * r * 1.08, z * r);
    c.set('#5b2468').lerp(m.set('#8e2f63'), smooth(0.42, 0.66, hills(a * 1.3 + 4, y * 1.6, 3))).lerp(m.set('#a99cd0'), 0.34 * smooth(0.44, 0.7, hills(x * 2.6 + 9, z * 2.6 + y * 2, 4)));
    tone.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(tone, 3)); g.computeVertexNormals();
  group.add(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMapIntensity: 1.1 })));
  const b = builder(paint()); b.stick('#6a4a2a', [0, 0.024, 0], [0.004, 0.038, 0.001], 0.0014, 0.0011); b.mesh('stalk', group);
  return thing(scene, group);
}

/** A small brain, as long as the plum: two halves with folds, the front towards +x. It glows a little, for it is seen in an X-ray. */
export function brain(scene) {
  const group = new T.Group(), g = new T.SphereGeometry(0.026, 128, 96), p = g.attributes.position, tone = new Float32Array(p.count * 3), c = new T.Color(), m = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.026, y = p.getY(i) / 0.026, z = p.getZ(i) / 0.026, fold = ridges(x * 1.5 + 3 * hills(y * 2 + 5, z * 2, 2) + 7, y * 1.7 + 2.4 * hills(x * 2, z * 2 + 3, 2), 2), split = Math.exp(-((z / 0.12) ** 2)) * smooth(-0.35, 0.1, y);
    const r = 0.026 * (0.93 + 0.17 * fold - 0.26 * split);
    p.setXYZ(i, x * r * 1.12, y * r * 0.88, z * r * 0.98);
    c.set('#c9576f').lerp(m.set('#ffb3bd'), smooth(0.1, 0.55, fold)).lerp(m.set('#a63f5a'), 0.7 * split); tone.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(tone, 3)); g.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: '#ff7f98', emissiveIntensity: 0.55 });
  const mesh = new T.Mesh(g, material); group.add(mesh);
  const b = builder(material); b.stick('#d97c8f', [-0.018, -0.012, 0], [-0.055, -0.03, 0], 0.0062, 0.004); b.mesh('stem', group);
  group.traverse(o => { o.renderOrder = 5; }); material.depthFunc = T.AlwaysDepth; // seen through the skull in front of it
  return { ...thing(scene, group), light(k) { material.emissiveIntensity = 0.3 + 0.7 * k; } };
}

/** The school's door standing open: a corridor with coats on its hooks, drawn where the closed doors are, and two leaves that swing out (0 to 1). */
export function doorway(scene) {
  const group = new T.Group(), W = 2.5, H = 2.56, leaves = [], coats = ['#e4484d', '#f2b233', '#3f9fd8', '#58ab4c', '#9a62c4', '#ef7f3a', '#ef7fb0'];
  const inside = painted(700, 716, (g, w, h) => {
    const far = [0.36 * w, 0.33 * h, 0.64 * w, 0.66 * h], quad = (tone, ...p) => { g.fillStyle = tone; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
    quad('#f4ead2', [0, 0], [w, 0], [far[2], far[1]], [far[0], far[1]]); quad('#b98f60', [0, h], [w, h], [far[2], far[3]], [far[0], far[3]]);
    for (const s of [0, 1]) {
      const X = u => (s ? w - u * (w - far[2]) : u * far[0]), Y = (u, v) => (far[1] + v * (far[3] - far[1])) * u + v * h * (1 - u);
      quad('#ecdcb8', [X(0), Y(0, 0)], [X(1), Y(1, 0)], [X(1), Y(1, 1)], [X(0), Y(0, 1)]); quad('#6fb0ae', [X(0), Y(0, 0.55)], [X(1), Y(1, 0.55)], [X(1), Y(1, 1)], [X(0), Y(0, 1)]); quad('#fffaf0', [X(0), Y(0, 0.53)], [X(1), Y(1, 0.53)], [X(1), Y(1, 0.56)], [X(0), Y(0, 0.56)]);
      for (let i = 0; i < 6; i++) { const u = 0.12 + 0.78 * (i / 5) ** 0.7, wide = 0.1 * (1 - 0.72 * u); quad(coats[(i * 3 + s * 2) % 7], [X(u), Y(u, 0.4)], [X(u + wide), Y(u + wide, 0.41)], [X(u + wide * 1.15), Y(u + wide * 1.15, 0.7)], [X(u - wide * 0.1), Y(u - wide * 0.1, 0.72)]); }
    }
    quad('#f0c65a', [far[0], far[1]], [far[2], far[1]], [far[2], far[3]], [far[0], far[3]]); quad('#2d6f9f', [0.45 * w, 0.42 * h], [0.55 * w, 0.42 * h], [0.55 * w, far[3]], [0.45 * w, far[3]]);
    for (const [v, r] of [[0.07, 74], [0.2, 40], [0.28, 22]]) { const glow = g.createRadialGradient(w / 2, v * h, 4, w / 2, v * h, r * 2.4); glow.addColorStop(0, 'rgba(255,252,232,.95)'); glow.addColorStop(1, 'rgba(255,250,225,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h * 0.5); quad('#fffdf2', [w / 2 - r, v * h], [w / 2 + r, v * h], [w / 2 + r * 0.8, v * h + r * 0.16], [w / 2 - r * 0.8, v * h + r * 0.16]); }
    const shade = g.createLinearGradient(0, 0, 0, h); shade.addColorStop(0, 'rgba(40,36,60,.34)'); shade.addColorStop(0.5, 'rgba(40,36,60,.2)'); shade.addColorStop(1, 'rgba(40,36,60,.42)'); g.fillStyle = shade; g.fillRect(0, 0, w, h);
  });
  const back = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshStandardMaterial({ map: inside, roughness: 1, emissive: '#ffffff', emissiveMap: inside, emissiveIntensity: 0.3 })); back.position.set(0, 0.18 + H / 2, 0); group.add(back);
  const b = builder(paint({ roughness: 0.6 })), glass = builder(paint({ roughness: 0.06, metalness: 0.62, envMapIntensity: 1.5 }));
  for (const s of [-1, 1]) {
    const leaf = new T.Group(), mid = -s * W / 4; b.box('#2d6f9f', mid, H / 2, 0, W / 2 - 0.015, H, 0.06, 0.02); for (const q of [-1, 1]) { glass.plain('#54758f', mid, 1.52, q * 0.031, 0.72, 1.5, 0.012); b.stick('#f2e8cf', [-s * (W / 2 - 0.14), 0.87, q * 0.09], [-s * (W / 2 - 0.14), 1.57, q * 0.09], 0.028); }
    b.mesh('leaf', leaf); glass.mesh('leaf glass', leaf); leaf.position.set(s * W / 2, 0.18, 0.045); group.add(leaf); leaves.push([leaf, s]);
  }
  const one = thing(scene, group); back.castShadow = false;
  return { ...one, open(k) { for (const [leaf, s] of leaves) leaf.rotation.y = s * rad(104 * k); group.updateMatrixWorld(true); } };
}

/**
 * A trombone for a child: the mouthpiece at the origin, the slide ahead (+x) with its bend at the far end, the bell beside the left cheek.
 * `slide(k)` puts the slide k metres out; `line()` is the way of the air through it, points in the world.
 */
export function trombone(scene) {
  const brass = paint({ roughness: 0.24, metalness: 0.82, envMapIntensity: 1.7 }), group = new T.Group(), outer = new T.Group(), b = builder(brass), o = builder(brass), gold = '#eab53c', pale = '#f3ead2', L = 0.6, GAP = 0.1, SIDE = -0.215, BACK = -0.36, r = 0.0125; let out = 0;
  const arc = (x, y, z, R, from, to, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = rad(from + (to - from) * i / n); return [x + R * cos(a), y + R * sin(a), z]; });
  const tube = (into, tone, points, radius) => into.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => v3(...p)), false, 'centripetal'), points.length * 5, radius, 12), tone);
  b.can('#f6f2e6', 0, 0, 0, 0.011, 0.011, 0.001); b.stick(pale, [0.0, 0, 0], [0.02, 0, 0], 0.019, 0.017); b.stick(pale, [0.02, 0, 0], [0.07, 0, 0], 0.012, 0.009); b.stick(gold, [0.06, 0, 0], [L * 0.62, 0, 0], r * 0.82); b.stick(gold, [-0.02, -GAP, 0], [L * 0.62, -GAP, 0], r * 0.82);
  for (const x of [0.09, 0.15]) b.stick(gold, [x, 0, 0], [x, -GAP, 0], 0.008); // where the left hand holds
  // from the slide back past the cheek, round behind the head and forward to the bell
  const REAR = [[-0.02, -GAP, 0], [-0.06, -GAP, 0.35 * SIDE], [-0.12, -GAP - 0.01, 0.85 * SIDE], [-0.2, -GAP - 0.015, SIDE], [BACK + 0.02, -GAP - 0.015, SIDE]], TURN = arc(BACK, -GAP + 0.045, SIDE, 0.06, 270, 90), FORE = [[BACK + 0.04, -GAP + 0.105, SIDE], [-0.1, -GAP + 0.105, SIDE], [0.36, -GAP + 0.105, SIDE]];
  tube(b, gold, [...REAR, ...TURN, FORE[0]], r); for (const x of [-0.27]) b.stick(gold, [x, -GAP - 0.015, SIDE], [x, -GAP + 0.105, SIDE], 0.008);
  const flare = []; for (let i = 0; i <= 30; i++) { const u = i / 30; flare.push(new T.Vector2(0.0125 + 0.012 * u + 0.082 * u ** 7, u * 0.72)); } for (let i = 30; i >= 0; i--) { const u = i / 30; flare.push(new T.Vector2(max(0.004, 0.0085 + 0.012 * u + 0.08 * u ** 7), u * 0.72 + 0.002)); }
  b.add(new T.LatheGeometry(flare, 36).rotateZ(-PI / 2), gold, FORE[0][0], FORE[0][1], SIDE); b.add(new T.TorusGeometry(0.1065, 0.005, 8, 40).rotateY(PI / 2), pale, FORE[0][0] + 0.72, FORE[0][1], SIDE);
  b.mesh('trombone', group);
  o.stick(gold, [0.17, 0, 0], [L, 0, 0], r); o.stick(gold, [0.17, -GAP, 0], [L, -GAP, 0], r); tube(o, gold, [[L - 0.02, 0, 0], ...arc(L, -GAP / 2, 0, GAP / 2, 90, -90), [L - 0.02, -GAP, 0]], r); o.stick(gold, [0.21, 0, 0], [0.21, -GAP, 0], 0.009); for (const y of [0, -GAP]) o.stick(pale, [0.165, y, 0], [0.19, y, 0], r * 1.25);
  o.ball(pale, L + GAP / 2 + 0.012, -GAP / 2, 0, 0.012); o.mesh('slide', outer); group.add(outer);
  const one = thing(scene, group), world = p => group.localToWorld(v3(...p));
  return {
    ...one, slide(k) { out = k; outer.position.x = k; group.updateMatrixWorld(true); }, /** Where its hands go: the left at the mouthpiece, the right on the slide. */ grips: () => ({ left: world([0.12, -GAP / 2, 0]), right: world([0.21 + out, -GAP / 2, 0]) }),
    line: () => [[0, 0, 0], [0.2, 0, 0], [L * 0.5 + out * 0.5, 0, 0], [L + out, 0, 0], ...arc(L + out, -GAP / 2, 0, GAP / 2, 90, -90, 8).slice(1), [L * 0.5 + out * 0.5, -GAP, 0], [0.1, -GAP, 0], ...REAR, ...TURN.slice(1), ...FORE, [0.42, -GAP + 0.105, SIDE], [0.62, -GAP + 0.1, SIDE]].map(world),
  };
}

/**
 * A way that cannot be seen from outside, drawn over whoever has it. `draw(points, { to, r, tone, alpha })`: a hollow tube along the points as
 * far as `to` (0 to 1); `run(points, us, { size, tone, alpha })`: lights at the places `us` along them, each [u, size, angle, metres off the middle].
 */
export function airway(scene) {
  const over = { transparent: true, depthTest: false, depthWrite: false }, group = new T.Group(); group.visible = false; scene.add(group);
  const skins = [0, 1].map(n => { const m = new T.ShaderMaterial({ ...over, uniforms: { tone: { value: new T.Color() }, alpha: { value: 1 }, core: { value: 0.34 }, to: { value: 1 } }, vertexShader: 'varying vec3 vN, vV; varying float vU; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; vU = uv.x; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 tone; uniform float alpha, core, to; varying vec3 vN, vV; varying float vU; void main() { if (vU > to) discard; float edge = 1. - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(tone, vec3(1.), .35 * edge), alpha * (core + (1. - core) * edge * edge)); }' }), mesh = new T.Mesh(new T.BufferGeometry(), m); mesh.renderOrder = 6 + n; mesh.frustumCulled = false; mesh.visible = false; group.add(mesh); return mesh; });
  const N = 420, lights = [0, 1].map(n => { const m = new T.InstancedMesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ ...over, opacity: n ? 1 : 0.2 }), N); m.renderOrder = 8 + n; m.frustumCulled = false; m.count = 0; group.add(m); return m; });
  const at = new T.Matrix4(), q = new T.Quaternion(), s = v3(1, 1, 1), c = new T.Color(), X = v3(1, 0, 0); let used = 0, count = 0;
  const curve = points => new T.CatmullRomCurve3(points, false, 'centripetal');
  return {
    draw(points, { to = 1, r = 0.07, tone = '#ff9fb4', alpha = 0.6, core = 0.34 } = {}) { const m = skins[used++ % 2]; group.visible = m.visible = true; m.geometry.dispose(); m.geometry = new T.TubeGeometry(curve(points), 150, r, 14); m.material.uniforms.tone.value.set(tone); m.material.uniforms.alpha.value = alpha; m.material.uniforms.core.value = core; m.material.uniforms.to.value = to; },
    run(points, us, { size = 0.03, tone = '#eaf7ff', long = 1.7 } = {}) {
      const way = curve(points); way.arcLengthDivisions = 400; group.visible = true;
      for (const [u, k, a = 0, off = 0] of us) { if (u <= 0 || u >= 1 || k <= 0 || count >= N) continue; const p = way.getPointAt(u), t = way.getTangentAt(u); if (off) { const e = v3(0, 0, 1).cross(t).normalize(); p.addScaledVector(e, off * cos(a)).addScaledVector(e.cross(t), off * sin(a)); } q.setFromUnitVectors(X, t); lights.forEach((m, n) => { const w = size * (n ? 1 : 2.3) * k; m.setMatrixAt(count, at.compose(p, q, s.set(w * long, w, w))); m.setColorAt(count, c.set(tone)); }); count++; }
      for (const m of lights) { m.count = count; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    },
    /** How far along the way its n-th point is (0 to 1). */
    share(points, n) { const way = curve(points); way.arcLengthDivisions = 400; const l = way.getLengths(400), u = n / (points.length - 1); return l[Math.round(u * 400)] / l[400]; },
    hide() { group.visible = false; used = count = 0; for (const m of skins) m.visible = false; for (const m of lights) m.count = 0; },
  };
}

// ---- those who came without bones ---------------------------------------------------------------------------------------------------------------
/**
 * A model of one mesh without bones, given soft ones by place. `joints`: [x, y, z, parent] in metres; `weigh(x, y, z)`: the share of each
 * joint in a vertex there. It stands on the origin and faces +x, `tall` or `long` metres; one that was modelled askew is turned `straight`
 * (degrees about y) and moved `aside` first. Files: qa/remake/bekkjarmynd/modul (as fugl.js).
 */
export async function soft(scene, name, { tall, long, joints, weigh, ratio = 0.35, straight = 0, aside = 0 }) {
  const { scene: file } = await new GLTFLoader().loadAsync(new URL(`../../../qa/remake/bekkjarmynd/modul/${name}.glb`, import.meta.url).href);
  let source = null; file.updateMatrixWorld(true); file.traverse(o => { if (o.isMesh) source ??= o; });
  const g = source.geometry, n = g.attributes.position.count, v = new T.Vector3(), turn = new T.Matrix3().getNormalMatrix(source.matrixWorld), box = new T.Box3().setFromObject(file, true), middle = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
  const upright = new T.Matrix4().makeRotationY(rad(straight)), scale = tall ? tall / size.y : long / size.x, P = new Float32Array(n * 3), N = new Float32Array(n * 3), J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(source.matrixWorld).sub(middle); v.y += middle.y - box.min.y; v.multiplyScalar(scale).applyMatrix4(upright); v.z += aside; v.toArray(P, i * 3);
    v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(turn).normalize().applyMatrix4(upright).toArray(N, i * 3);
    const share = weigh(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).map((w, j) => [w, j]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = share.reduce((s, [w]) => s + w, 0) || 1;
    share.forEach(([w, j], k) => { J[i * 4 + k] = j; W[i * 4 + k] = w / sum; });
  }
  const [thin] = simplify(P, g.index.array, { levels: [{ ratio, maxError: 0.002 }] }), geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(P, 3)); geometry.setAttribute('normal', new T.BufferAttribute(N, 3)); geometry.setAttribute('uv', g.attributes.uv.clone());
  geometry.setAttribute('skinIndex', new T.BufferAttribute(J, 4)); geometry.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); geometry.setIndex(new T.BufferAttribute(new Uint32Array(thin.corners), 1));
  const bones = joints.map(() => new T.Bone()), rest = joints.map(([x, y, z, up]) => (up === undefined ? v3(x, y, z) : v3(x, y, z).sub(v3(...joints[up].slice(0, 3)))));
  joints.forEach(([, , , up], i) => { bones[i].position.copy(rest[i]); if (up !== undefined) bones[up].add(bones[i]); });
  const map = source.material.map; map.anisotropy = 8;
  const mesh = new T.SkinnedMesh(geometry, new T.MeshStandardMaterial({ map, roughness: 0.75, envMapIntensity: 0.8 })), group = new T.Group();
  joints.forEach(([, , , up], i) => { if (up === undefined) group.add(bones[i]); }); group.add(mesh); group.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones), new T.Matrix4());
  return { ...thing(scene, group), bones, rest, size: size.multiplyScalar(scale).toArray(), /** Turns a joint: roll about x, turn about y, lift about z, degrees. */ bend(i, x = 0, y = 0, z = 0) { bones[i].rotation.set(rad(x), rad(y), rad(z), 'YZX'); }, settle() { group.updateMatrixWorld(true); }, begin() { bones.forEach((b, i) => { b.rotation.set(0, 0, 0); b.position.copy(rest[i]); }); group.visible = false; } };
}

/** Dad, 1.85 m: his arms can be laid to his sides or lifted (`arms` in degrees out from where the model holds them, + is up), his head turned. */
export async function dad(scene) {
  const S = [0, 1.36, 0.2], one = await soft(scene, 'pabbi', { tall: 1.85, joints: [[0, 0.95, 0], [S[0], S[1], -S[2], 0], [S[0], S[1], S[2], 0], [0, 1.5, 0, 0]], weigh: (x, y, z) => {
    // the arm: outside the gap between sleeve and body (measured), and how far down from the shoulder
    const side = abs(z), rim = 0.235 + 0.62 * (1.1 - y), pit = smooth(1.08, 1.2, y), along = -0.891 * (y - 1.4) + 0.453 * (side - 0.2), arm = smooth(-0.02 - 0.05 * pit, 0.02 + 0.05 * pit, side - rim) * smooth(-0.02, 0.12, along), head = smooth(1.5, 1.6, y) * (1 - smooth(0.16, 0.2, side));
    return [max(0, 1 - arm - head), z < 0 ? arm : 0, z >= 0 ? arm : 0, head * (1 - arm)];
  } });
  return { ...one, arms(left, right = left) { one.bend(1, left); one.bend(2, -right); }, head(turn = 0, look = 0, tilt = 0) { one.bend(3, tilt, -turn, look); } };
}

/**
 * The little sister, 60 cm from her toes to her nose, on all fours: `crawl(far)` moves her limbs for the metres she has come. A hand or
 * a knee that is down stays where it is on the ground while the rest of her goes by.
 */
export async function sister(scene) {
  const one = await soft(scene, 'litla-systir', { long: 0.6, straight: -16.7, aside: 0.022, joints: [[0, 0.24, 0], [0.15, 0.2, -0.09, 0], [0.15, 0.2, 0.09, 0], [-0.07, 0.16, -0.08, 0], [-0.07, 0.16, 0.08, 0], [0.12, 0.29, 0, 0]], weigh: (x, y, z) => {
    const side = abs(z), head = max(smooth(0.05, 0.13, x) * smooth(0.225, 0.29, y + 0.3 * (x - 0.12)), smooth(0.205, 0.23, x) * smooth(0.15, 0.18, y));
    const arm = smooth(0.1, 0.145, x + 0.12 * (y - 0.1)) * smooth(0.012, 0.04, side) * min(1, max(0, (0.215 - y) / 0.19)) * (1 - head), leg = (1 - smooth(0.04, 0.09, x)) * smooth(0, 0.03, side) * min(1, max(0, (0.2 - y) / 0.15));
    return [max(0, 1 - arm - leg - head), z < 0 ? arm : 0, z >= 0 ? arm : 0, z < 0 ? leg : 0, z >= 0 ? leg : 0, head];
  } });
  const STEP = 0.25, DOWN = 0.6, reach = STEP * DOWN / 2;
  /** Where a limb is in its step, `k` 0 to 1: how far ahead of its place and how high. */
  const limb = k => { const p = ((k % 1) + 1) % 1; if (p < DOWN) return [reach * (1 - 2 * p / DOWN), 0]; const q = (p - DOWN) / (1 - DOWN); return [reach * (2 * q * q * (3 - 2 * q) - 1), 0.035 * sin(q * PI)]; };
  return {
    ...one,
    /** On the way: `far` metres come, `fast` 0 to 1, where she looks (degrees). */
    crawl(far, fast, { turn = 0, look = 0, tilt = 0 } = {}) {
      const a = far / STEP; [[1, 0], [2, 0.5], [3, 0.55], [4, 0.05]].forEach(([i, off]) => { const [x, y] = limb(a + off); one.bones[i].position.copy(one.rest[i]); one.bones[i].position.x += x * fast; one.bones[i].position.y += y * fast; });
      one.bones[0].position.copy(one.rest[0]).y += 0.006 * sin(a * 4 * PI) * fast; one.bend(5, tilt - 4 * sin(a * 2 * PI) * fast, -turn, look);
      one.settle();
    },
  };
}

// ---- the X-ray ---------------------------------------------------------------------------------------------------------------------------------------
/**
 * Lets a friend's skin be seen through inside a ball. The picture is the average of several samples (stage.js), so a skin that drops
 * another share of its points in each of them is clear glass in the average, and what is behind it needs no sorting.
 */
export function xray(root) {
  const see = { ball: { value: new T.Vector4(0, 0, 0, 0) }, k: { value: 0 }, seed: { value: 0 }, tone: { value: new T.Color('#b9d2ff') }, inside: { value: new T.Color('#4a3aa0') } }, skins = []; let count = 0;
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const m = o.material, before = m.onBeforeCompile, key = m.customProgramCacheKey(); skins.push([m, m.side]);
    m.customProgramCacheKey = () => `${key} gegnsæ`;
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer);
      Object.assign(shader.uniforms, { uBall: see.ball, uSee: see.k, uSeed: see.seed, uGlass: see.tone, uInside: see.inside });
      shader.vertexShader = 'varying vec3 vSeen;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vSeen = (modelMatrix * vec4(transformed, 1.)).xyz;');
      shader.fragmentShader = `varying vec3 vSeen; uniform vec4 uBall; uniform float uSee, uSeed; uniform vec3 uGlass, uInside;
        float seeHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\n` + shader.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float inBall = uBall.w > 0. ? uSee * (1. - smoothstep(.8, 1., distance(vSeen, uBall.xyz) / uBall.w)) : 0.;
          float glassEdge = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.7);
          if (gl_FrontFacing && fract(seeHash(vec3(gl_FragCoord.xy, 3.)) + uSeed) > 1. - inBall * (1.02 - .8 * glassEdge)) discard;`)
        .replace('#include <opaque_fragment>', `outgoingLight = gl_FrontFacing ? mix(outgoingLight, uGlass * (.62 + .8 * glassEdge) + .16 * outgoingLight, inBall * .94) : uInside * (.55 + .75 * smoothstep(1., .1, distance(vSeen, uBall.xyz) / uBall.w));\n#include <opaque_fragment>`);
    };
    m.needsUpdate = true;
  });
  return { /** The ball's middle, its radius (metres) and how clear the skin is in it (0 to 1). */ look(at, r, k) { see.ball.value.set(at.x, at.y, at.z, r); see.k.value = k; for (const [m] of skins) if (m.side !== T.DoubleSide) { m.side = T.DoubleSide; m.needsUpdate = true; } see.seed.value = (count = (count + 1) % 997) * 0.61803399 % 1; }, off() { see.k.value = 0; see.ball.value.w = 0; for (const [m, side] of skins) if (m.side !== side) { m.side = side; m.needsUpdate = true; } } };
}
