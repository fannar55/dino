// The mountain (world/fjall): its three stages in grey (the slope, the belt of cloud, the top) and the cloud that thickens with the
// prints and blows away from her roar (cloud.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LOOKS } from '../engine/looks.js';
import { easeLight } from '../engine/light-blend.js';
import { CLOUD, densityAt, createCloud } from '../world/fjall/cloud.js';
import { FJALL, createSlope, createBelt, createTop } from '../world/fjall/index.js';
import { lightWorld } from './light-world.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { loadGlb } from './glb.mjs';
import { createRoute, FALLS } from '../chapters/kafli4-route.js';
import { SHOTS } from '../chapters/kafli6-route.js';
import { chapter as kafli6 } from '../chapters/kafli6.js';
import { createLocations } from '../engine/locations.js';
import { loadForestModels } from '../world/forest/painted.js';
import { createStageLook, createStageLookSteps } from '../world/fjall/look.js';
import { runSync } from '../world/forest/slices.js';

const DT = 1 / 30;
const run = (cloud, seconds) => { for (let t = 0; t < seconds - 1e-9; t += DT) cloud.update(DT, t); };
const world = () => ({ ...lightWorld(LOOKS.lowSun), clock: { time: 0 }, heightAt: () => 0, camera: new THREE.PerspectiveCamera(45, 1.6, 0.1, 1200) });
// six prints about 9 m apart along a gentle path from the origin (the chapter's come from kafli6-route.js)
const PRINTS = Array.from({ length: 6 }, (_, i) => {
  const along = 4 + i * 9, bend = Math.sin(i * 0.6) * 2;
  return { position: [along, bend + (i % 2 ? 0.8 : -0.8)], heading: Math.atan2(Math.cos(i * 0.6) * 0.12, 1), foot: i % 2 ? 'left' : 'right' };
});

test('densityAt: level 0 sees about 115 m, level 1 about 13 m (where the fog is nine tenths)', () => {
  assert.equal(densityAt(0), CLOUD.density[0]);
  assert.equal(densityAt(1), CLOUD.density[1]);
  const sight = level => Math.log(10) / densityAt(level);
  assert.ok(Math.abs(sight(0) - 115) < 5, `${sight(0)}`);
  assert.ok(Math.abs(sight(1) - 13.5) < 1, `${sight(1)}`);
  assert.ok(densityAt(0.25) < densityAt(0.5) && densityAt(0.5) < densityAt(1));
  assert.equal(densityAt(-1), densityAt(0));
  assert.equal(densityAt(2), densityAt(1));
});

test('the cloud reaches its level in the asked seconds and the fog\'s density is densityAt(level)', () => {
  const w = world();
  const cloud = createCloud(w, { radius: 60 });
  cloud.setLevel(0.5, 2);
  run(cloud, 1);
  assert.ok(cloud.level > 0 && cloud.level < 0.5, `half way through: ${cloud.level}`);
  run(cloud, 1.05);
  assert.equal(cloud.level, 0.5);
  assert.ok(Math.abs(w.scene.fog.density - densityAt(0.5)) < 1e-9);
  cloud.setLevel(1); // CLOUD.ease
  run(cloud, CLOUD.ease + DT);
  assert.equal(cloud.level, 1);
  assert.ok(Math.abs(w.scene.fog.density - densityAt(1)) < 1e-9);
  cloud.setLevel(0.25, 0); // at once
  assert.equal(cloud.level, 0.25);
  assert.ok(Math.abs(w.scene.fog.density - densityAt(0.25)) < 1e-9);
  cloud.dispose();
});

test('a finger parts the mist temporarily, and the final bank crosses at the rider’s height', () => {
  const w = world();
  const cloud = createCloud(w);
  cloud.setLevel(.82, 0);
  const before = w.scene.fog.density;
  cloud.clearAt([2, 4], 8, .45, 2);
  run(cloud, .5);
  assert.ok(w.scene.fog.density < before * .6);
  assert.equal(cloud.level, .82);
  run(cloud, 1.6);
  assert.equal(w.scene.fog.density, before);
  cloud.crossAt(new THREE.Vector3(2, 8, 4), new THREE.Vector3(0, 0, 1));
  run(cloud, .5);
  const bank = cloud.cards.filter(card => card.alive && card.kind === 'lift');
  assert.equal(bank.length, 12);
  assert.ok(bank.every(card => card.y > 6 && card.y < 10 && card.opacity > 0));
  run(cloud, 3.5);
  assert.ok(bank.every(card => !card.alive));
  cloud.dispose();
});

