import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import fs from 'node:fs';
import { createHomecoming, homeAt, HEART_SOUND, HOME_SOUND } from '../chapters/ferdin-heim.js';
import { GIFTS, DRAW } from '../chapters/ferdin-kvedjur.js';
import { createRideChimes } from '../chapters/ferdin-juice.js';
import { auroraRideAt } from '../chapters/ferdin-ride.js';
import { SONG } from '../chapters/ferdin-song.js';
import { FRAMHALD, TONES } from '../chapters/ferdin-score.js';
import { createFakeContext } from './fake-audio.mjs';
import { RELIEFS, FRIEND_LIGHTS } from '../engine/book/medallions.js';
import { travelLeaf } from '../engine/book/travel-leaf.js';
import { FakeDocument } from './fake-dom.mjs';

test('six different Blender reliefs stay small and match the six stops', () => {
  const files = GIFTS.map(g => RELIEFS[g.id]);
  assert.equal(new Set(files).size, 6);
  let bytes = 0;
  for (const id of files) {
    const file = fs.readFileSync(new URL('../assets/ferdin/merki-' + id + '.webp', import.meta.url));
    assert.equal(file.toString('ascii', 8, 12), 'WEBP');
    bytes += file.length;
  }
  assert.ok(bytes < 90 * 1024);
});

test('the seed finds the leaf, every gift lands, gold comes on skóginn, the child’s own drawing takes priority', () => {
  assert.equal(homeAt(0).leaf, 0);
  assert.equal(homeAt(9).opening, 1);
  for (const gift of GIFTS) {
    const pose = homeAt(gift.land);
    assert.equal(pose.gift, gift);
    assert.equal(pose.catchLight, 1);
    assert.equal(pose.gold, 0);
  }
  assert.equal(homeAt(SONG.held.from + 1).gold, 1);
  assert.equal(homeAt(DRAW.traced).solo, 1);
  assert.equal(homeAt(DRAW.traced, true).leaf, 0);
  assert.equal(homeAt(DRAW.traced, true, true).leaf, 0);
  for (const drawing of [true, false]) {
    const end = homeAt(HOME_SOUND, drawing);
    assert.ok(end.book > 0 && end.gold === 1 && end.land === 1);
    assert.ok(end.window > .99 && end.door === 0 && end.through === 1);
    assert.equal(homeAt(FRAMHALD.at, drawing).leaf, 0);
  }
});

test('the last chorus follows the recording gently, steady at full light for the held note', () => {
  let changes = 0, last = 0;
  for (let t = 150; t < 205; t += 1/60) {
    const strength = auroraRideAt(t);
    assert.ok(strength >= 0 && strength <= 1);
    if (t >= SONG.held.from && t <= SONG.held.to) assert.equal(strength, 1);
    if (t > 171 && t < 180 && Math.abs(auroraRideAt(t, true) - strength) > .016) changes++;
    assert.ok(Math.abs(strength - last) < .024);
    last = strength;
  }
  assert.ok(changes > 120);
  assert.equal(last, 0);
});

test('one distinct vein fills per farewell and all six match the bookmark, even after a seek', () => {
  const home = createHomecoming({});
  const pressed = travelLeaf(new FakeDocument(), 'home', 'leaf-bookmark');
  const blade = home.scene.getObjectByName('Laufið sem rataði heim');
  const rgb = blade.geometry.attributes.color;
  for (const [i,gift] of GIFTS.entries()) {
    const hue = FRIEND_LIGHTS[i];
    assert.ok(pressed.innerHTML.includes(hue));
    const matches = t => {
      const tips = home.frame(t, 1.6);
      assert.equal(tips.length, 6);
      assert.equal(new Set(tips.map(tip => tip.toArray().join())).size, 6);
      const color = new T.Color();
      for (let j = 0; j < rgb.count; j++) {
        if ('#' + color.fromBufferAttribute(rgb,j).getHexString() === hue) return true;
      }
      return false;
    };
    assert.equal(matches(gift.land - .1), false);
    assert.equal(matches(gift.land + .1), true);
    assert.equal(matches(SONG.held.from + 1), true);
    assert.equal(matches(gift.land - .1), false);
  }
  home.dispose();
});

