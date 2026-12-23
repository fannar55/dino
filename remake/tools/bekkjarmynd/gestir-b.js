// Guests of lines 74-95 and the last photograph: the blue whale, and Þórseðla's giant cousin.
import * as T from 'three';
import { createCast } from '../../chapters/ferdin-cast.js';
import { simplify } from '../../engine/simplify.js';
import { topAt } from './gamli.js';
import { lunchbox, soft, thing } from './hlutir.js';
import { builder, hills, paint, painted, slab, v3 } from './kit.js';
import { act } from './senur/leikur.js';

const { max, min, sin, cos, abs, PI } = Math, rad = d => d * PI / 180;
const smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The blue whale, 25 m, its nose towards +x and its belly on the origin. `sway(k)`: the tail's beat, -1 to 1 (up is +); `lift`: the flukes held up, degrees. */
async function blueWhale(scene) {
  // the spine from the shoulders to the flukes, each joint in the next one's hands
  const one = await soft(scene, 'steypireydur', { long: 25, straight: 180, ratio: 0.5, joints: [[3, 3.2, 0], [-2.5, 3.4, 0, 0], [-6, 3.8, 0, 1], [-9, 4.2, 0, 2], [-11, 4.5, 0, 3]], weigh: x => {
    const at = [3, -2.5, -6, -9, -11], out = [0, 0, 0, 0, 0]; if (x >= at[0]) return [1, 0, 0, 0, 0];
    for (let i = 0; i < 4; i++) if (x < at[i] && x >= at[i + 1]) { const k = smooth(0, 1, (at[i] - x) / (at[i] - at[i + 1])); out[i] = 1 - k; out[i + 1] = k; return out; }
    return [0, 0, 0, 0, 1];
  } });
  one.group.traverse(o => { if (o.isMesh) { o.material.roughness = 0.38; o.material.envMapIntensity = 1.15; } });
  // foam along her sides where she cuts the water, and a wake behind her: 34 by 13 m, on the water, her nose at +x
  const W = 1024, D = 384, data = new Uint8Array(W * D * 4);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const x = (i / W - 0.5) * 34 - 3, z = (j / D - 0.5) * 13, half = 1.75 * max(0, 1 - (abs(x - 1.5) / 10.5) ** 2.6) ** 0.5, off = abs(z) - half, n = hills(x * 0.9 + 30, z * 1.6 + 5, 4), fine = hills(x * 3.1, z * 4.4 + 9, 3);
    const side = x > -9.5 && x < 11 ? Math.exp(-((off / (0.24 + 0.035 * (11 - x))) ** 2)) * smooth(-9.4, -3, x) : 0, wake = x < 2 ? smooth(4, -6, -x - 4) * Math.exp(-((z / (1.2 + 0.14 * (2 - x))) ** 2)) * smooth(-19.5, -9, x) * 0.62 : 0;
    const k = min(1, max(0, (side + wake) * 1.25 - 0.5)) * smooth(0.42, 0.66, n * 0.6 + fine * 0.4 + 0.13 * side); data.set([255, 255, 255, 190 * k], (j * W + i) * 4);
  }
  const map = new T.DataTexture(data, W, D); map.colorSpace = T.SRGBColorSpace; map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true;
  const foam = new T.Mesh(new T.PlaneGeometry(34, 13).rotateX(-PI / 2), new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); foam.visible = false; foam.renderOrder = 2; scene.add(foam);
  return { ...one, foam(x, y, z, k = 1, size = 1) { foam.visible = k > 0.01; foam.position.set(x - 3 * size, y, z); foam.scale.set(size, 1, size); foam.material.opacity = k; }, hide() { one.begin(); foam.visible = false; }, /** The tail: `k` -1 to 1 for its beat, `lift` degrees up all along it. */ sway(k, lift = 0) { [0, 2, 4, 6, 7].forEach((share, i) => one.bend(i, 0, 0, i ? -share * k - lift * [0, 0.16, 0.24, 0.3, 0.3][i] : 0)); one.settle(); } };
}

