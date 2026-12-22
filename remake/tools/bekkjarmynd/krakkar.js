// The class's three new children (AssetHub, 2026-12-22: flettur, krullur, svart-har), given Egill's skeleton so that they move with his
// own clips. The files are one mesh each, without bones, in the pose Egill rests in. Each is laid beside Egill: his skin is moved bone
// by bone until it lies on the child's, which gives the child's own joints, and every vertex of the child then takes the weights of the
// piece of Egill nearest to it. Hair follows the head alone. What is hair, jacket, trousers, boots and skin is told apart by colour and
// place, once for each model, so that the same three children can be a whole class in other colours (class.js).
//
// The files are not in the repository (7 MB each): qa/remake/bekkjarmynd/modul/<id>.glb, copies in C:/Risaeðla/geymsla/tripo/bekkjarmynd.
// The fitting takes some seconds a child, so what it found is kept beside each (<id>.rigg.json); without that file it is worked out again
// (rigga.js writes them).
import * as T from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { simplify } from '../../engine/simplify.js';
import { createActor } from '../../engine/actor.js';
import { bodyMesh } from '../../engine/clip-probe.js';
import { fullGeometry } from '../../engine/character-lod.js';
import { readPixels } from '../bake/eyes.js';

const FOLDER = new URL('../../../qa/remake/bekkjarmynd/modul/', import.meta.url);
const TALL = 1.1; // Egill's own height in his file, hair and all

const hsv = (r, g, b) => { const v = Math.max(r, g, b), d = v - Math.min(r, g, b); let h = 0; if (d) h = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, v ? d / v : 0, v]; };
// `eyes`, in Egill's centimetres on a flat picture of the face, the child's left eye (-z) first: across and up of the inner corner and
// of the outer one, the top of the upper lid's rim and the bottom of the lower one's. (bake/eyes.js finds painted eyes by itself, but the
// girls' fringe and curls are as dark as their pupils.)
// Each child's parts: (hue in degrees, saturation, value, height in Egill's metres, forward, sideways) -> hair, top, trousers, boots or skin.
const NEW = {
  flettur: {
    file: 'flettur', eyes: [[-2.6, 91.2, -7.6, 92.2, 93.7, 90.1], [2.4, 91.0, 7.6, 92.0, 93.6, 90.1]], body: 1, // the share of its height that is body (krullur's hair stands above her head)
    // brown hair and skin in shade are told apart by their hue; her brows are as brown as her fringe; the red suit is painted in two
    // halves, so that it can also be a jacket and trousers
    part: (h, s, v, x, y, z) => (y < 0.17 && s < 0.32 ? 'boots' : y < 0.82 && y > 0.05 && s > 0.42 && (h < 14 || h > 345) ? (y > 0.47 ? 'top' : 'trousers') : y > 0.72 && h > 23.2 && h < 48 && v < 0.9 && !(x > 0.05 && y < 0.967 && Math.abs(z) < 0.084) && !(x > -0.05 && y < 0.83 && Math.abs(z) < 0.075) ? 'hair' : y > 1.02 || (y > 0.945 && x < 0.045) || (x < -0.055 && y > 0.85) ? 'hair' : 'skin'),
  },
  krullur: {
    file: 'krullur', eyes: [[-2.6, 93.8, -7.6, 95.1, 96.5, 92.9], [2.5, 93.9, 7.7, 94.9, 96.5, 92.9]], body: 1.2 / 1.28,
    part: (h, s, v, x, y, z) => (y < 0.29 && s > 0.5 && (h < 16 || h > 345) ? 'boots' : y < 0.84 && s > 0.5 && h > 36 && h < 66 ? 'top' : y < 0.62 && h > 190 && h < 240 && s > 0.25 ? 'trousers' : y > 0.83 && (v < 0.34 || s < 0.3 || y > 1.03) && !(x > 0.055 && y < 1.0 && Math.abs(z) < 0.09) ? 'hair' : 'skin'),
  },
  'svart-har': {
    file: 'svart-har', eyes: [[-2.4, 90.0, -7.0, 90.5, 92.0, 88.5], [2.5, 89.8, 7.0, 90.4, 92.0, 88.6]], body: 1,
    part: (h, s, v, x, y, z) => (y < 0.125 && h > 14 && h < 50 && s > 0.2 && v < 0.75 ? 'boots' : y < 0.84 && y > 0.3 && h > 85 && h < 185 && s > 0.12 ? 'top' : y < 0.56 && s < 0.2 ? 'trousers' : y > 0.8 && (v < 0.4 || y > 1.0 || (x < -0.05 && y > 0.87)) && !(x > 0.075 && y < 0.95 && Math.abs(z) < 0.085) ? 'hair' : 'skin'),
  },
};
// Egill as somebody else needs only his parts: blond hair and skin differ in hue.
const HIS = { part: (h, s, v, x, y, z) => (y < 0.125 && !(h > 180 && s > 0.2) ? 'boots' : y > 0.07 && y < 0.62 && (h > 120 || s < 0.14) && v < 0.72 ? 'trousers' : y > 0.5 && y < 0.87 && s < 0.36 && h > 27 && v > 0.4 && Math.abs(z) < 0.24 ? 'top' : y > 0.835 && ((h > 29 && h < 60 && s < 0.62) || y > 1.03 || (x < -0.03 && y > 0.95)) && !(x > 0.04 && y < 0.978 && Math.abs(z) < 0.092) ? 'hair' : 'skin') };
const PARTS = ['hair', 'top', 'trousers', 'boots'];
const MASK = 1024; // the map of the parts, texels a side
const pack = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const unpack = (s, Type) => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new Type(b.buffer); };

