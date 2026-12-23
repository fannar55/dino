// Crowds (world/critters/crowd.js): any number of critters of a kind in one draw call, each with its own place, heading, size,
// pose and wings, and none drawn that is too far from the camera to be seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCrowds } from '../world/critters/crowd.js';
import { createModel } from '../world/critters/models.js';
import { clipPose, crowdModelFrom } from '../world/critters/crowd-models.js';
import { pickQuality } from '../engine/quality.js';
import { createForestLife } from '../world/forest/life.js';
import { warmParts, warmUp } from '../engine/warm-up.js';
import { loadGlb } from './glb.mjs';
import { fakeGl } from './fake-gl.mjs';

const world = () => ({ scene: new THREE.Scene() });
const camera = () => {
  const c = new THREE.PerspectiveCamera(50, 1.6, 0.1, 2000);
  c.position.set(0, 0, 0);
  c.updateMatrixWorld();
  return c;
};
const meshOf = (crowds, kind) => crowds.meshes.find(m => m.name === kind);
const frogTriangles = createModel('frog').triangles;

test('one kind is one draw call however many critters', () => {
  const crowds = createCrowds(world());
  crowds.reserve('frog', 40);
  crowds.begin(camera());
  for (let i = 0; i < 40; i++) crowds.place('frog', new THREE.Vector3(i * 0.5, 0, 5), 0, 1);
  crowds.end();
  assert.equal(crowds.calls(), 1);
  assert.equal(crowds.group.children.length, 1);
  assert.equal(meshOf(crowds, 'frog').count, 40);
  crowds.dispose();
});

test('a critter beyond seen is not drawn', () => {
  const crowds = createCrowds(world(), { seen: 160 });
  crowds.reserve('frog', 2);
  crowds.begin(camera());
  assert.ok(crowds.place('frog', new THREE.Vector3(100, 0, 0), 0, 1) >= 0, 'at 100 m');
  assert.equal(crowds.place('frog', new THREE.Vector3(200, 0, 0), 0, 1), -1, 'at 200 m');
  crowds.end();
  assert.equal(meshOf(crowds, 'frog').count, 1);
  assert.equal(crowds.placed().length, 1);
  crowds.dispose();
});

test('a kind reserved with its own seen is drawn that far, the others as far as the crowd sees', () => {
  const crowds = createCrowds(world(), { seen: 160 });
  crowds.reserve('frog', 2);
  crowds.reserve('turtle', 2, { seen: 320 });
  crowds.begin(camera());
  assert.equal(crowds.place('frog', new THREE.Vector3(200, 0, 0), 0, 1), -1, 'a frog at 200 m is not drawn');
  assert.ok(crowds.place('turtle', new THREE.Vector3(200, 0, 0), 0, 1) >= 0, 'a turtle at 200 m is');
  assert.equal(crowds.place('turtle', new THREE.Vector3(330, 0, 0), 0, 1), -1, 'but not at 330 m');
  crowds.end();
  crowds.dispose();
});

// The far pool's horn shot drew the 33 animals gathered there, the 19 behind and beside the camera too: 251k triangles, over the
// budget's 250k (STYLE.md 11). A crowd made inView draws only what the camera's view could show, a critter or its shadow.
test('a crowd made inView draws only what is in view or near enough its edge to cast a shadow into it', () => {
  const crowds = createCrowds(world(), { inView: true });
  crowds.reserve('frog', 5);
  const c = camera(); // at 0 looking down -Z, 50 degrees high, 1.6 wide: at 20 m the frame's side is 14.9 m out
  crowds.begin(c);
  assert.ok(crowds.place('frog', new THREE.Vector3(0, 0, -20), 0, 1) >= 0, 'ahead');
  assert.ok(crowds.place('frog', new THREE.Vector3(15.5, 0, -20), 0, 1) >= 0, 'just past the side, its shadow may reach in');
  assert.equal(crowds.place('frog', new THREE.Vector3(0, 0, 20), 0, 1), -1, 'behind the camera');
  assert.equal(crowds.place('frog', new THREE.Vector3(60, 0, -20), 0, 1), -1, 'far off to the side');
  crowds.end();
  assert.equal(crowds.placed().length, 2);
  assert.equal(crowds.triangles(), 2 * frogTriangles);
  // with no camera, and in a crowd not made inView, every one near enough is drawn
  crowds.begin(null);
  assert.ok(crowds.place('frog', new THREE.Vector3(0, 0, 20), 0, 1) >= 0, 'no camera: all of them');
  crowds.end();
  crowds.dispose();
  const all = createCrowds(world());
  all.reserve('frog', 1);
  all.begin(c);
  assert.ok(all.place('frog', new THREE.Vector3(0, 0, 20), 0, 1) >= 0, 'not inView: behind the camera too');
  all.end();
  all.dispose();
});

test('each critter has its own pose', () => {
  const crowds = createCrowds(world());
  crowds.reserve('frog', 2);
  crowds.begin(camera());
  crowds.place('frog', new THREE.Vector3(1, 0, 5), 0, 1, { morphs: { leap: 0 } });
  crowds.place('frog', new THREE.Vector3(2, 0, 5), 0, 1, { morphs: { leap: 1 } });
  crowds.end();
  const mesh = meshOf(crowds, 'frog');
  const leap = mesh.geometry.morphAttributes.position.findIndex(a => a.name === 'leap');
  const row = mesh.geometry.morphAttributes.position.length + 1; // the base influence, then each morph's
  const data = mesh.morphTexture.source.data.data;
  assert.equal(data[0 * row + 1 + leap], 0, 'the first frog sits');
  assert.equal(data[1 * row + 1 + leap], 1, 'the second leaps');
  assert.ok(mesh.morphTexture.version > 0, 'end() flags the poses for upload');
  crowds.dispose();
});

