// A continuous walk from the dry reeds through the trees to Spegilvatn.
// The trail bends round the near trunk. Tall foliage never stands between the lens and the trail.
import * as T from 'three';
import { seededRandom } from '../engine/random.js';
import { wave, wet } from './kafli2-swim.js';
import { familyFrog, lilyPad, makeWood } from './kafli3-paint.js';
import { valleyBanks } from './kafli3-banks.js';
import { clip } from './kafli1-visitors.js';
import { sparkleBurst } from '../world/props/sparkles.js';

const V = T.Vector3, TAU = Math.PI * 2;
const { sin, cos } = Math;
const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const tree = (x, z, scale, variant = 4) => ({ name: 'swampConifer', position: [x, z], scale, variant });
const plants = [
  ...row(19, (i) => tree(-49 + i * 3.1, -11 - (i % 3) * 3, .7 + (i % 5) * .11, i % 7)),
  ...row(
    22,
    (i) => ({ name: 'horsetailReed', position: [-39 + i * .96, -3 - (i % 4) * .43], scale: 1.55 + i % 4 * .18, variant: i % 4 }),
  ),
  ...row(
    13,
    (i) => ({ name: 'horsetailReed', position: [-33 + i * 1.14, 8.5 + sin(i) * 1.24], scale: .7 + i % 3 * .15, variant: i % 4 }),
  ),
  ...row(12, (i) => ({ name: 'waterLily', position: [-22 + i * .91, -1.7 + sin(i) * .56], scale: 1, variant: i % 5 })),
  ...row(8, (i) => tree(-6 + i * 3, -7.5 - (i % 3) * .84, 1.05 + i % 2 * .18, i % 5)),
  tree(15.86, -.35, .96, 4),
  ...row(9, (i) => ({ name: 'fern', position: [-6 + 2.55 * i, 11 + sin(i) * 1.16], scale: 1.2, variant: i % 3 })),
  ...row(8, (i) => ({ name: 'cycad', position: [-37 + 4 * i, -5], scale: 1.5, variant: i % 3 })),
  ...row(9, (i) => ({ name: 'waterLily', position: [22 + i, 8 + sin(i * 4)], scale: 1.2, variant: i % 5 })),
  ...row(7, (i) => ({ name: 'horsetailReed', position: [34 + i * .82, 9 + cos(i)], scale: 1.1, variant: i % 4 })),
  ...row(10, (i) => tree(40 + i * 1.55, 15 + 3 * cos(i * 1.86), .72 + .18 * (i % 3), i % 6)),
  ...row(
    12,
    (i) => ({ name: 'cycad', position: [34.8 + i * 1.23, 12.34 + sin(1.7 * i)], scale: 1.15 + .28 * (i % 3), variant: i % 3 }),
  ),
  tree(46, -8, .9),
  tree(48, 3, 1.22, 5),
  tree(39, -24, 1.42),
  tree(23, -17, 1.18, 7),
  ...valleyBanks(),
];

export const VALLEY = {
  layout: {
    seed: 33,
    lush: true,
    groundPieces: true,
    biome: 'fen',
    clearing: { center: [0, 0], radius: 29 },
    forestEdge: 36,
    path: [[-49, 0], [-34, 0], [-22, 0], [-8, 0], [-3, 6], [9, 6], [21, 1], [32, 1]],
    actors: { thorsedla: { position: [-31, 0, 0], heading: 0 }, mosi: { position: [-34, 0, 4], heading: 0 } },
    water: {
      lake: true,
      pools: [
        { center: [-17, 2], radius: 7.6, depth: .48 },
        { center: [30, 1], radius: 12.9, depth: .49 },
      ],
      channel: { line: [[-10, 1], [-5, 5], [0, 6], [11, 6], [25, 1]], width: 6.7, depth: .38 },
    },
    mist: [{ center: [30, 0], radius: 26, height: 2.4 }, { center: [-18, 0], radius: 12, height: 1.4 }],
    keepOut: (x, z) => Math.abs(x) < 48 && z > -4 && z < 19 ? 1 : 0,
    leaveOut: ({ x, z, height, name }, placement) => {
      if (placement?.paint) return false;
      if (name === 'swampConifer' && Math.hypot(x + 8, z - 20) < 1) return true; // right before the camera over her way back, its crown on her head (PAST_THE_TREES)
      if (name === 'swampConifer' && z >= 18) return false;
      if (x > 11 && x < 52 && z < -4 && z > -36 && height > 3) return true;
      if (x > -22 && x < -11 && z > .5 && z < 7 && name === 'waterLily') return true;
      if (name === 'horsetailReed' && x < -21 && z < -1.5) return false;
      if (x > 34 && z > 10.8 && ['cycad', 'swampConifer'].includes(name)) return false;
      if (name === 'swampConifer' && z < 1 && x > 15 && x < 16.5) return false;
      return x > -48 && x < 45 && z > -4.7 && z < 29 &&
        (height > 1.3 || (z < 10 && z > -1 && name !== 'waterLily' && name !== 'horsetailReed'));
    },
    plants,
  },
  shots: {
    reeds: { position: [-26, 3.8, 18], target: [-30, 4.35, 0], fov: 44 },
    pads: { position: [-15.85, 6.05, 14.45], target: [-17.15, 1.05, 3.58], fov: 45 },
    trunks: { position: [10.8, 1.56, 1.17], target: [-3.2, 3.08, 0], fov: 46 },
    bough: { position: [20.6, 6.87, 22.5], target: [12.4, 2.98, 7.4], fov: 37 },
    reflections: { position: [33, 4.91, 12], target: [33, .89, 3.5], fov: 42 },
    haven: { position: [31.1, 4.8, 18.1], target: [28.5, 4.94, 1], fov: 44 },
  },
  warmUp: ['reeds', 'pads', 'haven'],
};

