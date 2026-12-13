// Cover the default WebGL path as well as the no-renderer chapter harness in ferdin.test.mjs.
// Use the actual actor assets, scene graph, journal positions and word data.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { emptyWorld, loadCharacter, CHARACTERS } from './characters.mjs';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';
import { createActor } from '../engine/actor.js';
import { SONG } from '../chapters/ferdin-song.js';
import { RIDE_SECONDS, TONES } from '../chapters/ferdin-score.js';
import { createRide, BOOK, rideFrame } from '../chapters/ferdin-ride.js';
import { beforeCinemaSeek, prepareCinema, warmCinema, plateFrame } from '../chapters/ferdin-cinema.js';
import { routeHome, TITLE } from '../chapters/ferdin-return.js';
import { MAP_ROUTE, MAP_PLACES } from '../engine/book/map-page.js';

class Page extends FakeDocument {
  createElement(tag) {
    const node = super.createElement(tag);
    if (tag === 'canvas') {
      // The WebGL captures test the pixels. Only the texture dimensions matter here.
      node.getContext = () => new Proxy({}, {get: () => () => ({addColorStop() {}})});
    }
    return node;
  }
}

const world = emptyWorld();
const doc = new Page(['fade']);
doc.body.append(doc.getElementById('fade'));
const view = doc.createElement('canvas');
view.rect = {left:0,top:0,width:960,height:540};
let drawing;
world.page = doc;
world.renderer = {
  domElement:view, isWebGLRenderer:true, toneMappingExposure:.87,
  render(scene, camera) {
    assert.equal(this.toneMappingExposure,1);
    assert.notEqual(scene,world.scene);
    assert.equal(camera.aspect,world.camera.aspect);
    scene.updateMatrixWorld(true);
    drawing = scene;
  },
  async compileAsync(scene, camera) {
    assert.equal(camera.position.z,18);
    assert.ok(scene.getObjectByName('Ferðin · egill'));
  },
};
before(async () => {
  for (const name of Object.keys(CHARACTERS)) {
    const gltf = await loadCharacter(name);
    world.actors.set(name,await createActor(world,{name,gltf}));
  }
});
after(() => { for (const actor of world.actors.values()) actor.dispose(); });

test('all atlas crops stay inside the corresponding plate on wide and upright screens', () => {
  for (const names of [['summit','sky','glow','path'],['forest','falls','river','flight'],['cliff','valley','bridge','ground']]) {
    for (const [i,id] of names.entries()) {
      for (const aspect of [.46,1,1.35,1.78,2.4]) {
        for (const anchor of [0,.5,1]) {
          const [x,y,w,h] = plateFrame(id,aspect,1.18,anchor,anchor);
          const u = (i%2)*.5, v = i<2 ? .5 : 0;
          assert.ok(x>u && y>v && x+w<u+.5 && y+h<v+.5);
          assert.ok(Math.abs((w/h)*(1672/941)-aspect)<.00001);
        }
      }
    }
  }
});

test('the golden trail visits the actual six sticker positions in reverse and ends in the clearing', () => {
  const {path,marks,stops} = routeHome();
  assert.equal(stops.length,7);
  for (const [i,piece] of [...MAP_ROUTE].reverse().entries()) {
    const [x,y] = MAP_PLACES.find(p=>p.id===piece.end).at;
    assert.ok(stops[i].distanceTo(new THREE.Vector3(x/1800-.5,.5-y/1000,0)) < 1e-6);
    assert.ok(marks[i] < marks[i+1]);
    assert.ok(stops[i].distanceTo(path[Math.round(marks[i]*(path.length-1))]) < .007);
  }
  assert.equal(marks[6],1);
  assert.ok(path.at(-1).x<-.32 && path.at(-1).y<-.24);
});

test('preloading does not mount anything. Playback, taps, rotation, two tones, exit and Aftur share one clock', async t => {
  const c = {world};
  const requests = [];
  t.mock.method(THREE.ImageLoader.prototype,'loadAsync',async url=>{
    assert.ok(fs.statSync(new URL(url)).size>5000,url);
    requests.push(url);
    return {width:1672,height:941};
  });
  await beforeCinemaSeek(world);
  prepareCinema(c);
  const warm = warmCinema(c,true);
  await warm.settled;
  assert.ok(warm.done && c.cinemaSet);
  assert.equal(world.loading.size,0);
  assert.equal(doc.listenerCount('pointerdown'),0);
  assert.equal(world.ferdinCinema,undefined);
  assert.equal(doc.body.children.length,1);
  assert.equal(new Set(requests).size,10);
  for (const reduced of [false,true]) {
    const taps = [], log = [];
    world.camera.aspect = 16/9;
    const show = c.ride = createRide(c,null,{doc,reduced,log:(type,data)=>log.push({type,...data}),
      onTouchChime:x=>taps.push(x)});
    assert.equal(c.cinemaSet,null);
    assert.equal(world.ferdinCinema,show);
    assert.equal(doc.listenerCount('pointerdown'),1);
    assert.equal(doc.body.children[0],show.element);
    assert.ok(doc.body.classList.contains(BOOK.page));
    function draw(t) {
      show.frame(t);
      show.draw(world.renderer);
      assert.equal(world.renderer.toneMappingExposure,.87);
      const state = rideFrame(c);
      assert.ok(state.cinema && state.plate);
      assert.equal(state.second,t);
      return state;
    }
    draw(0);
    for (const line of SONG.lyrics) {
      const current = draw(line.at[0]);
      assert.equal(current.text[0].id,line.id);
      if (line.id==='chorus3-1') {
        for (const name of Object.keys(CHARACTERS)) assert.ok(drawing.getObjectByName('Ferðin · '+name).visible);
      }
    }
    assert.equal(log.filter(e=>e.type==='lyric').length,56);
    const held = draw(148.34);
    const hand = drawing.getObjectByName('Ferðin · egill').getObjectByName('RightHand');
    const original = hand.getWorldPosition(new THREE.Vector3());
    for (const sec of [182.33,91,135.2,165.34,187.54,200]) draw(sec);
    assert.deepEqual(draw(148.34),held);
    assert.ok(hand.getWorldPosition(new THREE.Vector3()).distanceTo(original)<1e-6);
    doc.dispatchEvent(pointerEvent('pointerdown',{x:480,y:240}));
    assert.deepEqual(taps,[.5]);
    world.camera.aspect = 390/844;
    show.draw(world.renderer);
    assert.equal(show.second,148.34);
    world.clock = {paused:true};
    doc.dispatchEvent(pointerEvent('pointerdown',{x:480,y:240}));
    assert.deepEqual(taps,[.5]);
    world.clock.paused = false;
    assert.equal(draw(TONES.at-.01).word,0);
    assert.equal(log.filter(e=>e.type==='tone').length,0);
    for (const t of [TONES.at,TONES.at+.64,TITLE,TITLE+.8,RIDE_SECONDS]) draw(t);
    assert.equal(log.filter(e=>e.type==='tone').length,1);
    assert.equal(log.find(e=>e.type==='card').text,'Framhald…');
    assert.equal(show.state().word,1);
    show.dispose();
    assert.equal(drawing.children.length,0);
    assert.equal(world.ferdinCinema,undefined);
    assert.equal(doc.listenerCount('pointerdown'),0);
    assert.equal(doc.body.children.length,1);
    assert.equal(doc.body.classList.contains(BOOK.page),false);
  }
  assert.equal(requests.length,10,'the book can replay the show without fetching every plate again');
});