/** Points in a grid of cells, for the nearest ones to a place. */
function grid(points, cell) {
  const cells = new Map(), key = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512), n = points.length / 3;
  for (let p = 0; p < n; p++) { const k = key(Math.floor(points[p * 3] / cell), Math.floor(points[p * 3 + 1] / cell), Math.floor(points[p * 3 + 2] / cell)); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(p); }
  return (x, y, z, r, visit) => { // every point within r
    const a = Math.floor((x - r) / cell), b = Math.floor((x + r) / cell), c = Math.floor((y - r) / cell), d = Math.floor((y + r) / cell), e = Math.floor((z - r) / cell), f = Math.floor((z + r) / cell);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (let k = e; k <= f; k++) { const list = cells.get(key(i, j, k)); if (list) for (const p of list) { const dx = points[p * 3] - x, dy = points[p * 3 + 1] - y, dz = points[p * 3 + 2] - z, dd = dx * dx + dy * dy + dz * dz; if (dd <= r * r) visit(p, dd); } }
  };
}

/** Egill's skin as it rests, with its bones. */
function skinOf(actor) {
  const mesh = bodyMesh(actor), geometry = fullGeometry(mesh), { position, normal, skinIndex, skinWeight } = geometry.attributes, n = position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), J = new Uint8Array(n * 4), W = new Float32Array(n * 4), v = new T.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).toArray(P, i * 3);
    v.fromBufferAttribute(normal, i).normalize().toArray(N, i * 3);
    for (let k = 0; k < 4; k++) { J[i * 4 + k] = skinIndex.getComponent(i, k); W[i * 4 + k] = skinWeight.getComponent(i, k); }
  }
  const bones = mesh.skeleton.bones.map((bone, i) => ({ name: bone.name, parent: mesh.skeleton.bones.indexOf(bone.parent), at: new T.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()) }));
  return { n, P, N, J, W, bones };
}

