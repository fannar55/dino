// The old world of the film: a cliff over the sea in the gold of the evening, with cycads, ferns and monkey-puzzle trees, rock stacks
// off the shore and others of Flugeðla's kind in the air. She stands at the origin and faces +x, where the cliff falls to the water.
// In metres, like the yard; it lies in the same place, and only one of the two is ever seen (film.world in main.js).
import * as T from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { createCast } from '../../chapters/ferdin-cast.js';
import { seededRandom } from '../../engine/random.js';
import { hills, ridges, v3 } from './kit.js';
import { sea, SEA } from './land.js';

const { sin, cos, max, min, abs, PI, hypot } = Math;
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

/** The light over it: a low warm sun from the left, a pale gold horizon. */
export const OLD_LOOK = {
  sun: { azimuth: 142, elevation: 25, color: '#ffc98a', intensity: 3.5 },
  hemi: { sky: '#cfd8e8', ground: '#8a6a45', intensity: 0.5 }, shade: '#c9d2ea', envIntensity: 0.4,
  sky: { zenith: '#5b8fd0', horizon: '#f8dcae', glow: '#ffd79c', cloud: '#fff3df', cloudShade: '#e0bfa6', cloudCover: 0.47 },
  fog: { color: '#efd7b4', sunColor: '#ffd9a2', sunStrength: 0.6, density: 0.00135, heightFalloff: 0.03 },
};

/** Where the cliff ends: its x at z. By her it is 2.5 m off; behind her the coast swings out to the right. */
export const edge = z => 2.35 + 1.7 * (hills(z * 0.17 + 4, 2.2, 4) - 0.47) + smooth((-z - 6) / 52) * 46 - smooth((z - 2.2) / 8) * 6.2;
/** The ground's height on top of it. */
export const topAt = (x, z) => smooth((hypot(x, z) - 1.9) / 3.4) * 0.95 * (hills(x * 0.16 + 2, z * 0.16, 4) - 0.47) + smooth((-x - 6) / 20) * 4.6 + smooth((-z - 9) / 34) * 2.4;

const STRATA = ['#b48c63', '#9b7450', '#cfab7e', '#85644a', '#bd9a72', '#a27f5f', '#d8bb91'].map(c => new T.Color(c));
const MOSS = ['#66793a', '#8a9446', '#566a34'].map(c => new T.Color(c)), EARTH = new T.Color('#a78a5e');
const strata = (c, y, u, seed = 0) => { const w = y * 1.05 + 1.5 * hills(u * 0.06 + seed, y * 0.05, 3) + 40, k = Math.floor(w), f = w - k; return c.copy(STRATA[((k * 5) % 7 + 7) % 7]).lerp(STRATA[(((k + 1) * 5) % 7 + 7) % 7], smooth((f - 0.72) / 0.28)); };

/** Rock and moss close by: grain and small unevenness over the vertex colours. */
function rock() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: T.DoubleSide });
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vPlace;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPlace = position;');
    shader.fragmentShader = `varying vec3 vPlace;
      float rHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float rNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(rHash(i), rHash(i + vec3(1,0,0)), f.x), mix(rHash(i + vec3(0,1,0)), rHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(rHash(i + vec3(0,0,1)), rHash(i + vec3(1,0,1)), f.x), mix(rHash(i + vec3(0,1,1)), rHash(i + 1.), f.x), f.y), f.z); }
      ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float far = distance(cameraPosition, vPlace), fine = 1. - smoothstep(10., 40., far);
      float a = rNoise(vPlace * vec3(1.9, 5.5, 1.9)), b = rNoise(vPlace * 11.), c = rNoise(vPlace * 37.);
      diffuseColor.rgb *= .80 + .26 * a + (.20 * b + .16 * c) * fine;`)
      .replace('#include <normal_fragment_maps>', `
      { float bump = (rNoise(vPlace * 6.) * .05 + rNoise(vPlace * 19.) * .018 + c * .006) * fine;
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
        vec3 slope = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2); normal = normalize(abs(det) * normal - slope * .85); }`);
  };
  return m;
}

