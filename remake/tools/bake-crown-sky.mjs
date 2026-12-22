#!/usr/bin/env node
// Writes into assets/forest/skogur.glb, for every vertex of its trees, how much of the sky it sees past its own tree: 0 deep inside a
// crown, 1 on the outside. It goes into the alpha of COLOR_0, which was full everywhere and read by nobody, so the file does not grow.
// world/forest/painted.js reads it for a place with lush trees (config.js FOREST.lush), whose crowns get their depth from it.
//
//   node remake/tools/bake-crown-sky.mjs [--file remake/assets/forest/skogur.glb] [--out <the same>] [--check]
//
// 28 rays a vertex over the half of the sky its normal faces, weighed by the cosine, against the tree's own triangles. The trees are shared
// out over a few worker threads (some 20 s in all). --check only says what the file holds. Run it again whenever Blender makes new trees.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const TREES = ['lind', 'eik', 'almur', 'apaskott', 'barr', 'fen', 'myri', 'burkni', 'sagopalmi'];
const RAYS = 28;
const READ = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' };
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** A .glb's JSON and its binary part (a view on `bytes`). */
export function openGlb(bytes) {
  const length = bytes.readUInt32LE(12);
  return { json: JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')), bin: bytes.subarray(20 + length + 8) };
}
/** Where an accessor's values lie: { view, step, at(i, k), count, wide, type }. */
function accessor({ json, bin }, id) {
  const a = json.accessors[id], v = json.bufferViews[a.bufferView], wide = WIDE[a.type], step = v.byteStride ?? wide * SIZE[a.componentType];
  const view = new DataView(bin.buffer, bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0));
  return { view, count: a.count, wide, type: a.componentType, normalized: a.normalized, at: (i, k) => i * step + k * SIZE[a.componentType] };
}
function values(glb, id) {
  const a = accessor(glb, id), out = new Float64Array(a.count * a.wide);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.wide; k++) {
    const x = a.view[READ[a.type]](a.at(i, k), true);
    out[i * a.wide + k] = a.normalized ? Math.max(-1, x / MAX[a.type]) : x;
  }
  return out;
}
const treesOf = json => json.nodes.filter(n => TREES.includes(n.name?.split('-')[0]));

/** How much of the sky each vertex of `node` sees past its own tree (0 to 1). */
export function skyOf(glb, node) {
  const prim = glb.json.meshes[node.mesh].primitives[0], scale = node.scale ?? [1, 1, 1];
  const p = values(glb, prim.attributes.POSITION).map((x, i) => x * scale[i % 3]);
  const normal = values(glb, prim.attributes.NORMAL), index = values(glb, prim.indices);
  let low = Infinity, high = -Infinity;
  for (let i = 1; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); }
  const tall = high - low, T = new Float64Array(index.length * 3); // a corner and two edges a triangle
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    for (let k = 0; k < 3; k++) { T[i * 3 + k] = p[a + k]; T[i * 3 + 3 + k] = p[b + k] - p[a + k]; T[i * 3 + 6 + k] = p[c + k] - p[a + k]; }
  }
  const blocked = (ox, oy, oz, dx, dy, dz) => {
    for (let i = 0; i < T.length; i += 9) {
      const fx = T[i + 6], fy = T[i + 7], fz = T[i + 8], ex = T[i + 3], ey = T[i + 4], ez = T[i + 5];
      const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz;
      if (det < 1e-12 && det > -1e-12) continue;
      const inv = 1 / det, tx = ox - T[i], ty = oy - T[i + 1], tz = oz - T[i + 2], u = (tx * px + ty * py + tz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, w = (dx * qx + dy * qy + dz * qz) * inv;
      if (w < 0 || u + w > 1) continue;
      if ((fx * qx + fy * qy + fz * qz) * inv > tall * 1e-4) return true;
    }
    return false;
  };
  const rays = Array.from({ length: RAYS }, (_, i) => {
    const up = (i + 0.5) / RAYS, turn = i * 2.399963, r = Math.sqrt(up);
    return [r * Math.cos(turn), Math.sqrt(1 - up), r * Math.sin(turn)];
  });
  const sky = new Float64Array(p.length / 3);
  for (let v = 0; v < sky.length; v++) {
    const l = Math.hypot(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]) || 1;
    const nx = normal[v * 3] / l, ny = normal[v * 3 + 1] / l, nz = normal[v * 3 + 2] / l, off = tall * 0.006; // from a little outside its leaf
    let open = 0, all = 0;
    for (const [dx, dy, dz] of rays) {
      const f = nx * dx + ny * dy + nz * dz;
      if (f <= 0.02) continue;
      all += f;
      if (!blocked(p[v * 3] + nx * off, p[v * 3 + 1] + ny * off, p[v * 3 + 2] + nz * off, dx, dy, dz)) open += f;
    }
    sky[v] = all > 0 ? open / all : 0;
  }
  return sky;
}

if (!isMainThread && workerData?.crownSky) {
  const glb = openGlb(fs.readFileSync(workerData.file));
  parentPort.on('message', name => {
    if (name === null) process.exit(0);
    parentPort.postMessage({ name, sky: skyOf(glb, glb.json.nodes.find(n => n.name === name)) });
  });
} else if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), value = (flag, or) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : or);
  const file = path.resolve(value('--file', fileURLToPath(new URL('../assets/forest/skogur.glb', import.meta.url)))), out = path.resolve(value('--out', file));
  const bytes = fs.readFileSync(file), glb = openGlb(bytes);
  const alphas = node => accessor(glb, glb.json.meshes[node.mesh].primitives[0].attributes.COLOR_0);
  if (!args.includes('--check')) {
    const waiting = treesOf(glb.json).map(n => n.name).sort((a, b) => a.at(-1) - b.at(-1)); // the finest, which take longest, first
    const hands = Math.max(1, Math.min(4, os.cpus().length >> 1, waiting.length));
    await Promise.all(Array.from({ length: hands }, () => new Promise((done, failed) => {
      const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { crownSky: true, file } });
      const next = () => worker.postMessage(waiting.shift() ?? null);
      worker.on('message', ({ name, sky }) => {
        const node = glb.json.nodes.find(n => n.name === name), c = alphas(node);
        if (c.type !== 5123 || c.wide !== 4) failed(new Error(`${name}: COLOR_0 is not four unsigned shorts`));
        sky.forEach((s, v) => c.view.setUint16(c.at(v, 3), Math.round(s * 65535), true));
        const a = glb.json.accessors[glb.json.meshes[node.mesh].primitives[0].attributes.COLOR_0];
        if (a.min) a.min[3] = 0; // (the room its number had, five digits, is kept with spaces: the JSON must not change length)
        next();
      });
      worker.on('error', failed);
      worker.on('exit', done);
      next();
    })));
    // the JSON's accessor bounds are loose on purpose: the same length, so every offset in the file stays
    const length = bytes.readUInt32LE(12), text = Buffer.from(JSON.stringify(glb.json));
    if (text.length > length) throw new Error('the JSON grew');
    bytes.fill(0x20, 20, 20 + length);
    text.copy(bytes, 20);
    fs.writeFileSync(out, bytes);
  }
  for (const node of treesOf(glb.json)) {
    const c = alphas(node), seen = Array.from({ length: c.count }, (_, v) => c.view.getUint16(c.at(v, 3), true) / 65535).sort((x, y) => x - y);
    console.log(`${node.name.padEnd(13)} ${String(c.count).padStart(5)} vertices  sky: ${[0.1, 0.5, 0.9].map(q => seen[Math.floor(q * (seen.length - 1))].toFixed(2)).join('  ')}`);
  }
}