/** Argentinosaurus: Þórseðla's own shape at 35 m in another colour. pose() as the friends', always at her true size. */
function giant(film, scene) {
  const { friends } = film, cast = createCast({ actors: new Map([['thorsedla', friends.world.actors.get('thorsedla')]]) }, scene), h = friends.heights.thorsedla * 1.6;
  const root = cast.pose('thorsedla', { h }); let skin = null;
  root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.isSkinnedMesh && o.material.name !== 'eyelids') skin ??= o.material; } });
  const before = skin.onBeforeCompile, key = skin.customProgramCacheKey(), only = { value: new T.Vector4(0, 0, 0, 0) }, cut = { value: new T.Vector2(0, 0) }, meshes = []; root.traverse(o => { if (o.isMesh) meshes.push(o); });
  // what throws the shadow when only the leg is seen
  const pillar = new T.Mesh(new T.CylinderGeometry(1.0, 0.95, 12, 24), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pillar.castShadow = true; pillar.visible = false; scene.add(pillar);
  skin.customProgramCacheKey = () => `${key} frænka`;
  skin.onBeforeCompile = (shader, renderer) => {
    before.call(skin, shader, renderer); shader.uniforms.uOnly = only; shader.uniforms.uCut = cut;
    shader.vertexShader = 'varying vec3 vOnly;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vOnly = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = 'varying vec3 vOnly; uniform vec4 uOnly; uniform vec2 uCut;\n' + shader.fragmentShader.replace('void main() {', `void main() {
      float cutAt = 0., overSole = vOnly.y - uCut.y;
      if (uOnly.z > 0.) { vec2 to = uOnly.xy - cameraPosition.xz, p = vOnly.xz - cameraPosition.xz; float far_ = length(to); to /= far_; float ahead = dot(p, to);
        cutAt = ((p.y * to.x - p.x * to.y) / ahead * far_ - uCut.x) / mix(uOnly.z + .9, uOnly.z, smoothstep(.9, 1.7, overSole)); if (abs(cutAt) > 1. || abs(ahead - far_) > uOnly.w) discard; }`).replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 was = pow(max(diffuseColor.rgb, vec3(0.)), vec3(1. / 2.2)); float g = dot(was, vec3(.3, .59, .11)), warm = clamp((was.r - was.b) * 1.35, 0., 1.);
        vec3 deep = vec3(.075, .036, .021), mid = vec3(.255, .125, .070), pale = vec3(.72, .53, .33);
        vec3 hers = mix(mix(deep, mid, smoothstep(.12, .62, g)), pale, smoothstep(.66, .95, g) * (1. - .55 * warm)); diffuseColor.rgb = mix(diffuseColor.rgb, hers, smoothstep(.02, .10, g)); if (uOnly.z > 0.) diffuseColor.rgb *= 1. - .6 * smoothstep(.5, 1., abs(cutAt)) * smoothstep(1.9, 3., overSole); }`);
  };
  skin.needsUpdate = true; root.visible = false;
  const whole = () => { only.value.set(0, 0, 0, 0); pillar.visible = false; for (const m of meshes) m.castShadow = true; };
  return { root, h, scale: 1.6, /** Nothing of her but one leg: what is within `wide` metres beside (x, z) as the camera sees it (its middle `off` to the right) and `deep` before or behind it. `y`: how high its sole is. */ leg(x, z, wide, deep, y = 0, off = 0) { only.value.set(x, z, wide, deep); cut.value.set(off, y); for (const m of meshes) m.castShadow = false; pillar.visible = true; pillar.position.set(x, y + 6, z); }, pose: o => cast.pose('thorsedla', { rim: 0, clip: 'idle', time: 0, ...o, h }), point: k => cast.point('thorsedla', k), hide() { cast.begin(); root.visible = false; whole(); } };
}

// ---- 74: the classroom on the second floor ----------------------------------------------------------------------------------------------------------------
/**
 * A corner of a classroom, open towards the viewer and upwards: the wall with the window stands at x = 0 and looks out along +x, the
 * floor is y = 0, the window from z -0.35 to 1.95 and y 0.86 to 2.71 (as wide as Þórseðla's head needs). A desk with papers stands in it.
 */