test('the cloud is as thick after ten seconds without an update as before', () => {
  const w = world();
  const cloud = createCloud(w);
  cloud.setLevel(0.75, 1);
  run(cloud, 0.5);
  const [level, density] = [cloud.level, w.scene.fog.density];
  // the game held (a pause, the book open): ten seconds go by and nothing updates it
  assert.equal(cloud.level, level);
  assert.equal(w.scene.fog.density, density);
  // and the look eased while it holds the fog changes the fog's colour, never its density
  const ease = easeLight(w, LOOKS.inCloud, 1);
  for (let i = 0; i < 40; i++) w.effects.update(DT);
  assert.equal(ease.done, true);
  assert.equal(w.scene.fog.density, density);
  cloud.update(0, 0);
  assert.equal(w.scene.fog.density, density);
  cloud.dispose();
});

test('blowAway brings the level to 0 within CLOUD.blow and the cards fly out from `from`; reduced: they only fade', () => {
  for (const reduced of [false, true]) {
    const w = world();
    const cloud = createCloud(w, { reduced });
    cloud.setLevel(1, 0);
    const from = new THREE.Vector3(3, 0, -2);
    const handle = cloud.blowAway({ from });
    assert.equal(handle.done, false);
    run(cloud, 0.2);
    const ring = () => cloud.cards.filter(c => c.kind === 'ring' && c.alive);
    assert.ok(ring().length >= 12, `a ring of cards: ${ring().length}`);
    const out = cards => cards.map(c => Math.hypot(c.x - from.x, c.z - from.z));
    const early = out(ring());
    const opacityEarly = ring().reduce((sum, c) => sum + c.opacity, 0);
    run(cloud, 1.2);
    const later = out(ring());
    const opacityLater = ring().reduce((sum, c) => sum + c.opacity, 0);
    if (reduced) {
      early.forEach((d, i) => assert.ok(Math.abs(later[i] - d) < 1e-9, 'no card moves'));
      assert.ok(opacityLater < opacityEarly, 'they fade');
    } else {
      early.forEach((d, i) => assert.ok(later[i] > d + 5, `card ${i} flies out: ${d} -> ${later[i]}`));
    }
    run(cloud, CLOUD.blow - 1.4 + DT);
    assert.equal(handle.done, true);
    assert.equal(cloud.level, 0);
    assert.ok(Math.abs(w.scene.fog.density - LOOKS.sunset.fog.density) < 1e-9, 'the clear air of the sunset');
    run(cloud, 3);
    assert.equal(ring().length, 0, 'gone once it is over');
    cloud.dispose();
  }
});

test('the moving cards: a swirl, the lift over a print and the golden glow; reduced, the swirl brightens and does not turn', () => {
  for (const reduced of [false, true]) {
    const w = world();
    const cloud = createCloud(w, { reduced });
    cloud.setLevel(0.5, 0);
    cloud.swirlAt(new THREE.Vector3(5, 0, 0));
    run(cloud, 0.1);
    const swirl = cloud.cards.filter(c => c.kind === 'swirl' && c.alive);
    assert.ok(swirl.length >= 1);
    const at = swirl.map(c => [c.x, c.z]);
    run(cloud, 0.5);
    const moved = swirl.some((c, i) => Math.hypot(c.x - at[i][0], c.z - at[i][1]) > 0.1);
    assert.equal(moved, !reduced);
    if (reduced) assert.ok(swirl.every(c => c.bright > 0), 'it brightens');
    cloud.liftAt(new THREE.Vector3(10, 0, 0));
    run(cloud, 0.6);
    assert.ok(w.scene.fog.density < densityAt(0.5), 'the cloud lifts a little as the print is counted');
    run(cloud, 3);
    assert.ok(Math.abs(w.scene.fog.density - densityAt(0.5)) < 1e-9, 'and closes again');
    cloud.glow(new THREE.Vector3(0, 3, -20), 1);
    run(cloud, 1);
    assert.ok(cloud.glowLevel > 0.9);
    cloud.glow(null, 0);
    run(cloud, 1.5);
    assert.ok(cloud.glowLevel < 0.01);
    cloud.dispose();
  }
});

test('dispose gives the fog back: the look\'s own density and colour', () => {
  const w = world();
  const cloud = createCloud(w);
  cloud.setLevel(1, 0);
  w.scene.fog.color.set(LOOKS.inCloud.fog.color);
  w.scene.add(cloud.group);
  cloud.dispose();
  assert.equal(w.scene.fog.density, LOOKS.lowSun.fog.density);
  assert.equal(w.scene.fog.color.getHex(), new THREE.Color(LOOKS.lowSun.fog.color).getHex());
  assert.equal(cloud.group.parent, null);
  assert.equal(w.scene.fog.userData.heldBy ?? null, null);
});

