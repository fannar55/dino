import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import { loadGlb } from './glb.mjs';
import { loadForestModels } from '../world/forest/painted.js';
import { bankArt, instruments, islandShape, painted, westCliffs } from '../chapters/kafli5-art.js';
import { FALLS } from '../chapters/kafli4-route.js';
import { keyAt, makeKeys } from '../chapters/kafli5-keys.js';
import { foldPetals, songGarden } from '../chapters/kafli5-blossoms.js';
import { stageLife } from '../chapters/kafli5-stage.js';
import { HER_TURN_AT, POOL_LIFE, SHOTS, STEPS, WADE } from '../chapters/kafli5-pool.js';
import { GROUPS } from '../chapters/kafli5-song.js';
import { fakeGl } from './fake-gl.mjs';
import { warmUp } from '../engine/warm-up.js';

const loadModel = url => loadGlb(new URL(url));
const world = { loadModel, heightAt: () => 0 };
await loadForestModels(world,'kafli5');
const names = ['snunblad','froskalilja','taktdrumbur','songblom','skjaldbokusker','bogasef'];

test('the six pond models are shared with both book activities, with three levels and no textures', async () => {
  const file=fs.readFileSync(new URL('../assets/forest/songtjorn.glb',import.meta.url));
  const gltf=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
  assert.equal(gltf.meshes.length,18);
  assert.equal(gltf.images?.length??0,0);
  assert.ok(file.length<250*1024);
  for(const name of names) {
    const models=world.forestModels.get(name);
    assert.equal(models.length,3);
    let limit=2600;
    for(const {x,normals,index,rgb} of models) {
      assert.ok(x.every(Number.isFinite) && normals.every(Number.isFinite));
      assert.ok(rgb.every(n=>n>=0 && n<=1));
      assert.ok(index.every(n=>n*3<x.length));
      assert.ok(index.length>0 && index.length/3<limit);
      limit=index.length/3;
    }
  }
  for(const id of ['djamm','tjornin','kafli4','kafli6']) {
    const page={loadModel};
    await loadForestModels(page,id);
    for(const name of names)assert.equal(page.forestModels.has(name),
      ['djamm','tjornin'].includes(id) || (id==='kafli6' && name==='songblom'),id+' / '+name);
  }
});

test('each key has one painted surface, with a working fallback and a shared triangle budget',()=>{
  let total=0;
  for(const [i,h] of [.42,.66,.15,.57,.45].entries()){
    assert.equal(islandShape({},i,h),undefined);
    const g=islandShape(world,i,h);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    total+=g.index.count/3;
    g.dispose();
  }
  assert.ok(total<7000,'five bases: '+total);
  assert.deepEqual(bankArt(null),{stone:0,log:0,pads:false});
});

test('the six beetles drum on separate keys and the turtle seats sit on the painted stone',()=>{
  const group=new T.Group();
  const art=bankArt(world.forestModels);
  instruments(world,{group,heightAt:()=>0,life:{pool:{frogs:[]}}},art);
  const mesh=group.children[0];
  mesh.material.side=T.DoubleSide;
  const ray=new T.Raycaster();
  for(const [seats,top] of [[stageLife().beetles,art.log],[POOL_LIFE.turtles,art.stone]]) {
    for(const {at:[x,z]} of seats) {
      ray.set(new T.Vector3(x,4,z),new T.Vector3(0,-1,0));
      const y=ray.intersectObject(mesh)[0]?.point.y;
      assert.ok(Math.abs(y-top)<.07,JSON.stringify({x,z,y,top}));
    }
  }
});

test('petals fold on a copy, with no change to the shared model',()=>{
  const g=painted(world,'songblom'),p=g.attributes.position;
  const copy=p.array.slice();
  const a=foldPetals(g).morphAttributes.position[0];
  assert.ok(a.array.every(Number.isFinite));
  assert.notDeepEqual(a.array,copy);
  assert.deepEqual(world.forestModels.get('songblom')[0].x,copy);
  g.dispose();
});

test('the five song lilies frame Slóeðla and clear her wade, tail, full turn and the playable keys',()=>{
  const root=new T.Group();
  const {buds}=songGarden({world,s:{time:0}},root,{});
  const flowers=root.children.find(o=>o.isInstancedMesh && o.geometry.morphAttributes.position?.length);
  const plane=([x,z])=>new T.Vector3(x,0,z);
  const route=[...STEPS,WADE,HER_TURN_AT].map(p=>plane(p.at));
  const {position,target,fov}=SHOTS.choir_wide;
  const camera=new T.PerspectiveCamera(fov,1.6,.1,100);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld(true);
  const screenX=p=>p.clone().project(camera).x;
  const centre=screenX(plane(WADE.at).setY(buds[0].at.y));
  const xs=buds.map(b=>screenX(b.at));
  assert.equal(xs.filter(x=>x<centre).length,3);
  assert.equal(xs.filter(x=>x>centre).length,2);
  for(const [i,b] of buds.entries()){
    const r=b.width*.70; // half span with both a beat and a tap
    const p=b.at.clone().setY(0);
    assert.ok(Math.abs(xs[i]-centre)>.12, 'leave a gap around her in the wide shot');
    assert.ok(b.at.distanceTo(flowers.boundingSphere.center)+r<flowers.boundingSphere.radius);
    for(let j=1;j<route.length;j++){
      const path=new T.Line3(route[j-1],route[j]);
      const nearest=path.closestPointToPoint(p,true,new T.Vector3());
      assert.ok(nearest.distanceTo(p)>5.1+r, 'allow for the 4.6 m tail and her sway');
    }
    for(let j=0;j<i;j++)assert.ok(b.at.distanceTo(buds[j].at)>r+buds[j].width*.7+1);
    for(const aspect of [.55,.625,1.6,2])for(let j=0;j<5;j++){
      assert.ok(p.distanceTo(keyAt(j,aspect).setY(0))>r+1.95, 'keep island taps clear');
    }
  }
});

