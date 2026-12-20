// Slóeðla's pond is live on the scene clock. A touch gives light immediately;
// its musical answer lands on the next beat even across a camera cut.
import * as T from 'three';
import { FAR_POOL, FALLS } from './kafli4-route.js';
import { GROUPS, WADE, around } from './kafli5-pool.js';
import { answerCue } from './kafli5-reply.js';
import { MELODY, TEMPO, toneHz } from './kafli5-song.js';
import { GROUP_COLOURS, pulseAt, FIREWORKS } from './kafli5-show-score.js';
import { createLightPoints } from '../engine/show/lights.js';
import { createRings } from '../engine/show/rings.js';
import { createFirstStar, firstStar } from './kafli1-star.js';
import { cue } from './kafli3-play.js';
import { removeArt } from './kafli4-breeze.js';
import { createModel } from '../world/critters/models.js';
import { lakeFish } from '../world/critters/lake-fish.js';
import { SPECIES } from '../world/story-models.js';
import { songGarden } from './kafli5-blossoms.js';
import { westCliffs } from './kafli5-art.js';

const {sin,cos,PI}=Math, TAU=2*PI, V=T.Vector3;
const {smoothstep:ease,clamp}=T.MathUtils;
const level=FAR_POOL.level, [cx,cz]=FAR_POOL.center;
const beat=60/TEMPO.bpm;
const gold=[1,.77,.24], ice=[.36,.91,1], rose=[1,.37,.57];
const colors=GROUPS.map(g=>[1,3,5].map(i=>parseInt(GROUP_COLOURS[g].slice(i,i+2),16)/255));
const point=([x,z],h=0)=>new V(x,level+h,z);
const across=point(around(232,21));
const glimmer=point(WADE.at).add(new V(2.2,0,-1.85));
const ray=new T.Raycaster(), mouse=new T.Vector2();
const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide});
const keySound=['pondBass','starBell','frogSplash','pondWood','callChime'];
const ACTIONS=[
  [40,62,'clap'], [128,141,'stomp'], [208,221,'click'], [264,272,'higher'], [272,286,'yes'],
  [296,300,'jump'], [305,311,'again'], [362,371,'freeze'], [383,389,'clap'], [389,393,'jump'],
  [397,401,'jump'], [404,412,'yes'], [414,420,'higher'], [424,429,'again'],
];
export const actionAt=b=>ACTIONS.find(([from,to])=>b>=from && b<to)?.[2] ?? null;

