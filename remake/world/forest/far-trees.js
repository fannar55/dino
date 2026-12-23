// The far forest of a lush place (config.js FOREST.lush.far, or FEN.far.trees in a fen): not silhouettes (far.js) but the forest's own trees, each a picture of its
// finest shape on a card (cards.js), lit as the near trees are and standing in the same air. Two triangles a tree and one draw call for
// them all, where the silhouettes take some 4,500 in three or four; the pictures are made once, as the place is built.
import { FOREST } from './config.js';
import { createRng } from './random.js';
import { createCardAtlasSteps, createCardMaterial } from './cards.js';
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

/** Which of a row's `count` places stand open: `gaps` of them, in a few long stretches at the same turns in every row (`waves`). */
function openPlaces(waves, count, gaps) {
  const full = Array.from({ length: count }, (_, i) => waves.reduce((sum, at, k) => sum + Math.sin((k + 2) * (i / count) * TAU + at), 0));
  const line = [...full].sort((a, b) => a - b)[Math.floor(gaps * count)];
  return i => full[i] < line;
}

/** Would a tree at (x, z) stand before something the place shows far off, or behind it: along the line from its lookout to each? */
function sightsOf({ lookout, farFriends = {}, farOpen = [] }, { aside, turn }) {
  const ends = lookout ? [...Object.values(farFriends), ...farOpen].map(([x, z]) => {
    const dx = x - lookout[0], dz = z - lookout[2], length = Math.hypot(dx, dz) || 1;
    return { ux: dx / length, uz: dz / length };
  }) : [];
  return (x, z) => ends.some(({ ux, uz }) => {
    const rx = x - lookout[0], rz = z - lookout[2], along = rx * ux + rz * uz;
    return along > 0 && Math.abs(rx * uz - rz * ux) < Math.max(aside, along * turn);
  });
}

/**
 * The far trees as placements for the batcher (batch.js: `card` and `cardOnly`, so each is only ever its card), with their atlas and
 * material: { placements, atlas, material, count, backdrop }. `set` says which trees and where (config.js). None stands within `clear`
 * metres of the path, where the camera rides past, in a fen's water, or in the way of its far friends; `backdrop` is the set's own
 * silhouettes behind them (far.js). In small steps (slices.js), for a child who tapped at once watches the story while a later place is built.
 */
export function* createFarTreesSteps(world, { layout, seed, terrain, library, shared, q, set = FOREST.lush.far }) {
  const { kinds, rows, scale, clear, sky, cell, columns, samples, sight, backdrop } = set;
  const rng = createRng(seed, 'far-trees');
  const entries = [];
  for (const [of, list] of Object.entries(kinds)) {
    for (const [name, variant] of list) {
      entries.push({ name, variant, of, model: yield* library.getSteps(name, variant, 0) });
      yield;
    }
  }
  const atlas = yield* createCardAtlasSteps(world.renderer ?? null, entries, { leafTone: q.name === 'low' ? 1 : LEAF_MEAN, cell, columns, samples: q.antialias ? samples : 0 });
  yield; // (its last step is a drawing, long enough by itself)
  const material = createCardMaterial(atlas, { coverage: Boolean(q.antialias), wind: shared });
  const [cx, cz] = layout.clearing.center, path = layout.path ?? [];
  const placements = [];
  const inSight = sight ? sightsOf(layout, sight) : null, openings = createRng(seed, 'far-openings'), waves = [0, 1, 2, 3].map(() => openings.next() * TAU);
  for (const { radius, spacing, of = 'trees', scale: sizes = scale, gaps } of rows) {
    const count = Math.round((TAU * radius) / spacing), picks = entries.filter(e => e.of === of), open = gaps ? openPlaces(waves, count, gaps) : null;
    for (let i = 0; i < count; i++) {
      const turn = ((i + rng.range(-0.35, 0.35)) / count) * TAU, r = radius + rng.range(-3, 3);
      const x = cx + Math.cos(turn) * r, z = cz + Math.sin(turn) * r;
      const { name, variant, model } = picks[Math.floor(rng.next() * picks.length)];
      const size = rng.range(sizes[0], sizes[1]), rot = rng.next() * TAU, phase = rng.next();
      if (toPath(path, x, z) < clear || open?.(i)) continue;
      if (sight && (layout.keepOut?.(x, z) > 0 || inSight(x, z))) continue;
      placements.push({
        name, variant, model, lod: 0, x, y: terrain.heightAt(x, z) - 0.1, z, rot, scale: size, phase, sky,
        band: 'deep', sector: 0, card: atlas.cardOf(model), cardOnly: true,
      });
      if (placements.length % 32 === 0) yield;
    }
    yield;
  }
  return { placements, atlas, material, count: placements.length, backdrop };
}
