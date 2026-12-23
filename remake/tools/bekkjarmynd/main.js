// The film's page. window.__ready says when everything is in; window.__film is the stage with the yard and the friends on it, and
// shoot.mjs drives it.
import * as T from 'three';
import { createStage } from './stage.js';
import { createFriends, boxOf } from './friends.js';
import { ground, sea, mountains, town, plants, heightAt } from './land.js';
import { yard, marks, HOOP, PUDDLE, SCHOOL, SEESAW } from './yard.js';
import { createClass, lying } from './class.js';
import { ball, bench, bough, bus, cart, goal } from './props.js';
import { goldcrest } from './fugl.js';
import { chalk } from './krit.js';
import { air } from './loft.js';
import { OLD_LOOK, oldWorld } from './gamli.js';
import { hollowBone } from './bein.js';
import { airway, boards, brain, dad, desk, doorway, lunchbox, plum, sister, trombone, xray } from './hlutir.js';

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
  const film = { T, stage, boxOf, heightAt }, afters = [];
  /** What a shot changed that nobody else puts back: run before the next pose. */
  film.later = undo => afters.push(undo);
  const now = new T.Group(); now.name = 'the school and its yard'; scene.add(now); // hidden while the film is in the old world
  const { uPuddle: { value: puddle }, uRings: { value: rings } } = ground(now, marks(), PUDDLE).uniforms;
  /** Rings on the puddle: [[x, z, seconds since it began, how strong (about 1)], …], eight at most; gone again before the next pose. */
  film.rings = list => { rings.forEach((ring, i) => ring.set(...(list[i] ?? [0, 0, 0, 0]))); film.later(() => { for (const ring of rings) ring.set(0, 0, 0, 0); }); };
  /** Without its puddle the yard is one dry field: for a shot that would only see a corner of it. */
  film.dry = (dry = true) => { puddle.set(...PUDDLE); if (dry) puddle.set(9999, 9999, 1, 1); };
  /** The puddle somewhere else in this shot: its middle and its half width and depth. */
  film.pool = (x, z, wide = PUDDLE[2], deep = PUDDLE[3]) => puddle.set(x, z, wide, deep);
  const waves = sea(now);
  const far = mountains(now);
  town(now);
  const things = yard(now);
  const [friends] = await Promise.all([
    params.has('empty') ? null : createFriends({ renderer: stage.renderer, scene, sun: stage.sun }),
    plants(now, [[SCHOOL.x0 - 0.4, SCHOOL.x1 + 0.4, SCHOOL.z0 - 0.4, SCHOOL.z1 + 0.4], [11, 22.2, -16.4, -12.2]]),
  ]);
  const pupils = friends && params.get('class') !== '0' && await createClass({ world: friends.world, scene, height: friends.heights.egill, parts: friends.parts });
  const props = { bus: bus(now), goal: goal(now), bird: await goldcrest(scene), bench: bench(now), bough: bough(scene), cart: cart(now), ball: ball(now), bone: hollowBone(scene), desk: desk(now), lunchbox: lunchbox(now), plum: plum(now), brain: brain(scene), boards: boards(now), doorway: doorway(now), trombone: trombone(now), airway: airway(scene) };
  const [pabbi, systir] = await Promise.all([dad(now), sister(now)]); Object.assign(props, { dad: pabbi, sister: systir });
  const wind = air(scene), drawn = chalk(now);
  /** Their skins can be seen through: xrays.kambedla.look(at, radius, k). */
  const xrays = friends && Object.fromEntries(['kambedla', 'sloedla'].map(name => [name, xray(friends.pose(name))]));
  stage.addWeather('old', OLD_LOOK);
  const old = friends && await oldWorld({ scene, friends });
  /** Which world is seen: 'now', the school, or 'old', the cliff by the sea. */
  film.world = name => { stage.weather(name); now.visible = name === 'now'; if (old) old.group.visible = name === 'old'; };
  const guests = {}; // those who come in lines 55-109 (gestir-a.js, gestir-b.js)
  /** Everything put away: nobody on the yard, no chalk, the goal and the seesaw in their places. */
  const clear = () => {
    for (const undo of afters.splice(0)) undo();
    friends?.begin(); if (pupils) pupils.begin();
    drawn.clear(); wind.clear(); props.bird.hide(); props.bough.hide(); props.cart.hide(); props.bone.hide(); old?.begin();
    for (const key of ['desk', 'lunchbox', 'plum', 'brain', 'boards', 'doorway', 'trombone', 'airway']) props[key].hide(); pabbi.begin(); systir.begin(); if (xrays) for (const one of Object.values(xrays)) one.off();
    for (const one of Object.values(guests)) one.hide();
    props.bus.visible = props.bench.visible = props.ball.visible = false; props.goal.visible = true; props.goal.position.set(-3, 0, 17.4);
    things.seesaw.position.set(0, 0, 0); things.plank.rotation.z = 0.2; film.dry(false); film.world('now'); stage.fillTo(1);
  };
  /** Where the shadows are drawn: a ball round what the shot shows. */
  const light = (x, y, z, r) => { stage.focus.centre.set(x, y, z); stage.focus.radius = r; };
  Object.assign(film, { friends, pupils, old, lying, things, props, xrays, project, far, chalk: drawn, wind, clear, light, seesaw: things.seesaw, HOOP, SEESAW, air(t) { waves(t); old?.waves(t); things.update(t); } });
  // each file on its own: guests(film, { now, scene }) gives { name: a thing with hide() }, and they are all in film.props
  await Promise.all(['gestir-a', 'gestir-b'].map(file => import(`./${file}.js${location.search}`).then(m => m.guests(film, { now, scene })).then(all => { Object.assign(guests, all); Object.assign(props, all); }).catch(error => console.error(`${file}.js: ${error?.stack ?? error}`))));
  clear();
  window.__film = film;
  window.__shot = (type = 'image/jpeg', quality = 0.94) => canvas.toDataURL(type, quality).split(',')[1];
  window.__ready = true;
} catch (error) {
  window.__failed = String(error?.stack ?? error);
  console.error(error);
}