export function attach(c, name) {
  const root = new T.Group();
  root.name = name;
  c.world.scene.add(root);
  let live = true;
  return {
    root,
    run(fn) {
      c.world.effects.add({
        label: name,
        update(dt) {
          if (live) fn(dt);
          return live;
        },
      });
    },
    dispose() {
      if (!live) return;
      live = false;
      root.removeFromParent();
      const freed = new Set();
      root.traverse((m) => {
        if (m.isInstancedMesh) m.dispose();
        for (const item of [m.geometry, m.material]) {
          if (item && !freed.has(item)) {
            item.dispose();
            freed.add(item);
          }
        }
      });
    },
  };
}

const mat = (color) => new T.MeshStandardMaterial({ color, roughness: .82 });
function oval(parent, x, y, z, w, h, d, color) {
  const mesh = new T.Mesh(new T.SphereGeometry(1, 14, 9), mat(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}
export function leafFan(parent, at, scale = 1) {
  const g = new T.Group();
  g.position.copy(at);
  g.scale.setScalar(scale);
  parent.add(g);
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6;
    const blade = oval(g, .28 * cos(a), .12, .28 * sin(a), .48, .085, .23, [0x81b533, 0x459443, 0x85b938][i % 3]);
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -a;
    blade.rotation.z = .24 + .08 * sin(i);
    const vein = oval(g, .34 * cos(a), .206, .34 * sin(a), .38, .021, .022, 0xd3dc62);
    vein.rotation.copy(blade.rotation);
  }
  return g;
}

// Buttressed trunks close to the path, with the crowns growing outwards.
// Leave a clear vertical slot for the entire neck and its rider, even at full height.
export function passTrees(c, life) {
  const parent = life.root;
  const trees = [];
  for (const side of [-1, 1]) {
    const g = new T.Group();
    g.position.set(-3.2, side > 0 ? -.48 : -.22, side * 2.52);
    parent.add(g);
    trees.push(g);
    const wood = makeWood(c, life, g, side < 0 ? 'risarot' : 'risakrona', geo => {
      geo.rotateY(-side*1.35);
      const p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const h = p.getY(j);
        const z = p.getZ(j)*10.4 + side*1.25*h*h;
        // Ease the inward foliage away from Egill and the rising neck.
        const limit = 1.23 - .48*T.MathUtils.smoothstep(h,.19,.56);
        const outward = side*z;
        p.setXYZ(j, p.getX(j)*12.6, h*(side < 0 ? 12.35 : 13.41), side*(outward < -limit ? -limit+.24*(outward+limit) : outward));
      }
      geo.computeVertexNormals();
      return geo;
    });
    if (wood) continue;
    const trunk = new T.Mesh(new T.CylinderGeometry(.35, .76, 10.8, 12), mat(0x704c36));
    trunk.position.y = 4.86;
    g.add(trunk);
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7;
      const root = oval(g, .66 * cos(a), .21, .66 * sin(a), .78, 1.16, .24, i % 2 ? 0x704c36 : 0x78533a);
      root.rotation.order = 'YXZ';
      root.rotation.y = -a;
      root.rotation.z = .57;
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const width = 2.76 - .23 * i;
      const y = 6.15 + i * .9 + .3 * side;
      const z = side * (1.47 - .19 * i);
      const color = [0x366136, 0x447835, 0x548337, 0x62903d, 0x739d47, 0x88a84b][i];
      oval(g, .4 * sin(a), y, z, width, .89, width * .73, color);
      for (let k = -1; k <= 1; k++) {
        oval(g, k * .66 * width, y + .24 * sin(a + k), z + side * (.46 + .67 * cos(a + k)), width * .56, .76, .98, color);
      }
    }
  }
  life.run(() => {
    const age = c.s.time - (c.trek.rustleAt ?? -10);
    if (age > 3.1 || c.reduced) return;
    trees.forEach((m,i) => {
      m.rotation.x = (i ? 1 : -1)*.051*sin(10*age)*Math.exp(-2.1*age);
    });
  });
}