function cliff(material) {
  const n = 520, top = 120, face = 110, rows = top + face + 1, at = new Float32Array(n * rows * 3), tone = new Float32Array(at.length), c = new T.Color(), m = new T.Color(), index = [];
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1) * 2 - 1, z = s * 14 + s ** 3 * 62 - 26 * s * s, e = edge(z);
    for (let j = 0; j < rows; j++) {
      const p = (i * rows + j) * 3; let x, y;
      if (j <= top) {
        const off = 62 * (1 - j / top) ** 2.3; x = e - off; y = topAt(x, z) - 0.32 * smooth(1 - off / 0.8) ** 2 + 0.1 * (hills(x * 0.9, z * 0.9, 3) - 0.47) * smooth(1 - off / 2.2);
        const h = hills(x * 0.5 + 9, z * 0.5, 4), g = hills(x * 0.12, z * 0.12 + 5, 3);
        m.copy(MOSS[0]).lerp(MOSS[1], smooth((h - 0.3) / 0.34)).lerp(MOSS[2], smooth((g - 0.42) / 0.2) * 0.6).lerp(EARTH, smooth((hills(x * 0.33 + 3, z * 0.33 + 8, 4) - 0.47) / 0.1) * 0.75);
        strata(c, y, z).lerp(m, smooth((off - 0.35 - 1.1 * h) / 0.8));
      } else {
        const k = (j - top) / face, deep = (abs(SEA) + 2.5) * k ** 1.25, w = deep * 1.05 + 1.5 * hills(z * 0.06, deep * 0.05, 3), step = w - Math.floor(w);
        x = e + 0.10 * smooth(k * 14) + 0.42 * smooth(step / 0.25) * smooth(deep / 0.7) - 0.42 * smooth(deep / 0.7) * 0.5 + (ridges(z * 0.27 + 2, deep * 0.10, 4) - 0.42) * 1.9 * smooth(deep / 1.6) + (hills(z * 1.3, deep * 1.3, 3) - 0.47) * 0.35 * smooth(deep / 0.5) + 3.4 * (deep / 17) ** 2;
        y = topAt(e, z) - 0.32 - deep;
        strata(c, y, z).multiplyScalar(0.70 + 0.5 * smooth((ridges(z * 0.27 + 2, deep * 0.10, 4) - 0.12) / 0.5)); m.copy(MOSS[0]).lerp(MOSS[1], hills(z, deep, 3)); c.lerp(m, smooth((0.32 - step) / 0.12) * smooth((hills(z * 0.4, deep * 0.4 + 9, 3) - 0.46) / 0.12) * 0.8);
      }
      at[p] = x; at[p + 1] = y; at[p + 2] = z; tone[p] = c.r; tone[p + 1] = c.g; tone[p + 2] = c.b;
      if (i && j) { const a = (i - 1) * rows + j - 1, b = i * rows + j - 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(at, 3)); g.setAttribute('color', new T.BufferAttribute(tone, 3)); g.setIndex(index); g.computeVertexNormals();
  const mesh = new T.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

/** A rock that stands in the sea: `r` metres wide at its foot, `h` high over the water, moss on its top. */
function stack(material, x, z, r, h, seed, lean = 0) {
  const g = new T.CylinderGeometry(0.62, 1, 1, 72, 60, false), p = g.attributes.position, tone = new Float32Array(p.count * 3), c = new T.Color(), m = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const k = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), d = hypot(p.getX(i), p.getZ(i)), y = SEA - 2 + k * (h + 2), w = y * 1.05 + 1.5 * hills(a * 2 + seed, y * 0.05, 3), step = w - Math.floor(w);
    const wide = r * d * (0.86 + 0.5 * (ridges(cos(a) * 1.5 + seed, sin(a) * 1.5 + y * 0.07, 4) - 0.4) + 0.05 * smooth(step / 0.3)), topY = d < 0.6 && k > 0.99 ? 0.5 * (hills(p.getX(i) * 3 + seed, p.getZ(i) * 3, 3) - 0.4) : 0;
    p.setXYZ(i, x + cos(a) * wide + lean * k * h, y + topY, z + sin(a) * wide);
    strata(c, y, a * 9, seed).multiplyScalar(0.92); if (k > 0.985) c.lerp(m.copy(MOSS[0]).lerp(MOSS[1], hills(a * 2, d * 4, 3)), 0.9);
    tone.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(tone, 3)); g.computeVertexNormals();
  const mesh = new T.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

