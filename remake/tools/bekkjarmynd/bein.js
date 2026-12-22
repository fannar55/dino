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
  for (let i = 0; i < 9; i++) {
    const u = 0.93 - i * 0.088 - 0.02 * r(), a = i * 2.42 + r() * 0.6, span = 1.25 + 0.5 * r(), from = v3(...wall(u, a, 0)), to = v3(...wall(max(0.06, u - 0.03 - 0.04 * r()), a + span, 0));
    const way = to.clone().sub(from).normalize(), past = 0.008; from.addScaledVector(way, -past); to.addScaledVector(way, past); // its ends run on into the wall
    const line = new T.LineCurve3(from, to), long = from.distanceTo(to), rows = 60, sides = 18, g = new T.TubeGeometry(line, rows, 1, sides, false), p = g.attributes.position, o = v3(0, 0, 0), q = v3(0, 0, 0), thin = 0.00085 + 0.0005 * r();
    for (let k = 0; k <= rows; k++) {
      line.getPoint(k / rows, o); const s = k / rows * long, w = thin + min(0.005, 0.0019 * Math.exp(-(min(s, long - s) - past) / 0.0030));
      for (let m = 0; m <= sides; m++) { // its foot spreads over the wall and never stands out through it
        const j = k * (sides + 1) + m; q.fromBufferAttribute(p, j).sub(o).multiplyScalar(w).add(o);
        const uu = min(1, max(0, q.x / BONE.long)), mid = 0.012 * sin(uu * PI) - 0.006, aa = Math.atan2(q.z, q.y - mid), far = Math.hypot(q.z, q.y - mid), most = wide(uu) * (1 + 0.07 * cos(2 * aa + 0.6)) - BONE.wall + 0.0016;
        if (far > most) { q.y = mid + cos(aa) * most; q.z = sin(aa) * most; }
        p.setXYZ(j, q.x, q.y, q.z);
      }
    }
    g.computeVertexNormals(); g.deleteAttribute('uv'); const tone = new Float32Array(p.count * 3); c.set('#eecf9c'); for (let j = 0; j < p.count; j++) tone.set([c.r, c.g, c.b], j * 3); g.setAttribute('color', new T.BufferAttribute(tone, 3)); struts.push(g);
  }
  // the sun shines through so thin a wall, most on its own side (up); fine fibres run along the bone
  const shell = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#ffb765', emissiveIntensity: 1, side: T.DoubleSide });
  lit.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vPlace;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPlace = position;');
    shader.fragmentShader = `varying vec3 vPlace;
      float bHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float bNoise(vec3 p) { p += 200.; vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + 1.), f.x), f.y), f.z); }
      ` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float fibre = bNoise(vPlace * vec3(26., 330., 330.)) * .6 + bNoise(vPlace * vec3(60., 900., 900.)) * .4, patches = bNoise(vPlace * vec3(34., 70., 70.));
      diffuseColor.rgb *= .62 + .42 * fibre + .22 * patches;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lamp = .16 + .52 * smoothstep(-.035, .04, vPlace.y - .3 * vPlace.z) ;
      totalEmissiveRadiance *= vColor * vColor * lamp * (.55 + .5 * fibre + .35 * patches);`)
      .replace('#include <normal_fragment_maps>', `
      { float bump = fibre * .00045 + patches * .0012;
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
        vec3 slope = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2); normal = normalize(abs(det) * normal - slope * .9); }`);
  };
  const rings = mergeGeometries([ring(0), ring(1)]); shell.side = T.DoubleSide;
  for (const [g, m] of [[outer, shell], [rings, shell], [inner, lit], [mergeGeometries(struts), lit]]) { const mesh = new T.Mesh(g, m); mesh.castShadow = m === shell; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh); }
  group.visible = false; scene.add(group);
  const X = v3(1, 0, 0);
  return {
    group,
    /** Whether it throws a shadow (not on the eye that looks into it, once the camera is inside). */
    shades(on) { for (const m of group.children) m.castShadow = on && m.material === shell; },
    /** From the point `from` along the unit vector `way`. */
    set(from, way, roll = 0) { group.visible = true; group.position.copy(from); group.quaternion.setFromUnitVectors(X, way); group.rotateX(roll); group.updateMatrixWorld(true); return group; },
    /** The middle of the bone at the share u of its length, in the world. */
    along: u => group.localToWorld(v3(u * BONE.long, 0.012 * sin(u * PI) - 0.006, 0)),
    hide() { group.visible = false; },
  };
}
