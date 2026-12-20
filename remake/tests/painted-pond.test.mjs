import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import { loadGlb } from './glb.mjs';
import { loadForestModels } from '../world/forest/painted.js';
import { bankArt, instruments, islandShape, painted, westCliffs } from '../chapters/kafli5-art.js';
import { FALLS } from '../chapters/kafli4-route.js';
import { makeKeys } from '../chapters/kafli5-keys.js';
import { foldPetals, songGarden } from '../chapters/kafli5-blossoms.js';
import { stageLife } from '../chapters/kafli5-stage.js';
import { POOL_LIFE } from '../chapters/kafli5-pool.js';
import { GROUPS } from '../chapters/kafli5-song.js';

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

test('composing a new tune can light any of the five flowers first',()=>{
  const c={world,compose:true,keys:{},s:{time:2},log(){}};
  const garden=songGarden(c,new T.Group(),{burst(){}});
  garden.answer(GROUPS[4],[0,0,0],true);
  assert.deepEqual(garden.buds.map(b=>Number.isFinite(b.open)),[false,false,false,false,true]);
});

test('all five keys stay playable if a painted library fails, with fewer triangles in the painted bases',()=>{
  const cost=forestModels=>{
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1.66);
    const c={world:{scene,camera,forestModels},members:{},compose:true,s:{time:0,target(){}},aim(){},glow:{place(){},reset(){}}};
    const keys=makeKeys(c);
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
