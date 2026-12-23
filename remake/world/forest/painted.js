// The Blender library has no runtime textures. Keep the planner's footprints,
// anchors and shade, and send the paint through the forest's usual batcher.
import * as T from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { addBlob, MeshBuilder, norm3 } from './geometry.js';
import { FOREST } from './config.js';

const FILE = new URL('../../assets/forest/skogur.glb', import.meta.url);
const FEN = new URL('../../assets/forest/fenid.glb', import.meta.url);
const VALLEY = new URL('../../assets/forest/thokudalur.glb', import.meta.url);
const PERCH = new URL('../../assets/forest/hvitratre.glb', import.meta.url);
const FLIGHT = new URL('../../assets/forest/ardalur.glb', import.meta.url);
const MOUNTAIN = new URL('../../assets/forest/fjall.glb', import.meta.url);
const POND = new URL('../../assets/forest/songtjorn.glb', import.meta.url);
const FESTIVAL = new URL('../../assets/forest/hatid.glb', import.meta.url);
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
  // How much of the sky a tree's vertex sees past its own tree (tools/bake-crown-sky.mjs), which the file keeps in the colour's alpha; full
  // everywhere in a file that was not baked, and that is none.
  let open = null;
  if (c.itemSize === 4) {
    open = Float32Array.from({ length: p.count }, (_, i) => c.getComponent(i, 3));
    if (!open.some(v => v < .99)) open = null;
  }
  g.computeBoundingBox();
  const {min, max} = g.boundingBox;
  const size = max.clone().sub(min).multiply(node.scale);
  return { x, normals, rgb, open, index: g.index.array, size, floor: min.y * node.scale.y };
}

// Per-object geometry. Leave the immutable model bank intact for repeats.
export function painted(world,id,lod=0,tint=[1,1,1]) {
  const src=world.forestModels?.get(id)?.[lod];
  if(!src) return null;
  const g=new T.BufferGeometry();
  const color=new Float32Array(src.rgb.length);
  for(let i=0;i<color.length;i++)color[i]=Math.min(1,Math.pow(src.rgb[i],1.28)*tint[i%3]);
  g.setAttribute('position',new T.BufferAttribute(src.x.slice(),3));
  g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setAttribute('normal',new T.BufferAttribute(src.normals.slice(),3));
  g.setIndex(new T.BufferAttribute(src.index.slice(),1));
  return g;
}

