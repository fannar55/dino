// The same painted models serve both the five keys close to camera and
// the dancers on the far bank. All heights are measured from the water
// (or from the ground under the log/rock). One draw per moving unit.
import * as T from 'three';
import { mergeGeometries } from '../../dist/vendor/BufferGeometryUtils.js';
import { FAR_POOL } from './kafli4-route.js';
import { LOG } from './kafli5-stage.js';
import { CHOIR, around } from './kafli5-pool.js';

const {sin,cos,PI}=Math;
const level=FAR_POOL.level;

export function painted(world,id,lod=0,tint=[1,1,1]) {
  const src=world.forestModels?.get(id)?.[lod];
  if(!src) return null;
  const g=new T.BufferGeometry();
  const color=new Float32Array(src.rgb.length);
  for(let i=0;i<color.length;i++)color[i]=Math.min(1,Math.pow(src.rgb[i],1.28)*tint[i%3]);
  g.setAttribute('position',new T.BufferAttribute(src.x.slice(),3));
  g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setAttribute('normal',new T.BufferAttribute(src.normals.slice(),3));
  g.setIndex(new T.BufferAttribute(src.index.slice(),1));
  return g;
}

function assemble(world,parts) {
  const shapes=[];
  for(const [id,lod,scale,p,angle=0,tint] of parts) {
    const g=painted(world,id,lod,tint);
    if(!g) continue;
    g.scale(...scale).rotateY(angle).translate(...p);
    shapes.push(g);
  }
  if(shapes.length<2) return shapes[0];
  const result=mergeGeometries(shapes);
  for(const g of shapes) g.dispose();
  return result;
}

export function islandShape(world,i,h) {
  const models=world.forestModels;
  if(!models?.has(['thufa','skjaldbokusker','froskalilja','taktdrumbur','hreidur'][i]))return;
  const parts=[];
  if(i===0 || i===4) {
    if(!models.has('thufa'))return;
    const nest=i===4;
    const src=models.get('thufa')[0];
    const turf=painted(world,'thufa',0,[1.09,1.21,.88]);
    const pos=turf.attributes.position;
    for(let j=0;j<pos.count;j++) {
      const t=(pos.getY(j)-src.floor)/src.size.y;
      pos.setY(j,-.29+(.29+h-(nest ? .11 : 0))*Math.min(1,t/.56));
    }
    turf.scale((nest?2.89:3.34)/src.size.x,1,(nest?2.21:2.55)/src.size.z);
    turf.computeVertexNormals();
    if(nest) {
      const src=models.get('hreidur')[0];
      parts.push(['hreidur',0,[2.67/src.size.x,.46/src.size.y,2.1/src.size.z],[0,.21,0],.25,[1.34,1.08,.91]]);
    }
    const flowers=models.get('blom')?.[1];
    if(flowers) for(const side of [-1,1]) {
      const d=side===1 ? .59 : .44;
      parts.push(['blom',1,[d/flowers.size.x,d*.84/flowers.size.y,d/flowers.size.z],
        [side*1.1,.24,side*.37],side,nest?[1,.8,1.5]:[1.4,1,.48]]);
    }
    const decor=assemble(world,parts);
    if(!decor) return turf;
    const g=mergeGeometries([turf,decor]);
    turf.dispose(); decor.dispose();
    return g;
  }
  if(i===1)parts.push(['skjaldbokusker',0,[3.49,4.1,2.72],[0,h-.196*4.1,0]]);
  if(i===2)parts.push(['froskalilja',0,[3.42,2.63,2.85],[0,h-.084*2.63,0],.34,[1,1.23,1.04]]);
  if(i===3)parts.push(['taktdrumbur',0,[3.45,3.98,5.75],[0,h-.199*3.98,0],0,[1.22,1.09,1]]);
  return assemble(world,parts);
}

