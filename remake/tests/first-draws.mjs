// What a chapter makes the tablet build as the child watches. three's own renderer, on a context that draws nothing (fake-gl.mjs), is
// shown a chapter played by the harness (chapter-harness.mjs): first the warm-ups main.js gives it behind the start button, then the
// play. `seen` is every shader program the play built after them, each a moment the picture would stand still.
//
//   const draws = firstDraws();
//   await playUnattended(kafliN, { ..., draws });
//   assert.deepEqual(draws.seen, []);       // or { at, place, who } of each
//
// A frame is drawn only when it shows something new, or something old in a new way (another material, another number of lamps, a
// shadow it did not cast): nothing else can build a program, and a whole chapter is looked through in seconds. What is new is drawn
// wherever it stands, in the picture or beside it.
//
// The harness has the story, its props, its characters and chapter 4's valley, but not the painted forest, the baked story models or
// any texture: what is made of those is left to a walk in a browser.
import * as THREE from 'three';
import { fakeGl } from './fake-gl.mjs';
import { keepPrograms } from '../engine/keep-programs.js';
import { warmUp } from '../engine/warm-up.js';
import { warmDust } from '../engine/footstep-dust.js';

const label = object => {
  const names = [];
  for (let o = object; o && names.length < 4; o = o.parent) names.push(o.name || o.type);
  const { type, transparent, side, vertexColors } = object.material ?? {};
  const how = [transparent && 'see-through', side === THREE.DoubleSide && 'two sides', vertexColors && 'vertex colours',
    object.isInstancedMesh && 'crowd', object.instanceColor && 'tinted', object.morphTargetInfluences?.length && 'shape keys', object.isSkinnedMesh && 'skinned'];
  return `${names.join(' < ')} (${object.geometry?.type}, ${type}: ${how.filter(Boolean).join(', ') || 'plain'})`;
};

export function firstDraws() {
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const keep = keepPrograms(renderer);
  const seen = [];
  let now = null; // { at, place } while the play is drawn, null in a warm-up
  const drawOne = renderer.renderBufferDirect;
  renderer.renderBufferDirect = (...args) => {
    const before = built.length;
    drawOne.apply(renderer, args);
    if (now && built.length > before) seen.push({ ...now, who: label(args[4]) });
  };
  const draw = made => {
    warmUp({ info: renderer.info, getContext: () => context, render: (...args) => { renderer.render(...args); keep(); } }, made.scene, made.camera, made);
    made.dispose?.();
  };
  /**
   * As main.js: the start place, a place the story cuts to in view, all that is in the scene at the start with what the story makes
   * along the way, each later place, and the whole once more for a chapter that makes something later (chapter.later).
   */
  async function warm(world, locations) {
    const { chapter, scene, camera, location } = world;
    const one = (made, objects = []) => draw({ scene, camera, objects: [...objects, ...(made?.objects ?? [])], dispose: () => made?.dispose() });
    const thePlace = async (name, first) => {
      const forest = await locations.prepare(name), here = world.forest;
      if (first) await chapter.locations[name].ready?.(world, forest);
      here.group.visible = false;
      forest.group.visible = true;
      world.forest = forest;
      forest.update?.(0, world.clock.time);
      one(chapter.warmUp?.(world, { place: name }), [forest.group]);
      forest.group.visible = false;
      here.group.visible = true;
      world.forest = here;
    };
    while (world.loading?.size) await Promise.allSettled([...world.loading]); // the files the script's setup asked for
    one(chapter.warmUp?.(world, { place: location }));
    for (const name of chapter.readyFirst ?? []) await thePlace(name, true);
    if (chapter.things) {
      const made = [warmDust(world), await chapter.things(world)].filter(Boolean);
      one({ objects: [scene], dispose: () => made.forEach(m => m.dispose()) });
    }
    for (const name of chapter.prepare ?? []) await thePlace(name, false);
    if (chapter.later?.make) one(chapter.warmUp?.(world, { place: null }));
  }
  const known = new Set(), fresh = [];
  /** What the frame shows that no frame before it did. */
  function look(scene) {
    fresh.length = 0;
    let lamps = '';
    scene.traverseVisible(o => { if (o.isLight) lamps += o.type[0] + (o.castShadow ? '+' : ''); });
    lamps += scene.fog ? scene.fog.type ?? scene.fog.constructor.name : '';
    scene.traverseVisible(o => {
      if (!o.material || o.count === 0) return;
      for (const m of [o.material].flat()) {
        const way = `${o.id} ${m.uuid} ${m.version} ${o.castShadow} ${lamps}`;
        if (known.has(way)) continue;
        known.add(way);
        fresh.push(o);
      }
    });
    return fresh;
  }
  function play({ world, t }) {
    const news = look(world.scene).map(o => [o, o.frustumCulled]);
    if (!news.length) return;
    for (const [o] of news) o.frustumCulled = false;
    now = { at: +t.toFixed(1), place: world.location };
    renderer.render(world.scene, world.camera);
    keep();
    now = null;
    for (const [o, culled] of news) o.frustumCulled = culled;
  }
  let warmed = false;
  return {
    seen, built, renderer,
    onFrame(frame) {
      if (warmed) return void play(frame);
      warmed = true;
      return warm(frame.world, frame.locations).then(() => play(frame)); // the harness waits
    },
  };
}
