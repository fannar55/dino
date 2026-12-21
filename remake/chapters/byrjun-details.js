// The small stage is lit in the same space as the book. Its moving parts
// stay independent of the static pages and of the miniature in the ending.
import * as T from 'three';
import { MAP_CHAPTERS, storyComplete } from '../engine/book/map-chapters.js';
import { BOOKMARK } from '../engine/book/travel-leaf.js';
import { FRIEND_LIGHTS } from '../engine/book/medallions.js';
import { goldStar } from './gold-star.js';
import { birch } from './birch-leaf.js';
import { grove } from './formali-garden.js';
import { wingGuide } from './formali-props.js';
import { DOOR } from './byrjun-book.js';
import { DOOR_CUE as cue, bookmarkChimes } from './byrjun-score.js';

const { sin, cos, PI, exp } = Math;
const { smoothstep: ease } = T.MathUtils;
const v = (x,y,z) => new T.Vector3(x,y,z);
const bell = (t,a,b,c,d) => ease(t,a,b) - ease(t,c,d);
const colours = FRIEND_LIGHTS.map(c => new T.Color(c).getHex());
const gifts = FRIEND_LIGHTS.map(c => ({ colour: new T.Color(c).convertLinearToSRGB().toArray(), land: 0 }));

// The friends say goodbye in reverse chapter order. Never infer the ending
// from a star count, and never light someone else's vein in a partial save.
export function coverMemory({stars=[], seen=[]}={}) {
  const mask = MAP_CHAPTERS.reduce((m,row,i) =>
    stars.includes(row.star) ? m | (1 << (5-i)) : m, 0);
  return { mask, leaf: !!mask || seen.includes(BOOKMARK), home: storyComplete({stars,seen}) };
}

