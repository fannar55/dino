// One particle buffer for the sky, the visitors, the concert and the goodbye.
// All trajectories are analytic so a seek or a paused book freezes the show.
import * as T from 'three';
import { createLightPoints } from '../engine/show/lights.js';
import { FRIENDS } from '../engine/scene/journal-data.js';
import { goldStar } from './gold-star.js';
import { festivalSeed } from './hatid-fifa.js';
import { FRIENDS8, LENGTH, SKY } from './hatid-route.js';
import { platformRiseAt, PLATFORM, skyAnswerAt } from './hatid-stage.js';
import { returnGate } from './formali-gate.js';
import { SONG } from './hatid-song.js';
import { SUNSET } from './hatid-looks.js';
import { skyDirection } from '../engine/night-sky.js';

const { sin, cos, PI } = Math;
const tau = 2 * PI;
const clamp = (k) => Math.max(0, Math.min(1, k));
const ease = (k) => {
  k = clamp(k);
  return k * k * (3 - 2 * k);
};
const frac = (k) => k - Math.floor(k);
const gold = [1, 0.76, 0.27],
  ice = [0.39, 0.84, 1],
  white = [1, 0.96, 0.76];
const rainbow = [[1, 0.32, 0.32], [1, 0.62, 0.12], gold, [0.47, 1, 0.4], ice, [0.51, 0.51, 1], [0.9, 0.43, 1]];
const colours = Object.fromEntries(
  FRIENDS.map(({ key, colour }) => [key, new T.Color(colour).lerp(new T.Color(0xffffff), 0.18).toArray()])
);
const recollections = {
  kambedla: [3, 'plateNote'],
  uggedla: [2, 'pearl'],
  thorsedla: [1, 'littleLight'],
  flugedla: [1, 'wingSkim'],
  sloedla: [1, 'mountainVoice'],
  gramedla: [3, 'gramedlaThump'],
};
const memoryURL = (key) => new URL('../assets/ferdin/' + key + '-' + recollections[key][0] + '.webp', import.meta.url).href;

