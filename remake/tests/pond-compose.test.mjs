import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave, TUNE_LENGTH } from '../engine/save.js';
import { composeTune } from '../chapters/kafli5-compose.js';
import { GROUPS } from '../chapters/kafli5-song.js';
import { FakeDocument } from './fake-dom.mjs';

function slot() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

function open(storage) {
  const save = createSave(storage);
  const page = new FakeDocument(), taps = new Map(), said = [], heard = [];
  const s = {
    time: 0,
    journal: {
      get tune() { return save.getTune(); }, get tuneBackup() { return save.getTuneBackup(); },
      setTune: (notes, backup) => save.setTune(notes, backup),
    },
    say(who, line) { said.push([who, line.audio]); },
    onTap(id, fn) { taps.set(id, fn); return () => taps.delete(id); },
  };
  const run = composeTune({ s, world: { page }, sloedla: { blink() {} } }, group => heard.push(GROUPS.indexOf(group)));
  run.next();
  const [undo, play, clear] = page.body.querySelector('.pond-controls').children;
  const cells = page.body.querySelector('.pond-score').children;
  return {
    save, undo, play, clear, cells, said, heard,
    add: index => taps.get('choir-' + GROUPS[index])(),
    step() { run.next(); s.time += .48; },
    close() {
      run.return();
      assert.equal(page.listenerCount('keydown'), 0);
      assert.equal(taps.size, 0);
      assert.equal(page.body.children.length, 0);
    },
  };
}

const press = button => {
  assert.equal(!!button.disabled, false);
  button.dispatchEvent(new Event('click'));
};

test('the first frog fills a beat with its own face and wakes the controls', () => {
  const p = open(slot());
  assert.ok(p.undo.hidden && p.clear.hidden && p.play.disabled);
  p.add(GROUPS.indexOf('frogs'));
  assert.equal(p.cells[0].dataset.singer, 'frogs');
  assert.match(p.cells[0].innerHTML, /<circle/);
  assert.ok(!p.undo.hidden && !p.clear.hidden && !p.play.disabled);
  press(p.undo);
  assert.ok(p.undo.hidden && p.clear.hidden && p.play.disabled);
  assert.equal(p.cells[0].dataset.singer, 'empty');
  p.close();
});

test('a cleared tune survives closing the game and book writes, and plays every note in order when recovered', () => {
  const storage = slot(), book = createSave(storage), tune = [0, 1, 4, 1, 3];
  const first = open(storage);
  tune.forEach(first.add);
  press(first.clear);
  assert.equal(first.undo.getAttribute('aria-label'), 'Fá lagið aftur');
  assert.ok(first.clear.disabled && first.play.disabled);
  first.close();
  book.addStar('k5_sloedla');
  assert.deepEqual(book.getTune(), []);
  book.getTuneBackup().pop();
  const next = open(storage);
  press(next.undo);
  assert.deepEqual(next.said, [['sloedla', 'k5_sloedla_aftur']]);
  assert.deepEqual(book.getTune(), tune);
  assert.deepEqual(book.getTuneBackup(), []);
  assert.deepEqual(next.save.get().stars, ['k5_sloedla']);
  press(next.play);
  for (let n = 0; n <= tune.length; n++) next.step();
  assert.deepEqual(next.heard, tune);
  next.close();
});

test('editing one animal in a full tune keeps the others and is undoable, including during playback', () => {
  const storage = slot(), tune = Array.from({ length: TUNE_LENGTH }, (_, i) => i % 5);
  const p = open(storage);
  tune.forEach(p.add);
  press(p.play);
  p.step();
  press(p.cells[4]);
  assert.equal(p.cells[4].getAttribute('aria-pressed'), 'true');
  p.add(0);
  assert.deepEqual(p.save.getTune(), tune.with(4, 0));
  assert.equal(p.cells[4].getAttribute('aria-pressed'), 'false');
  assert.equal(p.play.getAttribute('aria-label'), 'Spila lagið');
  press(p.undo);
  assert.deepEqual(p.save.getTune(), tune);
  press(p.cells[5]);
  press(p.cells[5]);
  p.add(3);
  assert.deepEqual(p.save.getTune(), tune, 'tapping the same note again cancels the edit');
  p.close();
});

test('the first tap after clearing cannot erase the old tune', () => {
  const storage = slot(), p = open(storage);
  [2,3].forEach(p.add);
  press(p.clear);
  p.add(1);
  p.close();
  const q = open(storage);
  press(q.undo);
  press(q.undo);
  assert.deepEqual(q.save.getTune(), [2,3]);
  q.close();
});
