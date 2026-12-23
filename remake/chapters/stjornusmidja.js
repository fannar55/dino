// Stjörnuhátíðin in the book opens directly on the child's saved sky.
import { festivalStudio, party } from './hatid.js';
import { floorPoint } from './hatid-route.js';
import { pitchOf } from './hatid-pitches.js';
import { leaveShow } from '../engine/book/show-player.js';

const NOTE_SECONDS = 0.43;
const MAX_STARS = 16;

function shot(c) {
  const [x, z] = floorPoint(0, -32);
  const [tx, tz] = floorPoint(0, -4);
  c.shotLabel = 'rehearsal';
  c.s.camera.cut(
    { position: [x, 3.38, z], target: [tx, 6.3, tz], label: c.shotLabel, fov: 49 },
    { check: false }
  );
}

function drawLines(ctx, points, w, h, focus) {
  ctx.save();
  ctx.shadowColor = '#81c9ff';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = '#a9e0ff';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [u, v] of points) ctx.lineTo(u * w, v * h);
  ctx.stroke();
  points.forEach(([u, v], i) => {
    const size = (i === focus ? 1.65 : 1) * Math.min(w / 40, h / 26, 17);
    ctx.fillStyle = i === focus ? '#fff' : '#ffdf77';
    ctx.shadowColor = '#ffb635';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5,
        r = size * (j % 2 ? 0.5 : 1);
      ctx.lineTo(u * w + r * Math.sin(a), v * h - r * Math.cos(a));
    }
    ctx.fill();
  });
  ctx.restore();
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
  root.setAttribute('aria-label', 'Teikna stjörnur');
  const drawing = add('div', root, 'fest-drawing');
  let points = s.journal.constellation;
  let noteStart = null, next = 0;
  const sky = add('canvas', drawing, 'fest-sky');
  sky.tabIndex = 0;
  sky.setAttribute('aria-label', 'Snertu himininn eða notaðu örvatakkana og Enter til að tengja stjörnur.');
  let cursor = null,
    previous = null;
  const hint = add('p', drawing, 'fest-hint');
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
    if (!points.length) return;
    next = 0;
    noteStart = s.time;
    listen.textContent = '■  Stöðva';
  }, 'fest-play');
  const clear = button(tools, 'Ný teikning', () => {
    if (!points.length) return;
    previous = points;
    points = [];
    save();
  });
  const note = (p) => s.sfx('starBell', { frequency: pitchOf(p), level: 0.85, pan: (p[0] - 0.5) * 1.3 });
  const paint = () => {
    const ctx = sky.getContext('2d');
    ctx.clearRect(0, 0, sky.width, sky.height);
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = 'rgba(215,231,255,' + (0.26 + 0.27 * Math.cos(i * 0.4)) + ')';
      ctx.fillRect((i * 767.25) % sky.width, (i * i * 93.23) % sky.height, (i % 3) + 1, (i % 3) + 1);
    }
    drawLines(ctx, points, sky.width, sky.height, noteStart == null ? -1 : next - 1);
    hint.textContent = noteStart != null
      ? 'Stjörnurnar spila lagið þitt!'
      : points.length === MAX_STARS
        ? 'Stjörnumyndin er full. Spilaðu lagið þitt!'
        : points.length
          ? 'Bættu við stjörnu eða spilaðu lagið.'
          : 'Snertu himininn og búðu til lag úr stjörnum.';
    clear.disabled = listen.disabled = !points.length;
    undo.disabled = !points.length && !previous;
    undo.textContent = !points.length && previous ? '↶  Fá aftur' : '↶  Afturkalla';
    if (cursor && points.length < MAX_STARS) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cursor[0] * sky.width, cursor[1] * sky.height, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  function stop() {
    noteStart = null;
    listen.textContent = '▶  Spila';
    paint();
  }
  function save() {
    stop();
    s.journal.setConstellation(points);
  }
  function place(p) {
    if (points.length >= MAX_STARS) return;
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
    if (event.button !== 0 || points.length >= MAX_STARS) return;
    const rect = sky.getBoundingClientRect();
    cursor = null;
    const p = [
      limit((event.clientX - rect.left) / rect.width, 0.025),
      limit((event.clientY - rect.top) / rect.height, 0.06),
    ];
    place(p);
  });

  // Inside the book, its close button and Escape both ask before leaving.
  if (!framed) button(root, '← Til baka', () => leaveShow(win), 'fest-back');
  doc.body.append(root);
  // Match the visible sky without stretching individual stars or increasing
  // the tablet's pixel budget. Saved coordinates stay relative to the sky.
  function resize() {
    const width = sky.clientWidth || 1080, height = sky.clientHeight || 450;
    const scale = Math.sqrt((1080 * 450) / (width * height));
    sky.width = Math.round(width * scale);
    sky.height = Math.round(height * scale);
    paint();
  }
  resize();
  win?.addEventListener?.('resize', resize);
  return {
    frame() {
      if (noteStart == null) return;
      // Use the scene clock so pausing never doubles a note or plays a backlog.
      const step = Math.floor((s.time - noteStart) / NOTE_SECONDS);
      if (step < next) return;
      if (step >= points.length) return stop();
      next = step + 1;
      note(points[step]);
      paint();
    },
    dispose() {
      win?.removeEventListener?.('resize', resize);
      noteStart = null;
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
      shot(c);
      yield s.ready();
      ui = studioControls(c, c.world.page ?? document);
      yield s.fade(0, 0.45);
      for (;;) {
        ui.frame();
        yield;
      }
    } finally {
      ui?.dispose();
      c.close();
    }
  },
};