test('a resumed phrase restores earlier flowers quietly, and a replay opens all five',()=>{
  const events=[];
  const root=new T.Group();
  const c={world,s:{time:2},members:{},log:e=>events.push(e.type)};
  const garden=songGarden(c,root,{lights:{add(){}},rings:{ring(){},disc(){}},burst(){},wave(){}});
  const visible=()=>garden.buds.map(b=>Number.isFinite(b.open));
  garden.restore(2);
  garden.update(2,2,null);
  assert.deepEqual(visible(),[true,true,false,false,false]);
  assert.deepEqual(events,[]);
  garden.bloom(2);
  garden.bloom(2);
  assert.deepEqual(events,['bloom']);
  assert.deepEqual(visible(),[true,true,true,false,false]);
  c.replay=true;
  garden.update(3,3,{setBeat:1,beat:1});
  assert.ok(visible().every(Boolean));
  assert.equal(garden.disc.visible,true);
  garden.update(4,4,null);
  assert.equal(garden.disc.visible,false);
});

test('the warm-up can draw the song flowers before any is out, and their shader is then the one the story draws them with',()=>{
  const { context, canvas, built }=fakeGl();
  const renderer=new T.WebGLRenderer({canvas,context});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(), root=new T.Group();
  scene.add(root);
  const c={world,s:{time:2},members:{},log(){}};
  const garden=songGarden(c,root,{lights:{add(){}},rings:{ring(){},disc(){}},burst(){},wave(){}});
  const flowers=root.children.find(o=>o.isInstancedMesh && o.geometry.morphAttributes.position?.length);
  warmUp(renderer,scene,camera,{objects:[flowers]});
  const before=built.length;
  assert.ok(before>0);
  garden.restore(5);
  garden.update(2,2,null);
  assert.equal(flowers.visible,true);
  flowers.frustumCulled=false;
  for(const o of root.children)if(o!==flowers)o.visible=false;
  renderer.render(scene,camera);
  assert.equal(built.length,before);
});

test('composing a new tune can light any of the five flowers first',()=>{
  const c={world,compose:true,keys:{},s:{time:2},log(){}};
  const garden=songGarden(c,new T.Group(),{burst(){}});
  garden.answer(GROUPS[4],[0,0,0],true);
  assert.deepEqual(garden.buds.map(b=>Number.isFinite(b.open)),[false,false,false,false,true]);
});

test('all five keys stay playable if a painted library fails, with fewer triangles in the painted bases',()=>{
  const cost=forestModels=>{
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1.66);
    const taps=new Set(); // the row of stamps is a replay button: five targets that hear a touch, and none once the keys are gone
    const s={time:0,target(){},onTap(name){taps.add(name); return()=>taps.delete(name);}};
    const c={world:{scene,camera,forestModels},members:{},compose:true,s,aim(){},glow:{place(){},reset(){}}};
    const keys=makeKeys(c);
    assert.equal(taps.size,5);
    let triangles=0;
    for(const key of keys.players){
      keys.strike(key.group,true);
      keys.update(.2);
      assert.equal(key.token.visible,true);
      const g=key.island.children[0].geometry;
      triangles+=(g.index?.count??g.attributes.position.count)/3;
    }
    keys.dispose();
    assert.equal(scene.children.length,0);
    assert.equal(taps.size,0);
    return triangles;
  };
  assert.ok(cost(world.forestModels)<.7*cost(undefined));
});

test('the columns frame the fall below the rim and clear the water',()=>{
  const root=new T.Group();
  westCliffs({...world,forest:{route:{falls:FALLS}}},root);
  const mesh=root.children[0];
  const p=mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    assert.ok(p.getY(i)<FALLS.top);
    assert.ok(Math.abs(p.getZ(i)-FALLS.z)>FALLS.width*.45);
  }
});

test('touching a bloom in the concert gives light without an off-beat note',()=>{
  const sounds=[];
  const c={world,s:{time:0,sfx:name=>sounds.push(name)},log(){}};
  const garden=songGarden(c,new T.Group(),{wave(){},burst(){}});
  const p=garden.buds[2].at;
  const ray=new T.Ray(p.clone().add(new T.Vector3(0,4,0)),new T.Vector3(0,-1,0));
  assert.equal(garden.touch(ray,0),false);
  garden.restore(3);
  assert.equal(garden.touch(ray,0),true);
  assert.deepEqual(sounds,['starBell']);
  c.s.time=2;
  assert.equal(garden.touch(ray,0,true),true);
  assert.equal(garden.buds[2].touch,2);
  assert.equal(sounds.length,1);
});
