import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildAhead, warmUp, warmParts } from '../engine/warm-up.js';
import { createCrowds } from '../world/critters/crowd.js';
import { fakeGl } from './fake-gl.mjs';

// The warm-up draw (engine/warm-up.js): what has never been drawn is drawn once, behind the black, so its shaders are built where
// no frame the child sees stalls. These tests use a renderer that records what each draw would have seen.

/** A renderer that notes, at every render, where the camera is and what is shown and culled; and the 1-pixel read that waits. */
function recordingRenderer(watch) {
  const log = [];
  const renderer = {
    info: { programs: [] },
    shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false },
    getContext: () => ({ RGBA: 6408, UNSIGNED_BYTE: 5121, readPixels: () => log.push({ read: true }) }),
    render(scene, camera) {
      camera.updateMatrixWorld();
      log.push({
        position: camera.position.toArray().map(v => +v.toFixed(3) || 0),
        looking: new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).toArray().map(v => +v.toFixed(3) || 0),
        fov: camera.fov,
        shadows: renderer.shadowMap.needsUpdate,
        objects: watch.map(o => ({ name: o.name, visible: o.visible, culled: o.frustumCulled })),
      });
      renderer.info.programs.push({ name: `program ${renderer.info.programs.length}` });
    },
  };
  return { renderer, log };
}

/** A small world: an actor out of the story (its root hidden), a lid shell under it, a shadow-only caster, and a throwaway. */
function stage() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'actor';
  root.visible = false;
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  body.name = 'body';
  const lids = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  lids.name = 'lids';
  lids.visible = false; // shown only while the eyes are shut
  const caster = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  caster.name = 'caster';
  caster.visible = false; // takes part in the shadow pass only
  caster.onAfterShadow = () => { caster.visible = false; };
  body.add(lids, caster);
  root.add(body);
  const place = new THREE.Group(); // a place not in view: its group hidden
  place.name = 'place';
  place.visible = false;
  const flower = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  flower.name = 'flower';
  place.add(flower);
  scene.add(root, place);
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 1200);
  camera.position.set(1, 2, 3);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  return { scene, camera, root, body, lids, caster, place, flower };
}

test('one draw a shot, with the objects shown and unculled wherever they hide, then every flag as it was', () => {
  const { scene, camera, root, body, lids, caster, place, flower } = stage();
  const watch = [root, body, lids, caster, place, flower];
  const before = watch.map(o => ({ visible: o.visible, culled: o.frustumCulled }));
  const { renderer, log } = recordingRenderer(watch);
  const result = warmUp(renderer, scene, camera, {
    objects: [root, flower],
    shots: [{ position: [10, 1.5, 0], target: [0, 1.5, 0], fov: 50 }, { position: [0, 1.5, 10], target: [0, 1.5, 0], fov: 30 }],
  });
  const draws = log.filter(entry => !entry.read);
  assert.equal(draws.length, 2, 'one draw a shot');
  for (const draw of draws) {
    const seen = Object.fromEntries(draw.objects.map(o => [o.name, o]));
    for (const name of ['actor', 'body', 'lids', 'flower']) {
      assert.equal(seen[name].visible, true, `${name} is drawn`);
      assert.equal(seen[name].culled, false, `${name} is not culled, wherever it is`);
    }
    assert.equal(seen.place.visible, true, 'the hidden place a throwaway stands in is shown with it');
    assert.equal(seen.caster.visible, false, 'a mesh that only takes part in the shadow pass is left to the shadow pass');
    assert.equal(draw.shadows, true, 'the shadow pass runs');
  }
  watch.forEach((o, i) => {
    assert.equal(o.visible, before[i].visible, `${o.name} shown as before`);
    assert.equal(o.frustumCulled, before[i].culled, `${o.name} culled as before`);
  });
  assert.equal(result.draws, 2);
  assert.equal(result.programs, 2, 'it says how many programs the draws built');
  assert.ok(result.ms >= 0);
});

