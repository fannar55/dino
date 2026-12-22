// The child's save (engine/save.js): forgetting it (the address ?nyr=1) and surviving a storage that fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { awardSticker, createSave, defaultChapter, forgetSave } from '../engine/save.js';

/** A storage of the test's own, as the browser's localStorage behaves. */
function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)), removeItem: key => map.delete(key), get size() { return map.size; } };
}

test('a later write retries failed stars and merges a sibling’s discoveries, ticket and game', () => {
  const store = memoryStorage(), states = [];
  let blocked = false;
  const save = createSave({ ...store, setItem(...args) {
    if (blocked) throw new DOMException('Full', 'QuotaExceededError');
    store.setItem(...args);
  } });
  save.onStatus(x => states.push(x));
  save.addStar('k1_kambedla');
  blocked = true;
  save.addStar('k2_uggedla');
  save.setTune([4, 3, 2]);
  save.addSticker('hals');
  save.addHalsFound('skull');
  const other = createSave(store);
  other.addFinding('frog');
  other.addSticker('junior');
  other.setHalsPlay({ game: { n: 3 } });
  assert.equal(save.pending, true);
  assert.equal(save.retry(), false);
  blocked = false;
  save.addStar('k2_thorsedla');
  const next = createSave(store);
  assert.deepEqual(next.get().stars, ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla']);
  assert.equal(defaultChapter(next), 'kafli4');
  assert.deepEqual(next.get().findings, ['frog']);
  assert.deepEqual(next.getTune(), [4, 3, 2]);
  assert.deepEqual(next.getStickers(), { junior: 1, hals: 1, sloedla: 0, minnisspil: 0 });
  assert.deepEqual(next.getHals().found, ['skull']);
  assert.deepEqual(next.getHalsPlay().game, { n: 3 });
  assert.deepEqual(states, ['saved', 'pending', 'saved']);
});

test('retry checks generation and reads first, even for silent no-op writes and inaccessible storage', () => {
  const store = memoryStorage();
  let read = true, writable = false;
  const save = createSave({
    getItem(key) { if (!read) throw new Error('blocked'); return store.getItem(key); },
    setItem(...args) { if (writable) store.setItem(...args); },
  });
  save.addSeen('formali');
  assert.equal(save.pending, true);
  writable = true;
  assert.equal(save.retry(), true);
  assert.equal(save.pending, false);
  assert.deepEqual(createSave(store).get().seen, ['formali']);
  read = false;
  save.addSeen('old');
  assert.equal(save.pending, true);
  forgetSave(store);
  createSave(store).addSeen('new');
  read = true;
  assert.equal(save.retry(), false);
  save.addStar('old');
  assert.equal(save.currentStory, false);
  assert.equal(save.pending, false);
  assert.deepEqual(createSave(store).get().seen, ['new']);
  assert.deepEqual(createSave(store).get().stars, []);
  const transient = createSave(null);
  transient.addStar('test');
  assert.equal(transient.pending, false);
});

test('a visit to Þokudalur survives a reload, concurrent book writes, a restart and an old save', () => {
  const storage = memoryStorage();
  const game = createSave(storage), book = createSave(storage);
  assert.equal(game.getValley(), null);
  game.addStar('k1_kambedla');
  game.addStar('k2_uggedla');
  game.setValley('lake');
  book.addSeen('k3-find-bird');
  assert.equal(createSave(storage).getValley(), 'lake');
  assert.equal(defaultChapter(createSave(storage)), 'kafli3');
  game.addStar('k2_thorsedla');
  assert.equal(defaultChapter(createSave(storage)), 'kafli3', 'even on the frame the third star lands');
  game.setValley('lookout');
  assert.equal(defaultChapter(createSave(storage)), 'kafli3', 'there is still the lookout and slide');
  game.setValley(null);
  assert.equal(defaultChapter(createSave(storage)), 'kafli4');
  assert.equal(book.getValley(), null);
  assert.deepEqual(game.get().seen, ['k3-find-bird']);
  assert.equal(createSave(storage).getValley(), null);
});

test('forgetSave takes the save away, and the next save starts from the first chapter', () => {
  const storage = memoryStorage({ 'mosi-remake-v1': JSON.stringify({ stars: ['k1_kambedla'], findings: ['beetle'], seen: [], places: [] }), other: 'kept' });
  assert.equal(defaultChapter(createSave(storage)), 'kafli2', 'with Kambeðla\'s star the save is at chapter 2');
  forgetSave(storage);
  assert.equal(storage.getItem('mosi-remake-v1'), null);
  assert.equal(storage.getItem('other'), 'kept', 'only the game\'s own key goes');
  const fresh = createSave(storage);
  assert.deepEqual(fresh.get(), { stars: [], findings: [], seen: [], places: [] });
  assert.equal(defaultChapter(fresh), 'kafli1');
});

test('an old chapter 2 save (Þórseðla\'s star, no Uggeðla\'s) opens chapter 2 and loses nothing', () => {
  const stored = {
    stars: ['k1_kambedla', 'k2_thorsedla'], findings: ['beetle', 'dragonfly'], seen: ['mosi'],
    places: ['fen', 'sloedla', 'flugedla', 'uggedla'], hals: { found: [], played: true },
  };
  const storage = memoryStorage({ 'mosi-remake-v1': JSON.stringify(stored) });
  const save = createSave(storage);
  assert.equal(defaultChapter(save), 'kafli2', 'she meets Uggeðla, whose place she has on her map already');
  assert.deepEqual(save.get(), { stars: stored.stars, findings: stored.findings, seen: stored.seen, places: stored.places });
  assert.equal(save.getHalsPlay().played, true, 'Háls og hali stays open');
  // and Uggeðla's star takes her on: to chapter 4, as she has Þórseðla's star already (chapter 4's spec, section 7; the "Áfram"
  // at the end of chapter 2 still leads to chapter 3)
  assert.equal(save.addStar('k2_uggedla'), true);
  assert.equal(defaultChapter(save), 'kafli4');
  assert.deepEqual(save.get().places, stored.places, 'the places are as they were');
});

test('a save that ended chapter 5 opens chapter 6 and loses nothing, and so does one that ended chapter 6', () => {
  const FIVE = ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla'];
  const stored = {
    stars: FIVE, findings: ['beetle'], seen: ['map-route-a', 'map-route-e'], places: ['fen', 'sloedla', 'flugedla', 'uggedla'],
    hals: { found: ['skull'], played: true }, stickers: { sloedla: 2 },
  };
  const storage = memoryStorage({ 'mosi-remake-v1': JSON.stringify(stored) });
  const save = createSave(storage);
  assert.equal(defaultChapter(save), 'kafli6', 'she goes to Grameðla');
  assert.deepEqual(save.get(), { stars: stored.stars, findings: stored.findings, seen: stored.seen, places: stored.places });
  assert.equal(save.getStickers().sloedla, 2, 'her stickers stay');
  assert.equal(save.addStar('k6_gramedla'), true);
  assert.equal(save.addStar('k6_gramedla'), false, 'her star once');
  const after = createSave(storage);
  assert.equal(defaultChapter(after), 'hatid', 'then the festival');
  assert.deepEqual(after.get().stars, [...FIVE, 'k6_gramedla']);
  assert.deepEqual(after.get().places, stored.places, 'the places are as they were');
});

test('forgetSave never throws: no storage, or one that fails', () => {
  assert.doesNotThrow(() => forgetSave(null));
  assert.doesNotThrow(() => forgetSave({ removeItem() { throw new Error('blocked'); } }));
});

test('a reset fences off old tabs before the first write, and across later resets', () => {
  const storage = memoryStorage();
  const old = createSave(storage), oldFrame = createSave(storage);
  assert.equal(old.currentStory, true);
  for (const id of ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla', 'k6_gramedla']) old.addStar(id);
  old.addSeen('story-complete');
  oldFrame.setTune([4,3,2]);
  forgetSave(storage);
  old.addSticker('junior');
  assert.equal(old.currentStory, false);
  assert.equal(storage.getItem('mosi-remake-v1'), null, 'the previous generation cannot revive an empty slot');
  const a = createSave(storage), b = createSave(storage);
  assert.ok(a.currentStory && b.currentStory);
  a.addSeen('formali');
  oldFrame.setTune([1]);
  old.addStar('old');
  b.addSticker('junior');
  a.addSticker('hals');
  const current = createSave(storage);
  assert.deepEqual(current.get().stars, []);
  assert.deepEqual(current.get().seen, ['formali']);
  assert.deepEqual(current.getTune(), []);
  assert.deepEqual(current.getStickers(), { junior: 1, hals: 1, sloedla: 0, minnisspil: 0 });
  assert.equal(defaultChapter(current), 'kafli1');
  forgetSave(storage);
  createSave(storage).addSeen('newer');
  a.addFinding('past');
  b.addSeen('hatid');
  assert.deepEqual(createSave(storage).get(), { stars: [], seen: ['newer'], findings: [], places: [] });
});

test('minigame stickers persist cleanly, omit empty sticker objects, and awardSticker posts to the book frame', () => {
  const storage = memoryStorage();
  const save = createSave(storage);
  assert.deepEqual(save.getStickers(), { hals: 0, junior: 0, sloedla: 0, minnisspil: 0 });
  save.addStar('k1_kambedla');
  assert.equal('stickers' in JSON.parse(storage.getItem('mosi-remake-v1')), false, 'no stickers key stored until won');

  save.addSticker('junior');
  save.addSticker('sloedla');
  save.addSticker('sloedla');
  save.addSticker('hals');
  save.addSticker('minnisspil');
  const reloaded = createSave(storage);
  assert.deepEqual(reloaded.getStickers(), { hals: 1, junior: 1, sloedla: 2, minnisspil: 1 });
  assert.deepEqual(reloaded.get().stars, ['k1_kambedla']);

  const posted = [];
  const subWin = {
    location: { origin: 'https://mosi.fannar55.workers.dev' },
    parent: { postMessage: (msg, origin) => posted.push([msg, origin]) },
  };
  awardSticker('sloedla', subWin);
  assert.deepEqual(posted, [[{ type: 'mosi:sticker', game: 'sloedla' }, 'https://mosi.fannar55.workers.dev']]);
});

/** A save of the test's own with these stars and these seen, in memory. */
const saveWith = (stars, seen = []) => {
  const save = createSave(null);
  for (const star of stars) save.addStar(star);
  for (const id of seen) save.addSeen(id);
  return save;
};

test('the save opens the festival until the ascent ends, even after the lift or a replay', () => {
  const SIX = ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla', 'k6_gramedla'];
  const cases = [[[], [], 'kafli1'], [SIX.slice(0, 4), [], 'kafli5'], [SIX.slice(0, 5), [], 'kafli6'], [SIX, [], 'hatid'],
    [SIX, ['hatid'], 'hatid'], [SIX, ['hatid', 'video:ferdin'], 'hatid'], [SIX, ['hatid', 'story-complete'], 'kafli6'],
    [[...SIX.slice(0, 4), 'k6_gramedla'], [], 'kafli5'], // Grameðla's star alone does not skip Slóeðla
    [SIX.slice(0, 5), ['hatid'], 'kafli6']];
  for (const [stars, seen, want] of cases) assert.equal(defaultChapter(saveWith(stars, seen)), want, `${stars.length} stars, seen ${seen}`);
});