test('winged critters beat their own wings', () => {
  const crowds = createCrowds(world());
  crowds.reserve('dragonfly', 2);
  crowds.begin(camera());
  crowds.place('dragonfly', new THREE.Vector3(1, 1, 5), 0, 1, { wings: [0.3, 1] });
  crowds.place('dragonfly', new THREE.Vector3(2, 1, 5), 0, 1, { wings: [-0.2, 1] });
  crowds.end();
  const flight = meshOf(crowds, 'dragonfly').geometry.getAttribute('aFlight');
  assert.ok(flight?.isInstancedBufferAttribute, 'one wing beat a critter');
  assert.ok(Math.abs(flight.getX(0) - 0.3) < 1e-6 && flight.getY(0) === 1);
  assert.ok(Math.abs(flight.getX(1) + 0.2) < 1e-6);
  crowds.dispose();
});

test('the matrix puts the model\'s foot on the given point', () => {
  const crowds = createCrowds(world());
  crowds.reserve('frog', 1);
  crowds.begin(camera());
  crowds.place('frog', new THREE.Vector3(5, 2, 3), 90, 3);
  crowds.end();
  const mesh = meshOf(crowds, 'frog');
  mesh.geometry.computeBoundingBox();
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(0, m);
  const box = mesh.geometry.boundingBox.clone().applyMatrix4(m);
  assert.ok(Math.abs(box.min.y - 2) < 0.02, `its feet on y = 2 (${box.min.y.toFixed(3)})`);
  assert.ok(box.min.x < 5 && box.max.x > 5 && box.min.z < 3 && box.max.z > 3, 'standing on (5, 3)');
  // heading 90 faces +Z: the frog is longer along z than across
  const size = box.getSize(new THREE.Vector3());
  const plain = createModel('frog').geometry;
  plain.computeBoundingBox();
  const own = plain.boundingBox.getSize(new THREE.Vector3());
  if (Math.abs(own.x - own.z) > 0.01) assert.ok(Math.abs(size.z - own.x * 3) < 0.02, `turned to face +Z (${size.z.toFixed(3)} against ${(own.x * 3).toFixed(3)})`);
  const [placed] = crowds.placed();
  assert.equal(placed.kind, 'frog');
  assert.ok(placed.position.distanceTo(new THREE.Vector3(5, 2, 3)) < 1e-9);
  assert.ok(Math.abs(placed.height - own.y * 3) < 1e-6, `its height is the model's at its scale (${placed.height})`);
  crowds.dispose();
});

test('triangles counts what is drawn', () => {
  const crowds = createCrowds(world());
  crowds.reserve('frog', 20);
  crowds.begin(camera());
  for (let i = 0; i < 10; i++) crowds.place('frog', new THREE.Vector3(i, 0, 5), 0, 1);
  crowds.end();
  assert.equal(crowds.triangles(), 10 * frogTriangles);
  // a kind with nothing placed this frame costs nothing
  crowds.begin(camera());
  crowds.end();
  assert.equal(crowds.triangles(), 0);
  assert.equal(crowds.calls(), 0);
  crowds.dispose();
});

test('the crowds are in the scene until disposed', () => {
  const w = world();
  const crowds = createCrowds(w);
  crowds.reserve('frog', 1);
  crowds.begin(null);
  crowds.place('frog', new THREE.Vector3(0, 0, 500), 0, 1);
  crowds.end();
  assert.equal(meshOf(crowds, 'frog').count, 1, 'with no camera nothing is too far');
  assert.ok(w.scene.children.includes(crowds.group));
  crowds.dispose();
  assert.ok(!w.scene.children.includes(crowds.group));
});

// ---- baked crowd models (world/critters/crowd-models.js): clips frozen into morph targets <clip>.<k>, two levels of detail ----

/** A synthetic baked model: a box (12 triangles) or a tetrahedron (4) with morphs run.0 ... run.7, each frame lifted k cm. */
function bakedGeometry(coarse) {
  const geometry = coarse
    ? new THREE.TetrahedronGeometry(0.2)
    : new THREE.BoxGeometry(0.4, 0.2, 0.1).toNonIndexed();
  const count = geometry.getAttribute('position').count;
  geometry.morphAttributes.position = Array.from({ length: 8 }, (_, k) => {
    const delta = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) delta[i * 3 + 1] = k * 0.01;
    return Object.assign(new THREE.Float32BufferAttribute(delta, 3), { name: `run.${k}` });
  });
  geometry.morphTargetsRelative = true;
  return geometry;
}
const bakedModel = () => ({
  lods: [{ geometry: bakedGeometry(false), until: 30 }, { geometry: bakedGeometry(true) }],
  material: new THREE.MeshStandardMaterial(),
  clips: { run: { frames: 8, seconds: 2 } },
  height: 0.2,
  pivot: 0,
});
const rounded = weights => Object.fromEntries(Object.entries(weights).filter(([, w]) => w > 0).map(([k, w]) => [k, +w.toFixed(9)]));

test('clipPose blends the two frames round the time', () => {
  const model = bakedModel();
  // 3.5 frames into the 2 s clip: halfway from run.3 to run.4
  assert.deepEqual(rounded(clipPose(model, 'run', 3.5 / 8 * 2)), { 'run.3': 0.5, 'run.4': 0.5 });
  // the phase moves a critter along its own clip
  assert.deepEqual(rounded(clipPose(model, 'run', 0, 3.5 / 8)), { 'run.3': 0.5, 'run.4': 0.5 });
  // past the last frame it wraps round to the first
  assert.deepEqual(rounded(clipPose(model, 'run', 7.5 / 8 * 2)), { 'run.7': 0.5, 'run.0': 0.5 });
  assert.deepEqual(rounded(clipPose(model, 'run', 2 + 7.75 / 8 * 2)), { 'run.7': 0.25, 'run.0': 0.75 });
  // a time before the clip's start runs it backwards, still round
  assert.deepEqual(rounded(clipPose(model, 'run', -0.25 / 8 * 2)), { 'run.7': 0.25, 'run.0': 0.75 });
  for (const t of [0, 0.3, 1.1, 5.55, -3.2]) {
    const sum = Object.values(clipPose(model, 'run', t, 0.37)).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `the weights at ${t} s add up to 1 (${sum})`);
  }
});

