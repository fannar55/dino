// Chapter 5's choir on a tablet held upright (the second playtest's finding, 2026-12-10: the five groups the child taps were specks
// in a thin strip). The choir's shot has an upright frame of its own there (chapters/kafli5-pool.js tallShot('choir_wide'), which
// chapters/kafli5.js cuts to on an upright screen): from the same place, on a longer lens and turned so the row of the five tap
// circles and her reed fill the picture's width. That is all one frame of this place can give: the five stand 40 m apart along
// the bank with tap circles 8 to 9 m across that all but touch, and her reed 8 m on, so on a screen 800 px wide a metre is 12 to
// 14 px there, whatever the camera does (a search over every place the director's rules allow found 12.6 at the most; without
// her reed 15). The numbers below are that, not the size one would wish for: a grazer 33 px tall, a lizard 8.
// At 16:10 the frame is what it was, to the number.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as pool from '../chapters/kafli5-pool.js';
import * as kafli5 from '../chapters/kafli5.js';
import { playUnattended } from './chapter-harness.mjs';
import { FAR_POOL, createRoute } from '../chapters/kafli4-route.js';
import { TAP_HEIGHT } from '../chapters/kafli5-place.js';
import { LOOKS } from '../engine/looks.js';
import { LIMITS, createDirector } from '../engine/camera/director.js';
import { createPointResolver } from '../engine/points.js';
import { createTerrain } from '../world/ardalur/terrain.js';

const { CHOIR, GROUPS, STEPS, SHOTS } = pool;
const terrain = createTerrain(createRoute(), { seed: 4 });
const ground = (x, z) => terrain.heightAt(x, z);
const wet = at => Math.hypot(at[0] - FAR_POOL.center[0], at[1] - FAR_POOL.center[1]) < FAR_POOL.radius;
const surface = at => (wet(at) ? FAR_POOL.level : ground(...at));
const SIZE = { 1.6: [1280, 800], 0.625: [800, 1280] };
const UPRIGHT = 0.625;
const REED = new THREE.Vector3(FAR_POOL.farReed[0], FAR_POOL.level + 2.6, FAR_POOL.farReed[1]); // over the reed, where her crest shows
const HER_HEAD = 3.6; // m over what she stands on
// m: a member's top over its feet (kafli5-video.test.mjs TALL), and what the turtles sit on (their stone's top)
const TALL = { grazers: 2.6, turtles: 0.7, frogs: 0.75, lizards: 0.6, flyers: 0.9 };
const BASE = { grazers: 0, turtles: 1.8, frogs: 0, lizards: 0, flyers: 0 };

/** The frame the choir is cut to on a screen `aspect` wide: its upright frame on an upright screen, as kafli5.js takes it. */
const choirFrame = aspect => ({ ...((aspect < 1 && pool.tallShot?.('choir_wide')) || SHOTS.choir_wide), label: 'choir_wide' });
/** A camera cut to `shot` by the real director, on a screen `aspect` wide. */
function cameraOn(shot, aspect) {
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 2000);
  const world = { camera, heightAt: ground, actors: new Map() };
  world.resolvePoint = createPointResolver(world);
  const director = createDirector({ camera, world, shots: SHOTS, lint: false });
  director.cut(shot, { check: false });
  camera.updateMatrixWorld();
  return { camera, director };
}
/** Where `point` lands on the screen, in pixels, and how wide `radius` metres across the view is there. */
function onScreen(camera, aspect, point, radius = 0) {
  const [w, h] = SIZE[aspect];
  const p = point.clone().project(camera);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const q = point.clone().addScaledVector(right, radius).project(camera);
  return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, front: p.z < 1, r: (Math.abs(q.x - p.x) / 2) * w, w, h };
}
/** A group's tap point as kafli5.js has it (tapPoint: the turtles' on their stone), and its feet. */
const feetOf = g => surface(CHOIR[g].at) + BASE[g];
const tapOf = g => new THREE.Vector3(CHOIR[g].at[0], feetOf(g) + TAP_HEIGHT[g], CHOIR[g].at[1]);
/** What the five are on the screen in `shot`: each one's tap circle, and how tall one member stands there (px). */
function choirOn(shot, aspect) {
  const { camera, director } = cameraOn(shot, aspect);
  const groups = GROUPS.map(g => {
    const [x, z] = CHOIR[g].at;
    const foot = onScreen(camera, aspect, new THREE.Vector3(x, feetOf(g), z));
    const top = onScreen(camera, aspect, new THREE.Vector3(x, feetOf(g) + TALL[g], z));
    return { g, ...onScreen(camera, aspect, tapOf(g), CHOIR[g].radius), tall: foot.y - top.y };
  });
  return { camera, director, groups };
}

