import * as THREE from 'three';
import { simplify } from './simplify.js';
import { FEATHER } from './eyelids.js';

// Characters at lower detail: distance LODs and low-poly shadow casters.
//
// At real sizes the wide shots hold three big characters far from the camera: in the wide lineup
// Grameðla (39k triangles) and Mosi (24k) are about 450 and 380 px across and Egill (20k) about
// 80 px, and their sun shadows drew all of it again. That frame was 349k triangles; the shot budget
// is 250k, shadow pass included (STYLE.md section 11).
//
// Every skinned mesh of 4000 triangles or more gets two simpler index buffers over its own vertex
// buffers (engine/simplify.js with its seams kept, so UVs, normals and skin weights stay exact):
// half the triangles, within 0.1 % of its size, and a quarter, within 0.25 %. updateCharacterLods()
// picks one by the size on screen (the bind-pose bounding box's diagonal): the half below 700 px,
// the quarter below 200 px, which keeps the difference at about a pixel or less (on average a tenth
// of one). The quarter also casts the sun shadow, bound to the same bones (within 2 to 3 cm
// on Grameðla, under a shadow texel), and only takes part in the shadow pass; the full skin still
// receives shadows.
//
// A character out of the frame is not drawn at all (the actors' meshes are never frustum-culled by
// three, whose bounds would be the bind pose's): each bone of the skin has a sphere that holds every
// vertex it moves, measured once in the bone's own frame, and the skin is shown only while one of
// those spheres, where the bones are now, touches the view. So a character just past the edge of
// the frame costs nothing, and one whose tail or nose comes in is drawn from the frame it does. Its
// shadow caster stands beside the skin (as the eyelid shells do, eyelids.js), not under it, so it
// still casts while the skin is hidden: a character out of the frame can throw its shadow into it.
//
// The skin under each eyelid keeps every triangle at every level: the lid shells are cut from the full
// skin there (eyelids.js), so a shut lid sits on the same skin whatever level draws.
//
// The simplification runs once per model in a worker; until it is done the full mesh draws and
// casts. whenReady() resolves once every mesh asked for so far has its levels (captures wait).
// The LOD geometries share the source geometry's attributes: dispose only the source.

const LEVELS = [
  { ratio: 0.5, maxError: 0.001, below: 700 }, // fraction kept, error (of the diagonal), used below this many px
  { ratio: 0.25, maxError: 0.0025, below: 200 },
];
const HYSTERESIS = 0.08; // a level changes 8 % past its threshold, so it does not flicker
const MIN_TRIANGLES = 4000;
const BONE_REACH = 1.05; // a bone's sphere grown 5 %, and BONE_MARGIN more: a vertex two bones share stays inside
const BONE_MARGIN = 0.05; // m

let worker; // undefined until first asked for, null where module workers are not available
let workerIdle = null;
let nextJob = 1;
const jobs = new Map();
const pending = new Set();

function scheduleWorkerIdle() {
  if (workerIdle !== null) { clearTimeout(workerIdle); workerIdle = null; }
  if (!worker || jobs.size > 0) return;
  workerIdle = setTimeout(() => {
    workerIdle = null;
    if (worker && jobs.size === 0) {
      worker.terminate?.();
      worker = undefined; // restarts lazily if another character is prepared later
    }
  }, 5000);
  workerIdle.unref?.();
}