test('a crowd with two levels draws near critters fine and far ones coarse', () => {
  const model = bakedModel();
  const crowds = createCrowds(world());
  crowds.reserve('lizard', 4, model);
  crowds.begin(camera());
  const pose = { morphs: clipPose(model, 'run', 3.5 / 8 * 2) };
  assert.ok(crowds.place('lizard', new THREE.Vector3(10, 0, 0), 0, 1, pose) >= 0, 'at 10 m');
  assert.ok(crowds.place('lizard', new THREE.Vector3(60, 0, 0), 0, 1, pose) >= 0, 'at 60 m');
  crowds.end();
  assert.equal(crowds.calls(), 2, 'one call a level');
  const [fine, coarse] = crowds.meshes.filter(m => m.userData.kind === 'lizard').sort((a, b) => a.userData.level - b.userData.level);
  assert.equal(fine.geometry, model.lods[0].geometry);
  assert.equal(coarse.geometry, model.lods[1].geometry);
  assert.equal(fine.count, 1, 'the one at 10 m is drawn fine');
  assert.equal(coarse.count, 1, 'the one at 60 m is drawn coarse');
  assert.equal(fine.material, model.material);
  assert.equal(coarse.material, model.material);
  assert.equal(crowds.triangles(), 12 + 4);
  // both levels pose their critter: run.3 and run.4 at half each
  for (const mesh of [fine, coarse]) {
    const row = mesh.geometry.morphAttributes.position.length + 1;
    const data = mesh.morphTexture.source.data.data;
    assert.equal(row, 9);
    assert.deepEqual([data[1 + 3], data[1 + 4], data[1 + 5]], [0.5, 0.5, 0], `${mesh.name}: its critter's pose`);
  }
  assert.ok(Math.abs(crowds.placed()[0].height - 0.2) < 1e-9, 'the height is the model\'s');
  // all come near: all fine, one call
  crowds.begin(camera());
  for (let i = 0; i < 4; i++) crowds.place('lizard', new THREE.Vector3(5 + i, 0, 0), 0, 1);
  crowds.end();
  assert.equal(fine.count, 4);
  assert.equal(coarse.count, 0);
  assert.equal(crowds.calls(), 1);
  crowds.dispose();
});

// The sun's shadow pass drew every critter drawn, the 28 m box or not (10-20k triangles at the far pool). Now only those whose
// bounds touch its box are in it, first in the instances, with a soft shade under those out of it; and a critter keeps its finer level
// 8 % past the switch, so it does not flicker.
test('only the critters in the sun\'s shadow box cast, and a critter keeps its finer level a little past the switch', () => {
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 112 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(0.3, 0.9, 0.3).normalize().multiplyScalar(56);
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  const crowds = createCrowds({ scene: new THREE.Scene(), lighting: { sun } }, { groundAt: () => 0 });
  crowds.reserve('frog', 4);
  crowds.begin(camera());
  crowds.place('frog', new THREE.Vector3(60, 0, 0), 0, 1); // out of the box: drawn, casts nothing
  crowds.place('frog', new THREE.Vector3(2, 0, -3), 0, 1); // in it
  crowds.end();
  const frog = meshOf(crowds, 'frog');
  assert.equal(frog.count, 2, 'both are drawn');
  assert.ok(frog.castShadow);
  frog.onBeforeShadow();
  assert.equal(frog.count, 1, 'one is drawn in the shadow pass');
  frog.onAfterShadow();
  assert.equal(frog.count, 2);
  const at = i => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(frog.instanceMatrix.array, i * 16));
  assert.deepEqual(at(0).toArray(), [2, 0, -3], 'the one that casts comes first');
  assert.deepEqual(at(1).toArray(), [60, 0, 0], 'the other right after it');
  const { shades } = crowds;
  assert.equal(shades.count, 1, 'a soft shade under the one out of the box only (in it, its real shadow)');
  assert.ok(Math.abs(new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(shades.instanceMatrix.array, 0)).x - 60) < 1);
  assert.ok(shades.geometry.getAttribute('aShade').getX(0) > 0.3);
  assert.equal(crowds.calls(), 2, 'the shades are one call');
  crowds.begin(camera());
  crowds.place('frog', new THREE.Vector3(60, 0, 0), 0, 1);
  crowds.end();
  assert.equal(frog.castShadow, false, 'none in the box: the shadow pass skips the kind');
  crowds.dispose();

  const model = bakedModel(); // fine within 30 m
  const lizards = createCrowds(world());
  lizards.reserve('lizard', 1, model);
  const [fine, coarse] = lizards.meshes.length ? lizards.meshes : (lizards.ready(), lizards.meshes);
  const pose = {};
  const levelAt = d => {
    lizards.begin(camera());
    lizards.place('lizard', new THREE.Vector3(d, 0, 0), 0, 1, pose);
    lizards.end();
    return fine.count ? 0 : coarse.count ? 1 : -1;
  };
  assert.equal(levelAt(20), 0);
  assert.equal(levelAt(32), 0, 'going away: fine to 8 % past 30 m');
  assert.equal(levelAt(33), 1);
  assert.equal(levelAt(29.5), 0, 'coming near: fine again at the switch, never coarser than before');
  lizards.dispose();
});

