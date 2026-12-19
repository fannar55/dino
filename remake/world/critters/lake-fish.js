import * as THREE from 'three';
import { createModel } from './models.js';
import { storyGeometry } from '../story-models.js';

// Same 30 cm rig for every species. The origin, forward axis and flex index
// also match the original procedural fish so the tap paths and jaws still fit.
export function dressFish(mesh, world, species = 'gullfiskur', detailed = world.q?.name === 'high') {
  if (mesh.userData.species === species && mesh.userData.detailed === detailed) return;
  mesh.userData.species = species;
  mesh.userData.detailed = detailed;
  const model = world.storyModels?.[species];
  mesh.geometry.dispose();
  mesh.geometry = storyGeometry(world, species, detailed) ?? createModel('fish').geometry;
  mesh.updateMorphTargets();
  mesh.morphTargetInfluences[mesh.morphTargetDictionary.flex] = .5;
  const mat = mesh.material;
  mat.map = mat.emissiveMap = model?.material.map ?? null;
  mat.vertexColors = !model;
  mat.needsUpdate = true;
}

export function lakeFish(world, species = 'gullfiskur', size = 1, detailed = false) {
  const mesh = new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ roughness: .55 }));
  mesh.name = 'fish';
  mesh.scale.setScalar(size);
  dressFish(mesh, world, species, detailed);
  return mesh;
}
