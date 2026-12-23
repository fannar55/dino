// The far forest of a lush place (config.js FOREST.lush.far): not silhouettes (far.js) but the forest's own trees, each a picture of its
// finest shape on a card (cards.js), lit as the near trees are and standing in the same air. Two triangles a tree and one draw call for
// them all, where the silhouettes take some 4,500 in three or four; the pictures are made once, as the place is built.
import { FOREST } from './config.js';
import { createRng } from './random.js';
import { createCardAtlas, createCardMaterial } from './cards.js';
import { LEAF_MEAN } from './materials.js';

const TAU = Math.PI * 2;

/** Metres from (x, z) to the polyline `path`. */
function toPath(path, x, z) {
  let best = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i], dx = path[i + 1][0] - ax, dz = path[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

/**
 * The far trees as placements for the batcher (batch.js: `card` and `cardOnly`, so each is only ever its card), with their atlas and
 * material: { placements, atlas, material }. None stands within `clear` metres of the path, where the camera rides past.
 */
export function* createFarTreesSteps(world, { layout, seed, terrain, library, shared, q }) {
  const { kinds, rows, scale, clear, sky, cell, columns, samples } = FOREST.lush.far;
  const rng = createRng(seed, 'far-trees');
  const entries = [];
  for (const [of, list] of Object.entries(kinds)) {
    for (const [name, variant] of list) {
      entries.push({ name, variant, of, model: yield* library.getSteps(name, variant, 0) });
      yield;
    }
  }
  const atlas = createCardAtlas(world.renderer ?? null, entries, { leafTone: q.name === 'low' ? 1 : LEAF_MEAN, cell, columns, samples: q.antialias ? samples : 0 });
  const material = createCardMaterial(atlas, { coverage: Boolean(q.antialias), wind: shared });
  const [cx, cz] = layout.clearing.center, path = layout.path ?? [];
  const placements = [];
  for (const { radius, spacing, of = 'trees', scale: sizes = scale } of rows) {
    const count = Math.round((TAU * radius) / spacing), picks = entries.filter(e => e.of === of);
    for (let i = 0; i < count; i++) {
      const turn = ((i + rng.range(-0.35, 0.35)) / count) * TAU, r = radius + rng.range(-3, 3);
      const x = cx + Math.cos(turn) * r, z = cz + Math.sin(turn) * r;
      const { name, variant, model } = picks[Math.floor(rng.next() * picks.length)];
      const size = rng.range(sizes[0], sizes[1]), rot = rng.next() * TAU, phase = rng.next();
      if (toPath(path, x, z) < clear) continue;
      placements.push({
        name, variant, model, lod: 0, x, y: terrain.heightAt(x, z) - 0.1, z, rot, scale: size, phase, sky,
        band: 'deep', sector: 0, card: atlas.cardOf(model), cardOnly: true,
      });
    }
  }
  return { placements, atlas, material, count: placements.length };
}
