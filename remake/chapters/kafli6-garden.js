// The last trees grow out of the wind. Thin the plants at the cloud line.
// All placements use metres in the chapter's current location.
import * as T from 'three';
import { ARDALUR_KEEP, ARDALUR_VIEWS, FORD, ROUTE, SLOPE } from './kafli6-route.js';
import { painted } from './kafli5-art.js';
import { removeArt } from './kafli4-breeze.js';

const { sin, cos, PI } = Math;
const V = T.Vector3, ease = T.MathUtils.smoothstep;
const crossing = ARDALUR_VIEWS.find(v => v.shot === 'ford_across');

// Check the *new* planting against the camera as well as against the
// places reserved by the valley. Include the crown, not just its trunk.
export function blocksCrossing(x,z) {
  if (ARDALUR_KEEP.some(p => Math.hypot(x-p.x,z-p.z)<p.r+1.6)) return true;
  const [a,,b] = crossing.position;
  return crossing.looks.some(([u,,v]) => {
    const dx=u-a, dz=v-b;
    const k=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    return Math.hypot(x-a-dx*k,z-b-dz*k)<3.45;
  });
}

const colours = {
  fjallabirki:[1.14,1.31,1.04], lambagras:[1.56,1.14,1.29], fifa:[1.22,1.29,1.18],
  skard:[.78,.93,1.04], studlar:[.65,.84,1.34], fossbrun:[.88,1.02,1.26],
};

// The river and the falls are visible from opposite sides. Use one short
// strip of the fourth chapter's basalt on each wall only for the aerial.
const growth=emissive=>new T.MeshStandardMaterial({vertexColors:true,roughness:.87,emissive});
/** The plants of the slope and the pass below, for the chapter's stand-ins (engine/stand-ins.js). */
export const gardenKinds=()=>[[growth(0x151326),{crowd:true}]];

function gorge(world,plant) {
  const falls=world.forest?.route?.falls;
  if(!falls || !world.forestModels.has('studlar')) return;
  const {river}=ROUTE;
  for(const side of [-1,1]) for(let i=side<0 ? 0 : 2;i<(side<0?14:7);i++){
    // The plunge pool first widens and then narrows sharply downstream.
    // Follow the bank to keep the columns out in front of the canyon wall.
    const bank=river.at(river.falls-7.9-i*6.9);
    const x=bank.x, z=bank.z+side*(bank.half+(side<0?1.52:3.58)+.76*cos(i+.43*side));
    const h=falls.top-falls.base+cos(i*1.67)*2.1-(side<0?.39:1.42)*i;
    const yaw=.27*sin(i)+PI*(side<0);
    plant('studlar',x,z,16.3,h+3,9.3,yaw,2,bank.level-3);
    if(i%2===0 && world.forestModels.has('fossbrun'))
      plant('fossbrun',x-1,z+side*2,16,6.1,10,yaw,2,bank.level+h-4.9);
  }
}

