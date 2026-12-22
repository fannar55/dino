// The babies of the old world: a little Mosi whose horns are stubs, grow, bend back and at last forward, and a tiny Slóeðla with a bump
// where her crest will be. Each is a rig of its own with a skin of its own, so that the friends on the yard keep theirs. They are kept on
// `film` between looks at the shots.
import * as T from 'three';
import { createCast } from '../../../chapters/ferdin-cast.js';

const { sin, cos, abs, min, max } = Math, V3 = (...a) => new T.Vector3(...a);
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

/** A second rig of a friend with a skin that can be shaped. */
function rig(film, name) {
  const kept = film.young ??= new Map(); if (kept.has(name)) return kept.get(name);
  const { friends, stage } = film, cast = createCast({ actors: new Map([[name, friends.world.actors.get(name)]]) }, stage.scene), h = friends.heights[name];
  const pose = ({ scale = 1, ...o } = {}) => { const root = cast.pose(name, { rim: 0, clip: 'idle', time: 0, x: 0, y: 0, z: 0, yaw: 0, ...o, h: h * scale }); film.later(() => cast.begin()); return root; };
  const root = pose(); let body = null; root.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.isSkinnedMesh && !body) body = o; });
  const g = body.geometry = body.geometry.clone(); root.updateMatrixWorld(true);
  const n = g.attributes.position.count, at0 = new Float32Array(n * 3), nor0 = new Float32Array(n * 3), stands = [];
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { at0[i * 3 + k] = g.attributes.position.getComponent(i, k); nor0[i * 3 + k] = g.attributes.normal.getComponent(i, k); } stands.push(body.localToWorld(body.getVertexPosition(i, V3()))); }
  g.setAttribute('position', new T.BufferAttribute(at0.slice(), 3)); g.setAttribute('normal', new T.BufferAttribute(nor0.slice(), 3));
  const nearest = p => stands.reduce((best, q, i) => (q.distanceToSquared(p) < stands[best].distanceToSquared(p) ? i : best), 0);
  /** From the skin at rest to where it stands, for what `bone` carries alone. */
  const carried = bone => { const { skeleton } = body, k = skeleton.bones.findIndex(b => b.name === bone); return skeleton.bones[k].matrixWorld.clone().multiply(skeleton.boneInverses[k]).multiply(body.bindMatrix); };
  const one = { pose, body, n, at0, nor0, stands, nearest, head: carried('Head'), at: i => body.localToWorld(body.getVertexPosition(i, V3())) };
  kept.set(name, one);
  return one;
}

/**
 * A horn of `r`: `tip` and `foot` are its ends on the friend standing on the origin, `back` a place on the side it bends to, `across` the
 * direction from one side of the head to the other. `shape({ long, bend, wide })` gives every corner of it its place: the horn's length
 * (1 is the grown one), how many degrees it bends to `back` from foot to tip, and how thick it is towards the tip.
 */