function startWorker() {
  if (typeof Worker === 'undefined') return null;
  try {
    const w = new Worker(new URL('./simplify-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      const job = jobs.get(data.id);
      if (!job) return;
      jobs.delete(data.id);
      if (data.error) job.reject(new Error(data.error));
      else job.resolve(data.levels);
      scheduleWorkerIdle();
    };
    w.onerror = event => {
      if (workerIdle !== null) { clearTimeout(workerIdle); workerIdle = null; }
      if (worker === w) worker = null; // broken worker: subsequent calls fall back to main thread
      try { w.terminate?.(); } catch {}
      for (const job of jobs.values()) job.reject(new Error(event.message || 'simplify worker failed'));
      jobs.clear();
    };
    return w;
  } catch {
    return null;
  }
}

function simplifyAsync(positions, index, options) {
  if (worker === undefined) worker = startWorker();
  if (!worker) return Promise.resolve().then(() => simplify(positions, index, options)); // on this thread
  if (workerIdle !== null) { clearTimeout(workerIdle); workerIdle = null; }
  const id = nextJob++;
  const transfer = [positions.buffer, index.buffer];
  if (options.skin?.indices?.buffer) transfer.push(options.skin.indices.buffer);
  if (options.skin?.weights?.buffer) transfer.push(options.skin.weights.buffer);
  if (options.keep?.buffer) transfer.push(options.keep.buffer);
  return new Promise((resolve, reject) => {
    jobs.set(id, { resolve, reject });
    try {
      worker.postMessage({ id, positions, index, options }, transfer);
    } catch (error) {
      jobs.delete(id);
      reject(error);
    }
  });
}

/**
 * The vertices of the skin triangles each eyelid shell is cut from: the same box round the eye as
 * buildLidGeometry in eyelids.js (its outline grown by the feather, and as deep), or null without eyes.
 */
function eyelidVertices(geometry, eyes) {
  if (!eyes?.length) return null;
  const position = geometry.attributes.position;
  const index = geometry.index.array;
  const keep = new Uint8Array(position.count);
  const p = new THREE.Vector3();
  for (const eye of eyes) {
    const centre = new THREE.Vector3().fromArray(eye.centre);
    const right = new THREE.Vector3().fromArray(eye.right);
    const down = new THREE.Vector3().fromArray(eye.down);
    const facing = new THREE.Vector3().fromArray(eye.normal);
    const grow = 1.1 * (1 + FEATHER);
    const reachU = grow * eye.halfWidth, reachTop = grow * eye.top, reachBottom = grow * eye.bottom;
    const depth = 0.8 * grow * Math.max(eye.halfWidth, eye.top, eye.bottom);
    for (let t = 0; t < index.length; t += 3) {
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, w0 = Infinity, w1 = -Infinity;
      for (let j = 0; j < 3; j++) {
        p.fromBufferAttribute(position, index[t + j]).sub(centre);
        const u = p.dot(right), v = p.dot(down), w = p.dot(facing);
        u0 = Math.min(u0, u); u1 = Math.max(u1, u);
        v0 = Math.min(v0, v); v1 = Math.max(v1, v);
        w0 = Math.min(w0, w); w1 = Math.max(w1, w);
      }
      if (u1 < -reachU || u0 > reachU || v1 < -reachTop || v0 > reachBottom || w1 < -depth || w0 > depth) continue;
      keep[index[t]] = 1; keep[index[t + 1]] = 1; keep[index[t + 2]] = 1;
    }
  }
  return keep;
}

// one Map<levelKey, Promise> per source geometry (actors of the same model share their geometry, while
// callers passing different `levels` configs — e.g. memory game's 3-level config — do not collide)
const levelsOf = new WeakMap();
const levelKeyOf = levels => levels.map(l => `${l.ratio}:${l.maxError}`).join('|');

// For each bone of a skin, how far from it the farthest vertex it moves lies (in the bone's own frame, so
// in metres of the model's bind pose), by source geometry: actors of the same model share it, and their
// skeletons have the same bind. A vertex one bone moves lies in that bone's sphere however it turns. A
// vertex several bones move lies where its weights blend the places each would put it, each in its own
// sphere: in their convex hull, which near a bent joint can reach a little outside the union of the
// spheres. The spheres are grown (BONE_REACH, BONE_MARGIN) to cover that in practice: sweeping the
// camera past the real Mosi, standing and in a swung pose, never hid him while any vertex was in the frame
// (lod.test). This assumes three's attached bind mode (the GLTFLoader's) and no morph targets on the skin.
const reachesOf = new WeakMap();
function boneReaches(mesh) {
  if (reachesOf.has(mesh.geometry)) return reachesOf.get(mesh.geometry);
  const { skeleton, bindMatrix } = mesh;
  const position = mesh.geometry.attributes.position;
  const skinIndex = mesh.geometry.attributes.skinIndex, skinWeight = mesh.geometry.attributes.skinWeight;
  const reaches = new Float32Array(skeleton.bones.length);
  const bound = new THREE.Vector3(), local = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    bound.fromBufferAttribute(position, i).applyMatrix4(bindMatrix);
    for (let k = 0; k < 4; k++) {
      if (!(skinWeight.getComponent(i, k) > 0)) continue;
      const b = skinIndex.getComponent(i, k);
      const r = local.copy(bound).applyMatrix4(skeleton.boneInverses[b]).length();
      if (r > reaches[b]) reaches[b] = r;
    }
  }
  reachesOf.set(mesh.geometry, reaches);
  return reaches;
}

