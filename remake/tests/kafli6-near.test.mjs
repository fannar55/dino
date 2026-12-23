import test from 'node:test';
import assert from 'node:assert/strict';
import { leastDistance, pointIndex } from '../chapters/kafli6-seat.js';
import { createRng } from '../world/forest/random.js';

// How near Grameðla's front is to Mosi and Egill (chapters/kafli6-seat.js pointIndex), asked in every frame she is by them and of some
// hundreds of poses before she bows. Its answers are those of looking at every pair of points; it must not look at them all to give them:
// the picture stood still for some seconds before she greeted Egill (the play test of 2026-12-23).
const rng = createRng(6, 'near');
const cloud = (count, [x, y, z], size) => Float64Array.from({ length: count * 3 }, (_, k) => [x, y, z][k % 3] + rng.range(-size, size));
/** Whether one of a's points is nearer than d to one of the index's. */
const nearer = (index, a, d) => Object.values(a).some(p => {
  for (let i = 0; i < p.length; i += 3) if (index.near(p[i], p[i + 1], p[i + 2], d)) return true;
  return false;
});
const everyPair = (a, b, reach) => {
  let d = reach;
  for (const p of Object.values(a)) for (const q of Object.values(b)) {
    for (let i = 0; i < p.length; i += 3) for (let k = 0; k < q.length; k += 3) d = Math.min(d, Math.hypot(p[i] - q[k], p[i + 1] - q[k + 1], p[i + 2] - q[k + 2]));
  }
  return d;
};

test('the least distance between two bodies is that of every pair, near, far, inside each other and at the edge of the reach', () => {
  for (let k = 0; k < 160; k++) {
    const reach = rng.range(0.1, 1.2), apart = [rng.range(-2.5, 2.5), rng.range(-1, 1), rng.range(-2.5, 2.5)];
    const a = { head: cloud(40, [0, 0, 0], 0.5), arms: cloud(25, [0.8, -0.4, 0], 0.4) }, b = { frill: cloud(50, apart, 0.6), egill: cloud(20, [apart[0], apart[1] + 0.9, apart[2]], 0.2) };
    const d = everyPair(a, b, reach), got = leastDistance(a, b, reach);
    assert.ok(Math.abs(got.d - d) < 1e-9, `reach ${reach.toFixed(2)}, apart ${apart.map(v => v.toFixed(2))}: ${got.d} and ${d}`);
    if (d < reach) {
      assert.ok(got.a in a && got.b in b, `${got.a} and ${got.b}`);
      assert.ok(Math.abs(everyPair({ at: Float64Array.from(got.at) }, { [got.b]: b[got.b] }, reach) - d) < 1e-9, 'measured from the point it names to the part it names');
    } else assert.deepEqual([got.a, got.b, got.at], [null, null, null]);
    const index = pointIndex(b, reach);
    for (const share of [0.25, 0.7, 1]) assert.equal(nearer(index, a, reach * share), d < reach * share, `nearer than ${(reach * share).toFixed(3)} (${d.toFixed(3)})`);
  }
});

test('nobody there, one point each, and two far apart', () => {
  const one = { nose: Float64Array.of(0, 2, 0) };
  assert.equal(leastDistance(one, {}, 0.6).d, 0.6);
  assert.equal(leastDistance({}, one, 0.6).d, 0.6);
  assert.equal(nearer(pointIndex({ mosi: new Float64Array(0) }, 0.6), one, 0.4), false);
  assert.ok(Math.abs(leastDistance(one, { hair: Float64Array.of(0.3, 2.4, 0) }, 0.6).d - 0.5) < 1e-12);
  assert.equal(nearer(pointIndex({ hair: Float64Array.of(0.5, 2, 0) }, 0.6), one, 0.5), false, 'at the margin is clear of it');
  // one of them left behind on the other side of the valley: the box round them both is large, and the answers the same
  const spread = { mosi: Float64Array.of(0, 2.2, 0.1), egill: Float64Array.of(900, 40, -700) };
  assert.ok(Math.abs(leastDistance(one, spread, 0.6).d - Math.hypot(0.2, 0.1)) < 1e-12);
  assert.equal(nearer(pointIndex(spread, 0.6), { nose: Float64Array.of(900.3, 40, -700) }, 0.4), true);
});
