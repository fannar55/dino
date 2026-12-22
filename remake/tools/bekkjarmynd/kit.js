// Small tools for building the school yard: rounded shapes, and a builder that melts everything of one material into one mesh, so
// that a whole school is one draw.
import * as T from 'three';
import { mergeGeometries } from '../../../dist/vendor/BufferGeometryUtils.js';

const { PI, sin, cos, sign, min, hypot } = Math;
export const v3 = (x, y, z) => new T.Vector3(x, y, z);

/** A box with round edges, its middle at the origin. */
export function roundBox(w, h, d, r = 0.05, steps = 2) {
  const n = steps * 2 + 1;
  r = min(w / 2, h / 2, d / 2, r);
  const geometry = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed();
  const p = geometry.attributes.position.array, q = geometry.attributes.normal.array;
  const half = 0.5 / n, bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r;
  for (let i = 0; i < p.length; i += 3) {
    let nx = p[i] - sign(p[i]) * half, ny = p[i + 1] - sign(p[i + 1]) * half, nz = p[i + 2] - sign(p[i + 2]) * half;
    const l = hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    p[i] = bx * sign(p[i]) + nx * r; p[i + 1] = by * sign(p[i + 1]) + ny * r; p[i + 2] = bz * sign(p[i + 2]) + nz * r;
    q[i] = nx; q[i + 1] = ny; q[i + 2] = nz;
  }
  geometry.deleteAttribute('uv');
  return geometry;
}

/** A closed shape in the x-y plane (points anticlockwise), `depth` thick along z, its edges bevelled by `r`. */
export function slab(points, depth, r = 0.04) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  const bevel = min(r, depth / 2 - 0.001);
  const geometry = new T.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 });
  geometry.translate(0, 0, -depth / 2 + bevel);
  geometry.deleteAttribute('uv');
  return geometry;
}

/** A pipe along a smooth line through `points`. */
export function pipe(points, r, { steps = 24, sides = 8, closed = false } = {}) {
  const curve = new T.CatmullRomCurve3(points.map(p => v3(...p)), closed, 'centripetal');
  const geometry = new T.TubeGeometry(curve, steps, r, sides, closed);
  geometry.deleteAttribute('uv');
  return geometry;
}

/** Everything added is melted into one mesh with vertex colours. */
export function builder(material) {
  const parts = [], colour = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const add = (geometry, tone, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, scale = 1, shade = 0 } = {}) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const s = typeof scale === 'number' ? v3(scale, scale, scale) : v3(...scale);
    g.applyMatrix4(m.compose(v3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s));
    colour.set(tone);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), py = g.attributes.position.array;
    let low = Infinity, high = -Infinity;
    if (shade) for (let i = 1; i < py.length; i += 3) { low = min(low, py[i]); high = Math.max(high, py[i]); }
    for (let i = 0; i < n; i++) {
      const k = shade ? 1 - shade * (1 - (py[i * 3 + 1] - low) / (high - low || 1)) : 1; // darker towards its foot
      c[i * 3] = colour.r * k; c[i * 3 + 1] = colour.g * k; c[i * 3 + 2] = colour.b * k;
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    parts.push(g);
    return api;
  };
  const api = {
    add,
    box: (tone, x, y, z, w, h, d, r = 0.04, o) => add(roundBox(w, h, d, r, r > 0.03 ? 2 : 1), tone, x, y, z, o),
    plain: (tone, x, y, z, w, h, d, o) => add(new T.BoxGeometry(w, h, d), tone, x, y, z, o),
    ball: (tone, x, y, z, r, o) => add(new T.IcosahedronGeometry(r, 3), tone, x, y, z, o),
    can: (tone, x, y, z, r0, r1, h, o) => add(new T.CylinderGeometry(r1, r0, h, 20), tone, x, y + h / 2, z, o),
    /** A round post from one point to another. */
    stick(tone, a, b, r, r1 = r) {
      const from = v3(...a), way = v3(...b).sub(from), length = way.length();
      const g = new T.CylinderGeometry(r1, r, length, 12);
      g.translate(0, length / 2, 0);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), way.normalize()));
      return add(g, tone, ...a);
    },
    mesh(name, parent) {
      if (!parts.length) return null;
      const mesh = new T.Mesh(mergeGeometries(parts), material);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      for (const g of parts) g.dispose();
      parts.length = 0;
      parent?.add(mesh);
      return mesh;
    },
  };
  return api;
}

export const paint = (o = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, ...o });

/** A picture painted by `draw(context, w, h)`, as a texture. */
export function painted(w, h, draw, { srgb = true, repeat = false, flipY = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  map.anisotropy = 16;
  map.flipY = flipY;
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

/** Smooth noise for the ground and the hills: value noise and a few octaves of it. */
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const hills = (x, y, octaves = 5) => { let s = 0, k = 0.5, f = 1; for (let i = 0; i < octaves; i++) { s += k * noise(x * f + i * 17.3, y * f - i * 9.1); k *= 0.5; f *= 2.03; } return s; };
/** Sharp ridges: high where the noise folds. */
export const ridges = (x, y, octaves = 5) => { let s = 0, k = 0.5, f = 1, w = 1; for (let i = 0; i < octaves; i++) { let n = 1 - Math.abs(2 * noise(x * f + i * 31.7, y * f + i * 11.9) - 1); n *= n * w; w = min(1, n * 1.6); s += k * n; k *= 0.5; f *= 2.1; } return s; };
export const TAU = PI * 2;
export { sin, cos, PI };
