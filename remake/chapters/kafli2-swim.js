// The crossing has two independent clocks. The actors wait afloat if the conversation runs long.
import * as T from 'three';
import { mergeGeometries } from '../../dist/vendor/BufferGeometryUtils.js';
import { MOSI_SWIM_LINE, HUMMOCK, GUEST_PAD } from './kafli2-siki.js';
import { POINTS, onBone } from './kafli1.js';
import { NOSE_SEAT } from './kafli2-frog-seat.js';
import { BIRD, createModel } from '../world/critters/models.js';
import { lakeFish } from '../world/critters/lake-fish.js';
import { storyGeometry } from '../world/story-models.js';
import { clip } from './kafli1-visitors.js';
import { expression } from './kafli1-friend.js';
import { thorsedlaLife } from './kafli3-thorsedla.js';
import { pickLook } from '../engine/looks.js';

const V = T.Vector3, TAU = Math.PI * 2;
const { smoothstep, degToRad: rad, clamp } = T.MathUtils;
const UP = new V(0, 1, 0);
const DRAFT = 3.85;
const level = c => c.world.forest?.water?.level ?? -0.06;
const glint = hex => new T.MeshBasicMaterial({ color: hex, transparent: true, depthWrite: false, toneMapped: false });
const spray = () => new T.MeshPhongMaterial({
  color: 0x7dddff, emissive: 0x146f89, transparent: true, opacity: 0.8, depthWrite: false, shininess: 74,
});
const paint = () => new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
/** What wave() and wet() below make on the spot, for a chapter's stand-ins (engine/stand-ins.js). */
export const waterKinds = () => [[glint(0xccffff)], [spray(), { crowd: true, tinted: true }]];
/**
 * And the rest of the crossing: the foam and the bubbles, the lily, the frog who rides along, the water from below, the drops on the
 * lens, the mist off the giant's shoulders.
 */
