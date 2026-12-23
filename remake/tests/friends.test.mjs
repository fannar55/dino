import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSave, forgetSave, defaultChapter } from '../engine/save.js';
import { createScheduler, until, wait } from '../engine/scene/scheduler.js';
import { askFriend, askBack, nameBird, canAskFriend, rememberPlates, plateTune, birdName, courage, remembers } from '../engine/friends/story.js';
import { friendEntry, QUESTIONS, ANSWERS, NAMES } from '../engine/friends/words.js';
import { createSfx } from '../engine/audio/sfx.js';
import { createFakeContext } from './fake-audio.mjs';
import { FakeDocument } from './fake-dom.mjs';
import { createFriendTalk } from '../engine/friends/ui.js';
import { mountainReply, mountainScore, tuneFor } from '../chapters/kafli6-score.js';

const read = rel => JSON.parse(fs.readFileSync(new URL('../assets/audio/' + rel, import.meta.url), 'utf8'));

test('the 21 topics, follow-ups, greetings and answers have the shipped text, sound and mouth timing', () => {
  const lines = read('lines.json');
  const source = new Map(['spyr','kafli1','kafli2','kafli5'].flatMap(set => read(set + '/lines-source.json')).map(e => [e.id, e]));
  const questions = Object.values(QUESTIONS).flat();
  assert.equal(questions.length, 21);
  assert.equal(new Set(questions.map(q => q.id)).size, 21);
  const recordings = read('spyr/lines-source.json');
  assert.equal(recordings.length, 70);
  const ids = new Set([...recordings.map(l => l.id), ...[...questions, ...ANSWERS, ...NAMES].flatMap(q => [q.ask, q.answer, q.after]).filter(Boolean)]);
  for (const id of ids) {
    const { audio, text, speaker } = friendEntry(id);
    assert.equal(audio, id);
    assert.equal(text, source.get(id).text);
    assert.equal(speaker, source.get(id).speaker);
    assert.ok(lines[id].duration > 0 && /[1-9a-f]/.test(lines[id].mouth), id);
    assert.ok(Math.abs(lines[id].mouth.length / 20 - lines[id].duration) < .17, id);
    assert.ok(fs.statSync(new URL('../' + lines[id].src, import.meta.url)).size > 1000, id);
  }
  assert.ok(QUESTIONS.gramedla.every(q => !q.answer && q.after));
});

function storageWith(data) {
  const map = new Map([['mosi-remake-v1', JSON.stringify(data)]]);
  return { getItem: id => map.get(id) ?? null, setItem: (id, value) => map.set(id, value), removeItem: id => map.delete(id) };
}
function encounter(save, choices = []) {
  const clock = createScheduler(), said = [], menus = [], open = new Set(), effects = [];
  const s = {
    journal: {
      get friendNotes() { return save.get().seen; },
      hasSeen: id => save.get().seen.includes(id), seen: id => save.addSeen(id),
    },
    until, wait, get time() { return clock.now; },
    say(speaker, entry) { assert.equal(entry.speaker, speaker); said.push(entry.audio); return wait(.2); },
    sfx(key, detail) { effects.push([key, detail]); },
  };
  const c = { world: { friendTalk: {
    open({ items }) {
      menus.push(items.map(q => q.id));
      const row = { choice: choices.shift() ?? null, close() { open.delete(row); } };
      open.add(row);
      return row;
    },
  } } };
  function run(script) {
    const job = clock.run(script);
    for (let i = 0; i < 1500 && !job.done; i++) clock.update(.05);
    assert.equal(job.error, undefined);
    assert.equal(job.done, true);
    assert.equal(open.size, 0);
    return job.value;
  }
  return { s, c, clock, said, menus, open, run, effects };
}

