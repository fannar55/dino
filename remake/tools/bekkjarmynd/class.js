// Egill's class. Until the owner's three new children come, all of them are Egill's own model with other hair and other clothes: the
// skin, the hair, the shirt, the trousers and the shoes are told apart where they sit on the unposed body and by their colour.
import * as T from 'three';
import { createCast } from '../../chapters/ferdin-cast.js';
import { boxOf, LENGTH } from './friends.js';

const DYE_HEAD = 'varying vec3 vDye; uniform vec3 uHair, uShirt, uTrousers, uShoes, uSkin; uniform float uStripes; uniform vec3 uStripe;\n';
const DYE = `#include <map_fragment>
  {
    vec3 was = pow(diffuseColor.rgb, vec3(1. / 2.2)); // as painted
    float y = vDye.y, warm = (was.r - was.g) / max(was.r, .001), light = max(was.r, max(was.g, was.b));
    float cloth = 1. - smoothstep(.165, .215, warm);
    float front = smoothstep(.015, .045, vDye.x), low = 1. - smoothstep(.985, 1.0, y);
    float eyes = front * step(.88, y) * step(y, .975) * step(abs(vDye.z), .09); // the whites of the eyes are as pale as the hair
    float face = max(eyes, front * low * step(abs(vDye.z), .112));
    float pale = 1. - mix(smoothstep(.24, .30, warm), smoothstep(.20, .235, warm), front);
    float hair = smoothstep(.835, .86, y) * (1. - face) * max(pale, step(1.035, y));
    float shirt = step(.50, y) * step(y, .868) * (1. - hair) * cloth * step(.42, light);
    float trousers = step(.085, y) * step(y, .60) * (1. - shirt) * smoothstep(.02, -.03, warm);
    float shoes = step(y, .125) * (1. - trousers);
    float skin = (1. - hair) * (1. - shirt) * (1. - trousers) * (1. - shoes) * smoothstep(.10, .17, warm);
    float grey = dot(was, vec3(.3, .59, .11));
    vec3 out_ = diffuseColor.rgb;
    if (uSkin.x < .99) out_ = mix(out_, uSkin * pow(clamp(grey / .73, 0., 1.35), 1.55) * mix(vec3(1.), diffuseColor.rgb / max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .001) * vec3(.62, 1.02, 1.42), .35), skin);
    out_ = mix(out_, uHair * pow(clamp(grey / .84, 0., 1.15), 2.0), hair);
    vec3 weave = uShirt;
    if (uStripes > .5) weave = mix(uShirt, uStripe, step(.5, fract(y * 15.)) );
    out_ = mix(out_, weave * pow(clamp(grey / .84, 0., 1.12), 1.7), shirt);
    out_ = mix(out_, uTrousers * pow(clamp(grey / .36, 0., 1.5), 1.6), trousers);
    out_ = mix(out_, uShoes * pow(clamp(grey / .42, 0., 1.5), 1.5), shoes);
    diffuseColor.rgb = out_;
  }`;

// hair, skin, shirt, trousers, shoes, a second colour for stripes, a cap
const BLOND = '#e8c27c', BROWN = '#7a4a2a', DARK = '#33221b', BLACK = '#1d1a1c', RED = '#b9552a', ASH = '#a98a66';
export const PUPILS = [
  { hair: BROWN, shirt: '#d8413f', trousers: '#3f5878', shoes: '#f3efe6' },
  { hair: BLACK, skin: '#8a5a3c', shirt: '#f0b32f', trousers: '#35506e', shoes: '#c23c3c' },
  { hair: RED, shirt: '#3f9a63', trousers: '#6b5a49', shoes: '#4a5a86' },
  { hair: BLOND, shirt: '#4a9fd6', trousers: '#4a4f5c', shoes: '#e7e1d4', cap: '#d8413f' },
  { hair: DARK, skin: '#c98d62', shirt: '#8d5fc0', trousers: '#465a78', shoes: '#f0b32f' },
  { hair: ASH, shirt: '#ffffff', stripe: '#3d74b8', trousers: '#8a4242', shoes: '#3b3f49' },
  { hair: BLACK, shirt: '#e9782f', trousers: '#4c5f4c', shoes: '#e7e1d4' },
  { hair: BROWN, shirt: '#2c9aa0', trousers: '#5b4a6d', shoes: '#d8413f', cap: '#f0b32f' },
  { hair: BLOND, shirt: '#e2659a', trousers: '#3f5878', shoes: '#f3efe6' },
  { hair: DARK, skin: '#6e452e', shirt: '#fdf2d8', stripe: '#d8413f', trousers: '#3d4f69', shoes: '#4a9fd6' },
  { hair: RED, shirt: '#5a74c4', trousers: '#7a6a55', shoes: '#3b3f49' },
  { hair: BROWN, shirt: '#86b440', trousers: '#4a4f5c', shoes: '#f0b32f' },
  { hair: BLOND, shirt: '#c43a56', stripe: '#fdf2d8', trousers: '#3f5878', shoes: '#6b4a34', cap: '#3f9a63' },
  { hair: BLACK, skin: '#c98d62', shirt: '#4a9fd6', trousers: '#8a5a3a', shoes: '#f3efe6' },
  { hair: ASH, shirt: '#f0b32f', trousers: '#56607a', shoes: '#c23c3c' },
  { hair: DARK, shirt: '#e4e8ea', trousers: '#476f8c', shoes: '#3f9a63' },
  { hair: BROWN, shirt: '#7a55b0', stripe: '#f0b32f', trousers: '#4a4f5c', shoes: '#e7e1d4' },
];

