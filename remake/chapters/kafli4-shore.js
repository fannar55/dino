// The last visual jokes at the pool, on the story clock. The far reed
// answers the horn without showing who is standing behind it.
import * as T from 'three';
import { FAR_POOL } from './kafli4-route.js';
import { removeArt } from './kafli4-breeze.js';

const { sin, cos, exp, PI } = Math;
const souvenir = () => new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const rush = () => new T.MeshStandardMaterial({roughness:1});
const ripple = () => new T.MeshBasicMaterial({
  color:0xfff7ce,depthWrite:false,transparent:true,opacity:0,side:T.DoubleSide,
});
/** The leaves on Mosi's horn and the horn's echo below, for the chapter's stand-ins (engine/stand-ins.js). */
export const shoreKinds = () => [[souvenir(),{crowd:true,tinted:true}],[rush(),{crowd:true,tinted:true}],[ripple()]];

// Match their last two-shot at the landing on the other side of the
// chapter break, while Egill is still on the same spot near the little flier.
export function* onTheBank(c, visitor) {
  const p = visitor.gather.at;
  yield c.s.camera.cut({
    position:[p.x-1.6,p.y+1.18,p.z-2.13],
    target:[p.x-.48,p.y+.54,p.z+.23],
    fov:33, label:'pool_friends',
  }, {check:false});
  yield c.egill.lookAt([p.x,p.y+.62,p.z], {weight:.94,maxPitch:36,maxAngle:77});
}

// Repeat the name's little gesture on both sides of the chapter break.
// The actor is already on the bank, so this never changes its seat in the choir.
export function* answerToName(c, visitor, name) {
  const {s,egill,reduced}=c;
  const start=s.time, home=visitor.dance;
  const drift=name==='fifa', sparks=name==='neisti';
  const seconds=drift?1.52:sparks?1.17:.96;
  s.sfx('littleFlier',{pan:.16,home:drift,unsure:sparks});
  egill.raw.nod();
  try {
    while (s.time-start<seconds) {
      const u=(s.time-start)/seconds;
      const lift=sin(PI*u*(sparks?2:1))**2;
      const sway=sin(2*PI*u)*lift;
      const wings=reduced ? .28*lift : lift;
      visitor.dance={
        dx:reduced ? 0 : sway*(drift ? .18 : .08), dy:reduced ? 0 : lift*(drift ? .28 : .16),
        turn:reduced?0:sway*(drift?12:26), roll:reduced?0:-.18*sway, pitch:.12*lift,
        clips:[['flap',u*(drift?3:2),wings],['perch',u,1-wings]],
        mix:Math.min(1,6*u,6*(1-u)),
      };
      yield;
    }
  } finally { visitor.dance=home; }
}

export function tiredMosi(c) {
  const {s, mosi, reduced} = c;
  const head = mosi.raw.model.getObjectByName('Head');
  if (!head) return;
  // Four bent leaves on one fork. The raised middle catches light as
  // Mosi pants. Keep all four blades and their stems in one draw.
  const blade = new T.BufferGeometry();
  const points=[0,0,0, -.38,.43,.09, -.34,.74,.15, 0,1.12,.34, .29,.74,.15, .41,.43,.09, 0,.52,.225,
    -.03,-.31,-.05, .03,-.31,-.05, .04,.53,.239, -.04,.53,.239];
  blade.setAttribute('position',new T.Float32BufferAttribute(points,3));
  blade.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0,7,8,9,7,9,10]);
  blade.setAttribute('color',new T.Float32BufferAttribute([1,.87,.94,1.23,.86,.75,1.07,.62,.62,1.27,1.27].flatMap(k=>[k,k,k]),3));
  blade.computeVertexNormals();
  const leaves = new T.InstancedMesh(blade,souvenir(),4);
  leaves.name = 'Minjagripir úr skóginum';
  head.add(leaves);
  const leaf = new T.Object3D();
  const colours = [0xffb13a,0x72bc32,0xf69a21,0xc3df47];
  // Mosi's brow horn, in local space, as in his first encounter with Egill.
  leaves.position.set(.352,.56,.594);
  for (let i=0;i<4;i++) {
    leaf.position.set(.034*cos(2*i),.02*sin(i*2),-.025*i);
    leaf.scale.set(.178,.222+.038*cos(i*4),.15);
    leaf.rotation.set(.51*sin(i*2),.52*cos(i*3),i*1.3-1.86);
    leaf.updateMatrix();
    leaves.setMatrixAt(i,leaf.matrix);
    leaves.setColorAt(i,new T.Color(colours[i]));
  }
  const start = s.time;
  let breath = null;
  mosi.raw.setOverlay((_,pose) => {
    const t = s.time-start, tired = breath===null ? .58 : 1-T.MathUtils.smoothstep(s.time-breath,1.92,4.16);
    const pant = tired*(reduced?.4:1)*sin(5.43*t);
    pose.pitchNeck(2.26*pant);
    pose.pitchHead(1.47*pant-tired*2);
    leaves.rotation.z = .27*pant;
    leaves.rotation.y = (reduced?.06:.26)*sin(t*4);
    leaves.rotation.x = .18*pant;
  });
  return {
    pant() { breath=s.time; },
    dispose() {
      mosi.raw.setOverlay(null);
      removeArt(leaves);
    },
  };
}

