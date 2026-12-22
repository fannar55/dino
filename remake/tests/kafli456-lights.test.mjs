import test from 'node:test';
import assert from 'node:assert/strict';
import { valleyGlow } from '../chapters/kafli6-effects.js';
import { flightPlay } from '../chapters/kafli4-flight-play.js';
import { padRelease } from '../world/ardalur/animals.js';

test('the firefly answers exactly twice during the existing wide hold', () => {
  const ticks = Array.from({ length: 300 }, (_, i) => valleyGlow(i / 100));
  assert.equal(ticks.filter((level,i) => level > 0 && ticks[i-1] === 0).length, 2);
  assert.equal(valleyGlow(-Infinity), 0);
  assert.equal(valleyGlow(2.85), 0);
  assert.ok(ticks.every(k => k >= 0 && k <= 1));
});

test('the last frog answers on takeoff and makes a single sound and ripple on landing', () => {
  const sounds = [], ripples = [], tasks = [];
  const s = {
    time: 49.45,
    after(delay, fn) { tasks.push({ at: this.time + delay, fn }); },
    sfx(name) { sounds.push(name); },
  };
  const last = { position: { x: 7, z: 12 }, splashed: false };
  const group = { id: 'frogs-2', kind: 'frogs', at: [1,2,3], members: Array(6).fill(last), answer() {} };
  const play = flightPlay(s, {
    world: { forest: { animals: { groups: [group] }, rippleAt: (...args) => ripples.push(args) } },
    flight: { started: 0 }, route: { groups: [group] }, flier: { pose: {} }, say: () => null,
  });
  play.enable('call', true);
  play.update(s.time);
  const advance = time => {
    s.time = time;
    while (tasks[0]?.at <= time + 1e-6) tasks.shift().fn();
    play.update(time);
  };
  advance(52.15);
  advance(52.15 + padRelease(5));
  assert.deepEqual(sounds, ['frog', 'frog']);
  assert.deepEqual(ripples, []);
  last.splashed = true;
  advance(53.9);
  advance(54);
  assert.deepEqual(sounds, ['frog', 'frog', 'splash']);
  assert.deepEqual(ripples, [[7,12,.85]]);
  play.stop();
});
