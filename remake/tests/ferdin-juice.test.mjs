import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  STOP_COLOURS, SHOOT_EVENTS,
  stopColourAt, shootingStarsAt, auroraColoursAt,
  mothRideAt, cameraJuiceAt,
  createRideParticles, createRideChimes, createTouchMagic,
} from '../chapters/ferdin-juice.js';
import { ORDER, STOPS, stopOf } from '../chapters/ferdin-stops.js';
import { SONG } from '../chapters/ferdin-song.js';
import { FRAMHALD, RIDE_SECONDS } from '../chapters/ferdin-score.js';
import { createFakeContext } from './fake-audio.mjs';

test('stopColourAt returns valid hex + rgb across the whole ride and blends smoothly at stop borders', () => {
  for (const s of STOPS) {
    const mid = stopColourAt((s.from + s.to) * 0.5);
    assert.match(mid.hex, /^#[0-9a-f]{6}$/i);
    assert.equal(mid.rgb.length, 3);
    assert.ok(mid.rgb.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
  }
  const gramedla = stopOf('gramedla');
  const atEdge = stopColourAt(gramedla.from + 0.01);
  const later = stopColourAt(gramedla.from + 2.5);
  assert.equal(later.hex.toLowerCase(), STOP_COLOURS.gramedla.toLowerCase());
  assert.notEqual(atEdge.hex.toLowerCase(), later.hex.toLowerCase());
});

test('shootingStarsAt fires meteors across all 6 friends, builds a 6-colour held "skóginn" climax, and calms under reduced motion', () => {
  assert.ok(SHOOT_EVENTS.length >= 20, 'at least 20 timed shooting stars across the 3:26 ride');
  for (const friend of ORDER) {
    const stop = stopOf(friend);
    const hit = shootingStarsAt(stop.from + 0.55);
    assert.ok(hit.length >= 1, `welcome shooting star active during ${friend}`);
    assert.equal(hit[0].colour.toLowerCase(), STOP_COLOURS[friend].toLowerCase());
  }
  // During the held "skóginn" note, multiple distinct friend-coloured meteors cross the sky
  const colours = new Set();
  for (let t = SONG.held.from; t <= SONG.held.to; t += 0.25) {
    for (const s of shootingStarsAt(t)) colours.add(s.colour.toLowerCase());
  }
  assert.equal(colours.size, 6, 'all six friends have shooting stars during the held note');

  // Reduced motion keeps fewer, calmer meteors
  let fullCount = 0, reducedCount = 0;
  for (let t = 0; t < RIDE_SECONDS; t += 0.4) {
    fullCount += shootingStarsAt(t).length;
    reducedCount += shootingStarsAt(t, { reduced: true }).length;
  }
  assert.ok(reducedCount > 0 && reducedCount < fullCount, 'reduced motion keeps calm subset');
});

test('auroraColoursAt glides smoothly through three bright hex hues and locks calmly under reduced motion', () => {
  const allir = stopOf('allir');
  const early = auroraColoursAt(allir.from + 0.5);
  const mid = auroraColoursAt((allir.from + SONG.held.from) * 0.5);
  const held = auroraColoursAt(SONG.held.from + 1.5);
  for (const palette of [early, mid, held]) {
    assert.equal(palette.length, 3);
    for (const hex of palette) assert.match(hex, /^#[0-9a-f]{6}$/i);
  }
  assert.notDeepEqual(early, held);
  assert.deepEqual(auroraColoursAt(allir.from + 1, { reduced: true }), auroraColoursAt(SONG.held.from + 2, { reduced: true }));
});

test('mothRideAt stays within 2 m of Egill across the whole ride, calms in Mosi, and rises gently in outro', () => {
  let maxDist = 0;
  for (let t = 0; t <= FRAMHALD.at + 1; t += 0.5) {
    const m = mothRideAt(t);
    const dist = Math.hypot(m.loop, m.up + m.amp);
    if (dist > maxDist) maxDist = dist;
  }
  assert.ok(maxDist < 2.0, `moth stays close to Egill (max ${maxDist.toFixed(2)} m < 2.0 m)`);

  const mosi = mothRideAt(stopOf('mosi').from + 4);
  const chorus = mothRideAt(stopOf('flugedla').from + 4);
  assert.ok(mosi.amp < chorus.amp && mosi.loop < chorus.loop, 'moth is calmer during Mosi than chorus');

  const outroStart = mothRideAt(stopOf('endir').from + 0.2);
  const outroEnd = mothRideAt(FRAMHALD.at - 0.5);
  assert.ok(outroEnd.up > outroStart.up, 'moth spirals higher toward the 7th star in the outro');
  assert.equal(mothRideAt(40, { reduced: true }).amp, 0);
});

test('cameraJuiceAt is zero at t=0 and under reduced motion, muted in Mosi, and pure in seconds', () => {
  assert.deepEqual(cameraJuiceAt(0), { roll: 0, rumble: [0, 0, 0] });
  assert.deepEqual(cameraJuiceAt(35, { reduced: true }), { roll: 0, rumble: [0, 0, 0] });
  assert.equal(cameraJuiceAt(stopOf('mosi').from + 4).roll, 0, 'roll muted during Mosi look-down');

  const a = cameraJuiceAt(22.4);
  const b = cameraJuiceAt(22.4);
  assert.deepEqual(a, b, 'pure deterministic function of seconds');
  assert.ok(Math.abs(THREE.MathUtils.radToDeg(a.roll)) <= 1.2, 'gentle roll under 1.2 degrees');
});

test('createRideParticles uses a single LightPoints mesh and disposes cleanly', () => {
  const scene = new THREE.Scene();
  const particles = createRideParticles({ scene });
  assert.equal(scene.children.length, 1);
  particles.update(22, {
    place: new THREE.Vector3(0, 12, 0),
    egillPos: new THREE.Vector3(0, 12, 0),
    height: 12,
    endingLight: 0,
  });
  particles.update(FRAMHALD.at, {
    place: new THREE.Vector3(0, 80, 0),
    egillPos: new THREE.Vector3(0, 80, 0),
    height: 80,
    endingLight: 1,
  });
  particles.dispose();
  assert.equal(scene.children.length, 0);
});

test('createRideChimes plays cleanly on running context without touching soundLog, and disposes safely', () => {
  const ctx = createFakeContext();
  ctx.state = 'running';
  const chimes = createRideChimes({ context: ctx, output: ctx.destination });
  chimes.moonTip();
  chimes.starBloom();
  chimes.touch(0.5);
  assert.ok(ctx.oscillators.length >= 9, 'scheduled moonTip + starBloom + touch oscillators');
  chimes.dispose();
  const before = ctx.oscillators.length;
  chimes.moonTip();
  assert.equal(ctx.oscillators.length, before, 'no notes after dispose');
});

test('createTouchMagic spawns star-glitter bursts on pointerdown, ignores UI buttons, caps active bursts, and cleans up on dispose', () => {
  const listeners = new Map();
  const makeEl = tag => {
    const el = {
      tagName: tag.toUpperCase(),
      className: '',
      style: {
        _props: new Map(),
        setProperty(k, v) { this._props.set(k, v); },
      },
      children: [],
      attrs: new Map(),
      parent: null,
      setAttribute(k, v) { this.attrs.set(k, v); },
      append(...nodes) { for (const n of nodes) { n.parent = this; this.children.push(n); } },
      remove() {
        if (!this.parent) return;
        const i = this.parent.children.indexOf(this);
        if (i >= 0) this.parent.children.splice(i, 1);
        this.parent = null;
      },
    };
    return el;
  };
  const doc = {
    createElement: makeEl,
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type); },
  };
  const root = makeEl('div');
  const chimes = [];
  const magic = createTouchMagic(doc, root, {
    reduced: false,
    colourAt: () => '#ff8844',
    onChime: x => chimes.push(x),
  });
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0].className, 'ferdin-snerting');
  assert.ok(listeners.has('pointerdown'));

  const handler = listeners.get('pointerdown');
  // Tapping on a UI button is ignored
  handler({ clientX: 100, clientY: 100, target: { closest: () => ({}) } });
  assert.equal(magic.layer.children.length, 0);
  assert.equal(chimes.length, 0);

  // Tapping the night sky 10 times caps active bursts at 6 and calls chime each time
  for (let i = 0; i < 10; i++) {
    handler({ clientX: 200 + i * 40, clientY: 300, target: { closest: () => null } });
  }
  assert.equal(magic.layer.children.length, 6, 'active bursts capped at 6');
  assert.equal(chimes.length, 10);
  assert.equal(magic.layer.children[0].style._props.get('--litur'), '#ff8844');
  assert.equal(magic.layer.children[0].children.length, 8, '1 ring + 7 stars');

  magic.dispose();
  assert.equal(root.children.length, 0, 'layer removed on dispose');
  assert.equal(listeners.size, 0, 'pointerdown listener removed on dispose');
});
