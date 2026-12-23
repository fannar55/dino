// Crowds: any number of critters of a kind drawn in one draw call (one THREE.InstancedMesh a kind), each with its own place,
// heading, size, pose (morph weights) and wing beat. Each frame the caller places what lives near: begin(camera), place(...) for
// each critter, end(). A critter farther than `seen` metres from the camera is not drawn, so the cost is what is near; it shrinks to
// nothing as it nears that (CROWD_GROW), and a pose's `grow` draws it smaller (one going or coming by its pose), `seen` farther.
// A baked model (world/critters/crowd-models.js) has two levels of detail: `reserve(kind, n, model)` draws a critter within
// `lods[0].until` metres of the camera from the fine level and one beyond it from the coarse one, one draw call a level.
// ready(): the meshes now, once every kind is reserved, so a warm-up drawn before the first frame builds their shaders (begin()
// makes them otherwise; main.js warms what a place has before the start button shows).
import * as THREE from 'three';
import { createModel } from './models.js';
import { birdMaterial } from './critters.js';

const DEG = Math.PI / 180;
const trianglesOf = geometry => (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;

/**
 * A baked model's levels as the crowd keeps a kind's model: the frames' names (the same in every level), pivot, triangles, and
 * its height standing at rest (three's bounding box would take in every frame).
 */
function bakedModel(kind, lods, pivot, height, wing = null) {
  const namesOf = geometry => (geometry.morphAttributes.position ?? []).map(a => a.name);
  const morphs = namesOf(lods[0].geometry);
  for (const level of lods) {
    if (namesOf(level.geometry).join() !== morphs.join()) throw new Error(`[crowds] the levels of "${kind}" have different frames`);
  }
  const levels = lods.map(({ geometry, until = Infinity }) => ({ geometry, until, triangles: trianglesOf(geometry) }));
  const rest = new THREE.Box3().setFromBufferAttribute(lods[0].geometry.getAttribute('position'));
  height ??= rest.max.y - rest.min.y;
  const wings = lods[0].geometry.hasAttribute('aWing') ? 2 : 0;
  return { geometry: lods[0].geometry, morphs, pivot, height, triangles: levels[0].triangles, wings, wing, levels };
}

// `inView`: a critter the camera's view cannot show, nor its shadow (SHADOW_REACH times its height past the view's edge), is not
// drawn either (the far pool's horn shot drew 19 behind and beside the camera).
const SHADOW_REACH = 3;
// The sun's shadow pass draws only the critters whose bounds touch its box (the shadow camera's frustum, where the sun stands this
// frame: main.js focuses it before the place's update), the rest of the drawn ones only in the main pass: each level keeps those that
// cast first in its instances, and its count is theirs while the shadow pass draws it. Every critter cast before, the 28 m box or not.
// A critter's bounds for this: its model's rest sphere, grown by CAST_GROW and CAST_MARGIN for its frames and wings.
const CAST_GROW = 1.25;
const CAST_MARGIN = 0.5; // m
// A critter's level goes finer at its distance, as before, and coarser only LOD_HYSTERESIS past it (a critter that is its own pose
// object keeps its level), so one at the switch does not flicker between the two (engine/character-lod.js has the same 8 %).
const LOD_HYSTERESIS = 0.08;
const CUT = 12; // m: a camera that moved more than this since the last frame has cut to another shot
// `groundAt` given: each drawn critter on the ground has a soft shade under it (one InstancedMesh, one call), where the sun's shadow
// map does not reach: full outside the shadow box, gone inside it, across its last SHADE_EDGE as the ground's real shadow fades in
// there (world/forest/materials.js forestEdge), so a critter is never without a shadow nor has two. It lies on the slope, along the
// critter, SHADE_GROW its rest footprint; it pales as the critter rises off the ground (gone a body height up) and from SHADE_FADE m away.
const SHADE_EDGE = 0.12; // of the shadow box's width, as forestEdge
const SHADE_GROW = 1.2;
const SHADE_STRENGTH = 0.42; // the darkest, at its middle (the memory game's contact shade is 0.48)
const SHADE_FADE = [70, 150]; // m
const SHADE_LIFT = 0.04; // m over the ground
// No critter appears or vanishes whole: one is drawn at its full size to `1 - reach` of how far it is drawn and shrinks to nothing at
// that edge (smoothly, by its distance), and one that leaves or comes by its pose (flushed, gone under the water, into the trees) is
// given `grow` in its pose (0 to 1, its size: growWindow), over `seconds`.
export const CROWD_GROW = { reach: 0.15, seconds: 0.5 };
const smoothstep01 = x => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/**
 * A pose's `grow` for one that is there from `from` to `to` (seconds on its own clock, `s`): growing in over the first `seconds` of it
 * and shrinking away over the last (either end may be open: -Infinity, Infinity).
 */
export function growWindow(s, from, to, seconds = CROWD_GROW.seconds) {
  return smoothstep01((s - from) / seconds) * (1 - smoothstep01((s - (to - seconds)) / seconds));
}
/** How much of its size a critter `d` m from the camera has, drawn to `reach` m. */
const reachGrow = (d, reach) => 1 - smoothstep01((d - (1 - CROWD_GROW.reach) * reach) / (CROWD_GROW.reach * reach));

export function createCrowds(world, { parent = world.scene, seen = 160, inView = false, groundAt = null, castShadow = true } = {}) {
  const group = new THREE.Group();
  group.name = 'Crowds';
  parent?.add?.(group);
  const ground = new THREE.MeshLambertMaterial({ vertexColors: true });
  ground.name = 'crowds';
  const kinds = new Map(); // kind -> { model, material, capacity, levels: [{ mesh, until, triangles, n }], holder, flight, height }
  const meshes = [];
  const drawn = []; // the last frame's critters, pooled: { kind, position, height }
  let built = false;
  let placedCount = 0;
  let eye = null;
  const eyeAt = new THREE.Vector3();
  const view = new THREE.Frustum();
  const viewMatrix = new THREE.Matrix4();
  const bounds = new THREE.Sphere();
  let culling = false;
  // the sun's shadow box this frame, or null (no sun that casts: every critter casts, as before)
  const shadowView = new THREE.Frustum();
  const shadowEye = new THREE.OrthographicCamera();
  const shadowMatrix = new THREE.Matrix4();
  const lookAt = new THREE.Vector3();
  let shadowing = false;
  let levelOf = new WeakMap(); // a pose object -> the level it was drawn at last (hysteresis)
  const shadeCache = new WeakMap(); // a pose object -> cached { x, z, ground, hasSlope, sx, sy, sz }
  const lastEye = new THREE.Vector3(Infinity, 0, 0); // a camera that moved more than CUT m since the last frame cut: levels as they are
  let shade = null; // the shades under the critters (groundAt given): { mesh, strength, n }

  // `seen`: how far this kind is drawn, if not as far as the crowd's own (a large animal on open land reads from farther)
  function reserve(kind, count, { model = null, material = null, ownMaterial = false, lods = null, pivot = 0, height, wing = null, seen: reach = null, castShadow: kindCast = castShadow } = {}) {
    if (built) throw new Error(`[crowds] reserve "${kind}" before the first begin()`);
    const k = kinds.get(kind);
    if (k) { k.capacity += count; return; }
    kinds.set(kind, {
      model: model ?? (lods ? bakedModel(kind, lods, pivot, height, wing) : createModel(kind)),
      material, ownMaterial: Boolean(ownMaterial), capacity: count, reach, castShadow: Boolean(kindCast),
    });
  }

  function build() {
    built = true;
    for (const [kind, k] of kinds) {
      const { model } = k;
      const levels = model.levels ?? [{ geometry: model.geometry, until: Infinity, triangles: model.triangles }];
      if (model.wings && k.material && !k.material.userData?.wingShader) {
        const prev = k.material;
        k.material = birdMaterial(kind, {
          map: prev.map ?? null,
          vertexColors: Boolean(prev.vertexColors),
          wing: model.wing ?? null,
        });
        if (k.ownMaterial) prev.dispose();
        k.ownMaterial = true;
      }
      if (!k.material) {
        k.material = model.wings ? birdMaterial(kind, { wing: model.wing ?? null }) : ground;
        k.ownMaterial = k.material !== ground;
      }
      if (model.morphs.length) {
        k.holder = { morphTargetInfluences: new Float32Array(model.morphs.length) };
        k.morphIndex = new Map(model.morphs.map((name, idx) => [name, idx]));
      }
      k.levels = levels.map(({ geometry, until, triangles }, level) => {
        let flight = null;
        if (model.wings) {
          flight = new THREE.InstancedBufferAttribute(new Float32Array(k.capacity * 2), 2);
          flight.setUsage(THREE.DynamicDrawUsage);
          geometry.setAttribute('aFlight', flight);
        }
        const mesh = new THREE.InstancedMesh(geometry, k.material, k.capacity);
        mesh.name = level ? `${kind} far` : kind;
        mesh.userData = { kind, level, casts: k.castShadow }; // casts: also in a warm-up (engine/warm-up.js), where none of them is in the sun
        mesh.frustumCulled = false; // critters move: `count` keeps the cost to what is near
        mesh.castShadow = k.castShadow;
        mesh.receiveShadow = true;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        // makes the morph texture, one row a critter, sized by the mesh's count (the capacity now)
        if (k.holder) mesh.setMorphAt(0, k.holder);
        mesh.count = 0;
        const entry = { mesh, until, triangles, flight, n: 0, casting: 0, still: 0, lastMorphs: null, lastMorphCount: -1 };
        if (k.castShadow) {
          // the shadow pass draws the first `casting` instances, the main pass all `n` (one, when a warm-up draws an empty crowd)
          mesh.onBeforeShadow = () => { mesh.count = entry.casting || 1; };
          mesh.onAfterShadow = () => { mesh.count = entry.n || 1; };
        }
        meshes.push(mesh);
        group.add(mesh);
        return entry;
      });
      model.geometry.computeBoundingBox();
      k.height = model.height ?? model.geometry.boundingBox.max.y - model.geometry.boundingBox.min.y;
      model.geometry.computeBoundingSphere();
      const sphere = model.geometry.boundingSphere;
      // its middle straight above its foot (the heading turns the rest round it), its reach round that
      k.castCentre = new THREE.Vector3(0, sphere.center.y + (model.pivot ?? 0), 0);
      k.castRadius = (sphere.radius + Math.hypot(sphere.center.x, sphere.center.z)) * CAST_GROW;
      const rest = new THREE.Box3().setFromBufferAttribute(model.geometry.getAttribute('position'));
      k.foot = { x: (rest.max.x + rest.min.x) / 2, z: (rest.max.z + rest.min.z) / 2, w: rest.max.x - rest.min.x, d: rest.max.z - rest.min.z };
    }
    if (groundAt) shade = makeShade([...kinds.values()].reduce((sum, k) => sum + k.capacity, 0));
  }

  // A soft round shade (a radial fall-off made here, as the memory game's), instanced; each instance's strength in aShade.
  function makeShade(capacity) {
    const n = 64;
    const data = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.hypot(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1);
      data.set([46, 33, 18, Math.round(Math.pow(Math.max(0, 1 - d), 1.9) * 255)], (y * n + x) * 4);
    }
    const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const strength = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    strength.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aShade', strength);
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    material.name = 'crowd shades';
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aShade;\nvarying float vShade;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = aShade;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vShade;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vShade;');
    };
    material.customProgramCacheKey = () => 'crowd-shades';
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = 'crowd shades';
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    group.add(mesh);
    return { mesh, strength, texture, n: 0 };
  }

  /** Make the meshes now (every kind reserved), not at the first begin(): a warm-up before the first frame draws them. */
  function ready() {
    if (!built) build();
  }

  function begin(camera) {
    if (!built) build();
    for (const k of kinds.values()) for (const level of k.levels) { level.n = 0; level.casting = 0; level.still = 0; }
    placedCount = 0;
    if (shade) shade.n = 0;
    eye = camera ? camera.getWorldPosition(eyeAt) : null;
    if (eye && eye.distanceTo(lastEye) > CUT) levelOf = new WeakMap();
    if (eye) lastEye.copy(eye);
    culling = Boolean(inView && camera?.isCamera);
    if (culling) view.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    shadowing = shadowBox();
  }

  // The sun's shadow camera as three's shadow pass will set it (DirectionalLightShadow.updateMatrices): at the light, looking at
  // its target, with the box lighting.focus() gave it. False when there is no sun that casts.
  function shadowBox() {
    const sun = world.lighting?.sun;
    if (!sun?.castShadow || !sun.shadow?.camera?.isOrthographicCamera || world.renderer?.shadowMap?.enabled === false) return false;
    const box = sun.shadow.camera;
    shadowEye.position.setFromMatrixPosition(sun.matrixWorld);
    shadowEye.lookAt(lookAt.setFromMatrixPosition(sun.target.matrixWorld));
    shadowEye.updateMatrixWorld();
    shadowView.setFromProjectionMatrix(shadowMatrix.multiplyMatrices(box.projectionMatrix, shadowEye.matrixWorldInverse));
    return true;
  }

  const along = new THREE.Matrix4();
  const own = new THREE.Matrix4();
  const rolled = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const size = new THREE.Vector3();
  const squashBy = new THREE.Vector3();
  const warned = new Set();

  function place(kind, position, heading, scale, pose = {}) {
    const k = kinds.get(kind);
    if (!k) throw new Error(`[crowds] "${kind}" was not reserved`);
    const far = eye ? eye.distanceToSquared(position) : 0;
    const reach = pose.seen ?? k.reach ?? seen; // a pose may be seen farther than its kind (the G rows' lizards)
    if (far > reach * reach) return -1;
    const dist = eye ? Math.sqrt(far) : 0;
    // its size: its pose's own growth, and shrinking to nothing at the edge of its reach (CROWD_GROW)
    const grown = (pose.grow ?? 1) * (eye ? reachGrow(dist, reach) : 1);
    if (grown <= 1e-3) return -1;
    scale *= grown;
    if (culling) {
      const height = pose.height ?? k.height * scale;
      bounds.center.set(position.x, position.y + height / 2, position.z);
      bounds.radius = height * SHADOW_REACH + 1;
      if (!view.intersectsSphere(bounds)) return -1;
    }
    const l = levelFor(k, dist, pose);
    const level = k.levels[l];
    if (level.n >= k.capacity) {
      if (!warned.has(kind)) { warned.add(kind); console.warn(`[crowds] more ${kind} placed than the ${k.capacity} reserved`); }
      return -1;
    }
    // those that cast from the front of the level's instances, the others from its back (end() closes the gap)
    let casts = k.castShadow;
    if (casts && shadowing) {
      bounds.center.copy(k.castCentre).multiplyScalar(scale).add(position);
      bounds.radius = k.castRadius * scale + CAST_MARGIN;
      casts = shadowView.intersectsSphere(bounds);
    }
    const i = k.castShadow ? (casts ? level.casting++ : k.capacity - 1 - level.still++) : level.n;
    level.n++;
    // T(position)·R(heading)·S(scale) · T(0, pivot, 0)·R_x(roll)·R_z(pitch)·S(squash): a roll leans it to its right (a dance's)
    along.compose(position, turn.setFromAxisAngle(up, -heading * DEG), size.setScalar(scale));
    own.makeRotationZ(pose.pitch ?? 0);
    if (pose.roll) own.premultiply(rolled.makeRotationX(pose.roll));
    own.setPosition(0, k.model.pivot, 0);
    if (pose.squash) own.scale(squashBy.fromArray(pose.squash));
    level.mesh.setMatrixAt(i, along.multiply(own));
    if (k.holder) {
      const weights = k.holder.morphTargetInfluences;
      weights.fill(0);
      if (pose.morphs) for (const name in pose.morphs) {
        const m = k.morphIndex.get(name);
        if (m !== undefined) weights[m] = pose.morphs[name];
      }
      level.mesh.setMorphAt(i, k.holder);
    }
    if (level.flight) level.flight.setXY(i, pose.wings?.[0] ?? 0, pose.wings?.[1] ?? 0);
    const record = drawn[placedCount] ??= { kind: '', position: new THREE.Vector3(), height: 0 };
    record.kind = kind;
    record.position.copy(position);
    record.height = pose.height ?? k.height * scale;
    placedCount++;
    if (shade) shadeUnder(k, position, heading, scale, record.height, casts, dist, pose);
    return i;
  }

  const shadeAt = new THREE.Vector3();
  const slope = new THREE.Vector3();
  const lie = new THREE.Quaternion();
  const footprint = new THREE.Vector3();
  const footAt = new THREE.Vector3();
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // The shade under a critter just placed, if it is on the ground and out of the sun's shadow map.
  function shadeUnder(k, position, heading, scale, height, casts, d, pose) {
    footAt.set(k.foot.x * scale, 0, k.foot.z * scale).applyAxisAngle(up, -heading * DEG).add(position);
    const cacheable = pose && typeof pose === 'object';
    let cache = cacheable ? shadeCache.get(pose) : null;
    let ground;
    if (cache && (footAt.x - cache.x) * (footAt.x - cache.x) + (footAt.z - cache.z) * (footAt.z - cache.z) <= 0.0025) {
      ground = cache.ground;
    } else {
      ground = groundAt(footAt.x, footAt.z);
      if (cacheable) {
        if (!cache) {
          cache = { x: footAt.x, z: footAt.z, ground, hasSlope: false, sx: 0, sy: 1, sz: 0 };
          shadeCache.set(pose, cache);
        } else {
          cache.x = footAt.x; cache.z = footAt.z; cache.ground = ground; cache.hasSlope = false;
        }
      }
    }
    const lifted = 1 - smooth(0, Math.max(0.3, height), position.y - ground);
    const near = 1 - smooth(SHADE_FADE[0], SHADE_FADE[1], d);
    let out = 1; // how far out of the shadow box: the ground's real shadow fades in over its last SHADE_EDGE
    if (shadowing && casts) {
      shadeAt.set(footAt.x, ground, footAt.z).applyMatrix4(shadowMatrix);
      const edge = Math.min(1 + shadeAt.x, 1 - shadeAt.x, 1 + shadeAt.y, 1 - shadeAt.y) / 2;
      out = 1 - smooth(0, SHADE_EDGE, edge);
    }
    const strength = SHADE_STRENGTH * lifted * near * out;
    if (strength < 0.01) return;
    if (cache?.hasSlope) {
      slope.set(cache.sx, cache.sy, cache.sz);
    } else {
      const e = 0.4;
      slope.set(groundAt(footAt.x - e, footAt.z) - groundAt(footAt.x + e, footAt.z), 2 * e, groundAt(footAt.x, footAt.z - e) - groundAt(footAt.x, footAt.z + e)).normalize();
      if (cache) { cache.hasSlope = true; cache.sx = slope.x; cache.sy = slope.y; cache.sz = slope.z; }
    }
    lie.setFromUnitVectors(up, slope).multiply(turn.setFromAxisAngle(up, -heading * DEG));
    const grow = SHADE_GROW * scale * (1 + 0.5 * (1 - lifted));
    footprint.set(Math.max(0.2, k.foot.w * grow), 1, Math.max(0.2, k.foot.d * grow));
    shadeAt.set(footAt.x, ground + SHADE_LIFT, footAt.z);
    along.compose(shadeAt, lie, footprint);
    shade.mesh.setMatrixAt(shade.n, along);
    shade.strength.setX(shade.n, strength);
    shade.n++;
  }

  // The level a critter `d` metres away is drawn at: the first whose `until` it is within, but a critter that was drawn at a level
  // last frame (its pose object says who it is) keeps it until it is LOD_HYSTERESIS past the switch.
  function levelFor(k, d, pose) {
    const levels = k.levels;
    let l = 0;
    while (l < levels.length - 1 && d > levels[l].until) l++;
    if (levels.length < 2 || !pose || typeof pose !== 'object') return l;
    const was = levelOf.get(pose);
    if (was !== undefined && was !== l && was < levels.length) {
      if (was < l && d <= levels[was].until * (1 + LOD_HYSTERESIS)) l = was; // going away: the finer one a little longer
    }
    levelOf.set(pose, l);
    return l;
  }

  function end() {
    for (const k of kinds.values()) {
      for (const level of k.levels) {
        const { mesh, n, casting, still, flight } = level;
        // close the gap: those that only show (written from the back) come right after those that cast
        if (still && casting + still < k.capacity) {
          const from = k.capacity - still;
          mesh.instanceMatrix.array.copyWithin(casting * 16, from * 16, k.capacity * 16);
          if (mesh.morphTexture) {
            const rows = mesh.morphTexture.source.data.data;
            const len = rows.length / k.capacity;
            rows.copyWithin(casting * len, from * len, k.capacity * len);
          }
          if (flight) flight.array.copyWithin(casting * 2, from * 2, k.capacity * 2);
        }
        mesh.count = n;
        mesh.castShadow = k.castShadow && casting > 0;
        if (!k.castShadow) mesh.visible = n > 0;
        if (!n) { level.lastMorphCount = 0; continue; }
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, n * 16);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.morphTexture) {
          const rows = mesh.morphTexture.source.data.data;
          const used = n * (rows.length / k.capacity);
          let dirty = level.lastMorphCount !== n || !level.lastMorphs;
          if (!dirty) {
            for (let j = 0; j < used; j++) if (Math.abs(rows[j] - level.lastMorphs[j]) > 1e-6) { dirty = true; break; }
          }
          if (dirty) {
            level.lastMorphs ??= new Float32Array(rows.length);
            level.lastMorphs.set(rows.subarray(0, used));
            level.lastMorphCount = n;
            mesh.morphTexture.needsUpdate = true;
          }
        }
        if (flight) {
          flight.clearUpdateRanges();
          flight.addUpdateRange(0, n * 2);
          flight.needsUpdate = true;
        }
      }
    }
    if (shade) {
      shade.mesh.count = shade.n;
      shade.mesh.visible = shade.n > 0;
      if (shade.n > 0) {
        shade.mesh.instanceMatrix.clearUpdateRanges();
        shade.mesh.instanceMatrix.addUpdateRange(0, shade.n * 16);
        shade.mesh.instanceMatrix.needsUpdate = true;
        shade.strength.clearUpdateRanges();
        shade.strength.addUpdateRange(0, shade.n);
        shade.strength.needsUpdate = true;
      }
    }
  }

  const placed = () => drawn.slice(0, placedCount);
  const triangles = () => {
    let t = 0;
    for (const k of kinds.values()) for (const level of k.levels ?? []) t += level.mesh.count * level.triangles;
    return t;
  };
  const calls = () => meshes.filter(m => m.count > 0).length + (shade?.n ? 1 : 0);

  function dispose() {
    group.removeFromParent();
    for (const k of kinds.values()) {
      for (const { mesh } of k.levels ?? []) {
        mesh.morphTexture?.dispose();
        mesh.dispose();
        mesh.geometry.dispose();
      }
      if (!k.levels) {
        const geos = new Set();
        if (k.model.levels) for (const l of k.model.levels) if (l.geometry) geos.add(l.geometry);
        if (k.model.lods) for (const l of k.model.lods) if (l.geometry) geos.add(l.geometry);
        if (k.model.geometry) geos.add(k.model.geometry);
        for (const g of geos) g.dispose();
      }
      if (k.ownMaterial && k.material) k.material.dispose();
    }
    ground.dispose();
    if (shade) {
      shade.mesh.dispose();
      shade.mesh.geometry.dispose();
      shade.mesh.material.dispose();
      shade.texture.dispose();
    }
  }

  return { reserve, ready, begin, place, end, placed, triangles, calls, group, meshes, dispose, get shades() { return shade?.mesh ?? null; } };
}
