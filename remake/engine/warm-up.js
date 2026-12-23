import * as THREE from 'three';
import { applyFog } from './fog.js';

// The warm-up draw. The first frame that draws a material builds its shader programs, and on ANGLE's D3D11 backend (the laptop's
// Edge and Chrome; the tablet's Chrome has the same kind of cost) that takes 0.2 to 0.6 s of a frame. renderer.compile() and
// compileAsync() leave most of it to the first draw, so only a draw pays it. A chapter's first play would stall wherever something
// is drawn for the first time (the first blink, the ride, the critters, the glade's glimmer) and each stall makes the music jump.
// So the warm-up draws all of it once where nobody sees a frame: behind the start button, and in a change of place while the
// screen is black (main.js keeps the fade over the canvas meanwhile).
//
//   warmUp(renderer, scene, camera, { objects, shots })  -> { draws, ms, programs }
//
//   objects  Object3Ds to draw in every shot whatever their state: each, everything under it and everything above it is shown
//            and not frustum-culled for the warm-up, wherever it stands (an actor not yet in the story, a saddle not yet popped
//            on, eyelids that show only while shut, a throwaway flower). A mesh that only takes part in the shadow pass (it hides
//            itself in onAfterShadow, as the forest's and the characters' casters do) is left to that pass, which shows it.
//   shots    the views to draw: { position, target, fov } (vectors or [x, y, z]; fov the vertical lens) or a function that poses
//            the camera, and whatever goes with the view (the shadow's focus, the forest's culling). With none it draws the camera
//            as it is.
//
// Each draw renders the whole scene with the shadow pass, into the canvas: three picks the tone mapping and the output colour
// space by render target, so a draw into a target of its own would build other programs than the ones the game draws with.
// Afterwards every flag and the camera are as they were, and a 1-pixel read waits for the GPU, so what the draws cost is paid
// here. `programs` is how many shader programs the draws built.
//
// What was built stays: three lets a program go with the last material that draws with it, and a burst of sparkles or a shower of
// leaves throws its material away with itself, so every one of them built its shader again in view, 10 to 50 ms of a frame on the
// laptop. So the warm-up counts as one more that draws with each (`usedTimes`).
const ownShadow = THREE.Object3D.prototype.onAfterShadow;
const held = new WeakSet();
function hold(programs) {
  for (const program of programs ?? []) {
    if (held.has(program)) continue;
    held.add(program);
    program.usedTimes++;
  }
}
const vec = (value, out) => (Array.isArray(value) ? out.fromArray(value) : out.copy(value));

export function warmUp(renderer, scene, camera, { objects = [], shots = [], shadow = true } = {}) {
  const started = performance.now();
  const programsBefore = renderer.info.programs?.length ?? 0;
  const flags = new Map(); // object -> { visible, frustumCulled }: what to put back
  const keep = o => { if (!flags.has(o)) flags.set(o, { visible: o.visible, frustumCulled: o.frustumCulled }); };
  const was = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), up: camera.up.clone(), fov: camera.fov, zoom: camera.zoom };
  const wasShadowAuto = renderer.shadowMap?.autoUpdate;
  const target = new THREE.Vector3();
  let draws = 0;
  try {
    applyFog(scene);
    if (!shadow && renderer.shadowMap) renderer.shadowMap.autoUpdate = false;
    for (const root of objects) {
      for (let o = root.parent; o; o = o.parent) {
        keep(o);
        o.visible = true;
      }
      root.traverse(o => {
        if (o.onAfterShadow !== ownShadow) return; // a shadow-only caster: its pass shows it
        keep(o);
        o.visible = true;
        o.frustumCulled = false;
      });
    }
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
      if (shadow && renderer.shadowMap) renderer.shadowMap.needsUpdate = true; // in case the shadow map is drawn on demand
      renderer.render(scene, camera);
      draws++;
    }
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    hold(renderer.info.programs);
  } finally {
    if (!shadow && renderer.shadowMap && wasShadowAuto !== undefined) renderer.shadowMap.autoUpdate = wasShadowAuto;
    for (const [o, f] of flags) {
      o.visible = f.visible;
      o.frustumCulled = f.frustumCulled;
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
