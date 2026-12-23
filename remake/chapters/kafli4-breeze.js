// The same little gold-tipped seed falls in the calm, catches on Mosi's nose
// and finds Egill above the falls. All animation follows scene time, including pause.
import * as T from 'three';
import { createFirstStar, firstStar } from './kafli1-star.js';
import { cue } from './kafli3-play.js';
import { leafPuff, WIND } from './kafli4-wind.js';

const V = T.Vector3, TAU = 2*Math.PI;
const { sin, cos, exp } = Math, { smoothstep: ease } = T.MathUtils;
const basic = (color, opacity=1) => new T.MeshBasicMaterial({
  color, opacity, transparent:true, depthWrite:false, side:T.DoubleSide, toneMapped:false, fog:false,
});
const seedling = () => new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
const flake = () => new T.MeshBasicMaterial({
  vertexColors:false, toneMapped:false, transparent:true, depthWrite:false, fog:false,
});
/** The seed and Egill's wind below, for the chapter's stand-ins (engine/stand-ins.js). */
export const breezeKinds = () => [[seedling()],[basic(0xffe57a)],[flake(),{crowd:true,tinted:true}]];
export function removeArt(group) {
  group.removeFromParent();
  const resources = new Set();
  group.traverse(o => {
    if(o.isInstancedMesh) o.dispose();
    if(o.geometry) resources.add(o.geometry);
    if(o.material) resources.add(o.material);
  });
  for (const resource of resources) resource.dispose();
}

