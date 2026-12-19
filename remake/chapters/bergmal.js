import * as T from 'three';
import { playStart } from '../engine/book/show-cards.js';
import { leaveShow } from '../engine/book/show-player.js';
import { createLightPoints } from '../engine/show/lights.js';
import { createRings } from '../engine/show/rings.js';
import { preloadSamples } from '../engine/audio/sfx.js';
import { removeArt } from './kafli4-breeze.js';
import { smallRoar } from './kafli6-mosi.js';
import { COLOURS } from './kafli6-score.js';

const V = T.Vector3,
  { PI, sin, cos } = Math;
const gemColors = [0x4fe9fe, 0xfab94b, 0xf880c4];
const colours = [COLOURS[1], COLOURS[3], COLOURS[0]];
const crystalAt = (i) => new V((i - 1) * 3.95, 0.36, 5.5);
const shot = { position: [0, 5.6, 16], target: [0, 2.65, 1.3], fov: 42 };
const calls = [
  [0, 2],
  [2, 1, 0],
  [1, 0, 2, 1],
  [0, 2, 2, 1, 0],
];

// No microphone. Every press has its own pitch, position, returning echo
// and light, so both modes also work with the device muted.
export function caveGame(play, status) {
  let index = 0,
    step = 0,
    due = Infinity,
    pattern = null,
    cursor = 0,
    pass = false,
    turn = 0;
  let cool = 0,
    recent = [],
    misses = 0,
    slow = false,
    choosing = false;
  const show = (t) => {
    step = 0;
    cursor = 0;
    pass = false;
    due = t + 0.62;
    choosing = false;
    status(slow ? 'Mosi sýnir þér hægt' : 'Hlustaðu og horfðu', pattern, 0);
  };
  const advance = (t) => {
    pattern = calls[++index];
    misses = 0;
    show(t);
  };
  return {
    free() {
      pattern = null;
      slow = choosing = false;
      misses = 0;
      due = Infinity;
      recent = [];
      turn = 0;
      cool = 0;
      status('Snertu kristalana', [], 0);
    },
    copy(t) {
      index = 0;
      misses = 0;
      slow = false;
      pattern = calls[index];
      cool = 0;
      show(t);
    },
    repeat(t) {
      if (choosing) return;
      if (pattern) show(t);
      else {
        const notes = recent.length ? recent : calls[0];
        notes.forEach((value, i) => play(value, 'echo', i * 0.66));
        cool = t + notes.length * 0.66;
      }
    },
    hit(i, t, voice = null) {
      if (choosing || t < cool || (pattern && due !== Infinity)) return;
      cool = t + 0.16;
      play(i, voice ?? (turn++ % 2 ? 'her' : 'mosi'), 0);
      if (!pattern) {
        recent = [...recent.slice(-7), i];
        status('Svona hljómar hellirinn', recent, recent.length);
        return;
      }
      if (i !== pattern[step]) {
        if (++misses >= 2) slow = true;
        show(t + 0.5);
        return;
      }
      status('Þú átt leik', pattern, ++step);
      if (step === pattern.length) {
        pass = true;
        due = t + 2;
        status('Vel gert!', pattern, step);
        play(i, 'win', 0.25);
      }
    },
    pace(keepSlow, t) {
      if (!choosing) return;
      slow = keepSlow;
      advance(t);
    },
    update(t) {
      if (!pattern || t < due) return;
      if (pass) {
        if (index + 1 >= calls.length) {
          this.free();
          status('Frábært! Spilaðu nú þitt eigið lag', [], 0);
          return;
        }
        if (slow) {
          choosing = true;
          due = Infinity;
          status('Hvernig spilum við næst?', pattern, step);
        } else advance(t);
        return;
      }
      if (cursor < pattern.length) {
        play(pattern[cursor++], slow ? 'mosi' : 'her', 0, slow);
        due = t + (slow ? 1.55 : 0.95);
      } else {
        due = Infinity;
        status('Þú átt leik', pattern, 0);
      }
    },
    get copying() {
      return !!pattern;
    },
    get ready() {
      return !choosing && due === Infinity;
    },
    get choosing() {
      return choosing;
    },
  };
}

