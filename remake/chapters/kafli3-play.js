// Interactions share the scene's clock, camera and hit testing. Help follows inactivity,
// so a child trying things never loses the wheel to a timer. No reading is required.
import * as T from 'three';
import { sparkleBurst } from '../world/props/sparkles.js';
import { wave, wet } from './kafli2-swim.js';
import { stomp } from './kafli3-island.js';
import { mouthOf, tailSwish } from './kafli3-thorsedla.js';
import { kickLeaves } from './kafli3-land.js';

const V = T.Vector3;
const { clamp, smoothstep } = T.MathUtils;
export const bone = (c, name) => (out) => c.thorsedla.raw.model.getObjectByName(name).getWorldPosition(out);
export const spot = (id, point, radius = 1) => ({ id, point, radius });
export const here = (c, p) => c.world.resolvePoint(p, new V());
export function* line(c, id) {
  yield* c.say(id.split('_')[0], 'k3_' + id, { listen: !c.travelling });
}
export function* animate(c, seconds, fn) {
  const start = c.s.time;
  for (;;) {
    const t = Math.min(1, (c.s.time - start) / seconds);
    fn(smoothstep(t, 0, 1), t);
    if (t >= 1) return;
    yield;
  }
}
export function* shot(c, view) {
  const gap = c.lastValleyCut + 2.55 - c.s.time;
  if (gap > 0) yield c.s.wait(gap);
  c.s.camera.cut(view);
  c.lastValleyCut = c.s.time;
}
// Keep the ground in reach while choosing the next step. Once walking, cut to the
// rider or the waterline. Each cut is tied to a landmark, not to a number of taps.
export function walkView(c, view) {
  const a = c.thorsedla.raw.root.position, rider = c.egill.raw;
  const start = c.s.time;
  const progress = () => c.reduced ? .5 : smoothstep(c.s.time - start, 0, 4.5);
  const impact = () => {
    const age = c.s.time - (c.trek.impact ?? -10);
    return c.reduced || age > .5 ? 0 : .062 * Math.sin(age * 36) * Math.exp(-age * 7);
  };
  if (view === 'shoulder' || view === 'ahead') {
    const eyes = view === 'ahead';
    // Level horizon. Use the seat's position but never inherit the skull's rotation.
    const atHead = (out, x, y, z) => {
      rider.headPosition(out);
      out.x += x;
      out.y += y;
      out.z += z;
      return out;
    };
    return {
      position: (out) => eyes ? atHead(out, -.04, .025, -.21) : atHead(out, -3.16 + .55 * progress(), 1.12, .94 - .24 * progress()),
      target: (out) => eyes ? atHead(out, 11, -4.32, -1.66) : atHead(out, 9, -1.84, .62),
      fov: eyes ? 59 : 51,
      aerial: true,
      label: eyes ? 'Með augum Egils' : 'Yfir öxl Egils',
    };
  }
  if (view === 'water') {
    return {
      position: (out) => out.set(a.x + 10.66 - progress() * 1.6, .84 + impact(), a.z + 9.85),
      target: (out) => out.set(a.x + 4.14, 2.98, a.z),
      fov: 52,
      label: 'Við vatnsborðið',
    };
  }
  if (view === 'faces') {
    return {
      position: (out) => {
        rider.headPosition(out);
        out.x += 5.35;
        out.y += 1.45 - progress() * .86;
        out.z += 1.66 + progress() * .92;
        return out;
      },
      target: (out) => {
        rider.headPosition(out);
        out.y -= .76;
        return out;
      },
      fov: 37,
      aerial: true,
      label: 'Framan á Þórseðlu',
    };
  }
  const [x, y, z, fov, label] = {
    reeds: [13, 6.36, 15.9, 45, 'Í sefinu'],
    frogs: [-4.8, 12.8, 15.4, 47, 'Yfir liljublöðunum'],
    forest: [10.3, 5.82, 15.1, 47, 'Meðfram læknum'],
    branch: [5.8, 9.45, 18.5, 46, 'Út að Spegilvatni'],
  }[view];
  return {
    position: (out) => out.set(a.x + x - progress() * 1.23, y + impact(), a.z + z),
    target: (out) => out.set(a.x + 3.12, 4.1, a.z),
    fov,
    aerial: true,
    label,
  };
}

export function cue(c, prompt) {
  const doc = c.world.page ?? globalThis.document;
  if (!doc?.body?.append) return;
  const ui = doc.createElement('div');
  ui.className = 'k3-prompt';
  ui.setAttribute('role', 'status');
  const words = doc.createElement('span');
  words.textContent = prompt;
  const hint = doc.createElement('i');
  hint.setAttribute('aria-hidden', 'true');
  ui.append(words, hint);
  doc.body.append(ui);
  return {
    remove: () => ui.remove(),
    track(p, age) {
      const screen = p.clone().project(c.world.camera);
      const v = screen.z < 1 && Math.abs(screen.x) < .98 && Math.abs(screen.y) < .96;
      hint.hidden = !v;
      if (v) {
        hint.style.left = (50 + 50 * screen.x) + '%';
        hint.style.top = (50 - 50 * screen.y) + '%';
        hint.style.transform = 'translate(-50%, -50%) scale(' + (c.reduced ? 1 : 1 + .105 * Math.sin(age * 4)) + ')';
      }
    },
  };
}

