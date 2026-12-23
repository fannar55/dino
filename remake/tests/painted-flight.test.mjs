import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import { loadGlb } from './glb.mjs';
import { createFakeContext } from './fake-audio.mjs';
import { createSfx } from '../engine/audio/sfx.js';
import { createRoute, CALL_SHOTS, FAR_POOL } from '../chapters/kafli4-route.js';
import { passSounds } from '../chapters/kafli4-shots.js';
import { loadForestModels } from '../world/forest/painted.js';
import { createTerrain, groundDrawnAt } from '../world/ardalur/terrain.js';
import { createAnimals, loadCritters, padRelease } from '../world/ardalur/animals.js';
import { createLife } from '../world/ardalur/life.js';
import { createCanopy } from '../world/ardalur/canopy.js';

const loadModel = url => loadGlb(new URL(url));
const art = {chapter:{id:'kafli4'}, loadModel};
const [critters] = await Promise.all([loadCritters(art),loadForestModels(art)]);
const route = createRoute(), terrain = createTerrain(route);
const {heightAt} = terrain;
const shore = (x,z) => groundDrawnAt(heightAt,x,z);
const names = ['sylla','studlar','fossbrun','arbakki','vindtre','engitoppur'];

test('six painted flight models, three levels each, shared by the chapter and the screening', async () => {
  const file = fs.readFileSync(new URL('../assets/forest/ardalur.glb',import.meta.url));
  const json = JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
  assert.equal(json.meshes.length,18);
  assert.equal(json.images?.length ?? 0,0);
  assert.ok(file.length < 260*1024);
  const video={loadModel}, next={loadModel};
  await loadForestModels(video,'vaengir');
  await loadForestModels(next,'kafli5');
  for(const name of names) {
    assert.equal(next.forestModels.has(name),['studlar','fossbrun'].includes(name),'only the closing waterfall returns in chapter 5');
    const models=art.forestModels.get(name);
    assert.equal(models.length,3,name);
    let budget=3600;
    for (const [lod,{x,normals,index,rgb}] of models.entries()) {
      assert.equal(index.length,video.forestModels.get(name)[lod].index.length);
      assert.ok(x.every(Number.isFinite) && normals.every(Number.isFinite));
      assert.ok(rgb.every(n=>n>=0 && n<=1));
      assert.ok(index.every(n=>n*3<x.length));
      assert.ok(index.length>0 && index.length/3<budget);
      budget=index.length/3;
    }
  }
});

test('the river birds have broader wings at both distances, folded around the same shoulder', async () => {
  const other=await loadCritters({chapter:{id:'kafli5'},loadModel});
  const bird=critters.fugl, original=other.fugl;
  assert.equal(bird.lods.length,2);
  assert.deepEqual(bird.wing.shoulder,original.wing.shoulder);
  assert.ok(bird.wing.span>1 && bird.wing.chord>1 && !original.wing.span);
  for (const [i,{geometry:g}] of bird.lods.entries()) {
    const old=original.lods[i].geometry.attributes, {position:p,aWing:tag}=g.attributes;
    assert.equal(p.count,old.position.count);
    let extent=0;
    for(let j=0;j<p.count;j++) {
      const side=tag.getX(j);
      assert.equal(side,old.aWing.getX(j));
      const shoulder=side*bird.wing.shoulder[2];
      const folded=side ? shoulder+(p.getZ(j)-shoulder)/bird.wing.span : p.getZ(j);
      assert.ok(Math.abs(folded-old.position.getZ(j))<.00003);
      extent=Math.max(extent,Math.abs(p.getZ(j)));
    }
    assert.ok(extent>.19);
  }
});

function flightScene(options = {}) {
  const world = {...art,scene:new T.Scene(),camera:new T.PerspectiveCamera(),q:{name:'tablet'}};
  const life=createLife(world,route,{critters,heightAt,flight:true});
  life.crowds.ready();
  const animals=createAnimals(world,route,{critters,heightAt,shore});
  const group = new T.Group();
  const canopy=createCanopy(world,{group,route,terrain,animals,life,shore,...options});
  const step = (flight,time=flight)=>{
    world.flightTime=flight;
    life.update(1/30,time);
    canopy.update(flight??-1,time);
  };
  return {world,life,animals,group,step,dispose(){canopy.dispose();animals.dispose();life.dispose();}};
}

test('the trees along the river take chapter 1\'s paint and bark when asked, on the same shapes; the film\'s are as they were', t=>{
  const read=options=>{
    const scene=flightScene(options), out=[];
    t.after(()=>scene.dispose());
    scene.group.traverse(o=>{ if(o.isMesh && !o.isInstancedMesh) out.push(o); });
    return out;
  };
  const was=read(), now=read({fresh:true,noise:new T.Texture(),leaf:new T.Texture()});
  assert.ok(was.length>30);
  assert.deepEqual(now.map(m=>m.name),was.map(m=>m.name));
  const key=m=>m.material.customProgramCacheKey();
  const same=(a,b)=>Buffer.from(a.buffer).equals(Buffer.from(b.buffer));
  const greener=[];
  for(const [i,m] of was.entries()) {
    const [a,b]=[m,now[i]].map(o=>o.geometry.attributes);
    assert.ok(!a.aLay && !key(m).includes('lush'),`${m.name} has nothing new`);
    assert.ok(same(b.position.array,a.position.array) && same(now[i].geometry.index.array,m.geometry.index.array),`${m.name} has the same shape`);
    if(m.name==='Laufþak'||m.name==='Árbakki') {
      const lay=b.aLay.array;
      assert.ok(lay.includes(1) && lay.includes(-1),`${m.name}: leaves and wood`);
      assert.ok(key(now[i]).includes('lush'));
      // the leaves alone: how far their green stands from their red, against how bright they are
      const clear=c=>lay.reduce((sum,l,k)=>l===1 ? sum+(c.getY(k)-c.getX(k))/c.getY(k) : sum,0);
      greener.push(clear(b.color)/clear(a.color));
    }
  }
  assert.ok(greener.length>=8 && greener.every(n=>n>1.05),greener.map(n=>n.toFixed(2)).join(', '));
});

