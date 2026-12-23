// The land round the school: the slope the photographer climbs, the town below the fence, the bay and the mountains over it.
import * as T from 'three';
import { seededRandom } from '../../engine/random.js';
import { builder, paint, painted, noise, hills, ridges, v3 } from './kit.js';

const { sin, cos, max, min, abs, PI } = Math;
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
const pick = (r, list) => list[Math.floor(r() * list.length)];

/** The yard's asphalt (metres; x to the right, z toward the photographer) and the paved strip the children lie down on. */
export const YARD = { x0: -36, x1: 38, z0: -11.5, z1: 19, round: 5 };
export const STRIP = { z0: 1.2, z1: 4.2, slab: 0.6 }; // two slabs are one child
export const SEA = -15;

/** The ground's height: flat under the school and the yard, a hill towards the photographer, falling to the bay behind the fence. */
export function heightAt(x, z) {
  const rise = smooth((z - 23) / 42) * 14 + max(0, z - 60) * 0.08;
  const fall = -smooth((-z - 25) / 26) * 8.4 - smooth((-z - 50) / 80) * 9.5;
  const out = smooth(max(abs(x - 1) - 40, z - 21, -z - 25) / 14);
  return rise + fall + (hills(x * 0.045 + 3, z * 0.045) - 0.48) * 2.6 * out;
}

const GROUND_GLSL = `
  varying vec3 vGround;
  uniform sampler2D uMarks;
  uniform vec4 uYard; uniform vec3 uStrip; uniform vec4 uPuddle; uniform vec4 uRings[8];
  float gHash(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
  float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + 1.), f.x), f.y); }
  float gHills(vec2 p) { return gNoise(p) * .5 + gNoise(p * 2.03 + 7.1) * .27 + gNoise(p * 4.1 + 3.7) * .15 + gNoise(p * 8.3) * .08; }
  float gBox(vec2 p, vec2 a, vec2 b, float r) { vec2 d = abs(p - (a + b) * .5) - (b - a) * .5 + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
  float puddle(vec2 p) { vec2 q = (p - uPuddle.xy) / uPuddle.zw; return length(q) + .34 * (gNoise(p * .9 + 4.) - .5) + .16 * (gNoise(p * 2.3) - .5) - 1.; }
  // rings on its water, each (x, z, seconds since it began, how strong): the slope of the surface at p
  vec2 ringSlope(vec2 p) {
    vec2 s = vec2(0.);
    for (int i = 0; i < 8; i++) { vec4 r = uRings[i]; if (r.w <= 0. || r.z <= 0.) continue; vec2 d = p - r.xy; float l = max(length(d), .001), front = .72 * r.z, x = front - l;
      s += d / l * r.w * cos(x * 24.) * smoothstep(-.03, .05, x) * exp(-x * 2.1) * exp(-r.z * .95) / (1. + .8 * l); }
    return s;
  }
`;