function horn(r, { tip, foot, back, across }) {
  const top = V3(...tip), root = V3(...foot), axis = top.clone().sub(root), L = axis.length(); axis.multiplyScalar(1 / L);
  const side = V3(...across).normalize(), toward = V3(...back).sub(root); toward.addScaledVector(side, -toward.dot(side)); toward.addScaledVector(axis, -toward.dot(axis)).normalize();
  const third = V3().crossVectors(axis, toward), turned = new T.Quaternion(), size = V3(); r.head.decompose(V3(), turned, size); const home = r.head.clone().invert(), upright = turned.clone().invert();
  const all = r.stands.map((p, i) => { const q = p.clone().sub(root); return { i, u: q.dot(axis) / L, o: [q.dot(toward), q.dot(third)] }; }).filter(c => c.u > 0 && c.u < 1.2 && Math.hypot(...c.o) < 0.42);
  // slice by slice: where its middle is (the grown horn is a little crooked) and how thick it is there
  const slices = Array.from({ length: 13 }, (_, k) => { const at = all.filter(c => abs(c.u - k / 10) < 0.06 && Math.hypot(...c.o) < 0.3), ends = j => at.reduce(([a, b], c) => [min(a, c.o[j]), max(b, c.o[j])], [9, -9]); if (k < 2 || at.length < 4) return null; const [a, b] = [ends(0), ends(1)]; return { m: [(a[0] + a[1]) / 2, (b[0] + b[1]) / 2], r: max(a[1] - a[0], b[1] - b[0]) / 2 }; });
  slices[0] = { m: [0, 0], r: slices[2].r + 0.06 }; slices[1] = { m: slices[2].m.map(v => v / 2), r: slices[2].r + 0.03 }; for (let k = 3; k < 13; k++) slices[k] ??= slices[k - 1];
  const slice = u => { const x = min(11.999, max(0, u * 10)), k = Math.floor(x), f = x - k, a = slices[k], b = slices[k + 1]; return { m: [a.m[0] + (b.m[0] - a.m[0]) * f, a.m[1] + (b.m[1] - a.m[1]) * f], r: a.r + (b.r - a.r) * f }; };
  const corners = all.map(c => { const { m, r: thick } = slice(c.u), n = V3(r.nor0[c.i * 3], r.nor0[c.i * 3 + 1], r.nor0[c.i * 3 + 2]).applyQuaternion(turned); return { ...c, m, n: [n.dot(axis), n.dot(toward), n.dot(third)], w: 1 - smooth((Math.hypot(c.o[0] - m[0], c.o[1] - m[1]) - thick - 0.03) / 0.1) }; }).filter(c => c.w > 0);
  const p = V3(), q = V3(), a = V3(), b = V3();
  return ({ long: l = 1, bend = 0, wide = 1 }) => {
    const pos = r.body.geometry.attributes.position, nor = r.body.geometry.attributes.normal, own = L * l, turn = bend * Math.PI / 180, k = turn / own, straight = smooth((1 - l) / 0.4);
    for (const { i, u, o, m, n, w } of corners) {
      const s = u * own, f = k * s, c = cos(f), z = sin(f), ahead = abs(k) < 1e-6 ? s : z / k, off = abs(k) < 1e-6 ? 0 : (1 - c) / k, r0 = wide + (1 - wide) * (1 - min(1, u)) ** 2;
      a.copy(axis).multiplyScalar(c).addScaledVector(toward, z); b.copy(toward).multiplyScalar(c).addScaledVector(axis, -z); // along the horn here, and to its back
      p.copy(root).addScaledVector(axis, ahead).addScaledVector(toward, off).addScaledVector(b, (o[0] - m[0]) * r0 + m[0] * (1 - straight)).addScaledVector(third, (o[1] - m[1]) * r0 + m[1] * (1 - straight)).applyMatrix4(home);
      q.copy(a).multiplyScalar(n[0] / max(0.3, l)).addScaledVector(b, n[1] / r0).addScaledVector(third, n[2] / r0).normalize().applyQuaternion(upright);
      pos.setXYZ(i, r.at0[i * 3] + (p.x - r.at0[i * 3]) * w, r.at0[i * 3 + 1] + (p.y - r.at0[i * 3 + 1]) * w, r.at0[i * 3 + 2] + (p.z - r.at0[i * 3 + 2]) * w);
      nor.setXYZ(i, r.nor0[i * 3] + (q.x - r.nor0[i * 3]) * w, r.nor0[i * 3 + 1] + (q.y - r.nor0[i * 3 + 1]) * w, r.nor0[i * 3 + 2] + (q.z - r.nor0[i * 3 + 2]) * w);
    }
    pos.needsUpdate = nor.needsUpdate = true;
  };
}

/** Ferns round a baby in the old world, rows of [x, z, height, turn]: they are up to his chin when he is little and up to his ankles when he is grown. */
export function ferns(film, rows, heightAt) {
  let mesh = (film.young ??= new Map()).get('ferns');
  if (!mesh) {
    let plant = null; film.old.group.traverse(o => { if (o.isInstancedMesh && o.count > 60 && !plant) plant = o; });
    mesh = new T.InstancedMesh(plant.geometry, plant.material, 24); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; film.old.group.add(mesh); film.young.set('ferns', mesh);
  }
  const m = new T.Matrix4(), q = new T.Quaternion(), up = V3(0, 1, 0);
  rows.forEach(([x, z, h, turn = 0], i) => mesh.setMatrixAt(i, m.compose(V3(x, heightAt(x, z) - 0.03 * h, z), q.setFromAxisAngle(up, turn), V3(h, h, h))));
  mesh.count = rows.length; mesh.instanceMatrix.needsUpdate = true; mesh.visible = true; film.later(() => { mesh.visible = false; });
}