test('a baked crowd GLB\'s scene becomes levels in metres with named frames', () => {
  // As the GLTFLoader gives a quantized file: 16-bit positions and frames, the node scaling them back to metres.
  const scene = new THREE.Group();
  scene.userData = { clips: { run: { frames: 2, seconds: 0.5 } }, length: 0.8, height: 0.4, pivot: 0 };
  const material = new THREE.MeshStandardMaterial();
  const level = (name, scale, until) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Int16Array([0, 0, 0, 32767, 0, 0, 0, 32767, 0]), 3, true));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array([0, 0, 127, 0, 0, 127, 0, 0, 127]), 3, true));
    geometry.morphAttributes.position = [0, 1].map(k => new THREE.BufferAttribute(new Int16Array([0, 16384 * k, 0, 0, 0, 0, 0, 0, 0]), 3, true));
    geometry.morphTargetsRelative = true;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.scale.setScalar(scale);
    mesh.morphTargetDictionary = { 'run.0': 0, 'run.1': 1 };
    if (until) mesh.userData.until = until;
    scene.add(mesh);
  };
  level('far', 0.5);
  level('near', 0.8, 30);
  const model = crowdModelFrom({ scene });
  assert.equal(model.lods.length, 2);
  const [fine, coarse] = model.lods;
  assert.equal(fine.until, 30);
  assert.ok(Math.abs(fine.geometry.getAttribute('position').getX(1) - 0.8) < 1e-4, 'positions in metres');
  assert.ok(Math.abs(coarse.geometry.getAttribute('position').getX(1) - 0.5) < 1e-4, 'the coarse level is its own');
  assert.ok(Math.abs(fine.geometry.getAttribute('normal').getZ(0) - 1) < 1e-6);
  const frames = fine.geometry.morphAttributes.position;
  assert.deepEqual(frames.map(a => a.name), ['run.0', 'run.1']);
  assert.ok(Math.abs(frames[1].getY(0) - 0.4) < 1e-3, `the frames too (${frames[1].getY(0)})`);
  assert.ok(fine.geometry.morphTargetsRelative);
  assert.equal(model.material, material);
  assert.deepEqual(model.clips, { run: { frames: 2, seconds: 0.5 } });
  assert.equal(model.height, 0.4);
  assert.equal(model.pivot, 0);
});

test('the small lizard is the owner\'s model baked within the budget', async () => {
  const model = crowdModelFrom(await loadGlb(new URL('../assets/critters/smaedla.glb', import.meta.url)));
  const triangles = g => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  assert.ok(triangles(model.lods[0].geometry) <= 800, `near ${triangles(model.lods[0].geometry)} triangles`);
  assert.ok(triangles(model.lods[1].geometry) <= 250, `far ${triangles(model.lods[1].geometry)} triangles`);
  assert.equal(model.lods[0].until, 30);
  for (const clip of ['run', 'idle', 'drink', 'look']) assert.equal(model.clips[clip]?.frames, 8, `${clip} has 8 frames`);
  assert.ok(Math.abs(model.clips.run.seconds - 0.45) < 0.05 && Math.abs(model.clips.idle.seconds - 3) < 0.5);
  for (const { geometry } of model.lods) {
    const frames = geometry.morphAttributes.position;
    const names = frames.map(a => a.name);
    for (const [clip, { frames: n }] of Object.entries(model.clips)) {
      for (let k = 0; k < n; k++) assert.ok(names.includes(`${clip}.${k}`), `${clip}.${k}`);
      // each frame differs from the next: the clip moves
      for (let k = 0; k < n; k++) {
        const a = frames[names.indexOf(`${clip}.${k}`)], b = frames[names.indexOf(`${clip}.${(k + 1) % n}`)];
        let most = 0;
        for (let i = 0; i < a.count; i++) most = Math.max(most, Math.hypot(a.getX(i) - b.getX(i), a.getY(i) - b.getY(i), a.getZ(i) - b.getZ(i)));
        assert.ok(most > 0.002, `${clip}.${k} and the next differ (${most.toFixed(4)} m)`);
      }
    }
  }
  const box = new THREE.Box3().setFromBufferAttribute(model.lods[0].geometry.getAttribute('position'));
  assert.ok(Math.abs(box.max.x - box.min.x - 0.8) < 0.01, `0.8 m nose to tail (${(box.max.x - box.min.x).toFixed(3)})`);
  assert.ok(Math.abs(box.min.y) < 0.005, `feet on y = 0 (${box.min.y.toFixed(4)})`);
  assert.ok(Math.abs(model.height - (box.max.y - box.min.y)) < 0.005);
});