test('the belt\'s and the top\'s ground lies between 0 and 3 m; the slope\'s ledge is on the far land, east of the ridge', () => {
  const w = world();
  const belt = createBelt(w, { grey: true, prints: PRINTS });
  const top = createTop(w, { grey: true });
  for (const [place, reach] of [[belt, 60], [top, FJALL.top.radius]]) {
    for (let x = -reach; x <= reach; x += 3) {
      for (let z = -reach; z <= reach; z += 3) {
        if (Math.hypot(x, z) > reach) continue;
        const y = place.heightAt(x, z);
        assert.ok(y >= 0 && y <= 3, `${x}, ${z}: ${y}`);
      }
    }
    assert.ok(place.group.isObject3D);
    place.update(DT, 0);
  }
  assert.ok(belt.cloud && typeof belt.cloud.setLevel === 'function');
  assert.equal(belt.prints.targets.length, 6);
  assert.ok(top.heightAt(FJALL.top.radius + 60, 0) < FJALL.top.sea, 'the top falls away into the sea of cloud');
  const slope = createSlope(w, { grey: true });
  const [x, z] = slope.ledge;
  assert.ok(x > FJALL.ridge[0], 'east of the ridge');
  assert.ok(Math.hypot(x - FJALL.ridge[0], z - FJALL.ridge[1]) < 400);
  assert.ok(slope.far.shown, 'its far land shows');
  assert.ok(Math.abs(slope.heightAt(x, z) - slope.far.heightAt(x, z)) < 4, 'on the far land');
  assert.ok(slope.heightAt(x, z) >= slope.far.heightAt(x, z), 'and over it');
  slope.update(DT, 0);
  for (const place of [belt, top, slope]) place.dispose();
});

// ---- Task 8: the stages for real -------------------------------------------------------------------------------------

const LENGTHS = { thorsedla: 22, kambedla: 7, uggedla: 14, sloedla: 7.5, flugedla: 7.5, gramedla: 12 }; // STYLE.md section 3