// The three families have a matching flower colour, shape and lane. A ripple from behind carries one forward.
export function makePads(c, parent) {
  const water = c.world.forest.water.level;
  return row(3, (i) => {
    const z = 1.95 + i * 1.94;
    const color = [0xff8664, 0xffd340, 0xf9eefc][i];
    function pad(x, adult) {
      const g = new T.Group();
      g.position.set(x, water + .077, z);
      parent.add(g);
      const base = new T.CylinderGeometry(.87, .75, .095, 32, 1, false, .32, 5.78);
      const lily = lilyPad(c.world, i, adult, base);
      if (lily) g.add(lily);
      else {
        g.add(new T.Mesh(base, mat(adult ? 0x468349 : 0x76b741)));
        for (let j = 0; j < 5 + i; j++) {
          const a = j * TAU / (5 + i);
          const petal = oval(g, .18 * cos(a) - .45, .128, .18 * sin(a) - .27, .21, .057, .086, color);
          petal.rotation.y = -a;
          petal.rotation.z = .21;
        }
        oval(g, -.45, .16, -.27, .113, .09, .113, 0xffb722);
      }
      const frog = familyFrog(c.world, i, adult);
      frog.position.set(.123, .064, .158);
      frog.rotation.y = adult ? -2.44 : -.61;
      g.add(frog);
      return { g, frog };
    }
    const start = -18.95 + i * .12;
    const mum = pad(-12.38, true), baby = pad(start, false);
    return { start, mum, baby, z, steps: 0 };
  });
}

const foam = () => Object.assign(new T.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  side: T.DoubleSide,
  depthWrite: false,
  toneMapped: false,
}), { forceSinglePass: true });
const mud = () => new T.MeshBasicMaterial({
  color: 0x704128,
  transparent: true,
  opacity: .59,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  side: T.DoubleSide,
});
/** The waves on the pond, her prints and the leaves she kicks up: the chapter's stand-ins (engine/stand-ins.js). */
export const landKinds = () => [[foam(), { alpha: true }], [mud(), { crowd: true }], [mat(0xfbce39), { crowd: true }]];