test('the grazer is the owner\'s model baked within the budget, walking, trotting and grazing', async () => {
  const model = crowdModelFrom(await loadGlb(new URL('../assets/critters/grasbitur.glb', import.meta.url)));
  const triangles = g => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  assert.ok(triangles(model.lods[0].geometry) <= 1500, `near ${triangles(model.lods[0].geometry)} triangles`);
  assert.ok(triangles(model.lods[1].geometry) <= 400, `far ${triangles(model.lods[1].geometry)} triangles`);
  assert.equal(model.lods[0].until, 30);
  for (const clip of ['walk', 'trot', 'graze', 'look']) assert.equal(model.clips[clip]?.frames, 8, `${clip} has 8 frames`);
  // the game moves a walking or trotting grazer on at its clip's stride a cycle, the trot the quicker
  const speed = clip => model.clips[clip].stride / model.clips[clip].seconds;
  assert.ok(speed('walk') > 0.3 && speed('trot') > 1.5 * speed('walk'), `walk ${speed('walk')} m/s, trot ${speed('trot')} m/s`);
  for (const { geometry } of model.lods) {
    const frames = geometry.morphAttributes.position;
    const names = frames.map(a => a.name);
    for (const [clip, { frames: n }] of Object.entries(model.clips)) {
      for (let k = 0; k < n; k++) assert.ok(names.includes(`${clip}.${k}`), `${clip}.${k}`);
      for (let k = 0; k < n; k++) {
        const a = frames[names.indexOf(`${clip}.${k}`)], b = frames[names.indexOf(`${clip}.${(k + 1) % n}`)];
        let most = 0;
        for (let i = 0; i < a.count; i++) most = Math.max(most, Math.hypot(a.getX(i) - b.getX(i), a.getY(i) - b.getY(i), a.getZ(i) - b.getZ(i)));
        assert.ok(most > 0.005, `${clip}.${k} and the next differ (${most.toFixed(4)} m)`);
      }
    }
  }
  const box = new THREE.Box3().setFromBufferAttribute(model.lods[0].geometry.getAttribute('position'));
  assert.ok(Math.abs(box.max.x - box.min.x - 2.5) < 0.03, `2.5 m beak to tail (${(box.max.x - box.min.x).toFixed(3)})`);
  assert.ok(Math.abs(box.min.y) < 0.01, `feet on y = 0 (${box.min.y.toFixed(4)})`);
  assert.ok(Math.abs(model.height - (box.max.y - box.min.y)) < 0.01);
});

test('the flyer is the owner\'s model baked within the budget, flapping, gliding and perching', async () => {
  const model = crowdModelFrom(await loadGlb(new URL('../assets/critters/flugdyr.glb', import.meta.url)));
  const triangles = g => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  assert.ok(triangles(model.lods[0].geometry) <= 800, `near ${triangles(model.lods[0].geometry)} triangles`);
  assert.ok(triangles(model.lods[1].geometry) <= 250, `far ${triangles(model.lods[1].geometry)} triangles`);
  assert.equal(model.lods[0].until, 30);
  for (const clip of ['flap', 'glide', 'perch']) assert.equal(model.clips[clip]?.frames, 8, `${clip} has 8 frames`);
  const seconds = clip => model.clips[clip].seconds;
  assert.ok(Math.abs(seconds('flap') - 0.5) < 0.05 && Math.abs(seconds('glide') - 3) < 0.5 && Math.abs(seconds('perch') - 4) < 0.5);
  for (const { geometry } of model.lods) {
    const frames = geometry.morphAttributes.position;
    const names = frames.map(a => a.name);
    for (const [clip, { frames: n }] of Object.entries(model.clips)) {
      for (let k = 0; k < n; k++) assert.ok(names.includes(`${clip}.${k}`), `${clip}.${k}`);
      for (let k = 0; k < n; k++) {
        const a = frames[names.indexOf(`${clip}.${k}`)], b = frames[names.indexOf(`${clip}.${(k + 1) % n}`)];
        let most = 0;
        for (let i = 0; i < a.count; i++) most = Math.max(most, Math.hypot(a.getX(i) - b.getX(i), a.getY(i) - b.getY(i), a.getZ(i) - b.getZ(i)));
        assert.ok(most > 0.002, `${clip}.${k} and the next differ (${most.toFixed(4)} m)`);
      }
    }
  }
  // the near level's box in each frame of a clip (the frames are offsets from the rest shape)
  const geometry = model.lods[0].geometry;
  const rest = geometry.getAttribute('position');
  const frameBox = (clip, k) => {
    const d = geometry.morphAttributes.position.find(a => a.name === `${clip}.${k}`);
    const box = new THREE.Box3(), p = new THREE.Vector3();
    for (let i = 0; i < rest.count; i++) box.expandByPoint(p.set(rest.getX(i) + d.getX(i), rest.getY(i) + d.getY(i), rest.getZ(i) + d.getZ(i)));
    return box;
  };
  const box = new THREE.Box3().setFromBufferAttribute(rest);
  assert.ok(Math.abs(box.max.x - box.min.x - 0.77) < 0.04, `0.77 m beak to tail (${(box.max.x - box.min.x).toFixed(3)})`);
  const span = box.max.z - box.min.z;
  assert.ok(span > 1 && span < 1.5, `1 to 1.5 m between the wing tips (${span.toFixed(3)})`);
  assert.ok(Math.abs(box.min.y) < 0.005, `feet on y = 0 (${box.min.y.toFixed(4)})`);
  assert.ok(Math.abs(model.height - (box.max.y - box.min.y)) < 0.005);
  const range = (clip, f) => { const v = [...Array(8).keys()].map(k => f(frameBox(clip, k))); return [Math.min(...v), Math.max(...v)]; };
  // flapping, the wing tips rise above its back and sweep down below it
  const [low, high] = range('flap', b => b.max.y - b.min.y);
  assert.ok(high - low > 0.15, `the wings beat (${low.toFixed(3)} to ${high.toFixed(3)} m tall)`);
  // gliding, the wings stay spread
  const [narrowest] = range('glide', b => b.max.z - b.min.z);
  assert.ok(narrowest > 0.9 * span, `glide keeps the wings spread (${narrowest.toFixed(3)} of ${span.toFixed(3)} m)`);
  // perched, it stands on its toes on the ledge with its wings folded along its sides
  const [lowest, highestFoot] = range('perch', b => b.min.y);
  assert.ok(lowest > -0.005 && highestFoot < 0.005, `perched on its toes (${lowest.toFixed(4)} to ${highestFoot.toFixed(4)} m)`);
  const [, widest] = range('perch', b => b.max.z - b.min.z);
  assert.ok(widest < 0.3, `wings folded (${widest.toFixed(3)} m wide)`);
});

