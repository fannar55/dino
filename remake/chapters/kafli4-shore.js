// The last visual jokes at the pool, on the story clock. The far reed
// answers the horn without showing who is standing behind it.
import * as T from 'three';
import { FAR_POOL } from './kafli4-route.js';
import { removeArt } from './kafli4-breeze.js';

const { sin, cos, exp, PI } = Math;

export function tiredMosi(c) {
  const {s, mosi, reduced} = c;
  const head = mosi.raw.model.getObjectByName('Head');
  if (!head) return;
  const leaves = new T.Group();
  leaves.name = 'Minjagripir úr skóginum';
  head.add(leaves);
  const blade = new T.OctahedronGeometry(1);
  const colours = [0xffc333,0x93cf38,0xf4a221,0xc3df47];
  // Mosi's brow horn, in local space, as in his first encounter with Egill.
  leaves.position.set(.352,.56,.594);
  for (let i=0;i<4;i++) {
    const leaf = new T.Mesh(blade,new T.MeshStandardMaterial({color:colours[i],side:T.DoubleSide}));
    leaf.position.set(.095*cos(2*i),.08*sin(i*2),-.078*i);
    leaf.scale.set(.061,.144,.032);
    leaf.rotation.set(.43*i,i*.79,i-1.6);
    leaves.add(leaf);
  }
  const start = s.time;
  let breath = null;
  mosi.raw.setOverlay((_,pose) => {
    const t = s.time-start, tired = breath===null ? .58 : 1-T.MathUtils.smoothstep(s.time-breath,1.92,4.16);
    const pant = tired*(reduced?.4:1)*sin(5.43*t);
    pose.pitchNeck(2.26*pant);
    pose.pitchHead(1.47*pant-tired*2);
    leaves.rotation.z = .27*pant;
    leaves.rotation.y = .26*sin(t*4);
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
  const blades = new T.InstancedMesh(new T.ConeGeometry(.074,1,5),new T.MeshStandardMaterial({roughness:1}),48);
  blades.frustumCulled=false;
  const pivot=new T.Object3D();
  for(let i=0;i<blades.count;i++) blades.setColorAt(i,new T.Color([0x617d2a,0xacb344,0x96a636,0xd3c961][i%4]));
  rushes.add(blades);
  const rings = [0,.62,1.46,2.38].map(delay=>{
    const mesh=new T.Mesh(new T.RingGeometry(.972,1,72),new T.MeshBasicMaterial({
      color:0xfff7ce,depthWrite:false,transparent:true,opacity:0,side:T.DoubleSide,
    }));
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
