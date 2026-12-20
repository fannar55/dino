// Close scenery for the invitation shots. All motion is a function of the
// chapter clock, including when a screening is resumed or paused.
import * as T from 'three';
import { FAR_POOL } from '../../chapters/kafli4-route.js';
import { padRelease } from './animals.js';
import { FISH } from './life.js';
import { seeded } from './banks.js';

const { smoothstep: ease } = T.MathUtils;
const { cos, sin, exp, PI } = Math;
const turn = (x,z) => Math.atan2(-z,x);
const tau = PI*2;

export function riverDetails(world, valley, {art, patch, segment, root, along, bark, low, library, stone}) {
  const { route, shore, life, animals } = valley;
  const random = seeded(7489);
  const trees = segment('Greinar yfir flugleiðinni', 8, 24);
  const boughs = [];
  for (const [t,side] of [[15.12,-1],[15.85,1],[16.71,-1],[17.25,1],[18.44,-1],[19.17,1]]) {
    const p = along(t,side*10.4), axis = along(t,0).sub(p).normalize();
    const tree = patch(trees,bark,'Vindtré');
    tree.add(art('vindtre',low?2:1),0,0,0,9.3,11.8+random()*1.7,11,0);
    const mesh=tree.finish();
    if (!mesh) continue;
    mesh.position.set(p.x,shore(p.x,p.z)-.25,p.z);
    mesh.rotation.order='YXZ';
    mesh.rotation.y=turn(axis.x,axis.z);
    boughs.push({t,mesh});
  }
  const ledges = segment('Heimkynni flugdýranna', 77, 115);
  const rock = patch(ledges,bark,'Hreiður á bergsyllum');
  for (const l of life.ledges) {
    const near = l.flyer===life.friend;
    const {x,y,z}=l.perch, size=near?3.48:3.13, angle=turn(...l.out);
    const ledge=art('sylla',near?(low?1:0):2);
    if(!ledge)continue;
    // The cliff slopes away underneath the shelf. Embed a rounded stone
    // in the wall and the back of the shelf, clear of the outward half.
    rock.add(stone,x-1.19*l.out[0],y-1.71,z-1.19*l.out[1],1.68,1.61,1.23,angle,undefined,0,[.29,.116,.045]);
    rock.add(ledge,x,y-.007,z,size,size,size,angle);
  }
  rock.finish();

  // Use one plain pad per frog so adjacent clusters do not overlap
  // each other or the shore as they rock. The first fan is the centre.
  const padsOnly=library.get('waterLily',1,2,{}).thin;
  const leaf={idx:padsOnly.idx.slice(0,18)};
  for (const key of ['pos','nrm','col']) leaf[key]=padsOnly[key].slice(0,24);
  const beds = [];
  for (const g of animals.groups) {
    const {d,side}=g.members[0];
    const start = route.river.at(d);
    const section = new T.Group();
    section.name = 'Árbakki '+g.id;
    root.add(section);
    const edge = patch(section,bark,'Rætur við vatnsborð');
    for (let i=0;i<6;i++) {
      const sign=i<2?side:-side;
      const r=route.river.at(d+[-9,9,-14,-4,5,16][i]+random()*2);
      const size=i<2?7.3:9.1;
      const x=r.x-r.dir[1]*sign*(r.half+1.08);
      const z=r.z+r.dir[0]*sign*(r.half+1.08);
      if (i<2 && g.kind==='lizards') continue; // clear their running lane
      const angle=Math.atan2(r.dir[1]*sign,-r.dir[0]*sign);
      edge.add(art('arbakki',i<2&&!low?1:2),x,r.level-.19,z,size,5.2+random()*2.9,size*.81,angle);
      if (i%2===0) edge.add(art('engitoppur',2),x,r.level+.7,z,1.08,.88,.84,angle);
      if (i>=2) {
        const tx=x-r.dir[1]*sign*5,tz=z+r.dir[0]*sign*5;
        if (i%3===0) edge.add(art('vindtre',2),tx,shore(tx,tz)-.27,tz,7,9,10,angle-PI/2);
      }
    }
    edge.finish();
    const pads=g.pads.map((p,i)=>{
      const pad=patch(section,bark,'Vaggandi liljublað');
      pad.add(leaf,0,0,0,p.scale*1.2,.92,p.scale*1.2,p.rot);
      const mesh=pad.finish();
      mesh.position.set(p.x,p.y,p.z);
      return {p,mesh,release:padRelease(i)};
    });
    beds.push({section,g,pads,x:start.x,z:start.z});
  }
  // The wide meadow stays a single batch even at the crest, where the
  // grazing group is viewed through a long lens. Bend around each stem.
  const meadow = segment('Vindurinn yfir enginu',124,151);
  const tuft = patch(meadow,bark,'Blóm í kvöldsól');
  tuft.add(art('engitoppur',low?2:1),0,0,0,1,1,1,0);
  const model=tuft.finish(), petals=[];
  let flowers;
  if (model) {
    meadow.remove(model);
    flowers=new T.InstancedMesh(model.geometry,bark,low?42:78);
    flowers.name='Blómaöldur';
    flowers.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const herd=life.herd.find(h=>h.id==='stepNorth');
    for (let i=0;i<flowers.count;i++){
      const foreground=i%3===0;
      const x=-1384+random()*35,z=foreground?4+random()*12:18+random()*33;
      const scale=(foreground?.84:.74)+random()*.68;
      if(herd?.members.some(m=>Math.hypot(m.at.x-x,m.at.z-z)<2.35))continue;
      petals.push({x,y:shore(x,z)-.06,z,scale,angle:tau*random()});
    }
    flowers.count=petals.length;
    flowers.frustumCulled=false;
    meadow.add(flowers);
  }
  // Keep the doorway in the rushes dark until Slóeðla's chapter.
  const rushes = patch(root,bark,'Stör og dunkefli við lúðurinn');
  const [cx,cz] = FAR_POOL.center;
  for (let i=0; i<(low?22:43); i++){
    const angle=240*PI/180+(i%2?1:-1)*(.048+.29*random());
    const dist=25.8+random()*4.6;
    const x=cx+cos(angle)*dist,z=cz+sin(angle)*dist;
    const s=1.2+random()*1.3;
    const short=dist<27.4;
    rushes.add(art(short?'stor':'dunkefli',low?2:1),x,shore(x,z)-.11,z,s,short?s*.59:s*1.41,s,random()*tau);
    if(i%6===0)rushes.add(art('engitoppur',2),x,shore(x,z)-.05,z,1,.62,1,random()*tau);
  }
  const reeds=rushes.finish();
  const pivot=new T.Object3D();
  const stones=fallingStones(root,route,low);
  const petalsOfGold=friendFlower(root,life);
  const fish=life.things.filter(b=>b.kind==='fish' && b.trigger!=null);
  const splashes=[0,FISH.seconds];
  let previous=-1;
  function update(t,time) {
    const calm=world.flightReduced;
    const eye=world.camera.position;
    if(reeds)reeds.visible=t<0||t>=158;
    if(trees.visible) for(const b of boughs){
      const a=t-b.t;
      const open=ease(a,-.75,.04)*(1-ease(a,.18,1.36));
      b.mesh.rotation.z=(calm?.042:.152)*open+.013*sin(2*t+b.t);
    }
    for(const bed of beds){
      bed.section.visible=t>=20 && t<90 && (bed.x-eye.x)**2+(bed.z-eye.z)**2<105**2;
      if(!bed.section.visible)continue;
      for(const {mesh,p,release} of bed.pads) {
        const age=bed.g.start==null?0:Math.max(0,time-bed.g.start-release);
        const wave=sin(age*12)*exp(-age*2.7)*(calm?.26:1);
        mesh.rotation.x=.22*wave;
        mesh.rotation.z=.14*wave;
        mesh.position.y=p.y+.073*wave;
        if(age>0 && age<.15 && previous<=t-age)world.forest?.rippleAt?.(p.x,p.z,.56);
      }
    }
    if(flowers && meadow.visible){
      petals.forEach(({x,y,z,angle,scale},i)=>{
        const a=t-(life.callAt??Infinity)-(x+1387)*.087-(z-13)*.03;
        const wind=.064*sin(4*t+angle)+.69*exp(-a*a*1.83);
        pivot.position.set(x,y,z);
        pivot.rotation.set(.03*cos(angle),angle,(calm?-.19:-1)*wind,'ZXY');
        pivot.scale.setScalar(scale);
        pivot.updateMatrix();
        flowers.setMatrixAt(i,pivot.matrix);
      });
      flowers.instanceMatrix.needsUpdate=true;
    }
    if(t>=20 && t<76)for(const b of fish){
      const at=t-b.trigger;
      for(const u of splashes){
        if(at>=u && at-u<.15 && previous<b.trigger+u) {
          const d=u?FISH.across:0;
          world.forest?.rippleAt?.(b.at.x+b.dir[0]*d,b.at.z+b.dir[1]*d,u?.92:.55);
        }
      }
    }
    stones.update(t,calm);
    petalsOfGold?.update(t);
    previous=t;
  }
  return {update,dispose(){
    stones.dispose();
    petalsOfGold?.dispose();
  }};
}