test('stories offer two topics, replace one with a follow-up, and never forget the earlier friend on a later save', () => {
  const storage = storageWith({ stars: ['k1_kambedla'], findings: ['old'], seen: ['formali'] });
  const a = createSave(storage), b = createSave(storage);
  const chapter = defaultChapter(a);
  for (const [friend, items] of Object.entries(QUESTIONS)) {
    const [one,two,three] = items.map(q => q.id);
    const { s, c, menus, run, said } = encounter(a, [one, three, two]);
    const calls = [];
    assert.equal(run(askFriend(s, c, friend, { *react(id, phase) { calls.push(id + phase); } })), true);
    assert.deepEqual(menus, [[one, two], [three, two], [two]]);
    assert.equal(calls.length, 9);
    for (const item of items) {
      assert.equal(remembers(b, item.id), true);
      assert.equal(said.filter(id => id === item.ask).length, 1);
    }
  }
  assert.deepEqual(b.get().stars, ['k1_kambedla']);
  assert.deepEqual(b.get().findings, ['old']);
  assert.equal(defaultChapter(b), chapter);
  b.setLastGame('hals');
  a.setReunionAt(19000);
  assert.equal(a.getLastGame(), 'hals');
  assert.equal(b.getReunionAt(), 19000);
  forgetSave(storage);
  a.setLastGame('eitt');
  assert.equal(createSave(storage).getLastGame(), null);
  assert.deepEqual(createSave(storage).get().seen, []);
});

test('a speaker reads just one question, then leaves the child as long as needed to choose', () => {
  const doc = new FakeDocument();
  const make = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = make(tag);
    node.isConnected = true;
    node.contains = child => node === child || node.findAll(e => e === child).length > 0;
    return node;
  };
  const save = createSave(null);
  const { s, c, clock, said } = encounter(save);
  c.world.friendTalk = createFriendTalk(doc);
  s.say = (who, entry) => { said.push(entry.audio); return clock.run((function* () { yield wait(1); })()); };
  const job = clock.run(askFriend(s, c, 'uggedla'));
  const advance = n => { for (let i = 0; i < n; ++i) clock.update(.05); };
  advance(2);
  const hear = doc.body.querySelector('.fq-hear');
  const choice = doc.body.querySelector('.fq-choice');
  const frog = QUESTIONS.uggedla[0];
  assert.equal(choice.dataset.subject, frog.id);
  assert.ok(!choice.contains(hear));
  hear.dispatchEvent(new Event('click'));
  advance(480);
  assert.equal(doc.body.querySelector('.fq-count').hidden, true);
  assert.deepEqual(said, [frog.ask]);
  assert.equal(remembers(save, frog.id), false);
  assert.equal(job.done, false);
  choice.dispatchEvent(new Event('click'));
  advance(90);
  assert.deepEqual(said, [frog.ask, frog.answer]);
  assert.equal(remembers(save, frog.id), true);
  job.cancel();
});

test('holding a question borrows no time from either menu and only a tap lets a friend answer', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const doc = new FakeDocument();
  const make = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = make(tag);
    node.isConnected = true;
    node.contains = child => node === child || node.findAll(e => e === child).length > 0;
    return node;
  };
  const save = createSave(null);
  const { s, c, clock, said } = encounter(save);
  c.world.friendTalk = createFriendTalk(doc);
  s.say = (who, entry) => { said.push(entry.audio); return clock.run((function* () { yield wait(2); })()); };
  const job = clock.run(askFriend(s, c, 'mosi'));
  const advance = n => { for (let i = 0; i < n; ++i) clock.update(.05); };
  const send = (button, type) => button.dispatchEvent(Object.assign(new Event(type), {
    pointerId: 7, isPrimary: true, clientX: 45, clientY: 72, button: 0,
  }));
  advance(2);
  for (const [q, elapsed] of [[QUESTIONS.mosi[0], 193], [QUESTIONS.mosi[2], 102]]) {
    const button = doc.body.querySelector('.fq-choice');
    assert.equal(button.dataset.subject, q.id);
    assert.ok(doc.body.querySelector('.fq-hear'));
    advance(elapsed);
    const bar = doc.body.querySelector('.fq-count');
    const before = bar.style.transform;
    send(button, 'pointerdown');
    t.mock.timers.tick(500);
    advance(22);
    assert.equal(bar.style.transform, before);
    assert.equal(said.at(-1), q.ask);
    assert.equal(remembers(save, q.id), false);
    send(button, 'pointerup');
    send(button, 'click');
    advance(5);
    assert.equal(button, doc.body.querySelector('.fq-choice'));
    assert.equal(bar.style.transform, before);
    send(button, 'pointerdown');
    send(button, 'pointerup');
    send(button, 'click');
    advance(101);
    assert.equal(job.error, undefined);
    assert.equal(said.filter(id => id === q.ask).length, 1);
    assert.equal(said.filter(id => id === q.answer).length, 1);
    assert.equal(remembers(save, q.id), true);
  }
  job.cancel();
  assert.equal(doc.listenerCount('visibilitychange'), 0);
  assert.equal(doc.body.querySelector('.fq-stage'), null);
});