function place(parent,mesh,x=0,y=0,z=0) {
  parent.add(mesh);
  mesh.position.set(x,y,z);
  return mesh;
}
function prop(parent,source,x,y,z,w,h,d) {
  const mesh=source.clone();
  mesh.scale.multiply(v(w,h,d));
  return place(parent,mesh,x,y,z);
}
function groveWind(parent,source,rows,phase) {
  // Rotate each instance around the planted foot. All trees still share
  // a single draw and don't need a new copy of their GLB per tap.
  const mesh=grove(parent,source,rows);
  const rest=rows.map((_,i)=>{const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m;});
  const tr=new T.Matrix4(), pos=new T.Vector3();
  return (age,k)=>{
    for(let i=0;i<rows.length;i++){
      const bend=.009*sin(phase+i*1.63+age*2.15)+.103*k;
      tr.makeRotationZ(bend).multiply(rest[i]).setPosition(pos.setFromMatrixPosition(rest[i]));
      mesh.setMatrixAt(i,tr);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

function cottage(parent,art,windows) {
  if(!art.raudathak)return null;
  const house=place(parent,new T.Group(),-1.92,.36,-.298);
  house.rotation.y=-.34;
  house.scale.set(1.38,1.38,1.51);
  prop(house,art.raudathak,0,0,0,1,1,1);
  // Match the little dormer in Leynileiðin, in the house's own coordinates.
  const wood=new T.MeshStandardMaterial({color:0x643423});
  const silk=new T.MeshStandardMaterial({color:0xf9b877,roughness:.92});
  const geo=new T.BoxGeometry();
  function box(x,y,z,w,h,d,mat) {
    const mesh=place(house,new T.Mesh(geo,mat),x,y,z);
    mesh.scale.set(w,h,d);
    return mesh;
  }
  box(-.032,.581,.189,.118,.112,.021,wood);
  box(-.032,.581,.202,.101,.096,.008,windows);
  box(-.032,.581,.208,.007,.096,.005,wood);
  box(-.032,.581,.208,.102,.008,.005,wood);
  box(-.032,.524,.203,.14,.012,.038,silk);
  const curtains=[-1,1].map(s=>box(-.032+s*.041,.582,.213,.019,.098,.005,silk));
  return (t,k)=>{
    for(const [i,s] of [-1,1].entries()){
      const edge=curtains[i];
      edge.position.x=-.032+s*(.041-.014*k);
      edge.scale.x=.019+.024*k;
      edge.rotation.z=s*.19*k*sin(t*9);
    }
  };
}

function binding(paper,art,memory) {
  if(art.bokarhorn){
    for(const sign of [-1,1]){
      const corner=prop(paper,art.bokarhorn,sign*3.227,-.354,1.99,-sign*.525,.418,.098);
      corner.rotation.x=-.055;
    }
  }
  let band;
  if(art.bokarband){
    band=prop(paper,art.bokarband,2.38,-.209,2.445,1.42,1.04,.165);
    band.rotation.x=-1.145;
  }
  if(!memory.leaf)return {band};
  const leaf=birch(gifts);
  leaf.gild(memory.home?1:.24,0,memory.mask);
  place(paper,leaf.mesh,2.38,-.012,2.146);
  leaf.mesh.scale.setScalar(.0073);
  leaf.mesh.rotation.x=-1.07;
  leaf.mesh.rotation.z=.075;
  return {band,leaf};
}

function doorway(scene,book,art) {
  const {hinge}=book;
  if(art.stjornudyr)prop(hinge,art.stjornudyr,.45,.006,.054,1.306,1.213,1.03);
  if(art.birkibogi)prop(scene,art.birkibogi,DOOR.x,.276,.353,1.76,1.508,1.28);
  const metal=new T.MeshStandardMaterial({color:0xf1b43e,metalness:.28,roughness:.4});
  const peg=place(hinge,new T.Mesh(new T.SphereGeometry(.037,10,7),metal),.788,.51,.134);
  peg.scale.z=1.38;
  const handle=place(peg,new T.Group(),0,0,.033);
  place(handle,new T.Mesh(new T.TorusGeometry(.051,.011,7,18),metal),0,-.045,0);
  const lamp=place(scene,new T.Group(),DOOR.x+.826,1.26,.621);
  if(art.ljosker){
    const hook=new T.CatmullRomCurve3([v(-.282,-.04,-.23),v(-.16,.093,-.061),v(-.028,.06,-.02),v(0,0,.009)]);
    place(lamp,new T.Mesh(new T.TubeGeometry(hook,12,.017,6),metal));
  }
  const swing=place(lamp,new T.Group());
  if(art.ljosker){
    const glass=prop(swing,art.ljosker,0,-.463,0,.544,.495,.544);
    glass.material.emissiveMap=glass.material.map;
    glass.material.emissive.setHex(0xffbf55);
  }
  return (age,t,lights,reduced)=>{
    const pull=bell(t,cue.star,cue.latch,cue.latch+.022,cue.open+.175);
    const dt=Math.max(0,t-cue.latch);
    const wobble=sin(dt*9)*exp(-1.65*dt);
    handle.rotation.x=reduced?0:-.92*pull;
    if(art.ljosker){
      swing.rotation.z=reduced?0:.039*sin(age*2.7)+.39*wobble;
      const x=lamp.position.x+.29*sin(swing.rotation.z);
      const k=.74+.086*sin(age*4)+.47*pull;
      swing.children[0].material.emissiveIntensity=k;
      lights.glow(x,.98,.79,.78,k,0xffac39);
      lights.glow(x,.98,.794,.31,k+.25,0xffd57b);
    }
    if(t>0 && t<cue.rush){
      for(const sign of [-1,1])for(let i=0;i<30;i++){
        const f=i/29,p=Math.max(0,(f-.47)/.53)*PI/2;
        const x=DOOR.x+sign*(.558*cos(p)+.019*sin(f*19));
        const y=.38+.82*Math.min(1,f/.47)+.486*sin(p);
        const k=bell(t,.08+.65*f,.36+.65*f,cue.open,cue.rush);
        lights.speck(x,y,.556,.063,k,0xffdf71);
        if(i%4===0)lights.glow(x,y,.56,.27,k*.8);
      }
    }
  };
}

const zones = [
  ['hus','Kveikja ljós í húsinu',-1.946,1.02,.37,1.37,1.34],
  ['egill','Veifa Agli',-.881,.957,.78,.62,1.18],
  ['birki','Hrista birkið',-2.805,1.33,-.23,.57,1.37],
  ['greni','Hrista grenitrén',2.623,1.182,.13,.98,1.96],
  ['fidrildi','Fá fiðrildið til að setjast',-.205,1.394,1.03,.582,.75],
  ['band','Snerta bókamerkið',2.38,-.526,2.08,.54,.625],
];

// Project the same world positions used by the artwork. No screen-size
// constants in the DOM, so the controls follow the book after a rotation.
export function coverTargets(camera) {
  return zones.map(([id,label,x,y,z,w,h])=>{
    const a=v(x,y,z).project(camera), b=v(x+w,y+h,z).project(camera);
    return {id,label,x:(1+a.x)/2,y:(1-a.y)/2,width:(b.x-a.x)/2,height:(b.y-a.y)/2};
  });
}

export function details(scene,book,art,progress,reduced) {
  const memory=coverMemory(progress);
  const page=place(scene,new T.Group(),0,.1,0);
  page.rotation.x=.265;
  const lamp=doorway(scene,book,art);
  const curtain=cottage(page,art,book.windows);
  const {band,leaf}=binding(page,art,memory);
  const chimes=bookmarkChimes(memory.mask);
  const pulses=new Float32Array(6);
  const six=memory.home?goldStar():null;
  const stars=six && new T.InstancedMesh(six.geometry,six.material,6);
  const star=new T.Object3D();
  if(stars){
    stars.name='Stjörnurnar sex';
    stars.frustumCulled=false;
    scene.add(stars);
  }
  const birches=art.birki && groveWind(page,art.birki,[
    [-2.58,.32,-.54,1.66,1.74,1.6,1.2],[-1.42,.33,-.91,1.25,1.35,1.18,-.4],[-2.82,.315,-.09,.84,1.1,.94,-1.7]
  ],.9);
  const spruce=art.grenitre && groveWind(page,art.grenitre,[
    [.94,.29,-.72,.94,.98,.94,.27,0x95b5ca],[1.23,.29,-.87,1.15,1.29,1.15,1.5,0xb6ccc5],
    [1.73,.29,-.88,1.19,1.09,1.15,3.8,0x83a6b0],[2.12,.29,-.86,1.44,1.74,1.47,1.7,0xa8c6b8],
    [2.59,.29,-.69,1.52,1.99,1.46,2.3],[2.875,.27,-.38,1.38,1.69,1.36,-.9,0xaad7c3],
    [2.53,.28,-.06,1.18,1.27,1.18,-1.6],[2.79,.325,.322,.882,.928,.82,.6]
  ],.1);
  if(art.sumarblom)grove(page,art.sumarblom,[
    [-2.77,.375,.63,.39,.4,.4,.5],[-1.43,.388,.79,.51,.5,.51,.11],[-1.16,.366,.955,.32,.38,.32,-.65],
    [.575,.405,.736,.47,.47,.47,.42],[2.25,.331,.87,.61,.58,.61,-1.31],[2.47,.36,.57,.45,.4,.45,.7]
  ]);
  // Copy the rig and its material, never reparent or pose the film's butterfly.
  const moth=art.butterfly?.clone(true);
  if(moth){
    const paint=moth.getObjectByName('WingL').material.clone();
    moth.traverse(o=>{if(o.isMesh)o.material=paint;});
  }
  const wing=wingGuide(scene,moth,reduced);
  const hits=new Map();
  const elapsed=(id,time)=>time-(hits.get(id)??-100);
  const warm=new T.Color(memory.home?0xffef99:0xd08b4d);
  const lit=new T.Color(0xfff9d1);
  const lampX=art.raudathak?-2.082:-1.73;
  const lampY=art.raudathak?1.155:1.02;
  const tip=v();
  const downstairs=art.raudathak && memory.home;
  function tap(id,seconds){
    if(elapsed(id,seconds)<(id==='band' ? .92 : .38))return false;
    hits.set(id,seconds);
    return true;
  }
  function draw(seconds,t,lights){
    const age=reduced?0:seconds;
    const farewell=1-ease(t,0,.57);
    const waveAt=elapsed('egill',seconds);
    const wave=reduced?0:bell(waveAt,0,.25,1.08,1.54)*farewell;
    const visit=elapsed('fidrildi',seconds);
    const hover=age%9.6;
    // Even an immediate start gives the butterfly a moment to meet the
    // outstretched hand before the flight to the door on the first bell.
    const rest=reduced?0:Math.max(bell(hover,5.63,6.69,7.77,8.94),
      bell(visit,0,.52,1.63,2.22),bell(t,0,.18,.35,.82))*(1-wave);
    const houseAt=elapsed('hus',seconds);
    const glow=bell(houseAt,0,.19,1.04,1.91);
    book.windows.color.copy(warm).lerp(lit,glow);
    curtain?.(houseAt,reduced?0:glow*farewell);
    lights.glow(lampX,lampY,.53,.58+.56*glow,(memory.home ? .68 : .28)+.092*sin(age*2)+glow*.74,0xffba44);
    if(downstairs){
      lights.glow(-1.85,.828,.482,.48,.94,0xffbc53);
      lights.glow(-1.4,.849,.238,.43,.88,0xffce70);
    }
    const tree=(id,wind,x,y)=>{
      const dt=elapsed(id,seconds);
      const hit=bell(dt,0,.09,.19,1.3);
      if(wind&&!reduced)wind(age,hit*farewell*sin(dt*12));
      if(hit)lights.glow(x,y,.46,1.09,.65*hit,0xffef8c);
      if(!reduced && dt<1.53)for(let i=0;i<11;i++){
        const u=(dt-.026*i)/1.2;
        if(u<=0||u>=1)continue;
        lights.speck(x+.34*sin(i*2.37+u*3)+.19*u,y+.21*cos(i)-.93*u*u,.46,
          .045+.026*sin(i+u*9),sin(PI*u)*farewell,i%2?0xa9d562:0xffdd66);
      }
    };
    tree('birki',birches,-2.61,1.67);
    tree('greni',spruce,2.58,1.58);
    lamp(age,t,lights,reduced);
    const touch=elapsed('band',seconds);
    const flash=bell(touch,0,.22,.52,1.35)*farewell;
    const sway=reduced?0:flash*sin(touch*7);
    if(band)band.rotation.z=.066*sway;
    if(leaf){
      leaf.mesh.rotation.z=.075+.15*sway;
      leaf.mesh.updateWorldMatrix(true,false);
      for(const {index:i,at} of chimes){
        const ping=bell(touch-at,0,.07,.124,.39)*farewell;
        pulses[i]=ping;
        tip.copy(leaf.tips[i]).applyMatrix4(leaf.mesh.matrixWorld);
        lights.glow(tip.x,tip.y,tip.z+.029,.063+.18*ping,.81,colours[i]);
        if(ping&&!reduced)lights.speck(tip.x,tip.y+.03+.38*(touch-at),tip.z+.19,.05,ping,colours[i]);
      }
    }
    lights.glow(2.38,-.524,2.17,.71,.88*flash+(memory.home ? .23 : 0),0xffd352);
    if(stars){
      stars.visible=!!farewell;
      for(let i=0;i<6 && farewell;i++){
        const x=(i-2.5)*.67,y=2.204+.191*cos(x*1.27)+.033*sin(i+age*1.82);
        const friend=5-i, ping=pulses[friend];
        star.position.set(x,y+(reduced?0:.09*ping),.38);
        star.rotation.z=.10*sin(i+age*1.47);
        star.scale.setScalar((.117+.011*cos(age*2.2+i)+(reduced?0:.036*ping))*farewell);
        star.updateMatrix();
        stars.setMatrixAt(i,star.matrix);
        lights.glow(x,y,.34,.65+.43*ping,.82*farewell,colours[friend]);
      }
      stars.instanceMatrix.needsUpdate=true;
    }
    if(waveAt<1.46)lights.star(-.73,1.52,.98,.149,bell(waveAt,0,.21,.53,1.42)*farewell);
    return {wave,waveTime:waveAt,rest,flutter:bell(visit,0,.15,.46,1)};
  }
  return {tap,draw,wing,chimes};
}