test('the frog is baked within the budget, crouching, leaping and breathing with its feet on the ground', async () => {
  const model = crowdModelFrom(await loadGlb(new URL('../assets/critters/froskur.glb', import.meta.url)));
  const triangles = g => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  assert.ok(triangles(model.lods[0].geometry) <= 700, `near ${triangles(model.lods[0].geometry)} triangles`);
  assert.ok(triangles(model.lods[1].geometry) <= 260, `far ${triangles(model.lods[1].geometry)} triangles`);
  assert.equal(model.lods[0].until, 30);
  for (const { geometry } of model.lods) {
    const names = (geometry.morphAttributes.position ?? []).map(a => a.name);
    assert.deepEqual(names, ['leap', 'crouch', 'breathe']);
  }
  const geometry = model.lods[0].geometry;
  const rest = geometry.getAttribute('position');
  const box = new THREE.Box3().setFromBufferAttribute(rest);
  assert.ok(Math.abs(box.max.x - box.min.x - 0.22) < 0.015, `0.22 m nose to rump (${(box.max.x - box.min.x).toFixed(3)})`);
  assert.ok(box.min.y >= -0.002 && box.min.y <= 0.005, `feet on y = 0 (${box.min.y.toFixed(4)})`);
  const morphBox = name => {
    const d = geometry.morphAttributes.position.find(a => a.name === name);
    const out = new THREE.Box3(), p = new THREE.Vector3();
    for (let i = 0; i < rest.count; i++) out.expandByPoint(p.set(rest.getX(i) + d.getX(i), rest.getY(i) + d.getY(i), rest.getZ(i) + d.getZ(i)));
    return out;
  };
  const crouch = morphBox('crouch');
  const leap = morphBox('leap');
  assert.ok(crouch.min.y >= -0.002, `crouch keeps feet on y = 0 (${crouch.min.y.toFixed(4)})`);
  assert.ok(crouch.max.y < box.max.y - 0.008, `crouch lowers the back (${crouch.max.y.toFixed(3)} < ${box.max.y.toFixed(3)})`);
  assert.ok((leap.max.x - leap.min.x) > (box.max.x - box.min.x) * 1.25, `leap kicks the legs out (${(leap.max.x - leap.min.x).toFixed(3)} m)`);
});

test('the snail, beetle, turtle and songbird are baked within budget with morphs and GPU wing tags', async () => {
  const triangles = g => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  const morphBox = (geometry, name) => {
    const rest = geometry.getAttribute('position');
    const d = geometry.morphAttributes.position.find(a => a.name === name);
    const out = new THREE.Box3(), p = new THREE.Vector3();
    for (let i = 0; i < rest.count; i++) out.expandByPoint(p.set(rest.getX(i) + d.getX(i), rest.getY(i) + d.getY(i), rest.getZ(i) + d.getZ(i)));
    return out;
  };

  // 1. Snigill
  const snail = crowdModelFrom(await loadGlb(new URL('../assets/critters/snigill.glb', import.meta.url)));
  assert.ok(triangles(snail.lods[0].geometry) <= 700 && triangles(snail.lods[1].geometry) <= 260);
  for (const { geometry } of snail.lods) {
    assert.deepEqual((geometry.morphAttributes.position ?? []).map(a => a.name), ['hide', 'sway']);
  }
  const snailBox = new THREE.Box3().setFromBufferAttribute(snail.lods[0].geometry.getAttribute('position'));
  assert.ok(Math.abs(snailBox.max.x - snailBox.min.x - 0.22) < 0.02);
  assert.ok(snailBox.min.y >= -0.002 && snailBox.min.y <= 0.005);
  const snailHide = morphBox(snail.lods[0].geometry, 'hide');
  assert.ok(snailHide.max.x < snailBox.max.x - 0.03, 'hide draws the head inside the shell');
  assert.ok(snailHide.min.y >= -0.002, 'hide keeps the tucked foot on y = 0');

  // 2. Bjalla
  const beetle = crowdModelFrom(await loadGlb(new URL('../assets/critters/bjalla.glb', import.meta.url)));
  assert.ok(triangles(beetle.lods[0].geometry) <= 700 && triangles(beetle.lods[1].geometry) <= 260);
  assert.equal(beetle.pivot, 0.052);
  for (const { geometry } of beetle.lods) {
    assert.deepEqual((geometry.morphAttributes.position ?? []).map(a => a.name), ['kickA', 'kickB']);
  }
  const beetleBox = new THREE.Box3().setFromBufferAttribute(beetle.lods[0].geometry.getAttribute('position'));
  assert.ok(Math.abs(beetleBox.min.y + beetle.pivot) < 0.004, 'soles stand on ground when shifted by pivot');
  const kickA = beetle.lods[0].geometry.morphAttributes.position[0];
  const kickB = beetle.lods[0].geometry.morphAttributes.position[1];
  let legDiff = 0;
  for (let i = 0; i < kickA.count; i++) legDiff = Math.max(legDiff, Math.hypot(kickA.getX(i) - kickB.getX(i), kickA.getY(i) - kickB.getY(i), kickA.getZ(i) - kickB.getZ(i)));
  assert.ok(legDiff > 0.015, `kickA and kickB alternate legs (${legDiff.toFixed(4)} m)`);

  // 3. Skjaldbaka
  const turtle = crowdModelFrom(await loadGlb(new URL('../assets/critters/skjaldbaka.glb', import.meta.url)));
  assert.ok(triangles(turtle.lods[0].geometry) <= 700 && triangles(turtle.lods[1].geometry) <= 260);
  for (const { geometry } of turtle.lods) {
    assert.deepEqual((geometry.morphAttributes.position ?? []).map(a => a.name), ['hide', 'look', 'stretch']);
  }
  const turtleBox = new THREE.Box3().setFromBufferAttribute(turtle.lods[0].geometry.getAttribute('position'));
  assert.ok(Math.abs(turtleBox.max.x - turtleBox.min.x - 0.36) < 0.025);
  assert.ok(turtleBox.min.y >= -0.002 && turtleBox.min.y <= 0.005);
  const turtleStretch = morphBox(turtle.lods[0].geometry, 'stretch');
  const turtleHide = morphBox(turtle.lods[0].geometry, 'hide');
  assert.ok(turtleStretch.min.y >= -0.002, 'stretch keeps all four feet planted');
  const turtlePos = turtle.lods[0].geometry.getAttribute('position');
  const stretchDelta = turtle.lods[0].geometry.morphAttributes.position.find(a => a.name === 'stretch');
  let restHeadY = -Infinity, stretchHeadY = -Infinity;
  for (let i = 0; i < turtlePos.count; i++) {
    if (turtlePos.getX(i) > 0.11) {
      restHeadY = Math.max(restHeadY, turtlePos.getY(i));
      stretchHeadY = Math.max(stretchHeadY, turtlePos.getY(i) + stretchDelta.getY(i));
    }
  }
  assert.ok(stretchHeadY > restHeadY + 0.015, `stretch raises the head (${restHeadY.toFixed(3)} -> ${stretchHeadY.toFixed(3)} m)`);
  assert.ok(turtleHide.max.x < turtleBox.max.x - 0.025, 'hide retracts the head');

  // 4. Smáfugl (`fugl.glb`)
  const bird = crowdModelFrom(await loadGlb(new URL('../assets/critters/fugl.glb', import.meta.url)));
  assert.ok(triangles(bird.lods[0].geometry) <= 500 && triangles(bird.lods[1].geometry) <= 190);
  assert.ok(bird.wing?.shoulder && bird.wing?.fold, 'wing hinge and fold stored in extras');
  for (const { geometry } of bird.lods) {
    const tag = geometry.getAttribute('aWing');
    assert.ok(tag && tag.count === geometry.getAttribute('position').count, 'both LODs carry aWing');
    let left = 0, right = 0;
    for (let i = 0; i < tag.count; i++) {
      if (tag.getX(i) > 0.5) right++;
      if (tag.getX(i) < -0.5) left++;
    }
    assert.ok(left > 5 && right > 5, `both wings tagged (${left} L, ${right} R)`);
  }
  const crowds = createCrowds(world());
  crowds.reserve('bird', 3, bird);
  crowds.begin(camera());
  crowds.place('bird', new THREE.Vector3(8, 0, 0), 0, 1, { wings: [0.4, 1] });
  crowds.place('bird', new THREE.Vector3(55, 0, 0), 0, 1, { wings: [0, 0] });
  crowds.end();
  const [fine, coarse] = crowds.meshes.filter(m => m.userData.kind === 'bird');
  assert.equal(fine.count, 1);
  assert.equal(coarse.count, 1);
  assert.ok(fine.material.userData.wingShader, 'crowds wraps baked winged GLBs in birdMaterial');
  assert.ok(fine.geometry.hasAttribute('aFlight') && coarse.geometry.hasAttribute('aFlight'), 'both LODs receive aFlight');
  crowds.dispose();
});