export function pondMagic(c) {
  const {world,s,reduced}=c, {camera,forest}=world;
  const root=new T.Group();
  root.name='Ljós á tjörninni';
  world.scene.add(root);
  const lights=createLightPoints(world,{capacity:510,name:'Pollen, notes and fireflies'});
  const rings=createRings(world,{capacity:80,name:'Tónar á vatni'});
  const dots=[], fish=[], leaves=[], trees=[];
  const one=new V(), two=new V(), sample=new V();
  const surface=new T.Plane(new V(0,1,0),-level);
  let listen=-1000, peek=-1000, solo=-1000, shake=-1000, count=0, nextTap=0;
  let hitPlant=null, plantAt=-1000, knocks=0, replyAt=Infinity, skyGlow=null;
  const guest=forest?.snail;
  const shell=guest?.material.map;
  const snail=new T.Mesh(guest?.lods[0].geometry ?? createModel('snail').geometry,
    shell ? new T.MeshLambertMaterial({map:shell,emissive:'#ffffff',emissiveMap:shell,emissiveIntensity:.31}) : new T.MeshStandardMaterial({vertexColors:true,roughness:.71}));
  snail.scale.setScalar(guest ? 3.08 : 2.85);
  guest?.lods[1]?.geometry.dispose();
  snail.name='Seini snigillinn';
  root.add(snail);
  let startled=-1000;
  for(let i=0;i<8;i++){
    const f=lakeFish(world,SPECIES[i%SPECIES.length],3.15+.52*(i%3));
    f.userData.leap=-1000;
    root.add(f);
    fish.push(f);
  }
  for(const p of [...(forest?.gardenProps??[]),...(forest?.reeds??[])]) {
    const tree=['broadleaf','araucaria','treeFern'].includes(p.name);
    const h=p.h??2.3;
    const r=tree?h*.29:Math.max(.5,h*.39);
    const phase=Math.round((p.phase??.5)*255)/255;
    const entry={kind:p.name,at:new V(p.x,p.y+h*(tree ? .68:.5),p.z),r,tree,phase};
    leaves.push(entry);
    if(tree) trees.push(entry);
  }
  // Sunlight through the two evergreen stands; one transparent mesh.
  const beams=shafts();
  root.add(beams);
  const birds=flock();
  root.add(birds);
  const wave = (v,strength=1)=>forest?.rippleAt?.(v.x,v.z,strength);
  function burst(p,color,size=1,kind='splash',delay=0) {
    if(dots.length>=22)dots.shift();
    dots.push({p:p.clone(),color,size,kind,at:s.time+delay});
  }
  const garden=songGarden(c,root,{lights,rings,burst,wave});
  function note(group,at,counted) {
    garden.answer(group,at,counted);
    const k=GROUPS.indexOf(group),p=one.fromArray(at);
    burst(p,colors[k],k===0?1.27:.88,['stomp','wood','splash','run','arc'][k]);
    if(c.keys) {
      // The crystal and the wooden bars follow the soloist's pitch.
      s.sfx(keySound[k],{pan:(k-2)*.24,level:.4,frequency:2*toneHz(group)});
      wave(p,k===0?1.5:.65);
      if(k===2) s.after(.43,()=>{wave(new V(...at),1.25);return null;});
    }
  }
  function touchPoint({x,y}) {
    const box=world.renderer?.domElement?.getBoundingClientRect?.();
    mouse.set(x/Math.max(1,box?.width||1280)*2-1,1-y/Math.max(1,box?.height||800)*2);
    camera.updateMatrixWorld();
    ray.setFromCamera(mouse,camera);
    return ray.ray;
  }
  function surpriseSnail(aim) {
    if(!snail.visible || aim.distanceSqToPoint(snail.position)>.95) return false;
    s.sfx('snail');
    startled=s.time;
    burst(snail.position,rose,.62,'arc');
    return true;
  }
  function pondTap(event) {
    if(c.star || c.jam || c.ended || c.scene==='end' || !c.scene || s.time<nextTap) return;
    if(c.scene===7) {
      if(s.time-shake<2.1) surpriseSnail(touchPoint(event));
      return;
    }
    nextTap=s.time+.15;
    const aim=touchPoint(event);
    const onPond=aim.intersectPlane(surface,one);
    const wet=onPond&&Math.hypot(one.x-cx,one.z-cz)<26;
    const pan=mouse.x*.68;
    const close=(at,r)=>aim.distanceSqToPoint(at)<r*r;
    const fishHit=fish.find(f=>close(f.position,.82));
    const near=leaves.filter(o=>close(o.at,o.r)).sort((a,b)=>a.at.distanceToSquared(aim.origin)-b.at.distanceToSquared(aim.origin))[0];
    if(surpriseSnail(aim)) return;
    if(s.time>=listen && peek<listen && listen>=0 && (wet || close(across,3.8) || close(point(FAR_POOL.farReed,2.6),5))) {
      const group=MELODY[0][knocks++%2];
      const p=wet?one:across;
      if(c.aims.reed && (knocks>=2 || close(across,3.8))) replyAt=Math.min(replyAt,s.time+.67);
      c.sounds.sing(group,{level:.13,pan});
      burst(p,gold,1.12);
      wave(p); wave(across);
      c.log({type:'knock',group});
      s.after(.48,()=>{
        if(peek<listen) {
          c.sounds.horn(group,{seconds:.48,level:.1});
          c.sloedla.blink();
          burst(across,ice,1);
        }
        return null;
      });
    } else if(garden.touch(aim,pan)) {
      return;
    } else if(fishHit) {
      fishHit.userData.leap=s.time;
      wave(fishHit.position); burst(fishHit.position,ice,.65); s.sfx('fish',{pan});
    } else if(near && (!wet || near.at.distanceTo(aim.origin)<one.distanceTo(aim.origin)+1.2)) {
      const {tree,at,kind}=near;
      plantAt=s.time; hitPlant=near;
      forest?.treeSide?.set(camera.matrixWorld.elements[0],camera.matrixWorld.elements[2]).normalize();
      const flower=['flowers','waterLily','mushrooms'].includes(kind);
      const stone=['rock','mossHummock'].includes(kind);
      s.sfx(tree?'treeRustle':flower?'flower':stone?'stoneRock':'grassSwish',{pan,drops:true,index:count++%5});
      burst(at,tree?[.78,1,.29]:flower?rose:gold,tree?2:.76,tree?'leaves':'arc');
      if(flower) wave(at);
    } else if(wet) {
      s.sfx('ripple',{pan}); wave(one); burst(one,ice,.79);
      // Five ascending notes across the open water, independent of
      // the choir's answers. They never enter a recording in the book.
      const tone=GROUPS[clamp(Math.floor((mouse.x+1)*2.5),0,4)];
      s.sfx('starBell',{frequency:toneHz(tone),level:.38,pan});
      forest?.life?.skim(one.x,one.z);
    } else {
      aim.at(9,two);
      burst(two,gold,.4,'arc');
      s.sfx(mouse.y>0?'birds':'grassSwish',{pan});
    }
  }
  const off=s.onTap(null,pondTap);

  function concert(start,sing) {
    garden.release();
    const jam=c.jam={jump:0,clap:0,giggle:0,when:-10,kind:null,guide:answerCue(c)};
    let due=-1,yes=-100;
    const pending=new Map();
    function tap(event,group) {
      const b=(s.time-start)/beat;
      const action=actionAt(b);
      const aim=touchPoint(event);
      if(surpriseSnail(aim)) return;
      // The visible performer takes priority over an empty place on the bank.
      if(!action) {
        let nearest=Infinity;
        for(const id of GROUPS) for (const m of c.members[id]??[]) {
          sample.copy(m.position);
          sample.y+=m.height*.52;
          const d=aim.distanceSqToPoint(sample);
          if(d<nearest && d<Math.max(.7,m.height*.68)**2) { group=id; nearest=d; }
        }
      }
      // Give her the whole question. A tap during “Egill, segðu já!”
      // waits for the cut to Egill before his own recorded voice comes in.
      const n=Math.max(Math.ceil(b-1e-9),action==='yes' && b>=404 ? 408 : 0);
      const at=start+n*beat;
      const k=group?GROUPS.indexOf(group):clamp(Math.floor((mouse.x+1)*2.5),0,4);
      if (due===n && (action || pending.get(k)===n)) return;
      due=n; pending.set(k,n);
      // Keep concert notes quantised even when the child finds a flower.
      if(!action && !group)garden.touch(aim,mouse.x*.68,true);
      aim.at(3.4,one);
      burst(one,action==='freeze'?ice:colors[k],.27,'spark');
      if (!action) c.log({type:'freeTap',group:GROUPS[k],beat:at});
      else c.log({type:'answer',action,beat:n});
      s.after(Math.max(0,at-s.time),()=>{
        if (c.jam!==jam) return null;
        if(!action) {sing(GROUPS[k]);return null;}
        jam.when=s.time; jam.kind=action;
        const p=c.egill.raw.headPosition(two);
        if(action==='yes') {
          if(n-yes>5){s.sfx('pondYes',{rate:1});yes=n;}
          burst(p,gold,1.25,'arc');
        } else if(action==='click') {
          s.sfx('pondWood');
          burst(glimmer,rose,1.15,'wood');
        } else if(action==='clap') {
          p.y-=.22;
          s.sfx('pondClap');burst(p,gold,.74,'spark');
        } else if(action==='freeze') {
          s.sfx('friend',{part:'belly'}); c.mosi.blink(); c.egill.blink();
          for(const b of [...c.members.turtles,...c.members.frogs]) forest?.life?.hop(b,{height:.1,seconds:.19});
        } else if(action==='jump'||action==='stomp'){
          s.sfx(action==='jump'?'jumpLog':'pondBass');
          for(const id of GROUPS)for(const m of c.members[id]) forest?.life?.hop(m,{height:reduced ? .09:.54,seconds:.55});
          wave(p);burst(p,ice,1.1,'stomp');
        } else {
          s.sfx(action==='higher'?'callChime':'starShimmer');
          if(action==='again') s.sun.cheer('happy');
          burst(glimmer,gold,2.4,'arc');
        }
        return null;
      });
    }
    const offs=GROUPS.map(g=>s.onTap('choir-'+g,e=>tap(e,g)));
    offs.push(s.onTap(null,e=>tap(e,null)),()=>{jam.guide?.remove();c.jam=null;});
    return offs;
  }

  function drawBursts(t) {
    for(let j=dots.length-1;j>=0;j--) {
      const {p,color,size,kind,at}=dots[j], age=t-at;
      const duration=kind==='leaves'?2.2:kind==='spark' ? .58:1.04;
      const u=age/duration;
      if(u>1){dots.splice(j,1);continue;}
      if(u<0)continue;
      const v=reduced ? .28:u;
      const fade=sin(PI*Math.sqrt(u));
      if(kind==='splash'||kind==='stomp'||kind==='wood') {
        rings.ring(p.x,level+.066,p.z,(.21+v*2.35)*size,.068,...color,fade*.9);
        if(kind==='wood') rings.ring(p.x,level+.075,p.z,(.13+v*1.6)*size,.09,...gold,fade);
      }
      for(let i=0;i<13;i++) {
        const a=i*2.4, r=v*(1.15+.22*(i%4)), h=(.61+.28*(i%4))*4*v*(1-v);
        const dir=kind==='spark'?sin(a)*r:kind==='leaves'?-4*v+.46*sin(i+t*2):h;
        const x=kind==='run'?4*v-2:kind==='arc'?cos(a+v*4)*r:cos(a)*r;
        const y=kind==='splash'?level+.1+size*h:p.y+size*dir;
        lights.add(p.x+size*x,y,p.z+size*sin(a)*r,size*(.21+.047*(i%4)),...color,fade);
      }
    }
  }

  function showLights(v, t) {
    const b=v.setBeat, beatNow=v.beat;
    const pulse=reduced?0:pulseAt(beatNow);
    const jam=c.jam;
    const age=t-jam.when;
    const action=actionAt(b);
    jam.guide?.show(action,b,action===jam.kind && age<.64);
    const u=clamp(age/.57,0,1);
    const high=jam.kind==='higher'||jam.kind==='again';
    const hit=sin(PI*u);
    jam.jump=jam.kind==='jump'&&!reduced?hit:0;
    jam.giggle=jam.kind==='freeze'&&!reduced?hit*sin(u*TAU*1.7):0;
    jam.clap=jam.kind==='clap'?Math.max(0,1-Math.abs(age-.09)*7):0;
    // The fly-through is carried on the same beat clock as the turntable.
    if(c.set.shot==='set_between_lights'||c.set.shot==='set_egill_view' || (high && age<1.6)) {
      const ph=reduced?0:beatNow;
      for(let i=0;i<34;i++){
        const d=1.2+((i*3.13+2600-ph*.91)%12);
        const spread=.42+.31*sin(i*1.21+ph*.14);
        const climb=high && !reduced ? age : 0;
        one.set(d*cos(i*2.4)*spread,d*(sin(i*2.4)*.26+sin(ph*.89+i)*.04+climb*.44),-d);
        one.applyQuaternion(camera.quaternion).add(camera.position);
        lights.add(one.x,one.y,one.z,d*.038,...(i%3?gold:ice),.65,.48);
      }
    }
    const show = ease(b,42,110);
    for(let i=0;i<trees.length;i+=2){
      const tree=trees[i],p=tree.at;
      const color=colors[(Math.floor(beatNow/8)+i)%5];
      const strength=show*(.53+.47*sin(beatNow*.83+i*.67))*(.5+pulse*.45);
      lights.add(p.x,p.y+2,p.z,5.6,...color,strength,.38);
      lights.add(p.x,p.y,p.z,2.1,...gold,strength);
    }
    if(b>459) {
      // The five final firework colours leave vertical glints in the broken water.
      for(let i=0;i<5;i++){
        const {at:src,colour,beat:hit}=FIREWORKS[i];
        const elapsed=b-hit;
        if(elapsed<0) continue;
        const dest=one.set(cx+(src[0]-cx)*.53,level+.1,cz+(src[2]-cz)*.53);
        const k=ease(elapsed,0,2.5);
        two.fromArray(src).lerp(dest,k);
        lights.add(two.x,two.y,two.z,1.45,...colour,.92);
        for(let j=0;j<7;j++){
          const side=sin(j*26+b*1.2)*.29;
          rings.disc(dest.x+side+j*.43,level+.048,dest.z+side,.38+j*.054,...colour,.48*k);
        }
        rings.ring(dest.x,level+.044,dest.z,.44+1.6*k,.055,...colour,.67);
      }
    }
  }
  function update(t) {
    const video=c.jam && c.video;
    const live=video ? video.beat*beat : t;
    const now=reduced?0:live;
    const night=c.nightfall?1:video?ease(video.setBeat,225,249):0;
    lights.begin(); rings.begin();
    garden.update(t,now,video);
    if(video) showLights(video,t);
    beams.visible=night<1 && !c.keys;
    beams.material.uniforms.sun.value=(1-night)*.115;
    for(let i=0;i<(reduced?32:116);i++){
      const angle=i*2.399+now*.026, d=3+((i*3.74)%25);
      const x=cx+cos(angle)*d, z=cz+sin(angle)*d;
      const h=level+.78+(i*.73)%6+sin(i+now*.68)*.59;
      lights.add(x,h,z,.089+.19*night,...gold,.29+.2*sin(i+now*1.78)+.2*night);
    }
    const age=t-listen, greeting=t-peek;
    if(listen>=0 && (age<5 || c.aims.reed) && peek<listen){
      const u=reduced ? .5:age%2/2;
      for(let i=0;i<3;i++) rings.ring(across.x,level+.041,across.z,.5+i*.74+u*1.48,.08,...gold,.84*sin(PI*u));
      lights.add(across.x,level+.38,across.z,.87,...gold,.72);
    }
    if(c.scene===1 || c.scene===2) {
      const nod=peek>0 ? sin(greeting*3)*2.8 : sin(now*2)*1.58;
      c.her.expression = {nod,tilt:reduced?0:6*sin(now*.98)};
    } else if (c.keys) {
      c.her.expression={nod:1.85*sin(now*2.3),tilt:reduced?0:(1+c.her.step*2.1)*sin(now*TAU/(beat*4))};
    } else c.her.expression=null;
    if((t-solo<6.2) || (video && video.setBeat>=232 && video.setBeat<264)){
      const a=t-solo<6.2?t-solo:(video.setBeat-232)*beat;
      const p=c.her.points().crest;
      lights.add(p.x,p.y,p.z,1.64,...gold,.72);
      for(let i=0;i<25;i++){
        const f=(i/25+now*.64)%1;
        lights.add(p.x+.34*sin(i+now),p.y+f*1.8,p.z+.34*cos(i+now),.23,...gold,1-f);
      }
      for(let n=0;n<3;n++) rings.ring(p.x,level+.07,p.z,reduced?6:5*a-n*1.7,.16,...gold,.86*(1-ease(a,3,6)));
    }
    if(hitPlant && t-plantAt<1.5) {
      const {at,r,phase,tree,kind}=hitPlant;
      const u=(t-plantAt)/1.5;
      if(!reduced && forest?.treeTap) {
        const pad=kind==='waterLily';
        const swing=sin(5*PI*u)*(1-u)**2;
        forest.treeTap.set(at.x,at.z,pad?-1-phase:phase,swing*(pad ? .15 : tree ? 1.18 : .53));
      }
      lights.add(at.x,at.y,at.z,r*1.48,...gold,.38*sin(PI*u));
    } else if(hitPlant) {
      if(forest?.treeTap) forest.treeTap.w=0;
      hitPlant=null;
    }
    for(let i=0;i<fish.length;i++) {
      const f=fish[i];
      const chorus=video && ['groove','drop','redrop','anthem','carnival','lastchorus'].includes(video.section?.id);
      const u=chorus ? clamp(((video.beat+32-i*2)%16)/2,0,1) : clamp((t-f.userData.leap)/1.04,0,1);
      const a=now*(.123+i*.007)+i*2.39;
      const d=8+i*2;
      f.position.set(cx+d*cos(a),level-.33+.081*sin(now+i)+(reduced?0:1.61*sin(PI*u)),cz+d*sin(a));
      if(c.keys && i<5){
        const key=c.keys.players[i].island.position;
        f.position.x=key.x+1.65*cos(now*.81+i);
        f.position.z=key.z+1.71*sin(now*.81+i);
        f.rotation.y=-now*.81-i-PI/2;
      }
      f.rotation.set(0,c.keys&&i<5?f.rotation.y:-a-PI/2,u>0&&u<1&&!reduced ? .87*cos(u*PI):0,'YXZ');
      if(chorus && !reduced && u<1)rings.ring(f.position.x,level+.04,f.position.z,.28+u,.042,...ice,1-u);
      f.morphTargetInfluences[0]=.5+.45*sin(now*7+i);
      if(u===1 && f.userData.leap>0) {wave(f.position); f.userData.leap=-1000;}
    }
    const arrival=video?ease(video.setBeat,450,472):c.nightfall?1:0;
    // The slowest guest comes out of the reeds just in time for the last note.
    const snailSpot=point(around(54.9-arrival*5.2,27.7-arrival*1.48));
    snail.visible=!c.keys && !!(c.scene===2 || video || c.nightfall);
    snail.position.copy(snailSpot);
    snail.position.x+=.055*sin(now);
    const bounce=video && !reduced ? Math.max(0,1-Math.abs(video.setBeat-473)*.62):0;
    snail.position.y=world.heightAt(snail.position.x,snail.position.z)-.011+.4*bounce;
    snail.rotation.y=1.14;
    if(snail.visible && (arrival>0 || c.nightfall)){
      for(let j=1;j<=14;j++){
        const step=Math.max(0,arrival-j*.036);
        const [x,z]=around(54.9-step*5.2,27.7-step*1.48);
        lights.add(x,world.heightAt(x,z)+.043,z,.09+.041*sin(now*5+j),...gold,(1-j/15)*.85);
      }
    }
    const hide=sin(PI*clamp((t-startled)/1.53,0,1));
    snail.morphTargetInfluences[snail.morphTargetDictionary.hide??0]=hide;
    const sway=snail.morphTargetDictionary.sway;
    if(sway!==undefined)snail.morphTargetInfluences[sway]=(1-hide)*(.5+.5*sin(now*1.52));
    const rumble=t-shake;
    if(rumble>=0 && rumble<6.25) {
      for(let i=0;i<4;i++){
        const radius=7.6*rumble-i*1.64;
        if(radius>0)rings.ring(cx-21,level+.056,cz+8,radius,.16,...ice,.74*(1-ease(rumble,4.2,6.25)));
      }
    }
    birds.visible=rumble>2.76 && rumble<9 && !reduced;
    if(birds.visible) birds.userData.fly(rumble-2.76);
    drawBursts(t);
    lights.end();rings.end();
  }
  return {update,note,concert,burst,wave,fish,snail,garden,bloom:garden.bloom,restore:garden.restore,
    listen(){listen=s.time;wave(across);},
    answered:()=>s.time>=replyAt,
    sky(moon,glow){root.add(moon);skyGlow=glow;},
    peek(){peek=s.time;garden.peek();wave(across);burst(across,gold,1.58);},
    solo(){solo=s.time;garden.bloom(4);wave(point(WADE.at));s.sfx('crestLight');},
    west(){if(world.forest?.route?.falls && world.forestModels?.has('studlar'))westCliffs(world,root);},
    *lateGuest(){
      const eye=point(around(52.4,22.5),.67), aim=point(around(48.5,26.1),.47);
      // The snail is behind him. Step around to face its eye stalks
      // and leave only a small turn for the neck.
      const eyes=snail.position.clone().add(new V(.13,.43,-.31)).toArray();
      c.egill.turnTo(eyes,{rate:142});
      c.egill.lookAt(eyes,{weight:.8,maxAngle:29,maxPitch:21});
      yield s.camera.cut({position:eye.toArray(),target:aim.toArray(),fov:34},{check:false});
      shake=s.time;
      burst(snail.position,gold,.46,'arc');
      s.sfx('pondWood',{level:.49});
      s.after(.56,()=>{s.sfx('gramedlaThump',{level:.68});wave(snail.position);return null;});
      s.after(.85,()=>{startled=s.time;c.egill.blink();return null;});
      yield s.wait(2.65);
      yield s.camera.cut('west_listen');
      s.after(.28,()=>{s.sfx('wingbeat',{level:.28});return null;});
    },
    dispose(){
      off(); garden.release(); lights.dispose(); rings.dispose(); removeArt(root);
      guest?.material.dispose();
      shell?.dispose();
      if(hitPlant && forest?.treeTap) forest.treeTap.w=0;
      skyGlow?.dispose();
    }
  };
}

