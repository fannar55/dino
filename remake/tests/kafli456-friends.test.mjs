import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { playUnattended } from './chapter-harness.mjs';
import * as flying from '../chapters/kafli4.js';
import * as pond from '../chapters/kafli5.js';
import * as mountain from '../chapters/kafli6.js';
import { FLIGHT, MOUNTAIN, POND } from '../engine/save.js';
import { remember, remembers, birdName, courage } from '../engine/friends/memory.js';
import { answerToName } from '../chapters/kafli4-shore.js';

// Use the story's real dialogue, rigs, camera, pocket save and clocks.
// Only the fingers on the optional buttons are scripted.
async function visit(chapter, limit, choices, {savedWith, onFrame, ...opts}={}) {
  const pending = [...choices], closed = [];
  const panel = {
    open({items}) {
      const choice = pending.shift();
      assert.ok(items.some(item => item.id === choice), 'Expected to be offered '+choice);
      return {choice, close() { closed.push(choice); }};
    },
  };
  const run = await playUnattended(chapter, {
    limit, savedWith, seeking:false, shaped:true, ...opts,
    onFrame(frame) {
      frame.world.friendTalk = panel;
      onFrame?.(frame);
    },
  });
  assert.ifError(run.task.error);
  assert.deepEqual(closed, choices);
  run.linesHeard = run.seen.said.map(({id})=>id.audio ?? id);
  return run;
}

function inShot(p, camera) {
  const v=p.clone().project(camera);
  assert.ok(v.z<1 && Math.abs(v.x)<1 && Math.abs(v.y)<1, 'Outside the frame '+v.toArray());
}

test('Flugeðla leads a turn, Egill leads the other and they are level for takeoff', async () => {
  const choices=['flugedla_wing','flugedla_try','flugedla_wind'];
  let left=false, right=false, level=false;
  const lenses = { turn: [], wind: [] };
  const run=await visit(flying,68,choices,{
    savedWith(save) { save.addStar('k4_flugedla');save.addSeen(FLIGHT.invitation); },
    onFrame({world,shot,seen}) {
      const c=world.chapterState;
      if (shot==='tre_wings' || shot==='tre_lesson') {
        inShot(c.flugedla.raw.headPosition(),world.camera);
        inShot(c.egill.raw.headPosition(),world.camera);
        const key = seen.said.at(-1)?.id?.audio;
        if (key === 'fq_egill_wind' || key === 'fq_flugedla_wind') lenses.wind.push(world.camera.fov);
        else lenses.turn.push(world.camera.fov);
        const bank=c.riding.wind.bank;
        left ||= bank < -5;
        right ||= bank > 5;
        if (Math.abs(bank)>5) for (const side of ['Left','Right']) {
          const bone=c.flugedla.raw.model.getObjectByName(side+'Finger3');
          inShot(bone.getWorldPosition(new THREE.Vector3()),world.camera);
        }
      }
      if (c?.lastSaid==='k4_mosi_run' && !level) level=c.riding.wind.bank===0;
    },
  });
  assert.ok(left && right && level);
  assert.ok(Math.max(...lenses.turn) - Math.min(...lenses.turn) > 10, 'open the frame for the wings');
  assert.ok(lenses.wind.at(-1) < 36, 'move back to his cheek for the wind');
  assert.deepEqual(run.director.warnings, []);
  for (const id of choices) assert.ok(remembers(run.save,id));
  assert.ok(run.linesHeard.indexOf('k4_mosi_run')>run.linesHeard.indexOf('fq_flugedla_wind'));
});

test('the name is chosen after arrival, with both faces in frame before the horn', async () => {
  const run=await visit(flying,58,['neisti'],{
    savedWith(save) {
      save.addStar('k4_flugedla');
      for (const key of [FLIGHT.invitation,FLIGHT.boarded,FLIGHT.landed]) save.addSeen(key);
    },
    onFrame({world,shot}) {
      if(shot!=='pool_friends')return;
      inShot(world.chapterState.egill.raw.headPosition(),world.camera);
      const p=world.forest.life.pool.visitor.position.clone();
      p.y+=.51;
      inShot(p,world.camera);
    },
  });
  assert.equal(birdName(run.save),'neisti');
  const calls=run.linesHeard;
  assert.ok(calls.indexOf('fq_egill_name_neisti')>calls.indexOf('k4_mosi_arrived'));
  assert.ok(calls.indexOf('k4_egill_what')>calls.indexOf('fq_egill_name_neisti'));
  assert.equal(run.world.forest.life.pool.visitor.dance,null);
});

test('three name gestures settle and always return the little visitor to its previous pose', () => {
  for (const name of ['pila','fifa','neisti']) {
    const s={time:0, sfx(){}}, old={turn:3}, visitor={dance:old};
    const play=()=>answerToName({s,egill:{raw:{nod(){}}}},visitor,name);
    const first=play();
    first.next();
    first.return();
    assert.equal(visitor.dance,old);
    let up=0;
    for (const _ of play()) {
      up=Math.max(up,visitor.dance.dy);
      s.time+=1/30;
    }
    assert.ok(up>.1);
    assert.equal(visitor.dance,old);
  }
});