/** Little Mosi: pose(options as friends.pose, `scale` 1 is grown), horns({ long, bend, wide }), nose() where the small horn's tip is now. */
export function youngMosi(film) {
  const r = rig(film, 'mosi'), back = [3.12, 4.46, 0.0], across = [0.43, 0, 0.9];
  r.brows ??= [[[4.69, 3.95, -0.06], [4.03, 3.24, 0.02]], [[4.13, 4.12, -1.03], [3.60, 3.36, -0.76]]].map(([tip, foot]) => horn(r, { tip, foot, back, across }));
  r.tip ??= r.nearest(V3(4.57, 3.0, -0.86));
  return { pose: r.pose, horns: shape => { for (const one of r.brows) one(shape); }, nose: () => r.at(r.tip) };
}

/** Tiny Slóeðla: where her crest will be there is only a bump; `long` is what is left of the crest's length. */
export function youngSloedla(film, long = 0.07) {
  const r = rig(film, 'sloedla');
  if (!r.bump) {
    r.bump = true;
    // the middle of the grown crest from the skull to its end (measured on her standing on the origin)
    const line = [[2.15, 4.22], [1.85, 4.5], [1.5, 4.7], [1.1, 4.8], [0.75, 4.74], [0.5, 4.55], [0.38, 4.38]], legs = line.slice(1).map(([x, y], i) => { const [a, b] = line[i], l = Math.hypot(x - a, y - b); return { a, b, l, d: [(x - a) / l, (y - b) / l] }; }), S = legs.reduce((sum, g) => sum + g.l, 0);
    const spot = s => { for (const [i, g] of legs.entries()) { if (s <= g.l || i === legs.length - 1) return { x: g.a + g.d[0] * s, y: g.b + g.d[1] * s, d: g.d }; s -= g.l; } };
    const nearest = (x, y) => { let best = null, gone = 0; for (const [i, g] of legs.entries()) { const along = (x - g.a) * g.d[0] + (y - g.b) * g.d[1], s = min(i === legs.length - 1 ? 9 : g.l, i ? max(0, along) : along), far = Math.hypot(x - g.a - g.d[0] * max(0, min(g.l, s)), y - g.b - g.d[1] * max(0, min(g.l, s))); if (!best || far < best.far - 1e-6) best = { far, s: gone + s }; gone += g.l; } return best.s; };
    const turned = new T.Quaternion(), size = V3(); r.head.decompose(V3(), turned, size); const home = r.head.clone().invert(), upright = turned.clone().invert(), pos = r.body.geometry.attributes.position, nor = r.body.geometry.attributes.normal, p = V3(), q = V3();
    r.stands.forEach((at, i) => {
      if (at.x > 2.75 || at.y < 4.03 + 0.12 * max(0, 1.95 - at.x) || Math.abs(at.z) > 0.6) return;
      const s = nearest(at.x, at.y); if (s <= 0) return; const e = min(1, s / S), here = spot(min(s, S)), there = spot(e * S * long), n = [-here.d[1], here.d[0]], off = (at.x - here.x) * n[0] + (at.y - here.y) * n[1], N2 = [-there.d[1], there.d[0]], dome = Math.sqrt(max(0, 1 - e * e)), side = Math.hypot(off, at.z) || 1;
      p.set(there.x + N2[0] * off * dome, there.y + N2[1] * off * dome, at.z * dome).applyMatrix4(home); q.set(N2[0] * off / side * dome + there.d[0] * e, N2[1] * off / side * dome + there.d[1] * e, at.z / side * dome).normalize().applyQuaternion(upright);
      const w = smooth(s / 0.12); pos.setXYZ(i, r.at0[i * 3] + (p.x - r.at0[i * 3]) * w, r.at0[i * 3 + 1] + (p.y - r.at0[i * 3 + 1]) * w, r.at0[i * 3 + 2] + (p.z - r.at0[i * 3 + 2]) * w); nor.setXYZ(i, r.nor0[i * 3] + (q.x - r.nor0[i * 3]) * w, r.nor0[i * 3 + 1] + (q.y - r.nor0[i * 3 + 1]) * w, r.nor0[i * 3 + 2] + (q.z - r.nor0[i * 3 + 2]) * w);
    });
    pos.needsUpdate = nor.needsUpdate = true; r.top = r.nearest(V3(1.9, 4.45, 0.05)); r.nose = r.nearest(V3(3.5, 3.2, 0));
  }
  return { pose: r.pose, top: () => r.at(r.top), nose: () => r.at(r.nose) };
}
