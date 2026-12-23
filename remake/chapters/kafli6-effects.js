import * as T from 'three';
import { createLightPoints } from '../engine/show/lights.js';
import { createRings } from '../engine/show/rings.js';
import { printOutline } from '../world/props/mud-prints.js';
import { FORD, PRINTS, ROUTE } from './kafli6-route.js';
import { mountainLand } from './kafli6-land.js';
import { cottonStory } from './kafli6-fifa.js';
import { clay, scree } from './kafli6-traces.js';
import { COLOURS } from './kafli6-score.js';
import { FAR_POOL } from './kafli4-route.js';

const V = T.Vector3,
  { PI, cos, sin } = Math,
  tau = 2 * PI;
const { smoothstep: ease } = T.MathUtils;
const gold = [1, 0.72, 0.26],
  ice = [0.48, 0.89, 1],
  white = [1, 0.94, 0.84];
const lip = ROUTE.river.at(ROUTE.river.falls);
const prng = (i) => (((sin(i * 99.58) * 5488.26) % 1) + 1) % 1;
const heading = (h) => new V(cos((h * PI) / 180), 0, sin((h * PI) / 180));
const atCamera = (camera, u, v, d) => {
  const scale = d * Math.tan((camera.fov * PI) / 360);
  return new V(u * scale * camera.aspect, v * scale, -d).applyQuaternion(camera.quaternion).add(camera.position);
};

// Follow the same signed contour as the mud. Scan each row and column for
// crossings, including both sides of the gaps between the toes.
export function printEdge() {
  const outline = printOutline('theropod'),
    samples = [];
  for (let i = 0; i < 70; i++)
    for (let j = 0; j < 68; j++) {
      const x = (i - 29) * 0.019,
        y = (j - 34) * 0.019;
      const d = outline(x, y);
      for (const [a, b] of [
        [0.019, 0],
        [0, 0.019],
      ]) {
        const other = outline(x + a, y + b);
        if (d < 0 !== other < 0) samples.push([x + (a * d) / (d - other), y + (b * d) / (d - other)]);
      }
    }
  return samples;
}
const edges = printEdge();