// What the upright frame holds, px on 800 x 1280: how wide each tap circle is at the least, how tall one member of each group is,
// and px a metre at the least. (The wide frame squeezed onto the upright screen gave circles 88 to 102 px across, a grazer 29 px
// and a lizard 7 px tall, 11.0 px a metre at the least.)
const ACROSS = 98;
const MEMBER = { grazers: 32, turtles: 8.5, frogs: 9.5, lizards: 7.8, flyers: 12.5 };
const PER_METRE = 12.3;

test('upright: the choir\'s frame fills the width with the five tap circles and her reed, each circle whole and none on another', () => {
  const frame = choirFrame(UPRIGHT);
  const { groups, director } = choirOn(frame, UPRIGHT);
  const [w, h] = SIZE[UPRIGHT];
  for (const s of groups) {
    assert.ok(s.front, `${s.g} in front of the camera`);
    assert.ok(s.x - s.r >= 4 && s.x + s.r <= w - 4, `${s.g}'s circle whole across the picture: ${s.x.toFixed(0)} ± ${s.r.toFixed(0)} px of ${w}`);
    assert.ok(s.y - s.r >= 90, `${s.g}'s circle under the book's button (y 12 to 76): its top at ${(s.y - s.r).toFixed(0)} px`);
    assert.ok(s.y + s.r <= 0.85 * h, `${s.g}'s circle over the caption: its foot at ${(s.y + s.r).toFixed(0)} px of ${h}`);
    assert.ok(2 * s.r >= ACROSS, `${s.g}'s circle is ${(2 * s.r).toFixed(0)} px across (${ACROSS} at the least)`);
    assert.ok(s.r / CHOIR[s.g].radius >= PER_METRE, `${s.g}: ${(s.r / CHOIR[s.g].radius).toFixed(2)} px a metre (${PER_METRE} at the least)`);
    assert.ok(s.tall >= MEMBER[s.g], `one of the ${s.g} stands ${s.tall.toFixed(1)} px tall (${MEMBER[s.g]} at the least)`);
  }
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i], b = groups[j];
      const apart = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(apart >= a.r + b.r + 8, `${a.g} and ${b.g}: ${apart.toFixed(0)} px apart, ${(a.r + b.r + 8).toFixed(0)} needed`);
    }
  }
  for (let i = 1; i < groups.length; i++) assert.ok(groups[i].x > groups[i - 1].x, `${groups[i].g} right of ${groups[i - 1].g}: low to high, left to right`);
  // the width is used: the row begins within 20 px of the left edge and her reed stands at the right one
  assert.ok(groups[0].x - groups[0].r <= 20, `the row begins at the left edge: ${(groups[0].x - groups[0].r).toFixed(0)} px`);
  assert.deepEqual(director.warnings, [], 'the director is quiet');
});

test('upright: her reed and her head at every step are in the choir\'s frame, inside the share the shot\'s turn asks for', () => {
  const frame = choirFrame(UPRIGHT);
  const { camera } = cameraOn(frame, UPRIGHT);
  const [w, h] = SIZE[UPRIGHT];
  const points = [['her reed', REED], ...STEPS.map((step, k) => [`her head at step ${k}`, new THREE.Vector3(step.at[0], surface(step.at) + HER_HEAD, step.at[1])])];
  for (const [what, point] of points) {
    const s = onScreen(camera, UPRIGHT, point);
    // 0.9 of the way from the middle to an edge (kafli5.js LEAN.framed): 5 % of the width from its sides
    assert.ok(s.front && s.x >= 0.05 * w && s.x <= 0.95 * w && s.y >= 0.05 * h && s.y <= 0.85 * h, `${what}: ${s.x.toFixed(0)}, ${s.y.toFixed(0)} of ${w} x ${h}`);
  }
  assert.ok(onScreen(camera, UPRIGHT, REED).x >= 0.9 * w, 'her reed stands at the right edge: the width is used');
});

test('upright: the choir\'s frame stands where the wide one stands and keeps the shots\' rules', () => {
  const tall = pool.tallShot?.('choir_wide');
  assert.ok(tall, 'the choir\'s shot has an upright frame');
  // it turns and changes its lens, it does not move (the chapter's own tests find the choir's frames by where the camera stands)
  assert.deepEqual(tall.position, SHOTS.choir_wide.position);
  assert.ok(tall.fov >= LIMITS.lens[0] && tall.fov < SHOTS.choir_wide.fov, `a longer lens than the wide frame's: ${tall.fov}`);
  const [x, y, z] = tall.position;
  const [tx, ty, tz] = tall.target;
  const down = (Math.atan2(y - ty, Math.hypot(tx - x, tz - z)) * 180) / Math.PI;
  assert.ok(down <= LIMITS.maxDown && down >= -15, `it looks ${down.toFixed(1)} degrees down`);
  const heading = (Math.atan2(tz - z, tx - x) * 180) / Math.PI;
  const off = Math.abs(((heading - LOOKS.goldenAfternoon.sun.azimuth + 540) % 360) - 180);
  assert.ok(off >= 35, `the sun ${off.toFixed(0)} degrees off its axis (STYLE.md 5: 35 or more)`);
  // no other shot has one: the rest hold upright as they are (kafli5-pool.test.mjs)
  for (const name of Object.keys(SHOTS)) if (name !== 'choir_wide') assert.equal(pool.tallShot(name), null, `${name} has no upright frame`);
});

