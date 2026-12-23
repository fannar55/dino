// Stjörnuhátíðin in the book. Same dancers and lamps, but the child now
// conducts. No recording, network upload or access to the device camera.
import { festivalStudio, party } from './hatid.js';
import { floorPoint, MODELS } from './hatid-route.js';
import { BEAT } from './hatid-score.js';
import { pitches, pitchOf } from './hatid-pitches.js';
import { FRIENDS } from '../engine/scene/journal-data.js';
import { leaveShow } from '../engine/book/show-player.js';
import { pictureButton } from '../engine/book/picture.js';

const instruments = ['Plötur', 'Dropar', 'Bassi', 'Vængir', 'Horn', 'Tromma'];
const stepLength = BEAT / 3;
// Two bars, subdivided in threes. Rests leave room for another friend.
const parts = [
  [0, -1, 1, 2, -1, -1, 1, -1, 2, 0, -1, -1, 2, -1, 0, 1, -1, -1, 2, -1, 1, 0, -1, -1],
  [-1, 3, 4, -1, -1, 2, -1, 4, 2, -1, 3, -1, -1, 3, 4, -1, -1, 2, -1, 4, 2, -1, 1, -1],
  [0, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, -1, 4, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, -1],
  [-1, -1, 0, -1, -1, 0, -1, -1, 0, -1, 0, 0, -1, -1, 0, -1, -1, 0, -1, -1, 0, -1, 0, 0],
  [5, -1, -1, 4, -1, -1, 3, -1, -1, 1, -1, -1, 2, -1, -1, 3, -1, -1, 1, -1, -1, 0, -1, -1],
  [0, -1, -1, 1, -1, -1, 0, -1, 0, 1, -1, -1, 0, -1, -1, 1, -1, -1, 0, -1, 0, 1, -1, 1],
];

export function instrument(i, note) {
  const hz = pitches[note];
  return [
    ['plateNote', { index: note, level: 0.73 }],
    ['pearl', { index: note, pan: 0.25 }],
    ['mountainVoice', { frequency: hz / 2, duration: 1.18, level: 0.78 }],
    ['wingbeat', { rate: 1.65, level: 0.28, pan: -0.25 }],
    ['mountainStrings', { frequency: hz, duration: 0.64, level: 0.66 }],
    ['gramedlaThump', { rate: note ? 1.45 : 0.96, level: note ? 0.38 : 0.68 }],
  ][i];
}
export { pitchOf };

// The child plays the drawing first. Then the selected friends share that
// same melody once, in drawing order. Even a single star can hold a chord.
export function constellationScore(points, active) {
  const friends = [...active];
  if (!friends.length || !points.length) return [];
  const notes = points.map((point, index) => ({ index, point, voices: [] }));
  for (let k = 0; k < Math.max(points.length, friends.length); k++) {
    notes[k % points.length].voices.push(friends[k % friends.length]);
  }
  return notes;
}

function playStar(s, { point, voices }) {
  const pitch = pitchOf(point), pan = (point[0] - .5) * 1.25;
  const mix = .78 / Math.sqrt(voices.length);
  // The wings and drum are rhythmic, so a bell carries their star's pitch.
  if (voices.every(i => i === 3 || i === 5)) s.sfx('starBell', { frequency: pitch, level: .64, pan });
  for (const i of voices) {
    const [sound, options] = instrument(i, pitches.indexOf(pitch));
    options.level = (options.level ?? 1) * mix;
    options.pan = pan;
    if (i === 3 || i === 5) options.rate *= .8 + .4 * (1 - point[1]);
    else options.frequency = i === 2 ? pitch / 2 : pitch;
    s.sfx(sound, options);
  }
}