export function* ask(c, action, prompt, targets, options = {}) {
  const { s, world, trek } = c;
  const { hint = 0, after = 3, help = 14, drag, tap, done, voice } = options;
  const unhear = [], start = s.time;
  let value = null, last = start, glint = start + 1.25, called = false;
  const ui = cue(c, prompt);
  const ready = () => value === null && !s.journal.isOpen && !world.clock?.paused;
  const finish = (answer) => {
    if (answer != null && answer !== false) value = answer;
  };
  const names = targets.map((t) => 'dal-' + t.id);
  const goal = targets[hint];
  trek.action = action;
  trek.targets = targets;
  (trek.log ??= []).push({ action, at: start });
  try {
    targets.forEach((t, i) => {
      s.target(names[i], { point: t.point, radius: t.radius });
      unhear.push(s.onTap(names[i], () => {
        if (ready()) finish(t.id);
      }));
    });
    if (tap) {
      unhear.push(s.onTap(null, (e) => {
        if (ready()) {
          last = s.time;
          finish(tap(e));
        }
      }));
    }
    if (drag) {
      unhear.push(s.onDrag((e) => {
        if (!ready() || e.phase === 'end') return;
        if (e.dx || e.dy) last = s.time;
        finish(drag(e));
      }));
    }
    while (value === null) {
      if (done?.()) {
        value = goal.id;
        break;
      }
      const t = s.time - start;
      if (!called && voice && t >= 7 && !s.seeking) {
        called = true;
        yield* line(c, voice);
        if (value !== null) break;
      }
      if (t >= after && goal) ui?.track(here(c, goal.point), t);
      if (goal && s.time >= glint) {
        const p = here(c, goal.point);
        sparkleBurst(world, p, {
          size: .18,
          count: c.reduced ? 4 : 11,
          duration: 1,
          spread: Math.min(goal.radius, .66),
          colour: '#ffdf77',
        });
        glint = s.time + 2.46;
      }
      if (s.time - last >= (s.seeking ? 2 : help)) {
        value = options.auto ?? goal.id;
        trek.helped++;
        break;
      }
      yield;
    }
  } finally {
    ui?.remove();
    for (const stop of unhear) stop();
    for (const name of names) s.target(name, null);
    trek.action = null;
    trek.targets = [];
  }
  return value;
}

function ray(c, { x, y }) {
  const { width, height } = c.world.renderer.domElement.getBoundingClientRect();
  const r = new T.Raycaster();
  r.setFromCamera({ x: x * 2 / width - 1, y: 1 - y * 2 / height }, c.world.camera);
  return r.ray;
}

export function dragHeight(c, event) {
  const h = c.world.renderer.domElement.getBoundingClientRect().height;
  const next = clamp(c.trek.goal - event.dy / (h * .44), 0, 1);
  if (Math.abs(next - c.trek.goal) > .001 && c.s.time - (c.trek.tone ?? -1) > .38) {
    c.s.sfx('pearl', { index: Math.floor(next * 4) });
    c.trek.tone = c.s.time;
  }
  c.trek.goal = next;
}
export function* stretch(c, action, prompt, goal, id = 'up', point = null) {
  const t = c.trek, up = goal > .5;
  const finger = point ?? ((out) => {
    c.thorsedla.raw.headPosition(out);
    out.y += up ? 1.26 : -1.15;
    return out;
  });
  const drag = (e) => {
    dragHeight(c, e);
  };
  // Accept a complete stroke immediately. The neck catches up at its own speed below.
  const done = () => up ? t.goal >= goal - .05 : t.goal <= goal + .05;
  yield* ask(c, action, prompt, [spot(id, finger, 1.88)], {
    done,
    drag,
    help: 15,
    tap: ({ y }) => {
      const { height } = c.world.renderer.domElement.getBoundingClientRect();
      if ((y < height * .5) === up) return id;
    },
  });
  t.goal = goal;
  yield c.s.until(() => Math.abs(t.height - goal) < .01);
  c.s.sfx('littleLight');
}

function stompWater(c, p) {
  const { s, trek } = c;
  if (s.time - (trek.lastSplash ?? -2) < .38) return;
  trek.lastSplash = s.time;
  stomp(c, 'FrontFootR');
  wave(c, p, 2.1, 'finger-wave');
  wet(c, p, 1.34, 'toe-spray');
  s.sfx('splash', { level: .68 });
}

