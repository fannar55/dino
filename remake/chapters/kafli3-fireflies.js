// The last passenger is a model, with the other lights in one instanced draw.
// Positions on the water, along the neck and on the star are all in world metres.
import * as T from 'three';
import { seededRandom } from '../engine/random.js';
import { attach } from './kafli3-land.js';
import { storyGeometry } from '../world/story-models.js';

const V = T.Vector3, TAU = 2 * Math.PI;
const { sin, cos } = Math, { smoothstep: s, lerp } = T.MathUtils;

// Two soft flashes, repeated by the family after a short pause. Use the
// chapter clock so a pause, a seek and the reduced-motion mode stay in sync.
export function callOfLight(age, reduced = false) {
  const beat = t => s(t,0,.16)*(1-s(t,.18,.43));
  return reduced ? .48*s(age,0,.36)*(1-s(age,.59,1.05)) : beat(age)+beat(age-.56);
}

function lantern(world) {
  const geo = storyGeometry(world, 'ljosfluga');
  if (!geo) return null;
  const map = world.storyModels.ljosfluga.material.map;
  const mat = new T.MeshStandardMaterial({ map, roughness: .68, emissive: 0xffffff,
    emissiveMap: map, emissiveIntensity: .23, transparent: true, depthWrite: true });
  const glow = { value: 0 };
  mat.customProgramCacheKey = () => 'ljosfluga';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uLantern = glow;
    shader.vertexShader = 'attribute float aWing; varying vec2 vFirefly;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      vFirefly = vec2(1.0-smoothstep(-.102,-.062,position.x), abs(aWing));`);
    shader.fragmentShader = 'uniform float uLantern; varying vec2 vFirefly;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      diffuseColor.a *= 1.0 - .18*vFirefly.y;
      totalEmissiveRadiance += vec3(1.,.61,.045)*vFirefly.x*(1.-vFirefly.y)*uLantern
                            + vec3(.14,.28,.32)*vFirefly.y;`);
  };
  const model = new T.Mesh(geo, mat);
  model.name = 'Minnsta ljósið';
  model.renderOrder = 9;
  // Follow an actual point of the heavy wing through its shape keys.
  const { position, aWing } = geo.attributes;
  let best = Infinity, at = 0;
  const tmp = new V(), target = new V(-.06,.171,.128);
  for (let i=0; i<position.count; i++) {
    if (aWing.getX(i)<.6) continue;
    const dist = tmp.fromBufferAttribute(position,i).distanceToSquared(target);
    if (dist<best) { best=dist; at=i; }
  }
  return { model, glow, at };
}

const shell = (color, glow) => (glow ? new T.MeshBasicMaterial({ color, toneMapped: false }) : new T.MeshStandardMaterial({ color }));

/** The last firefly and all the lights, and the banks of mist: the chapter's stand-ins (engine/stand-ins.js). */
export function fireflyKinds(world) {
  const lights = new T.Group();
  halo(lights, 1);
  halo(lights, 1, true);
  return [[shell(0xffffff)], [shell(0xffffff, true)], lights, lantern(world)?.model];
}

export function makeFirefly(c, parent = null) {
  const life = attach(c, 'Ljósfluga'), bug = life.root;
  if (parent) parent.add(bug);
  const ball = (x, y, z, rx, ry, rz, color, glow = false) => {
    const mesh = new T.Mesh(new T.SphereGeometry(1, 12, 8), shell(color, glow));
    mesh.scale.set(rx, ry, rz);
    mesh.position.set(x, y, z);
    bug.add(mesh);
    return mesh;
  };
  const hero = lantern(c.world);
  const bulb = hero ? new T.Object3D() : ball(-.073, 0, 0, .112, .105, .108, 0xfff69c, true);
  if (hero) {
    bug.add(hero.model, bulb);
    bulb.position.set(-.139,-.008,0);
  } else ball(.057, .066, 0, .115, .1, .104, 0x94461c);
  const wings = [];
  if (!hero) for (const d of [-1, 1]) {
    ball(.147, .093, d * .052, .033, .039, .03, 0xfff2d3, true);
    ball(.162, .094, d * .056, .026, .032, .024, 0x252044);
    ball(.183, .106, d * .063, .009, .009, .009, 0xffffff, true);
    const wing = ball(-.04, .17, d * .109, .068, .168, .053, 0xbbefff, true);
    wing.rotation.order = 'ZXY';
    wing.rotation.z = .54;
    wings.push(wing);
    ball(.097, .168, .061 * d, .014, .078, .012, 0x8c471b).rotation.z = -.42;
  }
  const drop = ball(0,0,0,.023,.029,.023,0x70c7fc);
  drop.material.roughness = .12;
  drop.material.emissive.setHex(0x244981);
  const sparkle = ball(0,0,0,.008,.008,.008,0xffffff,true);
  drop.renderOrder = sparkle.renderOrder = 10;
  const lamp = c.lamps.borrow(0xffb636, 1.08, bulb);
  const dots = halo(bug, 1);
  const nose = c.thorsedla.raw.model.getObjectByName('Head');
  const data = { ...life, dispose() { lamp.giveBack(); life.dispose(); }, mode: 'nose', weight: 1, wings: false, free: new V(), from: new V(), face: new V(),
    signal: -100, sunlight: Infinity, fade: 1, greeting: false };
  let t = 0, greeting = 0, tilt = 0;
  life.run((dt) => {
    t += dt;
    const pulse = .5 + .5*cos(t*4.2);
    const flash = callOfLight(c.s.time-data.signal, c.reduced);
    const dry = c.s.time-data.sunlight;
    const roll = data.wings ? 1 : s(dry,.37,1.46);
    const tryWing = a => a < 0 || a > .64 ? 0 : sin(Math.PI*a/.64)**2;
    const flap = data.wings ? (c.reduced ? .27+.14*sin(t*7) : .5+sin(t*33)*.46) : .058+.045*sin(t*3);
    const left = flap + .71*tryWing(dry-1.42);
    const right = flap + .49*(1-roll) + .71*tryWing(dry-2.04);
    if (hero) {
      const { model, glow, at } = hero;
      model.morphTargetInfluences[model.morphTargetDictionary.left] = left;
      model.morphTargetInfluences[model.morphTargetDictionary.right] = right;
      glow.value = .58+.25*pulse+flash*1.13;
      if (roll < 1) model.getVertexPosition(at,drop.position);
    }
    wings.forEach((m, i) => {
      const a = .45 + (i ? right : left);
      m.rotation.x = i ? a : -a;
      m.position.y = .115 + .1 * cos(a);
      m.position.z = (i ? 1 : -1) * (.068 + .096 * sin(a));
      if (i && roll < 1) {
        m.updateMatrix();
        drop.position.set(.56, .46, .17).applyMatrix4(m.matrix);
      }
    });
    drop.visible = sparkle.visible = roll < 1;
    if (drop.visible) {
      drop.position.x -= .036*roll;
      drop.position.y -= .051*roll+.29*roll**4;
      drop.position.z += .017+.072*roll;
      sparkle.position.copy(drop.position);
      sparkle.position.y += .013;
      sparkle.position.z += .021;
    }
    bulb.scale.setScalar(.102 + .014 * pulse);
    const hidden = data.mode === 'waiting' && bug.scale.x < .47;
    lamp.intensity = (hidden ? .0003+.033*flash : .06+.046*pulse+.17*flash)*data.fade;
    dots.put(0, bulb.position, .089+.009*pulse+.058*flash, (.36+.72*flash)*data.fade);
    dots.flush();
    // Turn towards Egill as she lands. The snout slopes down in this pose,
    // so sit a little further back until Þórseðla raises his head.
    if (data.mode === 'board') greeting = s(data.weight, .52, .98);
    else if (!data.greeting) greeting = Math.max(0, greeting - dt*1.35);
    tilt = c.scene === 5 ? 1 : Math.max(0, tilt - dt*1.35);
    const p = nose.localToWorld(data.face.set(.97-.11*tilt, .67-.063*tilt, .22+.1*tilt-.18*greeting));
    if (data.mode === 'nose') bug.position.copy(p);
    if (data.mode === 'board') bug.position.lerpVectors(data.from, p, data.weight).y += sin(data.weight * Math.PI) * .83;
    if (data.mode === 'fly') bug.position.lerpVectors(p, data.free, data.weight);
    if (data.mode === 'fly' || data.mode === 'nose') bug.position.y += .023 * sin(3.2 * t);
    if (data.mode === 'star') {
      bug.position.copy(data.free);
      bug.scale.setScalar(data.fade*1.38);
      bug.visible = data.fade > .001;
    }
    bug.rotation.y = (data.mode === 'waiting' ? -1.02 : -.68+1.61*greeting) + .18 * sin(.77 * t);
  });
  return data;
}

// Camera-facing instanced quads. No texture fetches or postprocessing passes.
function halo(parent, count, haze = false) {
  const geo = new T.PlaneGeometry(1, 1);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: haze ? T.NormalBlending : T.AdditiveBlending,
    vertexShader: `
      varying vec2 uv0;
      varying float strength;
      void main(){
        vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*p;
        strength=instanceMatrix[2].z;
        uv0=uv*2.-1.;
      }`,
    fragmentShader: haze
      ? `
      varying vec2 uv0;
      varying float strength;
      void main(){
        float q=max(0.,1.-dot(uv0,uv0));
        gl_FragColor=vec4(.69,.85,.925,min(.96,q*q*q*strength));
      }`
      : `
      varying vec2 uv0;
      varying float strength;
      void main(){
        float q=dot(uv0,uv0);
        float core=1.-smoothstep(.007,.026,q);
        float glow=exp(-q*6.)*.29+exp(-q*24.)*.37;
        gl_FragColor=vec4(mix(vec3(1.,.47,.085),vec3(1.,.92,.52),core),strength*(core+glow));
      }`,
  });
  const mesh = new T.InstancedMesh(geo, material, count);
  mesh.name = haze ? 'Þokubakkar' : 'Ljósflugurnar';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = haze ? 4 : 9;
  parent.add(mesh);
  const m = new T.Matrix4();
  return {
    mesh,
    put(i, p, r, light, height = 1) {
      m.makeScale(r * 13, r * 13 * height, light);
      mesh.setMatrixAt(i, m.setPosition(p));
    },
    flush() {
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function mist(c, parent) {
  const r = seededRandom('Dagsbirta'), p = new V();
  const banks = Array.from({ length: 74 }, () => ({
    x: r() * 115 - 55,
    y: r() * 2.9 + 1.23,
    z: -8 - r() * 17,
    alpha: .31 + r() * .26,
    w: 1.75 + r() * 1.41,
    aspect: .21 + r() * .15,
    drift: r() + .3,
  }));
  // Most of the mist stays behind the actors, just a few thin wisps cross the foreground.
  for (let i = 0; i < 42; i++) {
    banks.push({
      x: 12 + r() * 34,
      y: 1 + r() * 4.25,
      z: -5 - r() * 10,
      alpha: .63 + r() * .24,
      w: 2.27 + r() * .88,
      aspect: .21 + r() * .17,
      drift: .38 + r() * .55,
    });
  }
  for (let i = 0; i < 9; i++) {
    banks.push({
      x: 18 + r() * 20,
      y: .9 + r() * 2.2,
      z: 4 + r() * 2,
      alpha: .19 + r() * .11,
      w: .96 + r() * .55,
      aspect: .17 + r() * .11,
      drift: .4 + r() * .6,
    });
  }
  const f = halo(parent.root, banks.length, true);
  const state = { thick: .52 };
  parent.run(() => {
    const t = c.reduced ? 0 : c.s.time * .11;
    banks.forEach(({ x, y, z, alpha, w, aspect, drift }, i) => {
      p.set(x + sin(i + drift * t) * 1.6, y + .23 * sin(i + t), z);
      f.put(i, p, w, alpha * state.thick, aspect);
    });
    f.flush();
  });
  return state;
}

function starPoint(i, n, r, p) {
  const h = i / n * 10, j = Math.floor(h), k = h - j;
  const a = j * Math.PI / 5, b = a + Math.PI / 5;
  const ra = r * (j % 2 ? .46 : 1), rb = r * (j % 2 ? 1 : .46);
  return p.set(lerp(sin(a) * ra, sin(b) * rb, k), lerp(cos(a) * ra, cos(b) * rb, k), 0);
}

export function makeFlock(c, life) {
  const { s: scene, world } = c, reduced = c.reduced;
  const n = reduced ? 92 : 188, r = seededRandom('Í leit að ljósinu');
  const dots = halo(life.root, n);
  const her = c.thorsedla.raw;
  const points = ['Neck', 'Neck2', 'Neck3', 'Neck4', 'Neck5', 'Head'].map((name) => her.model.getObjectByName(name));
  const path = points.map(() => new V());
  const swarm = Array.from({ length: n }, (_, i) => ({
    i,
    u: i / (n - 1),
    a: r() * TAU,
    beam: r() * .48 + .63,
    q: r() - .5,
    band: Math.floor(i * 3 / n),
  }));
  const state = {
    mode: 'off',
    join: 0,
    signal: -100,
    form: 0,
    center: new V(33.46, 10.54, 1.56),
    fade: 1,
    reflection: [1, 1, 1],
    refPoints: [new V(30.42, .09, 3.8), new V(32.4, .09, 1.34), new V(36.32, .09, 4.82)],
  };
  const from = new V(), p = new V(), q = new V(), dest = new V();
  const water = world.forest.water.level;
  const ranges = [0, 0, 0];
  life.run(() => {
    const approaching = state.mode === 'off' && c.trek.place === 'branch' && her.root.position.x >= 9;
    dots.mesh.visible = state.mode !== 'off' || approaching;
    if (!dots.mesh.visible) return;
    const t = reduced ? 0 : scene.time, wave = t * .74;
    const pulse = 1 + .028 * sin(t * 3.5);
    const reply = callOfLight(scene.time-state.signal, reduced);
    points.forEach((joint, i) => joint.getWorldPosition(path[i]));
    for (const { i, u, a, beam, q: z, band } of swarm) {
      if (state.mode === 'lake' || approaching) {
        const k = state.reflection[band], ring = a + .21 * t;
        ranges[band] = 1 - k;
        p.copy(state.refPoints[band]);
        p.x += cos(ring) * (.87 + z * .75 + ranges[band] * 1.7);
        p.z += sin(ring) * (.68 + z * .65 + ranges[band] * 1.4);
        p.y = water + .061 + .029 * sin(a * 22 + t * 3);
        dots.put(i, p, (approaching ? .075 : .046) * beam * (.85 + .22 * sin(t * 4 + a) + .66*reply), k*(1+.87*reply));
        continue;
      }
      const run = wave * .48 + a;
      from.set(28 + cos(run) * 7 + z * 2, 9.37 + sin(2 * run) * .63 + sin(run * 3) * .48 + z, -4.7 + sin(a) * 1.92);
      const f = u * 4.99, lo = Math.floor(f), spiral = u * 14.3 + wave;
      q.lerpVectors(path[lo], path[lo + 1], f - lo);
      const radius = 1.77 - .78 * u;
      q.x += cos(spiral) * radius;
      q.z += sin(spiral) * radius + .14;
      q.y += z * .54 + (.82 + sin(a + t) * .36) * u;
      const arrive = s(state.join, .26 * (1 - u), .69 + .3 * (1 - u));
      p.lerpVectors(from, q, arrive);
      p.y += sin(arrive * Math.PI) * 1.27;
      const make = s(state.form, u * .26, .73 + u * .27);
      if (make > 0) {
        starPoint(i, n, (1.55 + .23 * z) * pulse * (.35 + .65 * state.fade), dest).applyQuaternion(world.camera.quaternion).add(
          state.center,
        );
        dest.z += z * .66;
        p.lerp(dest, make);
      }
      // Leave the very top of the last point for our passenger.
      const gap = Math.min(u,1-u) < .024 ? 1-s(state.form,.42,.71) : 1;
      dots.put(i, p, (.061 + .018 * cos(4 * t + 29 * a)) * beam * (1 - .4 * make + .36*reply), state.fade*gap*(1+reply));
    }
    dots.flush();
  });
  return state;
}