test('one marked visitor hesitates, takes off, catches up and lands beside Egill after the crossing', t=>{
  const scene=flightScene();
  t.after(()=>scene.dispose());
  const {world,life,group,step}=scene;
  const b=life.friend;
  world.camera.position.copy(b.nest).add(new T.Vector3(-8,2,-3));
  assert.equal(b,life.ledges[CALL_SHOTS.find(r=>r.shot==='ledge').nest].flyer);
  assert.ok(!life.arrivals.includes(b) && life.things.filter(x=>x===b).length===1);
  assert.ok(!life.greet());
  step(b.trigger-3.1);
  assert.ok(b.position.equals(b.nest) && b.squash[1]<.93);
  const flower=group.getObjectByName('Gullblóm litla flugdýrsins');
  assert.ok(flower.visible && flower.position.distanceTo(b.position)<.8);
  step(b.trigger+.23);
  assert.ok(b.position.y>b.nest.y+.15);
  assert.ok(flower.position.distanceTo(b.position)<.8);
  step(109);
  const p=route.pointAt(route.progressAt(109));
  assert.ok(b.position.y>p.y && b.position.distanceTo(p)<6);
  const above=b.position.clone();
  step(116);
  step(109);
  assert.ok(above.distanceTo(b.position)<1e-6);
  const first=b.land.spot.clone();
  life.arrive();
  step(null,300);
  assert.equal(life.greet(),b);
  assert.ok(!life.greet());
  step(null,303);
  assert.ok(b.position.y>FAR_POOL.level+3);
  step(null,307);
  assert.ok(first.equals(b.land.spot),'the original landing is kept for another screening');
  const {x,y,z}=b.position, [ex,ez]=FAR_POOL.bank;
  const [mx,mz]=FAR_POOL.mosi;
  assert.ok(Math.hypot(x-ex,z-ez)<2 && x>ex && x<mx);
  assert.ok(Math.hypot(x-mx,z-mz)>2 && Math.hypot(x-mx,z-mz)<3);
  assert.ok(Math.abs(y-shore(x,z))<.01);
  life.hop(b,{seconds:.5,height:.32});
  step(null,307.25);
  assert.ok(b.position.y>y+.3);
  step(null,307.52);
  assert.ok(Math.abs(b.position.y-y)<.01);
});

test('the visible bank supports the lizards, pads spring back, and the flower wave waits for the call',t=>{
  const scene=flightScene();
  t.after(()=>scene.dispose());
  const {animals,group,step,world,life}=scene;
  const lizards=animals.groups.filter(g=>g.kind==='lizards').flatMap(g=>g.members);
  assert.ok(lizards.length>10);
  for(const {home} of lizards) assert.ok(Math.abs(home.y-shore(home.x,home.z))<.001);
  const frogs=animals.groups.find(g=>g.kind==='frogs'), pad=frogs.pads[0];
  const lily=group.getObjectByName('Árbakki '+frogs.id).getObjectByName('Vaggandi liljublað');
  world.camera.position.set(pad.x,pad.y+1,pad.z);
  world.clock={time:30};
  frogs.answer();
  step(30);
  assert.equal(lily.position.y,pad.y);
  step(30+padRelease(0)+.1);
  assert.ok(lily.position.y>pad.y+.02);
  step(34);
  assert.ok(Math.abs(lily.position.y-pad.y)<.001);
  const flowers=group.getObjectByName('Blómaöldur');
  step(137);
  const still=flowers.instanceMatrix.array.slice();
  life.bigCall(135);
  step(137);
  assert.ok(flowers.instanceMatrix.array.some((v,i)=>Math.abs(v-still[i])>.21));
  assert.ok(life.things.filter(b=>b.kind==='fish' && b.arc<1).length>=4);
  step(85.7);
  const rocks=group.getObjectByName('Skriða í gljúfrinu');
  assert.equal(rocks.visible,true);
  world.flightReduced=true;
  step(85.7);
  assert.equal(rocks.visible,false);
});

test('the chirp, rock falls and meadow have playable cues on the flight clock',()=>{
  const cues=[];
  const s={time:77,wait:dt=>dt,sfx:(id,params)=>cues.push([s.time-77,id,params])};
  const c={flight:{started:77,ended:null},sounds:{whoosh(){}}};
  for(const dt of passSounds(s,c))s.time+=dt;
  const chirps=cues.filter(([,id])=>id==='littleFlier');
  assert.ok(chirps[0][2].unsure && chirps[0][0]<94 && chirps[1][0]>94 && chirps[2][0]>108);
  assert.equal(cues.filter(([,id])=>id==='gorgeStones').length,3);
  assert.ok(cues.some(([time,id])=>id==='meadowBreeze' && time>=135 && time<139));
  for(const [,id,params] of [...cues,[0,'littleFlier',{home:true}]]) {
    const context=createFakeContext({state:'running'});
    const sfx=createSfx({context});
    assert.ok(sfx.play(id,params),id);
  }
});