/** Lays Egill's skin on the child's and says where the child's joints are. */
function layOn(egill, allP, allN) {
  const { n, J, W, bones } = egill, index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  // one point of the child for every cell of 9 mm is enough to lie against
  const seen = new Set(), few = [];
  for (let i = 0; i < allP.length / 3; i++) { const k = `${Math.round(allP[i * 3] / 0.009)},${Math.round(allP[i * 3 + 1] / 0.009)},${Math.round(allP[i * 3 + 2] / 0.009)},${allN[i * 3] > 0},${allN[i * 3 + 2] > 0}`; if (!seen.has(k)) { seen.add(k); few.push(i); } }
  const P = new Float32Array(few.length * 3), N = new Float32Array(few.length * 3);
  few.forEach((i, k) => { for (let c = 0; c < 3; c++) { P[k * 3 + c] = allP[i * 3 + c]; N[k * 3 + c] = allN[i * 3 + c]; } });
  const move = bones.map(() => new T.Vector3()), at = new Float32Array(n * 3), near = grid(P, 0.03);
  const place = () => { for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { let s = egill.P[i * 3 + c]; for (let k = 0; k < 4; k++) s += W[i * 4 + k] * move[J[i * 4 + k]].getComponent(c); at[i * 3 + c] = s; } };
  const chains = [['Left', 'UpperArm', 'LowerArm', 'Hand'], ['Right', 'UpperArm', 'LowerArm', 'Hand'], ['Left', 'UpperLeg', 'LowerLeg', 'Foot'], ['Right', 'UpperLeg', 'LowerLeg', 'Foot']].map(([side, ...c]) => c.map(b => index[side + b]));
  for (let round = 0; round < 16; round++) {
    place();
    const reach = round < 5 ? 0.09 : 0.055, sum = bones.map(() => [0, 0, 0, 0]);
    for (let i = round % 3; i < n; i += 3) {
      if (egill.P[i * 3 + 1] > 0.98 || (egill.P[i * 3 + 1] > 0.84 && egill.P[i * 3] < 0.03)) continue; // the hair is each child's own
      const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], a = egill.N[i * 3], b = egill.N[i * 3 + 1], c = egill.N[i * 3 + 2];
      let best = -1, least = Infinity;
      near(x, y, z, reach, (p, dd) => { const dot = N[p * 3] * a + N[p * 3 + 1] * b + N[p * 3 + 2] * c; if (dot > 0.35) { const d = dd * (1.6 - 0.6 * dot); if (d < least) { least = d; best = p; } } });
      if (best < 0) continue;
      for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; const s = sum[J[i * 4 + k]]; s[0] += w * (P[best * 3] - x); s[1] += w * (P[best * 3 + 1] - y); s[2] += w * (P[best * 3 + 2] - z); s[3] += w; }
    }
    sum.forEach((s, b) => { if (s[3] > 1.5) move[b].add(new T.Vector3(s[0], s[1], s[2]).divideScalar(s[3])); });
    // along a limb the skin says little about where the middle joint is: it keeps its place between the two ends
    for (const [a, b, c] of chains) { const way = bones[c].at.clone().sub(bones[a].at).normalize(), along = move[b].dot(way), want = (move[a].dot(way) + move[c].dot(way)) / 2; move[b].addScaledVector(way, want - along); }
  }
  place();
  const joints = bones.map((bone, b) => {
    if (bone.parent < 0) return bone.at.clone();
    const s = new T.Vector3(); let total = 0;
    for (let i = 0; i < n; i++) { let mine = 0, theirs = 0; for (let k = 0; k < 4; k++) { if (J[i * 4 + k] === b) mine += W[i * 4 + k]; if (J[i * 4 + k] === bone.parent) theirs += W[i * 4 + k]; } const w = mine * theirs; if (w > 0.02) { total += w; s.x += w * (at[i * 3] - egill.P[i * 3]); s.y += w * (at[i * 3 + 1] - egill.P[i * 3 + 1]); s.z += w * (at[i * 3 + 2] - egill.P[i * 3 + 2]); } }
    return bone.at.clone().add(total > 0.5 ? s.divideScalar(total) : move[b]);
  });
  return { at, joints };
}

/** The child's file: its mesh in Egill's metres, standing on the ground. */
async function read(id) {
  const spec = NEW[id];
  const { scene } = await new GLTFLoader().loadAsync(new URL(`${spec.file}.glb`, FOLDER).href);
  let source; scene.updateMatrixWorld(true); scene.traverse(o => { if (o.isMesh) source = o; });
  const from = source.geometry, n = from.attributes.position.count, scale = TALL / spec.body;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new T.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(from.attributes.position, i).applyMatrix4(source.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(from.attributes.normal, i).normalize().toArray(N, i * 3); }
  let low = Infinity; for (let i = 1; i < P.length; i += 3) low = Math.min(low, P[i]);
  for (let i = 0; i < n; i++) { P[i * 3] *= scale; P[i * 3 + 1] = (P[i * 3 + 1] - low) * scale; P[i * 3 + 2] *= scale; }
  return { spec, n, P, N, uv: from.attributes.uv, corners: from.index.array, material: source.material };
}