/** A headland far off: a table of rock with a green top. */
function headland(material, x, z, w, d, h, seed) {
  const g = new T.PlaneGeometry(2, 2, 260, 70).rotateX(-PI / 2), p = g.attributes.position, tone = new Float32Array(p.count * 3), c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i), px = x + u * w, r = (abs(u) ** 5 + abs(v) ** 5) ** 0.2, bite = 0.36 * (ridges(px * 0.012 + seed, v * 0.9 + seed, 4) - 0.35), k = smooth((1 - r - bite * 0.42) / 0.14), y = SEA - 2 + (h * (0.74 + 0.5 * (hills(px * 0.006 + seed, 2, 3) - 0.3)) + 2) * k;
    p.setXYZ(i, px, y, z + v * d); strata(c, y * 0.34, px * 0.2, seed); if (k > 0.86) c.lerp(MOSS[0], smooth((k - 0.86) / 0.1)); tone.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(tone, 3)); g.computeVertexNormals();
  const mesh = new T.Mesh(g, material); mesh.frustumCulled = false;
  return mesh;
}

/** The plants, from the game's own forest (assets/forest/skogur.glb): vertex colours, three levels each, about 1 high. */
async function plants(group) {
  const { scene: file } = await new GLTFLoader().loadAsync(new URL('../../assets/forest/skogur.glb', import.meta.url).href), r = seededRandom('gamli kletturinn');
  const srgb = x => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055), leaf = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide }), stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  /** One kind, each a metre high, with its foot at 0. */
  const model = name => {
    const node = file.getObjectByName(name), g = node.geometry, p = g.attributes.position, c = g.attributes.color, at = new Float32Array(p.count * 3), tone = new Float32Array(p.count * 3), n = new Float32Array(p.count * 3); let low = Infinity, high = -Infinity;
    for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) { at[i * 3 + k] = p.getComponent(i, k) * node.scale.getComponent(k); tone[i * 3 + k] = min(1, srgb(c.getComponent(i, k)) ** 1.45); n[i * 3 + k] = g.attributes.normal.getComponent(i, k); if (k === 1) { low = min(low, at[i * 3 + 1]); high = max(high, at[i * 3 + 1]); } }
    for (let i = 0; i < p.count; i++) { at[i * 3] /= high - low; at[i * 3 + 1] = (at[i * 3 + 1] - low) / (high - low); at[i * 3 + 2] /= high - low; }
    const own = new T.BufferGeometry(); own.setAttribute('position', new T.BufferAttribute(at, 3)); own.setAttribute('color', new T.BufferAttribute(tone, 3)); own.setAttribute('normal', new T.BufferAttribute(n, 3)); own.setIndex(new T.BufferAttribute(new Uint32Array(g.index.array), 1));
    return own;
  };
  const place = (name, rows, material = leaf) => { // rows: x, z, height, turn, tone, sunk
    const mesh = new T.InstancedMesh(model(name), material, rows.length), m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
    rows.forEach(([x, z, h, turn = r() * 6.3, tone = '#ffffff', sunk = 0.03], i) => { m.compose(v3(x, topAt(x, z) - sunk * h, z), q.setFromAxisAngle(v3(0, 1, 0), turn), v3(h, h, h)); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(tone)); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh);
  };
  place('sagopalmi-0', [[-3.5, -2.9, 2.5, 0.6], [-5.1, -4.4, 3.2, 2.1], [-4.9, -1.2, 1.7, 4], [-7.4, -2.6, 2.9, 5.1], [0.4, -8.4, 2.6, 1], [-9.5, -6.5, 3.6, 3], [-8.2, 1.6, 2.6, 0.2], [4.2, -13.5, 2.9, 3.3], [-2.2, -11.6, 3.4, 4.4]]);
  place('apaskott-0', [[-10.6, -10.5, 11, 0.4], [-14.5, -4.8, 13, 2.2], [-7.4, -17, 12.5, 4.1], [-17, -12.5, 14, 1.2], [-1.6, -24, 12, 3.3], [-20, 1, 12, 5], [8, -33, 13, 0.7], [-12, -26, 15, 2.6], [18, -44, 12, 1.5]]);
  place('barr-0', [[-12.4, -15.5, 12, 1.7], [-4.2, -20.5, 10, 4.9], [-23, -8, 15, 0.3], [2.6, -28, 11, 2.4], [-18.5, -19, 14, 5.5], [13, -40, 12, 0.4]]);
  const ferns = []; for (let i = 0; i < 150; i++) { const z = 5 - r() * 34, x = edge(z) - 0.9 - r() ** 1.5 * 22; if (hypot(x - 0.2, z) < 2.5 || (z > 0.6 && x > -2.6) || (z > -1.2 && z < 1.4 && x > -3)) continue; ferns.push([x, z, 0.32 + r() * 0.55, r() * 6.3, ['#ffffff', '#fff4d8', '#e9f3c9'][Math.floor(r() * 3)]]); }
  place('burkni-0', ferns);
  place('blom-0', Array.from({ length: 26 }, () => { const z = 1 - r() * 16; return [edge(z) - 0.8 - r() * 9, z, 0.22 + r() * 0.14, r() * 6.3, ['#ffffff', '#ffe9c4'][Math.floor(r() * 2)]]; }).filter(([x, z]) => hypot(x, z) > 2.6 && !(z > -1 && x > -3)));
  place('klettur-0', [[1.35, -3.5, 0.75, 1, '#e6cfae', 0.12], [-2.9, -5.2, 1.1, 2, '#dcc4a2', 0.12], [3.2, -8.6, 1.3, 3, '#e6cfae', 0.12], [-6.3, 0.9, 0.8, 4, '#dcc4a2', 0.12], [7.6, -16, 1.8, 5, '#e6cfae', 0.12], [-1.9, 2.9, 0.5, 0, '#dcc4a2', 0.2]], stone);
  place('steinar-0', [[1.6, 1.75, 0.2, 1, '#ead3b2', 0.15], [0.7, -2.5, 0.24, 2, '#e0c8a6', 0.15], [-1.4, -2.2, 0.17, 3, '#ead3b2', 0.15], [2.2, -5.6, 0.4, 4, '#e0c8a6', 0.15], [-3.3, 1.5, 0.3, 5, '#ead3b2', 0.15], [-2.4, 3.6, 0.26, 0, '#e0c8a6', 0.15]], stone);
}