// A scalloped crown around the foot and a curved, white-tipped wave behind
// the chosen leaf. Both are reused for all six pushes and owned by the pond.
export function makeSurge(parent, reduced) {
  function crest(crown) {
    const n = crown ? 80 : 40;
    const xyz = [], rgba = [], indices = [];
    // Distance from the lip, elevation, colour, opacity.
    const rows = [
      [-.67, 0, 0x37bdd5, 0],
      [-.32, .41, 0x26c4d6, .69],
      [-.12, .89, 0x80eaf2, .91],
      [.01, 1, 0xf6ffff, .98],
      [.14, .92, 0xc3fcff, .97],
      [.17, .67, 0x57dbe9, .88],
      [.33, .21, 0x23b3cf, .72],
      [.6, 0, 0x9deffd, 0],
    ];
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = TAU * u;
      const edge = crown ? 1 : sin(Math.PI * u) ** .58;
      const rise = crown ? .38 + .47 * sin(5 * a) ** 4 + .25 * cos(13 * a) ** 6 : edge * (.9 + .09 * cos(3 * a) + .05 * sin(7 * a));
      for (let j = 0; j < rows.length; j++) {
        const [d, h, color, alpha] = rows[j];
        const r = 1 + d * .72 + .21 * h + .046 * sin(7 * a);
        if (crown) xyz.push(r * cos(a), rise * h, r * sin(a));
        else xyz.push(d - .52 * (2 * u - 1) ** 2 + .05 * sin(4 * a), rise * h, 2 * u - 1);
        rgba.push(...new T.Color(color).toArray(), alpha * edge);
        if (!i || !j) continue;
        const k = i * rows.length + j, b = k - rows.length;
        indices.push(b - 1, b, k - 1, k - 1, b, k);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
    geometry.setIndex(indices);
    const mesh = new T.Mesh(geometry, foam());
    mesh.name = crown ? 'Vatnskóróna' : 'Froskaalda';
    mesh.renderOrder = 10; // The transparent pond renders at 8, its bubbles at 9.
    mesh.visible = false;
    parent.add(mesh);
    return mesh;
  }
  const crown = reduced ? null : crest(true), wave = crest(false);
  return (foot, x, z, age, roll, height) => {
    if (crown) {
      const t = Math.min(1, age / .81), radius = .64 + 1.24 * t;
      crown.visible = t < 1;
      crown.position.copy(foot);
      crown.scale.set(radius, 1.98 * sin(Math.PI * t ** .62), radius);
      crown.material.opacity = 1 - T.MathUtils.smoothstep(t, .5, 1);
    }
    wave.visible = height > 0;
    wave.position.set(x, foot.y + .02, z);
    wave.rotation.y = -roll;
    wave.scale.set(1, height, 1.47);
    wave.material.opacity = Math.min(1, height * 4);
  };
}

export function makeBough(c, life) {
  const bough = new T.Group();
  bough.name = 'Grein Mosa';
  life.root.add(bough);
  bough.position.set(15.86, 2.39, -.35);
  const limb = makeWood(c, life, bough, 'mosagrein', geo => {
    geo.rotateY(-Math.PI/2).scale(6.6,6.45,11.38);
    const p = geo.attributes.position;
    const flex = new T.Float32BufferAttribute(new Float32Array(p.count*3),3);
    for (let i=0; i<p.count; i++) {
      const u = p.getZ(i)/11.38;
      p.setX(i,p.getX(i)+.29*u*u);
      flex.setY(i, .46*sin(u*Math.PI)*u-.32*u**3);
    }
    flex.name = 'weight';
    geo.morphAttributes.position = [flex];
    geo.morphTargetsRelative = true;
    return geo;
  });
  if (limb) {
    life.run(() => {
      const angle = -bough.rotation.x;
      const age = c.s.time-(c.trek.releasedAt ?? -10);
      const spring = c.reduced ? 0 : sin(age*8)*Math.exp(-age*2.7);
      limb.forEach(m => { m.morphTargetInfluences[0] = .8*T.MathUtils.smoothstep(angle,0,.94) + spring; });
    });
    return bough;
  }
  const path = new T.CatmullRomCurve3([
    new V(),
    new V(.21, .36, 2.65),
    new V(-.16, .21, 5.45),
    new V(.07, -.28, 8.39),
    new V(.42, -.53, 11.38),
  ]);
  const wood = new T.TubeGeometry(path, 28, 1, 10);
  const attr = wood.attributes.position, p = new V(), center = new V();
  for (let i = 0; i < attr.count; i++) {
    const u = Math.floor(i / 11) / 28;
    path.getPointAt(u, center);
    p.fromBufferAttribute(attr, i).sub(center).multiplyScalar(.43 - .35 * u).add(center);
    attr.setXYZ(i, p.x, p.y, p.z);
  }
  bough.add(new T.Mesh(wood, mat(0x86513b)));
  for (let i = 0; i < 10; i++) {
    const at = path.getPointAt(.21 + i * .087);
    at.x += i % 2 ? .29 : -.17;
    at.y += .28 - .014 * i;
    const frond = leafFan(bough, at, i === 3 || i === 4 ? .56 : .83 + (i % 3) * .22);
    frond.rotation.z = i % 2 ? .52 : -.45;
  }
  return bough;
}

// Press the same sauropod shape into the actual terrain under the feet. Recycle the oldest marks.
function tracks(c, parent) {
  const marks = new T.InstancedMesh(new T.CircleGeometry(1, 21), mud(), 240);
  parent.add(marks);
  marks.frustumCulled = false;
  marks.count = 0;
  let next = 0;
  const stamp = new T.Object3D();
  return (p, heading) => {
    const a = heading * Math.PI / 180;
    for (const [x, z, r, d] of [[0, 0, .62, .48], [.46, -.29, .21, .16], [.58, 0, .21, .18], [.46, .29, .21, .16]]) {
      const px = p.x + x * cos(a) - z * sin(a), pz = p.z + x * sin(a) + z * cos(a);
      stamp.position.set(px, c.world.heightAt(px, pz) + .035, pz);
      stamp.rotation.set(-Math.PI / 2, 0, -a);
      stamp.scale.set(r, d, 1);
      stamp.updateMatrix();
      marks.setMatrixAt(next, stamp.matrix);
      next = (next + 1) % 240;
      marks.count = Math.min(240, marks.count + 1);
    }
    marks.instanceMatrix.needsUpdate = true;
  };
}

export function feet(c, parent) {
  const { s, world } = c, her = c.thorsedla.raw, stamp = tracks(c, parent);
  let last = -2;
  const inWater = (p) => world.forest.water.depthAt(p.x, p.z) >= .03;
  c.mosi.raw.setStepListener((pos) => {
    if (!inWater(pos)) return false;
    c.ring([pos.x, 0, pos.z], .44);
    return true;
  });
  her.setStepListener((pos) => {
    if (!her.walking) return true;
    const p = pos.clone();
    c.trek.steps++;
    const splash = inWater(p);
    if (splash) {
      p.y = world.forest.water.level;
      wave(c, p, 1.72, 'wake' + c.trek.steps % 4);
      wet(c, p, .7, 'toes' + c.trek.steps % 3);
    } else {
      stamp(p, her.heading);
      c.ripple(p, 2.42);
    }
    if (s.time - last < .27) return splash;
    last = s.time;
    c.trek.impact = s.time;
    s.sfx('valleyStep', { index: c.trek.steps, pan: Math.sin(c.trek.steps * 2.4) * .26 });
    return splash;
  });
}

// The front leg is a pivot and a sliding shoulder. Footing restores both joints
// before the next frame, including when a walk ended on a long stride.
function raisedPaw(model) {
  const leg = model.getObjectByName('FrontLegR'), foot = model.getObjectByName('FrontFootR');
  const shoulder = new V(2.2, 3.76, 1.69);
  const swing = new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), .92);
  const ankle = new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), -1.08);
  return (lift) => {
    leg.position.lerp(shoulder, lift);
    leg.quaternion.slerp(swing, lift);
    foot.quaternion.slerp(ankle, lift);
  };
}