/** The map of the parts: every texel of the colour map is told by its colour and by the place on the child it paints. */
function partsMap({ spec, P, uv, corners }, image) {
  const S = MASK, map = new Uint8Array(S * S).fill(255), small = document.createElement('canvas');
  small.width = small.height = S; const g = small.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, S, S); const { data } = g.getImageData(0, 0, S, S);
  for (let t = 0; t < corners.length; t += 3) {
    const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]], ax = uv.getX(a) * S, ay = uv.getY(a) * S, bx = uv.getX(b) * S, by = uv.getY(b) * S, cx = uv.getX(c) * S, cy = uv.getY(c) * S;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!area) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)); y <= Math.min(S - 1, Math.max(ay, by, cy) + 0.5); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)); x <= Math.min(S - 1, Math.max(ax, bx, cx) + 0.5); x++) {
      const px = x + 0.5, py = y + 0.5, v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area, w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area, u = 1 - v - w;
      if (u < -0.6 || v < -0.6 || w < -0.6) continue; // a little over the edge, for the seams
      const inside = u >= 0 && v >= 0 && w >= 0; if (!inside && map[y * S + x] !== 255) continue;
      const q = (y * S + x) * 4;
      const at = j => u * P[a * 3 + j] + v * P[b * 3 + j] + w * P[c * 3 + j];
      map[y * S + x] = PARTS.indexOf(spec.part(...hsv(data[q] / 255, data[q + 1] / 255, data[q + 2] / 255), at(0), at(1), at(2))) + 1;
    }
  }
  for (let round = 0; round < 4; round++) { // specks go: a texel is what most of those round it are; and the edges grow out over the seams
    const was = map.slice(), far = round < 2 ? 3 : 1;
    for (let y = far; y < S - far; y++) for (let x = far; x < S - far; x++) { const count = [0, 0, 0, 0, 0]; for (let j = -far; j <= far; j++) for (let i = -far; i <= far; i++) { const m = was[(y + j) * S + x + i]; if (m !== 255) count[m] += i || j ? 1 : 1.5; } const most = Math.max(...count); if (most) map[y * S + x] = count.indexOf(most); }
  }
  for (let i = 0; i < map.length; i++) if (map[i] === 255) map[i] = 0;
  return map;
}

/** The outline of each eye as the eyelids want it (engine/eyelids.js), from the corners measured on the flat picture. */
function eyesOf({ spec, n, P, N, uv, corners }, pixels) {
  const at = (z, y) => { // the point of the face there, and the colour painted on it
    let found = null;
    for (let t = 0; t < corners.length; t += 3) {
      const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]], ay = P[a * 3 + 1], az = P[a * 3 + 2], by = P[b * 3 + 1] - ay, bz = P[b * 3 + 2] - az, cy = P[c * 3 + 1] - ay, cz = P[c * 3 + 2] - az;
      const det = bz * cy - cz * by; if (Math.abs(det) < 1e-12) continue;
      const v = ((z - az) * cy - cz * (y - ay)) / det, w = (bz * (y - ay) - (z - az) * by) / det, u = 1 - v - w; if (u < 0 || v < 0 || w < 0) continue;
      const x = u * P[a * 3] + v * P[b * 3] + w * P[c * 3];
      if (!found || x > found.x) found = { x, uv: [u * uv.getX(a) + v * uv.getX(b) + w * uv.getX(c), u * uv.getY(a) + v * uv.getY(b) + w * uv.getY(c)] };
    }
    const q = (Math.floor(found.uv[1] * pixels.height) * pixels.width + Math.floor(found.uv[0] * pixels.width)) * 4;
    return { place: new T.Vector3(found.x, y, z), colour: [...pixels.data.slice(q, q + 3)] };
  };
  const hex = c => `#${c.map(x => Math.round(Math.min(255, x)).toString(16).padStart(2, '0')).join('')}`, five = v => v.toArray().map(x => Math.round(x * 1e5) / 1e5);
  return spec.eyes.map(eye => {
    const [zi, yi, zo, yo, top, bottom] = eye.map(x => x / 100), inner = at(zi, yi).place, outer = at(zo, yo).place, z = (zi + zo) / 2, y = (yi + yo) / 2, centre = at(z, y).place;
    const normal = new T.Vector3();
    for (let i = 0; i < n; i++) if (P[i * 3] > centre.x - 0.03 && N[i * 3] > 0.2 && Math.abs(P[i * 3 + 2] - z) < Math.abs(zo - zi) / 2 && P[i * 3 + 1] < top && P[i * 3 + 1] > bottom) normal.add(new T.Vector3(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]));
    normal.normalize();
    const right = outer.clone().sub(inner).multiplyScalar(Math.sign(zo - zi)); right.addScaledVector(normal, -right.dot(normal)).normalize();
    const down = normal.clone().cross(right).normalize();
    const tone = (edge, way) => { const seen = [-0.5, -0.25, 0, 0.25, 0.5].flatMap(k => [0.35, 0.55].map(far => at(z + k * (zo - zi) * 0.7, edge + way * far / 100).colour)); return [0, 1, 2].map(c => seen.map(s => s[c]).sort((p, q) => p - q)[5]); };
    const lid = tone(top, 1), under = tone(bottom, -1), round = x => Math.round(x * 1e5) / 1e5;
    return { centre: five(centre), right: five(right), down: five(down), normal: five(normal), halfWidth: round(inner.distanceTo(outer) / 2 * 1.04), top: round((top - y) * 1.04 / Math.max(0.5, -down.y)), bottom: round((y - bottom) * 1.06 / Math.max(0.5, -down.y)), lid: hex(lid), under: hex(under), lash: hex(lid.map(x => x * 0.35)) };
  });
}

