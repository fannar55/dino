// The goldcrest that hides in every scene: the AssetHub model (2026-12-22, one mesh, no bones) with four soft bones laid in it by place,
// so that it can turn its head, flick its tail, bob and hop. It is 9 cm from beak to tail, faces +x and stands on the origin.
// The file is not in the repository: qa/remake/bekkjarmynd/modul/glokollur.glb, a copy in C:/Risaeðla/geymsla/tripo/bekkjarmynd.
import * as T from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { simplify } from '../../engine/simplify.js';

const FILE = new URL('../../../qa/remake/bekkjarmynd/modul/glokollur.glb', import.meta.url).href;
const LONG = 0.09, { PI } = Math, rad = d => d * PI / 180;
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// Joints, in the model's own lengths (beak to tail is 1): legs (still), body, head, tail.
const JOINTS = [[0.17, -0.297, 0], [0.12, -0.14, 0], [0.22, 0.05, 0], [-0.13, 0.03, 0]];

/** `like`: one that is made already: this one gets its body and its feathers, with bones of its own (a whole flock then loads as one). */
export async function goldcrest(scene, like = null) {
  if (like) return assemble(scene, like.made);
  const { scene: file } = await new GLTFLoader().loadAsync(FILE);
  let source = null; file.updateMatrixWorld(true); file.traverse(o => { if (o.isMesh) source ??= o; });
  const g = source.geometry, n = g.attributes.position.count, v = new T.Vector3(), turn = new T.Matrix3().getNormalMatrix(source.matrixWorld);
  const box = new T.Box3().setFromObject(file, true), middle = box.getCenter(new T.Vector3()), long = box.max.x - box.min.x;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(source.matrixWorld).sub(middle).divideScalar(long).toArray(P, i * 3);
    v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(turn).normalize().toArray(N, i * 3);
  }
  const floor = (box.min.y - middle.y) / long, [thin] = simplify(P, g.index.array, { levels: [{ ratio: 0.16, maxError: 0.004 }] });
  const J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], leg = 1 - smooth(floor + 0.06, floor + 0.16, y);
    const tail = (1 - leg) * (1 - smooth(-0.26, -0.13, x)), head = (1 - leg - tail) * smooth(0.02, 0.2, y + (x - 0.2) * 0.35);
    J.set([0, 1, 2, 3], i * 4); W.set([leg, 1 - leg - tail - head, head, tail], i * 4);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(P, 3)); geometry.setAttribute('normal', new T.BufferAttribute(N, 3)); geometry.setAttribute('uv', g.attributes.uv.clone());
  geometry.setAttribute('skinIndex', new T.BufferAttribute(J, 4)); geometry.setAttribute('skinWeight', new T.BufferAttribute(W, 4));
  geometry.setIndex(new T.BufferAttribute(new Uint32Array(thin.corners), 1));
  const map = source.material.map; map.anisotropy = 8;
  return assemble(scene, { geometry, floor, triangles: thin.corners.length / 3, material: new T.MeshStandardMaterial({ map, roughness: 0.72, envMapIntensity: 0.8 }) });
}

function assemble(scene, made) {
  const { geometry, floor, material } = made, bones = JOINTS.map(() => new T.Bone()), at = JOINTS.map(j => new T.Vector3(...j)), rest = [at[0], at[1].clone().sub(at[0]), at[2].clone().sub(at[1]), at[3].clone().sub(at[1])];
  bones[0].add(bones[1]); bones[1].add(bones[2], bones[3]);
  bones.forEach((b, i) => b.position.copy(rest[i]));
  const mesh = new T.SkinnedMesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const model = new T.Group(), group = new T.Group();
  model.add(bones[0], mesh); model.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones), new T.Matrix4());
  model.position.set(-JOINTS[0][0], -floor, 0); // its feet on the group's origin
  group.add(model); group.visible = false; scene.add(group);
  return {
    group, made, triangles: made.triangles,
    /** `yaw` as the friends' (0 faces +x, 90 the viewer); `turn`, `look`: its head; `tail`, `tilt`: up; `crouch` 0 to 1; `size` over 1 is larger than life. */
    set(x, y, z, yaw = 60, { tilt = 0, turn: head = 0, look = 0, tail = 0, roll = 0, crouch = 0, size = 1 } = {}) {
      group.visible = true;
      group.position.set(x, y, z); group.scale.setScalar(LONG * size); group.rotation.set(0, -rad(yaw), 0);
      bones[1].position.copy(rest[1]).y -= 0.05 * crouch; bones[1].rotation.set(rad(roll), 0, rad(tilt - 14 * crouch));
      bones[2].rotation.set(0, -rad(head), rad(look), 'YZX'); bones[3].rotation.set(0, 0, -rad(tail));
      group.updateMatrixWorld(true);
      return group;
    },
    /** Sitting and looking about, as small birds do: quick turns, still between them. `seed` tells one place from another. */
    sit(t, x, y, z, yaw, { seed = 0, ...o } = {}) {
      const beat = t * 1.15 + seed * 3.7, k = Math.floor(beat), quick = smooth(0, 0.14, beat - k), pick = i => { const s = Math.sin((i + seed * 17.3) * 91.7) * 4375.85; return (s - Math.floor(s)) * 2 - 1; };
      const a = pick(k - 1), b = pick(k), flick = Math.max(0, 1 - Math.abs(beat - k - 0.2) / 0.09) * (pick(k + 40) > 0.1 ? 1 : 0);
      return this.set(x, y, z, yaw, { turn: (a + (b - a) * quick) * 48, look: (pick(k + 7) - 0.2) * 14 * quick, tail: 16 * flick, crouch: 0.35 * flick, ...o });
    },
    hide() { group.visible = false; },
  };
}
