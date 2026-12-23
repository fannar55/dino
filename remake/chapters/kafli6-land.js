// Little landmarks close to the camera. One batch per kind of rock or plant.
import * as T from 'three';
import { removeArt } from './kafli4-breeze.js';
import { FORD, SLOPE } from './kafli6-route.js';
import { paintedLand, blocksCrossing } from './kafli6-garden.js';

const { sin, cos, PI } = Math;
const tau = 2 * PI,
  V = T.Vector3;
export const LAKE = [-495, 632];
export const FLYBY = [-1570, 250];

const stone = (bright = false) => new T.MeshStandardMaterial({ roughness: 0.89, flatShading: true, ...(bright && { emissive: 0x52353e }) });
/** The rocks and the flowers below, for the chapter's stand-ins (engine/stand-ins.js). */
export const landKinds = () => [[stone(), { crowd: true, tinted: true }]];

export function mountainLand(c) {
  const painted = paintedLand(c);
  if (painted) return painted;
  const { world } = c,
    { heightAt } = world,
    root = new T.Group();
  root.name = 'Fjallablóm og stuðlaberg';
  const rocks = [],
    scree = [],
    stalks = [],
    petals = [],
    tips = [],
    touches = [];
  const tmp = new T.Object3D();
  let seed = 5011;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function put(set, p, h, w, d, color, lean = 0, turn = 0, z = 0) {
    tmp.position.copy(p);
    tmp.scale.set(w, h, d);
    tmp.rotation.set(lean, turn, z);
    tmp.updateMatrix();
    set.push({ matrix: tmp.matrix.clone(), color: new T.Color(color) });
  }
  function garden(x, z, tree = false) {
    const p = new V(x, heightAt(x, z), z);
    const tall = 0.76 + r() * 0.82;
    const spin = Math.abs(sin(x * 49.2 + z * 13.8)) * tau;
    const touch = { p: p.clone(), tree, size: tall, items: [] };
    const starts = [stalks.length, petals.length, tips.length];
    if (tree) {
      put(stalks, p.clone().add(new V(0.23, 1.35, 0)), 3, 0.18, 0.18, 0x70444b, 0, 0, -0.17);
      for (let j = 0; j < 6; j++) {
        const a = (tau * j) / 6;
        put(
          tips,
          p.clone().add(new V(0.63 + cos(a) * 0.67, 2.4 + r() * 1.23, sin(a) * 0.6)),
          0.75,
          0.97,
          0.84,
          [0x4c8977, 0x6ba07a, 0x45736d][j % 3],
          0.1,
          a,
          0.24
        );
      }
      touch.p.y += 2.72;
      touch.p.x += 0.6;
    } else {
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8 + spin;
        put(
          stalks,
          p.clone().add(new V(0.22 * cos(a), 0.16, 0.22 * sin(a))),
          0.55 + r() * 0.41,
          0.046,
          0.09,
          i % 2 ? 0x7d985c : 0x4c8f73,
          0.49 + r() * 0.5,
          a,
          0.26
        );
      }
      for (let j = 0; j < 3; j++) {
        const a = j * 2.094 + spin,
          q = p.clone().add(new V(0.21 * cos(a), 0.49 * tall + r() * 0.22, 0.21 * sin(a)));
        put(stalks, q.clone().lerp(p, 0.5), q.y - p.y, 0.026, 0.026, 0x769958, 0.14, a, -0.2);
        for (let i = 0; i < 5; i++) {
          const b = (i * tau) / 5;
          put(
            petals,
            q.clone().add(new V(0.092 * cos(b), 0.028, 0.092 * sin(b))),
            0.065,
            0.128,
            0.077,
            [0xb2cfff, 0xffcb96, 0xdfb2ff, 0xffb7bf][(j + Math.floor(spin)) % 4],
            0,
            -b,
            0.29
          );
        }
        put(petals, q, 0.09, 0.087, 0.085, 0xffcb53);
      }
      touch.p.y += 0.57 * tall;
    }
    for (const [i, set] of [stalks, petals, tips].entries()) {
      if (set.length > starts[i]) touch.items.push({ set, start: starts[i], end: set.length });
    }
    touches.push(touch);
  }
  function bluff(x, z, h, size) {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        w = size * (0.47 + 0.31 * r()),
        high = h * (0.24 + 0.52 * r());
      const b = x + size * cos(a) * r(),
        d = z + size * sin(a) * r(),
        y = heightAt(b, d);
      const tilt = 0.17 * sin(x * 0.32 + z * 0.13) + 0.043 * cos(a);
      put(
        rocks,
        new V(b, y + high * 0.34, d),
        high * 1.27,
        w,
        w * 0.91,
        [0x77718a, 0x554f69, 0x55596b, 0x66687c][i % 4],
        tilt,
        0.32 * a,
        -0.14
      );
      const q = new V(b + high * 0.08, y + high * 0.89, d + high * tilt * 0.5);
      if (i % 3 !== 0) put(scree, q, 0.24 * w, w * 0.95, w * 0.84, i % 2 ? 0x68805c : 0x516961, tilt, 0.32 * a, -0.14);
      put(scree, new V(b + cos(a) * w, y + 0.11, d + sin(a) * w), w * 0.61, w * 0.92, w * 0.79, 0x665e75, a, tilt);
      touches.push({ p: new V(b, y + high * 0.52, d), size: Math.max(w, high * 0.43), rock: true });
    }
  }
  if (world.location === 'hlid') {
    for (let i = 0; i < 66; i++) {
      const z = 119 + r() * 47,
        x = SLOPE.from.at[0] + (160 - z) * 0.16;
      const side = i % 4 ? -1 : 1;
      garden(x + side * (3 + r() * (side > 0 ? 1.7 : 5)), z, i % 7 === 1 && side < 0);
    }
    for (let i = 0; i < 15; i++) bluff(-2405 + r() * 5, 110 + i * 4.6, 2 + r() * 6, 1.4 + r() * 2.2);
  } else if (world.location === 'ardalur') {
    for (let i = 0; i < 34; i++) {
      const [x, z] = i % 2 ? FORD.from : FORD.to;
      const px=x+r()*25-12, pz=z+(i%2 ? -1 : 1)*(3+r()*3);
      garden(px,pz,i%7===0 && !blocksCrossing(px,pz));
    }
  } else if (world.location === 'sky') {
    for (let i = 0; i < 28; i++) {
      const a = (i * tau) / 28;
      if (i % 3 === 0) bluff(12 + cos(a) * 66, 10 + sin(a) * 66, 4 + r() * 8, 3 + r() * 6);
    }
    for (let i = 0; i < 30; i++) {
      const x = -35 + r() * 49,
        z = x * 0.72 + (i % 2 ? -1 : 1) * (7 + r() * 2);
      garden(x, z);
    }
  } else if (world.location === 'toppur') {
    const [x, z] = c.topStop.at;
    for (let i = 0; i < 34; i++) {
      const a = (i * tau) / 34,
        d = 10 + r() * 7;
      garden(x + cos(a) * d, z + sin(a) * d);
    }
  }
  function batch(set, geometry, bright = false) {
    if (!set.length) {
      geometry.dispose();
      return;
    }
    const mesh = new T.InstancedMesh(geometry, stone(bright), set.length);
    set.mesh = mesh;
    set.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  batch(rocks, new T.CylinderGeometry(0.76, 1, 1, 6));
  batch(scree, new T.IcosahedronGeometry(1, 0));
  batch(stalks, new T.CylinderGeometry(0.5, 1, 1, 5));
  batch(petals, new T.IcosahedronGeometry(1, 0), true);
  batch(tips, new T.IcosahedronGeometry(1, 1));
  world.scene.add(root);
  const rotate = new T.Matrix4(),
    back = new T.Matrix4(),
    composed = new T.Matrix4();
  return {
    touches,
    update(time) {
      for (const obj of touches) {
        if (!obj.items) continue;
        const { p, tree } = obj,
          pulse = time - (obj.hit ?? -99);
        if (c.reduced && pulse > 1 && !obj.moved) continue;
        const active = pulse < 1;
        if (!tree && !active && !obj.moved) continue;
        obj.moved = active;
        const a = c.reduced
          ? 0
          : (tree ? 0.054 * sin(time * 1.68 + p.z) : 0) + (active ? 0.21 * sin(10 * pulse) * (1 - pulse) : 0);
        const y = p.y - (tree ? 2.7 : 0.6);
        rotate.makeRotationZ(a).setPosition(p.x, y, p.z);
        rotate.multiply(back.makeTranslation(-p.x, -y, -p.z));
        for (const { set, start, end } of obj.items) {
          for (let i = start; i < end; i++) set.mesh.setMatrixAt(i, composed.multiplyMatrices(rotate, set[i].matrix));
          set.mesh.instanceMatrix.needsUpdate = true;
        }
      }
    },
    dispose() {
      removeArt(root);
    },
  };
}
