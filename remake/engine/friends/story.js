import { QUESTIONS, ANSWERS, NAMES, friendEntry } from './words.js';
import { birdName, courage, remember } from './memory.js';
export { birdName, courage, remember, remembers, rememberPlates, plateTune } from './memory.js';

// These are live encounters. A film, deterministic capture or unmounted stage
// retains its original timings, without writing the viewer's bookmarks.
export function canAskFriend(s, c) {
  return Boolean(!s.seeking && !c?.screening && !s.journal?.screening && c?.world?.friendTalk);
}
export function* friendLine(s, id) {
  const entry = friendEntry(id);
  yield s.say(entry.speaker, entry, { hold: .22, humming: id === 'k5_egill_hum' });
}

function* choose(s, c, items, title, seconds) {
  const panel = c.world.friendTalk.open({
    items, title, seconds,
    // Let the normal stage handle Egill's voice, face, music and pause.
    // His text replaces the prompt so it cannot cover the controls.
    read: item => s.say('egill', friendEntry(item.ask), { caption: false, listen: false, hold: .16 }),
    caption: item => friendEntry(item.ask).text,
  });
  try {
    // Measured on the same clock as the scene. The book, a paused game
    // and a sleeping tablet must leave the child's choices in place.
    let last = s.time, remaining = seconds;
    yield s.until(() => {
      if (!panel.listening && !panel.engaged) remaining -= s.time - last;
      last = s.time;
      panel.countdown?.(remaining);
      return panel.choice != null || remaining <= 0 || s.seeking;
    });
    const item = items.find(item => item.id === panel.choice);
    const heard = panel.heard;
    if (heard && !heard.done) yield heard;
    return { item, previewed: Boolean(heard && !heard.cancelled && !heard.failed) };
  } finally {
    panel.close();
  }
}

function* reactAt(react, id, phase) {
  const action = react?.(id, phase);
  if (action?.next) yield* action;
  else if (action?.done === false) yield action;
}
function* exchange(s, item, react, previewed) {
  yield* reactAt(react, item.id, 'ask');
  if (!previewed && ANSWERS.includes(item)) {
    s.sfx('childBreath');
    yield s.wait(.28);
  }
  if (!previewed) yield* friendLine(s, item.ask);
  // Give the listening shot room even when the child already heard Egill.
  yield s.wait(previewed ? .78 : .10);
  yield* reactAt(react, item.id, 'answer');
  if (item.answer) yield* friendLine(s, item.answer);
  yield* reactAt(react, item.id, 'after');
  if (item.after) yield* friendLine(s, item.after);
  if (item.id === 'gramedla_softer') yield* friendLine(s, 'k1_egill_giggle');
}

// At most two options plus an immediate exit. A follow-up replaces the
// question it belongs to. No repeated line or forced answer on a timeout.
export function* askFriend(s, c, friend, { react } = {}) {
  if (!canAskFriend(s, c)) return false;
  const [first, second, follow] = QUESTIONS[friend];
  const items = [first, second];
  c.world.friendTalk.warm?.(QUESTIONS[friend]);
  s.sfx('friendHello', { friend });
  let asked = false;
  while (items.length) {
    const { item, previewed } = yield* choose(s, c, items, asked ? 'Eitthvað fleira?' : 'Má ég spyrja?', asked ? 8 : 11);
    if (!item) break;
    asked = true;
    yield* exchange(s, item, react, previewed);
    remember(s, item.id);
    items.splice(items.indexOf(item), 1, ...(item === first ? [follow] : []));
  }
  if (friend === 'sloedla') c.askedSloedla = asked;
  return true;
}

export function* nameBird(s, c) {
  if (!canAskFriend(s, c)) return null;
  const name = birdName(s);
  if (name) return name;
  c.world.friendTalk.warm?.(NAMES);
  yield* friendLine(s, 'fq_flugedla_name');
  const { item: chosen, previewed } = yield* choose(s, c, NAMES, 'Hvað á ég að heita?', 13);
  // The book can give the bird its name while this question is paused.
  const fromBook = birdName(s);
  if (fromBook) return fromBook;
  if (!chosen) return null;
  remember(s, 'bird/' + chosen.id);
  if (!previewed) yield* friendLine(s, chosen.ask);
  return chosen.id;
}

export function* askBack(s, c, { react } = {}) {
  if (!canAskFriend(s, c)) return null;
  const before = courage(s);
  if (before || !c.askedSloedla) return before;
  c.world.friendTalk.warm?.(ANSWERS);
  yield* friendLine(s, 'fq_sloedla_scare');
  const { item: chosen, previewed } = yield* choose(s, c, ANSWERS, 'Hverju svara ég?', 13);
  const fromBook = courage(s);
  if (fromBook) return fromBook;
  if (!chosen) return null;
  remember(s, 'answer/' + chosen.id);
  yield* exchange(s, chosen, react, previewed);
  return chosen.id;
}