export const crossingKinds = world => [
  ...waterKinds(), [glint(0xb9f6fc), { crowd: true }], [paint()], spottedFrog(world), [surfaceFromBelow()], [dropsOnTheLens({ value: 0 }, 1)], [mistBank()],
];
const ship = (geo, mat, count) => {
  const mesh = new T.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return mesh;
};
function put(mesh, i, node) {
  node.updateMatrix();
  mesh.setMatrixAt(i, node.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

// One instanced draw for the whole splash. Drops disappear below the surface.
export function wet(c, point, force = 1, key = 'spray') {
  if (!c.animate || c.reduced) return;
  const centre = point.clone(), dot = new T.Object3D();
  const drops = ship(new T.SphereGeometry(1, 7, 5), spray(), Math.ceil(26 * force));
  for (let i = 0; i < drops.count; i++) drops.setColorAt(i, new T.Color(i % 5 ? 0x87e9ff : 0xffffff));
  c.animate(clip(c.world, drops, 1.24, (age, k) => {
    for (let i = 0; i < drops.count; i++) {
      const t = Math.max(0, age - (i % 5) * 0.026), a = i * 2.4;
      const d = (0.08 + t * (1.25 + 0.9 * Math.sin(i * 35))) * force;
      dot.position.copy(centre);
      dot.position.x += d * Math.cos(a);
      dot.position.z += d * Math.sin(a);
      const v = (2.6 + Math.sin(i * 17) * 1.72) * force;
      dot.position.y += t * (v - 4.9 * t);
      const r = (0.027 + 0.017 * Math.cos(i * 11)) * force * (1 - smoothstep(k, 0.64, 1));
      dot.scale.setScalar(t && dot.position.y > level(c) ? r : 0);
      dot.scale.y *= 1 + 0.2 * Math.abs(v - 9.8 * t);
      put(drops, i, dot);
    }
  }), key);
}

export function wave(c, position, size = 1, key = 'wave') {
  const p = position.clone().setY(level(c) + 0.031);
  if (c.ring) c.ring([p.x, p.y, p.z], size);
  else c.world.forest?.water?.rippleAt?.([p.x, p.y, p.z], size);
  if (!c.animate || c.reduced) return;
  const ring = new T.Mesh(new T.RingGeometry(0.958, 1, 52), glint(0xccffff));
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(p);
  ring.renderOrder = 6;
  c.animate(clip(c.world, ring, 1.14, (_, k) => {
    ring.scale.setScalar((0.2 + k * 1.18) * size);
    ring.material.opacity = 0.69 * (1 - k) ** 2;
  }), key);
}

export function bigStep(c, last = false) {
  c.s.sfx('giantStep');
  if (last) {
    c.world.music?.setLevel?.(1.24, 1.35);
    c.s.after(3.28, () => c.world.music?.setLevel?.(1, 1.22));
    c.s.after(0.69, () => c.s.sfx('birds'));
    c.s.after(1.13, () => c.s.sfx('giantStep'));
    wave(c, c.mosi.raw.headPosition(new V()), 2.1);
  } else {
    for (let k = 5; k < 10; k++) c.s.after((k - 5) * 0.112, () => {
      const point = c.prints?.targets[k]?.point;
      if (point) c.prints.rippleAt(point.toArray(), 0.73);
    });
  }
}

// Start the first bite on the reveal, regardless of how long fishing took.
// The tip of this shoot reaches the mouth at the bottom of the nod. Release
// it on the very frame that the leaves fall from the jaws.
export function revealGiant(c) {
  const { world, s } = c;
  c.thorsedla.raw.root.visible = true;
  const life = thorsedlaLife(s, c);
  const { add, finish } = paintedParts();
  const stem = new T.CatmullRomCurve3([
    new V(), new V(-.09,.42,.71), new V(-.45,.68,1.55), new V(-.66,1.24,2.26),
  ]);
  add(new T.TubeGeometry(stem, 9, .044, 5).toNonIndexed(), 0x775437);
  for (let k=0; k<11; k++) {
    const side = k%2 ? 1 : -1;
    const leaf = stem.getPoint(.19+k*.076);
    const r = .32-.008*k;
    add(new T.IcosahedronGeometry(1,0).scale(r, .085, .154)
      .rotateZ(.69*side).rotateY(-.33*side)
      .translate(leaf.x+.15*side, leaf.y+.12, leaf.z+.1),
      [0x689737,0xa6c942,0x498643,0x91bc3c][k%4]);
  }
  const twig = finish();
  twig.name = 'Þórseðla sprig';
  twig.position.set(68.73, 8.18, 47.49);
  c.animate(clip(world, twig, Infinity, () => {
    if (c.reduced) return;
    const elapsed = s.time - (life.lastBite ?? -10);
    twig.rotation.x = .023*Math.sin(2.4*s.time) + .36*Math.exp(-2.2*elapsed)*Math.sin(8.7*elapsed);
  }), 'sprig');
}

// A flock startled out of the crowns, then a soft bank of mist lifting off
// the giant's shoulders. Use the same windward light as the rest of the fen.
const mistBank = () => new T.ShaderMaterial({
  uniforms: { t: { value: 0 } },
  transparent: true, depthWrite: false,
  vertexShader: `varying vec2 p;
      void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float t; varying vec2 p;
      void main(){
        float bank=sin(p.x*19.+t*1.3)*.035+sin(p.x*8.-t*.7)*.043;
        float h=p.y+bank+.51*smoothstep(0.,2.8,t);
        float veil=(1.-smoothstep(.59,.96,h))*smoothstep(0.,.28,h);
        gl_FragColor=vec4(.865,.939,.94,veil*.68*smoothstep(.0,.28,p.y)*(1.-smoothstep(1.,4.18,t)));
      }`,
});
export function aboveTheTrees(c) {
  if (c.reduced) return;
  const { world, s } = c;
  const veil = new T.Mesh(new T.PlaneGeometry(25, 12), mistBank());
  veil.position.set(62, 7.6, 45.4);
  veil.quaternion.copy(world.camera.quaternion);
  c.animate(clip(world, veil, 4.2, age => { veil.material.uniforms.t.value = age; }), 'fog');
  for (let i = 0; i < 6; i++) s.after(0.35 + i * 0.12, () => {
    const start = new V(66.9 + Math.cos(i * 35) * .68, 7.69 + i * .12, 46.7 + Math.sin(i * 13));
    flockBird(c, i, start, i % 3 === 1 ? -1 : 1);
  });
}

export function flockBird(c, i, start, side) {
  const { world } = c;
  const bird = critter('bird', 1.2 + i * 0.09);
  bird.material.side = T.DoubleSide;
  const { aWing, position } = bird.geometry.attributes;
  const wing = [];
  for (let j = 0; j < aWing.count; j++) if (aWing.getX(j)) {
    wing.push([j, aWing.getX(j), Math.abs(position.getZ(j)) - BIRD.shoulder[2]]);
  }
  const right = new V(1, 0, 0).applyQuaternion(world.camera.quaternion);
  bird.rotation.set(0, Math.atan2(-right.z, right.x) + (side < 0 ? Math.PI : 0), 0.32, 'YXZ');
  c.animate(clip(world, bird, 3.65, (age, k) => {
    const flap = Math.sin(i + age * (24 + i * 1.62)) * .96;
    for (const [j, sign, width] of wing) {
      position.setY(j, BIRD.shoulder[1] + width * Math.sin(flap));
      position.setZ(j, sign * (BIRD.shoulder[2] + width * Math.cos(flap)));
    }
    position.needsUpdate = true;
    bird.position.copy(start).addScaledVector(right, side * age * (1.9 + 0.18 * i));
    bird.position.y += (1 - Math.exp(-age * 2)) * (2.03 + i * .21) + age * .93 + .097 * Math.sin(9 * age);
    bird.scale.setScalar((1.21 + .11 * i) * Math.min(1, 14 * k, 8 * (1 - k)));
  }));
}

// Two widening lines of broken foam. Each pair breaks at the shoulders, then
// drifts apart in world space so the wake follows the bend out of the reeds.
function ferryWake(c, group) {
  const count = 42, period = 5.8;
  const flecks = ship(new T.SphereGeometry(1, 7, 4), glint(0xb9f6fc), count * 4);
  flecks.renderOrder = 10;
  flecks.material.opacity = 0.58;
  const hull = new T.Mesh(new T.CircleGeometry(1, 38).rotateX(-Math.PI / 2), glint(0x083e55));
  hull.material.opacity = 0.21;
  hull.renderOrder = 9;
  group.add(hull, flecks);
  const dot = new T.Object3D();
  const trail = Array.from({ length: count }, () => ({ born: -1, pos: new V(), dir: 0 }));
  return (age, amount) => {
    const a = c.uggedla.raw, h = rad(a.heading), y = level(c);
    hull.position.copy(a.root.position).setY(y + 0.018);
    hull.rotation.y = -h;
    hull.scale.set(4.7, 1, 1.48).multiplyScalar(amount);
    if (c.reduced) { flecks.visible = false; return; }
    for (let i = 0; i < count; i++) {
      const item = trail[i];
      const born = Math.floor(age / period - i / count) + i / count;
      if (born >= 0 && item.born !== born) {
        item.born = born;
        item.dir = h;
        item.pos.copy(a.root.position).setY(y + 0.036);
        item.pos.x += Math.cos(h) * 1.88;
        item.pos.z += Math.sin(h) * 1.88;
      }
      const k = age / period - born, dir = item.dir;
      const env = born < 0 ? 0 : amount * (1 - k) * smoothstep(k, 0, 0.075);
      for (let j = 0; j < 4; j++) {
        const sign = j % 2 ? 1 : -1;
        const offset = sign * (1.18 + k * 2.17 + 0.14 * Math.cos(3.11 * i + j) + (j > 1 ? 0.28 : 0));
        dot.position.copy(item.pos);
        dot.position.x -= Math.sin(dir) * offset;
        dot.position.z += Math.cos(dir) * offset;
        dot.rotation.set(0, -dir + sign * 0.33, 0);
        const size = env * (0.78 + 0.31 * Math.sin(i * 29 + j * 8));
        dot.scale.set(j < 2 ? 0.21 : 0.074, 0.021, 0.047).multiplyScalar(size);
        put(flecks, 4 * i + j, dot);
      }
    }
  };
}

// Let the wake separate the head from its reflection. Trail each crest at the
// position the swimmer occupied when it broke the surface.
function foam(c, nose) {
  const group = new T.Group(), dot = new T.Object3D(), p = new V();
  const crest = ship(new T.RingGeometry(0.966, 1, 48, 1, 0.12, Math.PI * 1.87), glint(0xc3fdff), 6);
  const beads = ship(new T.SphereGeometry(1, 6, 4), glint(0xd8fcff), 64);
  const mat = glint(0x144e61);
  const shade = new T.Mesh(new T.CircleGeometry(1, 42), mat);
  shade.rotation.x = -Math.PI / 2;
  shade.renderOrder = 9;
  crest.renderOrder = beads.renderOrder = 10;
  const ferry = ferryWake(c, group);
  mat.opacity = 0.23;
  group.add(crest, beads, shade);
  crest.material.opacity = 0.41;
  beads.material.opacity = 0.66;
  const w = c.world;
  w.scene.add(group);
  const history = Array.from({ length: 6 }, () => ({ point: new V(), t: -1 }));
  function at(age, amount) {
    ferry(age, amount);
    const dir = rad(c.mosi.raw.heading);
    nose(p).setY(level(c) + 0.043);
    p.x -= Math.cos(dir) * 0.74;
    p.z -= Math.sin(dir) * 0.74;
    shade.position.copy(p).y -= 0.022;
    shade.scale.set(1.03, 0.77, 1).multiplyScalar(amount);
    for (let j = 0; j < 6; j++) {
      const centre = j < 3 ? p : c.uggedla.raw.root.position;
      const h = history[j], f = (age + j * 0.34) % 1;
      if (f < h.t || h.t < 0 || c.reduced) h.point.copy(centre);
      h.t = f;
      dot.position.copy(h.point).y = level(c) + 0.039 + 0.006 * j;
      dot.rotation.set(-Math.PI / 2, 0, -(j < 3 ? dir : rad(c.uggedla.raw.heading)) + 2.88);
      const r = (j < 3 ? 0.76 : 1.42) + (c.reduced ? 0 : f * 0.68);
      dot.scale.set(1.24 * r, r, 1).multiplyScalar(amount);
      put(crest, j, dot);
    }
    for (let j = 0; j < 64; j++) {
      const f = c.reduced ? 0.3 : (age * 1.51 + j * 0.251) % 1;
      const a = dir + (j % 2 ? 1 : -1) * (0.44 + (j % 21) / 10 + f * 0.49);
      dot.position.copy(p);
      const r = 0.68 + f * 0.32 + Math.sin(j * 28) * 0.11;
      dot.position.x += Math.cos(a) * r;
      dot.position.z += Math.sin(a) * r;
      dot.position.y += Math.sin(f * Math.PI) * (j % 7 ? 0.01 : 0.14);
      dot.scale.setScalar((0.023 + 0.016 * Math.sin(j * 33)) * Math.sin(Math.PI * f) * amount);
      put(beads, j, dot);
    }
  }
  return { at, stop: () => { group.removeFromParent(); group.children.forEach(o => { o.dispose?.(); o.geometry.dispose(); o.material.dispose(); }); } };
}

export function* swimAcross(c) {
  const { s, world, mosi } = c;
  const a = mosi.raw, root = a.root, model = a.model;
  const end = HUMMOCK.position;
  const entry = [3.04, 2.21];
  yield mosi.walkTo(entry, { speed: 1.85 });
  const path = new T.CatmullRomCurve3([entry, ...MOSI_SWIM_LINE, [47.24, 27.6]].map(([x, z]) => new V(x, 0, z)));
  const length = path.getLength(), hold = length - 3.55;
  const v = new V(), tangent = new V(), rot = new T.Quaternion(), parent = new T.Quaternion(), inverse = new T.Quaternion();
  const nose = onBone(a, ...POINTS.mosiNose), p = new V();
  const spray = foam(c, nose);
  // Restore every additive rotation before the next mixer sample (an idle clip can leave a bone untouched).
  const legs = [];
  model.traverse(bone => {
    if (!bone.isBone || !/^(Front|Back)(Leg|Foot)|^Tail[1-5]/.test(bone.name)) return;
    const tail = bone.name.startsWith('Tail');
    legs.push({ bone, before: bone.quaternion.clone(), tail, n: tail ? Number(bone.name.at(-1)) : 0,
      offset: (bone.name.endsWith('L') ? 0 : Math.PI) + (bone.name.startsWith('Back') ? Math.PI : 0),
      foot: bone.name.includes('Foot') });
  });
  const neck = model.getObjectByName('Neck'), rest = neck.position.clone(), lift = new V();
  const restore = () => {
    neck.position.copy(rest);
    for (const { bone, before } of legs) bone.quaternion.copy(before);
  };
  let elapsed = 0, distance = 0, weight = 0, phase = 0, splashed = false, stroke = 0;
  a.play('idle', { fade: 0.35 });
  a.control(dt => {
    restore();
    elapsed += dt;
    distance = Math.min(c.land ? length : hold, distance + 1.5 * dt);
    path.getPointAt(distance / length, v);
    path.getTangentAt(distance / length, tangent);
    const heading = -Math.atan2(tangent.z, tangent.x);
    const delta = heading - root.rotation.y;
    root.rotation.y += clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 3.5)), -1.05 * dt, 1.05 * dt);
    const out = smoothstep(length - distance, 0.1, 2.03);
    weight = smoothstep(distance, 0.72, 2.86) * out;
    phase = elapsed * TAU * 0.65;
    c.mosiSink = weight * DRAFT;
    const surface = level(c);
    // Follow the surface independently of the bottom. Keep the snout high, the saddle and hindquarters low.
    const y = surface - DRAFT + (c.reduced ? 0 : 0.037 * Math.sin(phase * 2));
    const bank = Math.max(world.heightAt(v.x, v.z), surface - 0.2);
    root.position.set(v.x, T.MathUtils.lerp(bank, y, weight), v.z);
  }, () => {
    const side = tangent.set(0, 0, 1).applyQuaternion(root.quaternion);
    for (const leg of legs) {
      const { bone, before, foot, tail, n, offset } = leg;
      before.copy(bone.quaternion);
      bone.parent.getWorldQuaternion(parent);
      inverse.copy(parent).invert();
      const f = phase + offset;
      const pitch = tail ? 4.3 * Math.sin(phase * 0.53 - n * 0.62) :
        foot ? 19 * Math.cos(f) - 6 : -30 + 33 * Math.sin(f) + 4 * Math.sin(2 * f);
      rot.setFromAxisAngle(tail ? UP : side, rad(pitch * weight));
      bone.quaternion.premultiply(inverse.multiply(rot).multiply(parent));
    }
  });
  a.setOverlay((dt, { pitchNeck, pitchHead }) => {
    model.rotation.z = rad(33 * weight);
    const shake = c.reduced ? 0 : Math.max(0, 1 - (s.time - (c.shakeAt ?? -10)) / 0.82);
    model.rotation.x = rad(weight * (1.65 * Math.sin(phase) + shake * 9 * Math.sin(s.time * 32)));
    // Stretch the neck up while the heavier torso settles. The bridle stays well below the surface.
    neck.getWorldPosition(lift).y += 0.36 * weight;
    neck.position.copy(neck.parent.worldToLocal(lift));
    pitchNeck(20 * weight);
    pitchHead((-28 + 4 * Math.sin(phase) * shake + (c.peeking ? 6 : 0)) * weight);
    if (!splashed && weight > 0.58) {
      splashed = true;
      s.sfx('splash');
      wet(c, nose(p).setY(level(c)), 1.25);
      const shoulder = new V(0.94, 0, -0.75).applyQuaternion(root.quaternion).add(root.position).setY(level(c));
      wet(c, shoulder, 1.54, 'plunge');
      wave(c, shoulder, 1.62, 'shoulder');
    }
    if (weight > 0.9 && elapsed > stroke) {
      stroke = elapsed + 1.48;
      const q = nose(p);
      c.ring?.([q.x, 0, q.z], 0.62);
    }
  });
  try {
    while (distance < length) {
      spray.at(elapsed, weight);
      yield;
    }
  } finally {
    restore();
    spray.stop();
    a.control(null);
    a.setOverlay(null);
    c.mosiSink = 0;
  }
  yield mosi.walkTo([end[0], end[2]], { speed: 1.16 });
  wet(c, nose(p), 0.71);
  s.sfx('ripple');
}

