import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { Scene, Vector3 } from 'three';
import { popUp, DOOR } from '../chapters/byrjun-book.js';
import { bookView } from '../chapters/byrjun.js';
import { DOOR_CUE as cue } from '../chapters/byrjun-score.js';
import { openingClock } from '../chapters/formali.js';
import { TITLE, LENGTH } from '../chapters/formali-score.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
test('the cover never gives the game away, even on the page or the install sheet',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const head=html.slice(0,html.indexOf('</head>'));
  const manifest=readFileSync(new URL('../manifest.webmanifest',import.meta.url),'utf8');
  assert.doesNotMatch(head+manifest,/mos[ia]|risaeðl/i);
  assert.ok(head.includes('<title>'+TITLE[0]+'</title>'));
  for(const name of ['dyr','forsida']){
    assert.ok(statSync(new URL('../assets/audio/formali/'+name+'.mp3',import.meta.url)).size>32768);
  }
  assert.doesNotMatch(html, /id="(?:byrjun-stef|caption-toggle)"/);
  for(const id of ['start','byrjun-dyr']){
    assert.match(html,new RegExp('<button id="'+id+'"[^>]+hidden>'));
  }
});

test('a swipe over the cover is a touch, which wakes its music, and not a scroll the browser takes',()=>{
  const css=readFileSync(new URL('../style.css',import.meta.url),'utf8');
  assert.match(css,/\nbody\.byrjun \{ touch-action: none; \}/);
});

test('the star sits on the door, then swings clear of the camera path',()=>{
  const scene=new Scene();
  const book=popUp(scene,true);
  const star=()=>book.gem.getWorldPosition(new Vector3());
  const closed=star();
  close(closed.x,DOOR.x);
  close(closed.y,DOOR.y);
  assert.equal(book.steps.length,10);
  assert.equal(bookView(16/9,cue.latch).aperture,0);
  assert.equal(bookView(16/9,cue.wide).aperture,1);
  book.hinge.rotation.y=-1.7;
  assert.ok(star().x<DOOR.x-.5);
  assert.ok(star().z>closed.z+.19);
  let calls=0;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    calls++;
    assert.ok(o.geometry);
    for(const n of o.geometry.attributes.position.array)if(!Number.isFinite(n))assert.fail('nonfinite vertex');
    o.geometry.dispose();
    o.material.dispose();
  });
  assert.ok(calls<60);
});

test('the whole book fits at rest and the final cut is covered in both motion modes',()=>{
  for(const aspect of [320/750,390/844,800/1280,1,4/3,16/9,844/390,2.4]){
    const view=bookView(aspect,0);
    const k=1-1.95/view.z;
    assert.ok(3.49/k<view.halfW);
    assert.ok(view.titleWidth<1.78*view.halfW);
    assert.ok(view.titleY+view.titleWidth*.23<view.center+view.halfH);
    assert.equal(view.flare,0);
    const at=bookView(aspect,cue.land);
    assert.equal(at.x,DOOR.x);
    assert.ok(at.z<DOOR.z);
    assert.equal(at.flare,1);
    for(const t of [0,cue.star,cue.open,cue.wide,cue.land]){
      const quiet=bookView(aspect,t,true);
      for(const field of ['x','y','z','roll','fov'])assert.equal(quiet[field],view[field]);
    }
    assert.equal(bookView(aspect,cue.land,true).flare,1);
  }
});

test('a pause before or after the doorway keeps the orchestra and film in sync',()=>{
  const starts=[],stops=[];
  const ctx={state:'running',currentTime:10,createBufferSource(){
    return {connect(){},disconnect(){},stop(){stops.push(this.buffer.id);},
      start(when,offset){starts.push([this.buffer.id,when,offset]);}};
  }};
  const lead={duration:cue.land,buffer:{id:'door',duration:4.88}};
  const player=openingClock(ctx,{}, {id:'film',duration:LENGTH},undefined,lead);
  player.resume();
  assert.deepEqual(starts,[['door',10,0],['film',10+cue.land,0]]);
  ctx.currentTime=11;
  player.pause();
  player.pause();
  ctx.currentTime=20;
  player.resume();
  assert.deepEqual(starts.slice(2),[['door',20,1],['film',20+cue.land-1,0]]);
  ctx.currentTime=22.6;
  player.pause();
  ctx.currentTime=28;
  player.resume();
  close(starts[4][2],3.6);
  close(starts[5][2],.4);
  ctx.currentTime=34;
  player.pause();
  player.resume();
  assert.equal(starts.at(-1)[0],'film');
  close(starts.at(-1)[2],9.6-cue.land);
  assert.equal(starts.length,7);
  assert.equal(stops.length,6);
});