export function paintedLand(c) {
  const {world}=c, models=world.forestModels;
  if (!['fifa','lambagras','fjallabirki','skard'].every(id=>models?.has(id)))return null;
  const root=new T.Group(), batches=new Map(), touches=[];
  const low=world.q?.name==='low', place=world.location;
  const river=place==='ardalur', hill=place==='hlid', sky=place==='sky';
  const scratch=new T.Object3D(), rot=new T.Matrix4(), matrix=new T.Matrix4();
  root.name='Fjallablóm og stuðlaberg';
  let seed=5011;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  function plant(id,x,z,w,h,d,yaw,lod,base=world.heightAt(x,z)-.06) {
    const key=id+lod;
    if(!batches.has(key)) batches.set(key,{id,lod,items:[]});
    const {size,floor}=models.get(id)[lod];
    scratch.scale.set(w/size.x,h/size.y,d/size.z);
    scratch.position.set(x,base-floor*scratch.scale.y,z);
    scratch.rotation.set(0,yaw,0);
    scratch.updateMatrix();
    const tree=id==='fjallabirki',rock=id==='skard'||id==='studlar'||id==='fossbrun';
    const item={id,tree,rock,base,size:w*.45,matrix:scratch.matrix.clone(),
      p:new V(x,base+h*(tree?.68:.58),z),hit:-Infinity};
    if(id==='fifa' && lod===0){
      const positions=models.get(id)[lod].x;
      let tip=1;
      for(let j=4;j<positions.length;j+=3)if(positions[j]>positions[tip])tip=j;
      item.localTip=new V().fromArray(positions,tip-1);
      item.tip=item.localTip.clone().applyMatrix4(item.matrix);
    }
    batches.get(key).items.push(item);
    if(!rock || (id==='skard' && w<18))touches.push(item);
    return item;
  }
  function flower(x,z,scale,cotton,hero=false) {
    const size=scale*(.86+.32*random());
    const height=size*(cotton?1.06:.44);
    const lod=hero?0:low||sky?2:1;
    const angle=hero?-.81:random()*PI*2;
    return plant(cotton?'fifa':'lambagras',x,z,size*(cotton?.66:1.41),height,
      size*(cotton?.61:1.25),angle,lod,world.heightAt(x,z)-height*.16);
  }
  function tree(x,z,height) {
    plant('fjallabirki',x,z,height*1.17,height,height*.64,river?random()-.5:1.37+random()*.34,
      low?2:1,world.heightAt(x,z)-.26);
  }
  let tuft;
  if(river){
    for(let i=0;i<34;i++){
      const [x,z]=i%2 ? FORD.from : FORD.to;
      const a=x+random()*25-12, b=z+(i%2?-1:1)*(3+random()*3);
      if(i%7===0 && i%2 && !blocksCrossing(a,b))tree(a,b,3.8+random()*.96);
      else if(!ARDALUR_KEEP.some(p=>Math.hypot(a-p.x,b-p.z)<p.r))flower(a,b,1.14,i%3===0);
    }
    tuft=flower(FORD.to[0]-3.45,FORD.to[1]+3.82,1.67,true,true);
    gorge(world,plant);
  } else if(hill){
    for(let i=0;i<54;i++){
      const z=119+random()*47, up=ease(160-z,0,40);
      const x=SLOPE.from.at[0]+(160-z)*.16;
      const left=i%4!==0;
      const px=x+(left?-1:1)*(3+random()*(left?4:1.5));
      if(left && i%7===1 && up<.87) tree(px,z,4.35-1.65*up);
      else flower(px,z,1.26-.44*up,i%3===0);
    }
    for(let i=0;i<15;i++){
      const x=-2405+random()*4, z=110+i*4.6;
      const h=3+random()*6;
      plant('skard',x,z,6+random()*6,h,5.5,1.16+random()*.79,low?2:1,world.heightAt(x,z)-h*.26);
    }
    // The high ground north of the bend hides the seam between the shelf
    // mesh and the flight's low-resolution terrain. Keep the east view open.
    for(const [x,z,w,h,yaw] of [
      [-2380,117,7,5.4,-.78],[-2378,112,12,8.7,-1.15],[-2380,106,14,9.3,.28],
      [-2373,98,28,21,.11],[-2384,100,23,20,-.26],[-2395,96,23,16,.21],
      [-2400,106,18,12,-.36],[-2391,111,12,7,.21],[-2412,103,34,27,.28],
    ]){
      plant('skard',x,z,w,h,w*.63,yaw,low?2:1,SLOPE.ledge.ground-3.72);
    }
  } else if(sky){
    for(let i=0;i<12;i++){
      const a=i*2*PI/12, x=12+cos(a)*66,z=10+sin(a)*66, h=5+random()*6;
      plant('skard',x,z,13+random()*10,h,9,PI/2-a,2,world.heightAt(x,z)-h*.18);
    }
    for(let i=0;i<21;i++){
      const x=-35+random()*49;
      flower(x,x*.72+(i%2?-1:1)*(7+random()*2),.86,i%3===0);
    }
  } else {
    const [x,z]=c.topStop.at;
    for(let i=0;i<34;i++){
      const a=i*2*PI/34, d=10+random()*7;
      flower(x+cos(a)*d,z+sin(a)*d,1.12,i%3===0);
    }
  }
  for(const batch of batches.values()){
    const {id,lod,items}=batch;
    const g=painted(world,id,lod,colours[id]);
    const cliff=id==='studlar'||id==='fossbrun';
    // The amber walls in sunset need a cooler face in the spray.
    if(cliff){
      const a=g.attributes.color;
      for(let i=0;i<a.count;i++){
        const k=.27*a.getX(i)+.54*a.getY(i)+.19*a.getZ(i);
        a.setXYZ(i,.042+.47*k,.056+.49*k,.11+.69*k);
      }
    }
    const glow={fifa:0x312c21,lambagras:0x271720,fjallabirki:0x0b2018};
    const m=batch.mesh=new T.InstancedMesh(g,growth(glow[id]??0x151326),items.length);
    m.name=id+' · '+lod;
    batch.cliff=cliff;
    batch.bends=!cliff&&id!=='skard';
    if(batch.bends)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    items.forEach((v,i)=>m.setMatrixAt(i,v.matrix));
    m.receiveShadow=!cliff;
    m.computeBoundingSphere();
    m.boundingSphere.radius+=1;
    root.add(m);
  }
  world.scene.add(root);
  let gate;
  return {
    touches,tuft,
    update(t){
      if(sky && c.scene===7 && c.meet && !gate){
        // The last stand depends on the child's three turns. Put the pass
        // on either side of *that* path, outside both running lanes.
        const {x,z,heading}=c.meet.stand;
        const a=heading*PI/180,dx=cos(a),dz=sin(a);
        const g=painted(world,'skard',low?2:1,[1.02,1.02,1.26]);
        const mat=new T.MeshStandardMaterial({vertexColors:true,emissive:0x23182e});
        gate=new T.InstancedMesh(g,mat,6);
        gate.name='Skarðið';
        for(const [i,[ahead,side,w,h]] of [
          [16,-7.2,6,6.2],[23,-10,11,10],[28,14,10,7.3],[19,12,7,5.6],
          [35,-16,19,14.4],[47,21,24,17.1],
        ].entries()){
          const px=x+dx*ahead-dz*side, pz=z+dz*ahead+dx*side;
          scratch.position.set(px,world.heightAt(px,pz)-1.4,pz);
          scratch.rotation.set(0,PI/2-a+.51*sin(i*7),0);
          scratch.scale.set(w,h/.64,w);
          scratch.updateMatrix();
          gate.setMatrixAt(i,scratch.matrix);
        }
        root.add(gate);
      }
      if(gate)gate.visible=c.shotLabel==='riding'||c.shotLabel==='on_her_head'||c.shotLabel==='feet';
      for(const {mesh,items,id,bends,cliff} of batches.values()){
        if(cliff)mesh.visible=c.shotLabel==='falls_edge';
        // The circular backdrop from the fog scene can cross her path.
        // Use the child's own pass while looking forward from her head.
        if(sky && id==='skard')mesh.visible=!gate?.visible;
        if(!bends || c.reduced)continue;
        let dirty=false;
        for(const [i,item] of items.entries()){
          const {p,base}=item, age=t-item.hit;
          if(id==='lambagras'&&age>1&&!item.moved)continue;
          item.moved=age<1;
          const wind=hill?1+.7*ease(160-p.z,0,40):1;
          const sway=id==='fifa'?.116:item.tree?.037:0;
          const angle=sway*wind*sin(t*2.15+.38*p.z+.21*p.x)+(age<1?.26*sin(10*age)*(1-age):0);
          rot.makeRotationZ(angle);
          rot.setPosition(p.x-cos(angle)*p.x+sin(angle)*base,base-sin(angle)*p.x-cos(angle)*base,0);
          mesh.setMatrixAt(i,matrix.multiplyMatrices(rot,item.matrix));
          if(item.tip)item.tip.copy(item.localTip).applyMatrix4(matrix);
          dirty=true;
        }
        if(dirty)mesh.instanceMatrix.needsUpdate=true;
      }
    },
    dispose(){removeArt(root);}
  };
}
