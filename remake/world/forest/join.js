import * as THREE from 'three';
import { sideOf } from './batch.js';

// A place's plants in a handful of draw calls. The batcher (batch.js) merges them by band, sector and kind into some fifty meshes, of
// which a frame draws twenty to thirty, so that a small camera move changes only a few index buffers. But each of those draws sets its
// material's uniforms again, and on a tablet the processor pays more for that than the graphics card for the triangles. Here the meshes
// of one material stand in one geometry. The batcher's own go on choosing what is seen (cullBatches and cullCasters, by the same ranges
// and signatures) but are not drawn: what they keep is copied into the joined index, the nearest first, so that what stands behind is
// thrown away before it is painted. The index has room for what is drawn, not for every plant at every level.
//
//   joinSteps(meshes) -> { drawn, joined }   (a generator, slices.js) the meshes to add to the scene in place of `meshes`: the joined
//                                            ones and those left as they were (cards, a mesh with a twin)
//   rebuildJoined(joined[i], from, split)    after a cull: copies what is kept if it changed; `from` the camera's place, `split` cullBatches'
const ROOM = 90000 * 3; // indices to begin with; it grows by half when a view needs more
const WITHOUT = { aGrow: [0, 0, 0, 32767] }; // what a vertex shader reads where a mesh lacks the attribute: 0, 0, 0, 1

export function* joinSteps(meshes) {
  const groups = new Map(), drawn = [], joined = [];
  for (const mesh of meshes) {
    if (mesh.userData.cards || mesh.userData.twin || mesh.userData.twinOf) { drawn.push(mesh); continue; }
    const key = [mesh.material.uuid, mesh.receiveShadow, mesh.castShadow, mesh.customDepthMaterial?.uuid].join();
    (groups.get(key) ?? groups.set(key, []).get(key)).push(mesh);
  }
  for (const members of groups.values()) {
    if (members.length < 2) { drawn.push(...members); continue; }
    const geometry = new THREE.BufferGeometry(), first = members[0];
    let vertices = 0;
    const shapes = new Map(); // attribute -> one that has it, for its type
    for (const m of members) {
      vertices += m.geometry.getAttribute('position').count;
      for (const [name, a] of Object.entries(m.geometry.attributes)) if (!shapes.has(name)) shapes.set(name, a);
    }
    for (const [name, like] of shapes) {
      // a direction needs no 32 bits an axis: a byte each is within half a degree, and the four are read in one go
      const small = name === 'normal', items = small ? 4 : like.itemSize;
      const array = small ? new Int8Array(vertices * 4) : new like.array.constructor(vertices * items);
      let at = 0;
      for (const m of members) {
        const a = m.geometry.getAttribute(name), count = m.geometry.getAttribute('position').count;
        if (small) for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) array[(at + i) * 4 + k] = Math.round(a.array[i * 3 + k] * 127);
        else if (a) array.set(a.array, at * items);
        else if (WITHOUT[name]) for (let i = 0; i < count; i++) array.set(WITHOUT[name], (at + i) * items);
        at += count;
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(array, items, small || like.normalized));
      yield; // an attribute at a time
    }
    const join = { mesh: null, members, list: [], dirty: true, sides: 0 };
    let base = 0;
    for (const m of members) {
      const { cull } = m.userData;
      for (const r of cull.ranges) Object.assign(r, { master: cull.master, base, side: 0, away: 0 });
      cull.join = join;
      base += m.geometry.getAttribute('position').count;
      m.geometry.dispose();
      m.geometry = geometry;
    }
    roomFor(geometry, ROOM);
    geometry.setDrawRange(0, 0);
    const mesh = join.mesh = new THREE.Mesh(geometry, first.material);
    mesh.name = `Forest ${first.castShadow ? 'casters' : 'plants'} ${first.userData.kind}${first.receiveShadow ? '' : ' far'}`;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = Math.min(...members.map(m => m.renderOrder));
    if (first.customDepthMaterial) mesh.customDepthMaterial = first.customDepthMaterial;
    mesh.frustumCulled = false; // its index holds only what is in view
    mesh.visible = false; // until the first cull
    mesh.userData = { kind: first.userData.kind, caster: first.castShadow, triangles: members.reduce((n, m) => n + m.userData.triangles, 0), cull: { submitted: 0 } };
    drawn.push(mesh);
    joined.push(join);
    yield;
  }
  return { drawn, joined };
}

function roomFor(geometry, count) {
  const index = new THREE.BufferAttribute(new Uint32Array(count), 1);
  index.setUsage(THREE.DynamicDrawUsage);
  geometry.setIndex(index);
}

export function rebuildJoined(join, from, split = null) {
  const { mesh, members, list } = join;
  let sides = split ? 3 : 7;
  list.length = 0;
  for (const m of members) {
    if (m.userData.hidden) continue;
    for (const r of m.userData.cull.kept) {
      r.side = split ? sideOf(r.sphere, split) : 0;
      sides = (Math.imul(sides, 31) + r.side + 2) | 0;
      list.push(r);
    }
  }
  if (!join.dirty && sides === join.sides) return mesh.userData.cull.submitted;
  join.dirty = false;
  join.sides = sides;
  let total = 0;
  for (const r of list) {
    r.away = from.distanceTo(r.sphere.center) - r.sphere.radius;
    total += r.count;
  }
  list.sort((a, b) => a.side - b.side || a.away - b.away);
  if (total > mesh.geometry.index.array.length) roomFor(mesh.geometry, Math.ceil(total * 1.5));
  const { index } = mesh.geometry, out = index.array;
  let n = 0, nearEnd = 0, farStart = 0;
  for (const { master, base, start, count, side } of list) {
    for (let i = start, end = start + count; i < end; i++) out[n++] = master[i] + base;
    if (side <= 0) nearEnd = n;
    if (side < 0) farStart = n;
  }
  mesh.geometry.setDrawRange(0, n);
  if (n) {
    index.clearUpdateRanges();
    index.addUpdateRange(0, n);
    index.needsUpdate = true;
  }
  mesh.userData.split = split ? { nearEnd, farStart, end: n } : null;
  mesh.userData.cull.submitted = n / 3;
  if (!mesh.userData.caster) mesh.visible = n > 0; // (casters are shown by the shadow pass)
  return n / 3;
}