export function mountainEffects(c) {
  const { world, s, reduced } = c,
    { camera } = world;
  const light = createLightPoints(world, { name: 'Bergmál á fjalli', capacity: 1320 });
  const rings = createRings(world, { capacity: 52 });
  const active = [],
    marks = [],
    v = new V(),
    scratch = new V();
  let land = null, traces,
    lastStage,
    splashAt = -99, mistAt = -1,
    shine = 0,
    dragAt = -1,
    nextTouch = 0;
  let call = null,
    reply = null,
    path = null,
    friendsAt = Infinity,
    replyAt = Infinity,
    lastTime = 0;
  const lantern = new T.PointLight(0xffcd86, 0, 15, 2);
  world.scene.add(lantern);
  const flash = (p, power = 1) => {
    lantern.position.copy(p);
    shine = power;
  };
  function burst(p, color = gold, size = 1, kind = 'dust', duration = 1.44) {
    if (active.length >= 20) active.shift();
    active.push({ p: p.clone(), color, size, kind, duration, born: s.time });
  }

  // The actual three-toed outline in the mud, repeated on the flat rock and
  // where the answer comes from. Face the child and use the existing light
  // batch. A dark rim against bright fog keeps this readable with no sound.
  const stampAt = new V(), point = new V();
  function footprint(at, t, strength = 1, above = 0) {
    stampAt.copy(at);
    stampAt.y += above;
    const distance = stampAt.distanceTo(camera.position);
    if (distance < .5) return;
    const breath = reduced ? 0 : .055 * sin(t * 3);
    const size = distance * Math.tan(camera.fov * PI / 360) * .19 * (1 + breath);
    for (let i = 0; i < edges.length; i += 2) {
      // Work a little in front of the surface, even on a sloping stone.
      const [up, side] = edges[i];
      point.set(side, up - .04, 0).multiplyScalar(size).applyQuaternion(camera.quaternion).add(stampAt).lerp(camera.position, .065);
      light.add(point.x, point.y, point.z, size * .2, .15, .12, .09, strength * .64, 1);
    }
    for (let i = 0; i < edges.length; i += 2) {
      const [up, side] = edges[i];
      point.set(side, up - .04, 0).multiplyScalar(size).applyQuaternion(camera.quaternion).add(stampAt).lerp(camera.position, .065);
      light.add(point.x, point.y, point.z, size * .105, 1, .63, .12, strength * .88, .91);
    }
  }
  const cotton=cottonStory(c,light,burst);
  function waves(p, color = ice, size = 1) {
    burst(p, color, size, 'wave', 2.45);
  }
  function splatter(at, last) {
    const p = new V(at[0], FORD.level + 0.08, at[1]);
    waves(p, ice, 0.65);
    burst(p, ice, last ? 1.54 : 1, 'water');
    const h=c.mosi.raw.heading*PI/180;
    for(const side of [-.74,.74]){
      v.set(p.x-side*sin(h),p.y+.26,p.z+side*cos(h));
      burst(v,white,.37,'water',.68);
    }
    splashAt = s.time;
  }
  function drawBursts(t) {
    for (let i = active.length - 1; i >= 0; i--) {
      const { p, color, size, kind, duration, born } = active[i],
        a = (t - born) / duration;
      if (a >= 1) {
        active.splice(i, 1);
        continue;
      }
      const fade = 1 - ease(a, 0.18, 1);
      if(kind==='drip'){
        for(let j=0;j<20;j++){
          const u=a-prng(j)*.48;
          if(u<0 || u>.48)continue;
          const d=.47+u*.44, theta=j*2.39;
          const x=p.x+cos(theta)*d, z=p.z+sin(theta)*d;
          const y=Math.max(FORD.level+.02,p.y+.065-2.85*u*u);
          light.add(x,y,z,.114,...ice,fade*.9);
          if(u>.32)rings.ring(x,FORD.level+.042,z,(u-.32)*1.6,.036,...ice,fade*.49);
        }
        continue;
      }
      if (kind === 'wave') {
        for (let j = 0; j < 3; j++) {
          const r = size * (0.35 + (reduced ? j + 1 : a * 6 - j));
          rings.ring(p.x, p.y, p.z, r, 0.12 * size, ...color, fade * 0.87);
        }
        continue;
      }
      const n = kind === 'water' ? 54 : 32;
      for (let j = 0; j < n; j++) {
        const b = tau * prng(j),
          f = prng(j + 198),
          u = reduced ? 0.28 : a;
        const r = size * (kind === 'water' ? 1.31 + u * (1.3 + f) : u * (1 + 1.6 * f));
        v.copy(p);
        v.x += cos(b) * r;
        v.z += sin(b) * r;
        v.y += size * (kind === 'water' ? u * (6 + 5 * f) - 12 * u * u : (1.2 + f) * u);
        if (kind === 'water' && v.y < p.y) continue;
        light.add(v.x, v.y, v.z, size * (0.09 + f * 0.23), ...color, fade * 0.91, 0.72);
      }
    }
  }
  function ford(t) {
    const [x, z] = FORD.centre,
      h = FORD.level + 0.06;
    const step = c.stoneTask?.state();
    if (step?.waiting) {
      const flat = c.steps[step.step]?.stones.find(stone => stone.right);
      const target = flat && c.stones.targets.find(tile => tile.name === flat.id);
      if (target) footprint(target.point, t, .85, .3);
    }
    for (let i = 0; i < 90; i++) {
      const px = x - 15 + 30 * ((prng(i) + t * (0.049 + 0.04 * prng(i + 14))) % 1);
      const pz = z + 17 * (prng(i + 102) - 0.5);
      const a = 0.27 + 0.14 * sin(i + t * 2);
      for (let j = 0; j < 4; j++) light.add(px - j * 0.105, h, pz + j * 0.018, 0.21, ...ice, a, 0.86);
    }
    for (const row of c.steps)
      for (const stone of row.stones) {
        const [x, z] = stone.at,
          r = stone.right ? 1.29 : 0.57;
        for (let j = 0; j < 14; j++) {
          const a = PI * 0.84 + PI * 0.82 * (j / 14);
          light.add(x + cos(a) * r, h + 0.01, z + sin(a) * r, 0.26, ...white, 0.38 + 0.13 * sin(t * 4 + j), 0.71);
        }
      }
    if (['falls_look', 'falls_edge'].includes(c.shotLabel)) {
      if (c.shotLabel === 'falls_edge' && mistAt < 0) mistAt = t;
      const arc = reduced ? 1 : mistAt < 0 ? 0 : ease(t - mistAt, .3, 2.4);
      for (let j = 0; j < 190; j++) {
        const a = (prng(j) + t * 0.29) % 1;
        light.add(
          lip.x + 9 + 9 * prng(j + 42),
          lip.level - 7 + a * 14,
          lip.z + 21 * prng(j + 14) - 10,
          1 + 2 * prng(j + 91),
          ...ice,
          0.28 * sin(PI * a),
          0.71
        );
      }
      for (let i = 0; i < 90; i++) {
        const a = (i / 89) * PI;
        for (let j = 0; j < 6; j++) {
          const r = 9 + j * 0.45;
          light.add(
            lip.x + 29,
            lip.level - 17 + sin(a) * r,
            lip.z + cos(a) * r,
            1.32,
            ...[COLOURS[4], ice, COLOURS[2], gold, COLOURS[3], COLOURS[0]][j],
            0.42 * sin(a)*ease(arc-i/115,0,.2),
            0.75
          );
        }
      }
    }
    const age = t - splashAt;
    if (age >= 0 && age < 0.87 && !reduced)
      for (let j = 0; j < 15; j++) {
        const p = atCamera(camera, (j % 2 ? 1 : -1) * (0.36 + 0.61 * prng(j)), 0.85 * prng(76 + j) - age * age - 0.38, 0.7);
        light.add(p.x, p.y, p.z, 0.019 + prng(j + 4) * 0.044, ...ice, (1 - age / 0.87) * 0.56, 0.84);
      }
  }
  function print(k) {
    const points = edges.map(([a, b]) => {
      const [x, y, z] = c.prints.pointIn(k, a, b * (PRINTS[k].foot === 'left' ? -1 : 1), 'rim');
      return new V(x, Math.max(world.heightAt(x, z) + 0.086, y + 0.04), z);
    });
    marks.push({ k, points, t: s.time });
    if (marks.length > 2) marks.shift();
    const p = c.prints.targets[k].point;
    c.prints.rippleAt(p, 1);
    burst(p, gold, 1.2);
    flash(p.clone().add(new V(0, 1.2, 0)), 3.6);
  }
  function prints(t) {
    for (const mark of marks) {
      const age = t - mark.t;
      if (age >= 6) continue;
      const level = (1 - ease(age, 2.1, 6)) * 0.79;
      for (const p of mark.points) light.add(p.x, p.y, p.z, 0.18, ...gold, level);
    }
    const k = c.printTask?.state().next;
    if (k < 6 && c.prints) {
      const p = c.prints.targets[k].point;
      if (c.printTask.state().waiting) footprint(p, t, .87, .4);
      for (let j = 0; j < 13; j++) {
        const a = t * 0.7 + (tau * j) / 13;
        light.add(p.x + cos(a) * 1.49, p.y + 0.54 + 0.27 * sin(a * 2.7), p.z + sin(a) * 1.42, 0.235, ...gold, 0.6);
      }
    }
  }
  function thunder() {
    c.belt?.pebbles?.hop();
    traces?.thud?.();
    for (const k of [3, 4]) {
      const target = c.prints?.targets[k]?.point;
      if (target) c.prints.rippleAt(target, 0.95);
    }
    const p = c.gramedla.raw.root.visible ? c.gramedla.raw.root.position : c.mosi.raw.root.position;
    waves(p.clone().add(new V(0, 0.15, 0)), gold, 1.47);
  }
  function outgoing(origin, dir) {
    call = { origin: origin.clone(), dir, born: s.time };
    reply = null;
    flash(origin, 3);
  }
  function incoming(target, round, stand) {
    reply = { target: target.clone(), round, born: s.time };
    if (round > 0) {
      const end = target.clone().sub(new V(stand.x, target.y, stand.z));
      for (const d of [0.29, 0.63, 0.94]) {
        const v = end.clone().multiplyScalar(d);
        c.cloud.clearAt([stand.x + v.x, stand.z + v.z], 11, round === 1 ? 0.71 : 0.55, 4.2);
      }
    }
  }
  function voices(t) {
    if (call && t - call.born < 3.25) {
      const right = new V(-call.dir.z, 0, call.dir.x);
      for (let i = 0; i < 4; i++) {
        const a = (t - call.born - i * 0.32) / 2.07;
        if (a <= 0 || a > 1) continue;
        for (let j = 0; j < 63; j++) {
          const b = (j / 62) * tau,
            r = 0.28 + a * 4.4;
          v.copy(call.origin)
            .addScaledVector(call.dir, a * 22)
            .addScaledVector(right, cos(b) * r);
          v.y += sin(b) * r * 0.71 + a * 3;
          light.add(v.x, v.y, v.z, 0.18 + a * 0.74, ...gold, 0.89 * sin(a * PI));
        }
      }
    }
    if (path && t - path.born < 9) {
      const age = t - path.born;
      const { from, to } = path;
      const y = world.heightAt(from.x, from.z);
      for (let j = 0; j < 65; j++) {
        const a = j / 64;
        if (a > age / 2.5) break;
        const x = from.x + (to.x - from.x) * a,
          z = from.z + (to.z - from.z) * a;
        const pulse = sin(j * 0.32 - age * 4);
        light.add(x, y + 0.28 + 0.16 * pulse, z, 0.17 + 0.046 * pulse, ...gold, (1 - ease(age, 5.7, 9)) * 0.84);
      }
    }
    if (!reply) return;
    const age = t - reply.born;
    const start = reply.target;
    footprint(start, t, .96);
    const head = c.mosi.raw.headPosition(scratch);
    const end = v.copy(start).sub(head);
    const right = new V(-end.z, 0, end.x).normalize();
    const p = new V();
    for (let k = 0; k < 4; k++) {
      const a = (age * 0.49 + k / 4) % 1,
        size = 1 - a;
      for (let j = 0; j < 64; j++) {
        const b = (tau * j) / 64;
        p.lerpVectors(start, head, a * 0.92).addScaledVector(right, cos(b) * (size * 3.1 + 0.4));
        p.y += sin(b) * (size * 2 + 0.4);
        light.add(p.x, p.y, p.z, 0.22 + 0.52 * size, ...(k % 2 ? gold : white), 0.67 * sin(a * PI));
      }
    }
    light.add(start.x, start.y, start.z, 8, ...gold, 0.76 + 0.14 * sin(t * 4));
  }
  function whenTapped(e) {
    if (c.ended || s.journal.isOpen || world.clock?.paused || s.time < nextTouch || c.valley || c.star) return;
    const rect = world.renderer?.domElement?.getBoundingClientRect?.();
    if (!rect) return;
    nextTouch = s.time + 0.16;
    const u = (e.x / rect.width) * 2 - 1,
      w = 1 - (2 * e.y) / rect.height;
    const pan = u * 0.63;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(u, w), camera);
    const p = ray.ray.at(6, new V());
    if (c.scene === 4 || c.scene === 5) {
      if (c.scene === 5 && c.callTask?.state().phase === 'listen') return;
      c.cloud?.clearAt(p, 9, 0.44);
      burst(p, ice, 0.65);
      s.sfx('cloudPuff', { pan });
      return;
    }
    const hit = land?.touches
      .filter(
        (o) =>
          o.p.distanceTo(camera.position) < 38 &&
          v.copy(o.p).project(camera).z < 1 &&
          ray.ray.distanceToPoint(o.p) < (o.tree ? 2 : o.rock ? o.size : 1.04)
      )
      .sort((a, b) => a.p.distanceTo(camera.position) - b.p.distanceTo(camera.position))[0];
    if (hit) {
      hit.hit = s.time;
      burst(hit.p, hit.rock ? white : hit.tree ? COLOURS[2] : COLOURS[0], 0.72);
      s.sfx(hit.rock ? 'stoneRock' : hit.tree ? 'treeRustle' : 'flower', { index: 2, pan, drops: true });
      return;
    }
    if (c.scene < 3 && ray.ray.direction.y < -0.028) {
      const y = c.scene === 1 ? FAR_POOL.level : FORD.level;
      const where = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0), -y), p);
      if (
        where &&
        p.distanceTo(camera.position) < 70 &&
        (c.scene === 1
          ? Math.hypot(p.x - FAR_POOL.center[0], p.z - FAR_POOL.center[1]) < 26
          : Math.abs(p.z - FORD.centre[1]) < 9)
      ) {
        world.forest.rippleAt?.(p.x, p.z, 0.8);
        p.y += 0.04;
        waves(p, ice, 0.4);
        burst(p, ice, 0.48, 'water');
        s.sfx('splash', { pan, level: 0.58 });
        return;
      }
    }
    if (w > -0.12) {
      c.cloud?.swirlAt?.([p.x, p.z]);
      burst(p, white, 0.6);
      s.sfx('cloudPuff', { pan });
    } else {
      burst(p, gold, 0.48);
      s.sfx('grassSwish', { pan });
    }
  }
  const tap = s.onTap(null, whenTapped);
  const stopDrag = s.onDrag((e) => {
    if ((c.scene !== 4 && c.scene !== 5) || !c.cloud || e.phase === 'end' || s.journal.isOpen || s.time - dragAt < 0.11)
      return;
    const box = world.renderer?.domElement?.getBoundingClientRect?.();
    if (!box) return;
    const u = (e.x / box.width) * 2 - 1;
    const p = atCamera(camera, u, 1 - (2 * e.y) / box.height, 10);
    if (s.time - dragAt > 0.28) s.sfx('blow', { level: 0.67, pan: u * 0.45 });
    c.cloud.clearAt(p, 8, 0.53, 2.4);
    burst(p, ice, 0.32, 'mist', 0.49);
    dragAt = s.time;
  });

  // Six answering lights above the cloud bank, one for each note of the
  // closing phrase. Their colour and order match the five valley lights.
  function friends(t) {
    const age = t - friendsAt;
    if (age < 0 || age > 5.5) return;
    const dots = [];
    for (let i = 0; i < 6; i++) {
      const dt = age - 0.62 * i;
      if (dt <= 0) break;
      const lift = ease(dt, 0, 1.12);
      const f = (i - 2.5) / 2.5;
      const u = f * (camera.aspect < 1 ? 0.75 : 0.63);
      const y = (camera.aspect < 1 ? 0.26 : 0.48) + 0.18 * (1 - f * f);
      const p = atCamera(camera, u, y - (reduced ? 0 : (1 - lift) * 0.42), 36);
      const radius = 36 * Math.tan((camera.fov * PI) / 360) * (camera.aspect < 1 ? 0.033 : 0.052);
      const fade = ease(dt, 0, 0.4) * (1 - ease(age, 4.52, 5.45));
      const colour = i === 5 ? gold : COLOURS[i];
      light.add(p.x, p.y, p.z, radius * 6, ...colour, fade * 0.88);
      light.add(p.x, p.y, p.z, radius, 1, 1, 0.9, fade, 0.99);
      const prev = dots.at(-1);
      if (prev) {
        for (let j = 1; j < 24; j++) {
          v.lerpVectors(prev, p, j / 24);
          light.add(v.x, v.y, v.z, radius * 0.21, ...gold, 0.44 * fade * lift);
        }
      }
      dots.push(p);
    }
  }

  function update(t) {
    const stage = c.scene === 2 && world.location === 'ardalur' ? 'ford' : world.location;
    if (lastStage !== stage) {
      lastStage = stage;
      traces?.dispose();
      traces=stage==='hlid' ? scree(c) : null;
      land?.dispose();
      land = null;
      marks.length = 0;
      active.length = 0;
      reply = call = null;
      c.land = null;
      if (['ford', 'hlid', 'sky'].includes(stage)) c.land = land = mountainLand(c);
    }
    if (stage === 'toppur' && c.topStop && !land) c.land = land = mountainLand(c);
    if(c.scene===4 && c.prints && stage==='sky' && !traces)traces=clay(c);
    if(c.scene===5 && traces){traces.dispose();traces=null;}
    traces?.update(t);
    land?.update(t);
    light.begin();
    rings.begin();
    cotton.update(t);
    if (c.scene === 2 && c.stones) ford(t);
    if (c.scene === 4) prints(t);
    if (c.scene === 5) voices(t);
    if (c.scene === 7) {
      friends(t);
      const k = valleyGlow(t - replyAt);
      if (k > 0) {
        const distance = 12;
        const dot = atCamera(camera, -.51, -.26, distance);
        const r = distance * Math.tan(camera.fov * PI / 360) * .026;
        light.add(dot.x, dot.y, dot.z, r * 6, ...gold, k * (reduced ? .34 : .63));
        light.add(dot.x, dot.y, dot.z, r, ...white, k * .87, .73);
      }
    }
    if (c.scene === 1 || c.scene === 3 || c.scene === 6 || c.scene === 7) {
      const p = c.mosi.raw.root.position;
      for (let j = 0; j < 68; j++) {
        const a = t * 0.2 + j * 2.39;
        const d = 4 + prng(j) * 13;
        const x = p.x + cos(a) * d,
          z = p.z + sin(a) * d;
        const y = p.y + prng(j + 55) * 7 + 0.62 * sin(a * 3);
        light.add(x, y, z, 0.089 + 0.068 * prng(j), ...gold, 0.37 + 0.23 * sin(a * 6));
      }
    }
    if (c.scene === 1) {
      for (let i = 0; i < 38; i++) {
        const a = t * 0.08 + (tau * i) / 38;
        const x = FAR_POOL.center[0] + 22 * cos(a),
          z = FAR_POOL.center[1] + 22 * sin(a);
        light.add(x, FAR_POOL.level + 0.2 + 0.19 * sin(4 * a + t), z, 0.96, ...COLOURS[i % 5], 0.64);
        rings.disc(x, FAR_POOL.level + 0.04, z, 1.14, ...COLOURS[i % 5], 0.44);
      }
    }
    if (c.guide) {
      const p = c.guide();
      light.add(p.x, p.y, p.z, 0.91, ...gold, 0.48 + 0.21 * sin(t * 4));
      for (let j = 0; j < 35; j++) {
        const a = (j * tau) / 35 + t;
        v.set(cos(a), sin(a), 0)
          .multiplyScalar(0.52 + 0.06 * sin(t * 3))
          .applyQuaternion(camera.quaternion)
          .add(p);
        light.add(v.x, v.y, v.z, 0.091, ...gold, 0.94);
      }
    }
    drawBursts(t);
    light.end();
    rings.end();
    lantern.intensity = shine;
    shine *= Math.exp(-7 * Math.max(0, t - lastTime));
    lastTime = t;
  }
  return {
    light,
    cotton,
    rings,
    update,
    burst,
    waves,
    flash,
    splatter,
    trickle(p){if(!reduced)burst(p,ice,1,'drip',1.14);},
    print,
    thunder,
    call() {
      outgoing(c.mosi.raw.headPosition(new V()), heading(c.mosi.raw.heading));
    },
    answer(target, round, stand) {
      incoming(new V(...target), round, stand);
    },
    walk(from, to) {
      reply = null;
      path = { from, to, born: s.time };
    },
    answerFriends() {
      friendsAt = s.time;
    },
    valleyReply() {
      replyAt = s.time;
    },
    dispose() {
      tap();
      stopDrag();
      cotton.dispose();
      traces?.dispose();
      land?.dispose();
      light.dispose();
      rings.dispose();
      lantern.intensity = 0; // out, but still in the scene: with a light fewer every shader would be built again (engine/lamps.js)
    },
  };
}

// Two quiet answers within the existing 2.85 s hold on the valley. No movement or extra sound.
export function valleyGlow(age) {
  const pulse = start => ease(age, start, start + .3) * (1 - ease(age, start + .34, start + .81));
  return pulse(.28) + pulse(1.37);
}
