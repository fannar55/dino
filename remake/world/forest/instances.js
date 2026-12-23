import * as THREE from 'three';

// A place's small things in one instanced mesh (chapter 1's wayside flowers and stones), drawn only where the camera sees them. three
// culls an instanced mesh whole or not at all, so everything behind the camera would go through the vertex shader in every frame. The
// instances are put in order by where they stand, a square of CELL metres at a time, and the forest's cull (world/forest/forest.js
// addInstances) moves the squares in view to the front of the buffers and draws that many.
//
//   groupInstances(mesh)                    the squares of a finished InstancedMesh (its matrices and colours set): mesh.userData.squares
//   cullInstances(mesh, frustum, from)      draws the squares in the frustum, each no farther than its largest thing can be seen
const CELL = 4; // m
const SEEN = 620; // times its own size: farther off a thing is under a pixel and a half on the tablet
const box = new THREE.Box3(), at = new THREE.Vector3(), matrix = new THREE.Matrix4(), sphere = new THREE.Sphere();

export function groupInstances(mesh) {
  const matrices = mesh.instanceMatrix.array.slice(0, mesh.count * 16), colours = mesh.instanceColor?.array.slice(0, mesh.count * 3) ?? null;
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const reach = mesh.geometry.boundingSphere.radius + mesh.geometry.boundingSphere.center.length(), squares = new Map();
  for (let i = 0; i < mesh.count; i++) {
    matrix.fromArray(matrices, i * 16);
    at.setFromMatrixPosition(matrix);
    const key = `${Math.floor(at.x / CELL)},${Math.floor(at.z / CELL)}`;
    const square = squares.get(key) ?? squares.set(key, { of: [], size: 0 }).get(key);
    square.of.push(i);
    square.size = Math.max(square.size, reach * matrix.getMaxScaleOnAxis());
  }
  const list = [];
  let start = 0;
  for (const { of, size } of squares.values()) {
    box.makeEmpty();
    for (const i of of) box.expandByPoint(at.fromArray(matrices, i * 16 + 12));
    const round = box.getBoundingSphere(new THREE.Sphere());
    round.radius += size;
    list.push({ start, count: of.length, sphere: round, far: size * SEEN });
    of.forEach((i, k) => {
      mesh.instanceMatrix.array.set(matrices.subarray(i * 16, i * 16 + 16), (start + k) * 16);
      if (colours) mesh.instanceColor.array.set(colours.subarray(i * 3, i * 3 + 3), (start + k) * 3);
    });
    start += of.length;
  }
  mesh.userData.squares = { list, matrices: mesh.instanceMatrix.array.slice(), colours: mesh.instanceColor?.array.slice() ?? null, drawn: null };
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceMatrix.needsUpdate = true;
  if (colours) {
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.frustumCulled = false; // it is culled here
  return mesh;
}

/** `turn`: metres of slack a metre away, for a camera that turns between two culls (batch.js cullBatches). Returns how many are drawn. */
export function cullInstances(mesh, frustum, from, margin = 1.5, turn = 0) {
  const { list, matrices, colours, drawn } = mesh.userData.squares;
  let n = 0, key = '';
  const keep = [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i], away = from.distanceTo(s.sphere.center);
    if (away - s.sphere.radius > s.far) continue;
    if (!frustum.intersectsSphere(sphere.set(s.sphere.center, s.sphere.radius + margin + turn * away))) continue;
    keep.push(s);
    key += i + ',';
  }
  if (key === drawn) return mesh.count;
  for (const s of keep) {
    mesh.instanceMatrix.array.set(matrices.subarray(s.start * 16, (s.start + s.count) * 16), n * 16);
    if (colours) mesh.instanceColor.array.set(colours.subarray(s.start * 3, (s.start + s.count) * 3), n * 3);
    n += s.count;
  }
  mesh.userData.squares.drawn = key;
  mesh.count = n;
  mesh.visible = n > 0;
  if (n) {
    for (const [a, itemSize] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) {
      if (!a) continue;
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * itemSize);
      a.needsUpdate = true;
    }
  }
  return n;
}
