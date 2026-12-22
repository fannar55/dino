import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { Matrix4, Vector3, PerspectiveCamera, Scene } from 'three';
import { createActor } from '../engine/actor.js';
import { bodyMesh } from '../engine/clip-probe.js';
import { emptyWorld, loadCharacter } from './characters.mjs';
import { createOpeningCast, egillPoseAt } from '../chapters/formali-film.js';
import { LENGTH, LINES, CUE, TITLE, TITLE_VOICE, captionAt, wantsOpening, FIRST_CHIME, SECOND_CHIME } from '../chapters/formali-score.js';
import { titleShot } from '../chapters/formali-title.js';
import { GATE_Z, REVERSE, STEP, guide, passageAt, starGate } from '../chapters/formali-gate.js';
import { openingClock } from '../chapters/formali.js';
import { rememberOpening, offerOpeningAgain } from '../chapters/formali-score.js';
import { createSave, defaultChapter } from '../engine/save.js';
import { trail } from '../chapters/formali-garden.js';

const audio = file => new URL('../assets/audio/' + file, import.meta.url);

test('skipping the opening offers a second way in, with no new milestone or automatic replay', () => {
  const save = createSave(null);
  const offer = (chapter = 'kafli1', visited = false, option = null) =>
    offerOpeningAgain(chapter, visited, save.get(), option);
  assert.equal(offer(), false);
  rememberOpening(save, true);
  assert.equal(offer(), true);
  assert.equal(defaultChapter(save), 'kafli1');
  assert.equal(wantsOpening('kafli1', false, false, save.get().seen, null), false);
  assert.equal(offer('kafli2'), false);
  assert.equal(offer('kafli1', true), false);
  for (const option of ['0', '1']) assert.equal(offer('kafli1', false, option), false);
  const before = save.get();
  rememberOpening(save, true);
  assert.deepEqual(save.get(), before);
  rememberOpening(save, false);
  assert.equal(offer(), false);
  assert.deepEqual(save.get().stars, []);
  assert.deepEqual(save.get().places, []);
  const later = createSave(null);
  rememberOpening(later, true);
  later.addStar('k1_kambedla');
  assert.equal(offerOpeningAgain('kafli1', false, later.get(), null), false);
  assert.equal(defaultChapter(later), 'kafli2');
});

test('the first visit to the clearing has a prologue, with an explicit replay and bypass', () => {
  const wants = (option, seen = [], replay = false) => wantsOpening('kafli1', false, replay, seen, option);
  assert.equal(wants(null), true);
  assert.equal(wants('0'), false);
  assert.equal(wants(null, ['formali']), false);
  assert.equal(wants(null, [], true), false);
  assert.equal(wants('1', ['formali'], true), true);
  assert.equal(wantsOpening('kafli1', true, false, [], '1'), false);
  for (const chapter of ['kafli2','kafli6','hatid','ferdin','eitt']) {
    assert.equal(wantsOpening(chapter, false, false, [], '1'), false);
  }
});

test('each caption has the words, voice and duration of the corresponding book take', () => {
  const source = JSON.parse(readFileSync(audio('book/lines-source.json')));
  const takes = JSON.parse(readFileSync(audio('lines.json')));
  let last = 0;
  for (const [i, [start, duration, text]] of LINES.entries()) {
    const id = 'book_formali_' + (i + 1);
    const line = source.find(row => row.id === id);
    assert.equal(line.speaker, 'narrator');
    assert.equal(line.text, text);
    assert.equal(takes[id].duration, duration);
    assert.ok(statSync(audio('book/' + id + '.mp3')).size > 1024);
    assert.ok(start > last && start + duration < LENGTH);
    assert.equal(captionAt(start), text);
    assert.equal(captionAt(start + duration), '');
    last = start + duration;
  }
  assert.equal(captionAt(31.5), '', 'let Mosi hum by himself');
  assert.equal(captionAt(LENGTH), '');
  assert.ok(statSync(audio('formali/formali.mp3')).size > 100000);
});

test('the narrator reads the game title only at the reveal, leaving room for the star and the final chord', () => {
  const source = JSON.parse(readFileSync(audio('book/lines-source.json')));
  const takes = JSON.parse(readFileSync(audio('lines.json')));
  const words = ['Ævintýri Egils.', 'Bók eitt.', TITLE[1] + '.'];
  assert.equal(TITLE_VOICE.length, words.length);
  const [name, book, expedition] = TITLE_VOICE;
  assert.ok(CUE.book <= name.at && name.at < CUE.sweep);
  assert.ok(CUE.land < book.at && book.at < CUE.glint);
  assert.ok(CUE.glint < expedition.at);
  for (const [i, { id, at }] of TITLE_VOICE.entries()) {
    const line = source.find(row => row.id === id);
    assert.equal(line.speaker, 'narrator');
    assert.equal(line.text, words[i]);
    assert.equal(takes[id].src, 'assets/audio/book/' + id + '.mp3');
    assert.ok(statSync(audio('book/' + id + '.mp3')).size > 4096);
    assert.ok(at + takes[id].duration <= (TITLE_VOICE[i + 1]?.at ?? CUE.fade));
    assert.equal(captionAt(at), '', 'the gold lettering stays unobstructed');
  }
});

