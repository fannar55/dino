import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { fakeGl } from './fake-gl.mjs';
import { keepPrograms } from '../engine/keep-programs.js';
import { warmUp } from '../engine/warm-up.js';
import { standIns } from '../engine/stand-ins.js';
import { wave, wet, waterKinds } from '../chapters/kafli2-swim.js';

// Stand-ins (engine/stand-ins.js): what a story makes on the spot, a ring on the water or a spray of drops, drawn once beforehand as
// a small hidden box made the same way, so the story's own builds no shader as the child watches. These run three's own renderer on
// a context that draws nothing and count the programs it builds.
function stage() {
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const keep = keepPrograms(renderer);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  scene.fog = new THREE.FogExp2(0xffffff, 0.01);
  scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
  camera.position.z = 5;
  const world = { scene, camera, THREE, forest: null };
  const draw = () => { renderer.render(scene, camera); keep(); return built.length; };
  const warm = made => { warmUp(renderer, scene, camera, { objects: made.objects }); keep(); made.dispose(); return built.length; };
  return { world, scene, draw, warm };
}
const water = [
  { name: 'a ring', make: c => wave(c, new THREE.Vector3()) },
  { name: 'a spray of drops', make: c => wet(c, new THREE.Vector3()) },
];

test('a ring and a spray on the water build shaders the first time they are drawn, so there is something to stand in for', () => {
  const { world, draw } = stage();
  let last = draw();
  for (const { name, make } of water) {
    make({ world, animate: fx => fx.step(0.4, 0.3) });
    const now = draw();
    assert.ok(now > last, name);
    last = now;
  }
});

test('and none once their stand-ins have been drawn', () => {
  const { world, draw, warm } = stage();
  const built = warm(standIns(world, waterKinds()));
  for (const { name, make } of water) {
    make({ world, animate: fx => fx.step(0.4, 0.3) });
    assert.equal(draw(), built, name);
  }
});

test('the ways a mesh is made that ask for a shader of their own each have their stand-in', () => {
  const plain = () => new THREE.MeshBasicMaterial();
  const box = () => new THREE.BoxGeometry();
  const crowd = tinted => {
    const mesh = new THREE.InstancedMesh(box(), plain(), 2);
    if (tinted) mesh.setColorAt(0, new THREE.Color());
    return mesh;
  };
  const alpha = () => {
    const geometry = box(), n = geometry.attributes.position.count;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(4 * n).fill(1), 4));
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }));
  };
  const ways = [
    [new THREE.Mesh(box(), plain()), [plain()]],
    [crowd(false), [plain(), { crowd: true }]],
    [crowd(true), [plain(), { crowd: true, tinted: true }]],
    [alpha(), [new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }), { alpha: true }]],
  ];
  const { scene, draw, warm, world } = stage();
  const counts = ways.map(([, kind]) => warm(standIns(world, [kind])));
  assert.deepEqual(counts, [1, 2, 3, 4], 'each its own');
  scene.add(...ways.map(([mesh]) => mesh));
  assert.equal(draw(), 4, 'and the real ones build none');
});

test('a material a character wears for a while is drawn on its own skin, and the skin and its bones are the character\'s still after', () => {
  const { world, scene, draw, warm } = stage();
  const geometry = new THREE.BoxGeometry(), n = geometry.attributes.position.count;
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(4 * n), 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(4 * n).map((_, i) => (i % 4 ? 0 : 1)), 4));
  const skin = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  const bone = new THREE.Bone();
  bone.position.y = 1;
  skin.add(bone);
  skin.bind(new THREE.Skeleton([bone]));
  scene.add(skin);
  draw();
  const thrown = [];
  geometry.addEventListener('dispose', () => thrown.push('its geometry'));
  const { dispose } = skin.skeleton;
  skin.skeleton.dispose = () => { thrown.push('its bones'); dispose.call(skin.skeleton); };
  const glow = () => new THREE.MeshLambertMaterial({ emissive: 0x332211 });
  const made = standIns(world, [[glow(), { skin }]]);
  const [stand] = made.objects[0].children;
  const built = warm(made);
  skin.material = glow();
  assert.equal(draw(), built, 'the shader it wears for a while is built already');
  assert.equal(stand.skeleton, skin.skeleton, 'by a mesh on its own bones');
  assert.ok(stand.bindMatrix.equals(skin.bindMatrix));
  assert.deepEqual(thrown, []);
});

test('what has a way of its own to go is thrown away by it, once, and what it holds is left to it', () => {
  const { world, scene } = stage();
  const before = scene.children.length, gone = [];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  mesh.geometry.addEventListener('dispose', () => gone.push('its geometry'));
  const made = standIns(world, [{ object: mesh, dispose: () => gone.push('itself') }]);
  assert.ok(made.objects.some(o => o.getObjectById(mesh.id)));
  made.dispose();
  assert.deepEqual(gone, ['itself']);
  assert.equal(scene.children.length, before);
});

test('stand-ins are out of sight until they are drawn, take a ready-made object too, and leave nothing in the scene', () => {
  const { world, scene } = stage();
  const before = scene.children.length;
  const bird = new THREE.Group();
  const made = standIns(world, [[new THREE.MeshBasicMaterial()], bird]);
  assert.equal(scene.children.length, before + 1);
  assert.ok(made.objects.every(o => !o.visible), 'nobody sees them in the picture behind the start button');
  assert.ok(made.objects.some(o => o.getObjectById(bird.id)));
  made.dispose();
  assert.equal(scene.children.length, before);
});
