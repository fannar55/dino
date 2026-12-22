// The film's page. window.__ready says when everything is in; window.__film is the stage with the yard and the friends on it, and
// shoot.mjs drives it.
import * as T from 'three';
import { createStage } from './stage.js';
import { createFriends, boxOf } from './friends.js';
import { ground, sea, mountains, town, plants, heightAt } from './land.js';
import { yard, marks, HOOP, PUDDLE, SCHOOL, SEESAW } from './yard.js';
import { createClass, lying } from './class.js';
import { bench, bough, bus, chalk, goal, goldcrest } from './props.js';

const params = new URLSearchParams(location.search);
/** Where a point of the yard is in the picture, as parts of its width and height (0, 0 is the top left corner). */
function project([x, y, z]) {
  const p = new T.Vector3(x, y, z).project(window.__film.stage.camera);
  return [Math.round((p.x + 1) * 5000) / 10000, Math.round((1 - p.y) * 5000) / 10000];
}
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
  const far = mountains(scene);
  town(scene);
  const things = yard(scene);
  const [friends] = await Promise.all([
    params.has('empty') ? null : createFriends({ renderer: stage.renderer, scene, sun: stage.sun }),
    plants(scene, [[SCHOOL.x0 - 0.4, SCHOOL.x1 + 0.4, SCHOOL.z0 - 0.4, SCHOOL.z1 + 0.4], [11, 22.2, -16.4, -12.2]]),
  ]);
  const pupils = friends && params.get('class') !== '0' && await createClass({ world: friends.world, scene, height: friends.heights.egill });
  const props = { bus: bus(scene), goal: goal(scene), bird: goldcrest(scene), bench: bench(scene), bough: bough(scene) };
  props.bus.visible = false;
  props.goal.position.set(-3, 0, 17.4);
  Object.assign(film, { friends, pupils, lying, things, props, project, far, chalk: chalk(scene), seesaw: things.seesaw, HOOP, SEESAW, air(t) { waves(t); things.update(t); } });
  window.__film = film;
  window.__shot = (type = 'image/jpeg', quality = 0.94) => canvas.toDataURL(type, quality).split(',')[1];
  window.__ready = true;
} catch (error) {
  window.__failed = String(error?.stack ?? error);
  console.error(error);
}
