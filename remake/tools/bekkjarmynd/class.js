// Egill's class: seventeen classmates made of four models, the owner's three new children (krakkar.js) and Egill's own, each in hair,
// skin and clothes of its own (krakkar.js knows which part of each is which). Caps are things of their own: they sit on a head, are
// pulled off, or fly away in the wind.
import * as T from 'three';
import { createCast } from '../../chapters/ferdin-cast.js';
import { boxOf, LENGTH } from './friends.js';
import { createChildren } from './krakkar.js';
import { WET } from './vott.js';

const HEAD = 'varying vec3 vDye; uniform vec3 uHair, uTop, uTrousers, uBoots, uSkin; uniform float uStripes; uniform vec3 uStripe; uniform sampler2D uParts; uniform float uWet; uniform vec4 uMean; uniform vec3 uEye[2], uAcross[2], uDown[2], uLid[2];\n';
// The painted light and shade stay (the grey of what was there), the colour is new; one below zero leaves that part as it was painted.
const DYE = `#include <map_fragment>
  {
    vec4 part = texture2D(uParts, vMapUv);
    vec3 was = pow(diffuseColor.rgb, vec3(1. / 2.2));
    float grey = dot(was, vec3(.3, .59, .11));
    vec4 lit = clamp(vec4(grey) / uMean, 0., 1.7);
    vec3 out_ = diffuseColor.rgb;
    if (uSkin.x >= 0.) {
      float skin = 1. - clamp(part.x + part.y + part.z + part.w, 0., 1.);
      for (int i = 0; i < 2; i++) { // not the eyes
        vec3 d = vDye - uEye[i]; float a = dot(d, uAcross[i]) / uLid[i].x, v = dot(d, uDown[i]); v /= v < 0. ? uLid[i].y : uLid[i].z;
        skin *= smoothstep(.72, 1.05, a * a + v * v);
      }
      out_ = mix(out_, out_ * uSkin, skin);
    }
    if (uHair.x >= 0.) out_ = mix(out_, uHair * pow(lit.x, 1.5), part.x);
    if (uTop.x >= 0.) out_ = mix(out_, (uStripes > .5 ? mix(uTop, uStripe, step(.5, fract(vDye.y * 11.))) : uTop) * pow(lit.y, 1.8), part.y);
    if (uTrousers.x >= 0.) out_ = mix(out_, uTrousers * pow(lit.z, 1.8), part.z);
    if (uBoots.x >= 0.) out_ = mix(out_, uBoots * pow(lit.w, 1.7), part.w);
    diffuseColor.rgb = out_;
  }`;
// Under a cap the hair lies flat: what would stand out through the wool is drawn in to just inside it.
const PRESS = `#include <begin_vertex>
  vDye = position;
  if (uPress > 0.) {
    vec3 c = (uCapIn * vec4(position, 1.)).xyz;
    if (c.y > -.05) { float r = length(c / vec3(.150, .146, .144)), k = mix(1., min(1., .97 / max(r, .001)), uPress * smoothstep(-.05, .0, c.y)); transformed = (uCapOut * vec4(c * k, 1.)).xyz; }
  }`;

// Where a cap sits on each unposed head: place, how far it leans back (radians), its size.
const CAP = { egill: [[-0.008, 0.99, 0], 0.22, 0.87], flettur: [[-0.004, 0.98, 0], 0.22, 0.9], krullur: [[0, 1.0, 0], 0.2, 0.9], 'svart-har': [[-0.006, 0.968, 0], 0.22, 0.9] };