/** [full, half, quarter] geometries for a skinned geometry; the simpler ones share its attributes. */
function lodGeometries(geometry, eyes, levels = LEVELS) {
  const key = levelKeyOf(levels);
  let byKey = levelsOf.get(geometry);
  if (byKey?.has(key)) return byKey.get(key);
  if (!byKey) { byKey = new Map(); levelsOf.set(geometry, byKey); }
  const position = geometry.attributes.position;
  const skinIndex = geometry.attributes.skinIndex, skinWeight = geometry.attributes.skinWeight;
  const positions = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    positions[i * 3] = position.getX(i); positions[i * 3 + 1] = position.getY(i); positions[i * 3 + 2] = position.getZ(i);
  }
  const indices = new Int32Array(position.count * 4), weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) for (let k = 0; k < 4; k++) {
    indices[i * 4 + k] = skinIndex.getComponent(i, k);
    weights[i * 4 + k] = skinWeight.getComponent(i, k);
  }
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const diagonal = geometry.boundingBox.getSize(new THREE.Vector3()).length();
  const options = { levels: levels.map(l => ({ ratio: l.ratio, maxError: l.maxError * diagonal })), skin: { indices, weights }, keep: eyelidVertices(geometry, eyes) };
  const promise = simplifyAsync(positions, Uint32Array.from(geometry.index.array), options).then(made => [
    geometry,
    ...made.map(({ corners, triangles, error }) => {
      const g = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) g.setAttribute(name, attribute);
      g.setIndex(new THREE.BufferAttribute(position.count < 65536 ? Uint16Array.from(corners) : corners, 1));
      g.boundingBox = geometry.boundingBox;
      g.boundingSphere = geometry.boundingSphere;
      g.userData.lod = { triangles, sourceTriangles: geometry.index.count / 3, error };
      return g;
    }),
  ]);
  byKey.set(key, promise);
  promise.catch(() => { if (byKey.get(key) === promise) byKey.delete(key); });
  return promise;
}

// The shadow casters only take part in the sun's shadow pass. three builds the main render list
// before it draws the shadow map, so a caster stays hidden while the list is built, is shown when
// the sun's shadow pass starts (the light's updateMatrices runs then) and hides itself right after
// it was drawn (the forest's casters work the same way, world/forest/forest.js). A caster none of whose
// bones' spheres touch the shadow camera's box stays hidden: it would draw nothing into the map (a
// character far below the one the shadow follows cost a few thousand triangles for nothing). A skin whose userData.noShadow is
// set casts none while it is (a chapter's budget: chapters/hatid.js, the party's far friends).
const castersOf = new WeakMap(); // light -> Set of casters
const entryOf = new WeakMap(); // a caster, or a mesh with levels -> its entry, for its bones
const casterMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
casterMaterial.shadowSide = THREE.FrontSide; // as the characters' own skins (actor.js)
// Their own material for the shadow pass: three's one is shared with casters that have no bones, and it looks its program up again at
// every change between the two, some 0.1 ms each time.
const casterDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

const shown = object => { for (let o = object.parent; o; o = o.parent) if (!o.visible) return false; return true; };
function shadowOnly(light, object) {
  let set = castersOf.get(light);
  if (!set) {
    set = new Set();
    castersOf.set(light, set);
    const shadow = light.shadow;
    const before = shadow.updateMatrices;
    shadow.updateMatrices = function characterShadowPass(l, viewport) {
      before.call(this, l, viewport);
      if (l !== light) return;
      // three brought every world matrix up to date before the shadow pass, so the bones are read as they are
      const box = this.getFrustum();
      for (const o of set) {
        const e = entryOf.get(o);
        o.visible = shown(o) && !e?.mesh.userData.noShadow && (!e || touches(e, box));
      }
    };
  }
  object.visible = false;
  object.onAfterShadow = () => { object.visible = false; };
  set.add(object);
  return set;
}