test('the camera is posed for each shot, by a pose or by a function, and put back as it was', () => {
  const { scene, camera, root } = stage();
  const was = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov };
  const { renderer, log } = recordingRenderer([root]);
  warmUp(renderer, scene, camera, {
    objects: [root],
    shots: [
      { position: new THREE.Vector3(10, 1.5, 0), target: new THREE.Vector3(0, 1.5, 0), fov: 50 },
      cam => { cam.position.set(0, 4, 0); cam.lookAt(0, 0, -1); cam.fov = 70; cam.updateProjectionMatrix(); },
    ],
  });
  const [first, second] = log.filter(entry => !entry.read);
  assert.deepEqual(first.position, [10, 1.5, 0]);
  assert.deepEqual(first.looking, [-1, 0, 0]);
  assert.equal(first.fov, 50);
  assert.deepEqual(second.position, [0, 4, 0]);
  assert.equal(second.fov, 70);
  assert.ok(camera.position.equals(was.position) && camera.quaternion.equals(was.quaternion) && camera.fov === was.fov, 'the camera is back');
  const projection = camera.projectionMatrix.clone();
  camera.updateProjectionMatrix();
  assert.ok(camera.projectionMatrix.equals(projection), 'its projection is its own again');
});

test('it waits for the GPU once every draw is made, and with no shots it draws the camera as it is', () => {
  const { scene, camera, root } = stage();
  const { renderer, log } = recordingRenderer([root]);
  warmUp(renderer, scene, camera, { objects: [root] });
  assert.equal(log.length, 2);
  assert.deepEqual(log[0].position, [1, 2, 3], 'the view as it is');
  assert.deepEqual(log[1], { read: true }, 'and the read comes last, so the builds are paid for here');
});

test('a shot that fails still puts every flag and the camera back', () => {
  const { scene, camera, root, lids } = stage();
  const { renderer } = recordingRenderer([root]);
  const was = camera.position.clone();
  assert.throws(() => warmUp(renderer, scene, camera, { objects: [root], shots: [() => { throw new Error('no such shot'); }] }), /no such shot/);
  assert.equal(root.visible, false);
  assert.equal(lids.visible, false);
  assert.ok(camera.position.equals(was));
});

test('what a warm-up has built stays built when its throwaways are thrown away', () => {
  const { scene, camera, root } = stage();
  const { renderer } = recordingRenderer([root]);
  // three counts the materials that draw with a program and lets it go with the last of them
  renderer.info.programs.push({ name: 'sparkles', usedTimes: 1 }, { name: 'forest', usedTimes: 9 });
  warmUp(renderer, scene, camera, { objects: [root] });
  const used = () => Object.fromEntries(renderer.info.programs.filter(p => p.usedTimes).map(p => [p.name, p.usedTimes]));
  assert.deepEqual(used(), { sparkles: 2, forest: 10 }, 'one more than draw with it');
  warmUp(renderer, scene, camera, { objects: [root] });
  assert.deepEqual(used(), { sparkles: 2, forest: 10 }, 'and once only, however often it is drawn');
});

// main.js draws a place before the start button shows a part a frame (chapter.readyFirst), and a part's frame builds every shader its
// meshes need: meshes that share a material but draw with other shaders (instanced, skinned, morph frames of their own) are parts of
// their own. Chapter 4's crowds share one material over four kinds of critter, four shaders in a frame of 2 s.
test('a crowd or a pool that has nobody in it yet is drawn with one, for none is no draw at all, and is empty again after', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const pool = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 5);
  pool.count = 0;
  const crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 5);
  crowd.count = 3;
  const seeds = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.MeshBasicMaterial());
  seeds.geometry.instanceCount = 0;
  scene.add(pool, crowd, seeds);
  const drawn = [], counts = () => [pool.count, crowd.count, seeds.geometry.instanceCount];
  const { renderer } = recordingRenderer([]);
  renderer.render = () => drawn.push(counts());
  warmUp(renderer, scene, camera, { objects: [scene] });
  assert.deepEqual(drawn, [[1, 3, 1]]);
  assert.deepEqual(counts(), [0, 3, 0]);
});

test('a view may hide things again as it is made ready, as the forest does when it is culled for it: they are drawn all the same', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const bubbles = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  bubbles.visible = false;
  const animals = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 5);
  animals.count = 0;
  scene.add(bubbles, animals);
  const cull = () => { bubbles.visible = false; animals.count = 0; };
  const drawn = [];
  const { renderer } = recordingRenderer([]);
  renderer.render = () => drawn.push([bubbles.visible, animals.count]);
  warmUp(renderer, scene, camera, { objects: [scene], shots: [cull, cull] });
  assert.deepEqual(drawn, [[true, 1], [true, 1]]);
  assert.deepEqual([bubbles.visible, animals.count], [false, 0]);
});