/** The ground: grass, asphalt with its painted games, the paved strip and the puddle, in one mesh. */
export function ground(scene, marks, puddleAt) {
  const w = 360, d = 210, geometry = new T.PlaneGeometry(w, d, 300, 230).rotateX(-PI / 2).translate(0, 0, 0);
  const p = geometry.attributes.position;
  // closer lines near the yard
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w / 2), s = p.getZ(i) / (d / 2);
    const x = (u * 0.42 + u ** 3 * 0.58) * (w / 2), z = (s * 0.5 + s ** 3 * 0.5) * (d / 2) - 6;
    p.setXYZ(i, x, heightAt(x, z), z);
  }
  geometry.computeVertexNormals();
  const uniforms = {
    uMarks: { value: marks }, uYard: { value: new T.Vector4(YARD.x0, YARD.z0, YARD.x1, YARD.z1) },
    uStrip: { value: v3(STRIP.z0, STRIP.z1, STRIP.slab) }, uPuddle: { value: new T.Vector4(...puddleAt) }, uRings: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)) },
  };
  const material = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vGround;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGround = position;');
    shader.fragmentShader = GROUND_GLSL + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 at = vGround.xz;
      float far = distance(cameraPosition, vGround);
      float fine = 1. - smoothstep(14., 46., far);
      // grass
      float big = gHills(at * .09), mid = gHills(at * .6), small = gNoise(at * 9.) * .6 + gNoise(at * 23.) * .4;
      vec3 grass = mix(vec3(.105, .235, .035), vec3(.27, .40, .075), smoothstep(.25, .75, big * .6 + mid * .4));
      grass = mix(grass, vec3(.40, .45, .13), smoothstep(.62, .85, gHills(at * .21 + 9.)) * .45);
      grass *= .82 + .36 * mix(.5, small, fine);
      vec3 tone = grass;
      // asphalt
      float edge = gBox(at, uYard.xy, uYard.zw, ${YARD.round.toFixed(1)});
      float isYard = 1. - smoothstep(-.03, .03, edge);
      vec3 tar = mix(vec3(.27, .275, .285), vec3(.375, .37, .365), gHills(at * .23));
      tar *= .93 + .14 * gHills(at * 1.7);
      float close = 1. - smoothstep(5., 17., far);
      tar *= 1. + (gHash(floor(at * 95.)) - .5) * .17 * close + (gNoise(at * 47.) - .5) * .13 * fine;
      vec4 mark = texture2D(uMarks, (at - uYard.xy) / (uYard.zw - uYard.xy)); // the picture's top is the far side (flipY off)
      float worn = .72 + .28 * gNoise(at * 14.);
      tar = mix(tar, mark.rgb, mark.a * worn);
      // the paved strip: slabs of 60 cm
      float inStrip = smoothstep(uStrip.x - .015, uStrip.x + .015, at.y) * (1. - smoothstep(uStrip.y - .015, uStrip.y + .015, at.y));
      vec2 cell = vec2(at.x, at.y - uStrip.x) / uStrip.z, tile = floor(cell), joint = abs(fract(cell) - .5);
      vec3 stone = mix(vec3(.52, .50, .46), vec3(.64, .615, .56), gHash(tile)) * (.93 + .14 * gHills(at * 3.1));
      stone *= 1. + (gHash(floor(at * 55.)) - .5) * .12 * fine;
      stone *= 1. - .42 * smoothstep(.484, .494, max(joint.x, joint.y));
      tar = mix(tar, stone, inStrip);
      // the puddle and the damp round it
      float wet = puddle(at), isWet = 1. - smoothstep(-.02, .02, wet);
      tar *= 1. - .34 * (1. - smoothstep(.0, .26, wet));
      tar = mix(tar, vec3(.20, .33, .46), isWet);
      isWet *= isYard;
      tone = mix(grass * (1. - .35 * smoothstep(.5, .0, edge)), tar, isYard);
      diffuseColor.rgb *= tone;
      float gloss = isWet;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .04, gloss);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gloss * .45;')
      .replace('#include <normal_fragment_maps>', `
      if (gloss < .5) {
        float bump = (isYard > .5 ? gNoise(at * 38.) * .010 + gNoise(at * 90.) * .004 : gNoise(at * 7.) * .06 + gNoise(at * 21.) * .025) * fine;
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
        float det = dot(dx, r1);
        vec3 slope = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2);
        normal = normalize(abs(det) * normal - slope * .8);
      } else { vec2 ring = ringSlope(at); if (dot(ring, ring) > 0.) normal = normalize((viewMatrix * vec4(-ring.x, 1., -ring.y, 0.)).xyz); }`);
  };
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'ground';
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, uniforms };
}

