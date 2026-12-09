// Ferðin til baka's layers on the page (the playtest of 2026-12-09, tester "lokin", findings 3 to 5): the song's words against the
// photographs while those move. A photograph rises from below and sinks away below (spec §4), and the lines stand low beside Egill,
// under the photographs' places (spec §5): so every photograph crosses a line's place on its way in and on its way out, on both
// screens, and no place or path of the approved picture keeps them apart. What keeps the words whole to read is their layer: the
// photographs are one layer of their own, first on the ride's page, and the names and the words lie over it. (Before the fix a
// frame's own z-index, which orders a stop's three among themselves, lifted it over the words: "því leiðin kallar" and "risaeðlum"
// stood under the sinking photographs at 56 s and 136 s.)
// Lean: the layer, what crosses what and when (measured on the frames as the page draws them), and how long a word is past an edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SECONDS } from '../chapters/ferdin-score.js';
import { LYRICS, placeOf, textAt, wordBoxAt } from '../chapters/ferdin-words.js';
import { PHOTOS, PHOTO, photosAt, createPhotos } from '../chapters/ferdin-photos.js';
import { FakeDocument } from './fake-dom.mjs';

const FRAME = 1 / 30;
const ASPECTS = [1.6, 0.625]; // 1280x800 and 800x1280
const tick = () => new Promise(resolve => setImmediate(resolve));
const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const ruleOf = selector => {
  const found = css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.]/g, '\\.')}\\s*\\{([^}]*)\\}`));
  assert.ok(found, `style.css has ${selector}`);
  return found[1];
};
const f3 = box => box.map(v => v.toFixed(3)).join(' ');
const INSIDE = 0.005; // of the frame's height: how far a word's box may reach under a standing photograph's turned corner

/** The photographs' page with every wanted photograph decoded at once: update, let the loads land, update again. */
async function pageAt(photos, t) {
  photos.update(t);
  await tick();
  photos.update(t);
}
/**
 * A frame's four corners in the screen's own shape (x in frame widths times the aspect, y in frame heights), as its styles draw
 * it: its place in per cent of the frame, moved by translateY (per cent of its own height) and turned round its origin (style.css:
 * 50% 60%).
 */
function cornersOf(frame, aspect, origin) {
  const pct = value => Number(String(value).replace('%', '')) / 100;
  const [x, y, w, h] = [pct(frame.style.left), pct(frame.style.top), pct(frame.style.width), pct(frame.style.height)];
  const [, lift, turn] = frame.style.transform.match(/^translateY\((-?[\d.]+)%\) rotate\((-?[\d.]+)deg\)$/);
  const a = Number(turn) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const ox = (x + origin[0] * w) * aspect, oy = y + origin[1] * h + Number(lift) / 100 * h;
  return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => {
    const dx = (u - origin[0]) * w * aspect, dy = (v - origin[1]) * h;
    return [ox + dx * c - dy * s, oy + dx * s + dy * c];
  });
}
/** Does a turned frame (its corners) meet an upright box ([x0, y0, x1, y1] in fractions of the frame)? By separating axes. */
function quadMeets(corners, box, aspect) {
  const theirs = [[box[0] * aspect, box[1]], [box[2] * aspect, box[1]], [box[2] * aspect, box[3]], [box[0] * aspect, box[3]]];
  const edge = (p, q) => { const d = [q[0] - p[0], q[1] - p[1]]; return [-d[1], d[0]]; };
  const axes = [[1, 0], [0, 1], edge(corners[0], corners[1]), edge(corners[1], corners[2])];
  return axes.every(([ax, ay]) => {
    const span = points => { const on = points.map(([px, py]) => px * ax + py * ay); return [Math.min(...on), Math.max(...on)]; };
    const [a0, a1] = span(corners), [b0, b1] = span(theirs);
    return a0 < b1 && b0 < a1;
  });
}

test('the photographs are one layer of their own, first on the ride\'s page: a frame\'s own order among its stop\'s three never lifts it over the names or the song\'s words', async () => {
  const photos = createPhotos(new FakeDocument(), { base: '', aspect: 1.6, load: async () => ({}) });
  await pageAt(photos, 80); // Flugeðla's stop: all three are up
  const frames = photos.element.children.filter(frame => frame.getAttribute('data-photo').startsWith('flugedla-'));
  // the third is laid over the first: each frame has its own order, 1 to 3 ...
  assert.deepEqual(frames.map(frame => [frame.getAttribute('data-photo'), frame.style.zIndex]).sort(), [['flugedla-1', '1'], ['flugedla-2', '2'], ['flugedla-3', '3']]);
  // ... and the layer holds that order to itself (a placed element with a z-index is a stacking context of its own, at the page's
  // own level): without it a frame's 1 to 3 is weighed against the words, whose layer has none, and the frame wins
  assert.equal(photos.element.style.zIndex, '0', 'the photographs\' layer keeps its frames\' order to itself');
  assert.match(ruleOf('.ferdin-myndir'), /position:\s*absolute/, 'the layer is placed, so its z-index counts');
  assert.match(ruleOf('.ferdin-mynd'), /transform-origin:\s*50% 60%/);
  // the names and the words have no order of their own: they lie over the photographs because they come after them on the page
  for (const selector of ['.ferdin-texti', '.ferdin-ljod', '.ferdin-ord', '.ferdin-nafn']) assert.doesNotMatch(ruleOf(selector), /z-index/, selector);
  const ride = fs.readFileSync(new URL('../chapters/ferdin-ride.js', import.meta.url), 'utf8');
  assert.match(ride, /root\.append\(photos\.element, stops\.element, stops\.mosiName, text\.element\)/, 'the photographs first, then the names, then the words');
  photos.dispose();
});

test('wide and upright, every 1/30 s: a seen word meets a photograph only while that one is on its way in or out, never one in its place (its tilt counted); the playtest\'s two moments are such crossings', async () => {
  const origin = [0.5, 0.6];
  for (const aspect of ASPECTS) {
    const photos = createPhotos(new FakeDocument(), { base: '', aspect, load: async () => ({}) });
    const crossings = new Map(); // 'line "word" x photo, rising | sinking' -> [first second, last second]
    let standing = 0;
    for (let t = 0; t < SECONDS; t += FRAME) {
      const shown = textAt(t, aspect);
      const up = photosAt(t);
      if (!shown.length || !up.length) continue;
      await pageAt(photos, t);
      const frames = up.map(state => {
        const frame = photos.element.children.find(one => one.getAttribute('data-photo') === state.id);
        assert.ok(frame, `${state.id} is on the page at ${t.toFixed(2)} s`);
        return { id: state.id, u: state.u, seen: Number(frame.style.opacity) > 0.03, corners: cornersOf(frame, aspect, origin) };
      });
      for (const state of shown) {
        const place = placeOf(state.id, aspect);
        state.words.forEach((w, i) => {
          if (!(w.o * state.opacity > 0.03)) return;
          const box = wordBoxAt(place, state, i);
          for (const frame of frames) {
            if (!frame.seen || !quadMeets(frame.corners, box, aspect)) continue;
            const what = `${state.id} "${place.words[i].text}" x ${frame.id}`;
            if (frame.u === 1) {
              // in its place: clear of the word's letters. A word's box is its em box's bound and the letters stand inside it, so a
              // box may reach INSIDE (half a hundredth of the frame's height) under a turned frame's corner and no further (measured
              // at 1280x800 and 800x1280: "gegnum" of chorus 2's last line 1 px under Kambeðla's second, a word in its effect 5 px)
              const inner = [box[0] + INSIDE / aspect, box[1] + INSIDE, box[2] - INSIDE / aspect, box[3] - INSIDE];
              if (quadMeets(frame.corners, inner, aspect)) { standing++; assert.fail(`${what}: the word is over a photograph in its place at ${t.toFixed(2)} s, ${aspect}: ${f3(box)}`); }
              continue;
            }
            const way = `${what}, ${frame.u < 1 ? 'rising' : 'sinking'}`;
            const run = crossings.get(way);
            if (run) run[1] = t; else crossings.set(way, [t, t]);
          }
        });
      }
    }
    assert.equal(standing, 0);
    // a crossing is as short as the photograph's own way: it rises in PHOTO.rise s and sinks in PHOTO.away s
    for (const [what, [from, to]] of crossings) assert.ok(to - from <= PHOTO.away, `${what}: ${from.toFixed(2)} to ${to.toFixed(2)} s at ${aspect}`);
    // the photographs cross the lines' places all through the ride (this is why the layer, and not a place, keeps the words whole)
    const lines = new Set([...crossings.keys()].map(what => what.split(' ')[0]));
    assert.ok(lines.size >= 15, `${lines.size} lines are crossed by a photograph at ${aspect}: ${[...lines]}`);
    if (aspect >= 1) {
      // the tester's stills: "því leiðin kallar" under the tracks' photographs at about 56 s, "risaeðlum" under Kambeðla's at about 136 s
      const tracks = crossings.get('pre1-4 "leiðin" x sporin-1, sinking'), kamb = crossings.get('chorus2-8 "risaeðlum" x kambedla-2, sinking');
      assert.ok(tracks && tracks[0] < 56.5 && tracks[1] > 56.5, `"leiðin" and the tracks' photograph: ${tracks}`);
      assert.ok(kamb && kamb[0] < 136.2 && kamb[1] > 136.2, `"risaeðlum" and Kambeðla's photograph: ${kamb}`);
    }
    photos.dispose();
  }
  assert.equal(PHOTOS.length, 22);
});