export function critter(kind, size) {
  const mesh = new T.Mesh(createModel(kind).geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.69, emissive: 0x141b08 }));
  mesh.name = 'Síkið ' + kind;
  mesh.scale.setScalar(size);
  return mesh;
}

// A brief submerged cut using the same rig and the same camera as the crossing.
// The light pattern is the underside of the water, with a curtain of bubbles behind the forefeet.
const surfaceFromBelow = () => new T.ShaderMaterial({
  uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 p; uniform float t;
      void main(){
        float caustic = abs(sin(1.8*p.x+sin(2.4*p.y+t)+t)+cos(2.26*p.y+sin(1.7*p.x-t)));
        vec3 col = mix(vec3(.048,.36,.41),vec3(.54,1.,.88),exp(-5.*caustic)*.61+.28);
        gl_FragColor=vec4(mix(col,vec3(.031,.348,.386),smoothstep(6.,18.,length(p))),1.);
        #include <colorspace_fragment>
      }`,
});
// The water's own haze, per metre: as thick ten metres off whatever clear air the chapter's look asks for (engine/fog.js, fog.clearNear).
const HAZE = 0.11;
export const seaHaze = look => HAZE * (1 + (pickLook(look).fog.clearNear ?? 0) / 10);
export function underWater(c) {
  const { world, s } = c;
  const sea = new T.Group(), prev = world.scene.fog;
  world.scene.fog = new T.FogExp2(0x319fa7, seaHaze(world.chapter?.look));
  const ceiling = new T.Mesh(new T.PlaneGeometry(320, 320), surfaceFromBelow());
  ceiling.rotation.x = Math.PI / 2;
  const bubbles = ship(new T.SphereGeometry(1, 7, 5), glint(0xcefffa), 50);
  bubbles.material.opacity = 0.43;
  const detailed = world.q?.name !== 'low';
  const fish = [
    lakeFish(world, 'gullfiskur', 1.8, detailed),
    lakeFish(world, 'aborri', 1.3, detailed),
    lakeFish(world, 'bleikja', 1.09, detailed),
  ];
  for (const f of fish) {
    f.material.emissive.set('#ccfaff');
    f.material.emissiveIntensity = f.material.map ? .36 : .05;
  }
  const dot = new T.Object3D();
  sea.add(ceiling, bubbles, ...fish);
  s.sfx('below');
  world.music?.setLevel?.(0.52, 0.23);
  const active = c.animate(clip(world, sea, 4, age => {
    const a = c.mosi.raw.root;
    sea.position.copy(a.position);
    sea.quaternion.copy(a.quaternion);
    ceiling.position.y = level(c) - a.position.y + 0.014;
    ceiling.material.uniforms.t.value = age;
    for (let j = 0; j < bubbles.count; j++) {
      dot.position.set(1.12 + Math.cos(j * 46 + age) * 0.74, (j * 2.461 + age * 1.19) % 4 - 0.69, 0.75 + 0.81 * Math.sin(j * 25));
      dot.scale.setScalar(0.011 + 0.024 * (1 + Math.cos(j * 9.7)));
      put(bubbles, j, dot);
    }
    fish.forEach((f, j) => {
      // Cross the lens broadside below the paddles, banking towards the light.
      const across = (age - 1.5) * 1.93 - j * .73;
      f.position.set(1.09 + across * .8, -.23 + .20 * j + .09 * Math.sin(age * 5 + j), 1.22 - across * .6);
      f.rotation.set(.47 + .085 * Math.sin(age * 5 + j), .64 + .09 * Math.sin(age * 13 + j), .075 * Math.cos(age * 5 + j), 'YXZ');
      f.morphTargetInfluences[0] = .5 + .46 * Math.sin(age * (12 + j) + j);
    });
  }));
  return () => { active.cancel(); world.scene.fog = prev; world.music?.setLevel?.(1, 0.52); };
}

// A transparent layer for beads on the lens. The middle stays clear of eyes and dialogue.
const dropsOnTheLens = (age, aspect) => new T.ShaderMaterial({
  uniforms: { age, aspect: { value: aspect } },
  transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 p; void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
  fragmentShader: `varying vec2 p; uniform float age, aspect;
      void main(){
        float ink=0., shine=0.;
        for(int i=0;i<15;i++){
          float n=float(i);
          float t=max(0.,age-.19*fract(n*.73));
          vec2 pos=vec2((mod(n,2.)*2.-1.)*(.52+.42*fract(.414*n)),.81-1.42*fract(n*.347));
          pos.y-=t*t*(.07+.13*fract(.43*n));
          vec2 d=(p-pos)*vec2(aspect,1.-.05*t)/(.023+.041*fract(.391*n));
          d.x+=.07*sin(3.*d.y);
          float r=length(d);
          float a=(1.-smoothstep(.85,1.,r))*smoothstep(0.,.09,t);
          ink+=a*(.09+.39*smoothstep(.55,.95,r));
          shine+=a*(1.-smoothstep(.04,.31,length(d-vec2(-.29,.49))));
        }
        gl_FragColor=vec4(mix(vec3(.64,.9,1.),vec3(1.),shine),(ink+shine*.79)*(1.-smoothstep(.64,2.4,age)));
      }`,
});
function onGlass(c) {
  if (c.reduced) return;
  const age = { value: 0 };
  const drops = new T.Mesh(new T.PlaneGeometry(2, 2), dropsOnTheLens(age, c.world.camera.aspect));
  drops.frustumCulled = false;
  drops.renderOrder = 150;
  c.animate(clip(c.world, drops, 2.4, t => { age.value = t; }), 'glass');
}

// A pair of buttery cheek spots on the original rest surface. Sampling the
// bind position keeps them on the skin through breathing and jumping, and
// never changes the map shared with all the other frogs.
export function spottedFrog(world) {
  const baked = world.storyModels?.froskur;
  if (!baked) return critter('frog', 2.17);
  const map = baked.material.map;
  const material = new T.MeshStandardMaterial({ map, roughness: .63, emissive: 0xffffff,
    emissiveMap: map, emissiveIntensity: .34 });
  material.customProgramCacheKey = () => 'frog-two-gold-cheeks';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vCheek;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vCheek = position;');
    shader.fragmentShader = 'varying vec3 vCheek;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 cheek = vec2(abs(vCheek.z) - .031, vCheek.y - .111);
      float gold = (1.0 - smoothstep(.009, .011, length(cheek))) * smoothstep(.050,.069,vCheek.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .64, .014), gold);
      totalEmissiveRadiance += vec3(.51, .28, .002)*gold;
    `);
  };
  const frog = new T.Mesh(storyGeometry(world, 'froskur', true), material);
  frog.name = 'Síkið frog';
  frog.scale.setScalar(2.65);
  return frog;
}

