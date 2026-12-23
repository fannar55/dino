// Everyone in the film: the game's own friends at their real lengths, and the class. The rigs are the credits ride's (chapters/
// ferdin-cast.js): pose(name, { x, y, z, yaw, clip, time, … }) puts anyone anywhere at any moment of a clip, the same every time.
import * as T from 'three';
import { createActor } from '../../engine/actor.js';
import { createCast } from '../../chapters/ferdin-cast.js';
import { WET } from './vott.js';

const MODELS = {
  egill: 'egill', flugedla: 'pteranodon', kambedla: 'stegosaurus', mosi: 'mosi', sloedla: 'parasaurolophus',
  gramedla: 'trex', uggedla: 'spinosaurus', thorsedla: 'brontosaurus',
};
/** The lengths the script counts in (metres): nose to tail, Flugeðla from wing tip to wing tip, Egill from head to heel. */
export const LENGTH = { egill: 1.2, flugedla: 6, kambedla: 7, mosi: 9, sloedla: 9, gramedla: 12, uggedla: 14, thorsedla: 22 };
// How each is measured: standing still, Flugeðla with her wings out.
const MEASURE = { flugedla: { clip: 'glide', time: 1, axis: 'z' }, egill: { clip: 'idle', time: 0, axis: 'y' } };

/** The box round a posed rig, read from every vertex where its bones put it. */
export function boxOf(root) {
  const box = new T.Box3(), v = new T.Vector3();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isSkinnedMesh || o.material.name === 'eyelids' || !o.visible) return;
    o.skeleton.update();
    const n = o.geometry.attributes.position.count;
    for (let i = 0; i < n; i++) box.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld));
  });
  return box;
}

const ready = new WeakSet();
/** The rigs are made without shadows (the ride has its own); this film's cast and take them. */
function shade(root) {
  if (ready.has(root)) return root;
  ready.add(root);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  return root;
}

export async function createFriends({ renderer, scene, sun }) {
  const world = { renderer, scene, lighting: { sun }, actors: new Map(), heightAt: () => 0 };
  await Promise.all(Object.entries(MODELS).map(async ([name, file]) => {
    world.actors.set(name, await createActor(world, { name, url: new URL(`../../assets/characters/${file}.glb`, import.meta.url).href }));
  }));
  for (const actor of world.actors.values()) actor.root.removeFromParent(); // only their rigs are filmed
  const cast = createCast(world, scene);
  // Egill speaks in this film: his film rig wears the skin he has in the game, with its wet eyes and its lips, and the two numbers that
  // move them are caught as the skin is compiled.
  const face = { speech: null, expression: null }, wet = { value: 0 }, parts = { value: null }; // how wet he is, and which part of him is hair and clothes (vott.js)
  { const skinOf = root => { let found = null; root.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'Egill skin') found ??= o; }); return found; };
    const own = skinOf(world.actors.get('egill').model).material, skin = own.clone();
    skin.onBeforeCompile = (shader, gl) => { own.onBeforeCompile(shader, gl); face.speech = shader.uniforms.uSpeech; face.expression = shader.uniforms.uExpression; Object.assign(shader.uniforms, { uWet: wet, uParts: parts }); shader.fragmentShader = 'uniform float uWet; uniform sampler2D uParts;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>', WET); };
    skin.customProgramCacheKey = () => 'bekkjarmynd-egill';
    skinOf(cast.pose('egill', { h: 1 })).material = skin; }
  const heights = {}; // the bind height that gives each its real length
  const size = {};
  for (const name of Object.keys(MODELS)) {
    const m = MEASURE[name] ?? { clip: 'idle', time: 0, axis: 'x' };
    const box = boxOf(cast.pose(name, { h: 1, clip: m.clip, time: m.time, rim: 0 })).getSize(new T.Vector3());
    heights[name] = LENGTH[name] / box[m.axis];
    size[name] = box.multiplyScalar(heights[name]).toArray().map(n => Math.round(n * 100) / 100);
  }
  cast.begin();
  const clips = Object.fromEntries([...world.actors].map(([name, actor]) => [name, [...actor.clips.values()].map(c => [c.name, Math.round(c.duration * 100) / 100])]));
  return {
    world, cast, heights, size, clips, parts,
    begin() { cast.begin(); this.face(0); wet.value = 0; },
    /** Egill wet through, 0 to 1. */
    soak(amount) { wet.value = amount; },
    /** Egill's face: how open his mouth is, his brows up, his smile (each 0 to 1), as engine/pose/egill-speech.js. */
    face(open, brow = 0, smile = 0) { if (!face.speech) return; face.speech.value = Math.min(1, Math.max(0, open) * 1.18) ** 1.18; face.expression.value[0] = brow; face.expression.value[1] = smile; },
    /** `scale` over 1 makes a friend larger than life (never used where anyone is measured). */
    pose(name, { scale = 1, ...options } = {}) { return shade(cast.pose(name, { rim: 0, ...options, h: heights[name] * scale })); },
    point: cast.point,
  };
}