test('a word is past the screen\'s edge only while its effect brings it in, for under a quarter of a second; "áfram," is whole on the screen, lean and all, 0.3 s after it is sung', () => {
  for (const aspect of ASPECTS) {
    const past = new Map(); // 'line "word"' -> frames past an edge
    for (let t = 0; t < SECONDS; t += FRAME) {
      for (const state of textAt(t, aspect)) {
        const place = placeOf(state.id, aspect);
        state.words.forEach((w, i) => {
          if (!(w.o * state.opacity > 0.03)) return;
          const box = wordBoxAt(place, state, i);
          if (box[0] >= 0 && box[1] >= 0 && box[2] <= 1 && box[3] <= 1) return;
          const word = place.words[i];
          assert.ok(w.busy && t < word.at + 0.25, `${state.id} "${word.text}" past the edge at ${t.toFixed(2)} s, ${aspect}: ${f3(box)}`);
          past.set(`${state.id} "${word.text}"`, (past.get(`${state.id} "${word.text}"`) ?? 0) + 1);
        });
      }
    }
    for (const [what, frames] of past) assert.ok(frames * FRAME < 0.25, `${what} is past the edge for ${(frames * FRAME).toFixed(2)} s at ${aspect}`);
    // "Við hlaupum áfram,": the rushing words come from past the left edge (the tester's still at 70 s caught "áfram," on its way)
    // and are in their place 0.3 s after their note; they lean (a skew) until 0.5 s, and the lean too is inside the frame
    for (const line of LYRICS.filter(one => /^chorus\d-5$/.test(one.id))) {
      const place = placeOf(line.id, aspect);
      for (const i of [1, 2]) {
        const word = place.words[i];
        assert.equal(word.fx, 'rush');
        for (let u = 0.3; u <= 0.6; u += FRAME) {
          const state = textAt(word.at + u, aspect).find(one => one.id === line.id);
          const box = wordBoxAt(place, state, i);
          const lean = Math.tan(Math.abs(state.words[i].k) * Math.PI / 180) * (box[3] - box[1]) / 2 / aspect; // the skew's reach, in frame widths
          assert.ok(box[0] - lean >= 0.004 && box[2] + lean <= 0.996, `${line.id} "${word.text}" ${u.toFixed(2)} s after its note at ${aspect}: ${f3(box)}, lean ${lean.toFixed(4)}`);
        }
      }
    }
  }
});