test('a crowd with nobody in it casts its shadow too, so nothing is built as the first of them comes into the sun', () => {
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 2000);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  scene.add(sun);
  const crowds = createCrowds({ scene });
  crowds.reserve('frog', 2);
  const frame = there => {
    crowds.begin(camera);
    for (let i = 0; i < there; i++) crowds.place('frog', new THREE.Vector3(i, 0, -5), 0, 1);
    crowds.end();
    renderer.render(scene, camera);
  };
  frame(0);
  warmUp(renderer, scene, camera, { objects: [crowds.group] });
  const [frogs] = crowds.meshes;
  assert.deepEqual([frogs.count, frogs.castShadow], [0, false], 'nobody in it after, as before');
  const before = built.length;
  assert.ok(before >= 2, 'what they are drawn with and what their shadow is');
  frame(2);
  assert.deepEqual([frogs.count, frogs.castShadow], [2, true]);
  assert.equal(built.length, before);
});

test('every shadow is drawn with a shader of its own, whichever was cast before it: they share one material, and three does not see all that sets them apart', () => {
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 2000);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  const box = new THREE.BoxGeometry();
  const wing = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
  const shell = new THREE.Mesh(box, new THREE.MeshLambertMaterial());
  const crowd = new THREE.InstancedMesh(box, shell.material, 1);
  scene.add(sun);
  renderer.render(scene, camera); // the game has drawn a frame by then: three knows the lights
  scene.add(wing, shell, crowd);
  let counted = 0;
  const count = () => { counted++; };
  shell.onBeforeShadow = count; // a crowd has one of its own (world/critters/crowd.js)
  for (const mesh of [wing, shell, crowd]) mesh.castShadow = true;
  warmUp(renderer, scene, camera, { objects: [wing, shell, crowd] });
  assert.equal(counted, 1, 'what a mesh does before its shadow is done too');
  assert.equal(Object.hasOwn(wing, 'onBeforeShadow'), false, 'and is as it was after');
  assert.equal(shell.onBeforeShadow, count);
  const before = built.length;
  wing.visible = false; // the shell's shadow follows the crowd's now, not the wing's
  renderer.render(scene, camera);
  assert.equal(built.length, before);
});

/** Three things to draw, one of them hidden until the story shows it, on a driver that builds many shaders at a time or one. */
function threeKinds(sideBySide) {
  const { context, canvas, built, done } = fakeGl({ sideBySide });
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 2000);
  scene.add(new THREE.DirectionalLight());
  renderer.render(scene, camera);
  const box = new THREE.BoxGeometry(), spray = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ transparent: true }), 1);
  spray.visible = false;
  scene.add(new THREE.Mesh(box, new THREE.MeshLambertMaterial()), new THREE.Mesh(box, new THREE.MeshStandardMaterial()), spray);
  return { renderer, scene, camera, built, done };
}

test('the shaders of what is to be drawn are asked for side by side, a few ms a frame, and waited for with the page free: the draws find them built', async () => {
  const { renderer, scene, camera, built, done } = threeKinds(true);
  const asked = [];
  const tick = async () => { if (asked.push(built.length) === 6) for (const program of built) done.add(program); };
  assert.equal(await buildAhead(renderer, scene, camera, [scene], { tick, slice: 0 }), 3);
  assert.deepEqual(asked, [1, 2, 3, 3, 3, 3], 'a frame for each here, and none waits until the one before it is done');
  warmUp(renderer, scene, camera, { objects: [scene] });
  assert.equal(built.length, 3);
});

test('only a few are asked for at a time: a draw that needs one waits for those before it, on a driver that says many and builds one', async () => {
  const { renderer, scene, camera, built, done } = threeKinds(true);
  const waiting = [];
  const tick = async () => { waiting.push(built.length - done.size); done.add(built[done.size]); };
  assert.equal(await buildAhead(renderer, scene, camera, [scene], { tick, slice: Infinity, atOnce: () => 1 }), 3);
  assert.deepEqual(waiting, [1, 1, 1]);
});

test('a shader that is never done does not hold the warm-up for ever, nor does a place that was let go meanwhile', async () => {
  const { renderer, scene, camera, built } = threeKinds(true);
  let frames = 0;
  const tick = async () => { frames++; await new Promise(resolve => setTimeout(resolve, 1)); };
  await buildAhead(renderer, scene, camera, [scene], { tick, slice: Infinity, most: 20 });
  assert.ok(frames > 0, 'it waited');
  const other = threeKinds(true);
  assert.equal(await buildAhead(other.renderer, other.scene, other.camera, [other.scene], { tick, slice: 0, alive: () => other.built.length < 2 }), 2);
  assert.equal(built.length, 3);
});