// Advance on the held scene clock. Never play a backlog of notes after a slow frame.
export function conductor(sound) {
  const active = new Set([0, 5]);
  let playing = true,
    clock = 0,
    last = -1;
  return {
    active,
    get playing() {
      return playing;
    },
    get beat() {
      return clock / BEAT;
    },
    toggle(i) {
      if (active.delete(i)) return;
      active.add(i);
      sound(
        i,
        parts[i].find((n) => n >= 0)
      );
    },
    pause() {
      playing = !playing;
    },
    step(dt) {
      if (!playing) return;
      clock += dt;
      const index = Math.floor(clock / stepLength);
      if (index === last) return;
      last = index;
      for (const i of active) {
        const note = parts[i][index % 24];
        if (note >= 0) sound(i, note);
      }
    },
  };
}

const modes = ['Hljómsveitin mín', 'Stjörnumyndin mín', 'Hátíðarmynd'];
const photoPlaces = {
  egill: [0, -15.1],
  mosi: [-3.5, -9.8],
  kambedla: [3.65, -9.45],
  sloedla: [-11.6, 1],
  thorsedla: [-3.9, 13],
  gramedla: [5.2, 7],
  uggedla: [11.6, 2],
  flugedla: [0, -4],
};
function shot(c, photo) {
  const at = photo ? -19 : -32;
  const [x, z] = floorPoint(0, at);
  const [tx, tz] = floorPoint(0, at + 28);
  c.shotLabel = photo ? 'portrait' : 'rehearsal';
  c.s.camera.cut(
    {
      position: [x, photo ? 2.15 : 3.38, z],
      target: [tx, photo ? 5.12 : 6.3, tz],
      label: c.shotLabel,
      fov: photo ? 48 : 49,
    },
    { check: false }
  );
}

function drawLines(ctx, points, x, y, w, h, focus = -1) {
  ctx.save();
  ctx.shadowColor = '#81c9ff';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = '#a9e0ff';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [u, v] of points) ctx.lineTo(x + u * w, y + v * h);
  ctx.stroke();
  points.forEach(([u, v], i) => {
    const size = (i === focus ? 1.65 : 1) * Math.min(w / 38, 17);
    ctx.fillStyle = i === focus ? '#fff' : '#ffdf77';
    ctx.shadowColor = '#ffb635';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5,
        r = size * (j % 2 ? 0.5 : 1);
      ctx.lineTo(x + u * w + r * Math.sin(a), y + v * h - r * Math.cos(a));
    }
    ctx.fill();
  });
  ctx.restore();
}

// Capture the live WebGL frame immediately after rendering, even on browsers
// that clear the drawing buffer. The keepsake also carries the child's stars.
function photograph(c, doc, points) {
  const { world } = c,
    renderer = world.renderer;
  const canvas = doc.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 1000;
  const ctx = canvas.getContext('2d');
  const lens = world.camera.clone();
  lens.aspect = 1400 / 850;
  lens.fov = 48;
  lens.updateProjectionMatrix();
  const oldRatio = renderer.getPixelRatio();
  const { width, height } = renderer.domElement;
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(1400, 850, false);
    renderer.render(world.scene, lens);
    ctx.fillStyle = '#fff2ce';
    ctx.fillRect(0, 0, 1440, 1000);
    ctx.drawImage(renderer.domElement, 20, 20, 1400, 850);
  } finally {
    renderer.setPixelRatio(oldRatio);
    renderer.setSize(Math.round(width / oldRatio), Math.round(height / oldRatio), false);
  }
  ctx.strokeStyle = '#ca8b35';
  ctx.lineWidth = 5;
  ctx.strokeRect(11, 11, 1418, 978);
  drawLines(ctx, points, 498, 54, 444, 186);
  ctx.fillStyle = '#442b55';
  ctx.font = '900 48px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Egill og vinirnir á Stjörnuhátíðinni', 720, 946);
  return canvas.toDataURL('image/png');
}

