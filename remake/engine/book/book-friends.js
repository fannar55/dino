import { BIRD_NAMES, birdName, friendEntry, openFriendBook } from '../friends/book.js';
import { placeHue } from '../scene/journal-data.js';
import { bookState, isUnlocked } from './cards.js';
import { storyComplete } from './map-chapters.js';
import { pressable, reducedMotion, sparkle } from './fx.js';
import { ICONS } from './icons.js';

const REUNION_GAP = 20 * 60 * 60 * 1000;
const HELLO = ['fq_mosi_back', 'fq_egill_back', 'fq_mosi_thinking', 'fq_mosi_visit'];
const EGILL = new URL('../../assets/book/images/egill-render.webp', import.meta.url).href;
const MOSI = new URL('../../assets/book/images/mosi-render-thumb.webp', import.meta.url).href;

// The small flier from the gorge, in the same paper-cut style as the keepsakes.
const FLIER = `<svg viewBox="0 0 128 96" aria-hidden="true">
  <g stroke="#313345" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M56 52Q34 22 4 25Q19 37 26 58Q41 52 51 65M76 45Q96 17 123 15Q109 34 106 54Q89 49 81 62" fill="#556071"/>
    <path d="M11 28Q33 34 53 56M117 19Q93 30 77 52" fill="none" stroke="#97a4ad"/>
    <path d="M58 67Q40 77 51 79L48 86L62 78M70 68Q87 75 78 79L81 85L66 78" fill="#f68a37"/>
    <ellipse cx="64" cy="58" rx="21" ry="20" fill="#fff9ee"/>
    <path d="M57 18Q71 1 77 8L73 19Q88 26 86 43Q84 61 62 61Q41 62 40 43Q40 23 57 18Z" fill="#464f60"/>
    <path d="M60 34C41 13 32 59 61 59C99 59 78 11 60 34" fill="#fffaf0" stroke="none"/>
    <ellipse cx="51" cy="40" rx="4" ry="5" fill="#a66427"/><ellipse cx="70" cy="39" rx="4" ry="5" fill="#a66427"/>
    <path d="M51 47Q60 40 69 47Q61 63 51 47Z" fill="#f68a37"/>
  </g><g fill="white"><circle cx="50" cy="38" r="2"/><circle cx="69" cy="37" r="2"/></g></svg>`;

