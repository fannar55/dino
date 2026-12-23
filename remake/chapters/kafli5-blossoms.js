// Water lilies on either side of Slóeðla. Each bud belongs to a
// completed phrase. The large fifth one belongs to her first solo.
import * as T from 'three';
import { painted, curtains } from './kafli5-art.js';
import { FAR_POOL } from './kafli4-route.js';
import { WADE, GROUPS, around } from './kafli5-pool.js';
import { SCRATCHES, SPOT, DECKS, HER_DUCK } from './kafli5-people-score.js';
import { pulseAt } from './kafli5-show-score.js';
import { toneHz } from './kafli5-song.js';

const {sin,cos,PI}=Math, TAU=2*PI;
const {smoothstep:ease,clamp}=T.MathUtils;
const level=FAR_POOL.level, V=T.Vector3;
const gold=[1,.72,.19], mint=[.39,1,.92];
const paint=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.71,side:T.DoubleSide});
const fade=(x,len)=>1-ease(x,0,len);

// One small, short-lived batch. Read the current key poses instead of
// scheduling a particle system for every tap, even on a full chord.
function seedFlight(root) {
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),16);
  mesh.name='Fræ og gullblöð';
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.visible=false;
  root.add(mesh);
  const p=new T.Object3D();
  for(let i=0;i<16;i++) mesh.setColorAt(i,new T.Color(i<8 ? (i%2?0xb7e459:0xfff587) : (i%2?0xffbe40:0xfff1ae)));
  return (t,keys)=>{
    mesh.visible=false;
    if(!keys)return;
    for(let i=0;i<16;i++) {
      const {island,hit}=keys[i<8?0:4];
      const u=(t-hit)/1.22;
      if(u<0 || u>=1) {
        p.scale.setScalar(0);
      } else {
        mesh.visible=true;
        const a=i*2.4+u, r=.58+u*(1.16+.1*(i%3)), h=sin(PI*u);
        p.position.copy(island.position);
        p.position.x+=r*cos(a)*island.scale.x;
        p.position.z+=r*sin(a)*island.scale.z;
        p.position.y+=.39+h*(1+.47*(i%4))+.09*sin(2*a);
        p.scale.set(.079,.029,i<8 ? .14 : .18).multiplyScalar(Math.sqrt(h));
        p.rotation.set(3*a,a,6*u+i);
      }
      p.updateMatrix();
      mesh.setMatrixAt(i,p.matrix);
    }
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
  };
}

export function foldPetals(g) {
  // Fold each petal up about the rim of the calyx, keeping the stamens
  // in the middle still. Store a single shape, shared by every flower.
  const pos=g.attributes.position;
  const closed=pos.clone();
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i),r=Math.hypot(x,z);
    if(r<=.144)continue;
    const a=1.23*ease(r,.144,.364), d=r-.144;
    const k=(.144+d*cos(a)-(y-.18)*sin(a))/r;
    closed.setXYZ(i,x*k,.18+d*sin(a)+(y-.18)*cos(a),z*k);
  }
  g.morphAttributes.position=[closed];
  return g;
}