/** Seventeen classmates. pose(i, options) as the friends' pose, in Egill's own height unless `tall` says otherwise. */
export function createClass({ world, scene, height }) {
  const egill = world.actors.get('egill');
  const colour = tone => new T.Color(tone);
  const pupils = PUPILS.map((look, i) => {
    const cast = createCast({ actors: new Map([['egill', egill]]) }, scene);
    const root = cast.pose('egill', { h: 1 });
    let body;
    root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.isSkinnedMesh && !body) body = o; } });
    const material = body.material, before = material.onBeforeCompile;
    material.customProgramCacheKey = () => 'bekkjarfélagi';
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      Object.assign(shader.uniforms, {
        uHair: { value: colour(look.hair) }, uShirt: { value: colour(look.shirt) }, uTrousers: { value: colour(look.trousers) }, uShoes: { value: colour(look.shoes) },
        uSkin: { value: look.skin ? colour(look.skin) : new T.Color(1, 1, 1) }, uStripes: { value: look.stripe ? 1 : 0 }, uStripe: { value: colour(look.stripe ?? '#ffffff') },
      });
      shader.vertexShader = 'varying vec3 vDye;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDye = position;');
      shader.fragmentShader = DYE_HEAD + shader.fragmentShader.replace('#include <map_fragment>', DYE);
    };
    material.needsUpdate = true;
    const head = body.skeleton.bones.find(b => b.name === 'Head');
    const cap = look.cap ? capOf(look.cap) : null;
    if (cap) { // it sits on the unposed head, and then goes with it
      const at = new T.Matrix4().compose(new T.Vector3(-0.006, 0.985, 0), new T.Quaternion().setFromEuler(new T.Euler(0, 0, 0.2)), new T.Vector3(1, 1, 1));
      cap.applyMatrix4(new T.Matrix4().multiplyMatrices(body.skeleton.boneInverses[body.skeleton.bones.indexOf(head)], at));
      head.add(cap);
    }
    root.visible = false;
    // no two the same height: a class of six-year-olds; the measure itself is always Egill's length
    const tall = 1 + 0.055 * Math.sin(i * 2.7 + 0.5);
    return { cast, root, cap, tall };
  });
  return {
    size: pupils.length,
    begin() { for (const p of pupils) p.cast.begin(); },
    pose(i, { tall = pupils[i].tall, ...options } = {}) { return pupils[i].cast.pose('egill', { rim: 0, time: i * 0.77, ...options, h: height * tall }); },
    point: (i, anchor) => pupils[i].cast.point('egill', anchor),
    cap: i => pupils[i].cap,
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
  const dome = new T.Mesh(knit(new T.SphereGeometry(0.156, 180, 22, 0, Math.PI * 2, 0, Math.PI * 0.52), 0.018, 30), wool);
  dome.scale.set(1.03, 0.98, 0.99);
  const edge = new T.Mesh(knit(new T.TorusGeometry(0.153, 0.021, 12, 200).rotateX(Math.PI / 2), 0.022, 38), light);
  edge.scale.set(1.04, 1.45, 1.0);
  const pom = new T.Mesh(new T.IcosahedronGeometry(0.038, 3), light);
  pom.position.y = 0.176;
  group.add(dome, edge, pom);
  group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return group;
}

/** A child lying on its back in the measuring row: its head at the left, exactly one Egill long from x to x + 1.2, on the ground at z. */
export function lying(options, height) {
  return { pitch: 90, yaw: 0, tall: 1, time: 0, ...options, y: (options.y ?? 0) + 0.108 * (height / LENGTH.egill), x: options.x + height };
}
export { boxOf };