const meanOf = (map, n, uv, colour) => {
  const texel = i => Math.min(MASK - 1, Math.floor(uv.getY(i) * MASK)) * MASK + Math.min(MASK - 1, Math.floor(uv.getX(i) * MASK)), mean = PARTS.map(() => [0, 0]);
  for (let i = 0; i < n; i++) { const p = map[texel(i)]; if (p) { const [r, g, b] = colour(i); mean[p - 1][0] += 0.3 * r + 0.59 * g + 0.11 * b; mean[p - 1][1]++; } }
  return { mean: mean.map(([s, c]) => Math.round(1000 * s / Math.max(1, c)) / 1000), count: mean.map(([, c]) => c) };
};
const colourOf = (pixels, uv) => i => { const q = (Math.min(pixels.height - 1, Math.floor(uv.getY(i) * pixels.height)) * pixels.width + Math.min(pixels.width - 1, Math.floor(uv.getX(i) * pixels.width))) * 4; return [pixels.data[q] / 255, pixels.data[q + 1] / 255, pixels.data[q + 2] / 255]; };

/** Egill's own parts. His colours come compressed: the graphics card draws them on a canvas first. */
export function fitEgill(world) {
  const actor = world.actors.get('egill'), mesh = bodyMesh(actor), geometry = fullGeometry(mesh), { P } = skinOf(actor), renderer = world.renderer, size = renderer.getSize(new T.Vector2());
  const scene = new T.Scene(), shown = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { map: { value: mesh.material.map } }, vertexShader: 'varying vec2 vUv; void main() { vUv = vec2(uv.x, 1. - uv.y); gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { vec3 c = texture2D(map, vUv).rgb; gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c)), 1.); }' }));
  shown.frustumCulled = false; scene.add(shown);
  renderer.setSize(2 * MASK, 2 * MASK, false); renderer.setRenderTarget(null); renderer.autoClear = true; renderer.render(scene, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  const image = document.createElement('canvas'); image.width = image.height = 2 * MASK; image.getContext('2d').drawImage(renderer.domElement, 0, 0);
  renderer.setSize(size.x, size.y, false);
  const uv = geometry.attributes.uv, map = partsMap({ spec: HIS, P, uv, corners: geometry.index.array }, image);
  return { id: 'egill', ...meanOf(map, uv.count, uv, colourOf(readPixels(image), uv)), error: 0, eyes: mesh.userData.face.eyes, map: pack(map) };
}