function shafts() {
  const pos=[],uv=[];
  for(const a of [132,141,191,238,254,286,38,64]){
    const p=point(around(a,35));
    for(let j=0;j<3;j++){
      const x=p.x+j*3,z=p.z-j*2,w=.38+j*.45;
      pos.push(x-w,level+15,z, x+w,level+15,z, x+7-3*w,level,z+6,
        x+w,level+15,z, x+7+3*w,level,z+6,x+7-3*w,level,z+6);
      uv.push(0,1,1,1,0,0, 1,1,1,0,0,0);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const m=new T.ShaderMaterial({
    transparent:true, side:T.DoubleSide, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{sun:{value:.1}},
    vertexShader:`
      varying vec2 at;
      void main(){
        at=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 at;
      uniform float sun;
      void main(){
        float beam=1.-smoothstep(0.,.5,abs(at.x-.5));
        float fade=smoothstep(.03,.61,at.y)*(1.-smoothstep(.72,1.,at.y));
        gl_FragColor=vec4(1.,.94,.69,beam*fade*sun);
      }`,
  });
  m.forceSinglePass=true;
  return new T.Mesh(g,m);
}

function flock() {
  const root = new T.Group();
  const body = new T.SphereGeometry(1, 10, 7);
  const feathers = basic('#e6dcbd'), shade = basic('#aa9989'), beak = basic('#f2aa43');
  const g = new T.BufferGeometry();
  // Fold a broad inner wing into a tapered, darker tip.
  g.setAttribute('position', new T.Float32BufferAttribute([
    0,0,-.12, 0,0,.15, .41,.05,-.13, .44,.075,.09, .76,.18,.22,
  ], 3));
  g.setIndex([0,1,2, 1,3,2, 2,3,4]);
  const birds = [];
  for (let i=0; i<9; i++) {
    const bird = new T.Group();
    root.add(bird);
    function oval(material, z, y, w, h, length) {
      const o = new T.Mesh(body, material);
      o.scale.set(w,h,length);
      o.position.set(0,y,z);
      bird.add(o);
    }
    oval(shade,0,0,.1,.105,.29);
    oval(feathers,-.21,.085,.098,.1,.12);
    oval(beak,-.32,.08,.063,.029,.08);
    oval(shade,.27,.055,.117,.037,.14);
    const left = new T.Mesh(g, feathers), right = new T.Mesh(g, feathers);
    left.scale.x = -1;
    bird.add(left,right);
    birds.push({bird,left,right});
  }
  root.userData.fly = t => birds.forEach(({bird,left,right}, i) => {
    bird.position.set(cx+20+i*.97-t*1.72, level+3.46+(i%3)*.65+t*(.74+i*.039), cz+29+i*.68-t*5.2);
    bird.rotation.set(.16,.33,.15*sin(t*2+i),'YXZ');
    right.rotation.z = .14+.86*sin(t*11+i);
    left.rotation.z = -right.rotation.z;
  });
  return root;
}

// A five-colour reflection gathers into one touch target. The regular journal
// owns the award, its idle assist and the flight to the book, even after a reload.
export function songStar(c) {
  const {world,s,reduced}=c;
  const camera=world.camera;
  const plane=point(WADE.at).add(new V(5.35,0,1.45));
  const eye=plane.clone().add(new V(5.15,4.7,6.45));
  const centre=plane.clone().add(new V(0,1.52,0));
  s.camera.cut({position:eye.toArray(),target:centre.toArray(),fov:41},{check:false});
  if(!reduced)s.camera.orbit({degrees:15,duration:4.6});
  return {
    ...firstStar(c), idle:16, radius:1.75,
    create() {
      const root=new T.Group();
      root.name='Tónstjarnan';
      const p=centre.clone(), v=new V(), target=new V();
      const light=createLightPoints(world,{name:'Tónstjarnan • glit',capacity:236});
      const rings=createRings(world,{capacity:12});
      const gem=createFirstStar({from:plane,camera,water:true,reduced});
      gem.object.visible=false;
      root.add(gem.object);
      const note=new T.IcosahedronGeometry(.15,1);
      const notes=[...GROUPS].reverse().map(g=>{
        const mesh=new T.Mesh(note,basic(GROUP_COLOURS[g]));
        root.add(mesh); return mesh;
      });
      const guide=cue(c,'Snertu stjörnuna');
      const outline=Array.from({length:10},(_,i)=>new V(-sin(i*PI/5),cos(i*PI/5),0).multiplyScalar(i%2 ? .63:1.47));
      let last=0;
      function draw(age, reveal=-1) {
        const t=reduced?0:age, merge=ease(age,0,1.5), open=ease(reveal,0,1.46);
        const fade=1-ease(reveal,.04,1.14);
        light.begin();rings.begin();
        p.copy(plane);
        p.y+=.21+1.24*merge+.07*sin(t*2.7);
        for(let i=0;i<5;i++){
          const start=i*TAU/5;
          target.copy(outline[i*2]).applyQuaternion(camera.quaternion).add(p);
          const bead=notes[i];
          bead.position.set(plane.x+2.35*sin(start),level+.12,plane.z+2.35*cos(start)).lerp(target,merge);
          bead.rotation.set(t,t+i,t*2);
          bead.scale.setScalar(fade);
          light.add(...bead.position.toArray(),1.23,...colors[4-i],.94*fade);
          rings.disc(bead.position.x,level+.05,bead.position.z,.68,...colors[4-i],.67*fade);
        }
        for(let i=0;i<180;i++){
          const a=i/18, n=Math.floor(a);
          v.lerpVectors(outline[n],outline[(n+1)%10],a-n);
          const spin=2.4*i+t*1.6;
          const r=.052+open*(1+i%12*.34)+(1-merge)*.71;
          v.x+=cos(spin)*r; v.y+=sin(spin)*r;
          v.z=.11*sin(i*7+t)+open*1.12*cos(i*7);
          v.applyQuaternion(camera.quaternion).add(p);
          light.add(v.x,v.y,v.z,.13+.11*(1+sin(spin)),...(i%5?gold:ice),(.43+.48*merge)*(1-ease(reveal,.38,1.83)));
        }
        if(reveal>=0) {
          gem.object.visible=true;
          gem.at(reveal);
          gem.object.position.copy(p);
          if(!reduced)gem.object.position.lerp(camera.position,.2*open);
          gem.object.scale.multiplyScalar(1.48);
          p.copy(gem.object.position);
          for(let i=0;i<3;i++)rings.ring(plane.x,level+.085,plane.z,reduced?2+i:reveal*8-i,.17,...gold,1-ease(reveal,1.13,2.4));
        }
        rings.end();light.end();
      }
      c.star={point:p,root};
      s.sfx('littleLight');
      c.her.blow({seconds:1.14});
      c.sounds.horn('lizards',{level:.095,seconds:1.02});
      c.pond.wave(plane);
      for(let i=0;i<5;i++)c.pond.burst(plane,colors[i],1.2,'splash',i*.15);
      return {
        object:root,point:p,
        at(age){last=age;draw(age);if(age>2.42)guide?.track(p,age);},
        *reveal() {
          guide?.remove();
          c.log({type:'musicStar'});
          const start=s.time;
          c.pond.wave(plane,1.38);
          c.egill.blink();
          let n=0;
          while(true) {
            const age=s.time-start;
            if(n<5 && age>=.21*n){
              const g=MELODY[3][n++];
              c.pond.garden.star(n-1);
              s.sfx('starBell',{frequency:toneHz(g)*2,pan:.23*(3-n),level:.72});
              c.glow.flash(g);
              for(const m of c.members[g])world.forest?.life?.hop(m,{height:.51});
            }
            draw(age+last,age);
            if(age>=2.44)break;
            yield;
          }
          s.sfx('applauseShort',{level:.45});
        },
        dispose(){guide?.remove();light.dispose();rings.dispose();removeArt(root);c.star=null;},
      };
    }
  };
}

// The real falls lie beyond a bend hidden from ground level. Rise through the
// trees, then cut on that upward motion to the open air over the gorge.
export function* westward(c) {
  const {s,world,reduced}=c;
  const here=point(around(167,20),17.2);
  const target=new V(cx-60,level+23,cz+8);
  const crane={position:here.toArray(),target:target.toArray(),fov:44,aerial:true};
  if(!reduced) {
    yield s.camera.cut(crane);
    yield s.camera.move({...crane,position:here.add(new V(-.82,2.18,0)).toArray()},{duration:3.64});
  }
  const end=new V(FALLS.x+3,48,FALLS.z+5);
  c.pond.west();
  const start=new V(-1205,59,136);
  const shot={position:start.toArray(),target:end.toArray(),aerial:true,fov:39};
  yield s.camera.cut(shot);
  // A pale disc beyond the lip in the same air as the spray.
  const moon=new T.Mesh(new T.SphereGeometry(13,32,16),basic('#fff9d1'));
  moon.position.copy(start).add(new V(-355,43,-89));
  const glow=createLightPoints(world,{name:'Tunglsljós',capacity:52});
  glow.begin();
  glow.add(...moon.position.toArray(),107,1,.76,.53,.49);
  for(let i=0;i<50;i++) {
    glow.add(start.x-342,start.y+5+(i*17)%90,start.z+sin(i*2.39)*202,
      1.4+(i%5)*.49,...ice,.37+(i%3)*.17);
  }
  glow.end();
  c.pond.sky(moon,glow);
  if(!reduced)yield s.camera.move({...shot,position:start.add(new V(-1.3,1.69,0)).toArray(),fov:35},{duration:3.56});
  else yield s.wait(2.94);
}