test('Slóeðla hears a name and a hum, then gets her own answer before the choir starts', async () => {
  const questions=['sloedla_quiet','sloedla_hum','sloedla_frogs'];
  const run=await visit(pond,125,[...questions,'mosi'], {
    savedWith(save) {remember(save,'bird/neisti');},
    onFrame({world,shot,director}) {
      if (shot==='across_the_reeds') {
        inShot(world.chapterState.egill.raw.headPosition(),world.camera);
        inShot(world.chapterState.sloedla.raw.headPosition(),world.camera);
      }
      if (shot==='with_mosi' && director.mode==='hold') {
        inShot(world.chapterState.egill.raw.headPosition(),world.camera);
        inShot(world.chapterState.mosi.raw.headPosition(),world.camera);
      }
      if (shot==='pool_friends') {
        inShot(world.chapterState.egill.raw.headPosition(),world.camera);
        const p=world.forest.life.pool.visitor.position.clone();
        p.y+=.51;
        inShot(p,world.camera);
      }
    },
  });
  const heard=run.linesHeard;
  assert.ok(heard.includes('fq_egill_hi_neisti'));
  assert.ok(heard.indexOf('fq_egill_hi_neisti')<heard.indexOf('k5_mosi_map'));
  assert.ok(heard.includes('k5_egill_hum'));
  assert.ok(heard.includes('fq_sloedla_scare'));
  assert.ok(heard.indexOf('fq_egill_mosi')>heard.indexOf('fq_sloedla_scare'));
  assert.ok(heard.indexOf('k5_mosi_animals')>heard.indexOf('fq_sloedla_mosi'));
  assert.equal(courage(run.save),'mosi');
  const shots=run.seen.cuts.map(x=>x.shot);
  assert.equal(shots.filter(name=>name==='first_croak').length,1);
  assert.equal(shots[shots.indexOf('first_croak')+1],'across_the_reeds');
  assert.ok(shots.indexOf('with_mosi')>shots.indexOf('first_croak'));
  const hum=run.seen.said.find(({id})=>(id.audio ?? id)==='k5_egill_hum');
  assert.equal(run.seen.cuts.findLast(row=>row.at<=hum.at).shot,'across_the_reeds');
  for(const id of questions) assert.ok(remembers(run.save,id));
});

test('the duet remembers the answer across a phrase checkpoint', async () => {
  const run=await visit(pond,62,[],{
    savedWith(save) {
      save.addSeen(POND.phrases.at(-1));
      remember(save,'answer/mosi');
    },
  });
  const duet=run.world.chapterState.choirLog.find(row=>row.type==='duet');
  assert.equal(duet?.answer,'mosi');
  assert.ok(run.seen.cuts.some(row=>row.shot==='bank_talk' && Math.abs(row.at-duet.at)<.1));
  assert.ok(run.linesHeard.includes('k5_egill_hum'));
  assert.ok(!run.linesHeard.includes('fq_sloedla_scare'));
});

test('Grameðla whispers with the same seed and hums only once, without speaking', async () => {
  const questions=['gramedla_whisper','gramedla_softer','gramedla_song'];
  let hover=0,rattle=0;
  const run=await visit(mountain,101,questions,{
    savedWith(save) { save.addSeen(MOUNTAIN.meet); },
    onFrame({world,shot,seen}) {
      if (shot==='laugh' || shot==='listening') inShot(world.chapterState.egill.raw.headPosition(),world.camera);
      if (!['sniff_close','tiny_roar'].includes(shot) || !seen.said.some(({id})=>id.audio==='fq_egill_whisper')) return;
      const c=world.chapterState;
      rattle=Math.max(rattle,Math.abs(c.saddle.size-1));
      if (seen.said.some(({id})=>id.audio==='fq_egill_ours'))return;
      const seed=world.scene.getObjectByName('Fífufræ');
      hover=Math.max(hover,seed.position.y-c.her.points().snout.y);
      inShot(seed.position,world.camera);
    },
  });
  assert.ok(hover>.76 && rattle>.01);
  for (const shot of ['little_boots','laugh','tiny_roar','listening']) assert.ok(run.seen.cuts.some(row=>row.shot===shot));
  for (const id of questions) assert.ok(remembers(run.save,id));
  for (const id of ['fq_egill_toes','fq_egill_puff','k1_egill_giggle','fq_egill_know','k6_mosi_invite']) assert.ok(run.linesHeard.includes(id),id);
  assert.ok(run.linesHeard.every(line=>!line.includes('_gramedla_')));
  const log=run.world.chapterState.chapterLog;
  assert.equal(log.filter(row=>row.type==='herTune').length,1);
  assert.ok(log.find(row=>row.type==='herTune').at < log.find(row=>row.type==='seed' && row.name==='sneeze').at);
});