function fallingStones(root,route,low) {
  const batch=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0xb26e46}),low?8:16);
  batch.name='Skriða í gljúfrinu';
  batch.frustumCulled=false;
  root.add(batch);
  const pivot=new T.Object3D();
  const locations=[[80.48,1],[85.84,-1],[89.64,1],[100.81,-1],[102.38,1]].map(([pass,side])=>{
    const p=route.pointAt(route.progressAt(pass+.53));
    const r=route.river.at(route.river.nearest(p.x,p.z).d);
    return {start:pass-.85,side,r};
  });
  return {update(t,calm){
    const event=locations.find(e=>t>e.start&&t<e.start+2.25);
    batch.visible=!!event && !calm;
    if (!batch.visible) return;
    const {r,start,side}=event;
    for(let i=0;i<batch.count;i++){
      const s=t-start-(i%6)*.097;
      const across=(r.half+.52-Math.max(s,0)*1.12)*side, along=1.85*sin(i*7.7);
      const y=10.4+sin(i)*1.6-4.9*s*s;
      pivot.position.set(r.x+along*r.dir[0]-across*r.dir[1],r.level+y,r.z+along*r.dir[1]+across*r.dir[0]);
      pivot.rotation.set(i+s*4,i*.4+s*5,s*9);
      pivot.scale.set(.18,.12,.15).multiplyScalar(ease(s,0,.24)*ease(y,0,1.2)*(.54+sin(i*4.5)**2));
      pivot.updateMatrix();
      batch.setMatrixAt(i,pivot.matrix);
    }
    batch.instanceMatrix.needsUpdate=true;
  },dispose(){batch.material.dispose();}};
}