test('from view_east the pool, the falls, the Fen and the glade are in frame, wide and upright, with no ground in between', () => {
  const w = world();
  const slope = createSlope(w, { grey: true });
  const shot = SHOTS.hlid.view_east;
  const camera = new THREE.PerspectiveCamera(shot.fov, 1280 / 800, 0.1, 6000);
  camera.position.set(...shot.position);
  camera.up.set(0, 1, 0);
  camera.lookAt(new THREE.Vector3(...shot.target));
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  assert.ok(shot.fov >= 38, 'a wide shot (the forest filling the frame: 40 degrees, as wide upright, where the director keeps the width)');
  // upright: the camera's right is level (no roll), and up on the screen is up in the world
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  assert.ok(Math.abs(right.y) < 1e-6, `rolled: ${right.y}`);
  assert.ok(up.y > 0.9, 'upright');
  const route = createRoute();
  const on = (x, z, above) => new THREE.Vector3(x, slope.far.heightAt(x, z) + above, z);
  const things = {
    pool: new THREE.Vector3(route.pool.center[0], route.pool.level + 0.5, route.pool.center[1]),
    falls: new THREE.Vector3(FALLS.x + 10, FALLS.top + 8, FALLS.z), // its lip and the spray rising over it (the face looks east, away)
    fen: on(-60, 90, 6),
    glade: on(-832, -192, 8),
  };
  const from = camera.position;
  for (const [name, point] of Object.entries(things)) {
    const p = point.clone().project(camera);
    assert.ok(Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 && p.z < 1, `${name} in frame: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
    // the line of sight to it stays over the ground all the way (the last 2 % is the thing's own ground)
    for (let t = 0.01; t < 0.98; t += 0.0025) {
      const q = from.clone().lerp(point, t);
      assert.ok(q.y > slope.heightAt(q.x, q.z), `${name}: ground in between at ${q.x.toFixed(0)}, ${q.z.toFixed(0)} (t ${t.toFixed(3)})`);
    }
  }
  slope.dispose();
});

test('the top holds everyone: six discs inside the rim, none overlapping, 12 m free in the middle', () => {
  const top = createTop(world(), { grey: true });
  assert.deepEqual(top.room.map(r => r.friend).sort(), Object.keys(LENGTHS).sort());
  for (const { friend, at, r } of top.room) {
    assert.equal(r, LENGTHS[friend] / 2, `${friend}: half her length`);
    const d = Math.hypot(...at);
    assert.ok(d + r <= top.radius, `${friend} inside the rim: ${d + r}`);
    assert.ok(d - r >= 12, `${friend} keeps the middle free: ${d - r}`);
  }
  for (let i = 0; i < top.room.length; i++) {
    for (let j = i + 1; j < top.room.length; j++) {
      const [a, b] = [top.room[i], top.room[j]];
      assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) >= a.r + b.r, `${a.friend} and ${b.friend} overlap`);
    }
  }
  assert.deepEqual(top.centre, [0, 0]);
  top.dispose();
});

test('the top is flat (no step over 0.3 m inside the rim); every wayUp starts under the sea and ends 8 m inside the rim', () => {
  const top = createTop(world(), { grey: true });
  for (let x = -top.radius; x < top.radius; x += 1) {
    for (let z = -top.radius; z < top.radius; z += 1) {
      if (Math.hypot(x + 1, z + 1) > top.radius) continue;
      const y = top.heightAt(x, z);
      assert.ok(Math.abs(top.heightAt(x + 1, z) - y) <= 0.3 && Math.abs(top.heightAt(x, z + 1) - y) <= 0.3, `a step at ${x}, ${z}`);
    }
  }
  for (let k = 0; k < 24; k++) {
    const angle = (k / 24) * Math.PI * 2;
    const [ex, ez] = top.edge(angle);
    const rim = Math.hypot(ex, ez);
    assert.ok(rim >= top.radius && Math.abs(top.heightAt(ex, ez) - top.sea.level) < 0.05, `the rim at ${k}: where the ground meets the cloud`);
    const way = top.wayUp(angle);
    assert.equal(way.length, 3);
    assert.ok(top.heightAt(...way[0]) < top.sea.level, `way ${k} starts under the sea`);
    assert.ok(Math.abs(Math.hypot(...way[2]) - (rim - 8)) < 1e-6, `way ${k} ends 8 m inside the rim`);
    const end = top.heightAt(...way[2]);
    assert.ok(end >= 0 && end <= 3, `way ${k} ends on the top: ${end}`);
  }
  top.dispose();
});

test('createTop alone builds with no chapter 6 state, and dispose leaves the scene as it found it', () => {
  const source = readFileSync(new URL('../world/fjall/top.js', import.meta.url), 'utf8');
  assert.ok(!/chapters\//.test(source), 'top.js imports nothing of a chapter');
  const w = world();
  const before = [...w.scene.children];
  const top = createTop(w);
  assert.equal(top.group.parent, w.scene);
  assert.ok(top.plants.length > 50, 'grass, low plants and rocks');
  assert.ok(top.sea.cards && top.sea.bank, 'the sea of cloud and its bank');
  for (let t = 0; t < 1; t += DT) top.update(DT, t);
  const swell = top.sea.wave({ from: [-40, 30], strength: 3, seconds: 0.5 });
  for (let t = 0; t < 0.6; t += DT) top.update(DT, t);
  assert.ok(swell.done, 'the swell has passed');
  top.veil.setLevel(1);
  top.sea.setGlow(0.5);
  top.dispose();
  assert.deepEqual(w.scene.children, before);
  assert.equal(top.group.parent, null);
});

test('the sea glows in the colour it is given, and with none as it did', () => {
  const top = createTop(world());
  const glowOf = cards => cards.uniforms.uGlow.value.clone();
  const warm = new THREE.Color('#ffb46b');
  top.sea.setGlow(0.8);
  assert.ok(glowOf(top.sea.cards).equals(warm.clone().multiplyScalar(0.8 * 0.6)), 'with no colour the warm glow of before');
  assert.ok(glowOf(top.sea.bank).equals(warm.clone().multiplyScalar(0.8 * 0.6 * 0.6)), 'the bank at 0.6 of it, as before');
  const pink = new THREE.Color('#ff4fd8');
  top.sea.setGlow(0.8, '#ff4fd8');
  assert.ok(glowOf(top.sea.cards).equals(pink.clone().multiplyScalar(0.8 * 0.6)), 'the sea in pink');
  assert.ok(glowOf(top.sea.bank).equals(pink.clone().multiplyScalar(0.8 * 0.6 * 0.6)), 'its bank in pink');
  const rim = top.group.children.find(m => m.name === 'Sea of cloud: round the rim and its heaps');
  assert.ok(rim.material.uniforms.uGlow.value.equals(pink.clone().multiplyScalar(0.8 * 0.6)), 'the rim\'s puffs in pink');
  top.sea.setGlow(0.5);
  assert.ok(glowOf(top.sea.cards).equals(warm.clone().multiplyScalar(0.5 * 0.6)), 'and with none again, warm');
  top.dispose();
});

test('ripples are a function: the same list gives the same sea, an empty one its rest; sea.wave still runs out and ends at rest', () => {
  const top = createTop(world());
  const centres = top.sea.cards.mesh.geometry.getAttribute('aCentre');
  const rest = Float32Array.from(centres.array);
  const heights = () => Float32Array.from(centres.array);
  // a card about 120 m out, far from the second ripple: the first ripple's front stands on it
  const cards = centres.count / 4;
  let card = 0;
  for (let k = 0; k < cards; k++) {
    const d = Math.hypot(rest[k * 12], rest[k * 12 + 2]);
    if (Math.abs(d - 120) < 15 && Math.hypot(rest[k * 12] - 400, rest[k * 12 + 2] + 300) > 200) { card = k; break; }
  }
  const front = Math.hypot(rest[card * 12], rest[card * 12 + 2]);
  const one = [{ from: [0, 0], front, strength: 2 }, { from: [400, -300], front: 60, strength: 1.5 }];
  top.sea.ripples(one);
  const first = heights();
  assert.notDeepEqual(first, rest, 'the cards rise');
  assert.ok(Math.abs(first[card * 12 + 1] - rest[card * 12 + 1] - 2) < 0.01, 'on the front, lifted by its strength');
  for (let i = 0; i < centres.array.length; i += 3) assert.ok(first[i] === rest[i] && first[i + 2] === rest[i + 2], 'only heights move');
  top.sea.ripples([{ from: [-50, 10], front: 300, strength: 4 }]);
  top.update(0.5, 1);
  top.sea.ripples(one);
  assert.deepEqual(heights(), first, 'the same list, the same sea, whatever came before');
  // at most four: a fifth changes nothing
  const four = [...one, { from: [5, 5], front: 80, strength: 1 }, { from: [-5, 5], front: 200, strength: 1 }];
  top.sea.ripples(four);
  const withFour = heights();
  top.sea.ripples([...four, { from: [0, 0], front: 400, strength: 3 }]);
  assert.deepEqual(heights(), withFour, 'the fifth is not drawn');
  top.sea.ripples([]);
  assert.deepEqual(heights(), rest, 'an empty list is the rest');
  // and the swell as scenes 1 and 2 have it: it runs out and ends exactly at rest
  const swell = top.sea.wave({ from: [-40, 30], strength: 3, seconds: 0.5 });
  top.update(0.2, 1.2);
  assert.notDeepEqual(heights(), rest, 'the swell lifts them');
  for (let t = 0; t < 0.6; t += DT) top.update(DT, t);
  assert.ok(swell.done, 'the swell has passed');
  assert.deepEqual(heights(), rest, 'and the sea is at rest');
  top.dispose();
});

test('in the cloud at level 0.5 a bush 30 m off is whiter than one 8 m off; at level 1 neither shows beyond 20 m', () => {
  const w = world();
  const belt = createBelt(w, { prints: PRINTS });
  const bushes = belt.plants.filter(p => p.name === 'bush').map(p => new THREE.Vector3(p.x, p.y + 0.8, p.z));
  // an eye in the cloud, 3 m up, 8 m from one bush and about 30 m from another
  let eye = null, near = null, far = null;
  for (const n of bushes) {
    for (let k = 0; k < 16 && !far; k++) {
      const e = new THREE.Vector3(n.x + Math.cos(k * 0.39) * 8, 3, n.z + Math.sin(k * 0.39) * 8);
      const f = bushes.find(p => Math.abs(e.distanceTo(p) - 30) < 3);
      if (f) [eye, near, far] = [e, n, f];
    }
    if (far) break;
  }
  assert.ok(eye, 'a bush near and one far');
  // the fog the engine draws (engine/fog.js): its density at the eye's height times the path, nearly level here
  const falloff = w.look.fog.heightFalloff;
  const fogged = p => 1 - Math.exp(-w.scene.fog.density * Math.exp(-falloff * eye.y) * eye.distanceTo(p));
  belt.cloud.setLevel(0.5, 0);
  assert.ok(fogged(far) > fogged(near) + 0.2, `${fogged(far)} vs ${fogged(near)}`);
  belt.cloud.setLevel(1, 0);
  for (const p of belt.plants) {
    const at = new THREE.Vector3(p.x, p.y + 0.5, p.z);
    if (eye.distanceTo(at) > 20) assert.ok(fogged(at) > 0.95, `shows at ${eye.distanceTo(at).toFixed(1)} m`);
  }
  belt.dispose();
});

// ---- the audit (B10): the cloud's blow and the light finish cleanly ----------------------------------------------------

test('setLevel during a blow finishes the blow: whoever waits on it goes on', () => {
  const w = world();
  const cloud = createCloud(w);
  cloud.setLevel(1, 0);
  const blown = cloud.blowAway({ from: [0, 0] });
  run(cloud, 0.5);
  cloud.setLevel(0.5, 0);
  assert.equal(blown.done, true);
  cloud.dispose();
});

test('the ring of her roar is whole however many swirls are in the cloud', () => {
  const w = world();
  const cloud = createCloud(w);
  cloud.setLevel(1, 0);
  for (let i = 0; i < 12; i++) cloud.swirlAt([i * 3, 0]); // a child tapping wrong again and again
  for (let i = 0; i < 3; i++) cloud.liftAt([i * 4, 2]);
  cloud.blowAway({ from: [0, 0] });
  assert.equal(cloud.cards.filter(c => c.alive && c.kind === 'ring').length, 24);
  assert.equal(cloud.cards.filter(c => c.alive && c.kind === 'drift').length, 14, 'the wisps round the camera stay');
  cloud.dispose();
});

test('blowAway ends at the fog of the look the light is going to (world.lightLook)', () => {
  const w = world();
  w.look = LOOKS.lowSun;
  const cloud = createCloud(w);
  cloud.setLevel(1, 0);
  w.lightLook = LOOKS.afterRoar;
  const blown = cloud.blowAway({ from: [0, 0] });
  run(cloud, CLOUD.blow + DT);
  assert.equal(blown.done, true);
  assert.ok(Math.abs(w.scene.fog.density - LOOKS.afterRoar.fog.density) < 1e-9, `${w.scene.fog.density}`);
  cloud.dispose();
});

test('dispose while the cloud holds the fog gives the sky\'s fog glow back', () => {
  // held at dispose (a chapter left in the cloud): the sky's horizon glow is the look's again, not the one the cloud matched it to
  const v = world();
  v.look = LOOKS.lowSun;
  v.lightLook = LOOKS.inCloud;
  const sky = v.sky.dome.material.uniforms;
  const held = createCloud(v);
  held.setLevel(1, 0);
  run(held, 0.2);
  held.dispose();
  assert.equal(sky.uFogSun.value.getHex(), new THREE.Color(LOOKS.inCloud.fog.sunColor).getHex());
  assert.equal(sky.uFogSunStrength.value, LOOKS.inCloud.fog.sunStrength);
});

test('the light eased while the cloud holds the fog takes the density on from where the cloud lets go of it, with no jump', () => {
  const w = { ...world(), look: LOOKS.lowSun };
  const cloud = createCloud(w);
  cloud.setLevel(1, 0);
  const ease = easeLight(w, LOOKS.sunset, 3); // the roar's: the cloud blows away under it, over the same 3 s
  const blown = cloud.blowAway({ from: [0, 0], seconds: 2 });
  let last = w.scene.fog.density, most = 0;
  for (let t = 0; t < 3.5; t += DT) {
    w.effects.update(DT);
    cloud.update(DT, t);
    most = Math.max(most, Math.abs(w.scene.fog.density - last));
    last = w.scene.fog.density;
  }
  assert.equal(blown.done, true);
  assert.equal(ease.done, true);
  assert.ok(most < 0.01, `the fog jumped by ${most}`);
  assert.ok(Math.abs(w.scene.fog.density - LOOKS.sunset.fog.density) < 1e-9);
  cloud.dispose();
});

test('topRooms() are the top\'s own rooms, with no top built (fjall-toppur.js reads them)', async () => {
  const { topRooms } = await import('../world/fjall/top.js');
  const top = createTop(world(), { grey: true });
  assert.deepEqual(topRooms(), top.room);
  top.dispose();
  const page = readFileSync(new URL('../chapters/fjall-toppur.js', import.meta.url), 'utf8');
  assert.ok(page.includes('topRooms()') && !/createTop\(\{ scene: null \}/.test(page), 'the page builds no top at import');
});

// ---- chapter 6's places built a slice at a time (world/forest/slices.js), as main.js builds them while the title flies ----
// They are built here as the chapter builds them (kafli6.js locations), with its painted plants loaded and the far friends' models
// still on their way, so nothing a test compares is waiting for a file.
const painted = { loadModel: url => loadGlb(new URL(url)) };
await loadForestModels(painted, 'kafli6');
const storyWorld = () => ({ ...world(), renderer: pageRenderer(), forestModels: painted.forestModels, loadModel: () => new Promise(() => {}), params: new URLSearchParams('') });
/** A renderer as the page's own frames leave it (`now`), that keeps what a build draws with it (the far trees' pictures: `drawn`). */
const PAGE = { target: null, colour: '94b1c2', alpha: 0.4 };
function pageRenderer() {
  const now = { ...PAGE }, drawn = [];
  return {
    toneMappingExposure: 1, now, drawn,
    getRenderTarget: () => now.target, setRenderTarget(target) { now.target = target; },
    getClearColor: out => out.set(`#${now.colour}`), getClearAlpha: () => now.alpha,
    setClearColor(colour, alpha) { now.colour = colour.getHexString(); now.alpha = alpha; },
    clear() {},
    render(scene) {
      const { width, height, texture } = now.target;
      drawn.push([width, height, texture.colorSpace, now.colour, now.alpha, ...scene.children.map(o => `${bytes(o.geometry.attributes.position.array)} ${o.material.fragmentShader}`)]);
    },
  };
}
const PLACES = ['hlid', 'sky', 'toppur'];
/** A clock that moves one millisecond each time it is read, so a budget of n ms is n steps whatever the machine is doing. */
const steppingClock = () => { let t = 0; return () => ++t; };

/** The bytes of an array, short: its kind, its length and a hash of them. */
const bytes = array => `${array.constructor.name} ${array.length} ${createHash('sha1').update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength)).digest('base64')}`;
/** Everything in a place's group, in order: each object and how it is drawn, its geometry's arrays, its instances and its pictures. */
function contents(group) {
  const out = [];
  group.traverse(o => {
    const { geometry: g, material: m } = o;
    out.push({
      name: o.name, type: o.type, visible: o.visible, order: o.renderOrder, shadow: [o.castShadow, o.receiveShadow], culled: o.frustumCulled,
      at: [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()], children: o.children.length,
      material: m && [m.type, m.name, m.color?.getHex(), m.opacity, m.transparent, m.fog, m.customProgramCacheKey?.()],
      pictures: m && [m.map, ...Object.values(m.uniforms ?? {}).map(u => u.value)].filter(v => v?.isTexture && v.image?.data).map(v => bytes(v.image.data)),
      arrays: g && Object.entries(g.attributes).map(([name, a]) => `${name} ${a.itemSize}${a.normalized ? ' normalized' : ''} ${bytes(a.array)}`),
      index: g?.index && bytes(g.index.array),
      drawn: g && [g.drawRange.start, g.drawRange.count, ...(g.boundingSphere ? [...g.boundingSphere.center.toArray(), g.boundingSphere.radius] : [])],
      instances: o.isInstancedMesh && [o.count, bytes(o.instanceMatrix.array)],
    });
  });
  return out;
}
/** A place's ground, sampled over all of it: what feet stand on and what a camera is kept over. */
function groundOf(place) {
  const [cx, cz] = place.ledge ?? place.centre ?? [0, 0];
  return Array.from({ length: 400 }, (_, i) => [cx + ((i % 20) - 9.5) * 9.7, cz + (Math.floor(i / 20) - 9.5) * 9.7]).map(([x, z]) => [place.heightAt(x, z), place.seenAt(x, z)]);
}

for (const name of PLACES) {
  test(`${name} built a slice at a time is the very place that is built at once, and nothing of it shows before it is whole`, async () => {
    const { build } = kafli6.locations[name];
    const page = storyWorld();
    const whole = build(page);
    assert.equal(typeof whole.then, 'undefined', 'with no slicer: the place itself, not a promise of it');
    assert.equal(page.renderer.drawn.length, name === 'hlid' ? 2 : 0, 'the far trees\' pictures and their light');
    const expected = contents(whole.group), ground = groundOf(whole), plants = structuredClone(whole.plants);
    assert.ok(expected.length > 6 && plants.length > 60, `${expected.length} objects, ${plants.length} plants`);
    whole.dispose();

    const w = storyWorld();
    const showing = () => w.scene.children.filter(o => o.visible).map(o => o.name);
    let waits = 0;
    const wait = async () => { // a frame of the page's own
      waits++;
      assert.deepEqual(showing(), [], 'half made and in the picture');
      assert.deepEqual(w.renderer.now, PAGE, 'the renderer as the page has it');
    };
    const building = build(w, { slice: { budget: () => 5, now: steppingClock(), wait } });
    assert.equal(typeof building.then, 'function', 'with a slicer: a promise of the place');
    assert.deepEqual(showing(), []);
    const place = await building;
    assert.ok(waits > 20, `${waits} waits`);
    assert.equal(place.group.parent, w.scene, 'whole, it adds itself to the scene');
    assert.equal(w.scene.children.filter(o => o.visible).length, 1, 'and nothing but its own group');
    const made = contents(place.group);
    made.forEach((object, i) => assert.deepEqual(object, expected[i], `object ${i}: ${object.name}`));
    assert.equal(made.length, expected.length);
    assert.deepEqual(structuredClone(place.plants), plants);
    assert.deepEqual(groundOf(place), ground);
    assert.deepEqual(w.renderer.drawn, page.renderer.drawn, 'the same pictures drawn');
    assert.deepEqual(w.renderer.now, PAGE);
    place.dispose();
    assert.deepEqual(showing(), []);
  });

  test(`${name} is built in many short steps: none of them is more than a small share of the whole build`, async () => {
    const { build } = kafli6.locations[name];
    // a budget of one step a slice, each timed; the least of three builds, so what else the machine did in one of them is not counted
    let least = null;
    for (let turn = 0; turn < 3; turn++) {
      const took = [];
      let began = 0;
      const place = await build(storyWorld(), { slice: {
        now: steppingClock(), wait: () => Promise.resolve(), budget: () => { began = performance.now(); return 1; }, onSlice: () => took.push(performance.now() - began),
      } });
      place.dispose();
      assert.ok(!least || least.length === took.length, `the same steps each time: ${least?.length} and ${took.length}`);
      least = least ? least.map((ms, i) => Math.min(ms, took[i])) : took;
    }
    const whole = least.reduce((sum, ms) => sum + ms, 0), longest = Math.max(...least);
    assert.ok(least.length > 60, `${least.length} steps`);
    assert.ok(longest < whole * 0.15, `the longest of ${least.length} steps (number ${least.indexOf(longest)}) took ${longest.toFixed(1)} of ${whole.toFixed(1)} ms`);
  });
}

test('stages of one seed share one noise while any of them is alive, also when one is built between two steps of another', () => {
  const w = world();
  const seed = 977; // no other test's
  const steps = createStageLookSteps(w, { seed });
  for (let i = 0; i < 40; i++) steps.next(); // a part of its noise
  const second = createStageLook(w, { seed });
  const first = runSync(steps);
  assert.equal(first.noise, second.noise);
  assert.equal(first.library, second.library);
  let gone = 0;
  first.noise.addEventListener('dispose', () => { gone++; });
  second.dispose();
  assert.equal(gone, 0, 'the first still draws with it');
  first.dispose();
  assert.equal(gone, 1);
  const third = createStageLook(w, { seed });
  assert.notEqual(third.noise, first.noise, 'let go with the last of them: the next makes its own');
  third.dispose();
});

test('a place of chapter 6 the scene goes to, or lets go, while it is being built a slice at a time is awaited, or thrown away', async () => {
  const w = storyWorld();
  const locations = createLocations({ world: w, locations: kafli6.locations, build: () => { throw new Error('every place of chapter 6 builds itself'); } });
  let slices = 0, open = null;
  const slice = { budget: () => 5, now: steppingClock(), onSlice: () => { slices++; }, wait: () => new Promise(resolve => { open = resolve; setImmediate(resolve); }) };
  const prepared = locations.prepare('toppur', { sliced: true, slice });
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(slices > 0 && open, 'under way');
  assert.equal(w.scene.getObjectByName('Fjall: the top'), undefined);
  await locations.setLocation('toppur'); // the story comes there now
  assert.ok(slices > 20, `${slices} slices`);
  const top = await prepared;
  assert.equal(w.forest, top);
  assert.equal(top.group.visible, true);
  assert.equal(w.scene.children.filter(o => o.name === 'Fjall: the top').length, 1, 'one build of it');

  const gone = locations.prepare('sky', { sliced: true, slice });
  await new Promise(resolve => setImmediate(resolve));
  locations.release('sky');
  assert.equal(await gone, null, 'let go while it was being built');
  assert.equal(w.scene.getObjectByName('Fjall: the belt of cloud'), undefined);
  assert.deepEqual(w.scene.children.filter(o => o.visible).map(o => o.name), ['Fjall: the top']);
  // the two share their noise and their plants (look.js createStageLook): the top keeps them when the belt is thrown away
  const again = await locations.prepare('sky');
  assert.equal(again.group.visible, false);
  assert.equal(w.scene.children.filter(o => o.name === 'Fjall: the belt of cloud').length, 1);
  locations.release('sky');
  top.dispose();
});
