import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createMultiplayerIntro } from '../engine/fjolspil/intro.js';
import { createSave, STORY_COMPLETE } from '../engine/save.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { FakeElement } from './fake-dom.mjs';

const root = new URL('../', import.meta.url);
const lines = JSON.parse(readFileSync(new URL('assets/audio/book/lines-source.json', root)));
const games = {
  'yatzy-junior': ['saman', 'sima', 'yatzy'],
  eitt: ['saman', 'sima', 'eitt'],
  veiddu: ['saman', 'sima', 'eitt'],
  hals: ['simar', 'sima', 'hals'],
  sloedla: ['hljom', 'lag'],
};

function page() {
  const spoken = [], timers = new Map(), dialogs = [];
  let id = 0;
  const win = Object.assign(new EventTarget(), {
    HTMLDialogElement: class {},
    Audio: class {
      constructor(url) { this.src = url; }
      play() { spoken.push(this); return Promise.resolve(); }
      pause() { this.paused = true; }
      removeAttribute() {}
    },
    setTimeout(fn) { timers.set(++id, fn); return id; },
    clearTimeout(id) { timers.delete(id); },
    performance: { now: () => 123 },
  });
  const doc = Object.assign(new EventTarget(), {
    defaultView: win, hidden: false,
    body: { append: box => dialogs.push(box) },
    createElement(tag) {
      if (tag !== 'dialog') return new FakeElement(doc, tag);
      const nodes = new Map();
      return Object.assign(new EventTarget(), {
        dataset: {}, setAttribute() {},
        showModal() { this.open = true; },
        close() { this.open = false; },
        remove() { dialogs.splice(dialogs.indexOf(this), 1); },
        querySelector(sel) {
          if (sel === '.fi-invite' || sel === '.fi-solo') return nodes.get('.fi-choices').querySelector(sel);
          if (!nodes.has(sel)) nodes.set(sel, new FakeElement(doc));
          return nodes.get(sel);
        },
      });
    },
  });
  return { doc, spoken, timers, dialogs, click: selector => dialogs[0].querySelector(selector).dispatchEvent(new Event('click')) };
}

test('the first completed lesson of each multiplayer game speaks its own illustrated invitation once per save', async () => {
  const { doc, spoken, timers, dialogs, click } = page();
  const save = createSave(null);
  for (const [game, script] of Object.entries(games)) {
    const intro = createMultiplayerIntro(doc, game, { save });
    const done = intro.show();
    assert.equal(intro.show(), done);
    assert.equal(dialogs.length, 1);
    for (const id of script) {
      const box = dialogs[0];
      assert.equal(box.dataset.line, id);
      assert.ok(box.querySelector('.fi-art').innerHTML);
      const entry = lines.find(line => line.id === 'book_fj_' + id);
      assert.equal(box.querySelector('p').textContent, entry.text);
      assert.equal(entry.speaker, game === 'sloedla' ? 'sloedla' : 'mosi');
      const url = new URL(spoken.at(-1).src);
      assert.ok(url.href.endsWith('/' + entry.id + '.mp3'));
      assert.ok(statSync(url).size > 1000);
      click('.fi-next');
    }
    assert.equal(dialogs[0].querySelector('footer').hidden, true);
    assert.equal(dialogs[0].querySelector('.fi-choices').children.length, 2);
    click('.fi-solo');
    assert.equal(await done, false);
    assert.equal(intro.active, false);
    assert.equal(createMultiplayerIntro(doc, game, { save }).show(), undefined);
    assert.equal(timers.size + dialogs.length, 0);
  }
  assert.equal(save.get().seen.length, 5);
});

test('closing the game stops the guide, hiding the page pauses it, and only an explicit final tap opts into multiplayer', async () => {
  const { doc, spoken, timers, dialogs, click } = page();
  const save = createSave(null);
  const intro = createMultiplayerIntro(doc, 'sloedla', { save });
  const first = intro.show();
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.ok(spoken.at(-1).paused);
  assert.equal(timers.size, 0);
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(timers.size, 1);
  intro.cancel();
  assert.equal(await first, false);
  assert.deepEqual(save.get().seen, []);
  const second = intro.show();
  spoken.at(-1).onended();
  [...timers.values()][0]();
  const touch = () => Object.assign(new Event('click'), { detail: 1, clientX: 123, clientY: 123 });
  dialogs[0].querySelector('.fi-next').dispatchEvent(touch());
  dialogs[0].querySelector('.fi-invite').dispatchEvent(touch());
  assert.ok(intro.active, 'a repeated tap on the same spot does not accept an invitation');
  click('.fi-skip'); // the old text button must no longer hand the child off to the lobby
  assert.ok(intro.active);
  assert.equal(dialogs[0].querySelector('.fi-invite').getAttribute('aria-label'), 'Spilum saman');
  click('.fi-invite');
  assert.equal(await second, true);
  assert.equal(timers.size + dialogs.length, 0);
  const other = createMultiplayerIntro(doc, 'eitt', { save });
  const skipped = other.show();
  click('.fi-skip');
  assert.equal(await skipped, false);
  assert.equal(other.show(), undefined);
});

test('captions finish with no audio, and no new lessons are imposed after the journey', async () => {
  const { doc, timers, spoken, click } = page();
  const save = createSave(null);
  const done = createMultiplayerIntro(doc, 'hals', { save, muted: () => true }).show();
  for (let i = 0; i < 3; i++) [...timers.values()][0]();
  assert.equal(timers.size, 0, 'there is no deadline for choosing a player');
  click('.fi-solo');
  assert.equal(await done, false);
  for (const { star } of MAP_CHAPTERS) save.addStar(star);
  save.addSeen(STORY_COMPLETE);
  assert.equal(createMultiplayerIntro(doc, 'veiddu', { save }).show(), undefined);
  assert.equal(spoken.length, 0);
  assert.equal(createMultiplayerIntro(doc, 'minnisspil', { save: createSave(null) }).show(), undefined);
});