/** The bay: teal by the shore, blue further out, with the wind's small waves. */
export function sea(scene) {
  const time = { value: 0 };
  const material = new T.MeshStandardMaterial({ color: '#2f7f97', roughness: 0.24 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader = 'varying vec3 vGround;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGround = position;');
    shader.fragmentShader = `varying vec3 vGround; uniform float uTime;
      float wHash(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
      float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + 1.), f.x), f.y); }
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 at = vGround.xz;
      float out_ = smoothstep(-70., -330., at.y);
      diffuseColor.rgb = mix(vec3(.050, .27, .29), vec3(.018, .115, .235), out_);
      float gust = wNoise(at * vec2(.012, .035) + 3.) * .6 + wNoise(at * vec2(.03, .09)) * .4;
      diffuseColor.rgb *= .8 + .45 * gust;`)
      .replace('#include <normal_fragment_maps>', `
      vec2 q = at * vec2(.35, .8);
      float e = .18;
      float h0 = wNoise(q + uTime * .5) + .5 * wNoise(q * 2.3 - uTime * .7);
      float hx = wNoise(q + vec2(e, 0.) + uTime * .5) + .5 * wNoise((q + vec2(e, 0.)) * 2.3 - uTime * .7);
      float hz = wNoise(q + vec2(0., e) + uTime * .5) + .5 * wNoise((q + vec2(0., e)) * 2.3 - uTime * .7);
      float calm = 1. / (1. + distance(cameraPosition, vGround) * .006);
      vec3 swell = normalize(vec3((h0 - hx) * .32 * calm, 1., (h0 - hz) * .32 * calm));
      normal = normalize((viewMatrix * vec4(swell, 0.)).xyz);`);
  };
  const mesh = new T.Mesh(new T.PlaneGeometry(2400, 900, 1, 1).rotateX(-PI / 2).translate(0, SEA, -470), material);
  mesh.name = 'sea';
  mesh.receiveShadow = false;
  scene.add(mesh);
  return t => { time.value = t; };
}

/** The mountains over the bay: a long one with a flat top and gullies full of snow, as over Kollafjörður, and bluer ones behind it. */
export function mountains(scene) {
  const all = new T.Group();
  scene.add(all);
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const range = (name, { x0, x1, z, deep, high, seed, snow, rock, foot, crags = 1, peaks = 0.3, nx = 900 }) => {
    const nz = 130, geometry = new T.PlaneGeometry(1, 1, nx, nz).rotateX(-PI / 2);
    const p = geometry.attributes.position, colour = new Float32Array(p.count * 3), rows = [];
    for (let i = 0; i < p.count; i++) {
      const along = p.getX(i) + 0.5, v = p.getZ(i) + 0.5, x = x0 + along * (x1 - x0); // v: 0 at the back, 1 at the shore
      const ends = smooth(along / 0.2) * smooth((1 - along) / 0.24);
      const u = min(1, (1 - v) / 0.66);
      const skyline = (1 - peaks) + peaks * (hills(x * 0.0061 + seed, 1.7, 3) * 1.25 + 0.42 * ridges(x * 0.0105 + seed * 2, 4.2, 3) - 0.1);
      const bend = 9 * (hills(x * 0.013, u * 3 + seed, 3) - 0.5);
      const gully = ridges((x + bend) * 0.021 + seed, 0.55 * u + seed, 4) * 0.8 + 0.2 * ridges((x + bend * 1.6) * 0.083 + seed, 1.5 * u + seed, 3); // high on the spurs, low in the gullies
      const rise = 0.42 * u ** 1.25 + 0.58 * smooth((u - 0.42) / 0.4);
      const cut = (0.58 - gully) * 0.34 * crags * smooth(u / 0.3) * (1 - smooth((u - 0.8) / 0.2) * 0.75);
      const h = max(0, high * ends * skyline * (rise - cut) + 1.6 * (hills(x * 0.05, v * 9 + seed, 3) - 0.5) * u + high * 0.034 * crags * (ridges(x * 0.105 + seed, u * 5.2 + seed, 3) - 0.35) * smooth(u / 0.25) * (1 - 0.6 * smooth((u - 0.82) / 0.1)));
      p.setXYZ(i, x, SEA - 1 + h, z + (v - 0.5) * deep);
      rows.push([x, u, h, gully]);
    }
    geometry.computeVertexNormals();
    const n = geometry.attributes.normal, c = new T.Color(), a = new T.Color(rock[0]), b = new T.Color(rock[1]), g = new T.Color(foot[0]), g2 = new T.Color(foot[1]), s = new T.Color('#f6faff');
    for (let i = 0; i < p.count; i++) {
      const [x, u, h, gully] = rows[i], y = h / high;
      // the lava layers: a few dark steps of uneven thickness that come and go along the mountain, with lighter scree between
      const w = h + 26 * hills(x * 0.009, h * 0.012, 3), stack = 0.5 + 0.24 * sin(w * 0.31 + seed) + 0.17 * sin(w * 0.83 + 2 * seed) + 0.1 * sin(w * 0.13 + 1);
      const layers = smooth((stack - 0.46) / 0.3) * smooth((hills(x * 0.017 + 7, h * 0.03, 3) - 0.34) / 0.22);
      c.copy(a).lerp(b, min(1, 0.26 + layers * 0.26 + 0.85 * (hills(x * 0.06, h * 0.13, 4) - 0.3)));
      c.multiplyScalar(0.80 + 0.5 * smooth((gully - 0.12) / 0.5));
      const rough = hills(x * 0.09, h * 0.13 + 3.1, 5) - 0.48;
      const green = smooth((0.37 - y + 0.62 * rough + 0.30 * (gully - 0.45)) / 0.07);
      c.lerp(g.clone().lerp(g2, smooth((hills(x * 0.07, h * 0.17, 4) - 0.3) / 0.35)).multiplyScalar(0.82 + 0.36 * smooth((gully - 0.1) / 0.5)), green);
      const white = smooth((y - snow + 0.66 * (0.45 - gully) + 0.46 * rough + 0.30 * smooth((u - 0.8) / 0.12)) / 0.035);
      c.lerp(s, white * 0.97);
      colour.set([c.r, c.g, c.b], i * 3);
    }
    geometry.setAttribute('color', new T.BufferAttribute(colour, 3));
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    all.add(mesh);
  };
  range('far mountains', { x0: -980, x1: 1000, z: -900, deep: 280, high: 168, seed: 4.2, snow: 0.52, crags: 1.15, peaks: 0.72, rock: ['#4d6b93', '#6a86aa'], foot: ['#5f86a0', '#6f95a4'] });
  range('the long mountain', { x0: -210, x1: 660, z: -560, deep: 300, high: 116, seed: 9.7, snow: 0.82, crags: 1, peaks: 0.34, rock: ['#3f526b', '#707a88'], foot: ['#5d8147', '#7d9656'] });
  range('the near hills', { x0: -700, x1: -130, z: -480, deep: 200, high: 54, seed: 21.4, snow: 1.5, crags: 0.6, peaks: 0.6, rock: ['#4e6a56', '#6f7f66'], foot: ['#5f8a49', '#86a45c'] });
  /** 1: as they are. Less: smaller over the water, as if further off, for a shot with a long lens. */
  return k => { all.scale.set(k, k, 1); all.position.y = (SEA - 1) * (1 - k); };
}

