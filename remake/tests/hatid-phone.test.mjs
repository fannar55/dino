import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createActor } from '../engine/actor.js';
import { createConstellations } from '../engine/constellations.js';
import { createDirector } from '../engine/camera/director.js';
import { createPointResolver } from '../engine/points.js';
import { FRIENDS } from '../engine/scene/journal-data.js';
import { skyDirection } from '../engine/night-sky.js';
import { SKY, festivalShot, partyPlace } from '../chapters/hatid-route.js';
import { emptyWorld, loadCharacter } from './characters.mjs';

test('all six traced figures, including outer wings and tails, stay on a 420 × 720 screen', async t => {
  const width = 420, height = 720;
  const world = emptyWorld();
  const camera = world.camera = new THREE.PerspectiveCamera(40, width / height, .1, 4000);
  world.resolvePoint = createPointResolver(world);
  const director = createDirector({ camera, world, shots: {}, lint: false });
  const figures = createConstellations(world, { capacity: 6 });
  for (const { key, colour } of FRIENDS) {
    const actor = await createActor(world, { name: key, gltf: await loadCharacter(key) });
    actor.play('idle', { fade: 0 });
    actor.update(0);
    figures.add(key, actor, { colour, ...SKY.stars[key], span: SKY.span, still: true });
    figures.set(key, { drawn: 1, level: 1 });
  }
  for (const name of ['stars_wide', 'party_wide', 'chorus_sky', 'quiet_wide', 'final_pose']) {
    const shot = festivalShot(name, camera.aspect);
    if (name === 'party_wide') {
      for (const { key } of FRIENDS) figures.place(key, { ...partyPlace(key), span: SKY.party.span });
    }
    director.cut(shot, { check: false });
    camera.updateMatrixWorld();
    figures.update(camera);
    for (const { key } of FRIENDS) {
      const points = [...figures.outlineOf(key), ...figures.pointsOf(key)];
      assert.ok(points.length > 10);
      const margin = Math.min(...points.map(({ azimuth, elevation }) => {
        const p = skyDirection(azimuth, elevation).multiplyScalar(900).add(camera.position).project(camera);
        assert.ok(p.z < 1);
        return Math.min((1 - Math.abs(p.x)) * width / 2, (1 - Math.abs(p.y)) * height / 2);
      }));
      t.diagnostic(name + ' · ' + key + ' · ' + margin.toFixed(1) + ' px');
      assert.ok(margin > 4, name + ' · ' + key + ' · ' + margin + ' px');
    }
  }
  figures.dispose();
});