function classroom(scene) {
  const group = new T.Group(), b = builder(paint({ roughness: 0.85 })), g = builder(paint({ roughness: 0.45 })), W = [-0.35, 1.95], H = [0.86, 2.71], wall = '#f4e3b8', low = '#4fa39b', white = '#fdf8ea';
  const side = (z0, z1, y0, y1, tone) => b.plain(tone, 0.09, (y0 + y1) / 2, (z0 + z1) / 2, 0.18, y1 - y0, z1 - z0);
  side(-4.4, W[0], 0.86, 3.5, wall); side(W[1], 4.4, 0.86, 3.5, wall); side(W[0], W[1], H[1], 3.5, wall); side(-4.4, 4.4, 0, 0.86, low); b.box(white, -0.015, 0.86, 0, 0.05, 0.05, 8.8, 0.012); b.box(white, -0.02, 0.07, 0, 0.05, 0.14, 8.8, 0.012);
  // the window's frame, its sill and the two casements that stand open outwards
  for (const z of W) g.box(white, 0.05, (H[0] + H[1]) / 2, z, 0.26, H[1] - H[0] + 0.12, 0.09, 0.015); g.box(white, 0.05, H[1], (W[0] + W[1]) / 2, 0.26, 0.09, W[1] - W[0] + 0.1, 0.015); g.box(white, -0.06, H[0] + 0.005, (W[0] + W[1]) / 2, 0.42, 0.05, W[1] - W[0] + 0.3, 0.015);
  for (const [z, s] of [[W[0], -1], [W[1], 1]]) { const deep = 0.52; for (const y of [H[0] + 0.07, H[1] - 0.07]) g.box(white, 0.18 + deep / 2, y, z + s * 0.1, deep, 0.07, 0.05, 0.012); for (const x of [0.2, 0.18 + deep - 0.03]) g.box(white, x, (H[0] + H[1]) / 2, z + s * 0.1, 0.06, H[1] - H[0] - 0.08, 0.05, 0.012); }
  // the floor, of boards
  for (let i = 0; i < 26; i++) b.box(['#c99257', '#d19c61', '#c58c50', '#cd975b'][i % 4], -3.2, -0.03, -4.3 + i * 0.34, 6.4, 0.06, 0.335, 0.008);
  // a shelf with books by the wall, a pot plant on the sill
  const books = ['#d8413f', '#3f86c4', '#f0b32f', '#3f9a63', '#7f52b8', '#e9782f', '#2c9aa0', '#e2659a'];
  for (const y of [0.32, 0.98, 1.64]) { b.box('#b9793f', -0.2, y, -2.95, 0.34, 0.035, 1.5, 0.008); let z = -3.62, i = Math.round(y * 10); while (z < -2.3) { const wide = 0.035 + 0.03 * abs(sin(i * 7.3)), tall = 0.24 + 0.12 * abs(sin(i * 3.1)); b.box(books[i++ % 8], -0.2, y + 0.02 + tall / 2, z + wide / 2, 0.22, tall, wide - 0.004, 0.006); z += wide; if (i % 9 === 0) z += 0.12; } }
  for (const z of [-3.7, -2.2]) b.box('#a86a33', -0.2, 1.0, z, 0.36, 2.0, 0.04, 0.01); b.box('#a86a33', -0.2, 2.0, -2.95, 0.36, 0.04, 1.54, 0.01);
  g.can('#d9713f', -0.12, H[0] + 0.03, 1.72, 0.075, 0.1, 0.16); for (let i = 0; i < 11; i++) { const a = i * 2.4, up = 0.16 + 0.12 * abs(sin(i * 5.1)); g.stick('#3f9a4b', [-0.12, H[0] + 0.18, 1.72], [-0.12 + cos(a) * 0.13, H[0] + 0.2 + up, 1.72 + sin(a) * 0.13], 0.012, 0.004); }
  // the teacher's desk
  b.box('#dba35c', -1.8, 0.745, 0.42, 0.72, 0.035, 1.6, 0.012); b.box('#c48a45', -1.8, 0.665, 0.42, 0.62, 0.13, 1.46, 0.01); for (const [x, z] of [[-2.08, -0.28], [-1.52, -0.28], [-2.08, 1.12], [-1.52, 1.12]]) b.box('#b57c3b', x, 0.31, z, 0.07, 0.62, 0.07, 0.012);
  for (const [i, x, z, a] of [[0, -1.78, 0.62, 0.2], [1, -1.75, 0.65, -0.1], [2, -1.8, 0.6, 0.05]]) b.box(['#fffdf6', '#fdf4dc', '#ffffff'][i], x, 0.766 + i * 0.006, z, 0.3, 0.005, 0.22, 0.002, { ry: a }); g.stick('#d8413f', [-1.86, 0.788, 0.56], [-1.7, 0.788, 0.66], 0.006);
  g.can('#3f86c4', -1.62, 0.762, 0.98, 0.04, 0.045, 0.11); ['#f0b32f', '#d8413f', '#3f9a63', '#7f52b8'].forEach((tone, i) => g.stick(tone, [-1.62 + 0.012 * cos(i * 1.7), 0.8, 0.98 + 0.012 * sin(i * 1.7)], [-1.62 + 0.045 * cos(i * 1.7), 0.965 + 0.012 * i, 0.98 + 0.045 * sin(i * 1.7)], 0.0055));
  g.ball('#d9322f', -1.98, 0.81, 0.9, 0.046); g.stick('#5a3b22', [-1.98, 0.85, 0.9], [-1.975, 0.875, 0.905], 0.003);
  b.mesh('classroom', group); g.mesh('classroom, painted', group);
  // the alphabet over the window and three drawings beside it
  const sign = (map, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.9 })); m.rotation.y = -PI / 2; m.position.set(-0.012, y, z); m.receiveShadow = true; group.add(m); };
  sign(painted(2048, 176, (c, w, h) => { const A = [...'AÁBDÐEÉFGHIÍJKLMNOÓPRSTUÚVXYÝÞÆÖ'], s = w / A.length; A.forEach((l, i) => { c.fillStyle = ['#d8413f', '#f0b32f', '#3f9a63', '#3f86c4', '#7f52b8', '#e9782f'][i % 6]; c.fillRect(i * s + 2, 2, s - 4, h - 4); c.fillStyle = '#fff'; c.font = '700 60px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(l, (i + 0.5) * s, h * 0.66); }); }), 3.02, 0.6, 5.4, 0.3);
  const paper = draw => painted(320, 400, (c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round'; draw(c, w, h); });
  sign(paper(c => { c.fillStyle = '#f0b32f'; c.beginPath(); c.arc(160, 150, 62, 0, 7); c.fill(); c.strokeStyle = '#f0b32f'; c.lineWidth = 14; for (let i = 0; i < 10; i++) { const a = i * PI / 5; c.beginPath(); c.moveTo(160 + 82 * cos(a), 150 + 82 * sin(a)); c.lineTo(160 + 116 * cos(a), 150 + 116 * sin(a)); c.stroke(); } c.fillStyle = '#62b04f'; c.fillRect(0, 310, 320, 90); }), 2.25, -0.95, 0.4, 0.5);
  sign(paper(c => { c.strokeStyle = '#3f86c4'; c.lineWidth = 16; c.strokeRect(70, 190, 180, 150); c.strokeStyle = '#d8413f'; c.beginPath(); c.moveTo(50, 195); c.lineTo(160, 90); c.lineTo(270, 195); c.closePath(); c.stroke(); c.strokeStyle = '#7f52b8'; c.strokeRect(138, 260, 44, 80); }), 2.18, -1.45, 0.4, 0.5);
  sign(paper(c => { c.fillStyle = '#58a84f'; c.beginPath(); c.ellipse(170, 230, 90, 56, 0, 0, 7); c.fill(); c.lineWidth = 34; c.strokeStyle = '#58a84f'; c.beginPath(); c.moveTo(110, 215); c.quadraticCurveTo(70, 170, 78, 105); c.stroke(); c.beginPath(); c.moveTo(250, 235); c.lineTo(300, 280); c.stroke(); for (const x of [125, 215]) { c.beginPath(); c.moveTo(x, 270); c.lineTo(x, 325); c.stroke(); } c.fillStyle = '#222'; c.beginPath(); c.arc(74, 100, 6, 0, 7); c.fill(); }), 2.3, -1.95, 0.4, 0.5);
  return thing(scene, group);
}

/** The teacher: the man's model with grey hair, glasses and a red jumper, with elbows. `arm(right, up, out, elbow)` in degrees: swung forward, out from the side, bent. */
async function teacher(scene) {
  const S = [0, 1.36, 0.2], ALONG = [-0.891, 0.453], at = d => [0, S[1] + ALONG[0] * d, S[2] - (-ALONG[1]) * d], el = at(0.3);
  const one = await soft(scene, 'pabbi', { tall: 1.85, joints: [[0, 0.95, 0], [0, S[1], -S[2], 0], [0, S[1], S[2], 0], [0, 1.5, 0, 0], [el[0], el[1], -el[2], 1], [el[0], el[1], el[2], 2]], weigh: (x, y, z) => {
    const side = abs(z), rim = 0.235 + 0.62 * (1.1 - y), pit = smooth(1.08, 1.2, y), along = -0.891 * (y - 1.4) + 0.453 * (side - 0.2), arm = smooth(-0.02 - 0.05 * pit, 0.02 + 0.05 * pit, side - rim) * smooth(-0.02, 0.12, along), head = smooth(1.5, 1.6, y) * (1 - smooth(0.16, 0.2, side)), low = smooth(0.24, 0.36, along);
    return [max(0, 1 - arm - head), z < 0 ? arm * (1 - low) : 0, z >= 0 ? arm * (1 - low) : 0, head * (1 - arm), z < 0 ? arm * low : 0, z >= 0 ? arm * low : 0];
  } });
  one.group.traverse(o => { if (!o.isMesh) return; const m = o.material; m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 was = pow(max(diffuseColor.rgb, vec3(0.)), vec3(1. / 2.2)); float g = dot(was, vec3(.3, .59, .11)), top = max(was.r, max(was.g, was.b)), low = min(was.r, min(was.g, was.b)), sat = (top - low) / max(top, .01);
        float wool = (1. - smoothstep(.10, .19, sat)) * smoothstep(.80, .84, vRest.y) * (1. - smoothstep(1.52, 1.58, vRest.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.40, .035, .055) * (g / .40), vec3(.86, .82, .74) * (g / .72), smoothstep(.50, .66, g)), wool);
        float hair = smoothstep(1.50, 1.56, vRest.y) * max(smoothstep(.565, .62, sat), (1. - smoothstep(.36, .43, g)) * smoothstep(.3, .4, sat)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .62, .64) * pow(g / .5, 1.7), hair); }`);
  }; m.customProgramCacheKey = () => 'kennari'; });
  const glasses = new T.Group(), steel = new T.MeshStandardMaterial({ color: '#26303c', roughness: 0.35, metalness: 0.4 }); for (const s of [-1, 1]) { const ring = new T.Mesh(new T.TorusGeometry(0.036, 0.0042, 10, 32), steel); ring.rotation.y = PI / 2; ring.position.set(0.152, 0.185, s * 0.043); glasses.add(ring); const arm = new T.Mesh(new T.CylinderGeometry(0.0032, 0.0032, 0.14, 8), steel); arm.rotation.z = PI / 2; arm.position.set(0.085, 0.188, s * 0.088); glasses.add(arm); }
  const bridge = new T.Mesh(new T.CylinderGeometry(0.0035, 0.0035, 0.022, 8), steel); bridge.rotation.x = PI / 2; bridge.position.set(0.156, 0.19, 0); glasses.add(bridge); one.bones[3].add(glasses);
  const wrist = v3(0, ALONG[0] * 0.36, ALONG[1] * 0.36);
  return { ...one, glasses, head(turn = 0, look = 0, tilt = 0) { one.bend(3, tilt, -turn, look); }, arm(right, up = 0, out = 0, elbow = 0, twist = 0) { const s = right ? 1 : -1; one.bend(right ? 2 : 1, s * (27 - out), 0, up); one.bend(right ? 5 : 4, 0, s * twist, elbow); }, /** Where a hand is, in the world (after settle). */ hand(right) { return one.bones[right ? 5 : 4].localToWorld(v3(wrist.x, wrist.y, (right ? 1 : -1) * wrist.z)); } };
}

/** A coffee pot of blue enamel; its handle's middle is the origin, the spout towards +x. `spout`: the tip, in its own metres. */
function coffeePot(scene) {
  const group = new T.Group(), b = builder(paint({ roughness: 0.3, metalness: 0.1 })), x = 0.115, blue = '#2f6fb0';
  b.can(blue, x, -0.13, 0, 0.082, 0.062, 0.2); b.can('#1f2b3a', x, -0.135, 0, 0.084, 0.084, 0.012); b.can('#1f2b3a', x, 0.066, 0, 0.064, 0.064, 0.008); b.can(blue, x, 0.072, 0, 0.06, 0.02, 0.024); b.ball('#1f2b3a', x, 0.105, 0, 0.014);
  b.stick(blue, [x + 0.055, -0.05, 0], [x + 0.135, 0.045, 0], 0.024, 0.014); b.stick('#1f2b3a', [x + 0.133, 0.043, 0], [x + 0.14, 0.052, 0], 0.0145, 0.0145);
  const points = [[x - 0.05, 0.05, 0], [x - 0.115, 0.06, 0], [x - 0.13, 0, 0], [x - 0.115, -0.06, 0], [x - 0.068, -0.075, 0]]; for (let i = 0; i < 4; i++) b.stick('#1f2b3a', points[i], points[i + 1], 0.011);
  for (let i = 0; i < 40; i++) { const a = i * 2.39996, y = -0.12 + 0.18 * ((i * 0.618) % 1), r = 0.0815 - (y + 0.13) * 0.1; b.ball('#f3f6f8', x + r * cos(a), y, r * sin(a), 0.0028); }
  b.mesh('coffee pot', group); return { ...thing(scene, group), spout: v3(x + 0.142, 0.053, 0) };
}

/** A big mug on the desk with coffee in it, what runs over, and the stream from the pot. */
function mug(scene) {
  const group = new T.Group(), R = 0.056, HIGH = 0.125, shell = new T.LatheGeometry([[0, 0.004], [R - 0.012, 0.004], [R - 0.004, 0.01], [R, 0.03], [R, HIGH - 0.003], [R - 0.0025, HIGH], [R - 0.005, HIGH - 0.003], [R - 0.005, 0.03], [R - 0.01, 0.012], [0, 0.012]].map(([a, b]) => new T.Vector2(a, b)), 48);
  const white = new T.MeshStandardMaterial({ color: '#fbf6ea', roughness: 0.3 }), brown = new T.MeshStandardMaterial({ color: '#3a1d0c', roughness: 0.12, envMapIntensity: 1.4 }), cup = new T.Mesh(shell, white); white.side = T.DoubleSide; group.add(cup);
  const ear = new T.Mesh(new T.TorusGeometry(0.03, 0.0075, 12, 28, PI * 1.15), white); ear.rotation.set(0, PI / 2, 0); ear.position.set(0, 0.066, R + 0.002); ear.rotation.z = -PI * 0.575; group.add(ear);
  const band = new T.Mesh(new T.CylinderGeometry(R + 0.0006, R + 0.0006, 0.028, 48, 1, true), new T.MeshStandardMaterial({ color: '#d8413f', roughness: 0.35 })); band.position.y = 0.066; group.add(band);
  const top = new T.Mesh(new T.CircleGeometry(R - 0.004, 40), brown); top.rotation.x = -PI / 2; group.add(top);
  const runs = new T.Group(); group.add(runs); const drops = []; for (let i = 0; i < 9; i++) { const a = i * 0.72 + 0.3 * sin(i * 5), d = new T.Mesh(new T.CapsuleGeometry(0.0085 + 0.004 * abs(sin(i * 3.3)), 1, 6, 12), brown); d.userData = { a, late: 0.12 * i % 0.55, wide: 0.6 }; runs.add(d); drops.push(d); }
  const lip = new T.Mesh(new T.TorusGeometry(R - 0.002, 0.0055, 10, 48), brown); lip.rotation.x = PI / 2; lip.position.y = HIGH; group.add(lip);
  const pool = new T.Group(); group.add(pool); const spots = []; for (let i = 0; i < 12; i++) { const a = i * 2.39996, d = new T.Mesh(new T.SphereGeometry(1, 28, 10), brown); d.userData = { x: cos(a) * 0.1 * Math.sqrt(i / 12), z: sin(a) * 0.13 * Math.sqrt(i / 12), r: 0.075 + 0.035 * abs(sin(i * 4.1)), late: i / 16 }; pool.add(d); spots.push(d); }
  const stream = new T.Mesh(new T.CylinderGeometry(0.0062, 0.0048, 1, 14), brown); stream.castShadow = true; stream.visible = false; scene.add(stream); stream.frustumCulled = false;
  const one = thing(scene, group);
  return { ...one, top: HIGH, hide() { one.hide(); stream.visible = false; },
    /** `k` 0 to 1: how full. `over` (seconds): how long it has run over. */
    fill(k, over = 0) {
      top.position.y = 0.016 + (HIGH - 0.016 + (over > 0 ? 0.002 : -0.002)) * k; const r = (R - 0.005) / (R - 0.004); top.scale.setScalar(r); lip.visible = over > 0; lip.scale.setScalar(over > 0 ? 1 : 0.9);
      for (const d of drops) { const { a, late } = d.userData, long = HIGH * smooth(late, late + 0.45, over); d.visible = long > 0.004; d.scale.set(1, max(0.001, long), 0.55); d.rotation.y = -a + PI / 2; d.position.set((R + 0.001) * cos(a), HIGH - long / 2, (R + 0.001) * sin(a)); }
      for (const d of spots) { const { x, z, r: wide, late } = d.userData, s = wide * smooth(0.35 + late, 1.9 + late * 1.6, over); d.visible = s > 0.002; d.position.set(x, 0.0005, z); d.scale.set(s, 0.0045, s * 1.15); }
    },
    /** The stream, from a point down to the coffee (world). */
    pour(from, k) { const low = group.localToWorld(v3(0, top.position.y, 0)); stream.visible = k > 0.01; const y0 = low.y, y1 = from.y; stream.position.set(from.x, (y0 + y1) / 2, from.z); stream.scale.set(k, max(0.001, y1 - y0), k); stream.updateMatrixWorld(true); },
  };
}

// ---- 82 to 84: a giant's seesaw and seven hundred children -----------------------------------------------------------------------------------------------
/**
 * The seesaw of a giant: a tray of 13 by 13 m for the children (x -18.5 to -5.5 from the pivot), one of 8 by 5.8 m for Þórseðla (7.5 to
 * 15.5), the plank between them on a blue stand, its top 2.2 m over the ground when it is level. `tilt(k)`: degrees, + is his end up.
 */
export const SEAT = { high: 2.2, left: [-18.5, -5.5], right: [7.5, 15.5], wide: 6.5, narrow: 2.9 };
function giantSeesaw(scene) {
  const group = new T.Group(), plank = new T.Group(), b = builder(paint({ roughness: 0.62 })), g = builder(paint({ roughness: 0.4 })), s = builder(paint({ roughness: 0.45 })), { high, left, right, wide, narrow } = SEAT;
  const deck = (x0, x1, z, step = 0.5) => { for (let x = x0, i = 0; x < x1 - 0.01; x += step, i++) b.box(['#e2b063', '#d9a452', '#e6b86f', '#d69f4c'][i % 4], x + step / 2, -0.09, 0, step - 0.015, 0.18, z * 2, 0.02); };
  deck(...left, wide); deck(...right, narrow); deck(left[1], right[0], 1.3);
  const rim = (x0, x1, z) => { for (const k of [-1, 1]) g.box('#d8413f', (x0 + x1) / 2, -0.12, k * (z + 0.09), x1 - x0 + 0.36, 0.34, 0.18, 0.05); for (const x of [x0 - 0.09, x1 + 0.09]) g.box('#d8413f', x, -0.12, 0, 0.18, 0.34, z * 2, 0.05); };
  rim(...left, wide); rim(...right, narrow); for (const k of [-1, 1]) g.box('#d8413f', 1, -0.12, k * 1.39, 13, 0.34, 0.18, 0.05);
  for (const z of [-4.2, 0, 4.2]) g.box('#b93432', -12, -0.29, z, 13, 0.22, 0.5, 0.05); g.box('#b93432', 0, -0.31, 0, 30, 0.26, 1.5, 0.06);
  for (const [x, tall, half] of [[-6.2, 1.15, 0.9]]) { for (const k of [-1, 1]) g.stick('#f0b32f', [x, 0, k * half], [x, tall, k * half], 0.09); g.stick('#f0b32f', [x, tall, -half - 0.35], [x, tall, half + 0.35], 0.1); for (const k of [-1, 1]) g.ball('#3f86c4', x, tall, k * (half + 0.38), 0.15); }
  b.mesh('seesaw deck', plank); g.mesh('seesaw rim', plank); plank.position.y = high; group.add(plank);
  for (const z of [-0.95, 0.95]) s.add(slab([[-2.1, 0], [2.1, 0], [0.32, high - 0.42], [-0.32, high - 0.42]], 0.5, 0.08), '#2f6fb0', 0, 0, z); s.box('#24507f', 0, 0.06, 0, 4.8, 0.12, 3.2, 0.05); s.stick('#f0b32f', [0, high - 0.42, -1.6], [0, high - 0.42, 1.6], 0.2);
  s.mesh('seesaw stand', group);
  const one = thing(scene, group), p = new T.Vector3();
  return { ...one, tilt(k) { plank.rotation.z = rad(k); group.updateMatrixWorld(true); }, /** A place on the deck, in the world. */ at: (x, y = 0, z = 0) => plank.localToWorld(p.set(x, y, z)).toArray() };
}

/**
 * A crowd made of the class: thirteen of the children in a few fixed poses (eight of a run, then standing, both arms up, a wave, a fist),
 * with thinner skins, drawn many at a time. begin(), then add(who, pose, x, y, z, yaw, size) for each, then done(). Made when first asked for.
 */
function crowd(film, scene) {
  const WHO = [0, 2, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16], RUN = 8, both = o => ({ right: o, left: o });
  const POSES = [...Array.from({ length: RUN }, (_, k) => ({ clip: 'walk', time: k / RUN * 0.8, pitch: -7 })), { clip: 'idle', time: 0.4, relax: 1 }, { clip: 'idle', time: 1.1, relax: 1, hands: both({ up: 0.96 }) }, { clip: 'idle', time: 2.0, relax: 1, hands: { right: { up: 0.94, open: 1 } } }, { clip: 'idle', time: 1.6, relax: 1, hands: { left: { pump: 0.95 } } }];
  let sets = null;
  const make = () => {
    const { pupils } = film, v = new T.Vector3();
    sets = WHO.map(i => {
      const stand = o => { const { relax = 0, hands = null, ...rest } = o, root = pupils.pose(i, { x: 0, z: 0, yaw: 0, cap: false, tall: 1, ...rest }); act(root, { relax, hands }); return root; };
      let body = null; stand(POSES[8]).traverse(o => { if (o.isSkinnedMesh && o.material.name !== 'eyelids') body ??= o; });
      const g = body.geometry, P = g.attributes.position, [thin] = simplify(P.array, g.index.array, { levels: [{ ratio: 0.09, maxError: 1 }], skin: { indices: g.attributes.skinIndex.array, weights: g.attributes.skinWeight.array } });
      const place = new Map(), index = []; for (const c of thin.corners) { if (!place.has(c)) place.set(c, place.size); index.push(place.get(c)); }
      const from = [...place.keys()], n = from.length, rest = new Float32Array(n * 3), uv = new Float32Array(n * 2), weld = new Map(), same = new Uint32Array(n);
      from.forEach((c, k) => { rest.set([P.getX(c), P.getY(c), P.getZ(c)], k * 3); uv.set([g.attributes.uv.getX(c), g.attributes.uv.getY(c)], k * 2); const key = `${P.getX(c)} ${P.getY(c)} ${P.getZ(c)}`; if (!weld.has(key)) weld.set(key, k); same[k] = weld.get(key); });
      const own = body.material, material = own.clone(); material.onBeforeCompile = (shader, renderer) => { own.onBeforeCompile(shader, renderer); shader.vertexShader = 'attribute vec3 rest;\n' + shader.vertexShader.replace('vDye = position;', 'vDye = rest;'); }; material.customProgramCacheKey = () => `${own.customProgramCacheKey()} margir`;
      return POSES.map(pose => {
        stand(pose); const at = new Float32Array(n * 3), normal = new Float32Array(n * 3), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
        from.forEach((k, m) => { body.getVertexPosition(k, v).applyMatrix4(body.matrixWorld).toArray(at, m * 3); });
        for (let k = 0; k < index.length; k += 3) { a.fromArray(at, index[k] * 3); b.fromArray(at, index[k + 1] * 3).sub(a); c.fromArray(at, index[k + 2] * 3).sub(a); b.cross(c); for (let j = 0; j < 3; j++) { const m = same[index[k + j]] * 3; normal[m] += b.x; normal[m + 1] += b.y; normal[m + 2] += b.z; } }
        for (let m = 0; m < n; m++) { v.fromArray(normal, same[m] * 3).normalize(); if (same[m] === m) v.toArray(normal, m * 3); } for (let m = 0; m < n; m++) if (same[m] !== m) normal.set(normal.subarray(same[m] * 3, same[m] * 3 + 3), m * 3);
        const one = new T.BufferGeometry(); one.setAttribute('position', new T.BufferAttribute(at, 3)); one.setAttribute('normal', new T.BufferAttribute(normal, 3)); one.setAttribute('uv', new T.BufferAttribute(uv, 2)); one.setAttribute('rest', new T.BufferAttribute(rest, 3)); one.setIndex(index);
        const mesh = new T.InstancedMesh(one, material, 220); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; scene.add(mesh); return mesh;
      });
    });
    for (const i of WHO) { const root = pupils.pose(i, { x: 0, z: 0, cap: false }); root.visible = false; }
    console.log('crowd', sets.map(s => s[0].geometry.index.count / 3).join(' '));
  };
  const hide = () => { if (sets) for (const set of sets) for (const m of set) { m.count = 0; m.visible = false; } };
  return {
    RUN, STAND: 8, UP: 9, WAVE: 10, FIST: 11, kinds: WHO.length, hide,
    begin() { if (!sets) make(); hide(); },
    add(who, pose, x, y, z, yaw, size = 1) { const m = sets[who % WHO.length][pose], c = cos(rad(yaw)) * size, s = sin(rad(yaw)) * size; if (m.count >= 220) return; m.instanceMatrix.array.set([c, 0, s, 0, 0, size, 0, 0, -s, 0, c, 0, x, y, z, 1], m.count * 16); m.count++; },
    done() { for (const set of sets) for (const m of set) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; } },
    size: () => (sets ? sets[0][0].geometry.index.count / 3 : 0),
  };
}

// ---- 85: wet clay with one footprint, and a sandwich ---------------------------------------------------------------------------------------------------
/** A low bank of wet clay in the old world, 13 by 10 m. `place(x, z, press, yaw)`: how deep his foot is in it (0 to 1); `floor(x, z)`: the height of its top there. */
function clay(scene) {
  const W = 13, D = 10, NX = 230, NZ = 180, g = new T.PlaneGeometry(W, D, NX, NZ); g.rotateX(-PI / 2);
  const p = g.attributes.position, n = p.count, tone = new Float32Array(n * 3), base = new Float32Array(n), dark = new T.Color('#77553c'), pale = new T.Color('#ab8764'), c = new T.Color(); let at = null, lies = 0;
  for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i), edge = 1 - smooth(0.62, 1.0, Math.hypot(x / (W / 2), z / (D / 2)) + 0.16 * (hills(x * 0.5 + 3, z * 0.5, 3) - 0.5)); base[i] = -0.12 + 0.46 * edge + 0.035 * edge * (hills(x * 1.3, z * 1.3 + 7, 4) - 0.5); c.copy(dark).lerp(pale, smooth(0.3, 0.75, hills(x * 0.9 + 11, z * 0.9, 4))); tone.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(tone, 3));
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.44, envMapIntensity: 0.9 })), group = new T.Group(); group.add(mesh); const one = thing(scene, group);
  /** The print: how much lower (or higher, at the rim) the clay is `u` metres ahead of its middle and `v` beside it. */
  const print = (u, v, k) => { const r = (abs(u / 0.72) ** 2.5 + abs(v / 0.62) ** 2.5) ** 0.4; if (r > 1.9) return 0; let d = -0.27 * (1 - smooth(0.86, 1.05, r)) + 0.075 * Math.exp(-(((r - 1.2) / 0.14) ** 2)); for (const s of [-1, 0, 1]) { const a = Math.hypot((u - 0.72 + 0.09 * abs(s)) / 0.17, (v - s * 0.34) / 0.15); d = min(d, -0.2 * (1 - smooth(0.7, 1.1, a))); } return d * k; };
  return {
    ...one, print,
    place(x, z, press = 0, yaw = 0) {
      group.visible = true; const key = `${x} ${z} ${press.toFixed(3)} ${yaw}`, a = rad(yaw), ca = cos(a), sa = sin(a); group.position.set(x, 0, z);
      if (key !== at) { at = key; lies = topAt(x, z); for (let i = 0; i < n; i++) { const u = p.getX(i), v = p.getZ(i); p.setY(i, topAt(x + u, z + v) + base[i] + (press > 0 && Math.hypot(u, v) < 1.6 ? print(u * ca + v * sa, -u * sa + v * ca, press) : 0)); } p.needsUpdate = true; g.computeVertexNormals(); }
      group.updateMatrixWorld(true); return lies + 0.34;
    },
  };
}

/** A sandwich, cut across: two slices with ham, cheese and salad. `bites(n)`: how many are gone (0 to 3). Its middle at the origin, held at +x. */
function sandwich(scene) {
  const group = new T.Group(), S = 0.13, meshes = [0, 1, 2, 3].map(n => {
    const one = new T.Group(), b = builder(paint({ roughness: 0.8 })), layer = (tone, y, thick, grow) => {
      const s = S + grow, points = [[-s / 2, -s / 2], [s / 2, -s / 2]]; // a triangle with its right angle held; bites are taken from the corner at -x +y
      if (!n) points.push([-s / 2, s / 2]); else { const bite = [[0.028, 0.03], [0.05, 0.055], [0.07, 0.075]][n - 1], k = 7; for (let i = 0; i <= k; i++) { const u = i / k, x = -s / 2 + (bite[0] * 1.05 + 0.02) * (1 - u), y = s / 2 - bite[1] - (bite[0] + 0.02) * (1 - u) * 0.35 - 0.012 * abs(sin(u * PI * 2.5)); points.push([x, y]); } }
      b.add(slab(points, thick, 0.004), tone, 0, y, 0, { rx: -PI / 2 });
    };
    layer('#e9c48c', -0.018, 0.016, 0); layer('#f3a6a0', -0.006, 0.007, 0.006); layer('#7cb342', 0.0, 0.006, 0.014); layer('#f6cf4a', 0.0055, 0.006, 0.006); layer('#e9c48c', 0.0165, 0.016, 0); b.mesh('sandwich', one); one.visible = n === 0; group.add(one); return one;
  });
  return { ...thing(scene, group), bites(n) { meshes.forEach((m, i) => { m.visible = i === n; }); } };
}

/** The other bus: the same things once more. */
function second(film, scene) { const group = film.props.bus.clone(true); return thing(scene, group); }

export async function guests(film, { now, scene }) {
  const [whale, kennari] = await Promise.all([blueWhale(now), teacher(now)]);
  return { whale, giant: giant(film, scene), room: classroom(scene), kennari, pot: coffeePot(scene), mug: mug(scene), bus2: second(film, scene), giantSeesaw: giantSeesaw(scene), crowd: crowd(film, scene), clay: clay(scene), lunchBread: sandwich(scene), oldBox: lunchbox(scene) };
}