export function readForestModels(gltf, mode = 'all') {
  const models = new Map();
  gltf.scene.traverse(node => {
    if (!node.isMesh) return;
    const match = /^([a-z]+)-([012])$/.exec(node.name);
    if (!match) return;
    const [, name, level] = match;
    if (mode === 'summit' && !['fifa','lambagras','skard'].includes(name)) return;
    if (mode === 'flowers' && name !== 'songblom') return;
    if (mode === 'falls' && !['fossbrun','studlar'].includes(name)) return;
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
export async function loadForestModels(world, chapterId = world.chapter?.id) {
  const mode = world.params?.get('wood');
  if (mode === 'original') return;
  const festival = ['hatid', 'veisla', 'stjornusmidja', 'ferdin'].includes(chapterId);
  const files = festival ? [FESTIVAL, MOUNTAIN] : [FILE];
  if (!festival && mode !== 'leaves' && mode !== 'trees') {
    const pond = ['kafli5', 'tjornin', 'djamm'].includes(chapterId);
    if (pond || ['kafli2', 'kafli3', 'kafli4', 'vaengir'].includes(chapterId)) files.push(FEN);
    if (['kafli4', 'vaengir'].includes(chapterId)) files.push(FLIGHT);
    if (pond) files.push(POND);
    if (chapterId === 'kafli5') files.push(FLIGHT);
    if (chapterId === 'kafli6') files.push(MOUNTAIN, FLIGHT, POND);
    if (chapterId === 'kafli3') files.push(VALLEY);
    if (['kafli3', 'kafli4', 'vaengir'].includes(chapterId)) files.push(PERCH);
  }
  const sets = await Promise.all(files.map(file => fetchForest(world, file,
    file === MOUNTAIN && festival ? 'summit' :
    file === FLIGHT && ['kafli5','kafli6'].includes(chapterId) ? 'falls' :
    file === POND && chapterId === 'kafli6' ? 'flowers' : mode)));
  const models = new Map(sets.flatMap(set => set ? [...set] : []));
  if (models.size) world.forestModels = models;
}

async function fetchForest(world, file, mode) {
  let timer;
  try {
    return await Promise.race([
      (world.loadModel ? world.loadModel(file) : new GLTFLoader().loadAsync(file.href)).then(gltf => readForestModels(gltf, mode)),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Forest load timed out')), 8000); }),
    ]);
  } catch (e) {
    console.warn('[forest] Keeping generated plants for', file.pathname, e.message);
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

// A lush tree's paint (config.js FOREST.lush): its own colours a step clearer, and light and dark in the crown by how open to the sky each
// leaf is, so the layers of leaves read apart. All of it is in the vertices: nothing more is drawn or computed for it.
const { chroma, shade: [INNER, OUTER], lift } = FOREST.lush;
function lushPaint(r, g, blue, open) {
  const leaf = clamp((g - r + .055) * 6), clear = chroma.bark + (chroma.leaf - chroma.bark) * leaf;
  const grey = .3 * r + .59 * g + .11 * blue, light = (INNER + (OUTER - INNER) * Math.sqrt(open)) * lift;
  return [r, g, blue].map(v => clamp((grey + (v - grey) * clear) * light));
}

// A single silhouette per level. Keep the original crown culling, including
// the cap on how many crowns may be at their finest in the same frame.
function geometry(src, id, kind, model, variant, lush = false) {
  const b = new MeshBuilder();
  const { x, normals, rgb, open, index, size, floor } = src;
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
    let r = rgb[i], g = rgb[i+1], blue = rgb[i+2];
    if (lush && tree && open) [r, g, blue] = lushPaint(r, g, blue, open[i/3]);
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

// The leaves of a crown by the square of ground they lie over (half a metre), nine numbers a triangle.
const SQUARE = .5, square = (x, z) => Math.floor(x/SQUARE)*4096 + Math.floor(z/SQUARE);
function foliage({ pos, wind, idx }, h) {
  const squares = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const a = 3*idx[i], b = 3*idx[i+1], c = 3*idx[i+2];
    if (Math.min(wind[a+2], wind[b+2], wind[c+2]) < .15 || Math.min(pos[a+1], pos[b+1], pos[c+1]) < .38*h) continue;
    const tri = [pos[a], pos[a+1], pos[a+2], pos[b], pos[b+1], pos[b+2], pos[c], pos[c+1], pos[c+2]];
    const x1 = Math.max(tri[0], tri[3], tri[6]) + SQUARE, z0 = Math.min(tri[2], tri[5], tri[8]), z1 = Math.max(tri[2], tri[5], tri[8]) + SQUARE;
    for (let x = Math.min(tri[0], tri[3], tri[6]); x < x1; x += SQUARE) for (let z = z0; z < z1; z += SQUARE) {
      const key = square(x, z), list = squares.get(key);
      if (list) list.push(tri); else squares.set(key, [tri]);
    }
  }
  return squares;
}

// The layer of leaves over a spot whose underside is nearest to y: [underside, top].
function layerAt(leaves, x, z, y) {
  const under = [], over = [];
  for (const t of leaves.get(square(x, z)) ?? []) {
    const ax = t[0]-x, az = t[2]-z, bx = t[3]-x, bz = t[5]-z, cx = t[6]-x, cz = t[8]-z;
    const u = bz*cx - bx*cz, v = cz*ax - cx*az, w = az*bx - ax*bz, area = u + v + w;
    if (area && u*area >= 0 && v*area >= 0 && w*area >= 0) (area > 0 ? over : under).push((u*t[1] + v*t[4] + w*t[7]) / area);
  }
  let best = null;
  for (const lo of under) {
    let hi = Infinity;
    for (const top of over) if (top > lo && top < hi) hi = top;
    if (hi < Infinity && (!best || Math.abs(lo-y) < Math.abs(best[0]-y))) best = [lo, hi];
  }
  return best;
}

// The old moss hangs from procedural branches. Hang it from the underside of the nearest leaves of the new crown that cover the
// whole top of its two crossed cards, at every distance the tree is drawn at. Each strand keeps its seeded width, yaw and length.
const SPOTS = [[0, 0, 0]];
for (let r = .4; r < 3; r += .4) for (let k = 0; k < 9; k++) SPOTS.push([r*Math.cos(k*Math.PI/4.5 + r), r*Math.sin(k*Math.PI/4.5 + r), r]);
function hang(strand, crowns) {
  const [x, y, z] = strand.p, c = Math.cos(strand.yaw)*strand.width/2, s = Math.sin(strand.yaw)*strand.width/2;
  // the far levels have the fewest leaves: ask them first
  const tops = [[2, 0, 0], [1, 0, 0], [0, 0, 0], [0, c, s], [0, -c, -s], [0, -s, c], [0, s, -c]];
  for (const reach of [1, .6, .3, 0]) {
    let best = null, far = Infinity;
    for (const [dx, dz, r] of SPOTS) {
      if (r >= far) break;
      let lo = -Infinity, hi = Infinity;
      for (const [level, ex, ez] of tops) {
        const layer = layerAt(crowns[level], x + dx + ex*reach, z + dz + ez*reach, y);
        lo = Math.max(lo, layer ? layer[0] + .05 : Infinity);
        hi = Math.min(hi, layer ? layer[1] - .05 : -Infinity);
        if (lo >= hi) break;
      }
      if (lo < hi && r + Math.abs(lo-y) < far) { far = r + Math.abs(lo-y); best = [x + dx, lo, z + dz]; }
    }
    if (best) return { ...strand, p: best };
  }
  return null;
}

// The same strands for every level of a tree: placed once.
const hung = new WeakMap();
function mossOn(levels, lod, solid, id, kind, variant, model) {
  if (!hung.has(levels)) hung.set(levels, new Map());
  const trees = hung.get(levels), key = model.moss.map(s => s.p).join();
  if (!trees.has(key)) {
    const crowns = levels.map((level, i) => foliage(i === lod ? solid : geometry(level, id, kind, model, variant), model.height));
    trees.set(key, model.moss.map(s => hang(s, crowns)).filter(Boolean));
  }
  return trees.get(key);
}

export function paintedModel(assets, kind, variant, lod, model, { lush = false } = {}) {
  if (kind === 'deadSnag' && model.solid.whitePerch && assets?.has('hvitratre')) {
    // Keep the procedural planting, footprint and landing point in all three
    // scenes. The upper fork is centred over its foot in Blender.
    const src = assets.get('hvitratre')[lod], { top, tip } = model.trunk;
    const solid = new MeshBuilder();
    solid.whitePerch = true;
    for (let i = 0; i < src.x.length; i += 3) {
      const t = (src.x[i+1]-src.floor)/src.size.y;
      const bend = t*t*(3-2*t);
      const n = src.normals;
      solid.vertex([src.x[i]*top*.8 + tip[0]*bend, t*(top+.16)-.16, src.x[i+2]*top*.8 + tip[1]*bend],
        norm3([n[i], n[i+1]*.8, n[i+2]]), [src.rgb[i], src.rgb[i+1], src.rgb[i+2]], 0, 0, 0, .66+.31*t);
    }
    solid.idx.push(...src.index);
    return { ...model, forestAsset: 'hvitratre', solid };
  }
  const id = assetOf(assets, kind, variant);
  if (!id) return model;
  const src = assets.get(id)?.[lod];
  if (!src) return model;
  const solid = geometry(src, id, kind, model, variant, lush);
  const painted = { ...model, forestAsset: id, solid, thin: null };
  if (model.moss) painted.moss = mossOn(assets.get(id), lod, solid, id, kind, variant, model);
  return painted;
}

// Shore props keep their authored footprint at every distance. The root is
// the pivot in Blender, including the tree whose crown leans over the lake.
const SHORE = {
  elfting: [1.9, 1.1], dunkefli: [1.82, 1.15], stor: [1.01, .94],
  rekavidur: [1.02, 3.8], sker: [1.03, 2.1], hallatre: [9.4, 8.3],
  thufa: [.68, 1.7], kjarr: [1.07, 1.81],
};
const REEDS = ['elfting', 'dunkefli', 'dunkefli', 'elfting', 'stor'];
export function wetlandModel(assets, kind, variant, lod, paint) {
  const id = paint ?? (kind === 'horsetailReed' ? REEDS[variant % REEDS.length] : null);
  const src = id && assets?.get(id)?.[lod];
  if (!src || !SHORE[id]) return null;
  const { x, normals, rgb, index, size, floor } = src;
  const [height, width] = SHORE[id];
  const reed = kind === 'horsetailReed', tree = id === 'hallatre', bush = id === 'kjarr';
  const b = new MeshBuilder();
  if (tree) b.treeShare = treeShare;
  const sx = width / Math.max(size.x, size.z), sy = height / size.y;
  const tint = 1 + .047 * ((variant % 5) - 2);
  for (let i = 0; i < x.length; i += 3) {
    const t = clamp((x[i+1] - floor) / size.y);
    const nx = normals[i], ny = normals[i+1] * sx / sy, nz = normals[i+2];
    const r = rgb[i], g = rgb[i+1], blue = rgb[i+2];
    // Broad leaves catch skylight on both sides, with warm tips above water.
    const colour = reed ? [r*tint + .042*t, g + .033*t, blue*.87 + .023] : [r, g*tint, blue];
    const leaf = reed ? .68 : tree || bush ? .78 * clamp(6*(g-r+.05)) : 0;
    const n = reed ? norm3([nx*.5, .76+.35*ny, nz*.5]) : norm3([nx,ny,nz]);
    const bend = reed ? .137 : tree || bush ? BEND * height : 0;
    b.vertex([x[i]*sx, t*height - (reed ? .063 : .018), x[i+2]*sx],
      n, colour, t*t*bend, leaf*t*.16, leaf, tree ? .28+.65*t : .94);
  }
  b.idx.push(...index);
  const radius = width/2;
  const made = { height, radius, forestAsset: id, solid: reed ? null : b, thin: reed ? b : null };
  if (tree) {
    made.trunk = { flare: .93, r: .44, top: height*.63 };
    made.crown = { c: [2.4, height*.79, 0], r: radius, ry: height*.26 };
  } else if (reed || bush) {
    made.crown = { c: [0, height*.5, 0], r: radius, ry: height*.54 };
  }
  if (kind === 'log') made.length = width;
  return made;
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
