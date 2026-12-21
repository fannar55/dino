import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_CHAPTERS, STORY_COMPLETE } from '../engine/book/map-chapters.js';
import { BOOKMARK } from '../engine/book/travel-leaf.js';
import { coverMemory } from '../chapters/byrjun-details.js';
import { bookmarkChimes } from '../chapters/byrjun-score.js';
import { coverSounds } from '../chapters/byrjun-sound.js';
import { COVER_MODELS } from '../chapters/formali-props.js';
import { inviteGame } from '../chapters/game-invitations.js';
import { createSave } from '../engine/save.js';
import { createBook } from '../engine/book/book.js';
import { FakeDocument } from './fake-dom.mjs';
import { playUnattended } from './chapter-harness.mjs';
import * as kafli1 from '../chapters/kafli1.js';

const stars = MAP_CHAPTERS.map(c => c.star);
const games = ['yatzy-junior','eitt','veiddu','hals','minnisspil','sloedla'];

test('the cover remembers individual friends, the first leaf and the journey home separately', () => {
  assert.deepEqual(coverMemory(), { mask: 0, leaf: false, home: false });
  assert.deepEqual(coverMemory({seen:[BOOKMARK]}), { mask: 0, leaf: true, home: false });
  assert.deepEqual(coverMemory({stars:[stars[2],stars[0],stars[0],'other']}), { mask: 40, leaf: true, home: false });
  assert.deepEqual(coverMemory({stars,seen:['hatid']}), { mask: 63, leaf: true, home: false });
  assert.equal(coverMemory({stars:[...stars.slice(1),'other'],seen:[STORY_COMPLETE]}).home,false);
  assert.deepEqual(coverMemory({stars,seen:[STORY_COMPLETE]}), { mask: 63, leaf: true, home: true });
});

test('the six portable book props have embedded textures and fit the tablet budget', () => {
  let triangles = 0, bytes = 0;
  assert.equal(new Set(COVER_MODELS).size,6);
  for(const name of COVER_MODELS) {
    const file = fs.readFileSync(new URL('../assets/byrjun/'+name+'.glb',import.meta.url));
    assert.equal(file.toString('utf8',0,4),'glTF');
    assert.equal(file.readUInt32LE(8),file.length);
    const gltf = JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
    assert.equal(gltf.meshes.length,1);
    assert.ok(gltf.images.length && gltf.images.every(im=>Number.isInteger(im.bufferView)));
    for(const prim of gltf.meshes[0].primitives) triangles += gltf.accessors[prim.indices].count/3;
    bytes += file.length;
  }
  assert.ok(triangles <= 11000, triangles+' triangles');
  assert.ok(bytes < 430*1024, bytes+' bytes');
});

test('only the final journey removes automatic lessons, also for games never tried before', () => {
  const save = createSave(null);
  for (const id of stars) save.addStar(id);
  save.addSeen('hatid');
  const win = Object.assign(new EventTarget(),{location:{search:''}});
  const launches = [];
  const book = createBook(new FakeDocument(['book']), {
    save,win,onPlay(id,options){ launches.push([id,options]); },
  });
  book.open('games');
  book.playGame('eitt',{tutorial:true,story:true});
  assert.deepEqual(launches.pop(),['eitt',{tutorial:true,story:true}]);
  save.addSeen(STORY_COMPLETE);
  for (const id of games) book.playGame(id,{tutorial:true});
  assert.deepEqual(launches,games.map(id=>[id,undefined]));
  assert.ok(!save.getEitt()?.tutorialDone && !save.getVeiddu()?.tutorialDone);
  book.close();
});

test('completed chapter invitations wait without coaching and open regular games', () => {
  for (const id of [...games,'tjornin']) {
    const played = [], voices = [];
    const card = {choice:null,reveal(){},close(){}};
    const journal = {
      storyComplete:true,isOpen:false,lockTutorial(){},open(){},close(){},
      playGame(game,options){played.push([game,options]);},
    };
    const s = {time:0,journal,say(who,line){voices.push(line.audio);},wait(){},sfx(){},until:fn=>fn};
    const c = {world:{gameInvite:{open:()=>card}}};
    for (const check of inviteGame(s,c,id==='tjornin'?'sloedla':id,{flourish:function*(){}})) {
      if (typeof check !== 'function') continue;
      while (!check()) {
        s.time += .25;
        if (s.time >= 8) card.choice = id;
        assert.ok(s.time < 9);
      }
    }
    assert.ok(!voices.includes('book_mosi_leikval'));
    assert.deepEqual(played,[[id,undefined]]);
  }
});

test('replaying the clearing retains the butterfly and both choices without the book tour', async () => {
  const offered = [];
  const run = await playUnattended(kafli1, {
    limit:900,seeking:false,
    savedWith(save) {
      for (const star of stars) save.addStar(star);
      save.addSeen('hatid');
      save.addSeen(STORY_COMPLETE);
    },
    onFrame({world}) {
      world.gameInvite ??= { open(id) {
        offered.push(id);
        return { choice:id,reveal(){},close(){} };
      }};
    },
  });
  assert.ok(run.task.done && !run.task.failed,run.task.error?.stack);
  assert.ok(run.seen.spoken.has('k1_mosi_butterfly'));
  assert.ok(![...run.seen.spoken].some(k=>typeof k==='string' && k.startsWith('k1_mosi_book')));
  assert.ok(run.book.opened.every(([tab])=>tab==='games'));
  assert.deepEqual(offered,['yatzy-junior','eitt']);
  assert.deepEqual(run.book.played,offered.map(id=>[id,undefined]));
  assert.equal(run.book.lockedTutorial,null);
});

test('a bookmark tap plays only the earned notes, in chapter order, and hush cancels pending notes', () => {
  const tones = [], stops = [];
  const ctx = {
    currentTime:10,
    createGain: () => ({ connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}} }),
    createOscillator: () => ({
      frequency:{},connect(gain){return gain;},
      start(at){tones.push([at,this.frequency.value]);},
      stop(at){if(at===undefined)stops.push(this);},
    }),
  };
  assert.deepEqual(bookmarkChimes(0),[]);
  assert.deepEqual(bookmarkChimes(63).map(c=>c.index),[5,4,3,2,1,0]);
  const sparse = bookmarkChimes(coverMemory({stars:[stars[2],stars[0]]}).mask);
  const responses = coverSounds(ctx,{},sparse);
  responses.tap('band');
  assert.deepEqual(tones,[[10,392],[10.12,587.33]]);
  responses.hush();
  responses.hush();
  assert.equal(stops.length,2);
});
