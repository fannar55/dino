// A wing bone of Flugeðla's, cut across so that one can look into it: a wall as thin as an eggshell, air inside and a few struts from
// wall to wall. 46 cm long, a little wider at its ends. It lies along +x from the origin: the cut end is the far one.
import * as T from 'three';
import { mergeGeometries } from '../../../dist/vendor/BufferGeometryUtils.js';
import { seededRandom } from '../../engine/random.js';
import { hills, noise, v3 } from './kit.js';

const { sin, cos, PI, abs, max, min } = Math;
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
export const BONE = { long: 0.46, wall: 0.0042 };
/** How wide it is (its radius) at the share u of its length. */
const wide = u => 0.0285 + 0.0165 * smooth((0.24 - u) / 0.24) ** 1.4 + 0.0085 * smooth((u - 0.72) / 0.28);
/** A point of its wall, `inwards` metres inside its outer face. */
const wall = (u, a, inwards = 0) => { const r = wide(u) * (1 + 0.07 * cos(2 * a + 0.6)) - inwards; return [u * BONE.long, cos(a) * r + 0.012 * sin(u * PI) - 0.006, sin(a) * r]; };

export function hollowBone(scene) {
  const r = seededRandom('holt bein'), group = new T.Group(), round = 64, along = 110, c = new T.Color();
  const tube = (inwards, rough, shade) => {
    const at = [], tone = [], index = [];
    for (let i = 0; i <= along; i++) for (let k = 0; k <= round; k++) {
      const u = i / along, a = k / round * 2 * PI, [x, y, z] = wall(u, a, inwards + rough * (hills(u * 26, cos(a) * 2.2 + 5, 4) + hills(u * 26 + 9, sin(a) * 2.2, 4) - 0.94));
      at.push(x, y, z); shade(c, u, a); tone.push(c.r, c.g, c.b);
      if (i && k) { const p = (i - 1) * (round + 1) + k - 1, q = i * (round + 1) + k - 1; index.push(...(inwards ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1])); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('color', new T.Float32BufferAttribute(tone, 3)); g.setIndex(index); g.computeVertexNormals();
    return g;
  };
  const outer = tube(0, 0.0009, (to, u, a) => to.set('#efe3c8').lerp(new T.Color('#c59a63'), 0.55 * smooth((0.2 - u) / 0.2) + 0.22 * noise(u * 34, a * 2.1)));
  const inner = tube(BONE.wall, 0.0022, (to, u, a) => to.set('#f0d6a8').lerp(new T.Color('#c98d55'), 0.62 * hills(u * 30, a * 2.4, 4) + 0.12));
  // the cut: the wall's own thickness, all the way round, at both ends
  const ring = u => { const at = [], tone = [], index = []; for (let k = 0; k <= round; k++) { const a = k / round * 2 * PI; at.push(...wall(u, a), ...wall(u, a, BONE.wall)); c.set('#fff3da'); tone.push(c.r, c.g, c.b, c.r, c.g, c.b); if (k) { const p = k * 2 - 2; index.push(p, p + 1, p + 2, p + 2, p + 1, p + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('color', new T.Float32BufferAttribute(tone, 3)); g.setIndex(index); g.computeVertexNormals(); return g; };
  // the struts, thicker where they grow out of the wall; none crosses the middle, so that one sees all the way through
  const struts = [];
  for (let i = 0; i < 17; i++) {
    const u = 0.95 - i * 0.052 - 0.012 * r(), a = i * 2.42 + r() * 0.6, span = 1.05 + 0.75 * r(), from = v3(...wall(u, a, BONE.wall * 0.9)), to = v3(...wall(max(0.02, u - 0.02 - 0.035 * r()), a + span, BONE.wall * 0.9));
    const line = new T.LineCurve3(from, to), g = new T.TubeGeometry(line, 18, 1, 9, false), p = g.attributes.position, o = v3(0, 0, 0), q = v3(0, 0, 0), thin = 0.0010 + 0.0007 * r();
    for (let k = 0; k <= 18; k++) { line.getPoint(k / 18, o); const w = thin + 0.0042 * abs(2 * k / 18 - 1) ** 5; for (let m = 0; m <= 9; m++) { const j = k * 10 + m; q.fromBufferAttribute(p, j).sub(o).multiplyScalar(w).add(o); p.setXYZ(j, q.x, q.y, q.z); } }
    g.computeVertexNormals(); g.deleteAttribute('uv'); const tone = new Float32Array(p.count * 3); c.set('#f4deb6'); for (let j = 0; j < p.count; j++) tone.set([c.r, c.g, c.b], j * 3); g.setAttribute('color', new T.BufferAttribute(tone, 3)); struts.push(g);
  }
  // the sun shines a little through so thin a wall
  const shell = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#d98f4a', emissiveIntensity: 0.34 });
  const rings = mergeGeometries([ring(0), ring(1)]); shell.side = T.DoubleSide;
  for (const [g, m] of [[outer, shell], [rings, shell], [inner, lit], [mergeGeometries(struts), lit]]) { const mesh = new T.Mesh(g, m); mesh.castShadow = m === shell; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh); }
  group.visible = false; scene.add(group);
  const X = v3(1, 0, 0);
  return {
    group,
    /** From the point `from` along the unit vector `way`. */
    set(from, way, roll = 0) { group.visible = true; group.position.copy(from); group.quaternion.setFromUnitVectors(X, way); group.rotateX(roll); group.updateMatrixWorld(true); return group; },
    /** The middle of the bone at the share u of its length, in the world. */
    along: u => group.localToWorld(v3(u * BONE.long, 0.012 * sin(u * PI) - 0.006, 0)),
    hide() { group.visible = false; },
  };
}