const ROOFS = ['#a8403f', '#46707f', '#4c6484', '#66805a', '#a9483c', '#c06a4b', '#5b6570', '#50606e'];
const WALLS = ['#f7ecd6', '#f3f1ea', '#f2cf8d', '#dfe7ea', '#eec9bb', '#cfe0d2', '#f6e3b4'];

/** The town between the school and the harbour, a church on its hill, the quay and the boats. */
export function town(scene) {
  const r = seededRandom('bærinn við voginn');
  const b = builder(paint({ roughness: 0.82 })), glass = builder(paint({ roughness: 0.18 }));
  const prism = (w, h, d) => {
    const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]);
    return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  };
  const house = (x, z, w, h, d, turn) => {
    const y = max(heightAt(x, z), SEA + 0.6), c = cos(turn), s = sin(turn), wall = pick(r, WALLS), roof = pick(r, ROOFS);
    const at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    b.plain(wall, x, y + h / 2 - 0.6, z, w, h + 1.2, d, { ry: turn });
    b.add(prism(w * 1.0, w * 0.42, d), wall, x, y + h, z, { ry: turn });
    for (const side of [-1, 1]) {
      const [rx, rz] = at(side * w * 0.262, 0), tilt = side * Math.atan2(w * 0.42, w / 2);
      b.plain(roof, rx, y + h + w * 0.222, rz, w * 0.70, 0.16, d + 0.5, { ry: turn, rz: -tilt });
    }
    if (r() < 0.6) { const [cx, cz] = at(w * 0.18, d * 0.2); b.plain('#efe6d6', cx, y + h + w * 0.42, cz, 0.55, 1.3, 0.55); }
    for (const [u, v, turned] of [[-w * 0.24, d / 2, 0], [w * 0.24, d / 2, 0], [w / 2, -d * 0.25, 1], [w / 2, d * 0.25, 1], [-w / 2, 0, 1]]) {
      const [gx, gz] = at(u, v);
      glass.plain('#33506b', gx, y + h * 0.58, gz, turned ? 0.08 : 1.1, 1.15, turned ? 1.1 : 0.08, { ry: turn });
      b.plain('#fffdf6', gx, y + h * 0.58, gz, turned ? 0.05 : 1.34, 1.38, turned ? 1.34 : 0.05, { ry: turn });
    }
  };
  for (let row = 0; row < 10; row++) for (let i = 0; i < 24; i++) {
    const z = -40 - row * 7.2 + (r() - 0.5) * 2, x = -130 + i * 11.4 + (row % 2) * 5.6 + (r() - 0.5) * 3.4;
    if (r() < 0.3 || (row < 1 && x > -34 && x < 40) || (abs(x - 26) < 26 && z < -88) || heightAt(x, z) < SEA + 0.5) continue;
    house(x, z, 5.4 + r() * 1.8, 2.7 + r() * 2.2, 6.2 + r() * 2.6, (r() < 0.5 ? 0 : PI / 2) + (r() - 0.5) * 0.24);
  }
  // the church
  { const x = 57, z = -47, y = heightAt(x, z) + 1.6;
    b.plain('#fbf7ec', x, y + 2.2, z, 6.4, 6.4, 13);
    b.add(prism(6.4, 3.7, 13), '#fbf7ec', x, y + 5.4, z);
    for (const side of [-1, 1]) b.plain('#a72f38', x + side * 1.72, y + 7.32, z, 4.9, 0.18, 13.6, { rz: -side * Math.atan2(3.7, 3.2) });
    b.plain('#fbf7ec', x, y + 5, z + 7.4, 3.6, 12, 3.6);
    b.add(new T.ConeGeometry(2.75, 6.6, 4).rotateY(PI / 4), '#a72f38', x, y + 14.2, z + 7.4);
    b.plain('#e7c65b', x, y + 18.3, z + 7.4, 0.16, 1.8, 0.16); b.plain('#e7c65b', x, y + 18.5, z + 7.4, 0.9, 0.16, 0.16);
    for (const h of [3, 7.6]) glass.plain('#33506b', x, y + h, z + 9.24, 1, 2, 0.1);
    for (let i = 0; i < 4; i++) glass.plain('#33506b', x + 3.24, y + 2.6, z - 4.4 + i * 2.9, 0.1, 2.5, 1.1);
  }
  // the quay, its sheds and the boats
  b.plain('#a79c8c', 26, SEA + 0.5, -104, 46, 1.6, 7); b.plain('#a79c8c', 46, SEA + 0.5, -120, 6, 1.6, 34);
  for (const [x, roof] of [[12, '#c4533a'], [20, '#2f7387'], [28, '#d9a441']]) { b.plain('#f3efe4', x, SEA + 3, -103, 6.6, 4, 5); b.add(prism(6.6, 2.1, 5.4), roof, x, SEA + 5, -103); }
  const boat = (x, z, long, turn, tone) => {
    const hull = new T.Shape([new T.Vector2(-long / 2, 0.2), new T.Vector2(-long / 2 + 0.3, -0.9), new T.Vector2(long * 0.36, -0.9), new T.Vector2(long / 2, 0.75), new T.Vector2(long * 0.1, 0.35)]);
    b.add(new T.ExtrudeGeometry(hull, { depth: long * 0.27, bevelEnabled: false }).translate(0, 0, -long * 0.135), tone, x, SEA + 0.75, z, { ry: turn });
    b.plain('#fffaf0', x - long * 0.12 * cos(turn), SEA + 1.8, z + long * 0.12 * sin(turn), long * 0.26, 1.5, long * 0.18, { ry: turn });
    b.stick('#f1e6cf', [x, SEA + 1, z], [x, SEA + 1 + long * 0.62, z], 0.09, 0.05);
  };
  boat(36, -115, 11, 1.5, '#c23b3b'); boat(56, -130, 13, 1.7, '#2a5d8f'); boat(4, -146, 9, 0.5, '#e6eee9'); boat(-22, -176, 10, -0.4, '#d98a2b'); boat(84, -205, 12, 0.2, '#2a7d74');
  b.mesh('town', scene); glass.mesh('town windows', scene);
}