function build(world) {
  const group = new T.Group();
  group.name = 'Bergmálshellirinn';
  world.scene.add(group);
  const wall = new T.CylinderGeometry(0.8, 1, 1, 6),
    rock = new T.IcosahedronGeometry(1, 0);
  const blocks = [],
    colors = [0x3f426c, 0x364473, 0x52466e, 0x262749, 0x4b5087];
  const tmp = new T.Object3D();
  let seed = 48;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const col = (x, y, z, h, w, color, tilt) => {
    tmp.position.set(x, y, z);
    tmp.rotation.set(0, r() * 0.51, tilt);
    tmp.scale.set(w, h, w);
    tmp.updateMatrix();
    blocks.push([tmp.matrix.clone(), new T.Color(color)]);
  };
  const backdrop = new T.Mesh(
    new T.SphereGeometry(47, 32, 12),
    new T.MeshBasicMaterial({ color: 0x101031, side: T.BackSide, fog: false })
  );
  group.add(backdrop);
  for (let i = 0; i < 78; i++) {
    const a = PI * ((i / 77) * 1.72 - 0.86),
      d = 11 + 4 * r(),
      h = 10 + 12 * r();
    const x = sin(a) * d,
      z = -cos(a) * d;
    col(x, h * 0.39, z, h, 1.3 + 1.5 * r(), colors[i % 5], -0.17 * sin(a));
    const b = r() * 4 + 0.36;
    col(0.83 * x, b * 0.32, 0.83 * z, b, 0.51 + r(), colors[(i + 2) % 5], -0.12 * sin(a));
    if (i % 2 === 0) col(0.68 * x, 9.3, 0.68 * z, 1 + r() * 6, 1 + r(), colors[i % 5], PI - 0.17 * sin(a));
  }
  const basalt = new T.InstancedMesh(
    wall,
    new T.MeshStandardMaterial({ roughness: 0.71, flatShading: true }),
    blocks.length
  );
  blocks.forEach(([m, color], i) => {
    basalt.setMatrixAt(i, m);
    basalt.setColorAt(i, color);
  });
  group.add(basalt);
  const floor = new T.Mesh(
    new T.CircleGeometry(22, 56),
    new T.MeshStandardMaterial({ color: 0x242749, metalness: 0.22, roughness: 0.42 })
  );
  floor.rotation.x = -PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const gem = new T.OctahedronGeometry(1);
  const glow = new T.PointLight(0xffcb88, 35, 16, 2);
  glow.position.set(1, 6, 3);
  group.add(glow);
  const gems = gemColors.map((color, i) => {
    const base = crystalAt(i);
    const stand = new T.Mesh(rock, new T.MeshStandardMaterial({ color: 0x484775, flatShading: true }));
    stand.position.copy(base);
    stand.position.y = 0.075;
    stand.scale.set(1.48, 0.57, 1.16);
    group.add(stand);
    const light = new T.PointLight(color, 6, 7, 2);
    light.position.copy(base);
    light.position.y = 1.94;
    group.add(light);
    const mat = new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.42,
      flatShading: true,
      roughness: 0.21,
      metalness: 0.16,
    });
    const mesh = new T.Mesh(gem, mat);
    mesh.position.copy(base);
    mesh.position.y = 1.52;
    mesh.scale.set(0.73, 1.15, 0.73);
    mesh.rotation.y = 0.71;
    group.add(mesh);
    for (const side of [-1, 1]) {
      const shard = new T.Mesh(gem, mat);
      shard.position.set(base.x + 0.73 * side, 0.73, base.z);
      shard.scale.set(0.28, 0.65, 0.32);
      shard.rotation.z = -side * 0.43;
      group.add(shard);
    }
    for (let j = 0; j < 13; j++) {
      const side = j % 2 ? 1 : -1;
      const shard = new T.Mesh(gem, mat);
      shard.position.set(side * (5 + r() * 3), r() + 0.1, 3 - r() * 10);
      shard.scale.set(0.18, 0.3 + r(), 0.18);
      shard.rotation.z = side * 0.47;
      group.add(shard);
    }
    return { mesh, mat, light, base, age: -10 };
  });
  return {
    group,
    gems,
    heightAt: () => 0,
    dispose() {
      removeArt(group);
    },
  };
}

