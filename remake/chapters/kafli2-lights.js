// The last print, the five bright ribs and the second star share the same gold.
import * as T from 'three';
import { POINTS, onBone } from './kafli1.js';
import { firstStar, createFirstStar } from './kafli1-star.js';
import { critter, wave, wet } from './kafli2-swim.js';
import { printModel } from '../world/critters/critters.js';
import { clip } from './kafli1-visitors.js';
import { sparkleTrail, sparkleBurst } from '../world/props/sparkles.js';

const V = T.Vector3, { smoothstep, clamp } = T.MathUtils;
const gold = 0xffe994;
const basic = (color, opacity = 1) => new T.MeshBasicMaterial({
  color, fog: false, toneMapped: false, transparent: true, opacity, depthWrite: false,
});
const batch = (geometry, color, count) => {
  const mesh = new T.InstancedMesh(geometry, basic(color), count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
};
/** What the gold trail, her sail's lights and the water star make on the spot, for the chapter's stand-ins (engine/stand-ins.js). */
export function lightKinds(world) {
  const skin = sailSkin(world.actors.get('uggedla'));
  return [
    [basic(gold)], [basic(gold), { crowd: true }], [basic(gold), { crowd: true, tinted: true }],
    hornGuest(world, { value: new T.Vector2(0, 1) }), [sailLights(skin.material), { skin }],
  ];
}
const dot = new T.Object3D();
function place(mesh, i, p, x, y = x, z = x) {
  dot.position.copy(p);
  dot.scale.set(x, y, z);
  dot.updateMatrix();
  mesh.setMatrixAt(i, dot.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

export function goldTrail(c) {
  const { world, prints, s, reduced } = c;
  const points = prints.targets.map(t => t.point.clone().add(new V(0, 0.083, 0)));
  const route = new T.CatmullRomCurve3(points);
  const trail = new T.Group();
  trail.name = 'Sporin tíu';
  const lines = [0.043, 0.124].map((r, i) => {
    const mesh = new T.Mesh(new T.TubeGeometry(route, 108, r, 6), basic(i ? 0xffbc47 : 0xfff0ac, i ? 0.26 : 1));
    mesh.renderOrder = 7 + i;
    trail.add(mesh);
    return mesh;
  });
  const marks = batch(new T.RingGeometry(0.94, 1, 40).rotateX(-Math.PI / 2), gold, 20);
  const stars = batch(new T.OctahedronGeometry(1), 0xfff9c4, 90);
  trail.add(marks, stars);
  const p = new V();
  c.animate(clip(world, trail, 4.24, (age, t) => {
    const head = reduced ? 1 : smoothstep(age, 0, 1.77);
    const fading = 1 - smoothstep(t, 0.81, 1);
    lines.forEach((line, i) => {
      line.geometry.setDrawRange(0, Math.round(108 * head) * 36);
      line.material.opacity = fading * (i ? 0.26 : 1);
    });
    marks.material.opacity = stars.material.opacity = fading;
    points.forEach((pos, j) => {
      const k = reduced ? 1 : smoothstep(head * 9 + 1 - j, 0, 0.92);
      for (let i = 0; i < 2; i++) {
        const r = (0.65 + 0.155 * i) * k;
        place(marks, j * 2 + i, pos, 1.23 * r, 1, r);
      }
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + j * 1.21;
        p.set(0.62 * Math.cos(a), 0.38 + 0.25 * Math.sin(i * 5 + j + (reduced ? 0 : age * 3)), 0.52 * Math.sin(a)).add(pos);
        const r = (i % 4 ? 0.036 : 0.065) * k;
        place(stars, j * 9 + i, p, r, r * 2.1, r);
      }
    });
  }));
  for (let i = 0; i < 5; i++) s.after(i * 0.277, () => s.sfx('pearl', { index: i, pan: (i - 2) * 0.26 }));
  s.after(1.65, () => {
    s.sfx('journal');
    for (const actor of [c.egill, c.mosi]) {
      actor.raw.blink();
      sparkleBurst(world, actor.raw.headPosition(new V()), { count: reduced ? 4 : 28, size: 0.49, spread: 1.6, colour: '#ffea87' });
    }
  });
}

const hornGuest = (world, flight) => printModel(world, 'dragonfly', flight) ?? critter('dragonfly', 2.12);
export function dragonfly(c) {
  const { s, world, reduced } = c;
  const flight = { value: new T.Vector2(0, 1) };
  const bug = hornGuest(world, flight);
  bug.name = 'Horn dragonfly';
  const original = c.printCritters?.group.getObjectByName('Critter print-dragonfly')?.children[0];
  const start = original?.getWorldPosition(new V()) ?? c.prints.targets[2].point.clone().add(new V(0,.48,0));
  if (original) original.visible = false;
  const end = onBone(c.mosi.raw, ...POINTS.mosiHorn);
  const aim = new V();
  let launch = -10;
  c.animate(clip(world, bug, 8.3, (age, k) => {
    const t = smoothstep(age, 0.24, 1.92);
    end(aim);
    bug.position.lerpVectors(start, aim, t);
    const jump = smoothstep(s.time - launch, 0, 1.33);
    const flying = 4 * (jump * (1 - jump) + t * (1 - t)) + smoothstep(k, 0.74, 1);
    bug.position.y += .011 + flying * (reduced ? .12 : .94) + smoothstep(k, .84, 1);
    bug.position.x += flying * Math.cos(age * 5) * 0.33;
    bug.rotation.y = -0.75 + flying * 1.63;
    c.wingLift = .84 * smoothstep(age, 0, 1.45) * (1-smoothstep(k, .69, .99));
    flight.value.x = (reduced ? .06 : .11 + .52*clamp(flying, 0, 1)) * Math.sin(age*61);
    bug.morphTargetInfluences[0] = .08 + .87*clamp(flying, 0, 1);
    bug.scale.setScalar(2.12 * (1 - smoothstep(k, 0.9, 1)));
  }), 'dragonfly');
  const off = s.onTap('wing', () => {
    if (s.time - launch < 0.75) return;
    launch = s.time;
    s.sfx('dragonfly');
    c.discover?.('wing', bug.position);
  });
  s.after(0, function* () {
    // Let the first splash settle so that a double tap does not find it by accident.
    try {
      yield s.wait(0.65);
      s.target('wing', { point: bug.position, radius: 0.38 });
      yield s.wait(7.41);
    } finally { c.wingLift = 0; off(); s.target('wing', null); }
  });
}

/** Her skin: the most detailed of her meshes. */
function sailSkin(actor) {
  let skin;
  actor.model.traverse(o => { if (o.isSkinnedMesh && (!skin || skin.geometry.attributes.position.count < o.geometry.attributes.position.count)) skin = o; });
  return skin;
}

// Work in the skin's bind coordinates: the bands remain on the sail through the lunge, turn and shiver.
/** Her skin's material with the lights in her sail: how many `bands` are lit, where the sweep is (`play`; -1: none) and the clock `t`. */
function sailLights(original, { bands = { value: 0 }, play = { value: -1 }, t = { value: 0 } } = {}) {
  const material = original.clone();
  material.customProgramCacheKey = () => original.customProgramCacheKey() + '-sail-lights';
  material.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile.call(material, shader, renderer);
    Object.assign(shader.uniforms, { uFishCount: bands, uSweep: play, uDinoTime: t });
    shader.vertexShader = 'varying vec3 vSail;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSail = position;');
    shader.fragmentShader = 'varying vec3 vSail; uniform float uFishCount, uSweep, uDinoTime;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      if (vSail.y > 4.96 && abs(vSail.z) < .56 && vSail.x < 2.45 && vSail.x > -4.5) {
        float d = (1.36 - vSail.x - .14*(vSail.y-6.1)) / .8;
        float rib = floor(d+.5);
        float beam = 1.-smoothstep(.012,.19,abs(d-rib));
        float lit = step(0.,rib)*step(rib+.5,uFishCount);
        float mask = smoothstep(4.96,5.48,vSail.y);
        float glimmer = smoothstep(.5,.8,sin(vSail.y*5. - uDinoTime*4. + rib));
        outgoingLight += vec3(1.,.61,.12) * mask * lit * (.13 + beam * (1.43+.58*glimmer));
        if (uSweep >= 0.) outgoingLight += mask * (1. - smoothstep(.07,1.3,abs(d-uSweep))) * mix(vec3(1.,.64,.1),vec3(.11,.83,1.),.5+.5*cos(d));
      }
      #include <opaque_fragment>`);
  };
  return material;
}

