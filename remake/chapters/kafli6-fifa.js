// A single seed crosses the chapter on story time. No extra tap, timer or
// save flag: each checkpoint can pick up the visual thread independently.
import * as T from 'three';
import { POINTS, onBone } from './kafli1.js';
import { littleSeed, removeArt } from './kafli4-breeze.js';
import { painted } from './kafli5-art.js';
import { WADE } from './kafli5-pool.js';
import { FAR_POOL } from './kafli4-route.js';
import { COLOURS } from './kafli6-score.js';
import { FORD } from './kafli6-route.js';

const {sin,cos,PI}=Math, ease=T.MathUtils.smoothstep, V=T.Vector3;
const white=[1,.94,.71], gold=[1,.66,.23];
const water=FAR_POOL.level;

const blossom=()=>new T.MeshStandardMaterial({
  vertexColors:true,side:T.DoubleSide,roughness:.7,emissive:0x502e34,
});
function cottonSeed(){
  const seed=littleSeed();
  seed.name='Fífufræ';
  seed.visible=false;
  seed.material.fog=false;
  return seed;
}
/** The seed and the flowers' farewell below, for the chapter's stand-ins (engine/stand-ins.js). */
export const cottonKinds=()=>[cottonSeed(),[blossom(),{crowd:true,tinted:true}]];

function songFlowers(world,root) {
  const geo=painted(world,'songblom',world.q?.name==='low'?2:1,[1.55,1.51,1.6]);
  if(!geo)return;
  const f=new T.InstancedMesh(geo,blossom(),5);
  f.name='Kveðja söngblómanna';
  const drift=[[-950.8,65.3],[-952.6,64.8],[-954.3,64.1],[-956.55,63.45],[WADE.at[0]+2.09,WADE.at[1]+1.08]];
  const o=new T.Object3D();
  const pulse=drift.map(()=>-Infinity);
  for(const [i,tint] of [0xffcd99,0xff9ac6,0xd3aaff,0xffad86,0xfff0bc].entries())f.setColorAt(i,new T.Color(tint));
  root.add(f);
  return {
    note(i,t){
      pulse[i]=t;
      const [x,z]=drift[i];
      world.forest?.rippleAt?.(x,z,.67);
    },
    update(t,light,reduced){
      for(const [i,[x,z]] of drift.entries()){
        const glow=1-ease(t-pulse[i],0,.87);
        const scale=(i===4?2.36:1.55)*(reduced?1:1+.16*glow);
        o.position.set(x,water-.133*scale+.02+(reduced?0:.07*glow),z);
        o.rotation.set(.085,i*1.65,reduced?0:.044*sin(t*1.4+i));
        o.scale.setScalar(scale);
        o.updateMatrix();
        f.setMatrixAt(i,o.matrix);
        if(glow>0) light.add(x,water+.32,z,2.4,...COLOURS[i],glow*.94);
      }
      f.instanceMatrix.needsUpdate=true;
    },
  };
}