export async function oldWorld({ scene, friends }) {
  const group = new T.Group(); group.name = 'the old world'; group.visible = false; scene.add(group);
  const stone = rock();
  group.add(cliff(stone));
  for (const s of [[23, -31, 4.4, 20, 1.3], [35, -50, 6.5, 26, 5.1], [16.5, -12.5, 2.5, 12.5, 8.2, 0.02], [61, -78, 9, 21, 3.7], [48, -30, 3, 10, 6.6]]) group.add(stack(stone, ...s));
  const haze = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  for (const s of [[260, -420, 150, 60, 62, 2.1], [-60, -640, 260, 90, 88, 7.3], [520, -700, 230, 90, 74, 4.4]]) group.add(headland(haze, ...s));
  const water = new T.Group(), waves = sea(water); water.scale.set(2.2, 1, 2.2); water.position.set(0, 0, 330); group.add(water);
  await plants(group);
  // two more of her kind, in the air
  const actor = friends.world.actors.get('flugedla'), flock = Array.from({ length: 3 }, () => createCast({ actors: new Map([['flugedla', actor]]) }, scene));
  const shade = root => { root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); return root; };
  return {
    group, waves,
    begin() { for (const cast of flock) cast.begin(); },
    /** One of the others: pose(n, options) as friends.pose, `scale` 1 is her own size. */
    pose: (n, { scale = 1, ...o }) => shade(flock[n].pose('flugedla', { rim: 0, clip: 'glide', ...o, h: friends.heights.flugedla * scale })),
  };
}
