import * as THREE from 'three';
import { applyFog } from './fog.js';

// The warm-up draw. The first frame that draws a material builds its shader programs, and on ANGLE's D3D11 backend (the laptop's
// Edge and Chrome; the tablet's Chrome has the same kind of cost) that takes 0.2 to 0.6 s of a frame. A chapter's first play would
// stall wherever something is drawn for the first time (the first blink, the ride, the critters, the glade's glimmer) and each
// stall makes the music jump. So the warm-up draws all of it once where nobody sees a frame: behind the start button, and in a
// change of place while the screen is black (main.js keeps the fade over the canvas meanwhile). Before the draws their shaders are
// asked for all at once (buildAhead, below): that takes most of the wait away, and the draw the rest of it (the shadow's shaders,
// the first use of each, what is sent to the graphics card).
//
//   warmUp(renderer, scene, camera, { objects, shots })  -> { draws, ms, programs }
//
//   objects  Object3Ds to draw in every shot whatever their state: each, everything under it and everything above it is shown
//            and not frustum-culled for the warm-up, wherever it stands (an actor not yet in the story, a saddle not yet popped
//            on, eyelids that show only while shut, a throwaway flower). A crowd or a pool that has nobody in it yet is drawn with
//            one, and casts its shadow though none of them is in the sun (world/critters/crowd.js: userData.casts). A mesh that
//            only takes part in the shadow pass (it hides itself in onAfterShadow, as the forest's and the characters' casters
//            do) is left to that pass, which shows it.
//   shots    the views to draw: { position, target, fov } (vectors or [x, y, z]; fov the vertical lens) or a function that poses
//            the camera, and whatever goes with the view (the shadow's focus, the forest's culling). With none it draws the camera
//            as it is.
//
// Each draw renders the whole scene with the shadow pass, into the canvas: three picks the tone mapping and the output colour
// space by render target, so a draw into a target of its own would build other programs than the ones the game draws with.
// Afterwards every flag and the camera are as they were, and a 1-pixel read waits for the GPU, so what the draws cost is paid
// here. `programs` is how many shader programs the draws built; they stay built when the throwaways are thrown away
// (engine/keep-programs.js).
const { onBeforeShadow: noBefore, onAfterShadow: ownShadow } = THREE.Object3D.prototype;
const vec = (value, out) => (Array.isArray(value) ? out.fromArray(value) : out.copy(value));

/** Whether a mesh casts a shadow in a warm-up. */
export const castsShadow = mesh => mesh.castShadow || Boolean(mesh.userData.casts);

export function warmUp(renderer, scene, camera, { objects = [], shots = [], shadow = true } = {}) {
  const started = performance.now();
  const programsBefore = renderer.info.programs?.length ?? 0;
  const flags = new Map(); // object -> { visible, frustumCulled, castShadow, count, instances, before }: what to put back
  const keep = o => { if (!flags.has(o)) flags.set(o, { visible: o.visible, frustumCulled: o.frustumCulled, castShadow: o.castShadow, count: o.count, instances: o.geometry?.instanceCount, before: o.onBeforeShadow }); };
  // Every shadow is cast with one material they all share, changed for each mesh (its sides, its map), and three does not notice every
  // such change: a mesh is drawn with the shader of the one before it, and its own is built later, when another goes before it. So
  // here each asks for its own.
  const asksForItsOwn = before => function (...args) {
    args[5].needsUpdate = true;
    before.apply(this, args);
  };
  const was = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), up: camera.up.clone(), fov: camera.fov, zoom: camera.zoom };
  const wasShadowAuto = renderer.shadowMap?.autoUpdate;
  const target = new THREE.Vector3();
  const show = () => {
    for (const root of objects) {
      for (let o = root.parent; o; o = o.parent) {
        keep(o);
        o.visible = true;
      }
      root.traverse(o => {
        if (o.onAfterShadow !== ownShadow && !o.userData.casts) return; // a shadow-only caster: its pass shows it
        keep(o);
        o.visible = true;
        o.frustumCulled = false;
        o.castShadow = castsShadow(o);
        o.onBeforeShadow = asksForItsOwn(flags.get(o).before);
        if (o.count === 0) o.count = 1; // three hands the GPU no draw for none, and only a draw pays for all of it
        if (o.geometry?.instanceCount === 0) o.geometry.instanceCount = 1;
      });
    }
  };
  let draws = 0;
  try {
    applyFog(scene);
    if (!shadow && renderer.shadowMap) renderer.shadowMap.autoUpdate = false;
    for (const shot of shots.length ? shots : [null]) {
      if (typeof shot === 'function') shot(camera);
      else if (shot) {
        vec(shot.position, camera.position);
        camera.up.set(0, 1, 0);
        camera.lookAt(vec(shot.target, target));
        if (shot.fov) {
          camera.fov = shot.fov;
          camera.updateProjectionMatrix();
        }
      }
      camera.updateMatrixWorld();
      show(); // once the view is ready: what goes with it may hide them again (the forest, as it is culled for the view)
      if (shadow && renderer.shadowMap) renderer.shadowMap.needsUpdate = true; // in case the shadow map is drawn on demand
      renderer.render(scene, camera);
      draws++;
    }
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  } finally {
    if (!shadow && renderer.shadowMap && wasShadowAuto !== undefined) renderer.shadowMap.autoUpdate = wasShadowAuto;
    for (const [o, f] of flags) {
      o.visible = f.visible;
      o.frustumCulled = f.frustumCulled;
      o.castShadow = f.castShadow;
      if (f.before === noBefore) delete o.onBeforeShadow;
      else o.onBeforeShadow = f.before;
      if (f.count === 0) o.count = 0;
      if (f.instances === 0) o.geometry.instanceCount = 0;
    }
    camera.position.copy(was.position);
    camera.quaternion.copy(was.quaternion);
    camera.up.copy(was.up);
    camera.fov = was.fov;
    camera.zoom = was.zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  return { draws, ms: performance.now() - started, programs: (renderer.info.programs?.length ?? 0) - programsBefore };
}

