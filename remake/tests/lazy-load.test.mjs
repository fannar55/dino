// The card games' lazy load (main.js): Eitt!, Veiddu and Háls og hali each import their own module and share one import of
// "Fjölspil" (engine/fjolspil/fjolspil.js) at the first tap. The second playtest's finding ("net", 2): that shared import failed
// once (a network blip), its failed promise was kept for good, and no card game opened again on that page, though the network was
// whole. A failed load is not remembered: the next tap asks again, under the SAME address (headless Edge 158 fetches a module again
// after its dynamic import failed, and a second address would run a module that did come a second time:
// qa/remake/lagfaeringar/skel2/import-retry.mjs), and what did load is never loaded or made twice.
// main.js is the page itself and cannot be imported here: this runs its own lines, cut out of the file, over a fake import.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const FJOLSPIL = './engine/fjolspil/fjolspil.js';
const EITT = './engine/eitt/table.js';
const VEIDDU = './engine/veiddu/table.js';

/**
 * main.js's own lines from the shared "Fjölspil" import to the two card games, over a fake import. `fails` says how many times
 * each address fails before it comes (as a browser's import() does: "Failed to fetch dynamically imported module").
 */
function page(fails = {}) {
  const main = read('main.js');
  const from = main.indexOf('let fjolspilInst = null;');
  const to = main.indexOf('// "Litla Yatzy við Mosa"');
  assert.ok(from > 0 && to > from, 'main.js has the lazy games after the book');
  const lines = main.slice(from, to);
  assert.equal((lines.match(/\bimport\(/g) ?? []).length, 3, 'the shared Fjölspil import and the two card games\' own');
  const left = { ...fails };
  const asks = [];
  const errors = [];
  const made = { fjolspil: [], eitt: [], veiddu: [] };
  const game = (kind, options) => {
    const g = { kind, options, isOpen: false, opens: 0, open() { this.isOpen = true; this.opens++; }, close() { this.isOpen = false; } };
    made[kind].push(g);
    return g;
  };
  const modules = {
    [FJOLSPIL]: { createFjolspil: () => { const f = { active: false, code: null, seats: { list: () => [] } }; made.fjolspil.push(f); return f; } },
    [EITT]: { createEittGame: (doc, options) => game('eitt', options) },
    [VEIDDU]: { createVeidduGame: (doc, options) => game('veiddu', options) },
  };
  const load = async url => {
    asks.push(url);
    await null;
    if (left[url] > 0) {
      left[url]--;
      throw new TypeError(`Failed to fetch dynamically imported module: http://127.0.0.1/remake/${url.slice(2)}`);
    }
    assert.ok(modules[url], `an address the page has: ${url}`);
    return modules[url];
  };
  const run = new Function('load', 'document', 'bookAudio', 'save', 'audio', 'output', 'theme', 'lines', 'playing', 'holdClock', 'hold', 'book', 'console', 'confirmExit',
    `${lines.replaceAll('import(', 'load(')}\nreturn { eitt, veiddu, fjolspil, loadFjolspil };`);
  const confirmExit = close => close();
  const got = run(load, {}, {}, {}, null, null, null, {}, false, () => {}, () => {}, { refresh() {} }, { error: (...said) => errors.push(said.map(String).join(' ')) }, confirmExit);
  const count = url => asks.filter(a => a === url).length;
  return { ...got, asks, errors, made, count, confirmExit };
}

test('Fjölspil fails to load once: that tap opens nothing, the next tap opens the game', async () => {
  const p = page({ [FJOLSPIL]: 1 });
  await p.eitt.open();
  assert.equal(p.eitt.isOpen, false, 'nothing opens');
  assert.equal(p.made.eitt.length, 0);
  assert.equal(p.errors.length, 1, 'said once in the console, and nothing to the child');
  assert.match(p.errors[0], /\[minigame\].*Failed to fetch dynamically imported module.*fjolspil\.js/);

  await p.eitt.open(); // the network is whole again
  assert.equal(p.errors.length, 1, 'nothing more is said');
  assert.equal(p.made.eitt.length, 1, 'the game is made');
  assert.equal(p.made.eitt[0].opens, 1, 'and opened');
  assert.equal(p.eitt.isOpen, true);
  assert.deepEqual(p.asks.filter(a => a === FJOLSPIL), [FJOLSPIL, FJOLSPIL], 'asked for again, under the same address');
  assert.equal(p.made.fjolspil.length, 1, 'one Fjölspil session');
  assert.equal(p.made.eitt[0].options.fjolspil, p.made.fjolspil[0], 'the game has it');
  assert.equal(p.fjolspil.active, false, 'and the page reads it');
});

test('the other card game opens too after Fjölspil failed once, with the same session', async () => {
  const p = page({ [FJOLSPIL]: 1 });
  await p.veiddu.open();
  assert.equal(p.veiddu.isOpen, false);
  await p.eitt.open();
  assert.equal(p.eitt.isOpen, true, 'Eitt! opens on the next tap');
  p.eitt.close();
  await p.veiddu.open();
  assert.equal(p.veiddu.isOpen, true, 'and Veiddu on its next');
  assert.equal(p.count(FJOLSPIL), 2, 'once failed, once come: no third import');
  assert.equal(p.made.fjolspil.length, 1);
  assert.equal(p.made.veiddu[0].options.fjolspil, p.made.eitt[0].options.fjolspil, 'both games share the one session');
});

test('a load that comes is asked for once: one import of each module, one game, one session', async () => {
  const p = page();
  await p.eitt.open();
  p.eitt.close();
  await p.eitt.open();
  p.eitt.close();
  await p.veiddu.open();
  p.veiddu.close();
  await p.eitt.open();
  await p.fjolspil.load();
  assert.deepEqual([p.count(FJOLSPIL), p.count(EITT), p.count(VEIDDU)], [1, 1, 1], 'each address once');
  assert.deepEqual([p.made.fjolspil.length, p.made.eitt.length, p.made.veiddu.length], [1, 1, 1], 'each thing made once');
  assert.equal(p.made.eitt[0].opens, 3, 'the one game opened each time');
  for (const game of [p.made.eitt[0], p.made.veiddu[0]]) assert.equal(game.options.confirmExit, p.confirmExit);
  assert.deepEqual(p.errors, []);
});

test('Fjölspil fails twice, then comes: two taps open nothing, the third opens the game', async () => {
  const p = page({ [FJOLSPIL]: 2 });
  await p.eitt.open();
  await p.eitt.open();
  assert.equal(p.eitt.isOpen, false, 'still nothing after two');
  assert.equal(p.errors.length, 2);
  await p.eitt.open();
  assert.equal(p.eitt.isOpen, true, 'the third opens it');
  assert.equal(p.count(FJOLSPIL), 3);
  assert.equal(p.made.fjolspil.length, 1);
  assert.equal(p.made.eitt.length, 1);
  await p.eitt.open(); // already open: nothing more
  assert.equal(p.count(FJOLSPIL), 3);
  assert.equal(p.made.eitt[0].opens, 1);
});

test('a game\'s own module fails once: the next tap opens it, and the Fjölspil that did come is not loaded or made again', async () => {
  const p = page({ [VEIDDU]: 1 });
  await p.veiddu.open();
  assert.equal(p.veiddu.isOpen, false);
  assert.equal(p.errors.length, 1);
  assert.match(p.errors[0], /veiddu\/table\.js/);
  assert.equal(p.made.fjolspil.length, 1, 'Fjölspil came on the first tap');
  await p.veiddu.open();
  assert.equal(p.veiddu.isOpen, true);
  assert.equal(p.count(VEIDDU), 2, 'the game\'s module asked for again, under the same address');
  assert.equal(p.count(FJOLSPIL), 1, 'Fjölspil not asked for again');
  assert.equal(p.made.fjolspil.length, 1, 'nor made again');
});

test('two games tapped while Fjölspil is still coming share the one import, and its failure is forgotten for both', async () => {
  const p = page({ [FJOLSPIL]: 1 });
  await Promise.all([p.eitt.open(), p.veiddu.open()]);
  assert.equal(p.count(FJOLSPIL), 1, 'one import for the two');
  assert.equal(p.eitt.isOpen || p.veiddu.isOpen, false);
  await p.veiddu.open();
  assert.equal(p.veiddu.isOpen, true);
  assert.equal(p.count(FJOLSPIL), 2);
  assert.equal(p.made.fjolspil.length, 1);
});

test('the page\'s own reader of Fjölspil (fjolspil.load) fails with the load and comes with the next', async () => {
  const p = page({ [FJOLSPIL]: 1 });
  await assert.rejects(p.fjolspil.load(), /Failed to fetch dynamically imported module/);
  assert.equal(p.fjolspil.active, false, 'no session yet: the page reads none');
  assert.deepEqual(p.fjolspil.seats.list(), []);
  const session = await p.fjolspil.load();
  assert.equal(session, p.made.fjolspil[0]);
  assert.equal(await p.fjolspil.load(), session, 'and the same one from then on');
  assert.equal(p.count(FJOLSPIL), 2);
});
