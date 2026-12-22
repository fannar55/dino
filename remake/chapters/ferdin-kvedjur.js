// The six goodbyes and the child's own drawing. All cues use song time, including
// the trails, so a replay, a pause or a seek never leaves a stray star behind.
import * as T from 'three';
import { createLightPoints } from '../engine/show/lights.js';
import { skyDirection } from '../engine/night-sky.js';
import { starPoints } from '../engine/save.js';
import { pitchOf } from './hatid-pitches.js';
import { hornOf } from './hatid-seventh.js';
import { barAt, secondsAtBar, FRAMHALD } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { ORDER, stopOf, PARTS } from './ferdin-stops.js';
import { FRIEND_LIGHTS } from '../engine/book/medallions.js';

const smooth = x => T.MathUtils.smoothstep(x, 0, 1);
const envelope = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const gold = [1, .77, .31];
const cream = [1, .96, .72];
export const GIFTS = ORDER.map((id, i) => {
  const end = barAt(stopOf(id).to);
  return {
    id, start: secondsAtBar(end + PARTS.wave[0] + .55), land: secondsAtBar(end + PARTS.leave[0] - .2),
    colour: new T.Color(FRIEND_LIGHTS[i]).convertLinearToSRGB().toArray(),
    back: SONG.held.from + .32 * (i >> 1) + .11 * (i % 2),
  };
});

export const DRAW = { from: 191.45, traced: 195.25, rise: 196.8, to: 200.18 };
const dotTime = (i, n) => DRAW.from + (DRAW.traced - DRAW.from) * i / Math.max(1, n - 1);
export function memoryNotes(points) {
  const n = Math.min(points.length, 5);
  return Array.from({ length: n }, (_, j) => {
    const i = Math.round(j * (points.length - 1) / Math.max(1, n - 1));
    return { at: dotTime(i, points.length), freq: pitchOf(points[i]) };
  });
}
export const bookLightAt = t => envelope(t, FRAMHALD.at - 3.3, FRAMHALD.at - 2.3, FRAMHALD.at - 1.36, FRAMHALD.at - .12);

// An echo of the title screen's pop-up book, visible just inside the last glow.
export const BOOK_MARK = `<svg viewBox="0 0 360 200" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M180 169 Q114 127 26 153 L35 67 Q107 45 180 81 Q253 45 325 67 L334 153 Q246 127 180 169 Z" fill="#fff9db" fill-opacity=".26"/>
  <path d="M33 78 L23 80 13 166 Q102 145 171 177 Q180 185 189 177 Q258 145 347 166 L337 80 327 78 M180 81 V169"/>
  <path d="M42 139 Q99 127 160 147 M200 147 Q261 127 318 139 M50 147 Q110 138 156 152 M204 152 Q250 138 310 147" stroke-width="1.3"/>
  <path d="M96 134 Q105 117 100 101 C77 115 56 93 71 76 C60 56 78 35 94 40 C110 7 147 32 141 52 C166 61 153 94 132 90 Q126 103 111 99 Q109 121 119 136 M105 115 L106 66 M105 87 L88 71 M106 79 L129 61"/>
  <path d="M224 140 V83 C224 32 290 32 290 83 V135 M231 139 V84 C231 41 283 41 283 84 V134 M232 137 L266 128 V59 M254 98 h1" />
  <path d="M180 14 L185 31 202 36 185 41 180 58 175 41 158 36 175 31 Z M302 18 l2 8 8 2 -8 2 -2 8 -2 -8 -8 -2 8 -2 Z M57 30 v12 M51 36 h12" fill="#fffadf"/>
  <path d="M186 61 Q205 39 226 37 M174 62 Q162 48 146 46" stroke-dasharray="1 6"/>
</svg>`;