// Soft contact patches in a single draw, including the shadow cast at sunset
// when the camera is too far from the actors for detailed shadow maps.
function shadows(c) {
  const geo = new T.PlaneGeometry(1, 1).rotateX(-PI / 2);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    vertexShader: `varying vec2 v; void main() { v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 v;void main(){ gl_FragColor=vec4(.028,.012,.062,.46*pow(max(0.,1.-dot(v,v)),2.)); }`,
  });
  const mesh = new T.InstancedMesh(geo, mat, FRIENDS8.length);
  mesh.frustumCulled = false;
  mesh.name = 'Hátíð contact';
  c.world.scene.add(mesh);
  const dummy = new T.Object3D();
  return {
    update() {
      let n = 0;
      const sunset = c.scene === 'arrival';
      const stretch = sunset ? (c.sunsetAt == null ? 1 : 1 - ease((c.s.time - c.sunsetAt) / SUNSET.seconds)) : 0;
      for (const who of FRIENDS8) {
        const actor = c[who].raw;
        const { x, y, z } = actor.root.position;
        if (!actor.root.visible || Math.hypot(x, z) > 42) continue;
        const ground = c.world.heightAt(x, z);
        if (Math.abs(y - ground) > 1.1 || (c.inParty && PLATFORM.on.includes(who))) continue;
        const size = LENGTH[who],
          long = size * stretch * 0.58;
        dummy.position.set(x + 0.82 * long, ground + 0.033, z + 0.57 * long);
        dummy.rotation.y = (-(stretch ? 35 : actor.heading) * PI) / 180;
        dummy.scale.set(size * 0.81 + long * 3, 1, size * 0.49);
        dummy.updateMatrix();
        mesh.setMatrixAt(n++, dummy.matrix);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = n > 0;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}

function memories(c) {
  const doc = globalThis.document;
  const cards = new Map();
  let row;
  return {
    prepare() {
      if (row || !doc?.body) return;
      row = doc.createElement('div');
      row.className = 'festival-memories';
      row.setAttribute('aria-hidden', 'true');
      for (const { key, name } of FRIENDS) {
        const el = doc.createElement('img');
        el.src = memoryURL(key);
        el.alt = name;
        el.style.setProperty('--tint', colours[key].map((n) => Math.round(n * 255)).join(' '));
        cards.set(key, { el, at: null });
      }
      doc.body.append(row);
    },
    show(key) {
      const card = cards.get(key);
      if (card) {
        card.at = c.s.time;
        row.append(card.el);
      }
    },
    draw() {
      if (!row) return;
      for (const card of cards.values()) {
        if (card.at == null) continue;
        const t = c.s.time - card.at;
        const remaining = Math.min(2.65 - t, (c.linkAt ?? Infinity) + 1.6 - c.s.time);
        const k = ease(t / 0.23) * ease(remaining / 0.48);
        if (remaining <= 0) {
          card.el.remove();
          card.at = null;
          continue;
        }
        card.el.style.opacity = String(k);
        if (!c.reduced) card.el.style.transform = 'translateY(' + (1 - k) * 23 + '%) scale(' + (0.82 + 0.18 * k) + ')';
      }
    },
    dispose() {
      row?.remove();
      cards.clear();
    },
  };
}

export function festivalLights(c) {
  const { s, world, reduced } = c;
  if (world.chapter?.id === 'ferdin') return { dispose() {} };
  const lights = createLightPoints(world, { capacity: 1150, name: 'Hátíð stardust' });
  const shade = shadows(c),
    album = memories(c);
  const face = new T.PointLight(0xffdcaa, 0, 7, 1.6);
  face.name = 'Hátíð footlight';
  world.scene.add(face);
  const gate = world.chapter?.id === 'hatid' ? returnGate(world.scene, reduced) : null;
  // The drawing can change while the chapter is paused with the book open.
  let custom = null;
  const atFace = new T.Vector3(-1.35, 0.75, -1.13);
  const sparks = reduced ? 32 : 84;
  const p = new T.Vector3(),
    q = new T.Vector3(),
    r = new T.Vector3();
  let disposed = false;
  const gems = FRIENDS.map(({ key }) => {
    const star = goldStar();
    star.name = 'Hátíð ' + key;
    star.material.side = T.DoubleSide;
    star.visible = false;
    world.scene.add(star);
    return { key, star, at: null, pos: star.position, ...SKY.stars[key] };
  }).sort((a, b) => a.azimuth - b.azimuth);

  // Match opposite pairs on the sky's two rows, then outline the opening.
  const hoop = [0, 2, 4, 5, 3, 1].map((i) => gems[i]);
  const angles = [0.18, -0.18, 0.5, -0.5, 0.82, -0.82];
  function dot(v, size, colour, level, solid = 0.23) {
    lights.add(v.x, v.y, v.z, size, ...colour, level, solid);
  }
  function fill(at, intensity, colour = 0xffd698) {
    face.position.copy(at);
    face.intensity = intensity;
    face.color.setHex(colour);
  }
  function strand(a, b, k, thick, colour, level, n = 45) {
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      if (v > k) break;
      dot(r.lerpVectors(a, b, v), thick * (1 + 0.2 * sin(v * 25 - s.time * 3)), colour, level);
    }
  }
  function swarm(at, scale, level, colour = gold, count = sparks, t = s.time) {
    for (let i = 0; i < count; i++) {
      const phase = i * 2.4 + t * (0.25 + (i % 5) * 0.07);
      const d = (0.16 + 0.93 * frac(i * 0.381)) * scale;
      const power = 0.6 + 0.4 * sin(t * 2.5 + i * 4.3);
      lights.add(
        at.x + d * cos(phase),
        at.y + scale * (0.67 * sin(i * 5.8 + t * 0.76) + 0.12 * cos(phase * 6)),
        at.z + d * sin(phase),
        scale * (0.046 + 0.065 * power),
        ...colour,
        level * power,
        0.25
      );
    }
  }
  function burst(at, t, size, colour, level = 1) {
    if (t < 0 || t >= 1) return;
    const d = size * (1 - (1 - t) ** 3);
    for (let i = 0; i < (reduced ? 14 : 36); i++) {
      const u = i * 2.4,
        v = i * 3.89;
      lights.add(
        at.x + d * cos(u) * cos(v),
        at.y + d * (sin(v) - 0.45 * t * t),
        at.z + d * sin(u) * cos(v),
        size * (0.09 + 0.12 * frac(i * 0.29)),
        ...colour,
        level * (1 - t * t),
        0.3
      );
    }
  }

  function arrivals() {
    const now = s.time;
    if (c.visitor) {
      const { who, at } = c.visitor;
      const t = now - at,
        fade = ease(t / 0.8) * ease((14 - t) / 2);
      c[who].raw.headPosition(p);
      if (who === 'flugedla' && t < 11.6) {
        // Two curling trails of cloud peel away from her wings.
        const a = c.flugedla.raw.root,
          count = reduced ? 12 : 45;
        for (let i = 0; i < count; i++)
          for (const side of [-1, 1]) {
            const u = i / count;
            q.set(-u * 15, 2 + sin(9 * u - t * 3) * u, side * (2.4 + u * 8))
              .applyQuaternion(a.quaternion)
              .add(a.position);
            dot(q, 1.9 + u * 4, white, fade * (1 - u) * 0.064, 0.35);
          }
      }
      if (who === 'kambedla') swarm(c[who].raw.centre(p), 5.1, fade, [0.81, 0.44, 1]);
      if (who === 'uggedla') {
        for (let i = 0; i < sparks; i++) {
          const u = frac(i * 0.618 + t * 0.57);
          lights.add(
            p.x + cos(i * 2.4) * (1 + u * 3),
            p.y + 7 * u * (1 - u) - 4.6 * u * u,
            p.z + sin(i * 2.4) * (1 + u * 3),
            0.35,
            ...ice,
            fade * (1 - u),
            0.5
          );
        }
        for (let j = 0; j < 7; j++)
          for (let i = 0; i < 46; i++) {
            const a = (PI * i) / 45,
              d = 5 + j * 0.16,
              x = d * cos(a);
            lights.add(
              p.x - 0.57 * x + 1.4,
              p.y - 2 + d * sin(a),
              p.z + 0.82 * x + 1,
              0.67,
              ...rainbow[6 - j],
              fade * 0.19,
              0.11
            );
          }
      }
      if (who === 'thorsedla') swarm(p, 5.8, fade);
      if (who === 'sloedla') {
        const u = now - (c.hornBeat ?? -10);
        if (u < 1) burst(p, u, 3.4, gold);
        swarm(p, 2.3, fade, colours[who], 32);
      }
    }
    if (c.hello) {
      const k = (now - c.hello.at) / 1.64;
      if (k < 1) {
        c.egill.raw.headPosition(p);
        c[c.hello.who].raw.headPosition(q);
        for (let i = 0; i < 34; i++) {
          const t = clamp(k * 1.5 - i * 0.008);
          r.lerpVectors(p, q, t);
          r.y += sin(PI * t) * 5;
          dot(r, 0.48 - i * 0.012, gold, (1 - i / 35) * ease((1 - k) * 5));
        }
        burst(q, (k - 0.65) / 0.35, 3, white);
      }
    }
    if (c.sunsetAt != null) {
      const k = (now - c.sunsetAt) / SUNSET.seconds;
      if (k >= 1) return;
      c.egill.raw.headPosition(q);
      skyDirection(SKY.sun.azimuth, 10 - ease(k) * 18, p)
        .multiplyScalar(56)
        .add(q);
      const fade = sin(PI * k);
      const u = ease((k - 0.22) / 0.29);
      r.lerpVectors(p, q, u);
      dot(r, 1.8, gold, fade * ease((0.69 - k) / 0.12));
      r.y += 0.2;
      fill(r, 2.45 * fade * ease((0.78 - k) / 0.18), 0xffb64f);
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 46; i++) {
          const a = (i + 1) / 46;
          r.lerpVectors(p, q, a);
          r.z += (j - 3) * 1.7 * a;
          r.y += a * (2 * sin(j * 5.4 + k) - 1);
          dot(r, 1.9 + a, gold, 0.12 * fade * sin(PI * a), 0.04);
        }
    }
  }

  // The six stars have crossed the lens. Hand their single warm light to
  // Egill, then let it drain into the grass after his boots touch down.
  function landing() {
    const age = s.time - c.landedAt;
    if (!c.floating && !(age >= 0 && age < 1)) return;
    const feet = c.egill.raw.root.position;
    const floor = world.heightAt(feet.x, feet.z);
    const near = 1 - ease((feet.y - floor) / 2.3);
    const glow = c.floating ? 1 : 1 - ease(age);
    p.copy(feet);
    p.y += .68;
    p.x -= .34;
    p.z += .14;
    fill(p, glow * (1.25 + 2.3 * near), 0xffd47c);
    if (reduced) return;
    const spread = c.floating ? 0 : ease(age);
    for (let i=0; i<17; i++) {
      const a = i * 2.4 + s.time * .5;
      const d = .19 + .18 * frac(i * .613) + .47 * spread;
      const y = (.09 + .24 * frac(i * .38)) * (1 - .66 * spread);
      lights.add(feet.x + d * cos(a), feet.y + y, feet.z + d * sin(a), .085, ...gold, glow * .65);
    }
  }

  function night() {
    landing();
    const now = s.time;
    if (c.front) {
      const t = now - c.front.at;
      if (t < 5)
        for (let i = 0; i < 350; i++) {
          const a = 2.15 + i * 0.006,
            d = (t + 0.15) * c.front.speed + sin(i * 5) * 1.2;
          lights.add(
            c.front.from[0] + d * cos(a),
            -3 + sin(i * 2.4),
            c.front.from[1] + d * sin(a),
            4.5,
            ...ice,
            0.75 * ease((5 - t) / 2)
          );
        }
    }
    if (!c.skyStars || c.gemsDone) return;
    album.prepare();
    album.draw();
    const flight = c.ascent ? (now - c.ascent.at) / c.ascent.duration : 0;
    const origin = c.ascent?.origin ?? world.camera.position;
    const fade = c.ascent && reduced ? 0 : 1 - ease((flight - 0.4) / 0.1);
    for (const g of gems) {
      const { star, pos, key, at } = g;
      star.visible = fade > 0 && c.skyStars.state(key).phase !== 'away';
      if (!star.visible) continue;
      const t = at == null ? -1 : now - at;
      skyDirection(g.azimuth, g.elevation, pos).multiplyScalar(36).add(origin);
      if (c.ascent && !reduced) {
        // Pull the two rows into a six-point arch that the camera flies through.
        const mid = q.copy(c.ascent.centre);
        const a = angles[gems.indexOf(g)] * PI;
        mid.x += 5 * cos(a) * 0.56 - 2.4 * sin(a) * 0.83;
        mid.z -= 5 * cos(a) * 0.83 + 2.4 * sin(a) * 0.56;
        mid.y += 4.1 * sin(a);
        pos.lerp(mid, ease(flight / 0.35));
      }
      const flash = t >= 0 && t < 1 ? sin(t * PI) : 0;
      star.quaternion.copy(world.camera.quaternion);
      star.rotateY(reduced ? 0 : 0.33 * sin(now * 1.8 + g.azimuth) + (t > 0 ? ease(t) * tau : 0));
      star.rotateZ(reduced ? 0 : 0.1 * sin(now * 1.4 + g.elevation));
      star.scale.setScalar(fade * (1.27 + 0.82 * flash + (at == null ? 0 : 0.21)));
      star.material.color.setHex(at == null ? 0xa6b3fe : 0xffffff);
      dot(pos, 5 + flash * 3, at == null ? ice : gold, fade * (0.4 + 0.55 * flash), 0.08);
      burst(pos, t / 1.15, 4.2, colours[key]);
    }
    if (c.linkAt != null && fade > 0) {
      for (let i = 0; i < 6; i++) {
        const k = ease((now - c.linkAt - i * 0.3) / 0.6);
        strand(hoop[i].pos, hoop[(i + 1) % 6].pos, k, 0.36, gold, fade * 0.78, 56);
      }
    }
    if (c.ascent)
      for (let i = 0; i < 6; i++) {
        const { key } = gems[i];
        c[key].raw.headPosition(p);
        q.copy(p);
        q.y += 29 * ease(flight * 1.6);
        strand(p, q, 1, 0.85, colours[key], 0.75 * ease((flight - 0.44) / 0.26), 60);
        swarm(p, 5, ease((flight - 0.5) / 0.2), colours[key], 34);
      }
  }

  function concert() {
    const b = c.partyBeat;
    const answer = skyAnswerAt(b, c.skyOrder);
    if (answer) {
      // The same reply reads in the still, reduced-motion view without moving the beams.
      c[answer.friend].raw.headPosition(r);
      r.y += 1.35;
      dot(r, 4.8, colours[answer.friend], answer.level * .78);
      dot(r, 1.06, white, answer.level * .88, .66);
    }
    const quiet = b >= 208 && b < 252;
    const rise = platformRiseAt(b);
    c.egill.raw.headPosition(p);
    q.copy(p).add(atFace);
    fill(q, quiet ? 4.8 : 3.25, quiet ? 0xffce80 : 0xffe3be);
    // Keep both fountains independent of the stage's 600 strings and fireflies.
    const dj = c.stage?.parts?.dj;
    const scratch = dj?.uniforms.uScratch.value ?? 0;
    if (!reduced && scratch > .035 && dj.mesh.visible) {
      const scrub = c.band?.deck?.scrub?.(b) ?? 0;
      for (let i = 0; i < 24; i++) {
        const u = frac(b * 1.82 + i * .381966), side = i % 2 ? -1 : 1;
        r.set(side * (.68 + u * (.46 + .74 * sin(i * 3.7))) + .12 * scrub,
          1.04 + u * (2.42 + .79 * cos(i * 2.4) - u * 1.85), .12 + u * (.33 + .15 * sin(i)));
        r.applyQuaternion(dj.mesh.quaternion).add(dj.mesh.position);
        dot(r, .085 + .118 * (1 - u), i % 3 ? gold : white, scratch * (1 - u), .36);
      }
    }
    if (rise > 0 && rise < 1) {
      const [x, z] = PLATFORM.centre;
      for (let i = 0; i < 250; i++) {
        const a = i * 2.4,
          u = frac(i * 0.613 + b * 0.26),
          d = Math.min(1, rise * 2) * (0.65 + u * 0.35);
        lights.add(
          x + cos(a) * d * 10,
          1 + u * rise * 12,
          z + sin(a) * d * 7,
          0.23 + u * 0.44,
          ...gold,
          sin(PI * rise) * 0.85
        );
      }
    }
    if (quiet) {
      const k = ease((b - 208) / 18);
      c.mosi.raw.headPosition(q);
      const dim = ease((252 - b) / 4);
      swarm(q, 3.5, dim, gold, sparks, b * 0.56);
      swarm(p, 3.3 - 2.24 * k, dim * k, white, sparks, b * 0.49);
      for (let i = 0; i < sparks; i++) {
        const u = frac(i * 0.381 + b * 0.085);
        r.lerpVectors(q, p, u);
        r.y += 0.56 * sin(u * PI) + 0.19 * cos(i + b * 0.52);
        r.x += 0.31 * sin(i * 3 + u * 8);
        dot(r, 0.1 + 0.11 * (1 - u), gold, dim * (0.68 + 0.31 * sin(i + b)));
      }
    }
    const solo = SONG.song.solos.find((row) => b >= row.startBeat && b < row.startBeat + row.beats);
    if (solo) {
      const { who, startBeat } = solo,
        k = b - startBeat,
        note = (k % 2) / 2;
      const actor = c[who].raw,
        colour = colours[who];
      actor.headPosition(p);
      const span = ease(k) * ease(12 - k);
      if (who === 'thorsedla') swarm(p, 5.5, span, gold, sparks, b);
      else if (who === 'gramedla') {
        q.copy(actor.root.position);
        q.y += 0.32;
        for (let i = 0; i < 85; i++) {
          const a = (tau * i) / 85;
          lights.add(
            q.x + note * 9 * cos(a),
            q.y + 0.55 * sin(PI * note),
            q.z + note * 9 * sin(a),
            0.72,
            ...gold,
            span * (1 - note)
          );
        }
      } else if (who === 'flugedla') swarm(p, 4, span, white, 40, b * 2);
      else if (who === 'kambedla') {
        actor.centre(p);
        for (let i = 0; i < 6; i++) {
          q.copy(p);
          q.x += (i - 2.5) * 0.92;
          q.y += 1.5 + sin(PI * frac(b - 0.13 * i)) * 1.6;
          dot(q, 1.48, colour, span);
          burst(q, frac(b - 0.13 * i), 1.42, colour, span);
        }
      } else if (who === 'sloedla') {
        for (let i = 0; i < 150; i++) {
          const u = i / 150,
            a = u * 13 - b * 2.7;
          lights.add(p.x + u * 4 * cos(a), p.y + u * 6, p.z + u * 4 * sin(a), 0.41, ...gold, span * (1 - u));
        }
      } else {
        for (let i = 0; i < sparks; i++) {
          const u = frac(i * 0.618 + b * 0.28),
            a = i * 2.4;
          lights.add(
            p.x + u * 6 * cos(a),
            p.y + 17 * u * (1 - u) - 2 * u,
            p.z + u * 6 * sin(a),
            0.52,
            ...rainbow[i % 7],
            span * (1 - u)
          );
        }
      }
    }
    if (b < 324) custom = null;
    if (b >= 252 && b < 356) {
      const k = ease((b - 252) / 4) * ease((356 - b) / 4);
      const colour = rainbow[Math.floor(b / 4) % 7];
      const t = (b % 4) / 4;
      const [x, z] = PLATFORM.centre;
      for (const side of [-1, 1]) {
        q.set(x + side * 10, 10 + 8 * t, z - side * 10);
        burst(q, t, 9, side > 0 ? gold : colour, k);
      }
      if (b >= 324) custom ??= s.journal.constellation;
      if (custom?.length) {
        // The child's drawing returns as a constellation on the last refrain.
        for (let i = 0; i < custom.length; i++) {
          const [u, v] = custom[i];
          // Above the six figures, facing the wide chorus camera.
          p.set(x - (u - 0.5) * 32, 44 + (1 - v) * 20, z + (u - 0.5) * 32);
          const a = k * ease((b - 324 - i * 0.47) / 0.75);
          dot(p, 2.7, white, a, 0.42);
          if (i) strand(q, p, 1, 0.56, ice, a * 0.8, 50);
          q.copy(p);
        }
      }
    }
  }

  function last() {
    const age = s.time - (c.gateAt ?? Infinity);
    gate?.frame(age, c.egill.raw.root.position);
    c.egill.raw.headPosition(p);
    if (c.thanksAt != null && age < 0) {
      q.copy(p);
      q.x += 1.4;
      q.y += 0.55;
      q.z -= 0.76;
      fill(q, 3.85);
      if (c.perchAt != null) swarm(c.moth.at, 0.31, 0.81, gold, 19);
    }
    if (age < 0 || age > 12) return;
    const k = ease(age / 0.85) * ease((12 - age) / 3);
    q.copy(p);
    q.x += 1.2;
    q.y += 0.54;
    q.z += 1.4;
    fill(q, 4 * k);
    const base = c.egill.raw.root.position;
    for (let j = 0; j < 2; j++) {
      const t = age - j * 0.55;
      if (t < 0) continue;
      const d = (1.8 + j * 0.52) * ease(t / 1.2);
      for (let i = 0; i < (reduced ? 54 : 145); i++) {
        const a = (tau * i) / (reduced ? 54 : 145);
        const u = frac(i * 0.384 + t * 0.42),
          r = d * (0.91 + u * 0.13);
        const angle = a + (reduced ? 0 : t * (j ? -0.65 : 0.78));
        const y = 0.64 + sin(angle) * r * 0.81;
        lights.add(
          base.x + r * cos(angle) * 0.71,
          base.y + y,
          base.z - r * cos(angle) * 0.71,
          0.095 + u * 0.14,
          ...(j ? ice : gold),
          k * (1 - u * 0.71) * ease(t * 1.8 - i / 145)
        );
      }
    }
    swarm(p, 1.22, k, white, 40);
  }

  const cotton = festivalSeed(c, dot);
  const effect = {
    update() {
      if (disposed || c.ended) return false;
      lights.begin();
      face.intensity = 0;
      shade.update();
      if (c.inParty) concert();
      else if (c.scene === 'arrival') arrivals();
      else if (c.scene === 'stars') night();
      else if (c.scene === 'seventh') last();
      cotton?.update();
      lights.end();
      return true;
    },
  };
  world.effects?.add?.(effect);
  return {
    // Only one of the identical star shaders needs to be linked up front.
    warm: [gate?.mesh, gate && gems[0].star, cotton?.warm].filter(Boolean),
    light(key, n) {
      gems.find((g) => g.key === key).at = s.time;
      album.show(key);
      c.sound(recollections[key][1], { level: 0.37, index: n % 3, rate: 1, frequency: 293.66 });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cotton?.dispose();
      gate?.dispose();
      album.dispose();
      shade.dispose();
      lights.dispose();
      face.removeFromParent();
      for (const { star } of gems) {
        star.removeFromParent();
        star.geometry.dispose();
        star.material.dispose();
      }
    },
  };
}