/**
 * The shaders of everything under `roots`, shown or not, built side by side before the draws that need them. A draw builds its own and
 * holds the page until it is done, one after another; a driver that can (KHR_parallel_shader_compile) builds many at a time when it
 * is asked for them ahead, and the page goes on meanwhile: chapter 3's 87 took 20 s of the laptop before the start button showed, and
 * 6 s so. They are asked for `slice` ms a frame, `atOnce()` of them at a time (a draw waits for the queue before its own, and not every
 * driver that says many builds many), and `tick()` waits for the next frame. Resolves with how many there were to build once they are
 * done, or `alive()` is false, or none has been done for `most` ms: the draws build what is left, as they do all of it on a driver
 * that builds one at a time.
 */
export async function buildAhead(renderer, scene, camera, roots, { tick, slice = 8, atOnce = () => 12, most = 8000, alive = () => true }) {
  if (!renderer.extensions.has('KHR_parallel_shader_compile')) return 0;
  const { programs } = renderer.info, before = programs.length;
  const underWay = () => programs.reduce((sum, program) => sum + (program.isReady() ? 0 : 1), 0);
  /** Until fewer than `few` are under way. */
  const untilUnder = async few => {
    const until = performance.now() + most;
    while (alive() && performance.now() < until && underWay() >= few) await tick();
  };
  let from = performance.now();
  for (const [mesh] of warmParts(roots)) {
    if (!alive()) break;
    renderer.compile(mesh, camera, scene);
    await untilUnder(atOnce());
    if (performance.now() - from < slice) continue;
    await tick();
    from = performance.now();
  }
  await untilUnder(1);
  return programs.length - before;
}

/**
 * The parts of a warm-up drawn a frame each (main.js: a place drawn before the start button shows, so the picture never holds long):
 * the meshes under `roots`, grouped by the shaders they draw with (their materials, their shadow's, and how they draw them:
 * skinned, instanced, with morph frames, each with its own), a few a part, a skinned one alone (the first draw of a mesh uploads
 * it). Meshes that share a material but not a shader are parts of their own: each part's frame builds only its own shaders.
 */
export function warmParts(roots) {
  const groups = new Map();
  for (const root of roots) {
    root.traverse(o => {
      if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
      const frames = o.geometry?.morphAttributes?.position?.length ?? 0;
      const key = [...[o.material].flat(), o.customDepthMaterial, o.customDistanceMaterial].filter(Boolean).map(m => m.uuid).join()
        + (o.isSkinnedMesh ? ' skinned' : '') + (o.isInstancedMesh ? ' instanced' : '')
        + (frames ? ` morph ${frames}${o.morphTexture ? ' each' : ''}` : '');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    });
  }
  return [...groups.values()].flatMap(meshes => {
    const most = meshes[0].isSkinnedMesh ? 1 : 4;
    return Array.from({ length: Math.ceil(meshes.length / most) }, (_, i) => meshes.slice(i * most, (i + 1) * most));
  });
}
