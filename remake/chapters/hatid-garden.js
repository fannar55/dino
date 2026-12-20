// The same mountain as chapter six. Keep its three small plants on the
// outer rim, clear of the dance, stage front, landing and greeting marks.
import * as T from 'three';
import { painted } from '../world/forest/painted.js';
import { partyStands, floorPoint } from './hatid-route.js';

export function summitGarden(world, placements, heightAt) {
  const palette = {
    fifa:      [[.74,1.12,.66], [1.32,1.32,1.52], 0x332a1f],
    lambagras: [[1.38,.42,1.21], [1.56,1.14,1.29], 0x271720],
    skard:     [[3.5,1.07,1.9], [.83,.91,1.15], 0x131320],
  };
  if (!Object.keys(palette).every(id => world.forestModels?.has(id))) return null;
  const clear = Object.values(partyStands()).map(s => s.at);
  const marks = {fifa:[], lambagras:[], skard:[]};
  const lite = world.q?.name === 'low';
  function plant(id, x, z, scale, rot) {
    if (clear.some(([a,b]) => Math.hypot(x-a,z-b)<5.4)) return;
    marks[id].push({x,z,scale,rot});
  }
  for (const {x,z,scale,rot,variant} of placements) {
    const d = Math.hypot(x,z);
    if (d<31 || d>46 || (x+z>26 && Math.abs(z-x)<23) || variant > (lite ? 0 : 1)) continue;
    plant(variant ? 'lambagras' : 'fifa', x,z,scale,rot);
    if (variant && rot>4) plant('skard', x+1,z+.78,scale,rot);
  }
  // Pairs in the low side views between the columns.
  for (const [a,d] of [[-21,8],[20,6],[-8,10],[13,-13],[-22,-12],[14,16],[-26,17]]) {
    const [x,z] = floorPoint(a,d);
    plant('lambagras',x,z,.94,a);
    plant('fifa',x+.37,z-.21,.79,d);
  }
  const meshes = [], pivot = new T.Object3D();
  for (const [id,spots] of Object.entries(marks)) {
    if (!spots.length) continue;
    const [dims,tint,emissive] = palette[id];
    const g = painted(world,id,2,tint);
    const mat = new T.MeshStandardMaterial({vertexColors:true,roughness:.89,emissive});
    const {size,floor} = world.forestModels.get(id)[2];
    const o = new T.InstancedMesh(g,mat,spots.length);
    o.name = 'Summit ' + id;
    for (const [i,{x,z,scale,rot}] of spots.entries()) {
      pivot.scale.set(...dims).divide(size).multiplyScalar(scale);
      pivot.position.set(x,heightAt(x,z)-floor*pivot.scale.y-dims[1]*scale*.16,z);
      pivot.rotation.set(0,rot,0);
      pivot.updateMatrix();
      o.setMatrixAt(i,pivot.matrix);
    }
    o.computeBoundingSphere();
    meshes.push(o);
  }
  return {
    meshes,
    dispose() {
      for (const o of meshes) {
        o.removeFromParent();
        o.geometry.dispose();
        o.material.dispose();
        o.dispose();
      }
    },
  };
}