const entries = new Set(); // meshes with levels: { mesh, geometries, centre, diagonal, level, caster, reaches, roots }
const released = new WeakSet(); // models released while prepareCharacter() was still in flight

/**
 * Give the large skinned meshes under `model` their levels and a shadow caster for `light`. Returns
 * a promise that settles when they are in place. `levels` (default LEVELS) can ask for more or other levels, and
 * `casterLevel` which geometry casts the shadow (an index into [full, ...levels]; default the last), for a game whose
 * characters are seen small (the memory game adds a level for them, and keeps the quarter for the shadows).
 */
export function prepareCharacter(model, light, { levels = LEVELS, casterLevel = levels.length } = {}) {
  released.delete(model);
  const meshes = [];
  model.traverse(o => {
    if (o.isSkinnedMesh && !o.geometry.groups.length && (o.geometry.index?.count ?? 0) / 3 >= MIN_TRIANGLES) meshes.push(o);
  });
  const done = Promise.all(meshes.map(mesh => lodGeometries(mesh.geometry, mesh.userData.face?.eyes, levels).then(geometries => {
    if (released.has(model) || !mesh.parent) return;
    const quarter = geometries[Math.min(casterLevel, geometries.length - 1)];
    const entry = {
      mesh, geometries, levels, level: 0, caster: null, casters: null,
      centre: mesh.geometry.boundingSphere.center.clone(),
      diagonal: mesh.geometry.boundingBox.getSize(new THREE.Vector3()).length(),
      reaches: boneReaches(mesh),
      roots: mesh.skeleton.bones.filter(bone => !bone.parent?.isBone), // brought up to date before the bones are read
    };
    entries.add(entry);
    entryOf.set(mesh, entry);
    if (light?.castShadow && (mesh.castShadow || mesh.userData.casts)) { // (`casts`: its shadow is only held off just now, as kafli6-gramedla.js createTint does)
      const caster = new THREE.SkinnedMesh(quarter, casterMaterial);
      caster.name = `${mesh.name} shadow`;
      caster.bindMode = mesh.bindMode;
      // Three increments render.frame between the colour list and the shadow
      // pass. Sharing the same skeleton cache can therefore reuse the previous
      // pose if a fast-moving actor leaves the shadow box. Share the bones
      // and bind pose, but give each pass its own palette and frame stamp.
      caster.bind(mesh.skeleton.clone(), mesh.bindMatrix);
      caster.castShadow = true;
      caster.customDepthMaterial = casterDepth;
      caster.receiveShadow = false;
      caster.frustumCulled = false;
      // beside the skin, with its place (as the eyelid shells), so that it casts while the skin is hidden out of the frame
      caster.position.copy(mesh.position);
      caster.quaternion.copy(mesh.quaternion);
      caster.scale.copy(mesh.scale);
      mesh.parent.add(caster);
      entry.caster = caster;
      entryOf.set(caster, entry);
      entry.casters = shadowOnly(light, caster);
      mesh.castShadow = false;
      delete mesh.userData.casts;
    }
  }).catch(error => {
    console.warn(`[character-lod] ${mesh.name}: keeps its full mesh (${error.message})`);
  })));
  pending.add(done);
  done.finally(() => pending.delete(done));
  return done;
}

const camPos = new THREE.Vector3(), centre = new THREE.Vector3();
const frustum = new THREE.Frustum(), viewProjection = new THREE.Matrix4(), sphere = new THREE.Sphere();

/** Is any of the skin in the view: does one of its bones' spheres, where the bones are now, touch it? */
function inTheView(e) {
  for (const root of e.roots) root.updateWorldMatrix(true, true);
  return touches(e, frustum);
}

/** Does one of the skin's bones' spheres, where the bones' world matrices put them, touch `box` (a frustum)? */
function touches(e, box) {
  const bones = e.mesh.skeleton.bones;
  for (let b = 0; b < bones.length; b++) {
    const reach = e.reaches[b];
    if (!(reach > 0)) continue;
    const m = bones[b].matrixWorld;
    sphere.center.setFromMatrixPosition(m);
    sphere.radius = reach * m.getMaxScaleOnAxis() * BONE_REACH + BONE_MARGIN;
    if (box.intersectsSphere(sphere)) return true;
  }
  return false;
}