const BLOND = '#e8c27c', BROWN = '#7a4a2a', DARK = '#33221b', BLACK = '#1d1a1c', RED = '#c0602c', ASH = '#a98a66';
// Who: the model, then what is in another colour than the model's own. `skin` is a share of what is painted.
const TAN = [0.70, 0.60, 0.52], DEEP = [0.42, 0.30, 0.23], FAIR = [1.55, 1.95, 2.25], WARM = [0.62, 0.55, 0.52];
export const PUPILS = [
  { who: 'flettur' },
  { who: 'svart-har', cap: '#e9782f' },
  { who: 'krullur' },
  { who: 'egill', hair: RED, top: '#3d74b8', trousers: '#4a4f5c', boots: '#e7e1d4', cap: '#d8413f' },
  { who: 'flettur', hair: BLOND, top: '#3a86c8', trousers: '#3a86c8', boots: '#e9782f' },
  { who: 'svart-har', hair: BROWN, top: '#d8413f', trousers: '#3f5878', boots: '#3b3f49' },
  { who: 'krullur', top: '#e2659a', trousers: '#6a5a9a', boots: '#f0b32f' },
  { who: 'svart-har', skin: DEEP, top: '#f0b32f', trousers: '#46566a', boots: '#b8432f' },
  { who: 'flettur', hair: DARK, skin: TAN, top: '#7f52b8', trousers: '#3d4a66', boots: '#e2659a' },
  { who: 'egill', hair: DARK, skin: TAN, top: '#e9782f', trousers: '#4c5f4c', boots: '#e7e1d4' },
  { who: 'flettur', hair: RED, top: '#3f9a63', trousers: '#6b5a49', boots: '#4a5a86', cap: '#f0b32f' },
  { who: 'svart-har', hair: BLOND, top: '#2c9aa0', trousers: '#8a5a3a', boots: '#3b3f49' },
  { who: 'krullur', hair: '#5c2f1c', skin: FAIR, top: '#58a8dc', trousers: '#c43a56', boots: '#4a5a86' },
  { who: 'egill', hair: BROWN, top: '#86b440', trousers: '#4a4f5c', boots: '#f0b32f' },
  { who: 'flettur', hair: ASH, top: '#e2659a', trousers: '#e2659a', boots: '#fdf2d8' },
  { who: 'svart-har', skin: WARM, top: '#5a5fc4', trousers: '#7a6a55', boots: '#e7e1d4', cap: '#3f9a63' },
  { who: 'krullur', hair: BLACK, skin: [0.72, 0.62, 0.58], top: '#d8413f', trousers: '#3b3f49', boots: '#3f9a63' },
];