test('the two-line title follows the narrator and holds for reading before the chapter', () => {
  assert.deepEqual(TITLE, ['Ævintýri Egills: Bók I', 'Risaeðluleiðangurinn']);
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(page.includes('<title>' + TITLE[0] + '</title>'));
  assert.ok(!page.includes(TITLE[1]));
  const [start, duration] = LINES.at(-1);
  const beats = [start + duration, CUE.lift, CUE.cut, CUE.book, CUE.sweep, ...CUE.steps, CUE.land, CUE.glint, CUE.fade];
  for (let i = 1; i < beats.length; i++) assert.ok(beats[i] > beats[i - 1]);
  assert.ok(CUE.fade - CUE.land >= 4.5);
  assert.ok(LENGTH - CUE.fade >= 1);
});

test('the title fits phone and tablet screens, including after a seek with reduced motion', () => {
  const lights = { glow() {}, speck() {}, butterfly() {} };
  const cast = { pose() {}, point: () => new Vector3() };
  for (const reduced of [false, true]) {
    const scene = new Scene(), camera = new PerspectiveCamera();
    const shot = titleShot(scene, lights, cast, reduced, true);
    const frame = t => {
      shot(t, camera);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      scene.updateMatrixWorld(true);
      const visible = [];
      scene.traverseVisible(m => {
        if (!TITLE.includes(m.name)) return;
        visible.push(m.name);
        for (const end of [-.5, .5]) {
          const point = new Vector3(m.geometry.userData.width * end, 0, 0);
          const screen = m.localToWorld(point).project(camera);
          assert.ok(Math.abs(screen.x) < .96 && Math.abs(screen.y) < .96, m.name);
        }
      });
      return visible;
    };
    for (camera.aspect of [16/9, 1600/794, 425/776, 4/3]) {
      assert.deepEqual(frame(CUE.cut), []);
      assert.deepEqual(frame(CUE.book), [TITLE[0]]);
      assert.deepEqual(frame(CUE.land), TITLE);
      assert.deepEqual(frame(CUE.fade), TITLE);
      assert.deepEqual(frame(CUE.cut - .01), []);
    }
  }
});

test('hidden time does not run the music or the camera, multiple holds do not double a line', () => {
  const events = [];
  const ctx = {
    state:'running', currentTime:10,
    createBufferSource() { return {
      connect() {}, disconnect() {}, stop() { events.push('stop'); },
      start(when, offset) { events.push([when, offset]); },
    }; },
  };
  const time = openingClock(ctx, {}, { duration: LENGTH });
  time.resume(); time.resume();
  ctx.currentTime += 32;
  assert.equal(time.time, 32);
  time.pause(); time.pause();
  ctx.currentTime += 115;
  assert.equal(time.time, 32);
  time.resume();
  ctx.currentTime += 11;
  assert.equal(time.time, 43);
  time.pause();
  assert.deepEqual(events, [[10, 0], 'stop', [157, 32], 'stop']);
});

test('subtitles and the exit still run when audio is unavailable', () => {
  let now = 0;
  const time = openingClock(null, null, null, () => now);
  time.resume();
  now = 7; assert.equal(captionAt(time.time), LINES[0][2]);
  time.pause(); now += 60;
  time.resume(); now += LENGTH - 7;
  assert.equal(time.time, LENGTH);
});

test('the approach to the gate is straight before the path curves into the forest', () => {
  for (let z=0;z>=-4;z-=.25) assert.equal(trail(z), 3.5);
  for (let z=-4;z>=-23;z-=.01) {
    assert.ok(Math.abs(trail(z)-trail(z-.01)) < .007);
  }
});

test('the first bell kindles the star, the second opens the path, the reverse sees home', () => {
  assert.ok(Math.abs(FIRST_CHIME-43.15)<1e-6);
  assert.ok(Math.abs(SECOND_CHIME-43.70)<1e-6);
  const butterfly=guide(FIRST_CHIME,new Vector3(1,2,-10));
  assert.ok(Math.abs(butterfly.z-GATE_Z)<.05);
  assert.equal(butterfly.x,trail(GATE_Z));
  assert.equal(passageAt(FIRST_CHIME-.01).spark,0);
  assert.equal(passageAt(FIRST_CHIME+.1).spark,1);
  assert.equal(passageAt(SECOND_CHIME).radius,0);
  assert.ok(passageAt(SECOND_CHIME+.15).radius>0);
  assert.equal(passageAt(REVERSE-.01).back,false);
  assert.equal(passageAt(REVERSE).back,true);
  for(let f=0;f<=LENGTH*24;f++){
    const t=f/24, s=passageAt(t);
    for(const level of [s.spark,s.night,s.wide,s.radius,s.flash])assert.ok(level>=0&&level<=1);
    if(t>=44.5&&t<=46.1)assert.equal(s.radius,1);
    if(t<SECOND_CHIME||t>=47.45)assert.equal(s.radius,0);
    if(t>=51.75)assert.equal(s.night,0);
  }
});