test('a driver that builds one at a time is asked for none ahead: the draws ask for each in a frame of its own, as a child may tap between them', async () => {
  const { renderer, scene, camera, built } = threeKinds(false);
  assert.equal(await buildAhead(renderer, scene, camera, [scene], { tick: () => assert.fail('nothing to wait for') }), 0);
  assert.equal(built.length, 0);
});

test('a warm-up in parts: a part a shader, a few meshes a part', () => {
  const shared = new THREE.MeshStandardMaterial();
  const crowdOf = frames => {
    const geometry = new THREE.BoxGeometry();
    geometry.morphAttributes.position = Array.from({ length: frames }, () => geometry.getAttribute('position').clone());
    const mesh = new THREE.InstancedMesh(geometry, shared, 3);
    mesh.setMorphAt(0, { morphTargetInfluences: new Float32Array(frames) });
    return mesh;
  };
  const crowds = [crowdOf(24), crowdOf(32), crowdOf(2), crowdOf(24)];
  const plain = Array.from({ length: 6 }, () => new THREE.Mesh(new THREE.BoxGeometry(), shared));
  const root = new THREE.Group();
  root.add(...crowds, ...plain);
  const parts = warmParts([root]);
  const partOf = mesh => parts.findIndex(part => part.includes(mesh));
  assert.equal(parts.flat().length, 10, 'every mesh, once');
  assert.equal(partOf(crowds[0]), partOf(crowds[3]), 'two crowds drawn alike share a part');
  assert.equal(new Set(crowds.slice(0, 3).map(partOf)).size, 3, 'other morph frames, another part');
  assert.ok(crowds.every(m => !plain.map(partOf).includes(partOf(m))), 'the instanced apart from the plain');
  assert.deepEqual(parts.filter(part => part.some(m => plain.includes(m))).map(part => part.length), [4, 2], 'six alike: four, then two');
});