/** Seventeen classmates. pose(i, options) as the friends' pose, in Egill's own height unless `tall` says otherwise. */
export async function createClass({ world, scene, height, parts = {} }) {
  const children = await createChildren(world), bald = new T.Color(-1, -1, -1);
  parts.value = children.get('egill').parts;
  const colour = tone => (!tone ? bald : Array.isArray(tone) ? new T.Color(...tone) : new T.Color(tone));
  const pupils = PUPILS.map((look, i) => {
    const child = children.get(look.who), cast = createCast({ actors: new Map([['egill', child.actor]]) }, scene);
    const root = cast.pose('egill', { h: 1 });
    let body, lids;
    root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material.name === 'eyelids') lids = o; else if (o.isSkinnedMesh && !body) body = o; } });
    if (lids) lids.castShadow = false;
    const [at, lean, wide] = CAP[look.who], seat = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(0, 0, lean)), new T.Vector3(wide, wide, wide));
    const press = { value: 0 }, wet = { value: 0 }, material = body.material, before = material.onBeforeCompile, eyes = body.userData.face?.eyes ?? [], v3 = key => eyes.map(e => new T.Vector3(...e[key]));
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${key} bekkjarfélagi`;
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      Object.assign(shader.uniforms, {
        uHair: { value: colour(look.hair) }, uTop: { value: colour(look.top) }, uTrousers: { value: colour(look.trousers) }, uBoots: { value: colour(look.boots) },
        uSkin: { value: colour(look.skin) }, uStripes: { value: look.stripe ? 1 : 0 }, uStripe: { value: colour(look.stripe ?? '#ffffff') },
        uPress: press, uWet: wet, uCapIn: { value: seat.clone().invert() }, uCapOut: { value: seat }, uParts: { value: child.parts }, uMean: { value: new T.Vector4(...child.mean.map(m => m || 1)) },
        uEye: { value: v3('centre') }, uAcross: { value: v3('right') }, uDown: { value: v3('down') }, uLid: { value: eyes.map(e => new T.Vector3(e.halfWidth, e.top, e.bottom)) },
      });
      shader.vertexShader = 'varying vec3 vDye; uniform float uPress; uniform mat4 uCapIn, uCapOut;\n' + shader.vertexShader.replace('#include <begin_vertex>', PRESS);
      shader.fragmentShader = HEAD + shader.fragmentShader.replace('#include <map_fragment>', DYE).replace('#include <roughnessmap_fragment>', WET);
    };
    material.needsUpdate = true;
    if (lids && look.skin) lids.material.color.copy(colour(look.skin));
    const head = body.skeleton.bones.find(b => b.name === 'Head'), onHead = new T.Matrix4().multiplyMatrices(body.skeleton.boneInverses[body.skeleton.bones.indexOf(head)], seat);
    const cap = look.cap ? capOf(look.cap) : null;
    if (cap) { cap.matrixAutoUpdate = false; cap.visible = false; scene.add(cap); }
    root.visible = false;
    // no two the same height: a class of six-year-olds; the measure itself is always Egill's length
    const tall = 1 + 0.055 * Math.sin(i * 2.7 + 0.5);
    return { cast, root, cap, tall, press, wet, head, onHead, who: look.who };
  });
  const place = new T.Matrix4();
  return {
    size: pupils.length,
    begin() { for (const p of pupils) { p.cast.begin(); if (p.cap) p.cap.visible = false; p.press.value = 0; p.wet.value = 0; } },
    /** `cap: false` leaves the cap off (put it elsewhere with cap(i, matrix)). */
    pose(i, { tall = pupils[i].tall, cap = true, ...options } = {}) {
      const p = pupils[i], root = p.cast.pose('egill', { rim: 0, time: i * 0.77, ...options, h: height * tall });
      if (p.cap) { p.press.value = cap ? 1 : 0; p.cap.visible = cap && root.visible; if (cap) p.cap.matrix.multiplyMatrices(p.head.matrixWorld, p.onHead); }
      return root;
    },
    point: (i, anchor) => pupils[i].cast.point('egill', anchor),
    /** The place of a cap on this one's head just now (a world matrix), and the cap itself put anywhere. */
    headgear: i => place.clone().multiplyMatrices(pupils[i].head.matrixWorld, pupils[i].onHead),
    cap(i, matrix, press = 0) { const p = pupils[i]; p.cap.visible = true; p.cap.matrix.copy(matrix); p.press.value = press; },
    /** Lays this one's hair flat, as under a cap (somebody else's cap on its head). */
    press(i, amount) { pupils[i].press.value = amount; },
    /** Wet through, 0 to 1. */
    wet(i, amount) { pupils[i].wet.value = amount; },
    /** After its bones were moved on: the cap follows the head. */
    dress(i) { const p = pupils[i]; if (p.cap?.visible) p.cap.matrix.multiplyMatrices(p.head.matrixWorld, p.onHead); },
    capped: pupils.flatMap((p, i) => (p.cap ? [i] : [])),
    who: i => pupils[i].who,
    root: i => pupils[i].root,
  };
}

/** A knitted cap with a turned-up edge and a pompom, in the head's own metres. */
function capOf(tone) {
  const group = new T.Group(), wool = new T.MeshStandardMaterial({ color: tone, roughness: 0.95 }), light = new T.MeshStandardMaterial({ color: new T.Color(tone).lerp(new T.Color('#ffffff'), 0.35), roughness: 0.95 });
  const knit = (g, deep, ribs) => { // ribs all the way round
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) || 1, k = 1 + deep * Math.cos(Math.atan2(z, x) * ribs) * Math.min(1, r / 0.08); p.setX(i, x * k); p.setZ(i, z * k); }
    g.computeVertexNormals();
    return g;
  };
  wool.side = T.DoubleSide;
  const dome = new T.Mesh(knit(new T.SphereGeometry(0.156, 180, 22, 0, Math.PI * 2, 0, Math.PI * 0.52), 0.018, 30), wool);
  dome.scale.set(1.03, 0.98, 0.99);
  const edge = new T.Mesh(knit(new T.TorusGeometry(0.153, 0.021, 12, 200).rotateX(Math.PI / 2), 0.022, 38), light);
  edge.scale.set(1.04, 1.45, 1.0);
  const pom = new T.Mesh(new T.IcosahedronGeometry(0.038, 3), light);
  pom.position.y = 0.176;
  group.add(dome, edge, pom);
  group.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  return group;
}

/** A child lying on its back in the measuring row: its head at the left, exactly one Egill long from x to x + 1.2, on the ground at z. */
export function lying(options, height) {
  return { pitch: 90, yaw: 0, tall: 1, time: 0, ...options, y: (options.y ?? 0) + 0.108 * (height / LENGTH.egill), x: options.x + height };
}
export { boxOf };