// A little yellow blossom from the nest, just below the beak. Sample the
// neck and breast of the near mesh, including its blend weights. These
// vertices stay on the body even as the wings unfold.
export function friendFlower(root,life) {
  const bird=life.friend;
  if(!bird) return;
  const source=life.crowds.meshes.find(m=>m.name==='flugdyr');
  if(!source) return;
  const g=source.geometry;
  // The anchors belong to the game's current flugdyr.glb.
  if(g.attributes.position.count<=481 || !g.morphAttributes.position) return;
  const v=new T.Vector3(), d=new T.Vector3();
  const pose=new T.Mesh(g,source.material);
  const weights=Object.entries(pose.morphTargetDictionary);
  const petals=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),10);
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  petals.name='Gullblóm litla flugdýrsins';
  petals.frustumCulled=false;
  root.add(petals);
  const p=new T.Object3D();
  for(let i=0;i<7;i++){
    const a=i*PI/3;
    p.position.set(0,i===6?0:.069*sin(a),i===6?0:.069*cos(a)).applyAxisAngle(T.Object3D.DEFAULT_UP,PI/3);
    p.rotation.set(-a,PI/3,0,'YXZ');
    p.scale.set(.044,.045,i===6?.045:.062);
    p.updateMatrix();
    petals.setMatrixAt(i,p.matrix);
    petals.setColorAt(i,new T.Color(i===6?0xff8225:i%2?0xffdf53:0xfff39c));
  }
  // Two short gold tails tied at the nape keep the flower recognisable
  // from behind in the chase shot. Use the same draw as the blossom.
  for(let i=7;i<10;i++) petals.setColorAt(i,new T.Color(i===9?0xffac20:0xffde60));
  const neck=new T.Vector3();
  return {material:petals.material,update(t, show=t<0 || t>79, size=1){
    petals.visible=bird.shown && show;
    if(!petals.visible)return;
    for(const [key,i] of weights)pose.morphTargetInfluences[i]=bird.morphs[key]??0;
    pose.getVertexPosition(439,v);
    pose.getVertexPosition(481,d);
    pose.getVertexPosition(265,neck);
    v.lerp(d,.5).multiplyScalar(bird.scale);
    v.x+=.036;
    v.z-=.05;
    neck.multiplyScalar(bird.scale).sub(v);
    d.fromArray(bird.squash);
    // Keep the ribbon pinned to the neck even when the flower pulses.
    neck.multiply(d).divideScalar(size);
    v.multiply(d).multiplyScalar(bird.grow??1);
    for(let i=7;i<10;i++) {
      const side=i===9?0:i===7?-1:1;
      p.position.copy(neck);
      p.position.x-=side?.092:.026;
      p.position.y+=side?.04+.024*sin(t*12+side):.026;
      p.position.z+=.058*side;
      p.rotation.set(0,.61*side,side?-.21:0,'YXZ');
      p.scale.set(side?.125:.056,.042,side?.045:.061);
      p.updateMatrix();
      petals.setMatrixAt(i,p.matrix);
    }
    petals.instanceMatrix.needsUpdate=true;
    petals.rotation.set(bird.roll,-bird.heading*PI/180,bird.pitch,'YXZ');
    petals.position.copy(v).applyQuaternion(petals.quaternion).add(bird.position);
    petals.scale.setScalar((bird.grow??1)*size);
  },dispose(){petals.material.dispose();}};
}
