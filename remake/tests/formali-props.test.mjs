import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { birch } from '../chapters/birch-leaf.js';
import { GIFTS } from '../chapters/ferdin-kvedjur.js';
import { trail } from '../chapters/formali-garden.js';
import { GATE_Z, STEP } from '../chapters/formali-gate.js';
import { guideInFrame, egillPoseAt } from '../chapters/formali-film.js';
import { FIRST_CHIME, SECOND_CHIME } from '../chapters/formali-score.js';
import { MODELS, leafPosition, traveller } from '../chapters/formali-props.js';

test('the opening has six compact models and one miniature with the plate rows intact', () => {
  const packed=MODELS.filter(name=>name!=='butterfly');
  assert.equal(packed.length,7);
  let bytes=0;
  for(const name of packed){
    const data=readFileSync(new URL('../assets/formali/'+name+'.glb',import.meta.url));
    bytes+=data.length;
    const glb=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
    const node=glb.nodes.find(n=>n.name===name);
    const [prim]=glb.meshes[node.mesh].primitives;
    assert.ok(glb.accessors[prim.indices].count/3<=6000,name);
    if(name==='leikfang'){
      assert.ok(glb.accessors[prim.attributes._PLATEROW]);
      assert.equal(glb.images?.length??0,0,'reuse the character texture');
    }
  }
  assert.ok(bytes<640*1024);
});

test('the same birch leaf goes from the balloon to the brass star and through the arch before Egill', () => {
  const pin=new Vector3(2,.67,-.4), x=trail(GATE_Z);
  for(const reduced of [false,true]){
    const at=t=>leafPosition(t,pin,x,reduced);
    assert.deepEqual(at(22.4),pin);
    assert.deepEqual(at(35.86),pin);
    assert.ok(at(39.78).distanceTo(new Vector3(2.54,1.33,-3.86))<.11);
    assert.ok(at(FIRST_CHIME).z>GATE_Z);
    assert.ok(at(SECOND_CHIME).z>GATE_Z);
    assert.ok(at(STEP-.5).z<GATE_Z);
    assert.ok(egillPoseAt(STEP-.5).z>GATE_Z);
    const scene=new Scene(), lights=[];
    const frame=traveller(scene,{glow:(...args)=>lights.push(args)},reduced,x);
    const leaf=scene.children[0];
    const colour=()=>leaf.geometry.attributes.color.array.slice();
    frame(22.4,pin);
    const summer=colour();
    frame(FIRST_CHIME,pin);
    assert.deepEqual(colour(),summer);
    assert.equal(lights.length,0);
    frame(SECOND_CHIME,pin);
    assert.notDeepEqual(colour(),summer);
    assert.equal(lights.length,1);
    frame(STEP+.1,pin);
    assert.equal(leaf.visible,false);
    frame(22.4,pin);
    assert.equal(leaf.material.opacity,1);
    assert.deepEqual(colour(),summer);
  }
  const returning=birch(GIFTS);
  assert.equal(returning.tips.length,6);
  assert.equal(birch().tips.length,0);
});

test('the butterfly keeps clear of the screen edges on the turn and during the first glimpse of Mosi', () => {
  for(const aspect of [752/1254,1254/752,16/9]){
    const camera=new PerspectiveCamera(35,aspect,.028,560);
    for(const t of [32.6,33.4,34.9,53.35,54.1,55.25]){
      const {x,z}=egillPoseAt(t);
      camera.position.set(x+1.1,1.2,z+2);
      camera.lookAt(x,.88,z);
      camera.updateMatrixWorld();
      const p=guideInFrame(t,{x,z},camera).project(camera);
      assert.ok(Math.abs(p.x)<.821 && Math.abs(p.y)<.741 && Math.abs(p.z)<1);
    }
  }
});