export function littleSeed() {
  const root = new T.Group();
  root.name = 'Fræið úr hvíta trénu';
  const core = new T.Mesh(new T.IcosahedronGeometry(.038,1),basic(0xffbf32));
  core.scale.y=1.6;
  root.add(core);
  const gold = basic(0xffdf7c), ivory = basic(0xfff9d6,.97);
  const vein = new T.CylinderGeometry(.004,.006,.12,5);
  const plume = new T.OctahedronGeometry(1);
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    const tuft=new T.Group();
    tuft.rotation.y=a;
    const shaft=new T.Mesh(vein,gold);
    shaft.position.set(.03,.091,0);
    shaft.rotation.z=-.51;
    const wing = new T.Mesh(plume,ivory);
    wing.position.set(.081,.16,0);
    wing.rotation.z=-.91;
    wing.scale.set(.026,.073,.02);
    tuft.add(wing,shaft);
    root.add(tuft);
  }
  // These parts never move relative to one another.
  root.updateMatrixWorld(true);
  const pos=[], colours=[], v=new V();
  for(const item of [core,...root.children.slice(1).flatMap(o=>o.children)]){
    const g=item.geometry;
    for(let i=0;i<(g.index?.count??g.attributes.position.count);i++){
      v.fromBufferAttribute(g.attributes.position,g.index ? g.index.getX(i) : i).applyMatrix4(item.matrixWorld);
      pos.push(v.x,v.y,v.z);
      colours.push(...item.material.color.toArray());
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  removeArt(root);
  const mesh=new T.Mesh(geo,seedling());
  mesh.name=root.name;
  return mesh;
}

function flakes(n, gold=false) {
  const parts=new T.InstancedMesh(new T.OctahedronGeometry(1),flake(),n);
  const colours=(gold?[0xffeb7c,0xffbd23,0xfffece,0xffda49]:[0xffed96,0xfffcd3,0xf5b94c,0xc0e457,0x88b13f]).map(h=>new T.Color(h));
  for(let i=0;i<n;i++)parts.setColorAt(i,colours[i%colours.length]);
  parts.frustumCulled=false;
  parts.renderOrder=8;
  return parts;
}
const item=new T.Object3D();
function lay(parts,i,v,r,angle,wide=.47){
  item.position.copy(v);
  item.rotation.set(angle*.65,angle,angle*1.6);
  item.scale.set(r*wide,r*.28,r);
  item.updateMatrix();
  parts.setMatrixAt(i,item.matrix);
}

// A thin tapered translucent ribbon. Samples have a small thickness in Y;
// no post-processing, no per-frame geometry allocations.
function streamer(root, colour, opacity, width, n=58) {
  const geo=new T.BufferGeometry(),indices=[];
  const data=new T.BufferAttribute(new Float32Array((n+1)*6),3);
  data.setUsage(T.DynamicDrawUsage);
  for(let j=0;j<n;j++){
    const i=2*j;indices.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  geo.setAttribute('position',data);geo.setIndex(indices);
  const mat=basic(colour,opacity);
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false; mesh.renderOrder=7;
  root.add(mesh);
  const v=new V();
  return (amount, sample)=>{
    mesh.visible=amount>.001;
    if(!mesh.visible)return;
    mat.opacity=opacity*amount;
    for(let j=0;j<=n;j++){
      const u=j/n;
      sample(u,v);
      const r=sin(Math.PI*u)*width;
      data.setXYZ(j*2,v.x,v.y-r,v.z);
      data.setXYZ(j*2+1,v.x,v.y+r,v.z);
    }
    data.needsUpdate=true;
  };
}

export function breeze(c) {
  const {world,s,perch,mosi,reduced}=c;
  const root=new T.Group(), seed=littleSeed(), parts=flakes(world.q?.name==='low'?60:114);
  const streams=[streamer(root,0xffe57a,.68,.054),streamer(root,0xffffda,.69,.048),streamer(root,0xffcc48,.56,.11)];
  const p=new V(), nose=new V(), top=perch.top, head=mosi.raw.model.getObjectByName('Head');
  const offsets=new V(-.267,.64,.208);
  const spine=c.flugedla.raw.model.getObjectByName('Spine');
  root.name='Vindurinn hans Egils';
  root.add(seed,parts);world.scene.add(root);
  const start=s.time, air=c.world.wind?.uniforms?.uWindStrength;
  const fromSeed=new V(), drift=new V();
  let flight=null, last=-Infinity, sneeze=null, puffed=false, released=false;
  const tail=Array.from({length:44},()=>top.clone());
  let cursor=0, sampled=-Infinity;
  function blow(by,progress,n) {
    last=s.time;
    if(sneeze===null && progress>=.33) {
      sneeze=s.time;
      fromSeed.copy(seed.position);
    }
    if(by==='up'||by==='tap')s.sfx('windStroke',{index:Math.max(0,Math.ceil(progress*6)-1),pan:.28*sin(n*2.7)});
  }
  function update(){
    const t=s.time-start, wind=c.wind, power=(wind?.filled??0)/WIND.fill;
    const big=wind?.bigAt==null?-1:s.time-wind.bigAt;
    const a=flight===null?-1:s.time-flight;
    const impulse=exp(-Math.max(0,s.time-last)*1.84);
    const strength=(.25+power*.69+impulse*.29)*(a<0?1:1-ease(a,.18,2.1));
    const rate=reduced?.28:1;
    const dt=sneeze===null?-1:s.time-sneeze;
    if(head)head.localToWorld(nose.copy(offsets));
    else mosi.raw.headPosition(nose);
    seed.visible=dt<2.32 && a<0;
    seed.scale.setScalar(1.54);
    if(dt<0) {
      drift.set(top.x-1.4,top.y+.76,top.z-.8);
      const fall=ease(t,0,13);
      seed.position.copy(drift).lerp(nose,fall*.77);
      seed.position.x+=rate*.52*sin(1.22*t);
      seed.position.y+=rate*.22*cos(.94*t);
      seed.position.z+=rate*.59*sin(.81*t);
    } else {
      const travel=ease(dt,0,.68);
      seed.position.copy(fromSeed).lerp(nose,travel);
      seed.position.y+=.09*travel+.28*sin(Math.PI*travel);
      if(dt>.85 && !puffed) {
        puffed=true; s.sfx('seedSneeze');
        mosi.raw.blink?.();
        mosi.raw.setOverlay?.((_,pose)=>{
          const u=s.time-sneeze-1.11;
          pose.pitchHead(rate*(6*exp(-((u+.105)**2)/.022)-11*exp(-(u*u)/.018)+4*exp(-((u-.22)**2)/.025)));
        });
      }
      if(dt>1.17&&!released) {
        released=true;
        leafPuff(world,nose,{way:[4,3,1.5],share:.64,seed:'Mosi hnerrar'});
        mosi.raw.setOverlay?.(null);
      }
      const lift=ease(dt,1.17,2.32);
      seed.position.addScaledVector(p.set(2.44,4.52,.62),lift);
      seed.scale.multiplyScalar(1-lift);
    }
    seed.rotation.set(.22*sin(t*3),rate*t*2,.24*cos(1.7*t));
    if(!wind){parts.visible=false;for(const line of streams)line(0);return;}
    parts.visible=power>0 && a<12.5;
    if(a>=0 && s.time-sampled>=1/32) {
      sampled=s.time;
      cursor=(cursor+1)%tail.length;
      if (spine) spine.getWorldPosition(tail[cursor]);
      else c.flugedla.raw.centre(tail[cursor]);
    }
    function curl(u,i,v) {
      const theta=rate*t*1.83 + i*2.094 + u*TAU*(.7+power*1.4);
      const h=power*8.3+2+Math.min(1,Math.max(0,big))*2;
      const r=(1-u*.68)*(1.12+power*2.2+impulse*1.25);
      v.set(top.x-8*(1-u)**2+r*cos(theta), .29+u*h, top.z-5.7*(1-u)**2+r*sin(theta));
      if(a>=0) {
        v.lerp(tail[(cursor+tail.length-Math.floor((1-u)*42))%tail.length],ease(a,0,1.39));
        v.y+=.33*sin(theta)*trail*(1-u);
        v.x+=.51*cos(theta)*trail*(1-u);
      }
    }
    const trail=a<0?0:ease(a,.1,1.2)*(1-ease(a,10.7,12.5));
    const show=reduced?0:Math.min(1,power*(strength+trail));
    streams.forEach((line,i)=>line(show*(i===0?1:1-trail*.15),(u,v)=>curl(u,i,v)));
    for(let i=0;i<parts.count;i++){
      const u=(i*.618034+rate*t*(.14+i%3*.037))%1;
      curl(u,i%3,p);
      p.x+=.34*sin(i*7.31+t); p.y+=.22*cos(i*4.4-t);
      p.z+=.38*sin(i*2.31-t*.6);
      if(a<0 && i%4===0){
        const d=1.7+((s.time-last+i*.18)*6)%9;
        p.set(d*cos(i*5.7),.24+impulse*(.35+.68*sin(i)**2),d*sin(i*5.7));
      }
      lay(parts,i,p,(.071+.05*(i%3))*sin(Math.PI*u)*(a<0?power:trail)*rate,i+t*2.3*rate);
    }
    parts.instanceMatrix.needsUpdate=true;
  }
  const task=s.after(0,function*(){for(;;){update();yield;}});
  return {
    blow,
    lift() { flight=s.time; s.sfx('wingbeat'); if(air)air.value=1.54; },
    dispose() { task.cancel?.();mosi.raw.setOverlay?.(null);removeArt(root); },
  };
}

export function windStar(c) {
  const {world,s,reduced}=c;
  const star=firstStar(c);
  return {
    ...star, idle:16, radius:1.76,
    create({from}) {
      const root=new T.Group(), point=from.clone(), center=from.clone(), bursts=flakes(125,true);
      const camera=world.camera;
      const gem=createFirstStar({from,camera,reduced});
      const guide=cue(c,'Snertu stjörnuna');
      const rim=new T.Mesh(new T.RingGeometry(.98,1,80),basic(0xfff7cb,.96));
      const seed=littleSeed(),p=new V();
      const anchors=Array.from({length:10},(_,i)=>{
        const angle=i*Math.PI/5;
        return new V(-sin(angle),cos(angle),0).multiplyScalar(i%2?.69:1.56);
      });
      const lines=[streamer(root,0xffed97,.91,.043),streamer(root,0xfff6c3,.84,.026)];
      root.name='Vindstjarnan';root.add(gem.object,bursts,rim,seed);
      rim.visible=gem.object.visible=false;
      const force=world.wind?.uniforms?.uWindStrength;
      const base=force?.value;
      function draw(age, reveal=-1){
        const t=reduced?0:age, k=reveal<0?0:ease(reveal,0,1.1);
        const meet=reduced?1:ease(age,0,1.19);
        const q=camera.quaternion;
        seed.position.copy(center);seed.rotation.y=t;seed.scale.setScalar((1-k)*2);
        rim.quaternion.copy(q);rim.position.copy(center);
        rim.visible=reveal>=0&&!reduced;
        rim.material.opacity=.87*(1-ease(reveal,.22,1.28));
        rim.scale.setScalar(1.4+5.25*ease(reveal,.05,1.45));
        lines.forEach((line,i)=>line(reduced?0:(1-ease(reveal,.3,1.6))*(.7+.3*sin(t*2)),(u,v)=>{
          const a=t*2.4+i*Math.PI+u*5.51;
          const r=1.91+.29*sin(t+u*5)+k*3;
          v.set(cos(a)*r,sin(a)*.5*r+u-.44,sin(a)*r).applyQuaternion(q).add(center);
        }));
        for(let i=0;i<bursts.count;i++){
          const a=(i*.08)%10, j=Math.floor(a);
          const spin=t*1.7+i*2.4;
          p.lerpVectors(anchors[j],anchors[(j+1)%10],a-j);
          const radius=(1-meet)*4 + k*(2+i%8*.5);
          p.x+=cos(spin)*(.055+radius);
          p.y+=sin(spin)*(.055+radius)-(1-meet)*3;
          p.z=sin(i*1.3)*(.08+radius);
          p.applyQuaternion(q).add(center);
          lay(bursts,i,p,(.061+.041*(1+sin(t*3.1+i)))*(1-ease(reveal,.44,1.56)),i+t*1.8,.72);
        }
        bursts.instanceMatrix.needsUpdate=true;
        if(reveal>=0){
          gem.object.visible=true;
          gem.at(reveal);
          gem.object.position.copy(center).lerp(camera.position,reduced?0:k*.18);
          gem.object.scale.multiplyScalar(1.54);
          point.copy(gem.object.position);
          if(force && !reduced) force.value=base+2.35*sin(Math.PI*ease(reveal,0,1.7));
        }
      }
      c.star={point,root};
      s.sfx('littleLight');
      let last=0;
      return {
        object:root,point,
        at(age){last=age;draw(age);if(age>2.65)guide?.track(point,age);},
        *reveal(){
          guide?.remove();
          s.sfx('windStar');
          c.flugedla.raw.blink?.();
          const start=s.time;
          for(;;){
            const age=s.time-start;
            draw(last+age,age);
            if(age>=(reduced?1.38:2.17))break;
            yield;
          }
        },
        dispose(){
          if(force)force.value=base;
          guide?.remove();
          removeArt(root);
          c.star=null;
        },
      };
    },
  };
}