function frogPose(frog, jump, land, breath) {
  const pose = frog.morphTargetDictionary;
  frog.morphTargetInfluences[pose.leap] = jump;
  if (pose.crouch != null) frog.morphTargetInfluences[pose.crouch] = land;
  if (pose.breathe != null) frog.morphTargetInfluences[pose.breathe] = breath * (1-jump);
}

// Pieces that always move together can share a single draw.
function paintedParts() {
  const parts = [];
  function add(g, hex) {
    const rgb = new T.Color(hex);
    const col = new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i=0; i<col.count; i++) col.setXYZ(i, rgb.r, rgb.g, rgb.b);
    g.setAttribute('color', col);
    parts.push(g);
  }
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(parts), paint());
    for (const piece of parts) piece.dispose();
    return mesh;
  }
  return { add, finish };
}

function lily(c, launch, duration = 6) {
  const { add, finish } = paintedParts();
  add(new T.CircleGeometry(.47, 38, .3, 5.79).rotateX(-Math.PI/2), 0x57953d);
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI / 3;
    add(new T.SphereGeometry(1, 7, 4).scale(i ? .075 : .048, .029, .042)
      .rotateZ(i ? .42 : 0).rotateY(-angle)
      .translate(.057 + (i ? .061*Math.cos(angle) : 0), .052, -.338 + (i ? .061*Math.sin(angle) : 0)),
      i ? 0xffecdf : 0xffcc34);
  }
  const pad = finish();
  pad.position.copy(launch);
  return c.animate(clip(c.world, pad, duration, t => {
    pad.position.y = launch.y - (c.reduced ? 0 : 0.081 * Math.sin(t * 11) * Math.exp(-t * 3.8));
  }), 'pad');
}

