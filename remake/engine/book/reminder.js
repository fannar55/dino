import { storyComplete } from './map-chapters.js';
import { videoSeenId } from './videos.js';

// Each invitation has a place in the story. Chapter two is a second chance
// to point out the gold dots if the child went straight on from chapter one.
const dots = { audio: 'book_mosi_punktur', text: 'Sérðu gula punktinn, Egill? Þar er eitthvað nýtt í bókinni!' };
const saddle = { audio: 'book_mosi_kikja', text: 'Egill, eigum við að kíkja í bókina? Þar er eitthvað nýtt!' };
const concert = { audio: 'book_mosi_tonleikar', text: 'Heyrðu, Egill! Við getum horft á tónleikana aftur í bókinni!' };
const mark = line => 'book-help/' + line.audio;
const lines = { kafli1: dots, kafli2: dots, kafli3: saddle, kafli5: concert };

// Warm just the possible line for this chapter, with the player that will
// actually speak it. There is no wait for this, even on a slow connection.
export function reminderAudio(chapter, state) {
  const line = lines[chapter];
  if (!line || storyComplete(state) || state.seen.includes(mark(line))) return null;
  if (line === concert && state.seen.includes(videoSeenId('djamm'))) return null;
  return line.audio;
}

function invitation(chapter, state, book) {
  const { stars, seen } = state;
  if (!reminderAudio(chapter, state)) return null;
  const unread = book.unreadTabs;
  if (chapter === 'kafli1' || chapter === 'kafli2') {
    // The mini-game has just had an introduction of its own.
    const tab = unread.find(name => name !== 'games');
    if (tab) return { line: dots, tab };
    if (book.hasUnreadKeepsake) return { line: dots, keepsake: true };
  }
  if (chapter === 'kafli3' && stars.includes('k2_thorsedla')) {
    // The leaf or the firefly may be the only unread thing left. An
    // unplayed game from a previous chapter alone is not a reason to ask.
    if (book.hasUnreadKeepsake || unread.some(tab => tab !== 'games' || !seen.includes('hals'))) {
      return { line: saddle };
    }
  }
  if (chapter === 'kafli5' && stars.includes('k5_sloedla') && unread.includes('videos')) {
    return { line: concert, tab: 'videos' };
  }
  return null;
}

// Called only at a natural stop. It never waits on the voice or takes over
// the book. A finger already on its way to the next chapter wins the race.
export function offerBookReminder(doc, { chapter, save, book, audio, scene, quiet, win = globalThis.window }) {
  const inSaddle = chapter === 'kafli3';
  const root = doc.getElementById('book');
  const journal = doc.getElementById('journal-button');
  const eligible = () => !doc.hidden && !audio.muted &&
    (inSaddle ? !book.isOpen && !journal.hidden : book.isOpen && !book.isChildOpen);
  if (!eligible() || !invitation(chapter, save.get(), book)) return;

  let call, bubble, target;
  const events = ['pointerdown', 'keydown', 'click', 'visibilitychange'];
  function stop() {
    win.clearTimeout(timer);
    for (const event of events) doc.removeEventListener(event, stop, true);
    win.removeEventListener('pagehide', stop);
    call?.cancel?.();
    target?.classList.remove('news-focus');
    bubble?.remove();
  }
  function speak() {
    // Egill can still be laughing when the saddle lands. Check for silence
    // at the end of the pause, just before Mosi would actually speak.
    const next = eligible() && quiet() && !audio.speaking && invitation(chapter, save.get(), book);
    if (!next) return stop();
    const { line, tab } = next;
    target = inSaddle ? journal : root.querySelector(next.keepsake ? '.egill-token.has-unseen' : '.ribbon[data-tab="' + tab + '"]');
    if (!target) return stop();
    if (line === concert) book.suggestVideo('djamm');
    target.classList.add('news-focus');
    bubble = doc.createElement('div');
    bubble.className = 'mosi-reminder' + (inSaddle ? ' in-saddle' : '');
    bubble.setAttribute('role', 'status');
    const portrait = doc.createElement('img');
    portrait.src = new URL('../../assets/book/images/mosi-render-thumb.webp', import.meta.url).href;
    portrait.alt = 'Mosi';
    bubble.append(portrait, doc.createTextNode(line.text));
    doc.body.append(bubble);
    // Mosi is visible on the bank, so the scene drives his mouth there.
    // Over the map his voice belongs to the book and its music duck.
    call = inSaddle ? scene.say('mosi', line, { caption: false, listen: false }) : audio.narrate(line.audio);
    save.addSeen(mark(line));
    // Let a late audio start finish. The narrator already bounds a stalled
    // clip, and a tap or the end of the saddle choice still stops it at once.
    function finish() {
      if (call?.done === false && eligible()) timer = win.setTimeout(finish, 200);
      else stop();
    }
    timer = win.setTimeout(finish, scene.lineDuration(line) * 1000 + 850);
  }
  let timer = win.setTimeout(speak, inSaddle ? 1650 : 950);
  for (const event of events) doc.addEventListener(event, stop, true);
  win.addEventListener('pagehide', stop);
  return stop;
}
