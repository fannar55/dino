import * as THREE from 'three';

// Stand-ins for what a story makes on the spot: a ring on the water, a spray of drops, a bird out of a tree. three knows a shader by
// how a material and its mesh are made (the kind of material, see-through or not, one side or two, colours in the vertices, many in
// one draw), never by colour, size or shape. So a box of a centimetre made the same way, drawn once where nobody sees a frame stall
// (chapter.things and chapter.warmUp, drawn by main.js), builds the shader the story's own will draw with, and
// engine/keep-programs.js keeps it built.
//
//   standIns(world, kinds)  -> { objects, dispose() }   objects: in the scene, out of sight, for a warm-up to draw (engine/warm-up.js)
//
// A kind is [material, how]: the material as the story makes it, by the maker's own function so that the two never part, and
//   crowd   many in one draw (an InstancedMesh), and tinted: each of them with a colour of its own
//   alpha   the colours in the vertices have an opacity of their own
//   skin    a character's mesh that wears the material for a while: drawn in its place, on its own bones
// or it is an object made ready, for what a box cannot stand for (shape keys, a shader that reads attributes of its own), or
// { object, dispose } where the object has a way of its own to go.

function box(material, { crowd = false, tinted = false, alpha = false, skin = null } = {}) {
  if (skin) {
    const mesh = new THREE.SkinnedMesh(skin.geometry, material);
    mesh.bind(skin.skeleton, skin.bindMatrix);
    return mesh;
  }
  const geometry = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  if (material.vertexColors) {
    const size = alpha ? 4 : 3, count = geometry.attributes.position.count;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * size).fill(1), size));
  }
  if (!crowd) return new THREE.Mesh(geometry, material);
  const mesh = new THREE.InstancedMesh(geometry, material, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  if (tinted) mesh.setColorAt(0, new THREE.Color());
  return mesh;
}

export function standIns(world, kinds) {
  const group = new THREE.Group();
  group.name = 'Stand-ins';
  group.visible = false;
  const leavers = [];
  for (const kind of kinds) {
    if (!kind) continue;
    if (kind.object) leavers.push(kind);
    group.add(kind.object ?? (Array.isArray(kind) ? box(...kind) : kind));
  }
  world.scene.add(group);
  return {
    objects: [group],
    dispose() {
      group.removeFromParent();
      for (const { object, dispose } of leavers) {
        object.removeFromParent();
        dispose();
      }
      group.traverse(o => {
        if (!o.isSkinnedMesh) o.geometry?.dispose(); // a skin's is the character's
        for (const material of [o.material].flat()) material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
    },
  };
}