// The flight destination is a vertex of the corresponding band on the side facing the child.
export function lightSail(c) {
  const { world, s } = c, skin = sailSkin(c.uggedla.raw), original = skin.material;
  const v = skin.geometry.attributes.position;
  const hits = Array.from({ length: 5 }, (_, i) => {
    const x = 1.36 - 0.8 * i;
    let best = Infinity, at = 0;
    for (let j = 0; j < v.count; j++) {
      const d = (v.getX(j) - x) ** 2 + (v.getY(j) - 6.09) ** 2 + (v.getZ(j) + 0.16) ** 2;
      if (d < best) { best = d; at = j; }
    }
    return out => skin.getVertexPosition(at, out).applyMatrix4(skin.matrixWorld);
  });
  const bands = { value: 0 }, play = { value: -1 }, t = { value: 0 };
  const material = skin.material = sailLights(original, { bands, play, t });
  let last = -Infinity, ended = false;
  const waveAt = new V();
  const ticker = c.animate({
    duration: Infinity, step(age) {
      t.value = c.reduced ? 0 : age;
      const elapsed = s.time - last;
      play.value = elapsed < 1.06 ? elapsed * 8 : -1;
    },
    end() { ended = true; skin.material = original; material.dispose(); },
  }, 'sail');
  return {
    hits,
    get count() { return bands.value; },
    clear() { bands.value = 0; },
    pulse() { last = s.time; },
    bubbles(point, final) {
      wave(c, point, final ? 1.18 : 0.78);
      world.forest?.water?.bubblesAt?.([point.x, 0, point.z]);
      s.sfx('pearl', { index: final ? 4 : 0, pan: 0.4 * waveAt.copy(point).project(world.camera).x });
      const bubbles = batch(new T.SphereGeometry(1, 7, 5), 0xc3f7ff, 8);
      bubbles.material.opacity = 0.67;
      c.animate(clip(world, bubbles, 0.66, (_, k) => {
        for (let i = 0; i < 8; i++) {
          const u = (k + i * 0.15) % 1;
          const p = waveAt.set(Math.cos(i * 4) * .23, .42 * u, Math.sin(i * 4) * .21).add(point);
          place(bubbles, i, p, Math.sin(u * Math.PI) * .072);
        }
      }), 'bubbles');
    },
    launch(point, final) {
      wet(c, point, final ? 1.59 : 1.11, 'catch');
      if (final) s.sfx('whooshIn');
    },
    light(i, from) {
      const begin = from.clone(), dest = new V();
      const mote = new T.Mesh(new T.SphereGeometry(0.14, 12, 9), basic(gold));
      mote.renderOrder = 12;
      c.animate(clip(world, mote, 0.64, (age, k) => {
        hits[i](dest);
        mote.position.lerpVectors(begin, dest, k);
        mote.position.y += 1.19 * Math.sin(k * Math.PI);
        mote.material.opacity = c.reduced ? 0 : 1;
      }));
      if (!c.reduced) sparkleTrail(world, () => mote.position, { size: 0.31, count: 21, duration: 0.64, colour: '#ffda54', seed: 'sail ' + i });
      s.after(0.6, () => {
        if (ended) return;
        bands.value = i + 1;
        s.sfx('pearl', { index: i });
        sparkleBurst(world, hits[i](dest), { count: c.reduced ? 3 : 18, spread: 0.47, size: 0.24, colour: '#ffec9c' });
      });
    },
    stop: () => ticker.cancel(),
  };
}