export function songGarden(c,root,{lights,rings,burst,wave}) {
  const {world,s,reduced}=c;
  const life=world.forest?.life, visitor=life?.pool?.visitor, bugs=life?.pool?.dragonflies??[];
  const reed=curtains(world,root);
  const seeds=reduced ? null : seedFlight(root);
  const o=new T.Object3D();
  const leaf=painted(world,'snunblad',world.q?.name==='low'?1:0,[1.12,1.22,1.16]);
  const disc=leaf && new T.Mesh(leaf,paint());
  const hub=new V(2.2,0,-2.4).applyAxisAngle(T.Object3D.DEFAULT_UP,-DECKS.heading*PI/180)
      .add(new V(DECKS.at[0],level,DECKS.at[1]));
  if(disc) {
    disc.name='Plötuspilari Flugeðlu';
    disc.visible=false;
    disc.material.emissive.set(0x10361e);
    disc.material.emissiveIntensity=.36;
    root.add(disc);
  }
  const geo=painted(world,'songblom',world.q?.name==='low'?1:0,[1.47,1.31,1.45]);
  const flowers=geo && new T.InstancedMesh(foldPetals(geo),paint(),5);
  // Two loose groups flank the open water. Leave her walk, her long tail
  // and the full turn in the last chorus clear, even at the crest of a beat.
  const drift=[[7.95,12.9],[-1.85,10.8],[5.3,9.8],[2.5,-12.1],[4.05,-6.62]];
  const buds=drift.map(([dx,dz],i)=>({at:new V(WADE.at[0]+dx,level+.17,WADE.at[1]+dz),width:i===4?2.36:1.55,open:Infinity,touch:-1000}));
  const morph={morphTargetInfluences:[0]};
  if(flowers) {
    flowers.name='Lagið hennar • fimm söngblóm';
    flowers.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Centres do not move, so a single fixed bound covers even the
    // surprise bounce and the full height of the closed petals.
    flowers.boundingSphere=new T.Sphere().setFromPoints(buds.map(b=>b.at));
    flowers.boundingSphere.radius+=2.2; // full petal spread, bobbing and the lit solo flower
    root.add(flowers);
    for(let i=0;i<5;i++)flowers.setColorAt(i,new T.Color([0xffcc98,0xff9dc6,0xd2aaff,0xffad86,0xfff0bc][i]));
    flowers.setMorphAt(0,morph); // so three can draw them before the first one is out (the warm-up does)
  }
  let earned=0,glint=-100,peek=-100,wing=-100,solo=-100,angle=0;
  let previous=-Infinity;
  const startle=bugs.map(()=>-100);
  const perch=bugs.map((_,i)=>{
    const [x,z]=around(232+i*4.4,28.5+i%2);
    return new V(x,(world.heightAt?.(x,z)??level)+1.85+i*.28,z);
  });
  const point=new V();
  function restore(value) {
    earned=typeof value==='number'?value:5;
    for(const [j,b] of buds.entries())b.open=j<earned?-100:Infinity;
  }
  function bloom(i) {
    const b=buds[i];
    if(!b || Number.isFinite(b.open))return;
    b.open=s.time;
    earned=i+1;
    if(i===4)solo=s.time;
    c.log({type:'bloom',index:i});
    burst(b.at,gold,i===4?1.26:.73,'arc');
    wave(b.at);
    if(i===1) {
      // The spectators on the bank join in, staggered behind the players.
      const singers=new Set(Object.values(c.members).flat());
      if(!reduced) for(const [j,m] of (life?.arrivals??[]).entries())if(!singers.has(m))
        s.after(.075*(j%9),()=>{if(!c.ended)life.hop(m,{height:.34,seconds:.49});return null;});
    }
  }
  function answer(group,at,counted) {
    const [x,y,z]=at;
    if(c.compose) {
      const i=GROUPS.indexOf(group);
      if(!Number.isFinite(buds[i].open))buds[i].open=s.time;
      buds[i].touch=s.time;
    }
    if(!c.keys)return;
    if(group==='flyers' && counted) {
      glint=s.time;
      c.log({type:'flowerAnswer',id:visitor?.id});
    }
    if(group==='grazers')burst(point.set(x,y-.35,z),[.78,1,.24],.8,'arc');
    if(group==='lizards')burst(point.set(x,y-.24,z),[1,.39,.45],.69,'wood');
    if(group==='frogs')burst(point.set(x,level,z),mint,.78,'splash',.4);
  }
  function touch(ray,pan,quiet=false) {
    for(const [i,b] of bugs.entries())if(b.shown && ray.distanceSqToPoint(b.position)<.68) {
      startle[i]=s.time;
      burst(b.position,mint,.45,'spark');
      if(!quiet)s.sfx('butterfly',{pan});
      return true;
    }
    if(flowers)for(const [i,b] of buds.entries()) {
      if(!Number.isFinite(b.open)||ray.distanceSqToPoint(b.at)>(.55*b.width)**2)continue;
      b.touch=s.time;
      wave(b.at);
      burst(b.at,gold,.78,'arc');
      if(!quiet)s.sfx('starBell',{frequency:2*toneHz(GROUPS[i]),level:.56,pan});
      return true;
    }
    if(reed)for(const {crown} of reed.plants) {
      if(ray.distanceSqToPoint(crown)>.64)continue;
      burst(crown,gold,.57,'arc');
      if(!quiet)s.sfx('grassSwish',{pan});
      if(!c.jam)for(let j=0;j<bugs.length;j++)startle[j]=s.time-.16*j;
      return true;
    }
    return false;
  }
  function updateBugs(t,now,video){
    for(let i=0;i<bugs.length;i++){
      const b=bugs[i];
      if(!video && !c.nightfall && !c.replay && !c.compose && !c.resumeBeat){
        const age=t-startle[i];
        const rise=reduced?0:sin(PI*clamp(age/3,0,1));
        const active=earned>=3;
        const u=(active ? .41 : .006)+rise*1.35;
        const d=b.dance??(b.dance={wings:[0,1]});
        const top=reed?.plants[[3,8,4][i]].crown??perch[i];
        const drift=solo>0 ? ease(t-solo,1.6,5.6):0;
        // Before the concert they rest on the curved seed heads. Release
        // the pose completely when the score takes over their flight.
        d.dx=(top.x-b.at.x+u*cos(now*1.84+i))*(1-drift);
        d.dz=(top.z-b.at.z+u*sin(now*1.56+i))*(1-drift);
        d.dy=(top.y-b.at.y+u*(1.03+.63*sin(now*3.1+i)))*(1-drift)+2*sin(PI*drift);
        d.turn=42*sin(now*1.21+i);
        d.wings[0]=.1+Math.min(.61,u)*sin(now*64+i);
      }
      if(!b.shown || video && video.section?.id!=='dragonflies' && video.section?.id!=='break')continue;
      const p=b.position;
      const intensity=video?.section?.id==='dragonflies' ? .95 : .54;
      lights.add(p.x,p.y+.21,p.z,.47,...mint,intensity);
      const a=b.heading*PI/180;
      for(const side of [-.69,.69])lights.add(p.x-side*sin(a),p.y+.36,p.z+side*cos(a),.18,...gold,intensity);
    }
  }
  function turntable(video) {
    if(disc)disc.visible=!!video;
    if(!video){previous=-Infinity;return;}
    const b=video.setBeat,d=video.beat;
    const run=SCRATCHES.find(([a,z])=>b>=a && b<=z);
    const power=run ? ease(b,run[0],run[0]+.3)*fade(b-run[1]+.35,.35):0;
    if(disc) {
      const spin=.59*d;
      angle=reduced?0:spin+power*.85*cos(TAU*2*d);
      disc.rotation.y=angle;
      disc.position.copy(hub);
      disc.position.y=level-.09+(reduced?0:.043*sin(PI*d)-.061*power);
      disc.scale.set(3.21,2.38,3.21);
      const {x,y,z}=disc.position;
      lights.add(x,y+.425,z,.45+power*.53,...gold,.89);
      rings.ring(x,level+.072,z,1.68+.12*power,.04,...mint,.24+.52*power);
      if(power>0 && !reduced)for(let j=0;j<20;j++){
        const a=angle+j*2.4,r=1.51+(j%5)*.24;
        lights.add(x+cos(a)*r,level+.11+power*(.4+.31*sin(a*3)),z+sin(a)*r,.17,...(j%3?mint:gold),power);
      }
    }
    // Droplets follow the real score on both climbs, never fire twice
    // after a seek or during the rewind.
    if(!reduced && b-previous<1)for(const at of HER_DUCK.drops.slice(0,2))if(previous<at && b>=at) {
      const p=point.set(FAR_POOL.center[0]+SPOT[0],level,FAR_POOL.center[1]+SPOT[1]);
      burst(p,mint,3.85);burst(p,gold,2.17,'splash',.18);wave(p,2);
    }
    previous=b;
  }
  function update(t,now,video){
    if(c.replay && earned!==5)restore(5);
    reed?.update(reduced?1:ease(t-peek,0,.76),now);
    updateBugs(t,now,video);
    turntable(video);
    const keys=c.keys?.players;
    seeds?.(t,keys);
    if(keys){
      const {hit,island}=keys[1];
      const glow=fade(t-hit,.96);
      if(glow>0) {
        const p=island.localToWorld(point.set(-1.35,.76,.5));
        lights.add(p.x,p.y,p.z,.96,...mint,glow);
        rings.ring(p.x,level+.076,p.z,.29+1.35*(1-glow),.061,...mint,glow);
      }
    }
    if(video?.section?.id==='beetles') for(const b of life?.pool?.beetles??[]){
      if(!b.shown)continue;
      const {x,y,z}=b.gather.at;
      const hit=reduced ? .36 : Math.max(b.morphs.kickA??0,b.morphs.kickB??0);
      lights.add(x,y+.06,z,.38+hit*.33,...gold,hit);
    }
    if(visitor) {
      visitor.spark=fade(t-glint,1.09);
      if(visitor.shown && visitor.spark>0){
        const p=visitor.position;
        lights.add(p.x,p.y+.74,p.z,1.05,...gold,visitor.spark);
      }
    }
    if(!flowers)return;
    const d=video?.beat??0, bass=video&&!reduced?pulseAt(d):0;
    const chorus=video && ['groove','drop','redrop','anthem','carnival','lastchorus'].includes(video.section?.id);
    const strength=chorus ? .88 : .38;
    flowers.visible=buds.some(b=>Number.isFinite(b.open));
    if(!flowers.visible)return;
    for(const [i,b] of buds.entries()){
      const {at:p}=b;
      const open=ease(t-b.open,0,1.19);
      const lift=fade(t-b.touch,.87);
      const scale=b.width*(.42+.58*open)*(1+.12*bass+.09*lift);
      const show=Number.isFinite(b.open);
      o.position.copy(p);
      o.position.y=level-.133*scale+.049*bass+.056*lift;
      o.rotation.set(.085*open,i*1.65,.044*sin(now*1.43+i),'YXZ');
      // Keep unearned flowers just under the water, with a non-singular
      // transform for the normal matrix. Composing can open them out of order.
      if(!show)o.position.y=level-1;
      o.scale.setScalar(show?scale:.001);
      o.updateMatrix();
      flowers.setMatrixAt(i,o.matrix);
      morph.morphTargetInfluences[0]=1-open+open*bass*.19;
      flowers.setMorphAt(i,morph);
      if(!show) continue;
      const lum=lift+open*(strength+.21*bass);
      lights.add(p.x,level+.294*scale,p.z,.49*scale,...gold,lum);
      rings.disc(p.x,level+.05,p.z,scale*.66,1,.41,.19,.26*lum);
      if(earned>=3 || c.compose)for(let j=0;j<(reduced?1:4);j++){
        const u=(now*.51+j*.25+i*.42)%1, a=i+u*4+j*2.4;
        lights.add(p.x+.49*cos(a),level+.23+u*(chorus?2.6:1.37),p.z+.49*sin(a),.17,...gold,lum*sin(PI*u));
      }
    }
    flowers.instanceMatrix.needsUpdate=true;
    flowers.morphTexture.needsUpdate=true;
  }
  return {update,touch,bloom,restore,answer,buds,disc,hub,
    peek(){peek=s.time;},
    release(){for(const b of bugs)b.dance=null;},
    scratch(){
      burst(hub,mint,.86);
      if(!reduced && s.time-wing>.72){
        wing=s.time;
        for(const f of life?.pool?.frogs??[])life.hop(f,{height:.45,seconds:.48});
      }
    },
    star(i){buds[i].touch=s.time;burst(buds[i].at,gold,.79,'arc');}
  };
}