/** Works out a child's joints, weights, parts, eyes and thinner mesh. */
export async function fit(id, world) {
  if (id === 'egill') return fitEgill(world);
  const egill = skinOf(world.actors.get('egill')), child = await read(id), { spec, n, P, N, uv, corners, material } = child;
  const { at, joints } = layOn(egill, P, N);
  const pixels = readPixels(material.map.image), map = partsMap(child, material.map.image);
  const texel = i => Math.min(MASK - 1, Math.floor(uv.getY(i) * MASK)) * MASK + Math.min(MASK - 1, Math.floor(uv.getX(i) * MASK));

  // the same place under several seams' vertices is one place
  const same = new Map(), own = new Int32Array(n), first = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 20000)},${Math.round(P[i * 3 + 1] * 20000)},${Math.round(P[i * 3 + 2] * 20000)}`; let w = same.get(k); if (w === undefined) { same.set(k, w = first.length); first.push(i); } own[i] = w; }
  const m = first.length, B = egill.bones.length, head = egill.bones.findIndex(b => b.name === 'Head');
  const weights = new Float32Array(m * B), near = grid(at, 0.02);
  for (let w = 0; w < m; w++) {
    const i = first[w], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2];
    let list = [];
    for (const r of [0.02, 0.04, 0.08, 0.16, 0.32]) { list = []; near(x, y, z, r, (p, dd) => { const dot = egill.N[p * 3] * a + egill.N[p * 3 + 1] * b + egill.N[p * 3 + 2] * c; if (dot > -0.1) list.push([dd * (2 - dot), p]); }); if (list.length > 7) break; }
    list.sort((p, q) => p[0] - q[0]);
    for (const [d, p] of list.slice(0, 8)) { const s = 1 / (d + 1e-5); for (let k = 0; k < 4; k++) weights[w * B + egill.J[p * 4 + k]] += s * egill.W[p * 4 + k]; }
    let total = 0; for (let k = 0; k < B; k++) total += weights[w * B + k];
    if (total) for (let k = 0; k < B; k++) weights[w * B + k] /= total; else weights[w * B + head] = 1;
  }
  const hairy = new Uint8Array(m);
  for (let i = 0; i < n; i++) if (map[texel(i)] === 1) hairy[own[i]] = 1;
  for (let round = 0; round < 6; round++) { // evens the weights out over the skin
    const next = new Float32Array(m * B), count = new Float32Array(m);
    for (let t = 0; t < corners.length; t += 3) for (let e = 0; e < 3; e++) { const p = own[corners[t + e]], q = own[corners[t + (e + 1) % 3]]; if (p === q || hairy[p] !== hairy[q]) continue; count[p]++; count[q]++; for (let k = 0; k < B; k++) { next[p * B + k] += weights[q * B + k]; next[q * B + k] += weights[p * B + k]; } }
    for (let w = 0; w < m; w++) if (count[w]) for (let k = 0; k < B; k++) weights[w * B + k] = 0.5 * weights[w * B + k] + 0.5 * next[w * B + k] / count[w];
  }
  for (let w = 0; w < m; w++) if (hairy[w]) { for (let k = 0; k < B; k++) weights[w * B + k] = 0; weights[w * B + head] = 1; }
  const J = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const w = own[i], top = []; for (let k = 0; k < B; k++) if (weights[w * B + k] > 0.004) top.push([weights[w * B + k], k]);
    top.sort((p, q) => q[0] - p[0]); const four = top.slice(0, 4), total = four.reduce((s, [x]) => s + x, 0);
    let left = 255; four.forEach(([x, k], c) => { const share = c === four.length - 1 ? left : Math.min(left, Math.round(255 * x / total)); J[i * 4 + c] = k; W[i * 4 + c] = share; left -= share; });
  }
  // fewer triangles for a class of eighteen; the full mesh stays for close pictures
  const [thin] = simplify(P, corners, { levels: [{ ratio: 0.2, maxError: 0.004 }], skin: { indices: J, weights: Float32Array.from(W, x => x / 255) } });

  const eyes = eyesOf(child, pixels);
  return { id, joints: joints.map(j => j.toArray().map(x => Math.round(x * 10000) / 10000)), eyes, ...meanOf(map, n, uv, colourOf(pixels, uv)), error: thin.error, map: pack(map), J: pack(J), W: pack(W), thin: pack(new Uint32Array(thin.corners)) };
}

/** The mesh's geometry and its bones. */
function body(his, joints, { n, P, N, uv }, { J, W, corners }) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(P, 3)); geometry.setAttribute('normal', new T.BufferAttribute(N, 3)); geometry.setAttribute('uv', uv.clone());
  geometry.setAttribute('skinIndex', new T.BufferAttribute(J, 4)); geometry.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true));
  geometry.setIndex(new T.BufferAttribute(corners instanceof Uint32Array ? corners : new Uint32Array(corners), 1));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  const bones = his.map(b => { const bone = new T.Bone(); bone.name = b.name; return bone; });
  his.forEach((b, i) => { if (b.parent >= 0) { bones[b.parent].add(bones[i]); bones[i].position.copy(joints[i]).sub(joints[b.parent]); } else bones[i].position.copy(joints[i]); });
  return { geometry, bones };
}

async function build(id, world, fine) {
  const boy = world.actors.get('egill'), his = skinOf(boy).bones;
  const [child, kept] = await Promise.all([read(id), keptOf(id)]);
  const joints = kept.joints.map(j => new T.Vector3(...j));
  const { geometry, bones } = body(his, joints, child, { J: unpack(kept.J, Uint8Array), W: unpack(kept.W, Uint8Array), corners: fine ? child.corners : unpack(kept.thin, Uint32Array) });
  const skin = new T.MeshStandardMaterial({ name: 'child', map: child.material.map, normalMap: child.material.normalMap, roughness: 0.65, metalness: 0 });
  skin.normalScale.set(0.6, 0.6);
  const mesh = new T.SkinnedMesh(geometry, skin);
  mesh.name = `${id}_body`;
  const model = new T.Group();
  model.name = id;
  model.add(bones[his.findIndex(b => b.parent < 0)], mesh);
  model.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones), new T.Matrix4());
  // these eyes are painted with their glint: the engine's own gloss is kept to a speck
  mesh.userData.face = { eyes: kept.eyes.map(eye => ({ ...eye, ball: { u: 0, v: 0, halfWidth: 0.0004, top: 0.0004, bottom: 0.0004 } })) };
  // his clips move only the hips' place: moved to this child's
  const hips = his.findIndex(b => b.name === 'Hips'), root = his[hips].parent, was = his[hips].at.clone().sub(his[root].at), is = joints[hips].clone().sub(joints[root]);
  const animations = [...boy.clips.values()].map(clip => { const copy = clip.clone(); for (const track of copy.tracks) if (track.name === 'Hips.position') for (let i = 0; i < track.values.length; i += 3) { track.values[i] += is.x - was.x; track.values[i + 1] = is.y + (track.values[i + 1] - was.y) * is.y / was.y; track.values[i + 2] += is.z - was.z; } copy.userData = clip.userData; return copy; });
  const actor = await createActor({ ...world, actors: new Map() }, { name: id, gltf: { scene: model, animations } });
  actor.root.removeFromParent();
  return { id, actor: { ...actor, name: 'egill' }, parts: partsTexture(kept.map), mean: kept.mean };
}

/** Hair, top, trousers and boots, one channel each. */
function partsTexture(packed) {
  const parts = unpack(packed, Uint8Array), four = new Uint8Array(parts.length * 4);
  for (let i = 0; i < parts.length; i++) if (parts[i]) four[i * 4 + parts[i] - 1] = 255;
  const map = new T.DataTexture(four, MASK, MASK, T.RGBAFormat);
  map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.magFilter = T.LinearFilter; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 4; map.needsUpdate = true;
  return map;
}
const keptOf = id => fetch(new URL(`${id}.rigg.json`, FOLDER)).then(r => { if (!r.ok) throw new Error(`${id} has not been fitted yet: run rigga.js`); return r.json(); });

/** The children (all three, or those named) and Egill, as actors of the film's world: createCast poses them as it poses Egill. `fine`: every triangle, for close pictures. */
export async function createChildren(world, { ids = Object.keys(NEW), fine = false } = {}) {
  const egill = async () => { const kept = await keptOf('egill'); return { id: 'egill', actor: world.actors.get('egill'), parts: partsTexture(kept.map), mean: kept.mean }; };
  return new Map(await Promise.all([...ids, 'egill'].map(async id => [id, await (id === 'egill' ? egill() : build(id, world, fine))])));
}
export const CHILDREN = [...Object.keys(NEW), 'egill'];