export function cottonStory(c,light,burst){
  const {world,s,reduced,mosi}=c;
  const seed=cottonSeed();
  world.scene.add(seed);
  const horn=onBone(mosi.raw,...POINTS.mosiHorn), nose=onBone(mosi.raw,...POINTS.mosiNose);
  const p=seed.position, start=new V(), end=new V(), v=new V();
  let pond,flowers,visitor,origScale;
  let stage='',from=0,launch,blink=false,dip=false,departed=false,whisperAt=-Infinity;
  function change(name){
    stage=name;
    from=s.time;
    c.log({type:'seed',name});
  }
  function stopVisitor(){
    if(!visitor)return;
    visitor.dance=null;
    visitor.scale=origScale;
    visitor=null;
  }
  function visit(at,t,fly,heading,scale){
    if(!visitor?.gather)return;
    const home=visitor.gather.at;
    visitor.scale=origScale*scale;
    visitor.dance={
      dx:at.x-home.x,dy:at.y-home.y,dz:at.z-home.z,turn:heading-visitor.gather.heading,
      pitch:fly*.09,roll:fly*.17*sin(5*t),clips:[['flap',t*2.7,fly],['perch',t*.81,1-fly]],
    };
  }
  function flyIn(t){
    const u=ease(t,0,1.22),out=ease(t,2.92,4.35);
    horn(v);
    v.x+=.025;
    v.y-=.036;
    if(!reduced){
      v.x-=1.77*(1-u)+3.6*out;
      v.y+=1.17*(1-u)+2.4*out+.31*sin(u*PI);
      v.z+=1.87*(1-u)+1.2*out;
    }
    visit(v,t,reduced?0:1-u+out,104+90*out,.48*(1-out*.96));
    if(t>4.35) {stopVisitor();stage='';}
  }
  function fromBank(t) {
    // At the last landing the little flyer brushes the tallest cotton head.
    const tip=c.land?.tuft;
    if(!launch){
      const x=FORD.to[0]-3.45,z=FORD.to[1]+3.82;
      launch=tip?.tip?.clone()??new V(x,world.heightAt(x,z)+1.3,z);
    }
    if(!dip && tip?.tip)launch.copy(tip.tip);
    const a=ease(t,0,1.47),b=ease(t,1.48,3.8);
    if(visitor){
      v.copy(launch);
      v.x-=.24+3.3*(1-a)+b*2.3;
      v.z-=.28+4*(1-a)+b*6;
      v.y+=-.17+1.92*(1-a)+b*5+.31*sin(PI*a);
      visit(v,t,reduced?0:1,68+165*b,.65*(1-.98*b));
      if(t>=3.8)stopVisitor();
    }
    if(t<1.46) return;
    if(!dip){
      dip=true;
      if(tip)tip.hit=s.time;
      burst(launch,white,.49,'seed',.96);
      s.sfx('fifa',{pan:-.22});
    }
    const u=ease(t,1.46,4.49);
    horn(end);
    p.lerpVectors(launch,end,u);
    p.y+=1.05*sin(PI*u);
    p.x-=.86*sin(PI*u);
    p.z+=.57*sin(PI*2*u);
    if(u>=1)change('horn');
  }
  function draw(t,scale,fade=1) {
    if(fade<=.002)return;
    seed.visible=true;
    seed.scale.setScalar(scale*fade);
    seed.rotation.set(.24,reduced?0:t*1.6,-.38+(reduced?0:.29*sin(t*3)));
    light.add(p.x,p.y+.13*scale,p.z,.47*scale,...gold,.52*fade);
    if(!reduced && stage!=='nose' && stage!=='horn'){
      for(let j=0;j<4;j++)light.add(p.x+.09*cos(j+t),p.y-.06*j,p.z+.09*sin(j+t),.061,...white,.6*fade);
    }
  }
  function update(t){
    seed.visible=false;
    const a=t-from;
    if(c.scene===1 && !pond){
      pond=new T.Group();
      world.scene.add(pond);
      flowers=songFlowers(world,pond);
      visitor=world.forest?.life?.pool?.visitor;
      origScale=visitor?.scale;
    }else if(c.scene!==1 && pond){
      removeArt(pond);
      pond=flowers=null;
      stopVisitor();
    }
    flowers?.update(t,light,reduced);
    if(stage==='visitor')flyIn(a);
    if(stage==='bank' && world.location==='ardalur'){
      fromBank(a);
      if(a>=1.46)draw(t,1.63,ease(a,1.46,1.72));
    }else if(stage==='horn'){
      horn(p);
      draw(t,1.59);
    }else if(stage==='wind'){
      horn(p);
      const u=ease(a,0,4.25);
      p.x+=1.85*sin(PI*u);
      p.z-=6.4*u;
      p.y+=2.95*u+.39*sin(PI*u*3);
      draw(t,1.87,1-ease(a,3.3,4.25));
      if(a>4.25)stage='';
    }else if(stage==='mist'&&a<2.95){
      // A brief flash between prints, above the toe marks, never on a target.
      p.copy(start);
      p.x+=a*1.13;
      p.y+=1.51+.27*sin(a*3)+.21*a;
      p.z+=a*.32-1.42;
      draw(t,1.87,ease(a,0,.54)*(1-ease(a,1.87,2.95)));
    }else if(stage==='nose'){
      p.copy(c.her.points().snout);
      p.y+=.19;
      // One seed lifts and settles on the moving nose again. Keep the
      // original tickle clock so it can still fly away in the sneeze.
      const u=ease(t-whisperAt,0,1.58), hover=sin(PI*u);
      p.y+=hover*(reduced ? .14 : .74);
      if(!reduced){
        const drift=1-ease(a,0,2.43);
        p.y+=drift*1.63;
        p.addScaledVector(v.set(-1,0,0).applyQuaternion(world.camera.quaternion),drift*2.22+.35*sin(2*PI*u)*hover);
      }
      draw(t,1.28+.32*hover,ease(a,0,.35));
    }else if(stage==='sneeze' && a<1.34){
      const u=ease(a,0,1.34);
      p.copy(start);
      p.y+=3.8*u;
      p.addScaledVector(v.set(-1,0,0).applyQuaternion(world.camera.quaternion),1.85*u);
      draw(t,1.36,1-u);
    }else if(stage==='summit'){
      nose(p);
      const u=1-ease(a,0,3.18), up=ease(a,5.08,6.32);
      p.y+=.12+3.18*u+2.6*up;
      p.x+=1.6*u-.94*up;
      p.z-=u*2.32+up*2.4;
      if(!reduced)p.x+=sin(u*9)*.58;
      draw(t,2.07,ease(a,0,.63)*(1-up));
      if(a>=3.44&&!blink){
        blink=true;
        mosi.closeEyes(.86,{duration:.22});
        s.sfx('holdSneeze',{pan:-.22});
      }
      if(a>=4.95&&!departed){
        departed=true;
        mosi.openEyes();
        c.egill.blink();
        burst(p,white,.47,'seed',.72);
      }
      if(a>6.36)stage='';
    }
  }
  return {
    update,
    note(i){flowers?.note(i,s.time);},
    visit(){change('visitor');},
    bank(){
      visitor=world.forest?.life?.pool?.visitor;
      origScale=visitor?.scale;
      launch=null;
      change('bank');
    },
    ride(){stopVisitor();if(stage!=='horn')change('horn');},
    release(){change('wind');s.sfx('fifa',{pan:.2});},
    glance(point){start.copy(point);change('mist');},
    tickle(){change('nose');},
    whisper(){if(stage==='nose')whisperAt=s.time;},
    sneeze(){start.copy(p);change('sneeze');},
    summit(){change('summit');},
    dispose(){
      stopVisitor();
      if(blink&&!departed)mosi.openEyes();
      if(pond)removeArt(pond);
      removeArt(seed);
    },
  };
}