test('main.js draws the chapter once before the start button shows, builds its later places once it shows, and draws each new place before it fades in', async () => {
  const fs = await import('node:fs');
  const main = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(main, /import \{ buildAhead, castsShadow, warmParts, warmUp \} from '\.\/engine\/warm-up\.js';/);
  // behind the start button: black until the warm-up is done, then the button
  const start = main.slice(main.indexOf('// Wait for a tap'), main.indexOf("if (params.get('orbit') === '1')"));
  assert.match(start, /ui\.setFade\(1\);/);
  assert.match(start, /getReady\(\)[\s\S]*\.finally\((?:async )?\(\) => \{[\s\S]*cover = intro\.mount\([\s\S]*ui\.setFade\(cover \|\| card \? 0 : \.35\);[\s\S]*button\.hidden = false;/);
  assert.doesNotMatch(start.slice(0, start.indexOf('getReady()')), /button\.hidden = false/, 'the button waits for the warm-up');
  const ready = main.slice(main.indexOf('async function getReady()'), main.indexOf('const describeWarm'));
  assert.match(ready, /await characterLodsReady\(\);/);
  assert.match(ready, /chapter\.warmUp\?\.\(world, \{ place: world\.location \}\)/, 'drawn for the start place: what it shows');
  // every warm-up asks for its shaders ahead, side by side, before the draws that need them: many at a time behind the black, a few
  // once the child sees the picture
  assert.match(main, /const shadersAhead = \(roots, alive\) => buildAhead\(renderer, scene, camera, roots, \{[\s\S]{0,60}atOnce: \(\) => \(startReady \? \d : \d\d\)/);
  assert.match(ready, /const ahead = await shadersAhead\(\[scene\]\);\s*const drawn = warmViews\(warm\.shots \?\? \[\], warm\);/);
  // the start button waits only for the places the chapter names in readyFirst (cut to later with no black: chapter 4's Árdalurinn),
  // each built a slice at a time, made ready and drawn in parts; a place that fails is said once and left to the scene
  assert.doesNotMatch(ready, /chapter\.prepare/, 'the start button does not wait for the later places');
  assert.match(ready, /for \(const name of locations \? chapter\.readyFirst \?\? \[\] : \[\]\) \{/);
  assert.match(ready, /forest = await locations\.prepare\(name, \{ sliced: true, slice: slicing \}\);\s*await chapter\.locations\[name\]\.ready\?\.\(world, forest\);\s*\} catch \(error\) \{[\s\S]*?console\.warn\([\s\S]*?continue;/);
  assert.match(ready, /warmed\.push\(Object\.assign\(entry, await warmPrepared\(name, forest\)\)\);[\s\S]*world\.warmUps = warmed;/);
  assert.match(ready, /ui\.tray\.prepare\(warm\.tray\);/);
  // once the button shows: the later places built a slice at a time, each drawn while the button still waits, then the chapter's later
  // things (kafli2's far friends), made only while it still waits
  assert.match(start, /button\.hidden = false;[\s\S]*prepareLater\(\)\.catch\(/);
  const later = main.slice(main.indexOf('async function prepareLater()'), main.indexOf('function update(dt)'));
  assert.match(later, /chapter\.later\?\.fetch\?\.\(world\);/);
  assert.match(later, /forest = await locations\.prepare\(name, \{ sliced: true, slice: slicing \}\);\s*\} catch \(error\) \{[\s\S]*?console\.warn\([\s\S]*?continue;/, 'a place that fails to build is said once and left to the scene');
  assert.match(later, /if \(!stage\.started \|\| ui\.fadeLevel >= 0\.999\) Object\.assign\(entry, await warmPrepared\(name, forest\)\);/);
  // drawn in parts, a group of meshes by their materials a frame, never over a game that has the canvas (Háls og hali)
  const parts = main.slice(main.indexOf('async function canvasFree()'), main.indexOf('/** Everything that is done behind the black'));
  assert.match(parts, /while \(hals\.isOpen\) await nextFrames\(\d+\);/);
  assert.match(parts, /await canvasFree\(\);\s*sum\.programs \+= await shadersAhead\(roots, alive\);[^\n]*\s*for \(const meshes of warmParts\(roots\)\) \{\s*await canvasFree\(\);\s*if \(!alive\(\) \|\| \(stage\.started && ui\.fadeLevel < 0\.999\)\) break;[\s\S]*?await nextFrames\(1\);/, 'the draws stop as the scene plays in view');
  // and a place built while the scene plays in view: it is drawn as the scene comes there, but its shaders are ready by then
  assert.match(later, /else entry\.programs = await shadersAhead\(\[forest\.group\], \(\) => locations\.isAlive\(name, forest\)\);/);
  const making = main.slice(main.indexOf('async function makeLater('), main.indexOf('/**\n * Once the start button shows:'));
  assert.match(making, /await chapter\.later\.make\(world\);[\s\S]*?await warmChapterInParts\(\[\], null\)/);
  // the chapter's first find's drawing, shown once behind the button or under the first black; a long black shows the star
  assert.match(later, /if \(!stage\.started\) warmDrawing\(\);/);
  // the rest of the start place first of all, for it is what the child comes to first: everything in the scene, in parts, and the
  // things the story makes along the way (for a chapter that names them); what cannot be drawn ahead is said once and never keeps the
  // later places from being built (what the chapter makes later comes next: quick-tap.test.mjs)
  assert.match(later, /if \(chapter\.things\) warmed\.push\(\{ label: 'rest', \.\.\.await warmTheRest\(\) \}\);/);
  const rest = main.slice(main.indexOf('async function warmTheRest()'), main.indexOf('/** Draw a place the chapter goes to later once'));
  assert.match(rest, /things\.push\(warmDust\(world\), await chapter\.things\(world\)\);/);
  assert.match(rest, /await warmInParts\(\[\], \[scene\]\)/);
  assert.match(rest, /\} catch \(error\) \{[\s\S]*?console\.warn\([\s\S]*?\} finally \{/);
  const frame = main.slice(main.indexOf('renderer.setAnimationLoop('));
  assert.match(frame, /if \(warmedPlace !== null\) starInTheBlack\(now\);\s*if \(warmedPlace !== null && stage\.started && ui\.fadeLevel >= 0\.999\) warmDrawing\(\);/);
  // a slice may take 25 ms of a frame while the button waits, 8 while the scene plays, 80 under the black
  assert.match(main, /slicing\.budget = \(\) => \(!stage\.started \? 25 : ui\.fadeLevel >= 0\.999 \? 80 : 8\);/);
  assert.match(main, /world\.warmObjects = objects => \{/);
  // a new place: drawn once in the frame it is set up, under the black, with the music lenient round it
  const loop = main.slice(main.indexOf('renderer.setAnimationLoop('));
  assert.match(loop, /if \(warmedPlace !== null && world\.location !== warmedPlace\) \{[\s\S]*music\.lenient\(PLACE_CHANGE\);[\s\S]*warmPlace\([\s\S]*\}\s*render\(\);/);
  assert.match(main, /beforeBuild = \(\) => music\.lenient\(PLACE_CHANGE\);/);
  assert.match(main, /build: \(layout, \{ sliced = false \} = \{\}\) => \{\s*if \(sliced\) return createForest\(world, layout, \{ slice: slicing \}\);\s*beforeBuild\?\.\(\);\s*return createForest\(world, layout\);/);
  assert.match(loop, /lodsReady && startReady\) window\.__demoReady = true;/, 'a page is ready for a probe only once the button shows');
  // A frame under a black screen (the warm-up, a build) or with a slice of a build in it says nothing of how the scene draws: the
  // resolution does not adapt to it.
  assert.match(loop, /adapt\(real, clock\.frozen \|\| ui\.fadeLevel >= 0\.999 \|\| slicedInFrame\);\s*\}\s*slicedInFrame = false;/);
});

test('while the start screen is black for the warm-up a small gold star breathes in the middle, and fades with the black as the button shows', async () => {
  const fs = await import('node:fs');
  const read = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  // The page has it put away (captures and review shots never show it), over the black and under the button, with no words.
  const html = read('index.html');
  const element = /<div id="loading"[^>]*><\/div>/.exec(html);
  assert.ok(element, 'index.html has an empty #loading');
  assert.match(element[0], /class="loading"/);
  assert.match(element[0], /\bhidden\b/, 'put away until the start screen asks for it');
  assert.match(element[0], /aria-hidden="true"/);
  assert.ok(html.indexOf('id="fade"') < element.index && element.index < html.indexOf('id="start"'), 'after the fade (over the black), before the button');
  // It is the journal's star gold, breathes gently on its own (opacity and scale: the browser animates them off the main
  // thread, so it goes on through a long frame), never takes a tap, and fades out.
  const css = read('style.css');
  const rule = selector => {
    const found = new RegExp(`^${selector.replace(/[.[\]#]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'm').exec(css);
    assert.ok(found, `${selector} has a rule`);
    return found[1];
  };
  const loading = rule('.loading');
  assert.match(loading, /#f2b630|%23f2b630|var\(--star\)/i, 'STYLE.md\'s star gold');
  assert.match(css, /--star:\s*#f2b630/i);
  assert.match(loading, /left:\s*50%/);
  assert.match(loading, /top:\s*50%/);
  assert.match(loading, /pointer-events:\s*none/);
  const breathing = /animation:\s*([\w-]+)/.exec(loading)?.[1];
  assert.ok(breathing, 'it breathes');
  const keyframes = new RegExp(`@keyframes ${breathing}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(css);
  assert.ok(keyframes && /scale\(/.test(keyframes[1]) && !/(left|top|width|height):/.test(keyframes[1]), 'by its scale alone');
  assert.match(loading, /transition:\s*opacity/);
  assert.match(rule('.loading.done'), /opacity:\s*0/);
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.loading\s*\{\s*animation:\s*none/, 'and holds still for whoever asks for less motion');
  // main.js shows it with the black of the start screen and lets it go with the black when the button shows; only there.
  const main = read('main.js');
  const start = main.slice(main.indexOf('// Wait for a tap'), main.indexOf("if (params.get('orbit') === '1')"));
  assert.match(start, /ui\.setFade\(1\);[\s\S]*loading\.hidden = false;[\s\S]*getReady\(\)/);
  assert.match(start, /\.finally\((?:async )?\(\) => \{[\s\S]*loading\.classList\.add\('done'\);[\s\S]*ui\.setFade\(cover \|\| card \? 0 : \.35\);[\s\S]*button\.hidden = false;/);
  assert.equal((main.match(/loading\.hidden = false/g) ?? []).length, 1, 'nowhere else');
  // The page and #fade start dark (#15110c) before the first await, and adaptive resolution never resizes the canvas after render().
  assert.match(rule('html, body'), /background:\s*#15110c/i, 'page background matches .fade so loading and canvas resizes never flash white');
  assert.ok(main.indexOf("document.getElementById('fade')") < main.indexOf('await import('), '#fade is opaque before the first await');
  const rendererSrc = read('engine/renderer.js');
  assert.match(rendererSrc, /if \(dynamic !== before\) sizePending = true;/, 'adapt() defers canvas resize until the next render');
  assert.match(rendererSrc, /if \(sizePending && !renderer\.getRenderTarget\(\)\) applySize\(/, 'renderer.render applies pending size right before drawing');
});