// Project the sky onto the plane through Egill's heart. Distances and the width
// of the view change enormously between Mosi, the six friends and the last star.
export function createGreetings(world, { egill, mosi, star, drawing, reduced, memories = null }) {
  const dots = createLightPoints(world, { capacity: 1152, name: 'Ferðin: kveðjur' });
  dots.object.material.depthTest = false;
  dots.object.renderOrder = 7;
  const chest = egill.model?.getObjectByName('Chest');
  const horn = mosi?.model ? hornOf(mosi) : null;
  const points = starPoints(drawing);
  const notes = memoryNotes(points);
  const vec = () => new T.Vector3();
  const heart = vec(), leaf = vec(), sky = vec(), axis = vec(), right = vec(), up = vec(), origin = vec();
  const middle = vec(), tip = vec(), tmp = vec(), a = vec(), b = vec(), p = vec();
  const yAxis = new T.Vector3(0, 1, 0);
  let unit, depth;
  function dot(v, size, colour, level, solid = .25) {
    dots.add(v.x, v.y, v.z, unit * size, ...colour, level, solid);
  }
  function offset(out, base, x, y) {
    return out.copy(base).addScaledVector(right, unit * x).addScaledVector(up, unit * y);
  }
  function project(v) {
    return v.multiplyScalar(depth / Math.max(.001, axis.dot(v))).add(origin);
  }
  function sparkle(v, size, colour, level, angle = 0) {
    dot(v, size * 4.2, colour, level * .64, .1);
    dot(v, size * 1.6, colour, level, .55);
    for (let k = 0; k < 5; k++) {
      const t = angle + k * Math.PI * .4;
      for (let j = 1; j <= 4; j++) {
        const r = size * j * .223;
        offset(tmp, v, r * Math.sin(t), r * Math.cos(t));
        dot(tmp, size * (1.01 - .19 * j), colour, level, .64);
      }
    }
    dot(v, size * .82, cream, level, .65);
  }
  function onArc(u, returning) {
    const k = returning ? u : 1 - u;
    // Leave the central column of the lyrics clear as the rays fan out.
    p.lerpVectors(leaf, sky, k);
    const bend = Math.sin(k * Math.PI);
    if (returning) p.addScaledVector(right, .2 * bend * tmp.subVectors(sky, leaf).dot(right));
    else p.addScaledVector(right, -.134 * bend * unit);
    return p.addScaledVector(up, (returning ? .035 : .057) * bend * unit);
  }
  function greeting(t, g, place, returning) {
    const age = t - (returning ? g.back : g.start);
    const span = returning ? 2.42 : g.land - g.start;
    const tail = returning ? SONG.held.to - t : span + .83 - age;
    if (!place || age < -.35 || tail <= 0) return 0;
    project(skyDirection(place.azimuth, place.elevation, sky));
    const u = smooth(age / span);
    const level = smooth((age + .35) / .56) * smooth(tail / .82);
    const hit = smooth((age - span + .28) / .34) * (1 - smooth((age - span - .08) / .72));
    const tint = g.colour;
    // Let the passenger's two blinks and the three pitches blossom on
    // their own leaf veins. The score and the child's sky stay untouched.
    if (!returning && memories && !reduced) {
      if (g.id === 'thorsedla' && memories.blink) {
        const beat = x => envelope(x, 0, .16, .18, .43);
        const reply = beat(age) + beat(age - .56);
        dot(leaf, .11, gold, .68 * reply, .12);
        dot(leaf, .023, cream, reply);
      }
      if (g.id === 'kambedla' && memories.tune.length === 3) {
        memories.tune.forEach((note, i) => {
          const pulse = envelope(age - i * .53, 0, .12, .18, .55);
          if (!pulse) return;
          offset(tip, leaf, (i - 1) * .028, .036 + note * .017);
          dot(tip, .056, tint, .78 * pulse, .14);
          dot(tip, .018, cream, pulse);
        });
      }
    }
    if (returning) {
      const count = 116;
      const end = reduced ? count : u * count;
      for (let j = 0; j <= end; j++) {
        const f = j / count;
        const glow = reduced ? 0 : .5 + .5 * Math.cos(9 * f - 4 * age);
        dot(onArc(f, true), .009, tint, (.17 + glow * .13) * level);
      }
    } else if (!reduced) {
      for (let k = 1; k < 32; k++) {
        const f = smooth((age - k * .017) / span);
        const point = onArc(f, false);
        point.addScaledVector(up, .00027 * k * unit * Math.sin(k * 2.4 + t * 7));
        dot(point, k % 5 === 0 ? .013 : .0065, tint, level * (1 - k / 32) * .75);
      }
    }
    if (reduced) {
      dot(leaf, .084, tint, level * (returning ? 1 - u : u));
      dot(sky, .078, tint, level * (returning ? u : 1 - u));
    } else {
      sparkle(onArc(u, returning), (.014 + .006 * Math.sin(u * Math.PI) + .009 * hit), tint, level, .42 * Math.sin(2 * Math.PI * u));
    }
    dot(returning ? sky : leaf, .135, tint, hit * .72, .07);
    return returning ? 0 : hit;
  }
  function personal(t) {
    if (!points.length || t < DRAW.from - .35 || t >= DRAW.to) return;
    const rise = reduced ? 0 : smooth((t - DRAW.rise) / (DRAW.to - DRAW.rise));
    const strength = envelope(t, DRAW.from - .35, DRAW.from + .2, DRAW.to - .76, DRAW.to);
    const width = .465 * (1 - .964 * rise);
    middle.copy(origin).addScaledVector(axis, depth);
    if (star.point?.isVector3) middle.lerp(project(sky.subVectors(star.point, origin)), rise);
    const progress = reduced ? 1 : T.MathUtils.clamp((t - DRAW.from) / (DRAW.traced - DRAW.from), 0, 1);
    const last = progress * (points.length - 1);
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      offset(b, middle, width * (x - .5), width * (.5 - y) / 2.4);
      if (i > 0) {
        const count = Math.min(48, Math.ceil(a.distanceTo(b) / unit * 220));
        const cut = Math.min(1, last - i + 1);
        for (let k = 1; k < count * cut; k++) {
          dot(tmp.lerpVectors(a, b, k / count), .0075, gold, .57 * strength, .48);
        }
        if (cut < 1) {
          sparkle(tip.lerpVectors(a, b, cut), .012, cream, strength);
          break;
        }
      }
      const ping = reduced ? 0 : 1 - smooth((t - dotTime(i, points.length)) / .74);
      const size = (.010 + .007 * ping) * (1 - .72 * rise);
      sparkle(b, size, gold, strength);
      a.copy(b);
    }
  }
  function nearLights(t, fov, aspect) {
    const h = Math.tan(fov * Math.PI / 360);
    for (const [at, side] of [[4.7, -1], [10.6, 1], [stopOf('flugedla').from, 1], [stopOf('kambedla').from, -1]]) {
      const u = (t - at) / 4.8;
      if (u < 0 || u > 1) continue;
      for (let k = 0; k < 5; k++) {
        const d = 1.34 - .4 * u + .08 * k;
        const x = side * (.64 + .14 * Math.sin(3 * u + 2.2 * k)) * aspect;
        const y = 1.05 - 2.32 * u + .11 * k;
        p.copy(origin).addScaledVector(axis, d).addScaledVector(right, h * d * x).addScaledVector(up, h * d * y);
        dots.add(p.x, p.y, p.z, h * d * (k === 0 ? .125 : .027), ...gold, Math.sin(Math.PI * u) ** 2 * .38, 0);
      }
    }
  }
  // Two arcs of fireflies meet below Mosi. Anchor the heart on his horn,
  // not a screen coordinate, as the camera moves to the portrait view.
  const centre = vec(), spark = vec();
  function goodbye(t, aspect, pulse) {
    const level = envelope(t, 144.1, 145.65, 159.05, 160.65);
    if (!horn || level <= 0) return;
    project(horn(centre).sub(origin));
    const r = (aspect < 1 ? .055 : .069) * (reduced ? 1 : 1 + .1 * pulse);
    const grow = reduced ? 1 : smooth((t - 144.25) / 1.7);
    const clock = reduced ? 0 : t;
    for (let j = 0; j < 80; j++) {
      const a = j * Math.PI / 40;
      const x = Math.sin(a) ** 3;
      const y = (13 * Math.cos(a) - 5 * Math.cos(2*a) - 2 * Math.cos(3*a) - Math.cos(4*a) + 2) / 16;
      const far = (1 - grow) * .075;
      offset(p, centre, x * r + far * Math.cos(j*2.36), (y + .24) * r + far * Math.sin(j*2.36));
      const glint = .5 + .5 * Math.sin(j * 3.13 + clock * 3 + a * 5);
      dot(p, .005 + glint * .008, gold, level * (.49 + .42 * glint));
      if (j % 9 === 0) dot(p, .031, cream, level * (.22 + .26 * glint), .08);
    }
    // One point of light crosses the distance between them on the farewell.
    const u = smooth((t - 156.5) / 2.45);
    const light = level * envelope(t, 156.12, 156.65, 159.1, 159.63);
    if (reduced || light < .01) return;
    for (let j = 0; j <= 26; j++) {
      const k = Math.max(0, u - j * .012);
      spark.lerpVectors(centre, heart, k).addScaledVector(right, -.048 * unit * Math.sin(Math.PI * k));
      if (j === 0) sparkle(spark, .018, gold, light, k * 1.7);
      else if (k > 0) dot(spark, .008, cream, (.66 - j * .024) * light);
    }
  }
  function update(t, rig, places, text, fov, aspect, veins = null) {
    dots.begin();
    if (chest) chest.localToWorld(heart.set(.05, -.015, -.024));
    else heart.copy(egill.root.position).y += .68;
    origin.copy(rig.position);
    axis.subVectors(rig.target, origin).normalize();
    right.crossVectors(axis, yAxis).normalize();
    up.crossVectors(right, axis);
    depth = Math.max(.5, tmp.subVectors(heart, origin).dot(axis));
    const height = 2 * depth * Math.tan(fov * Math.PI / 360);
    unit = height * Math.min(1, aspect * 1.38);
    let flash = 0;
    const returning = t >= SONG.held.from - .35 && t < SONG.held.to;
    for (const [i,g] of GIFTS.entries()) {
      const point = veins?.[i];
      if (point) {
        // Project the tips back to Egill's plane. A light comes to rest on
        // its own vein, then leaves from the same vein in the last chorus.
        leaf.copy(origin).addScaledVector(axis, depth)
          .addScaledVector(right, point.x * height).addScaledVector(up, point.y * height);
      } else leaf.copy(heart);
      flash = Math.max(flash, greeting(t, g, places[g.id], returning));
    }
    if (horn && t > 144 && t < 161) {
      const pulse = text.find(line => line.id === 'bridge-3')?.words[4]?.glow ?? 0;
      goodbye(t, aspect, pulse);
      const glow = envelope(t, 144.3, 145.4, 148, 149.4) * (reduced ? .52 : .26 + .74 * pulse);
      dot(heart, .067, gold, glow * .79, .15);
      const v = project(horn(tip).sub(origin));
      dot(v, .088, gold, glow * .8, .16);
      dot(v, .023, cream, glow);
      flash = Math.max(flash, glow);
    }
    if (!reduced) nearLights(t, fov, aspect);
    personal(t);
    dots.end();
    return flash;
  }
  return { notes, update, dispose: () => dots.dispose() };
}
