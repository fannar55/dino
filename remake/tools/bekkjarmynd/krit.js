// Chalk on the asphalt: straight lines, the outline of a child lying down (one child is the film's measure) and a sign. Everything is
// taken from a store of drawn pieces, so a shot can draw its chalk anew for every picture. Heads are at the left (-x), as in lying().
import * as T from 'three';
import { painted } from './kit.js';
import { seededRandom } from '../../engine/random.js';

const { PI, hypot, atan2, sin, cos } = Math;
const flat = o => new T.MeshStandardMaterial({ transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o });

/** A stroke of chalk: grains thrown along a line. */
function stroke(g, points, wide, r, strength = 1) {
  g.strokeStyle = `rgba(255,253,246,${0.55 * strength})`; g.lineWidth = wide * 0.8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], long = hypot(bx - ax, by - ay), nx = -(by - ay) / (long || 1), ny = (bx - ax) / (long || 1);
    for (let k = 0; k < long * wide * 0.4; k++) {
      const u = r(), off = (r() + r() - 1) * wide * 0.62, size = 1 + r() * wide * 0.16;
      g.fillStyle = `rgba(255,253,246,${(0.22 + r() * 0.62) * strength})`; g.fillRect(ax + (bx - ax) * u + nx * off, ay + (by - ay) * u + ny * off, size, size * (0.6 + r() * 0.6));
    }
  }
}
const curve = (points, steps = 160) => { const c = new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 0)), true, 'catmullrom', 0.5); return c.getPoints(steps).map(p => [p.x, p.y]); };

export function chalk(scene) {
  const r = seededRandom('krít');
  const lineMap = painted(1024, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const x = r() * w, y = h / 2 + (r() + r() - 1) * h * 0.36; g.fillStyle = `rgba(255,253,245,${0.25 + r() * 0.6})`; g.fillRect(x, y, 2 + r() * 7, 1.5 + r() * 2); } }, { repeat: true });
  // the outline of a child, 1.2 m long, on a sheet of 1.44 by 0.96 m (the child's length is 5/6 of the sheet's)
  const child = painted(1536, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const L = w * 5 / 6, x0 = (w - L) / 2, P = ([x, y]) => [x0 + x * L, h / 2 + y * L];
    const ring = []; for (let i = 0; i <= 70; i++) { const a = i / 70 * 2 * PI; ring.push(P([0.142 + cos(a) * 0.142, sin(a) * 0.148])); }
    const half = [[0.285, 0.055], [0.315, 0.135], [0.42, 0.235], [0.535, 0.325], [0.575, 0.275], [0.485, 0.165], [0.46, 0.125], [0.6, 0.14], [0.82, 0.165], [0.995, 0.19], [1.0, 0.075], [0.86, 0.045], [0.7, 0.02]];
    const body = curve([...half, ...half.map(([x, y]) => [x, -y]).reverse()].map(P));
    stroke(g, ring, 26, r); stroke(g, body, 26, r);
    // a chalk face, as children draw one
    for (const s of [-1, 1]) { const [x, y] = P([0.13, s * 0.05]); stroke(g, [[x - 10, y], [x + 10, y]], 24, r, 1.4); }
    const smile = []; for (let i = 0; i <= 20; i++) { const a = -0.95 + 1.9 * i / 20; smile.push(P([0.155 + cos(a) * 0.075, sin(a) * 0.075])); } stroke(g, smile, 16, r);
  });
  const signs = new Map();
  const sign = text => { let m = signs.get(text); if (!m) signs.set(text, m = painted(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = '900 440px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fffdf6'; g.globalAlpha = 0.9; g.fillText(text, w / 2, h / 2 + 24); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.55})`; g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2.4); } })); return m; };

  const store = { line: [], child: [], sign: [] }, used = { line: 0, child: 0, sign: 0 };
  const take = (kind, make) => { const list = store[kind]; if (used[kind] === list.length) { const m = make(); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); list.push(m); } const m = list[used[kind]++]; m.visible = true; return m; };
  const sheet = map => () => new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), flat({ map }));
  const lift = 0.012;
  return {
    line(x0, z0, x1, z1, wide = 0.11, { alpha = 1, tone = '#ffffff' } = {}) {
      const long = hypot(x1 - x0, z1 - z0), m = take('line', sheet(lineMap)), uv = m.geometry.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setX(i, (i % 2) * long / 1.8); uv.needsUpdate = true;
      m.scale.set(Math.max(1e-4, long), 1, wide); m.position.set((x0 + x1) / 2, lift, (z0 + z1) / 2); m.rotation.y = -atan2(z1 - z0, x1 - x0); m.material.opacity = alpha; m.material.color.set(tone);
    },
    /** A child's outline from x (its head) to x + 1.2 at z. `alpha` fades it in. */
    child(x, z, { alpha = 1, long = 1.2, turn = 0, tone = '#ffffff' } = {}) {
      const m = take('child', sheet(child)); m.scale.set(long * 1.2, 1, long * 0.8); m.position.set(x + long / 2, lift, z); m.rotation.y = -turn * PI / 180; m.material.opacity = alpha; m.material.color.set(tone);
    },
    sign(text, x, z, size, { alpha = 1, turn = 0, tone = '#ffffff' } = {}) {
      const m = take('sign', sheet(null)); m.material.map = sign(text); m.scale.set(size, 1, size); m.position.set(x, lift, z); m.rotation.y = -turn * PI / 180; m.material.opacity = alpha; m.material.color.set(tone);
    },
    clear() { for (const kind of Object.keys(store)) { for (let i = 0; i < used[kind]; i++) store[kind][i].visible = false; used[kind] = 0; } },
  };
}
