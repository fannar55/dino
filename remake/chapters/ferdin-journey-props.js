// The small stage for Egill's memories. Trees, rocks, fronds, footprints and glow flowers
// use the forest's own shapes. Each batch is filled from the song's second, even on a seek.
import * as THREE from 'three';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { addLeafletFrond, MeshBuilder } from '../world/forest/geometry.js';
import { buildSmallBloom } from '../world/props/glow-flower.js';
import { BLOBS } from '../world/props/footprints.js';
import { seededRandom } from '../engine/random.js';

const TAU = Math.PI * 2;
const gold = 0xffcd6b;
const WATER = -2.42;
const DEPTH = 936 / 1681; // the map in Landkönnuðabókin

// The forest batches normally apply sRGB conversion, ambient occlusion and scale. Here
// put the same colours on the vertices, with the origin at the base, one stage unit tall.
export function plantGeometry(model) {
  const positions = [], normals = [], colours = [], indices = [];
  const c = new THREE.Color();
  for (const part of [model.solid, model.thin]) {
    if (!part) continue;
    const first = positions.length / 3;
    for (let i = 0; i < part.pos.length; i += 3) {
      for (let k = i; k < i + 3; k++) {
        positions.push(part.pos[k] / model.height);
        normals.push(part.nrm[k]);
      }
      c.fromArray(part.col, i).convertSRGBToLinear().multiplyScalar(0.5 + 0.5 * part.exp[i / 3]);
      colours.push(c.r, c.g, c.b);
    }
    for (const index of part.idx) indices.push(first + index);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(indices);
  return g;
}

// On the dew and eye close-ups a single fern leaf can fill half the screen. Use
// separate leaflets with space between them for these, not the distant rosette.
export function foregroundFrond() {
  const thin = new MeshBuilder();
  addLeafletFrond(thin, {
    base: [0, 0, 0], dir: [0.12, 0.99, 0.01], length: 1, width: 0.22, arch: 1.07,
    droop: -0.5, leaflets: 22, forward: 0.67, sag: 0.32, rachis: 0.017,
    color: (t, edge) => [0.13 + 0.52 * t, 0.35 + t * 0.49 - 0.08 * Math.abs(edge), 0.11 + 0.13 * t],
  });
  return plantGeometry({ thin, height: 1 });
}

// Same pad and three toes as the trail in the mud. The golden rim makes them legible
// in the patches of sunlight on the path.
function printGeometry() {
  const pos = [], col = [], idx = [];
  const n = 28;
  for (const { x, z, rx, rz } of BLOBS) {
    const center = pos.length / 3;
    pos.push(x, 0, z);
    col.push(0.59, 0.17, 0.018);
    for (const r of [0.72, 0.88, 1]) {
      const shade = r === 1 ? [0.42, 0.14, 0.025] : r < 0.8 ? [1.0, 0.51, 0.045] : [1, 0.96, 0.56];
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n;
        const k = pos.length / 3, next = i === n - 1 ? k - n + 1 : k + 1;
        pos.push(x + rx * r * Math.cos(a), 0, z + rz * r * Math.sin(a));
        col.push(...shade);
        if (r < 0.8) idx.push(center, k, next);
        else idx.push(k - n, k, next, k - n, next, next - n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// The pages open around the spine. The two halves sample one texture, shared with the
// shot of the whole route at the end. Nothing here changes its UV transform or lifetime.
function createBook(group, map) {
  const book = new THREE.Group();
  book.name = 'Landkönnuðabókin';
  group.add(book);
  const hinges = [];
  const cover = new THREE.MeshStandardMaterial({ color: 0x84472c, roughness: 0.79 });
  const edge = new THREE.MeshStandardMaterial({ color: 0xffdf9a, roughness: 0.62 });
  const paper = new THREE.MeshBasicMaterial({ map, color: 0xffefd7, toneMapped: false, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinges.push(hinge);
    book.add(hinge);
    const make = (g, m, x, y) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(side * x, y, 0);
      hinge.add(mesh);
      return mesh;
    };
    make(new THREE.BoxGeometry(0.528, 0.014, DEPTH + 0.067), cover, 0.264, -0.035);
    make(new THREE.BoxGeometry(0.519, 0.026, DEPTH + 0.041), edge, 0.26, -0.015);
    const g = new THREE.PlaneGeometry(0.5, DEPTH).rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (side < 0 ? 0 : 0.5));
    make(g, paper, 0.25, 0);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, DEPTH + 0.072, 12), cover);
  spine.rotation.x = Math.PI / 2;
  spine.position.y = -0.028;
  book.add(spine);

  function show(x, y, z, width, tilt, turn, open) {
    book.visible = true;
    book.position.set(x, y, z);
    book.rotation.set(tilt, turn, 0, 'YXZ');
    book.scale.setScalar(width);
    hinges[0].rotation.z = -(1 - open) * 1.53;
    hinges[1].rotation.z = -hinges[0].rotation.z;
    book.updateMatrix();
    return book;
  }
  return { book, show };
}

// A horizontal, depth-tested water surface. It only veils the parts below the surface
// (the stones' roots and Uggeðla swimming past). Its projected UVs follow the same crop
// as the painted river; the ripples near the lens move independently of the river bank.
function createWater(group) {
  const rows = 32;
  const geometry = new THREE.PlaneGeometry(1, 1, 1, rows);
  const { position, uv } = geometry.attributes;
  const material = new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0.81, color: 0xc3fff9, depthWrite: false, toneMapped: false,
  });
  const surface = new THREE.Mesh(geometry, material);
  surface.name = 'Áin';
  surface.frustumCulled = false;
  surface.renderOrder = 1;
  group.add(surface);
  function show(t, stage) {
    const map = stage.texture('river');
    if (!map) return;
    surface.visible = true;
    material.map = map;
    for (let i = 0; i <= rows; i++) {
      const u = i / rows;
      const v = 0.417 * (1 - u);
      const f = WATER / (10 * (v - 0.5));
      const ripple = stage.reduced ? 0 : 0.003 * u * Math.sin(61 * u - 2.8 * t);
      for (const side of [0, 1]) {
        const k = i * 2 + side;
        position.setXYZ(k, (side - 0.5) * stage.width * f, WATER, 18 * (1 - f));
        uv.setXY(k, side, v + ripple);
      }
    }
    position.needsUpdate = uv.needsUpdate = true;
  }
  return { surface, show };
}

export function createJourneyProps(group, map) {
  const rng = seededRandom('ferdin, fræ í bók');
  const species = createSpeciesLibrary(49913);
  const plants = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const soft = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, opacity: 0.76, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const batches = [];
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  function batch(name, count, geometry, material) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    batches.push(mesh);
    group.add(mesh);
    return (x, y, z, sx, sy, sz, rx, ry, rz, color = 0xffffff, parent) => {
      if (mesh.count === count || !(sx > 0 && sy > 0 && sz > 0)) return;
      transform.position.set(x, y, z);
      transform.rotation.set(rx, ry, rz, 'YXZ');
      transform.scale.set(sx, sy, sz);
      transform.updateMatrix();
      if (parent) transform.matrix.premultiply(parent.matrix);
      mesh.setMatrixAt(mesh.count, transform.matrix);
      mesh.setColorAt(mesh.count, tint.set(color));
      mesh.count++;
    };
  }
  const foliage = { frond: batch('Blað', 16, foregroundFrond(), plants) };
  for (const name of ['fern', 'treeFern', 'broadleaf', 'rock', 'log']) {
    const model = species.get(name, 0, name === 'fern' || name === 'rock' ? 0 : 1);
    foliage[name] = batch(name, 24, plantGeometry(model), plants);
  }
  const bloom = batch('Glóblóm', 280, buildSmallBloom(rng),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
  const print = batch('Slóð', 20, printGeometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
  const ripple = batch('Gárur', 24, new THREE.RingGeometry(0.966, 1, 56).rotateX(-Math.PI / 2), soft);
  const drop = batch('Dögg', 280, new THREE.SphereGeometry(1, 7, 5), soft);
  const leaf = batch('Lauf', 96, new THREE.SphereGeometry(1, 8, 4), new THREE.MeshLambertMaterial());
  const { book, show: openBook } = createBook(group, map);
  const { surface, show: water } = createWater(group);

  function begin() {
    book.visible = surface.visible = false;
    for (const mesh of batches) mesh.count = 0;
  }
  function finish() {
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }
  function dispose() {
    const materials = new Set();
    group.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.isMesh) {
        o.geometry.dispose();
        materials.add(o.material);
      }
    });
    for (const m of materials) m.dispose();
    group.removeFromParent();
    group.clear();
  }

  return {
    begin, finish, dispose, openBook, water,
    level: WATER,
    tree(page, x, z, h, angle, kind) {
      foliage[kind](x, 0, z, h, h, h, -0.34, angle, 0, 0xfffce5, page);
    },
    rock(x, y, z, width, height, angle) {
      foliage.rock(x, y, z, width * 0.4, height, width * 0.39, 0, angle, 0);
    },
    log(x, y, z, h) {
      foliage.log(x, y, z, h, h, h, 0, 1.19, 0);
    },
    fern(x, y, z, h, angle, sway = 0, color = 0xffffff) {
      foliage.fern(x, y, z, h, h, h, 0, angle, sway, color);
    },
    frond(x, y, z, h, angle, sway) {
      foliage.frond(x, y, z, h, h, h, 0.89, angle, sway);
    },
    bloom(x, y, z, size, angle, color = 0xffffff, tilt = 0.88) {
      bloom(x, y, z, size, size, size, tilt, 0, angle, color);
    },
    footprint(x, y, z, size, tilt, turn, color = 0xffffff) {
      print(x, y, z, size, size, size, tilt, turn, 0, color);
    },
    ripple(x, y, z, radius, color = gold, tilt = 0.25) {
      ripple(x, y, z, radius, radius, radius, tilt, 0, 0, color);
    },
    drop(x, y, z, size, color = gold, stretch = 1, roll = 0) {
      drop(x, y, z, size, size * stretch, size, 0, 0, roll, color);
    },
    leaf(x, y, z, size, phase, color) {
      leaf(x, y, z, size, size * 0.41, size * 0.11, phase, phase * 0.67, phase * 1.28, color);
    },
  };
}