export function* hornEcho(c) {
  const {s,world,reduced}=c;
  const [x,z]=FAR_POOL.center, [farX,farZ]=FAR_POOL.farReed;
  const distance=Math.hypot(farX-x,farZ-z);
  const dx=(farX-x)/distance, dz=(farZ-z)/distance;
  const water=FAR_POOL.level;
  const rushes = new T.Group();
  rushes.name='Ómurinn yfir tjörninni';
  world.scene.add(rushes);
  const blades = new T.InstancedMesh(new T.ConeGeometry(.074,1,5),rush(),48);
  blades.frustumCulled=false;
  const pivot=new T.Object3D();
  for(let i=0;i<blades.count;i++) blades.setColorAt(i,new T.Color([0x617d2a,0xacb344,0x96a636,0xd3c961][i%4]));
  rushes.add(blades);
  const rings = [0,.62,1.46,2.38].map(delay=>{
    const mesh=new T.Mesh(new T.RingGeometry(.972,1,72),ripple());
    mesh.position.set(x+dx*22.48,water+.049,z+dz*22.48);
    mesh.rotation.x=-PI/2;
    rushes.add(mesh);
    return {mesh,delay,sounded:false};
  });
  const start=s.time;
  try {
    for(;;) {
      const t=s.time-start;
      if(t>=4) break;
      for(const ring of rings) {
        const elapsed=t-ring.delay;
        ring.mesh.visible=elapsed>0&&elapsed<2.1;
        if(!ring.mesh.visible)continue;
        if(!ring.sounded){
          world.forest?.rippleAt?.(ring.mesh.position.x,ring.mesh.position.z,1.15-.15*ring.delay);
          ring.sounded=true;
        }
        ring.mesh.scale.setScalar(.32+elapsed*2.35);
        ring.mesh.material.opacity=.67*sin(PI*elapsed/2.1)*(1-T.MathUtils.smoothstep(t,3.54,4));
      }
      const show=T.MathUtils.smoothstep(t,0,.43)*(1-T.MathUtils.smoothstep(t,3,4));
      for(let i=0;i<blades.count;i++){
        const d=(i*.618034%1-.5)*8.34;
        const r=25.82+sin(i*4.74)*.49;
        const length=(1.61+.84*cos(i)**2)*show;
        const u=t-.11*Math.abs(d);
        const sway=(reduced?.24:.74)*sin(3.2*u)*exp(-.51*Math.max(0,u));
        const lean=.19*sin(i)+sway*Math.sign(d);
        pivot.position.set(x+dx*r-dz*d,water-.24+length*.43,z+dz*r+dx*d);
        pivot.scale.set(1,length,1);
        pivot.rotation.set(.18*cos(i),0,lean);
        pivot.updateMatrix();
        blades.setMatrixAt(i,pivot.matrix);
      }
      blades.instanceMatrix.needsUpdate=true;
      yield;
    }
  } finally { removeArt(rushes); }
}