test('Android quality auto-tuning caps pixel ratio at 1x and chooses low on <=3 GB tablets', () => {
  const androidTablet = { userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-X200)', deviceMemory: 4 };
  const qTablet = pickQuality(new URLSearchParams(), androidTablet);
  assert.equal(qTablet.name, 'tablet');
  assert.equal(qTablet.maxScale, 1, 'Android caps resolution scale at 1x unless overridden');

  const androidLowMem = { userAgent: 'Mozilla/5.0 (Linux; Android 12; Lenovo TB-X306F)', deviceMemory: 3 };
  const qLow = pickQuality(new URLSearchParams(), androidLowMem);
  assert.equal(qLow.name, 'low', 'Android with <=3 GB RAM selects low preset');
  assert.equal(qLow.maxScale, 1);

  const overridden = pickQuality(new URLSearchParams('quality=high&resolutionCap=1.5'), androidLowMem);
  assert.equal(overridden.name, 'high');
  assert.equal(overridden.maxScale, 1.5);
});

test('crowds skip shadow-map rendering when castShadow is false and only upload morphs when weights change', () => {
  const crowds = createCrowds(world(), { castShadow: false, groundAt: () => 0 });
  crowds.reserve('turtle', 4);
  crowds.ready();
  const mesh = meshOf(crowds, 'turtle');
  assert.equal(mesh.castShadow, false, 'skips shadow pass');

  const cam = camera();
  crowds.begin(cam);
  crowds.end();
  assert.equal(mesh.visible, false, 'hidden while count is 0');
  crowds.begin(cam);
  crowds.place('turtle', new THREE.Vector3(0, 0, -6), 0, 1.5, { morphs: { hide: 0, look: 0.4 } });
  crowds.end();
  assert.equal(mesh.visible, true);
  assert.equal(crowds.shades.visible, true, 'ground contact shadow replaces shadow-map pass');
  const v1 = mesh.morphTexture.version;

  // Identical frame: morphTexture version must NOT increment
  crowds.begin(cam);
  crowds.place('turtle', new THREE.Vector3(0, 0, -6), 0, 1.5, { morphs: { hide: 0, look: 0.4 } });
  crowds.end();
  assert.equal(mesh.morphTexture.version, v1, 'morphTexture skipped when weights are unchanged');

  // Changed weight: morphTexture version MUST increment
  crowds.begin(cam);
  crowds.place('turtle', new THREE.Vector3(0, 0, -6), 0, 1.5, { morphs: { hide: 0.5, look: 0.1 } });
  crowds.end();
  assert.ok(mesh.morphTexture.version > v1, 'morphTexture uploads when a morph weight changes');
  crowds.dispose();
});