export function waterStar(c) {
  const { world, reduced } = c, camera = world.camera;
  const star = firstStar(c);
  return {
    ...star,
    radius: 1.64,
    create({ from }) {
      const gem = createFirstStar({ from, camera, reduced, water: true });
      gem.object.name = 'Vatnsstjarnan';
      const root = new T.Group();
      const sparks = batch(new T.SphereGeometry(1, 7, 5), gold, 165);
      const mist = batch(new T.SphereGeometry(1, 6, 4), 0x74eaff, 165);
      mist.material.opacity = 0.21;
      mist.material.blending = T.AdditiveBlending;
      mist.renderOrder = 8;
      root.add(sparks, mist, gem.object);
      const p = new V();
      const local = (x, y, z) => new V(x, y, z).applyQuaternion(camera.quaternion).add(from);
      const streams = Array.from({ length: 5 }, (_, i) => {
        const x = i - 2;
        const path = new T.CatmullRomCurve3([
          local(x * 1.4, -3.27 + Math.abs(x) * 0.3, 3.55),
          local(x * 1.26, -1.5, 2.18), local(x * 1.06, -0.65 + .28 * Math.abs(x), 1.62),
          local(x * 1.13, 0.16 + 0.55 * Math.abs(x), 0.62), local(x * 0.46, 1.78, 0.01),
        ]);
        const beam = new T.Mesh(new T.TubeGeometry(path, 36, 0.031, 5), basic(0xa6f6ff, .43));
        beam.renderOrder = 7;
        root.add(beam);
        const tint = new T.Color(i % 2 ? 0xbfffff : 0xfff3bb);
        for (let j = 0; j <= 32; j++) sparks.setColorAt(i * 33 + j, tint);
        return { path, beam };
      });
      return {
        object: root, point: gem.point,
        at(age) {
          const join = reduced ? 1 : smoothstep(age, .48, 1.17);
          gem.at(reduced ? 1.62 : Math.max(0, (age - .39) * 1.72));
          gem.object.position.y = from.y + 2.12 * smoothstep(age, 0, 1.08);
          gem.object.scale.multiplyScalar(1.41 * (0.1 + 0.9 * join));
          streams.forEach(({ path, beam }, i) => {
            const head = reduced ? 1 : clamp((age - i * .067) / .99, 0, 1);
            const tail = reduced ? 0 : smoothstep(age, 1.79, 3.06);
            const first = Math.floor(36 * tail) * 30;
            beam.geometry.setDrawRange(first, Math.max(0, Math.floor(36 * head) * 30 - first));
            for (let j = 0; j <= 32; j++) {
              const u = j / 32;
              const a = i * 33 + j;
              const pulse = reduced ? .42 : Math.sin(i * 11 + j * 5.57 - age * 8);
              const pearl = Math.abs(u - head) < 0.022 || Math.abs(u - .63 - .07 * Math.sin(reduced ? 0 : age * 4)) < .023;
              const r = u > head || u < tail || tail >= 1 ? 0 : pearl ? .117 : .027 + .018 * pulse;
              path.getPoint(u, p);
              p.x += 0.075 * Math.sin(i * 19 + j * 26);
              p.y += .085 * Math.cos(i * 3.6 + j * 14.2);
              place(sparks, a, p, r, r * (pearl ? 1.47 : 1), r);
              place(mist, a, p, r * 2.2);
            }
          });
        },
        dispose() {
          root.remove(gem.object);
          gem.dispose();
          root.children.forEach(o => { o.dispose?.(); o.geometry.dispose(); o.material.dispose(); });
        },
      };
    },
    collect(point) {
      star.collect(point);
      const pool = c.uggedla.raw.headPosition(new V());
      pool.x -= 2.5;
      wave(c, pool, 2.48);
      if (reduced) return;
      for (const [i, colour] of ['#ffb438', '#fc6c89', '#85d8ff', '#63ffcb'].entries()) {
        const centre = point.clone().add(new V((i - 1.5) * 0.66, -0.38, 0));
        sparkleBurst(world, centre, { size: 0.31, colour, count: 12, spread: 1.49, seed: 'sky ' + i });
      }
    },
  };
}