function controls(doc) {
  const panel = doc.createElement('section');
  panel.className = 'echo-panel';
  panel.setAttribute('aria-label', 'Bergmálshellirinn');
  const label = doc.createElement('strong'),
    strip = doc.createElement('div'),
    keys = doc.createElement('nav');
  label.setAttribute('role', 'status');
  strip.className = 'echo-strip';
  panel.append(label, strip, keys);
  const buttons = ['Frjálst spil', 'Hermdu eftir', 'Aftur', 'Til baka'].map((name) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = name;
    keys.append(button);
    return button;
  });
  const gems = gemColors.map((col, i) => {
    const pad = doc.createElement('button');
    pad.type = 'button';
    pad.className = 'echo-pad';
    pad.setAttribute('aria-label', ['Blár kristall', 'Gullinn kristall', 'Bleikur kristall'][i]);
    pad.style.setProperty('--gem', '#' + col.toString(16));
    panel.append(pad);
    return pad;
  });
  const pace = doc.createElement('div');
  pace.className = 'echo-pace';
  pace.hidden = true;
  const options = ['♪  Hægt', '♫  Venjulega'].map(text => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = text;
    pace.append(button);
    return button;
  });
  panel.append(pace);
  doc.body.append(panel);
  function paint(text, notes, n) {
    label.textContent = text;
    strip.replaceChildren();
    for (const [k, i] of notes.entries()) {
      const pip = doc.createElement('i');
      pip.style.color = '#' + gemColors[i].toString(16);
      pip.className = k < n ? 'hit' : '';
      strip.append(pip);
    }
  }
  return { panel, buttons, gems, paint, pace, options };
}

