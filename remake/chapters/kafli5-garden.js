// Additional planting in the same instanced batches, lighting and wind as Árdalurinn.
// Leave the dance paths on the inner bank and the gap towards the western ridge clear.
import { FAR_POOL } from './kafli4-route.js';
import { around, SPOTS } from './kafli5-pool.js';

// Two parallel views of the setting sun. Keep shorter growth in the
// skylights, without hiding or changing a tree on a camera cut.
export const skyline = [{x:-995,z:49,r:4.7},{x:-1020.6,z:42,r:3.3}];
export function prepareGarden(plants,reeds=[]) {
  for(const p of plants) {
    if(p.name!=='broadleaf' && p.name!=='araucaria')continue;
    const a=180+Math.atan2(FAR_POOL.center[1]-p.z,FAR_POOL.center[0]-p.x)*180/Math.PI;
    if(a>=195 && a<=225) {
      const height=a<201 ? .29 : .48;
      p.scale*=height;
      p.h*=height;
    }
  }
  // Keep the taller seed heads at the sides and behind the crest.
  for(const p of [...plants,...reeds]) {
    if(!p.name.startsWith('horsetail'))continue;
    const dx=p.x-SPOTS.reed[0],dz=p.z-SPOTS.reed[1];
    if(dz<-.5 || dz>8 || Math.abs(dx-.21*dz)>2.35)continue;
    p.scale*=.61;
    if(p.h)p.h*=.61;
  }
}

export function pondGarden(terrain, library) {
  const plants = [];
  let seed = 552;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  function plant(name, a, d, variants, scale, wet = false) {
    const [x,z] = around(a,d);
    const y = wet ? FAR_POOL.level + .045 : terrain.heightAt(x,z);
    const variant = Math.floor(rand()*variants);
    const model = library.get(name,variant,1,{});
    const phase = ((plants.length * 113) % 255) / 255;
    plants.push({ name, x,y,z, phase, rot: rand()*Math.PI*2, variant, scale, h: model.height*scale });
  }
  for (let j=0;j<68;j++) {
    const a = j*360/68 + rand()*3, d = 38 + rand()*13;
    plant(j%4 ? 'broadleaf' : 'araucaria',a,d,8,.75+rand()*.63);
    plant('treeFern',a-2,d-3,4,1.15+rand());
    plant('bush',a+1,d-3,8,1+rand());
    if (j%2) plant('broadleaf',a+3,56+rand()*12,8,1.25+rand()*.55);
  }
  for (const a of [9,29,69,104,121,154,199,254,283,318,348]) {
    plant('broadleaf',a,34.8,8,1.45);
    for(let i=0;i<13;i++) {
      const t = a + rand()*12-6, d = 28+rand()*8;
      if ([SPOTS.mosi, SPOTS.egill, FAR_POOL.mosi].some(([x,z])=>{
        const p=around(t,d);
        return Math.hypot(p[0]-x,p[1]-z)<3;
      })) continue;
      const [name,n] = [['fern',5],['flowers',8],['rock',5],['mossHummock',4],['mushrooms',3]][i%5];
      plant(name,t,d,n,1.15+rand()*.96);
    }
  }
  for (const a of [13,35,67,84,108,140,159,199,219,251,281,307,353]) {
    for(let k=0;k<5;k++) plant('waterLily',a+k*3,20+rand()*4,6,.79+rand()*.61,true);
    if(a<120 || a>221) for(let j=0;j<6;j++) plant('horsetailReed',a+rand()*8,24.8+rand()*1.7,4,.65+rand()*.61);
  }
  // Her hideout. An opening in the taller sedges frames her eyes when she pops up.
  for(let i=0;i<64;i++) {
    const t = rand()*20 - 10;
    plant('horsetailReed',238+t,26.8+rand()*4.6,4,1.07+rand()*.18+Math.abs(t)*.036);
  }
  return plants;
}