/** Grass in tufts, the purple lupins of June, stones and birches. */
export async function plants(scene, keep) {
  const r = seededRandom('gróður við skólann');
  const blade = new T.BufferGeometry();
  { const at = [], tone = [], n = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + (i % 2) * 0.4, lean = 0.28 + (i % 3) * 0.13, h = 0.72 + (i % 4) * 0.12, w = 0.045;
      const dx = cos(a), dz = sin(a), bx = dx * 0.05, bz = dz * 0.05;
      const A = [bx - dz * w, 0, bz + dx * w], B = [bx + dz * w, 0, bz - dx * w], C = [bx + dx * lean * 0.45 - dz * w * 0.7, h * 0.6, bz + dz * lean * 0.45 + dx * w * 0.7], D = [bx + dx * lean * 0.45 + dz * w * 0.7, h * 0.6, bz + dz * lean * 0.45 - dx * w * 0.7], E = [bx + dx * lean, h, bz + dz * lean];
      for (const [p, k] of [[A, 0.42], [B, 0.42], [C, 0.86], [B, 0.42], [D, 0.86], [C, 0.86], [C, 0.86], [D, 0.86], [E, 1.12]]) { at.push(...p); tone.push(k, k, k); n.push(dx * 0.25, 0.94, dz * 0.25); }
    }
    blade.setAttribute('position', new T.Float32BufferAttribute(at, 3)); blade.setAttribute('color', new T.Float32BufferAttribute(tone, 3)); blade.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); }
  const place = (geometry, material, rows, shadow = false) => {
    const mesh = new T.InstancedMesh(geometry, material, rows.length), m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
    rows.forEach(([x, y, z, sx, sy, turn, tone], i) => { m.compose(v3(x, y, z), q.setFromAxisAngle(v3(0, 1, 0), turn), v3(sx, sy, sx)); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(tone)); });
    mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const green = ['#6f9d37', '#82ad44', '#5d8c33', '#95b850', '#74a03d', '#a5bd5e'];
  const rows = [];
  const free = (x, z) => {
    if (x > YARD.x0 - 0.35 && x < YARD.x1 + 0.35 && z > YARD.z0 - 0.35 && z < YARD.z1 + 0.35) {
      // inside the rounded corners there is still grass
      const cx = min(x - YARD.x0, YARD.x1 - x), cz = min(z - YARD.z0, YARD.z1 - z), k = YARD.round;
      if (!(cx < k && cz < k && Math.hypot(k - cx, k - cz) > k + 0.25)) return false;
    }
    return keep.every(([x0, x1, z0, z1]) => !(x > x0 && x < x1 && z > z0 && z < z1));
  };
  const sow = (n, x0, x1, z0, z1, tall) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!free(x, z)) continue; const lush = 0.55 + 0.9 * hills(x * 0.21, z * 0.21, 3); rows.push([x, heightAt(x, z) - 0.02, z, (0.55 + r() * 0.5) * (tall > 0.3 ? 0.62 : 0.46), tall * lush * (0.7 + r() * 0.6), r() * 6.3, pick(r, green)]); } };
  sow(15000, -46, 48, -29, -11, 0.26); sow(5000, -52, -36, -12, 24, 0.25); sow(5000, 38, 54, -12, 24, 0.25);
  sow(26000, -48, 50, 19, 48, 0.30); sow(9000, -50, 52, 48, 72, 0.36);
  place(blade, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9 }), rows);

  // lupins: a purple spike over a whorl of leaves
  const lupin = builder(paint());
  for (let i = 0; i < 7; i++) lupin.add(new T.ConeGeometry(0.075, 0.42, 4).rotateX(PI / 2).translate(0, 0, 0.2), '#5c8f45', 0, 0.2, 0, { ry: i * 0.9, rx: -0.35 });
  for (let i = 0; i < 9; i++) lupin.add(new T.IcosahedronGeometry(0.075 - i * 0.0062, 0), i > 6 ? '#b9a7e6' : '#ffffff', 0, 0.42 + i * 0.062, 0, { ry: i, scale: [1, 0.8, 1] });
  lupin.stick('#5c8f45', [0, 0, 0], [0, 0.5, 0], 0.018);
  const spike = lupin.mesh('lupin').geometry;
  const lup = [];
  const bank = (n, x, z, sx, sz) => { for (let i = 0; i < n; i++) { const a = r() * 6.3, d = Math.sqrt(r()), px = x + cos(a) * d * sx, pz = z + sin(a) * d * sz; if (free(px, pz)) lup.push([px, heightAt(px, pz), pz, 0.85 + r() * 0.5, 0.85 + r() * 0.55, r() * 6.3, pick(r, ['#6a52c9', '#7b60d6', '#5a48b8', '#8a72e0'])]); } };
  bank(230, 22, -27.5, 13, 2.2); bank(130, -2, -28, 6, 1.6); bank(260, -30, 33, 9, 6); bank(300, 27, 36, 11, 7); bank(120, 44, 4, 3.4, 8);
  place(spike, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), lup, true);

  const stones = builder(paint({ roughness: 0.95 }));
  for (let i = 0; i < 70; i++) {
    const x = (r() - 0.5) * 100, z = r() < 0.4 ? -26 - r() * 6 : 23 + r() * 40;
    if (!free(x, z)) continue;
    const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, seed = r() * 99;
    for (let k = 0; k < p.count; k++) { const s = 0.78 + 0.42 * noise(p.getX(k) * 1.7 + seed, p.getZ(k) * 1.7 + p.getY(k)); p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.7, p.getZ(k) * s); }
    g.computeVertexNormals();
    stones.add(g, pick(r, ['#8b8d8c', '#77797c', '#9b9a92']), x, heightAt(x, z) + 0.02, z, { ry: r() * 6, scale: 0.16 + r() ** 3 * 0.75 });
  }
  stones.mesh('stones', scene);

  const trees = [[-38.5, -14, 6.4], [-41, -7, 5.4], [-39.6, 1.5, 7.2], [-42, 9, 5.6], [-4.4, -20.4, 5.4], [-1.6, -22.0, 6.6], [27.4, -19.6, 5.6], [31.4, -20.6, 7.0], [41, -9, 6.6], [43.5, -1, 5.4], [42, 9.5, 6.8], [-27, 27, 5.6], [36, 28, 6], [-37, -22, 7], [44, -17, 6], [-15, 33, 5.2]];
  for (let kind = 0; kind < 4; kind++) {
    const { wood, leaves } = birch(seededRandom(`birki ${kind}`));
    const mine = trees.filter((_, i) => i % 4 === kind).map(([x, z, h]) => [x, heightAt(x, z) - 0.03, z, h, h, r() * 6.3, '#ffffff']);
    place(wood, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), mine, true);
    place(leaves, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide }), mine.map(row => [...row.slice(0, 6), pick(r, ['#ffffff', '#f4ffe0', '#fbffee'])]), true);
  }
  return {};
}