// This is the same passenger the splash later carries to the horn. He
// celebrates each catch, then dives off to follow the ferry on the fifth.
export function fishingGuest(c) {
  const { world, s, reduced } = c;
  if (!world.forest?.water || !c.animate) return;
  const home = new V(GUEST_PAD[0], level(c)+.034, GUEST_PAD[1]);
  const pad = lily(c, home, Infinity);
  const frog = spottedFrog(world);
  const size = frog.scale.x;
  let began = -10, diving = false, landed = true;
  const active = c.animate(clip(world, frog, Infinity, () => {
    const age = Math.max(0, s.time - began);
    const t = clamp((age-.15)/.56, 0, 1);
    const arc = 4*t*(1-t), bend = Math.max(0, Math.sin(Math.PI * Math.min(age/.15, 1)));
    const land = Math.sin(Math.PI * smoothstep(age,.71,.96));
    const swim = diving ? smoothstep(age, .15, .81) : 0;
    frog.position.copy(home);
    frog.position.y += .023 + (reduced ? .04 : diving ? .53 : .32) * arc;
    frog.position.x += 1.23*swim;
    frog.position.z += .51*swim;
    frog.position.y -= .61 * smoothstep(swim,.76,1);
    frog.rotation.y = -3.08 + .21*Math.sin(s.time*1.6) + 2.68*smoothstep(swim,0,.5);
    frog.rotation.z = -.1 + .26*arc*(1-2*t);
    frogPose(frog, arc*.93, .61*(land+bend), .49+.41*Math.sin(s.time*5.2));
    frog.scale.y = size*(1-.09*land);
    if (!landed && t >= (diving ? .88 : 1)) {
      landed = true;
      wave(c, frog.position, .57, 'pad-wave');
      if (diving) {
        frog.visible = false;
        wet(c, frog.position.clone().setY(level(c)), .66, 'pad-wet');
        s.sfx('frogSplash');
      }
    }
  }), 'fishing-guest');
  function hop(last = false) {
    if (diving || (!last && s.time-began < .89)) return;
    diving = last;
    began = s.time;
    landed = false;
  }
  return {
    frog, hop,
    tap() {
      if (diving || !landed) return;
      s.sfx('frog');
      hop();
      c.discover?.('frog', frog.position);
    },
    stop() { active.cancel(); pad.cancel(); },
  };
}

