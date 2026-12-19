// The Blender library has no runtime textures. Keep the planner's footprints,
// anchors and shade, and send the paint through the forest's usual batcher.
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { addBlob, MeshBuilder } from './geometry.js';
import { FOREST } from './config.js';

const FILE = new URL('../../assets/forest/skogur.glb', import.meta.url);
const KINDS = {
  broadleaf: ['lind', 'eik', 'almur', 'lind', 'eik', 'almur', 'lind', 'eik'],
  araucaria: ['apaskott', 'barr'],
  swampConifer: ['fen', 'myri'],
  treeFern: ['burkni', 'sagopalmi'],
  rock: ['klettur', 'steinar'],
  log: ['bolur'],
  mushrooms: ['sveppir', 'kantarella'],
  flowers: ['blom'],
  waterLily: ['vatnalilja'],
};
const TREES = new Set(['broadleaf', 'araucaria', 'swampConifer', 'treeFern']);
const TREE_MODELS = new Set([...TREES].flatMap(kind => KINDS[kind]));
const GROUND = new Set(['flowers', 'mushrooms', 'rock', 'log']);
const BEND = FOREST.wind.maxSwayDeg * Math.PI / 180;
const treeShare = () => 1;
const clamp = t => Math.max(0, Math.min(1, t));
const srgb = x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055;

function readMesh(node) {
  const g = node.geometry;
  const { position: p, normal: n, color: c } = g.attributes;
  if (!g.index || !p || n?.count !== p.count || c?.count !== p.count) throw new Error('Incomplete forest mesh ' + node.name);
  const x = new Float32Array(p.count * 3);
  const normals = new Float32Array(x.length), rgb = new Float32Array(x.length);
  for (let i = 0; i < p.count; i++) {
    for (let k = 0; k < 3; k++) {
      x[3*i+k] = p.getComponent(i,k) * node.scale.getComponent(k);
      normals[3*i+k] = n.getComponent(i,k);
      rgb[3*i+k] = srgb(c.getComponent(i,k));
    }
  }
  g.computeBoundingBox();
  const {min, max} = g.boundingBox;
  const size = max.clone().sub(min).multiply(node.scale);
  return { x, normals, rgb, index: g.index.array, size, floor: min.y * node.scale.y };
}

export function readForestModels(gltf, mode = 'all') {
  const models = new Map();
  gltf.scene.traverse(node => {
    if (!node.isMesh) return;
    const match = /^([a-z]+)-([012])$/.exec(node.name);
    if (!match) return;
    const [, name, level] = match;
    if (mode === 'leaves' && !KINDS.broadleaf.includes(name)) return;
    if (mode === 'trees' && !TREE_MODELS.has(name)) return;
    if (!models.has(name)) models.set(name, []);
    models.get(name)[+level] = readMesh(node);
  });
  for (const [name, levels] of models) {
    if (!levels[0] || !levels[1] || !levels[2]) throw new Error('Missing forest level for ' + name);
  }
  return models;
}

// One immutable set of samples for all places on the page. A late or failed
// download leaves the existing procedural forest intact for the whole chapter.
export async function loadForestModels(world) {
  const mode = world.params?.get('wood');
  if (mode === 'original') return;
  let timer;
  try {
    const models = await Promise.race([
      (world.loadModel ? world.loadModel(FILE) : new GLTFLoader().loadAsync(FILE.href)).then(gltf => readForestModels(gltf, mode)),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Forest load timed out')), 8000); }),
    ]);
    world.forestModels = models;
  } catch (e) {
    console.warn('[forest] Keeping generated trees', e.message);
  } finally { clearTimeout(timer); }
}

function assetOf(assets, kind, variant) {
  const choices = KINDS[kind];
  if (!assets || !choices) return;
  // Alternate a flowering lily with pad clusters. Keep the wildflowers in
  // several colours alongside the new coral flower.
  if ((kind === 'waterLily' && variant % 2) || (kind === 'flowers' && variant % 4)) return;
  const id = choices[variant % choices.length];
  return assets.has(id) ? id : undefined;
}

export function hasPaintedLevels(assets, kind, variant) {
  return GROUND.has(kind) && Boolean(assetOf(assets, kind, variant));
}