test('the wave starts on the planted right boot, with the left foot still in the garden', async t => {
  const world=emptyWorld();
  const actor=await createActor(world,{name:'egill',gltf:await loadCharacter('egill')});
  world.actors.set('egill',actor);
  const cast=createOpeningCast(world,world.scene);
  t.after(()=>{cast.dispose();actor.dispose();});
  cast.pose('egill',egillPoseAt(STEP));
  const right=cast.point('egill','rightFoot');
  assert.ok(cast.point('egill','leftFoot').z>GATE_Z);
  assert.ok(right.z<GATE_Z);
  assert.ok(Math.abs(right.z-(GATE_Z-.14))<.055);
  assert.ok(Math.abs(right.x-(trail(GATE_Z)+.1))<.03);
  cast.pose('egill',egillPoseAt(STEP+.06));
  assert.ok(right.distanceTo(cast.point('egill','rightFoot'))<.01);
  assert.equal(passageAt(STEP).wave,0);
  assert.ok(passageAt(REVERSE).wave>0);
  assert.ok(egillPoseAt(REVERSE).z<GATE_Z);
  assert.ok(egillPoseAt(48.45).look<0);
});

test('seeking restores the same star, threshold and sparks, with a quiet reduced-motion version', () => {
  function sample(reduced) {
    const draws=[], scene=new Scene(), camera=new PerspectiveCamera();
    const cast={point:()=>new Vector3(3.5,.75,-12)};
    const lights=Object.fromEntries(['glow','speck','star'].map(name=>[name,(...args)=>draws.push([name,...args])]));
    const gate=starGate(scene,lights,reduced,false);
    const frame=t=>{
      draws.length=0;
      gate.frame(t,passageAt(t),cast,camera);
      return {
        draws:draws.slice(),
        meshes:scene.children.filter(m=>m.isMesh&&m.visible).map(m=>m.position.toArray()),
        wave:gate.horizon.uniforms.wave.value,
      };
    };
    assert.equal(frame(1.59).meshes.length,1);
    assert.equal(frame(30).meshes.length,0);
    const step=frame(45.4);
    assert.equal(step.meshes.length,3);
    assert.equal(frame(48.32).meshes.length,1);
    assert.equal(frame(61.08).meshes.length,1);
    assert.equal(frame(65).meshes.length,0);
    assert.deepEqual(frame(45.4),step);
    return step;
  }
  const normal=sample(false), calm=sample(true);
  assert.ok(normal.wave>0);
  assert.equal(calm.wave,0);
  assert.ok(calm.draws.length<normal.draws.length/2);
  assert.deepEqual(calm.meshes,normal.meshes);
});

test('Egill keeps his face shape through the turn at the garden gate, including blinks', async t => {
  const world = emptyWorld();
  const actor = await createActor(world, { name: 'egill', gltf: await loadCharacter('egill') });
  world.actors.set('egill', actor);
  const original = bodyMesh(actor).geometry;
  const before = original.attributes.skinWeight.array.slice();
  const cast = createOpeningCast(world, world.scene);
  t.after(() => { cast.dispose(); actor.dispose(); });
  const pose = time => cast.pose('egill', egillPoseAt(time));
  const model = pose(33.25);
  const body = bodyMesh({ model });
  const lids = model.getObjectByProperty('name', body.name + ' eyelids');
  assert.ok(lids?.isSkinnedMesh);
  assert.notEqual(body.geometry, original);
  assert.deepEqual(original.attributes.skinWeight.array, before);
  const head = body.skeleton.bones.findIndex(bone => bone.name === 'Head');
  const point = new Vector3(), rest = new Vector3(), toBind = new Matrix4();
  // Measure in skull space. Screen coordinates legitimately change with
  // perspective, but the mouth, chin, cheeks and eyes must travel together.
  const regions = [body, lids].map(mesh => {
    const position = mesh.geometry.attributes.position;
    const indices = [];
    for (let i = 0; i < position.count; i++) {
      const { x, y } = rest.fromBufferAttribute(position, i);
      if (mesh === lids || (x > .08 && y > .793 && y < .955)) indices.push(i);
    }
    assert.ok(indices.length > 0);
    return { mesh, position, indices };
  });
  let worst = 0, blink = false;
  for (let frame = 30 * 24; frame <= 36 * 24; frame++) {
    pose(frame / 24);
    blink ||= lids.visible;
    for (const { mesh, position, indices } of regions) {
      toBind.multiplyMatrices(body.skeleton.bones[head].matrixWorld, body.skeleton.boneInverses[head])
        .multiply(mesh.bindMatrix).invert();
      for (const i of indices) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld).applyMatrix4(toBind);
        worst = Math.max(worst, point.distanceTo(rest.fromBufferAttribute(position, i)));
      }
    }
  }
  assert.ok(blink);
  assert.ok(worst < .0001, 'face moved ' + (worst * 1000) + ' mm relative to the skull');
});