// The SIX raised keys on the levelled log are .12 model units apart.
// The same .8 m spacing is used for the beetles in kafli5-stage.
export function bankArt(models) {
  return {stone:models?.has('skjaldbokusker') ? 1.18 : 0,
    log:models?.has('taktdrumbur') ? .82 : 0, pads:!!models?.has('froskalilja')};
}
export function instruments(world,place,art) {
  const {group,heightAt,life}=place;
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
  const parts=[];
  if(art.log) {
    const [x,z]=LOG.at;
    parts.push(['taktdrumbur',0,[.8/.12,5.5,5.6],[x,heightAt(x,z)+art.log-.199*5.5,z],-LOG.heading*PI/180,[1.37,1.2,1.14]]);
  }
  if(art.stone) {
    const {at:[x,z],heading}=CHOIR.turtles;
    parts.push(['skjaldbokusker',0,[5.37,7.35,4.27],[x,heightAt(x,z)+art.stone-.196*7.35,z],PI/2-heading*PI/180]);
  }
  const bank=assemble(world,parts);
  if(bank){
    const o=new T.Mesh(bank,paint);
    o.name='Tónsteinn og hljómstafir'; group.add(o);
  }
  let pads;
  if(art.pads){
    pads=new T.InstancedMesh(painted(world,'froskalilja',1,[1.1,1.31,1.07]),paint,life.pool.frogs.length);
    pads.name='Froskaliljur';
    pads.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(pads);
  }
  const p=new T.Object3D();
  function updatePads(reduced){
    if(!pads)return;
    life.pool.frogs.forEach((f,i)=>{
      const jump=reduced?0:Math.min(1,Math.max(0,f.position.y-f.at.y));
      p.position.copy(f.at);
      p.position.y+=-.084*1.12+.043*jump;
      p.scale.set(1.51,1.12,1.41);
      p.rotation.set(jump*.136,i*2.41,.08*jump*sin(i),'YXZ');
      p.updateMatrix();pads.setMatrixAt(i,p.matrix);
    });
    pads.instanceMatrix.needsUpdate=true;
  }
  updatePads(true);
  return {updatePads,paint};
}

export function westCliffs(world,root) {
  const {face,top,base,width,z:mid}=world.forest.route.falls;
  const parts=[];
  // Follow the widening gorge. Each clump overlaps the sloping bank,
  // so the mossy caps sit on solid ground even at the low end.
  for(const side of [-1,1])for(let i=0;i<7;i++){
    const x=face+1.7+i*4.08;
    const z=mid+side*(.5*width+6.05+1.34*i+.45*sin(i*1.6)+.61*side);
    const height=top-base-3.1+3.75*sin(i*1.93+side)-1.9*i;
    const heading=side>0 ? -.36 : PI+.36;
    parts.push(['studlar',1,[17.2,height,12.4],[x,base-1,z],heading,[.79,.81,.94]]);
    parts.push(['fossbrun',1,[10.7,7.9,11.8],[x-1.4,base+height-3.42,z+2.54*side],heading]);
    parts.push(['studlar',2,[10.4,height*.43,9.7],[x+2.1,base-1,z-2.95*side],heading-.38,[.76,.81,.92]]);
  }
  const cliffs=assemble(world,parts);
  if(cliffs) {
    const mesh=new T.Mesh(cliffs,new T.MeshLambertMaterial({vertexColors:true}));
    mesh.name='Fossinn í tunglsljósi';root.add(mesh);
  }
}

// Arrange the reed fans on both sides of the actual camera axis.
// The two halves bend away from the face on her second peek.
export function curtains(world,root) {
  const g=painted(world,'bogasef',world.q?.name==='low'?2:1,[1.16,1.15,.85]);
  if(!g)return;
  const stems=new T.InstancedMesh(g,new T.MeshLambertMaterial({vertexColors:true}),10);
  stems.name='Felustaður Slóeðlu';
  stems.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(stems);
  const p=new T.Object3D(), plants=[];
  for(const side of [-1,1]) for(let i=0;i<5;i++){
    const [x,z]=around(238+side*(3.2+i*1.68),[28.9,30.7,27.7,31.8,26.9][i]);
    const foot=new T.Vector3(x,world.heightAt(x,z)-.13,z);
    plants.push({foot,side,h:2.68+.46*sin(i*3+side),i});
  }
  const pos=g.attributes.position;
  let tip=0;
  for(let i=1;i<pos.count;i++)if(pos.getY(i)>pos.getY(tip))tip=i;
  const crown=new T.Vector3().fromBufferAttribute(pos,tip);
  for(const plant of plants)plant.crown=new T.Vector3();
  return {plants,update(open,now){
    plants.forEach(({foot,h,side,i,crown:top},k)=>{
      p.position.copy(foot);
      p.rotation.set(0,-.58+(side>0?PI:0)+.33*sin(i*2),.044*sin(1.4*now+i)+.29*open,'YXZ');
      p.scale.setScalar(h);p.updateMatrix();
      top.copy(crown).applyMatrix4(p.matrix);
      stems.setMatrixAt(k,p.matrix);
    });
    stems.instanceMatrix.needsUpdate=true;
  }};
}
