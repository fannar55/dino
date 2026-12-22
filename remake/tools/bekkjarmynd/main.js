// The film's page. window.__ready says when everything is in; window.__film is the stage with the yard and the friends on it, and
// shoot.mjs drives it.
import * as T from 'three';
import { createStage } from './stage.js';
import { createFriends, boxOf } from './friends.js';
import { ground, sea, mountains, town, plants, heightAt } from './land.js';
import { yard, marks, PUDDLE, SCHOOL } from './yard.js';
import { createClass, lying } from './class.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('view');
const [width, height] = (params.get('size') ?? '1280x720').split('x').map(Number);
try {
  const nunito = new FontFace('Nunito', 'url(../../assets/fonts/nunito-latin.woff2)', { weight: '200 1000' });
  document.fonts.add(await nunito.load());
  const stage = createStage(canvas, { width, height });
  const { scene } = stage;
  const film = { T, stage, boxOf, heightAt };
  ground(scene, marks(), PUDDLE);
  const waves = sea(scene);
  mountains(scene);
  town(scene);
  const things = yard(scene);
  const [friends] = await Promise.all([
    params.has('empty') ? null : createFriends({ renderer: stage.renderer, scene, sun: stage.sun }),
    plants(scene, [[SCHOOL.x0 - 0.4, SCHOOL.x1 + 0.4, SCHOOL.z0 - 0.4, SCHOOL.z1 + 0.4], [11, 22.2, -16.4, -12.2]]),
  ]);
  const pupils = friends && createClass({ world: friends.world, scene, height: friends.heights.egill });
  Object.assign(film, { friends, pupils, lying, things, air(t) { waves(t); things.update(t); } });
  window.__film = film;
  window.__shot = (type = 'image/jpeg', quality = 0.94) => canvas.toDataURL(type, quality).split(',')[1];
  window.__ready = true;
} catch (error) {
  window.__failed = String(error?.stack ?? error);
  console.error(error);
}
