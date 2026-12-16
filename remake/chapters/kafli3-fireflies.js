// The last passenger is a model, with the other lights in one instanced draw.
// Positions on the water, along the neck and on the star are all in world metres.
import * as T from 'three';
import { seededRandom } from '../engine/random.js';
import { attach } from './kafli3-land.js';

const V = T.Vector3, TAU = 2 * Math.PI;
const { sin, cos } = Math, { smoothstep: s, lerp } = T.MathUtils;

export function makeFirefly(c, parent = null) {
  const life = attach(c, 'Ljósfluga'), bug = life.root;
  if (parent) parent.add(bug);
  const ball = (x, y, z, rx, ry, rz, color, glow = false) => {
    const material = glow ? new T.MeshBasicMaterial({ color, toneMapped: false }) : new T.MeshStandardMaterial({ color });
    const mesh = new T.Mesh(new T.SphereGeometry(1, 12, 8), material);
    mesh.scale.set(rx, ry, rz);
    mesh.position.set(x, y, z);
    bug.add(mesh);
    return mesh;
  };
  const bulb = ball(-.073, 0, 0, .112, .105, .108, 0xfff69c, true);
  ball(.057, .066, 0, .115, .1, .104, 0x94461c);
  const wings = [], dew = [];
  for (const d of [-1, 1]) {
    ball(.147, .093, d * .052, .033, .039, .03, 0xfff2d3, true);
    ball(.162, .094, d * .056, .026, .032, .024, 0x252044);
    ball(.183, .106, d * .063, .009, .009, .009, 0xffffff, true);
    const wing = ball(-.04, .17, d * .109, .068, .168, .053, 0xbbefff, true);
    wing.rotation.order = 'ZXY';
    wing.rotation.z = .54;
    wings.push(wing);
    const drop = ball(0, 0, 0, .019, .019, .019, 0x5abced, true);
    const sparkle = ball(0, 0, 0, .006, .006, .006, 0xffffff, true);
    dew.push({ drop, sparkle });
    ball(.097, .168, .061 * d, .014, .078, .012, 0x8c471b).rotation.z = -.42;
  }
  const lamp = new T.PointLight(0xffb636, 1.35, 2.4);
  lamp.position.set(-.05, .05, 0);
  bug.add(lamp);
  const dots = halo(bug, 1);
  const nose = c.thorsedla.raw.model.getObjectByName('Head');
  const data = { ...life, mode: 'nose', weight: 1, wings: false, free: new V(), from: new V(), face: new V() };
  let t = 0;
  life.run((dt) => {
    t += dt;
    const pulse = .5 + .5 * cos(t * 6.5);
    const flap = data.wings ? sin(t * 39) * .55 : sin(t * 3) * .07;
    wings.forEach((m, i) => {
      const a = (data.wings ? .71 : .52) + flap;
      m.rotation.x = i ? a : -a;
      m.position.y = .115 + .1 * cos(a);
      m.position.z = (i ? 1 : -1) * (.068 + .096 * sin(a));
      const { drop, sparkle } = dew[i];
      drop.visible = sparkle.visible = !data.wings;
      if (drop.visible) {
        m.updateMatrix();
        drop.position.set(.56, .46, .17).applyMatrix4(m.matrix);
        sparkle.position.copy(drop.position);
        sparkle.position.y += .009;
        sparkle.position.z += .013;
      }
    });
    bulb.scale.setScalar(.102 + .014 * pulse);
    lamp.intensity = .9 + .65 * pulse;
    dots.put(0, bulb.position, .155 + .028 * pulse, 1);
    dots.flush();
    const p = nose.localToWorld(data.face.set(.97, .67, .22));
    if (data.mode === 'nose') bug.position.copy(p);
    if (data.mode === 'board') bug.position.lerpVectors(data.from, p, data.weight).y += sin(data.weight * Math.PI) * .83;
    if (data.mode === 'fly') bug.position.lerpVectors(p, data.free, data.weight);
    if (data.mode === 'fly' || data.mode === 'nose') bug.position.y += .023 * sin(3.2 * t);
    bug.rotation.y = (data.mode === 'waiting' ? -.68 : -.61) + .18 * sin(.77 * t);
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
    points.forEach((joint, i) => joint.getWorldPosition(path[i]));
    for (const { i, u, a, beam, q: z, band } of swarm) {
      if (state.mode === 'lake' || approaching) {
        const k = state.reflection[band], ring = a + .21 * t;
        ranges[band] = 1 - k;
        p.copy(state.refPoints[band]);
        p.x += cos(ring) * (.87 + z * .75 + ranges[band] * 1.7);
        p.z += sin(ring) * (.68 + z * .65 + ranges[band] * 1.4);
        p.y = water + .061 + .029 * sin(a * 22 + t * 3);
        dots.put(i, p, (approaching ? .075 : .046) * beam * (.85 + .22 * sin(t * 4 + a)), k);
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
      dots.put(i, p, (.061 + .018 * cos(4 * t + 29 * a)) * beam * (1 - .4 * make), state.fade);
    }
    dots.flush();
  });
  return state;
}