test('16:10: the choir\'s frame is what it was, to the number', () => {
  // the shot as it was before the upright frame was made (main 7d027b9f): metres in Árdalurinn's frame, and its lens
  const WAS = { position: [-932.9474411167423, 10.6, 58.999999999999986], target: [-971.3185165257813, 6.4, 64.82361909794959], fov: 50 };
  assert.deepEqual(Object.keys(SHOTS.choir_wide).sort(), ['fov', 'position', 'target'], 'a position, a target and a lens, nothing more');
  assert.equal(SHOTS.choir_wide.fov, WAS.fov);
  for (const part of ['position', 'target']) {
    SHOTS.choir_wide[part].forEach((v, i) => assert.ok(Math.abs(v - WAS[part][i]) < 1e-9, `its ${part}[${i}] is ${v} (was ${WAS[part][i]})`));
  }
  assert.deepEqual(choirFrame(1.6), { ...SHOTS.choir_wide, label: 'choir_wide' }, 'the wide screen takes the wide frame');
  const { groups, camera } = choirOn(choirFrame(1.6), 1.6);
  assert.equal(camera.fov, 50);
  // and where each tap circle stood on 1280 x 800 then: [x, y, r] px
  const STOOD = { grazers: [208.78, 359.39, 81.98], turtles: [416.62, 353.10, 70.60], frogs: [586.23, 401.90, 77.68], lizards: [789.96, 392.45, 77.22], flyers: [968.46, 388.70, 80.00] };
  for (const s of groups) {
    const [x, y, r] = STOOD[s.g];
    assert.ok(Math.abs(s.x - x) < 0.01 && Math.abs(s.y - y) < 0.01 && Math.abs(s.r - r) < 0.01, `${s.g} at 16:10: ${s.x.toFixed(2)}, ${s.y.toFixed(2)}, r ${s.r.toFixed(2)} (was ${x}, ${y}, r ${r})`);
  }
});

// The chapter itself, played untouched (the help sings each note): which frame the choir's shot is held on.
async function choirLenses(aspect) {
  const lenses = new Map(); // the camera's own lens -> frames of the choir's shot held on it, by scene
  const targets = new Set();
  const run = await playUnattended(kafli5, {
    seeking: true, limit: 900, shaped: true, aspect,
    onFrame({ world, director, shot }) {
      const c = world.chapterState;
      if (!c || shot !== 'choir_wide' || director.mode !== 'hold' || c.scene < 3 || c.scene > 5) return;
      const key = `${c.scene}:${director.rig.fov}`;
      lenses.set(key, (lenses.get(key) ?? 0) + 1);
      targets.add(director.rig.target.toArray().map(v => v.toFixed(3)).join(','));
    },
  });
  return { run, lenses, targets };
}

test('the chapter cuts the choir to the upright frame on an upright screen, in scenes 3 to 5, and to the wide frame at 16:10', async () => {
  const tall = pool.tallShot?.('choir_wide');
  assert.ok(tall, 'the choir\'s shot has an upright frame');
  for (const [aspect, frame] of [[UPRIGHT, tall], [1.6, SHOTS.choir_wide]]) {
    const { run, lenses, targets } = await choirLenses(aspect);
    assert.equal(run.task.failed, false, String(run.task.error?.stack ?? run.task.error));
    const scenes = new Set([...lenses.keys()].map(key => key.split(':')[0]));
    assert.deepEqual([...scenes].sort(), ['3', '4', '5'], `the choir's shot is held in scenes 3, 4 and 5 (${aspect})`);
    assert.deepEqual([...new Set([...lenses.keys()].map(key => Number(key.split(':')[1])))], [frame.fov], `always on the frame's own lens (${aspect})`);
    assert.ok([...lenses.values()].reduce((a, b) => a + b, 0) > 600, 'for many frames');
    // the frame's own aim is one of those it is held on (it turns a little toward the group that sings, and back from it)
    assert.ok(targets.has(frame.target.map(v => v.toFixed(3)).join(',')), `it is held on the frame's own aim (${aspect})`);
    assert.deepEqual(run.director.warnings, [], `the director is quiet (${aspect})`);
  }
});
