// What a chapter makes the tablet build as the child watches. three's own renderer, on a context that draws nothing (fake-gl.mjs), is
// shown a chapter played by the harness (chapter-harness.mjs): first the warm-ups main.js gives it behind the start button, then the
// play. `seen` is every shader program the play built after them, each a moment the picture would stand still.
//
//   const draws = firstDraws();
//   await playUnattended(kafliN, { ..., onFrame: draws.onFrame });
//   assert.deepEqual(draws.seen, []);       // or { at, place, who } of each
//
// The harness has the story, its props and its characters, but not the painted forest, the baked story models or any texture: what is
// made of those is left to a walk in a browser.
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

export function firstDraws({ every = 3 } = {}) {
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const keep = keepPrograms(renderer);
  const seen = [];
  let now = null, frame = 0; // now: { at, place } while the play is drawn, null in a warm-up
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
  /** As main.js: the start place, all that is in the scene there with what the story makes along the way, then each later place's. */
  function warm(world) {
    const { chapter, scene, camera, location } = world;
    const one = (made, objects = made?.objects) => draw({ scene, camera, objects, dispose: () => made?.dispose() });
    one(chapter.warmUp?.(world, { place: location }));
    if (chapter.things) {
      const made = [warmDust(world), chapter.things(world)].filter(Boolean);
      one({ objects: [scene], dispose: () => made.forEach(m => m.dispose()) });
    }
    for (const place of [...(chapter.readyFirst ?? []), ...(chapter.prepare ?? []), null]) one(chapter.warmUp?.(world, { place }));
  }
  return {
    seen, built,
    onFrame({ world, t }) {
      if (frame === 0) warm(world);
      if (frame++ % every) return;
      now = { at: +t.toFixed(1), place: world.location };
      renderer.render(world.scene, world.camera);
      keep();
      now = null;
    },
  };
}