export const chapter = {
  id: 'bergmal',
  title: 'Bergmálshellirinn',
  next: null,
  theme: 'kafli2/theme.json',
  look: 'lowSun',
  start: 'hellir',
  locations: { hellir: { build, shots: { cave: shot } } },
  actors: {
    mosi: { url: '../assets/characters/mosi.glb', position: [-3.85, 0, 0], heading: 44 },
    gramedla: { url: '../assets/characters/trex.glb', position: [4.45, 0, -1.7], heading: 132 },
  },
  cast: {},
  lines: {},
  shots: {},
  startShot: 'cave',
  startsItself: true,
  startButton: playStart,
  *script(s) {
    const mosi = s.actor('mosi'),
      her = s.actor('gramedla'),
      world = mosi.raw.world;
    const c = { s, world, mosi, her, log: [] },
      { gems } = world.forest;
    world.chapterState = c;
    const reduced = world.reduced ?? globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const lights = createLightPoints(world, { name: 'Hellarósir', capacity: 320 }),
      rings = createRings(world, { capacity: 16 });
    const sounds = ['mosiRoar', 'gramedlaRoar', 'gramedlaExhale'];
    preloadSamples(world.sound?.context, sounds);
    world.music?.setLevel?.(0.11, 0.2);
    yield s.camera.cut('cave', { check: false });
    yield s.ready();
    const doc = world.page ?? document,
      ui = controls(doc);
    const [free, copy, repeat, back] = ui.buttons;
    let lastVoice = -20,
      roaring = -20,
      mode = null;
    const queue = [];
    function sound(i, who, slow) {
      const pan = (i - 1) * 0.65,
        pitch = [233.635, 294.36, 350.06][i];
      const gem = gems[i];
      if (who === 'win') {
        s.sfx('starClaim');
        gems.forEach((g) => {
          g.age = s.time;
          g.guided = false;
        });
        mosi.blink();
        her.blink();
        return;
      }
      gem.age = s.time;
      gem.guided = slow;
      if (who !== 'echo') {
        queue.push({ at: s.time + 0.33, i, who: 'echo', slow });
        if (s.time - lastVoice > 0.83) {
          if (who === 'mosi') {
            smallRoar(s, c, { seconds: 0.77 });
            s.sfx('mosiRoar', { level: 0.41, rate: 1.04 + i * 0.12, pan: -0.36, tail: 0.96 });
          } else {
            her.play('roar', { fade: 0.18, once: true, timeScale: 1.25 });
            roaring = s.time;
            s.sfx('gramedlaRoar', { level: 0.24, rate: 1.22 + i * 0.09, pan: 0.39, tail: 1.3 });
          }
          lastVoice = s.time;
        }
      }
      s.sfx('mountainVoice', {
        frequency: pitch * (who === 'her' ? 0.5 : 1),
        level: who === 'echo' ? 0.65 : 1.2,
        pan: who === 'echo' ? -pan : pan,
      });
      s.sfx('starBell', { frequency: pitch * 2, level: who === 'echo' ? 0.33 : 0.65, pan });
      c.log.push({ i, who, time: s.time });
      if (c.log.length > 32) c.log.shift();
    }
    const game = (c.game = caveGame((i, who, delay, slow) => queue.push({ at: s.time + delay, i, who, slow }), ui.paint));
    ui.options.forEach((button, i) => { button.onclick = () => game.pace(i === 0, s.time); });
    const setMode = (copying) => {
      queue.length = 0;
      if (copying) game.copy(s.time);
      else game.free();
    };
    free.onclick = () => setMode(false);
    copy.onclick = () => setMode(true);
    repeat.onclick = () => {
      queue.length = 0;
      game.repeat(s.time);
    };
    back.onclick = () => leaveShow();
    const key = (e) => {
      if (!e.repeat && /^[123]$/.test(e.key)) game.hit(+e.key - 1, s.time);
    };
    doc.addEventListener('keydown', key);
    const offs = ui.gems.map((button, i) => {
      button.onclick = () => game.hit(i, s.time);
      const name = 'echo-' + i;
      s.target(name, { point: gems[i].mesh.position, radius: 1.56 });
      return s.onTap(name, button.onclick);
    });
    for (const [actor, i] of [
      ['gramedla', 2],
      ['mosi', 0],
    ]) {
      s.target(actor, { point: actor, radius: 2 });
      offs.push(s.onTap(actor, () => game.hit(i, s.time, actor === 'mosi' ? 'mosi' : 'her')));
    }
    game.free();
    s.fade(0, 0.8);
    try {
      for (;;) {
        const t = s.time;
        game.update(t);
        if (ui.pace.hidden === game.choosing) {
          ui.pace.hidden = !game.choosing;
          repeat.disabled = game.choosing;
          for (const pad of ui.gems) pad.disabled = game.choosing;
        }
        if (mode !== game.copying) {
          mode = game.copying;
          free.setAttribute('aria-pressed', String(!mode));
          copy.setAttribute('aria-pressed', String(mode));
        }
        for (let i = queue.length - 1; i >= 0; i--) {
          if (t < queue[i].at) continue;
          const q = queue.splice(i, 1)[0];
          sound(q.i, q.who, q.slow);
        }
        if (roaring >= 0 && t - roaring > 1.82) {
          her.play('idle', { fade: 0.41 });
          roaring = -20;
        }
        lights.begin();
        rings.begin();
        for (const [i, g] of gems.entries()) {
          const a = t - g.age,
            power = Math.max(0, 1 - a / (g.guided ? 1.93 : 1.26)),
            color = colours[i];
          const p = g.mesh.position;
          g.mat.emissiveIntensity = 0.33 + 1.3 * power;
          g.light.intensity = 8 + 24 * power;
          if (!reduced) {
            g.mesh.rotation.y = t * 0.66 + i + PI * power;
            g.mesh.position.y = 1.54 + 0.074 * sin(t * 2 + i) + 0.29 * power;
          }
          const screen = p.clone().project(world.camera),
            pad = ui.gems[i];
          pad.style.left = (50 + 50 * screen.x).toFixed(2) + '%';
          pad.style.top = (50 - 50 * screen.y).toFixed(2) + '%';
          pad.classList.toggle('bright', power > 0.2);
          lights.add(p.x, p.y, p.z, 2.77, ...color, 0.27 + 0.47 * power);
          if (g.guided && power > 0) {
            // A colour trail up from the crystal. With reduced motion the
            // same lights stand still and fade in place.
            for (let k = 0; k < 15; k++) {
              const h = k / 15;
              const rise = reduced ? 1 : Math.min(1, a * 1.9);
              lights.add(p.x + .21 * sin(h * PI * 3), p.y + .6 + h * 2.3 * rise, p.z,
                .32 - .15 * h, ...color, power * (1 - .5 * h));
            }
          }
          if (power > 0)
            for (let k = 0; k < 4; k++) {
              const radius = 1 + (reduced ? 0.5 : a * 5) - k;
              if (radius > 0) rings.ring(p.x, 0.096, p.z, radius, 0.16, ...color, power);
            }
          for (let k = 0; k < 73; k++) {
            const r = 0.64 + (k % 9) * 0.12 + power * (reduced ? 0.11 : 1.2);
            const b = k * 2.39 + (reduced ? 0 : t * 0.39);
            const u = (k / 73 + (reduced ? 0 : t * 0.16)) % 1;
            lights.add(
              p.x + cos(b) * r,
              0.25 + u * 3.1,
              p.z + sin(b) * r,
              0.085 + 0.15 * power,
              ...color,
              sin(PI * u) * 0.82
            );
          }
        }
        lights.end();
        rings.end();
        yield;
      }
    } finally {
      doc.removeEventListener('keydown', key);
      offs.forEach((fn) => fn());
      for (const name of ['echo-0', 'echo-1', 'echo-2', 'gramedla', 'mosi']) s.target(name, null);
      ui.panel.remove();
      lights.dispose();
      rings.dispose();
      world.music?.setLevel?.(1, 0.2);
    }
  },
};
