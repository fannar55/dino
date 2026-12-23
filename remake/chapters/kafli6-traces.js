// Tiny stones and grass accumulate just outside the three toes. Use the same
// surface sampler as the feet, so all six banks follow the ground and mirror.
import * as T from 'three';
import { printOutline } from '../world/props/mud-prints.js';
import { PRINTS } from './kafli6-route.js';
import { removeArt } from './kafli4-breeze.js';

const {sin,cos,PI}=Math;
const random=i=>.5+.5*sin(i*91.7+sin(i*54.3)*20);

export function clay(c) {
  const {world,prints}=c;
  if(!prints?.groundAt)return;
  const root=new T.Group();
  root.name='Gras og möl við sporin';
  const contour=printOutline('theropod');
  const o=new T.Object3D();
  const loose=[];
  let seed=6841;
  const r=()=>(seed=seed*16807%2147483647)/2147483647;
  const tints=[0x865446,0xaa7457,0x77504a,0xd18c60,0x96745f,0x736356];
  const pieces=[];
  for(const [k,mark] of PRINTS.entries()){
    const sign=mark.foot==='left'?-1:1;
    for(let i=0;i<622;i++){
      const a=r()*1.34-.55,b=r()*1.24-.62;
      const d=contour(a,b);
      if(d<.047||d>.113)continue;
      const [x,,z]=prints.pointIn(k,a,b*sign,'rim');
      const y=prints.groundAt(x,z);
      const h=.065+r()**2*.154;
      o.position.set(x,y+.009,z);
      o.scale.set(h*1.29,h*.57,h*.89);
      o.rotation.set(.24*r(),6.28*r(),r()*.56);
      o.updateMatrix();
      if(i%3===0)loose.push([pieces.length,o.matrix.clone()]);
      pieces.push([o.matrix.clone(),tints[Math.floor(r()*tints.length)]]);
      if(i%5!==1)continue;
      // Pressed blades lean outward from the wet print.
      for(let j=0;j<3;j++){
        o.position.set(x+.047*j,y+.067,z+.04*j);
        o.scale.set(.031,.28+r()*.19,.053);
        o.rotation.set(.33*r(),PI*r(),.85+r()*.48);
        o.updateMatrix();
        pieces.push([o.matrix.clone(),j===1?0x99a465:0x667858]);
      }
    }
  }
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({roughness:.92,emissive:0x281b16}),pieces.length);
  const color=new T.Color();
  pieces.forEach(([m,tint],i)=>{
    mesh.setMatrixAt(i,m);
    mesh.setColorAt(i,color.set(tint));
  });
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(mesh);
  world.scene.add(root);
  let at=-Infinity;
  return {
    thud(){if(!c.reduced)at=c.s.time;},
    update(t){
      if(!Number.isFinite(at))return;
      for(const [i,m] of loose){
        const u=T.MathUtils.clamp((t-at-random(i)*.12)/.57,0,1);
        o.matrix.copy(m);
        o.matrix.elements[13]+=.24*(1+random(i+5))*4*u*(1-u);
        mesh.setMatrixAt(i,o.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
      if(t-at>.7)at=-Infinity;
    },
    dispose(){removeArt(root);}
  };
}

const gravel=()=>new T.MeshStandardMaterial({roughness:.93});
/** The scree below, and the clay's crumbs above, which are drawn alike: for the chapter's stand-ins (engine/stand-ins.js). */
export const traceKinds=()=>[[gravel(),{crowd:true,tinted:true}]];
// A single, short, looping run of scree. A stone belongs to the slope when
// kicked loose and stays there as Mosi walks on.
export function scree(c){
  if(c.reduced)return;
  const {world}=c;
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),gravel(),12);
  mesh.name='Skriða undan fótum Mosa';
  const o=new T.Object3D(), stones=[];
  const terrain=world.forest?.seenAt??world.heightAt;
  for(let i=0;i<mesh.count;i++){
    mesh.setColorAt(i,new T.Color([0x988388,0xa78567,0x706482][i%3]));
    stones.push({at:-100});
  }
  mesh.frustumCulled=false;
  world.scene.add(mesh);
  let last=-Infinity, n=0;
  return {
    update(t){
      const actor=c.mosi.raw;
      if(actor.walking && t-last>=.61){
        const p=actor.root.position;
        for(let i=0;i<3;i++){
          const stone=stones[(n++)%stones.length];
          stone.x=p.x+.73+.22*i;
          stone.z=p.z+1.39+.34*random(n);
          stone.at=t;
        }
        if(n%12===6)c.s.sfx('scree',{pan:.32});
        last=t;
      }
      for(const [i,stone] of stones.entries()){
        const a=t-stone.at;
        if(a>1.67)o.scale.setScalar(0);
        else {
          const x=stone.x+a*(1+random(i)*1.13), z=stone.z+a*(.57+random(i+5));
          o.position.set(x,terrain(x,z)+.054+.17*Math.abs(sin(9*a))*(1-a/1.67),z);
          o.rotation.set(i,5*a,-a*11);
          o.scale.setScalar((.06+random(i)*.088)*(1-T.MathUtils.smoothstep(a,1,1.67)));
        }
        o.updateMatrix();
        mesh.setMatrixAt(i,o.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){removeArt(mesh);}
  };
}