// Sample the authored neck chain from the lift animation. Legs continue their own walk cycle.
// Apply only after the mixer and before Egill's seat samples the head.
export function steerNeck(c) {
  const her = c.thorsedla.raw, state = c.trek;
  const raise = raisedPaw(her.model);
  const clip = her.clips.get('liftUp');
  const chain = clip.tracks.filter((t) => /^(Neck[2-5]?|Head)\.quaternion$/.test(t.name)).map((t) => ({
    bone: her.model.getObjectByName(t.name.split('.')[0]),
    sample: t.createInterpolant(),
    rot: new T.Quaternion(),
  }));
  state.height = state.goal = 1;
  let weight = 0;
  her.setOverlay((dt) => {
    if (state.pawLift) raise(state.pawLift);
    weight = Math.min(1, weight + dt * 1.6);
    state.height += T.MathUtils.clamp(state.goal - state.height, -.36 * dt, .33 * dt);
    const t = T.MathUtils.lerp(1, 7.99, state.height);
    for (const { bone, sample, rot } of chain) {
      rot.fromArray(sample.evaluate(t));
      bone.quaternion.slerp(rot, weight);
    }
  });
  return () => her.setOverlay(null);
}

export function kickLeaves(c, at) {
  const rng = seededRandom('Birki');
  const chips = new T.InstancedMesh(new T.SphereGeometry(1, 6, 3), mat(0xfbce39), 24);
  const dot = new T.Object3D();
  const leaves = row(24, () => [rng() * 2 - 1, rng() * 2 - 1, rng() * 1.7]);
  c.animate(
    clip(c.world, chips, 2.83, (a, t) => {
      leaves.forEach(([x, z, d], i) => {
        dot.position.copy(at);
        dot.position.x += x * a + sin(a * 4 + i) * .3;
        dot.position.z += z * a;
        dot.position.y += d * a - a * a * .93;
        dot.rotation.set(a * 4 + i, a * 1.7, i);
        dot.scale.setScalar(.102 * (1 - t * t));
        dot.scale.y *= .44;
        dot.updateMatrix();
        chips.setMatrixAt(i, dot.matrix);
      });
      chips.instanceMatrix.needsUpdate = true;
    }),
    'valley-leaves',
  );
  sparkleBurst(c.world, at, { count: 9, spread: .82, size: .2, colour: '#feda54' });
}