test('a shy child can wait or leave immediately. No recording, choices or saved answer leaks into a film', () => {
  const save = createSave(null);
  for (const choices of [[], ['continue'], ['sloedla_hum']]) {
    const { s,c,clock,open,run,said } = encounter(save, choices);
    assert.equal(run(askFriend(s,c,'sloedla')), true);
    assert.equal(run(askBack(s,c)), null);
    assert.deepEqual(said, []);
    const job = clock.run(askFriend(s,c,'mosi'));
    clock.update(.02);
    clock.update(0);
    assert.equal(open.size,1);
    job.cancel();
    assert.equal(open.size,0);
    c.screening = true;
    assert.equal(run(askFriend(s,c,'mosi')), false);
    assert.equal(run(nameBird(s,c)), null);
    c.screening = false;
    s.seeking = true;
    assert.equal(canAskFriend(s,c), false);
    assert.deepEqual(save.get().seen, []);
  }
});

test('one bird and a brave answer carry over reloads, independent of the pond tune. No default choices', () => {
  const storage = storageWith({ lastGame: 'bad', reunionAt: -1, seen:['friend/plates/547','friend/bird/fake'] });
  const save = createSave(storage);
  assert.equal(save.getLastGame(), null);
  assert.equal(save.getReunionAt(), 0);
  assert.equal(birdName(save), null);
  assert.deepEqual(plateTune(save), []);
  const { s,c,run } = encounter(save,['fifa','sloedla_quiet','continue','up']);
  assert.equal(run(nameBird(s,c)), 'fifa');
  assert.equal(run(nameBird(s,c)), 'fifa');
  run(askFriend(s,c,'sloedla'));
  assert.equal(run(askBack(s,c)), 'up');
  rememberPlates(s, [0,1]);
  assert.deepEqual(plateTune(save), []);
  rememberPlates(s, [0,1,1,0,2]);
  rememberPlates(s, [2,0,0]);
  const again = createSave(storage);
  assert.deepEqual(plateTune(again), [1,0,2]);
  assert.deepEqual(again.getTune(), []);
  assert.equal(courage(again), 'up');
  assert.equal(birdName(again), 'fifa');
});

test('Grameðla sings the same notes in the book and on the mountain, including an older save with no tune', () => {
  function sing(notes, book) {
    const sounds = [];
    const s = { sfx: (id, opts) => sounds.push([id, opts.frequency]) };
    const stage = mountainScore({ s });
    for (const group of tuneFor(notes)) book ? mountainReply(s, group) : stage.respond(group);
    assert.ok(sounds.length > 0);
    return sounds;
  }
  for (const notes of [[], [3,0,1,1,4,0,3]]) assert.deepEqual(sing(notes, true), sing(notes, false));
  assert.notDeepEqual(sing([0,2,4], true), sing([4,2,0], true));
});

test('all seven signatures, the nonverbal replies and Egill’s contact sounds play on the same limited SFX bus', () => {
  const context = createFakeContext({ state: 'running' });
  const sfx = createSfx({ context });
  for (const friend of Object.keys(QUESTIONS)) {
    assert.ok(sfx.play('friendHello', { friend }));
    context.advance(2);
  }
  for (const id of ['sloedla_hum','sloedla_frogs','thorsedla_blink','pila','gramedla_softer','gramedla_whisper']) {
    assert.ok(sfx.play('friendReply', { id }));
    context.advance(2);
  }
  assert.ok(sfx.play('childBreath'));
  for (const surface of ['grass','stone','water']) {
    assert.ok(sfx.play('childStep', { surface }));
    assert.equal(sfx.play('childStep', { surface }), false);
    context.advance(1);
  }
});