// A real tap can still send the frog up to a brow horn.
export function passenger(c, { nose = false } = {}) {
  const { s, mosi, world } = c, a = mosi.raw;
  const horns = [nose ? onBone(a, 'Head', NOSE_SEAT) : onBone(a, ...POINTS.mosiHorn), onBone(a, 'Head', [-0.113, 0.331, 0.889])];
  const frog = spottedFrog(world), start = new V(), dest = new V();
  const size = frog.scale.x;
  const eyes = expression(a, c.reduced);
  const launch = horns[0](new V()).add(new V(1.43, 0, 1.31).applyQuaternion(a.root.quaternion)).setY(level(c) + 0.042);
  lily(c, launch);
  wave(c, launch, 0.86);
  onGlass(c);
  let began = s.time, side = 0, hopping = true, boarding = true, croaked = -10;
  start.copy(launch);
  const active = c.animate(clip(world, frog, 28, () => {
    horns[side](dest).y -= world.storyModels?.froskur ? .061 : .019;
    const t = Math.min(1, (s.time - began) / 0.68);
    frog.position.lerpVectors(start, dest, t);
    frog.position.y += (c.reduced ? .08 : boarding ? .86 : .37) * 4 * t * (1 - t);
    frog.rotation.y = a.root.rotation.y - .28 + .11*Math.sin(s.time*3);
    frog.rotation.z = -.205 + .22*Math.sin(2*Math.PI*t);
    eyes.pose.set(side ? -0.12 : 0.12, 0.19 * t, 0.3, 0.22 * t);
    const landing = Math.sin(Math.PI * smoothstep(t, .76, 1));
    const puff = Math.max(0, 1-Math.abs(s.time-croaked-.15)*4);
    frogPose(frog, .94*Math.sin(Math.PI*t), .66*landing, Math.max(puff, .44+.39*Math.sin(s.time*5)));
    frog.scale.y = size * (.97 + .038*Math.sin(s.time*6) + .09*puff - .12*landing);
    if (t >= 1 && hopping) {
      hopping = false;
      boarding = false;
      s.sfx('pearl', { index: side });
      a.blink();
    }
  }));
  c.peeking = true;
  c.passenger = frog;
  s.target('passenger', { point: frog.position, radius: 0.49 });
  const off = s.onTap('passenger', () => {
    if (hopping || s.journal.isOpen) return;
    start.copy(frog.position);
    side = 1 - side;
    began = s.time;
    hopping = true;
    s.sfx('frog');
    c.discover?.('horn', frog.position);
  });
  s.after(0.29, () => wet(c, a.headPosition(new V()), 1.18, 'face'));
  return {
    croak() { croaked = s.time; s.sfx('frog'); a.blink(); },
    stop() {
      off(); s.target('passenger', null); active.cancel(); eyes.stop();
      c.peeking = false; c.passenger = null;
    },
  };
}