/**
 * How far off a skinned mesh is as it stands now: the nearest and farthest metres from `position` along `forward`, by its bones
 * (engine/soft-focus.js). One without levels (the saddle) has its bones' reaches reckoned the first time it is asked for.
 */
export function depthsOf(mesh, position, forward, out = { min: 0, max: 0 }) {
  const reaches = entryOf.get(mesh)?.reaches ?? boneReaches(mesh);
  const { bones } = mesh.skeleton;
  out.min = Infinity;
  out.max = -Infinity;
  for (let b = 0; b < bones.length; b++) {
    if (!(reaches[b] > 0)) continue;
    const m = bones[b].matrixWorld, reach = reaches[b] * m.getMaxScaleOnAxis() * BONE_REACH + BONE_MARGIN;
    const z = centre.setFromMatrixPosition(m).sub(position).dot(forward);
    out.min = Math.min(out.min, z - reach);
    out.max = Math.max(out.max, z + reach);
  }
  return out;
}

/**
 * Pick each character mesh's level by its size on screen (`height`: the view's height in px), and show
 * it only while some of it is in the view.
 */
export function updateCharacterLods(camera, height) {
  if (!entries.size) return;
  camera.updateMatrixWorld();
  camPos.setFromMatrixPosition(camera.matrixWorld);
  frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const pxPerUnit = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  for (const e of entries) {
    const { mesh } = e;
    if (!shown(mesh)) continue; // a hidden actor (one not yet in the story): nothing to draw, nothing to decide
    mesh.updateWorldMatrix(true, false);
    centre.copy(e.centre).applyMatrix4(mesh.matrixWorld);
    const scale = mesh.matrixWorld.getMaxScaleOnAxis();
    const inView = inTheView(e);
    mesh.visible = inView;
    const siblings = mesh.parent?.children;
    if (siblings) {
      for (let i = 0; i < siblings.length; i++) {
        const sib = siblings[i];
        if (sib.userData?.followsBody === mesh) sib.visible = inView && Boolean(sib.userData.wantVisible);
      }
    }
    const px = inView ? (e.diagonal * scale * pxPerUnit) / Math.max(0.1, camPos.distanceTo(centre)) : 0;
    let level = e.level;
    while (level < e.levels.length && px < e.levels[level].below * (1 - HYSTERESIS)) level++;
    while (level > 0 && px > e.levels[level - 1].below * (1 + HYSTERESIS)) level--;
    // a shot can ask for a lighter body than the size gives (mesh.userData.lodAtLeast, a level index; chapters/hatid.js shotLevers):
    // the size's level goes on being kept, so the body is the size's again the frame the ask is taken off
    const held = Math.min(e.levels.length, mesh.userData.lodAtLeast ?? 0);
    if (level !== e.level || held !== (e.held ?? 0)) {
      e.level = level;
      e.held = held;
      mesh.geometry = e.geometries[Math.max(level, held)];
    }
  }
}

/** Forget the meshes under `model` (its actor is gone). */
export function releaseCharacter(model) {
  released.add(model);
  for (const e of entries) {
    let o = e.mesh;
    while (o && o !== model) o = o.parent;
    if (o !== model) continue;
    entries.delete(e);
    e.casters?.delete(e.caster);
    e.caster?.skeleton.dispose();
    e.caster?.removeFromParent();
    e.mesh.visible = true;
  }
}

/** A character mesh's full geometry, whatever level it draws now (the clip probe, engine/clip-probe.js, reads every triangle). */
export function fullGeometry(mesh) {
  for (const e of entries) if (e.mesh === mesh) return e.geometries[0];
  return mesh.geometry;
}

/**
 * The light body that casts the sun's shadow for `mesh`, once it is there (prepareCharacter makes it in a worker, a while after the
 * model): for that body itself, itself; null for a mesh that casts its own.
 */
export function casterOf(mesh) {
  const caster = entryOf.get(mesh)?.caster;
  return caster?.parent ? caster : null;
}

/** Resolves when every character asked for so far has its levels. */
export function whenReady() {
  return Promise.all([...pending]);
}