export function createBookFriends(doc, { root, save, win, audio, media, cards, reunionPage, birdPage }) {
  const make = (tag, cls, text = '') => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    return el;
  };
  const image = (src, cls) => {
    const img = make('img', cls);
    img.src = src;
    img.alt = '';
    img.draggable = false;
    return img;
  };
  const tap = (button, onTap) => pressable(button, { audio, win, sound: null, onTap });
  const focus = el => el?.focus?.({ preventScroll: true });
  const spread = reunionPage.closest('.book-spread');

  // The postcard is a single optional button. It shares the right page with
  // Fuglar and leaves the ribbons and the forward corner usable as it speaks.
  const visit = make('button', 'friend-visit');
  visit.setAttribute('aria-haspopup', 'dialog');
  visit.setAttribute('aria-label', 'Hitta vin');
  const label = make('span', 'visit-label', 'Hitta vin');
  const title = friendEntry('fq_mosi_visit');
  const voice = make('span', 'visit-line', title.text);
  voice.setAttribute('aria-live', 'polite');
  const people = make('span', 'visit-pair');
  visit.append(people, voice, label);
  tap(visit, pick);

  const bird = make('button', 'tile found friend-flier');
  const picture = make('span', 'tile-picture');
  picture.innerHTML = FLIER;
  const name = make('span', 'tile-name');
  bird.append(picture, name);
  tap(bird, () => {
    const id = birdName(save);
    if (!id || !bird.parentNode) return;
    audio?.sfx?.('blow');
    audio?.narrate?.('fq_egill_name_' + id);
    if (!reducedMotion(win)) picture.firstElementChild?.animate?.([
      { transform: 'translateY(0)' }, { transform: 'translateY(-9%) rotate(9deg)' },
      { transform: 'translateY(2%) rotate(-7deg)' }, { transform: 'translateY(0)' },
    ], { duration: 720, easing: 'ease-in-out' });
  });

  function render(state) {
    const flier = cards.find(card => card.id === 'flugedla');
    const id = flier && isUnlocked(flier, state) && birdName(save);
    if (id) {
      name.textContent = BIRD_NAMES[id];
      bird.setAttribute('aria-label', name.textContent + ', litla flugdýrið');
      if (!bird.parentNode) birdPage.append(bird);
    } else bird.remove();
    if (!storyComplete(state) || !cards.length) visit.remove();
    else if (!visit.parentNode) {
      people.replaceChildren(image(MOSI, 'visit-mosi'), image(EGILL, 'visit-egill'));
      reunionPage.insertBefore(visit, reunionPage.firstElementChild);
    }
  }

  // One owner for the short, interruptible lines heard on the open spread.
  // A tap anywhere, opening another card, or hiding the tab gives it up.
  let timer, handle;
  const bubble = make('div', 'last-game-bubble');
  bubble.setAttribute('role', 'status');
  function stop() {
    if (timer == null && !handle) return;
    clearTimeout(timer);
    timer = null;
    handle?.cancel?.();
    handle = null;
    bubble.remove();
    visit.removeAttribute('data-speaking');
    voice.textContent = title.text;
  }
  root.addEventListener('pointerdown', stop, true);
  root.addEventListener('keydown', stop, true);
  doc.addEventListener?.('visibilitychange', () => { if (doc.hidden) stop(); });
  const later = (fn, delay) => {
    timer = setTimeout(fn, delay);
    timer?.unref?.();
  };
  function speak(entry, next) {
    handle = audio?.narrate?.(entry.audio);
    const until = Date.now() + (handle?.done === false ? 850 : Math.max(1300, entry.text.length * 52));
    const check = () => {
      if (handle?.cancelled) stop();
      else if (handle?.done === false || Date.now() < until) later(check, 90);
      else later(next, 180);
    };
    later(check, 850);
  }
  function greet() {
    if (!visit.parentNode || !save.setReunionAt || doc.hidden) return;
    const last = save.getReunionAt();
    if (last && last <= Date.now() && Date.now() - last < REUNION_GAP) return;
    let index = 0;
    const next = () => {
      if (index === HELLO.length || doc.hidden) return stop();
      if (index === 0) {
        save.setReunionAt(Date.now());
        audio?.sfx?.('friendHello', { friend: 'mosi' });
      }
      const line = friendEntry(HELLO[index++]);
      visit.setAttribute('data-speaking', line.speaker);
      voice.textContent = line.text;
      speak(line, next);
    };
    later(next, 550);
  }

  // The question sheet is shared with the chapters. Keep the current card
  // (including its page and 3D model) or the picker underneath it for Back.
  let picker = null, session = null;
  function pick() {
    if (picker || session || !visit.parentNode || !storyComplete(save.get())) return;
    stop();
    picker = make('div', 'friend-picker');
    picker.setAttribute('role', 'dialog');
    picker.setAttribute('aria-modal', 'true');
    picker.setAttribute('aria-label', title.text);
    const panel = make('section', 'friend-panel');
    const exit = make('button', 'chunky friend-back');
    exit.setAttribute('aria-label', 'Aftur í bókina');
    exit.innerHTML = ICONS.back;
    tap(exit, back);
    const grid = make('div', 'friend-grid');
    for (const card of cards) {
      const button = make('button', 'friend-portrait');
      const art = media.get(card.picture);
      button.style.setProperty('--hue', placeHue(card.id));
      button.setAttribute('data-friend', card.id);
      button.append(image(art?.thumb ?? art?.src ?? MOSI, ''), make('span', '', card.name));
      tap(button, () => ask(card, button));
      grid.append(button);
    }
    panel.append(exit, make('h2', '', title.text), grid);
    picker.append(panel);
    picker.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const last = grid.lastElementChild;
      if (doc.activeElement !== (event.shiftKey ? exit : last)) return;
      event.preventDefault();
      focus(event.shiftKey ? last : exit);
    });
    root.append(picker);
    spread.inert = true;
    audio?.narrate?.(title.audio);
    focus(grid.firstElementChild);
  }
  function ask(card, button) {
    if (session || !isUnlocked(card, bookState(save))) return;
    stop();
    audio?.stop?.();
    const under = picker ?? button.closest('.card');
    const host = make('div', 'book-questions');
    // pressable opens on pointerup. A touch browser may send its trailing
    // click to the new sheet. Only accept clicks from the new layer itself.
    let touched = false;
    host.addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
    host.addEventListener('click', event => {
      if (!touched && event.detail > 0) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    root.append(host);
    spread.inert = true;
    under.inert = true;
    const onClose = () => {
      session = null;
      host.remove();
      under.inert = false;
      spread.inert = Boolean(picker);
      render(bookState(save));
      focus(button);
    };
    session = openFriendBook({ doc, save, audio, friend: card.id, host, onClose });
    if (!session) onClose();
  }
  function back() {
    if (session) return session.close();
    if (!picker) return;
    audio?.stop?.();
    picker.remove();
    picker = null;
    spread.inert = false;
    focus(visit);
  }
  function close() {
    stop();
    session?.close();
    if (picker) back();
  }

  // The bookmark is permanent until another game is chosen, but each
  // friend's greeting is heard at most once per chapter visit.
  const greeted = new Set();
  function mark(tile, last) {
    if (tile.classList.contains('last-played') === last) return;
    tile.classList.toggle('last-played', last);
    if (last) {
      tile.setAttribute('aria-description', 'Síðast spilað');
      const flag = make('span', 'last-game-mark', '↻');
      flag.setAttribute('aria-hidden', 'true');
      tile.append(flag);
    } else {
      tile.removeAttribute('aria-description');
      tile.querySelector('.last-game-mark')?.remove();
    }
  }
  function greetGame(id, friend, tile, returned) {
    if (doc.hidden || (!returned && greeted.has(friend))) return;
    stop();
    if (returned) focus(tile);
    later(() => {
      if (doc.hidden || !tile.classList.contains('last-played')) return;
      sparkle(tile, 10, win);
      if (!reducedMotion(win)) tile.querySelector('img')?.animate?.([
        { transform: 'none' }, { transform: 'translateY(-7%) rotate(-5deg)' },
        { transform: 'translateY(1%) rotate(2deg)' }, { transform: 'translateY(-3%)' }, { transform: 'none' },
      ], { duration: 720, easing: 'ease-in-out' });
      audio?.sfx?.('friendHello', { friend });
      // The festival belongs to the whole band. Mosi's dice line is for
      // Litla Yatzy only.
      if (id === 'stjornusmidja' || greeted.has(friend)) return;
      greeted.add(friend);
      const line = friendEntry('fq_' + friend + '_again');
      bubble.textContent = line.text;
      bubble.style.setProperty('--hue', placeHue(friend));
      root.append(bubble);
      speak(line, stop);
    }, returned ? 230 : 660);
  }
  return {
    render, stop, close, greet, ask, back, mark, greetGame,
    get front() { return session ? 'book-questions' : picker ? 'friend-picker' : null; },
  };
}
