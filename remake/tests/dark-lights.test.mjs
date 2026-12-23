import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { darkLightsChunk } from '../engine/dark-lights.js';

// A light that is out costs nothing (engine/dark-lights.js): the story's lamps hang unlit in the scene from its start.

test('a light that is out is asked for its colour before anything is reckoned of it', () => {
  const chunk = darkLightsChunk();
  assert.match(chunk, /if \( pointLight\.color != vec3\( 0\.0 \) \) \{\s*getPointLightInfo\( pointLight, geometryPosition, directLight \);[\s\S]*?RE_Direct\([^;]*;\s*\}/);
  assert.equal(chunk.split('{').length, chunk.split('}').length);
  assert.equal(darkLightsChunk(chunk), chunk, 'once only');
  assert.equal(darkLightsChunk('something else'), 'something else', 'and three\'s chunk is left as it is if it has changed');
  // the shadow of a light that is lit is as it was
  assert.match(chunk, /getPointShadow\(/);
});

test('the game asks for that before it makes anything that is lit', () => {
  const main = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  const asked = main.indexOf('\ninstallDarkLights();');
  assert.ok(asked > 0, 'main.js calls it');
  assert.ok(asked < main.indexOf('createSky({') && asked < main.indexOf('createForest('), 'before the sky and the forest');
});