test('the pop-up draws over the ascent, folds the door, lights the house and releases only its own buffers', () => {
  const calls = [];
  const renderer = {
    autoClear: true,
    clearDepth() { calls.push('depth'); },
    getDrawingBufferSize(size) { return size.set(1254, 752); },
    render(scene, camera) {
      assert.equal(this.autoClear, false);
      assert.ok(camera.isOrthographicCamera);
      calls.push('draw');
    },
  };
  const home = createHomecoming({ renderer });
  const rig = { position: new T.Vector3(0,0,4), target: new T.Vector3() };
  const group = new T.Group();
  const wing = new T.Mesh(new T.PlaneGeometry(1,1), new T.MeshBasicMaterial());
  wing.name = 'WingL';
  let released = 0;
  wing.geometry.addEventListener('dispose', () => released++);
  wing.material.addEventListener('dispose', () => released++);
  group.add(wing);
  const frame = (t, aspect = 1.66, drawing = false, reduced = false) => {
    group.visible = true;
    home.frame(t, aspect, rig, 60, { group }, drawing, reduced);
    home.draw();
    assert.equal(renderer.autoClear, true);
  };
  frame(2);
  frame(DRAW.traced, 1.66, true);
  assert.deepEqual(calls, []);
  frame(9);
  assert.deepEqual(calls, ['depth','draw']);
  const book = home.scene.getObjectByName('Heim í bókina');
  const blade = home.scene.getObjectByName('Laufið sem rataði heim');
  assert.equal(book.visible, false);
  assert.ok(blade.visible && blade.material.opacity === 1);
  frame(201.7);
  const visitor = home.scene.getObjectByName('Fiðrildi á heimleið');
  assert.ok(visitor.visible && !group.visible);
  assert.ok(visitor.position.z > blade.position.z);
  assert.equal(visitor.getObjectByName('WingL').geometry, wing.geometry);
  assert.ok(book.visible && book.children[1].rotation.y < -1);
  const window = book.children[0].children.find(o => o.material?.isMeshBasicMaterial && !o.material.vertexColors);
  const dusk = window.material.color.clone();
  const first = visitor.position.toArray();
  frame(HOME_SOUND + .04, .6);
  assert.ok(!visitor.visible && !group.visible);
  assert.ok(window.material.color.r > dusk.r);
  assert.ok(Math.abs(book.children[1].rotation.y) < .001);
  assert.ok(blade.position.x < 0 && book.scale.x * 7 < .6);
  frame(201.7);
  assert.deepEqual(visitor.position.toArray(), first);
  frame(201.7, 1.66, true, true);
  assert.ok(!visitor.visible && group.visible && book.visible);
  const count = calls.length;
  frame(TONES.at);
  assert.equal(calls.length, count);
  home.dispose();
  assert.equal(home.scene.children.length, 0);
  assert.equal(released, 0);
  wing.geometry.dispose();
  wing.material.dispose();
});

test('the heart and latch are on song cues, with a quiet ending in reduced motion', () => {
  assert.ok(HEART_SOUND.length > 0 && HEART_SOUND.every(t => t > 144 && t < 151));
  assert.ok(HOME_SOUND + 1.4 < TONES.at);
  for (const reduced of [true,false]) {
    const context = createFakeContext({ state: 'running' });
    const sounds = createRideChimes({ context, reduced });
    sounds.heartbeat();
    assert.equal(context.oscillators.length, reduced ? 0 : 3);
    const before = context.oscillators.length;
    sounds.door();
    assert.equal(context.oscillators.length, before + 3);
    sounds.dispose();
    sounds.door();
    assert.equal(context.oscillators.length, before + 3);
  }
});