/** One birch, a metre high: a bent white trunk with dark marks, branches that hang a little at their tips, and leaves one by one. */
function birch(r) {
  const wood = builder(null), at = [], n = [], tone = [], c = new T.Color();
  const bend = [0, (r() - 0.5) * 0.05, (r() - 0.5) * 0.07, (r() - 0.5) * 0.09], bendZ = [0, (r() - 0.5) * 0.05, (r() - 0.5) * 0.07, (r() - 0.5) * 0.09];
  const spine = new T.CatmullRomCurve3([0, 0.33, 0.66, 0.97].map((y, i) => v3(bend[i], y, bendZ[i])));
  const limb = (curve, r0, r1, steps, sides) => { // a tapering branch
    const g = new T.TubeGeometry(curve, steps, 1, sides, false), p = g.attributes.position, q = new T.Vector3(), o = new T.Vector3();
    for (let i = 0; i <= steps; i++) { curve.getPointAt(i / steps, o); const w = r0 + (r1 - r0) * (i / steps) ** 0.8; for (let k = 0; k <= sides; k++) { const j = i * (sides + 1) + k; q.fromBufferAttribute(p, j).sub(o).multiplyScalar(w).add(o); p.setXYZ(j, q.x, q.y, q.z); } }
    return g;
  };
  wood.add(limb(spine, 0.021, 0.004, 46, 9), '#f1ead9');
  const crown = v3(0, 0.62, 0), leaf = (p, size) => {
    const out = p.clone().sub(crown).multiply(v3(1, 0.8, 1)).normalize(), side = v3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), down = v3((r() - 0.5) * 0.9, -0.75 - r() * 0.5, (r() - 0.5) * 0.9).normalize();
    side.addScaledVector(down, -side.dot(down)).normalize();
    const lit = 0.62 + 0.5 * min(1, max(0, (p.y - 0.3) / 0.6)) * (0.6 + 0.4 * r());
    c.set(pick(r, ['#6f9d33', '#82ad3e', '#5c8b2e', '#98bb4b', '#77a639'])).multiplyScalar(lit);
    const tip = p.clone().addScaledVector(down, size * 1.25), l = p.clone().addScaledVector(down, size * 0.5).addScaledVector(side, size * 0.46), q = p.clone().addScaledVector(down, size * 0.5).addScaledVector(side, -size * 0.46);
    const face = out.lerp(v3(0, 1, 0), 0.25).add(v3((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5)).normalize();
    for (const a of [p, l, q, l, tip, q]) { at.push(a.x, a.y, a.z); n.push(face.x, face.y, face.z); tone.push(c.r, c.g, c.b); }
  };
  const count = 19;
  for (let i = 0; i < count; i++) {
    const y = 0.27 + 0.66 * (i / (count - 1)), a = i * 2.4 + r() * 0.7, long = 0.30 * Math.sqrt(max(0.05, 1 - (y - 0.36) ** 2 / 0.46)) * (0.75 + r() * 0.4), root = spine.getPointAt(min(0.99, y / 0.97));
    const dir = v3(cos(a), 0, sin(a)), tip = root.clone().addScaledVector(dir, long).add(v3(0, long * (0.62 - 0.35 * r()), 0));
    const mid = root.clone().lerp(tip, 0.5).add(v3(0, long * 0.16, 0)), end = tip.clone().addScaledVector(dir, long * 0.16).add(v3(0, -long * 0.18, 0));
    const curve = new T.CatmullRomCurve3([root, mid, tip, end]);
    wood.add(limb(curve, 0.0072 * (1.2 - y * 0.7), 0.0012, 12, 5), y < 0.6 ? '#cdbda6' : '#9c7f66');
    for (let k = 0; k < 4; k++) { // twigs
      const u = 0.38 + 0.17 * k, from = curve.getPointAt(min(1, u)), b = a + (k % 2 ? 1 : -1) * (0.7 + r() * 0.6), reach = long * (0.5 - 0.07 * k), to = from.clone().add(v3(cos(b) * reach, reach * (0.35 - r() * 0.5), sin(b) * reach));
      const twig = new T.CatmullRomCurve3([from, from.clone().lerp(to, 0.5).add(v3(0, reach * 0.12, 0)), to]);
      wood.add(limb(twig, 0.0022, 0.0007, 5, 4), '#8d6f58');
      for (let q = 0; q < 34; q++) { const p = twig.getPointAt(min(1, 0.12 + 0.88 * r())); leaf(p.add(v3((r() - 0.5) * 0.075, (r() - 0.5) * 0.06, (r() - 0.5) * 0.075)), 0.021 + r() * 0.012); }
    }
    for (let q = 0; q < 40; q++) leaf(curve.getPointAt(0.42 + 0.58 * r()).add(v3((r() - 0.5) * 0.07, (r() - 0.5) * 0.06, (r() - 0.5) * 0.07)), 0.022 + r() * 0.012);
  }
  const mesh = wood.mesh('birch').geometry, p = mesh.attributes.position, k = mesh.attributes.color;
  for (let i = 0; i < p.count; i++) { // the bark's dark marks and its rough black foot
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    if (Math.hypot(x, z) > 0.07 || k.getX(i) < 0.7) continue;
    const mark = noise(a * 1.3 + 9, y * 74) > 0.72 ? 0.3 : 1, foot = 0.35 + 0.65 * smooth((y - 0.015 + 0.03 * noise(a * 2, 3)) / 0.06);
    k.setXYZ(i, k.getX(i) * mark * foot, k.getY(i) * mark * foot, k.getZ(i) * mark * foot);
  }
  const leaves = new T.BufferGeometry();
  leaves.setAttribute('position', new T.Float32BufferAttribute(at, 3)); leaves.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); leaves.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
  return { wood: mesh, leaves };
}
