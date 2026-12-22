// What the wind carries: puffs of dust, leaves and grass, all from a store, placed anew for every picture.
import * as T from 'three';
import { painted } from './kit.js';
import { seededRandom } from '../../engine/random.js';

export function air(scene) {
  const r = seededRandom('ryk'), soft = painted(256, 256, (g, w) => {
    g.clearRect(0, 0, w, w);
    for (let i = 0; i < 26; i++) { const a = r() * 7, d = r() * w * 0.19, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, s = w * (0.12 + r() * 0.16), grad = g.createRadialGradient(x, y, 0, x, y, s); grad.addColorStop(0, 'rgba(255,255,255,.17)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grad; g.fillRect(0, 0, w, w); }
  });
  const store = { puff: [], leaf: [] }, used = { puff: 0, leaf: 0 };
  const take = (kind, make) => { const list = store[kind]; if (used[kind] === list.length) { const m = make(); m.frustumCulled = false; scene.add(m); list.push(m); } const m = list[used[kind]++]; m.visible = true; return m; };
  const blade = new T.BufferGeometry(); blade.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0, 0.04, 0.24, 0.5, 0.02, 0, 0, 0.04, -0.24], 3)); blade.setIndex([0, 1, 2, 0, 2, 3]); blade.computeVertexNormals();
  return {
    /** A puff of dust, `size` metres across. */
    puff(x, y, z, size, alpha, { tone = '#cfc6b4', turn = 0 } = {}) {
      if (alpha <= 0.004) return;
      const m = take('puff', () => new T.Sprite(new T.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, fog: true })));
      m.position.set(x, y, z); m.scale.setScalar(size); m.material.opacity = Math.min(1, alpha); m.material.color.set(tone).multiplyScalar(1.5); m.material.rotation = turn;
    },
    leaf(x, y, z, size, [rx, ry, rz], tone = '#7da23c') {
      const m = take('leaf', () => { const one = new T.Mesh(blade, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8 })); one.castShadow = true; return one; });
      m.position.set(x, y, z); m.scale.setScalar(size); m.rotation.set(rx, ry, rz); m.material.color.set(tone);
    },
    clear() { for (const kind of Object.keys(store)) { for (let i = 0; i < used[kind]; i++) store[kind][i].visible = false; used[kind] = 0; } },
  };
}