export function studioControls(c, doc) {
  const { s } = c;
  const root = doc.createElement('section');
  root.className = 'festival-studio';
  const add = (tag, parent, cls, text = '') => {
    const el = doc.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const button = (parent, text, action, cls = '') => {
    const el = add('button', parent, cls, text);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  };
  const win = doc.defaultView;
  const framed = win?.parent && win.parent !== win && new URLSearchParams(win.location.search).get('syning') === '1';
  const title = add('h2', root, 'fest-title', 'Stjörnuhátíðin');
  const tabs = add('nav', root, 'fest-tabs');
  tabs.setAttribute('aria-label', 'Stjörnuhátíðin');
  const buttons = ['Hljómsveitin', 'Teikna stjörnur', 'Taka mynd'].map((label, i) => {
    const card = pictureButton(doc, {
      art: ['party', 'sky', 'picture'][i], color: ['plum', 'lake', 'gold'][i], label, onClick: () => select(i),
    });
    tabs.append(card);
    return card;
  });
  const panes = modes.map((name, i) => add('div', root, ['fest-band', 'fest-drawing', 'fest-photo'][i]));
  const band = panes[0];
  let mode,
    since = 0,
    age = 0,
    focus = -1,
    noteStart = null,
    score = [],
    next = 0;
  let points = s.journal.constellation;
  const played = FRIENDS.map(() => -100);
  const normal = c.stands.party;
  const arranged = structuredClone(normal);
  for (const [who, at] of Object.entries(photoPlaces)) {
    arranged[who].at = floorPoint(...at);
    arranged[who].heading = -135 + (Math.atan2(at[0], 19 + at[1]) * 180) / Math.PI;
  }
  const music = conductor((i, n) => {
    s.sfx(...instrument(i, n));
    played[i] = s.time;
  });
  const pads = add('div', band, 'fest-pads');
  const keys = FRIENDS.map(({ key, name }, i) => {
    const b = button(
      pads,
      '',
      () => {
        music.toggle(i);
        syncBand();
        if (music.active.has(i) && !c.reduced) {
          c.cut(key === 'flugedla' ? 'stage_dj' : 'solo_' + key);
          focus = i;
          since = s.time;
        }
      },
      'fest-pad'
    );
    const img = add('img', b, '');
    img.src = new URL('../assets/eitt/' + (i === 0 ? 'stegosaurus-tail' : MODELS[key]) + '.webp', import.meta.url).href;
    img.alt = '';
    add('span', b, '', instruments[i]);
    b.setAttribute('aria-label', name + ' – ' + instruments[i]);
    return b;
  });
  const play = button(
    band,
    '',
    () => {
      music.pause();
      syncBand();
    },
    'fest-play'
  );
  const all = button(
    band,
    '',
    () => {
      if (music.active.size === keys.length) music.active.clear();
      else keys.forEach((_, i) => music.active.add(i));
      syncBand();
    },
    'fest-all'
  );
  function syncBand() {
    keys.forEach((key, i) => key.setAttribute('aria-pressed', String(music.active.has(i))));
    play.textContent = music.playing ? 'Ⅱ  Hlé' : '▶  Spila';
    all.textContent = music.active.size === keys.length ? 'Þögn' : 'Allir með';
  }
  syncBand();

  const drawing = panes[1];
  const sky = add('canvas', drawing, 'fest-sky');
  sky.width = 1080;
  sky.height = 450;
  sky.tabIndex = 0;
  sky.setAttribute('aria-label', 'Snertu himininn eða notaðu örvatakkana og Enter til að tengja stjörnur.');
  let cursor = null,
    previous = null;
  const hint = add('p', drawing, 'fest-hint');
  // Each selected friend has a lamp lit by its first note. These stars
  // are not part of the drawing saved in the book and photo.
  const lamps = add('div', drawing, 'fest-lamps');
  lamps.setAttribute('aria-label', 'Hljómsveitin mín');
  const stars = FRIENDS.map(({ name, colour }, i) => {
    const lamp = add('span', lamps, '', '★');
    lamp.style.setProperty('--friend', colour);
    lamp.setAttribute('aria-label', name + ' – ' + instruments[i]);
    const face = add('img', lamp, '');
    face.src = keys[i].firstElementChild.src;
    face.alt = '';
    return lamp;
  });
  const tools = add('div', drawing, 'fest-tools');
  const undo = button(tools, '↶  Afturkalla', () => {
    if (points.length) points.pop();
    else if (previous) {
      points = previous;
      previous = null;
    }
    save();
  });
  const listen = button(tools, '▶  Spila', () => {
    if (noteStart != null) {
      stop();
      return;
    }
    next = 0;
    score = constellationScore(points, music.active);
    stars.forEach((star, i) => {
      star.hidden = !music.active.has(i);
      star.classList.remove('lit', 'playing');
    });
    noteStart = s.time;
    listen.textContent = 'Ⅱ  Stöðva';
  });
  const clear = button(tools, 'Ný mynd', () => {
    previous = points;
    points = [];
    save();
  });
  const note = (p) => s.sfx('starBell', { frequency: pitchOf(p), level: 0.85, pan: (p[0] - 0.5) * 1.3 });
  const paint = (at = -1) => {
    const ctx = sky.getContext('2d');
    ctx.clearRect(0, 0, sky.width, sky.height);
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = 'rgba(215,231,255,' + (0.26 + 0.27 * Math.cos(i * 0.4)) + ')';
      ctx.fillRect((i * 767.25) % 1080, (i * i * 93.23) % 450, (i % 3) + 1, (i % 3) + 1);
    }
    drawLines(ctx, points, 0, 0, 1080, 450, at);
    const finale = noteStart != null && next > points.length;
    hint.hidden = finale;
    lamps.hidden = !finale;
    hint.textContent =
      points.length === 16
        ? 'Stjörnumyndin er full. Spilaðu lagið þitt!'
        : points.length
          ? 'Stjörnurnar þínar sjást á hátíðarmyndinni.'
          : 'Snertu himininn og búðu til lag úr stjörnum.';
    clear.disabled = listen.disabled = !points.length;
    undo.disabled = !points.length && !previous;
    undo.textContent = !points.length && previous ? '↶  Fá myndina aftur' : '↶  Afturkalla';
    if (cursor && points.length < 16) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cursor[0] * sky.width, cursor[1] * sky.height, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  function stop() {
    noteStart = null;
    score = [];
    listen.textContent = '▶  Spila';
    paint();
  }
  function save() {
    stop();
    s.journal.setConstellation(points);
  }
  function place(p) {
    if (points.length >= 16) return;
    points.push(p);
    note(p);
    save();
  }
  const limit = (v, pad) => Math.max(pad, Math.min(1 - pad, v));
  sky.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    cursor ??= [0.5, 0.5];
    const [x, y] = cursor;
    if (event.key === 'Enter' || event.key === ' ') {
      if (!event.repeat) place([...cursor]);
      return;
    }
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    cursor = [limit(x + dx / 20, 0.025), limit(y + dy / 10, 0.06)];
    paint();
  });
  sky.addEventListener('blur', () => {
    cursor = null;
    paint();
  });
  sky.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || points.length >= 16) return;
    const rect = sky.getBoundingClientRect();
    cursor = null;
    const p = [
      limit((event.clientX - rect.left) / rect.width, 0.025),
      limit((event.clientY - rect.top) / rect.height, 0.06),
    ];
    place(p);
  });

  const photo = panes[2];
  const print = add('img', photo, 'fest-print');
  print.alt = 'Egill og vinirnir á Stjörnuhátíðinni';
  const photoTools = add('div', photo, 'fest-tools');
  let cameraAt = null;
  const shutter = button(photoTools, 'Taka mynd', () => {
    if (cameraAt != null) return;
    status.textContent = '';
    cameraAt = s.time;
    shutter.disabled = true;
    s.sfx('starBell', { frequency: 523.25 });
  });
  const download = add('a', photoTools, 'fest-download', 'Vista mynd');
  download.download = 'Stjornuhatid-Egill.png';
  const repeat = button(photoTools, 'Önnur mynd', () => resetPhoto());
  function resetPhoto() {
    cameraAt = null;
    shutter.disabled = false;
    shutter.hidden = false;
    shutter.textContent = 'Taka mynd';
    print.hidden = download.hidden = repeat.hidden = true;
    print.removeAttribute('src');
    download.removeAttribute('href');
  }
  const status = add('div', root, 'fest-status');
  status.setAttribute('aria-live', 'polite');
  const back = button(root, '← Til baka', () => mode >= 0 ? select(-1) : leaveShow(), 'fest-back');
  function backKey(event) {
    if (event.key !== 'Escape' || mode < 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    select(-1);
  }
  function select(i) {
    if (mode === i) return;
    const previous = mode;
    mode = i;
    focus = -1;
    root.classList.toggle('choosing', i < 0);
    tabs.hidden = title.hidden = i >= 0;
    back.hidden = framed && i < 0;
    if (i < 0) buttons[previous]?.focus?.({preventScroll:true});
    panes.forEach((pane, k) => {
      pane.hidden = k !== i;
    });
    stop();
    resetPhoto();
    status.textContent = '';
    c.stands.party = i === 2 ? arranged : normal;
    for (const [who, spot] of Object.entries(c.stands.party)) {
      c[who].raw.place(...spot.at, spot.heading);
    }
    // Give the child's own stars the middle of the sky on the keepsake.
    const showCentre = !(i === 2 && points.length);
    c.figures.set('uggedla', { level: showCentre ? 1 : 0 });
    c.stars.uggedla.sprite.visible = showCentre;
    shot(c, i === 2);
    c.studioMode = modes[i] ?? null;
  }
  doc.body.append(root);
  win?.addEventListener('keydown', backKey, true);
  select(-1);
  return {
    frame(dt) {
      if (mode === 0) {
        music.step(dt);
        c.frame(72 + (music.beat % 64));
        keys.forEach((key, i) => key.classList.toggle('hit', s.time - played[i] < 0.2));
        if (focus !== -1 && s.time - since > 2.1) {
          shot(c, false);
          focus = -1;
        }
      } else if (mode === 1) {
        if (noteStart != null) {
          const t = s.time - noteStart;
          const solo = points.length * .43;
          const step = t < solo ? Math.floor(t / .43) : points.length + Math.floor((t - solo) / (stepLength * 2));
          // A slow frame skips missed notes instead of playing a loud backlog.
          if (step < next) return;
          next = step + 1;
          if (step < points.length) {
            note(points[step]);
            paint(step);
          } else {
            const event = score[step - points.length];
            if (!event) { stop(); return; }
            playStar(s, event);
            for (const lamp of stars) lamp.classList.remove('playing');
            for (const i of event.voices) stars[i].classList.add('lit', 'playing');
            paint(event.index);
          }
        }
      } else {
        age += dt;
        c.frame(76 + ((age * 0.75) % 3));
        if (cameraAt != null) {
          const left = Math.ceil(2 - (s.time - cameraAt));
          shutter.textContent = String(Math.max(1, left));
          if (left <= 0) {
            cameraAt = null;
            try {
              print.src = download.href = photograph(c, doc, points);
              shutter.hidden = true;
              print.hidden = download.hidden = repeat.hidden = false;
              s.sfx('starClaim');
            } catch {
              resetPhoto();
              status.textContent = 'Myndin náðist ekki. Prófaðu aftur.';
            }
          }
        }
      }
    },
    dispose() {
      win?.removeEventListener('keydown', backKey, true);
      root.remove();
    },
  };
}

export const chapter = {
  ...party,
  id: 'stjornusmidja',
  title: 'Stjörnuhátíðin',
  lines: {},
  *script(s) {
    const c = festivalStudio(s);
    let ui;
    try {
      shot(c, false);
      yield s.ready();
      ui = studioControls(c, c.world.page ?? document);
      yield s.fade(0, 0.45);
      let last = s.time;
      for (;;) {
        ui.frame(s.time - last);
        last = s.time;
        yield;
      }
    } finally {
      ui?.dispose();
      c.close();
    }
  },
};