function explore(c, e) {
  const { s, world, trek: t } = c;
  const her = c.thorsedla.raw, r = ray(c, e);
  const close = (p, d) => r.distanceToPoint(p) < d;
  if ([3, 5, 7].some((i) => close(here(c, bone(c, 'Tail' + i)), 1.64))) {
    s.after(0, () => tailSwish(s, c));
    s.sfx('treeRustle', { drops: true });
    const p = here(c, bone(c, 'Tail5'));
    c.ripple(p, 4);
    kickLeaves(c, p);
    return;
  }
  if (
    close(her.centre(new V()), 2.3) || close(her.headPosition(new V()), 1.13) ||
    [2, 3, 4, 5].some((i) => close(here(c, bone(c, 'Neck' + i)), .94))
  ) {
    her.blink();
    s.sfx('thorsedlaCall');
    sparkleBurst(world, her.headPosition(new V()).add(new V(0, .69, 0)), { size: .2, count: 16, spread: 1.04 });
    return;
  }
  const p = r.intersectPlane(new T.Plane(new V(0, 1, 0), 0), new V());
  const a = her.root.position;
  if (!p || p.distanceTo(a) > 14) {
    t.goal = .98;
    const k = mouthOf(her);
    kickLeaves(c, k);
    her.talk({ text: 'namm namm', duration: 1.2 });
    s.sfx('chew');
    return;
  }
  if (world.forest.water.depthAt(p.x, p.z) > .03) {
    stompWater(c, p);
    return;
  }
  return p;
}

// Keep Mosi on his own bank, even when a short tap turns her across the path.
// Beyond the trunks he leads. Resuming at the branch uses the very same landing.
export function mosiLane(x, z, leading) {
  return leading ? [x + 2.26, z + 5.45] : [x - 3.85, 5.1];
}

// A tap chooses the length of the stride and a point within the passable ribbon;
// the final few centimetres snap to the bank so the next puzzle has stable sight lines.
export function* travel(c, route) {
  const { s, thorsedla: her, mosi, trek: t } = c;
  const angles = {
    reeds: ['shoulder'],
    frogs: ['water'],
    forest: ['faces'],
    branch: ['shoulder', 'ahead'],
  }[t.place];
  const cut = function* (view) {
    yield* shot(c, walkView(c, view));
    t.view = view;
  };
  yield* cut(t.place);
  for (const [x, z] of route) {
    let angle = angles.shift();
    const end = new V(x, c.world.heightAt(x, z) + .19, z);
    const pos = her.raw.root.position;
    let dx = x - pos.x;
    while (Math.abs(dx) > .22) {
      if (t.view !== t.place) yield* cut(t.place);
      const forward = Math.sign(dx);
      const step = Math.min(6.6, Math.abs(dx));
      const mark = new V(pos.x + step * forward, 0, T.MathUtils.lerp(pos.z, z, step / Math.abs(dx)));
      mark.y = Math.max(0, c.world.heightAt(mark.x, mark.z)) + .22;
      const choice = yield* ask(c, 'walk', 'Snertu slóðina', [spot('step', mark, 1.6)], {
        after: 1.4,
        help: 10,
        drag: (e) => {
          dragHeight(c, e);
        },
        tap: (e) => explore(c, e),
      });
      const aim = choice === 'step' ? mark : choice;
      const portion = clamp((aim.x - pos.x) * forward, Math.min(2.6, step), step);
      const narrow = t.place === 'forest' || t.place === 'branch' || (t.place === 'frogs' && x === -10);
      const next = Math.abs(dx) - portion < 1.6 ? end : new V(
        pos.x + portion * forward,
        0,
        // The lanes by the trees are narrower than the neck's turning circle.
        T.MathUtils.lerp(pos.z, z, portion / Math.abs(dx)) +
          (narrow ? 0 : clamp(aim.z - mark.z, -.88, .88)),
      );
      // Start the walk on the tap even when the establishing shot still needs a moment.
      const trail = her.walkTo([next.x, next.z], { speed: 1.8, turnRate: 62, fade: .39 });
      // When Mosi has just slipped under the branch he waits on the far side.
      const bank = mosiLane(next.x, next.z, t.place === 'forest');
      const catchup = bank[0] > mosi.raw.root.position.x ? mosi.walkTo(bank, { speed: 2.24, turnRate: 80 }) : null;
      const off = s.onDrag((e) => {
        if (!s.journal.isOpen) dragHeight(c, e);
      });
      const free = s.onTap(null, (e) => {
        if (!s.journal.isOpen) explore(c, e);
      });
      try {
        if (angle) {
          yield* cut(angle);
          angle = null;
        }
        yield catchup ? s.all(trail, catchup) : trail;
      } finally {
        off();
        free();
      }
      if (!t.first && x < -20) {
        t.first = true;
        yield* line(c, 'mosi_one');
        yield* line(c, 'thorsedla_neck');
      }
      dx = x - pos.x;
    }
  }
  yield her.turnTo(0, { rate: 54 });
  yield mosi.turnTo(0, { rate: 70 });
  t.view = null;
}