test("a later place has its animals' own models from the start when the chapter fetched them ahead, so what is drawn ahead is what the story draws them with", async () => {
  const { createForestLife, fetchLife } = await import('../world/forest/life.js?ahead'); // as the page has it at first: no animal's model is in
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const late = async url => { await new Promise(resolve => setTimeout(resolve, 5)); return loadGlb(new URL(url)); };
  const there = { scene: new THREE.Scene(), actors: new Map(), camera: camera(), loadModel: late };
  await fetchLife(there);
  const shape = { signedAt: (x, z) => Math.hypot(x, z) - 10, pools: [{ at: [0, 0], rx: 10, rz: 10, rot: 0 }] };
  const life = createForestLife(there, {
    seed: 31,
    layout: { biome: 'fen', clearing: { center: [0, 0], radius: 14 }, water: { level: 0, shape } },
    terrain: { heightAt: (x, z) => (shape.signedAt(x, z) < 0 ? -0.35 : 0.22) },
    water: { shape, level: 0, rippleAt() {} },
    placements: [{ name: 'waterLily', x: -1.5, y: 0.01, z: -1.5, scale: 1.2 }, { name: 'rock', x: 11, y: 0.22, z: 1.5, scale: 1.1 }],
  });
  there.scene.add(life.group);
  // as main.js draws a place ahead: its meshes are listed once and drawn a part a frame, each on a layer of its own
  const draw = (meshes, layer) => {
    for (const mesh of meshes) mesh.layers.enable(layer);
    there.camera.layers.set(layer);
    warmUp(renderer, there.scene, there.camera, { objects: meshes, shots: [() => life.update(0, 0)] });
    for (const mesh of meshes) mesh.layers.disable(layer);
  };
  for (const part of warmParts([life.group])) {
    draw(part, 31);
    await new Promise(resolve => setTimeout(resolve, 15));
  }
  await life.loaded;
  assert.ok(['frog', 'turtle', 'dragonfly', 'flyer'].every(kind => life.counts[kind] > 0), 'the wet land has animals the glade has not');
  const before = built.length;
  draw([...life.crowds.meshes, life.crowds.shades], 30); // all of them, wherever they are
  assert.equal(built.length, before);
  life.dispose();
});

test('forest life populates woodland clearings and wetlands with baked low-poly critters within budget', async () => {
  const loaderWorld = () => ({
    scene: new THREE.Scene(),
    actors: new Map(),
    camera: (() => {
      const c = new THREE.PerspectiveCamera(46, 1.6, 0.1, 300);
      c.position.set(0, 2, 12);
      c.lookAt(0, 0.5, 0);
      c.updateMatrixWorld();
      return c;
    })(),
    loadModel: url => loadGlb(new URL(url)),
  });

  // 1. Woodland clearing
  const wForest = loaderWorld();
  const forestLife = createForestLife(wForest, {
    seed: 11,
    layout: { clearing: { center: [0, 0], radius: 11 } },
    terrain: { heightAt: () => 0 },
    placements: [
      { name: 'broadleaf', x: -8, y: 0, z: -4, scale: 1 },
      { name: 'rock', x: 5, y: 0, z: 2, scale: 1 },
      { name: 'log', x: -4, y: 0, z: 3, scale: 1 },
    ],
  });
  await forestLife.loaded;
  forestLife.update(1 / 30, 2.5);
  assert.ok(forestLife.counts.bird >= 6 && forestLife.counts.lizard >= 4, 'birds and lizards in woodland clearing');
  assert.ok(forestLife.counts.beetle >= 2 && forestLife.counts.snail >= 2, 'beetles and snails near cover');
  assert.ok(forestLife.crowds.calls() <= 6 && forestLife.crowds.triangles() <= 12000);
  forestLife.dispose();

  // 2. Wetland with water shape & lily pads
  const wFen = loaderWorld();
  const shape = { signedAt: (x, z) => Math.hypot(x, z + 2) - 10, pools: [{ at: [0, -2], rx: 10, rz: 10, rot: 0 }] };
  let ripples = 0;
  const fenLife = createForestLife(wFen, {
    seed: 31,
    layout: { biome: 'fen', clearing: { center: [0, 0], radius: 14 }, water: { level: 0, shape } },
    terrain: { heightAt: (x, z) => (shape.signedAt(x, z) < 0 ? -0.35 : 0.22) },
    water: { shape, level: 0, rippleAt: () => { ripples++; } },
    placements: [
      { name: 'waterLily', x: -1.5, y: 0.01, z: -1.5, scale: 1.2 },
      { name: 'waterLily', x: 1.2, y: 0.01, z: -2.2, scale: 1.2 },
      { name: 'swampConifer', x: -9, y: 0.22, z: -5, scale: 1 },
      { name: 'rock', x: 6.5, y: 0.22, z: 1.5, scale: 1.1 },
    ],
  });
  await fenLife.loaded;
  for (let i = 0; i < 120; i++) fenLife.update(0.05, i * 0.05);
  assert.ok(fenLife.counts.turtle >= 4 && fenLife.counts.frog >= 6, 'basking turtles and frogs in wetlands');
  assert.ok(fenLife.counts.dragonfly >= 4 && fenLife.counts.flyer >= 1, 'dragonflies and overhead flyers in wetlands');
  assert.ok(ripples >= 1, 'hopping wetland frogs ripple the water');
  assert.ok(fenLife.crowds.calls() <= 8 && fenLife.crowds.triangles() <= 15000);
  fenLife.dispose();
});