// A single silhouette per level. Keep the original crown culling, including
// the cap on how many crowns may be at their finest in the same frame.
function geometry(src, id, kind, model, variant) {
  const b = new MeshBuilder();
  const { x, normals, rgb, index, size, floor } = src;
  const tree = TREES.has(kind), lily = kind === 'waterLily';
  const swaying = tree || kind === 'flowers';
  const span = Math.max(size.x, size.z);
  const h = lily ? .19 : model.height;
  let sx = h / size.y, sz = sx, offset = 0;
  if (tree) {
    const crown = model.crown;
    const width = Math.min(h * 1.2, crown.r * 2);
    sx = Math.min(width / span, sx * (id === 'almur' ? 1.32 : 1.11));
    sz = Math.min(width / size.z, sx * 1.13);
    offset = -.065;
    b.treeShare = treeShare;
    if (kind !== 'treeFern') b.mark();
  } else if (kind === 'log') {
    sx = model.length / size.x;
    sz = h * 1.55 / size.z;
    offset = -.055;
  } else if (lily) {
    sx = sz = .68 / span;
    offset = -.012;
  } else {
    sx = sz = Math.min(model.radius * 1.95 / span, sx * 1.85);
  }
  const sy = h / size.y;
  const tone = 1 + .032 * ((variant % 5) - 2);
  for (let i = 0; i < x.length; i += 3) {
    const t = clamp((x[i+1] - floor) / size.y);
    const y = t * h + offset;
    const r = rgb[i], g = rgb[i+1], blue = rgb[i+2];
    const green = clamp((g - r + .055) * 6);
    const leaf = tree ? green * .81 : lily || kind === 'flowers' ? .56 : 0;
    const normal = [normals[i]/sx, normals[i+1]/sy, normals[i+2]/sz];
    const len = Math.hypot(...normal) || 1;
    const colour = tree ? [r * (.94 - green * .15) * tone, g * (.9 + green * .11) * tone, blue * .92] : [r, g, blue];
    const shade = tree ? clamp(.2 + t * .58 + .17 * normal[1]/len) : .93;
    // A lean towards the opening only in the crown. The foot remains rooted.
    const lean = tree ? t * t : 0;
    b.vertex([x[i]*sx + lean * (model.crown?.c[0] ?? 0), y, x[i+2]*sz + lean * (model.crown?.c[2] ?? 0)],
      normal.map(v => v/len), colour, swaying ? BEND * t * t * h : 0, leaf * .19 * t, leaf, shade);
  }
  b.idx.push(...index);
  if (kind === 'mushrooms') b.pivot(0, 'hop');
  if (kind === 'flowers') b.pivot(0, 'nod', [0, 0, 0]);
  return b;
}

// The old moss hangs from procedural branches. Fasten its top to the nearest
// leaf on the new crown, preserving each strand's seeded width, yaw and length.
function hang(strand, solid, h) {
  const [x,y,z] = strand.p;
  let best = Infinity, at = -1;
  const v = solid.pos;
  for (let i = 0; i < v.length; i += 3) {
    if (v[i+1] < .38*h || solid.wind[i+2] < .15) continue;
    const d = (v[i]-x)**2 + (v[i+1]-y)**2 + (v[i+2]-z)**2;
    if (d < best) { best = d; at = i; }
  }
  return at < 0 ? null : { ...strand, p: v.slice(at, at+3) };
}

export function paintedModel(assets, kind, variant, lod, model) {
  const id = assetOf(assets, kind, variant);
  if (!id) return model;
  const src = assets.get(id)?.[lod];
  if (!src) return model;
  const solid = geometry(src, id, kind, model, variant);
  const painted = { ...model, forestAsset: id, solid, thin: null };
  if (model.moss) painted.moss = model.moss.map(s => hang(s, solid, model.height)).filter(Boolean);
  return painted;
}

// Compact ground props use the same batching and distance bands as the log.
// The nest sits just inside the irregular lip, so it travels with the stump.
export function woodlandDetail(assets, id, level) {
  const stump = id === 'stubbur';
  const shape = stump ? { height: .87, radius: .74 } : { height: .75, radius: 1.29 };
  const solid = geometry(assets.get(id)[level], id, id, shape, 0);
  if (stump) {
    const nest = geometry(assets.get('hreidur')[level], 'hreidur', 'hreidur', { height: .235, radius: .36 }, 0);
    for (let i = 1; i < nest.pos.length; i += 3) nest.pos[i] += .728;
    solid.append(nest);
    for (const [x,y,z] of [[-.102, .97, .035], [.08, .954, .067], [.016, .983, -.091]]) {
      addBlob(solid, { center: [x,y,z], radii: [.089, .115, .085], detail: level ? 0 : 1,
        lump: 0, flatBottom: 0, color: () => [.58, .92, .91] });
    }
    shape.height = 1.1;
  }
  return { ...shape, forestAsset: id, solid, thin: null };
}
