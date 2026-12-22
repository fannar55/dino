import { el, choiceButton, picture } from './ui.js';
import { QUESTIONS, ANSWERS, NAMES, FRIEND_NAMES, BIRD_NAMES, friendEntry } from './words.js';
import { remembers, remember, birdName, courage, plateTune } from './memory.js';
import { mountainReply, tuneFor } from '../../chapters/kafli6-score.js';

const ART = {
  egill: 'book/images/egill-render', mosi: 'eitt/mosi', kambedla: 'book/images/kambedla-render',
  uggedla: 'book/images/uggedla-render', thorsedla: 'eitt/brontosaurus',
  flugedla: 'eitt/pteranodon', sloedla: 'eitt/parasaurolophus', gramedla: 'eitt/trex',
};
const RUMBLES = {
  gramedla_whisper: 'Grameðla rumar lágt. Jörðin titrar örlítið.',
  gramedla_song: 'Grameðla kinkar kolli og raular fyrstu tónana.',
  gramedla_softer: 'Eitt lítið fífufræ þyrlast upp í loftið.',
};

// A book can be opened in the middle of a chapter. Use its independent
// narrator, never unpause the stage, and never award a story checkpoint.
export function openFriendBook({ doc, audio, save, friend, host, onClose }) {
  if (!Object.hasOwn(QUESTIONS, friend) || !host) return null;
  const panel = el(doc, 'section', 'fq-replay');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Spyrja vin');
  const sheet = el(doc, 'div', 'fq-sheet');
  const header = el(doc, 'div', 'fq-heading');
  const closeButton = el(doc, 'button', 'fq-close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Loka samtali');
  header.append(picture(doc, 'leaf'), el(doc, 'h2', '', FRIEND_NAMES[friend]), closeButton);
  const scene = el(doc, 'div', 'fq-pair');
  function portrait(id) {
    const img = el(doc, 'img', 'fq-face');
    img.src = new URL('../../assets/' + ART[id] + '.webp', import.meta.url).href;
    img.alt = '';
    return img;
  }
  const boy = portrait('egill'), dino = portrait(friend);
  // Show the actual chapter shot on Mosi's page without waking the 3D scene.
  // Warm the picture during Egill's question. Keep both portraits on a cache miss.
  let oak;
  function prepareOak() {
    if (oak) return;
    oak = el(doc, 'img', 'fq-oak');
    oak.alt = 'Egill og Mosi líta upp í eik sem gnæfir yfir skóginum.';
    oak.addEventListener('load', () => {
      if (scene.dataset.line === 'fq_mosi_wait') scene.classList.add('fq-waiting');
    });
    oak.src = new URL('../../assets/book/images/bidin-eik.webp', import.meta.url).href;
    scene.append(oak);
  }
  const bubble = el(doc, 'p', 'fq-bubble');
  bubble.setAttribute('aria-live', 'polite');
  const prompt = el(doc, 'span', 'fq-speaker');
  const speech = el(doc, 'span', 'fq-text');
  bubble.append(prompt, speech);
  scene.append(boy, bubble, dino);
  const buttons = el(doc, 'div', 'fq-choices');
  const extra = el(doc, 'div', 'fq-extra');
  sheet.append(header, scene, buttons, extra);
  panel.append(sheet);
  host.append(panel);
  const win = doc.defaultView ?? globalThis;
  let open = true, busy = false, pending = null, timer = null, activeSound = null;
  const disposers = [];

  function close() {
    if (!open) return;
    open = false;
    win.clearTimeout(timer);
    pending?.();
    activeSound?.cancel?.();
    for (const dispose of disposers) dispose();
    panel.remove();
    onClose?.();
  }
  function show(who, text, id = '') {
    scene.dataset.line = id;
    scene.classList.toggle('fq-waiting', id === 'fq_mosi_wait' && !!oak?.naturalWidth);
    boy.classList.toggle('fq-speaking', who === 'egill');
    dino.classList.toggle('fq-speaking', who === friend);
    prompt.textContent = FRIEND_NAMES[who] ?? '';
    speech.textContent = text;
    scene.dataset.speaker = who ?? '';
  }
  // The narration handle can finish early (muted, interrupted or unavailable).
  // Give the caption a reading interval if the recording could not be heard.
  function pause(ms, handle) {
    if (!open) return Promise.resolve();
    return new Promise(resolve => {
      pending = resolve;
      const start = win.performance.now();
      function tick() {
        const elapsed = win.performance.now() - start;
        if (!open || (handle?.cancelled && doc.hidden) ||
            (elapsed >= ms && (!handle || handle.done)) || elapsed >= 15000) {
          pending = null;
          resolve();
        } else timer = win.setTimeout(tick, 45);
      }
      tick();
    });
  }
  async function say(id) {
    if (!open) return;
    const line = friendEntry(id);
    if (id === 'fq_egill_wait') prepareOak();
    show(line.speaker, line.text, id);
    activeSound = audio?.narrate?.(id);
    const silent = !activeSound || activeSound.done || audio?.muted;
    const readingTime = 850 + line.text.length * 38;
    const start = win.performance.now();
    await pause(silent ? readingTime : 200, activeSound);
    const elapsed = win.performance.now() - start;
    if (open && !silent && elapsed < 600) await pause(readingTime - elapsed);
    activeSound = null;
    await pause(175);
  }
  function chooseItem(item) {
    const button = choiceButton(doc, item, () => play(item), remembers(save, item.id));
    return button;
  }
  function menu(focusId) {
    const subjects = QUESTIONS[friend];
    const again = subjects.every(q => remembers(save, q.id));
    show(null, again ? 'Hvað langar þig að heyra aftur?' : 'Hvað langar þig að spyrja um?');
    buttons.replaceChildren(...subjects.map(chooseItem));
    extra.replaceChildren();
    if (friend === 'flugedla') {
      const known = birdName(save);
      extra.append(choiceButton(doc, { id: 'name', icon: 'wing', label: BIRD_NAMES[known] ?? 'Gefa litla vini nafn' }, () => play({ id: 'name' })));
    }
    if (friend === 'sloedla') {
      extra.append(choiceButton(doc, { id: 'courage', icon: 'heart', label: 'Slóeðla spyr' }, () => play({ id: 'courage' })));
    }
    if (friend === 'kambedla' && plateTune(save).length) {
      extra.append(choiceButton(doc, { id: 'tune', icon: 'note', label: 'Spila lagið mitt' }, () => play({ id: 'tune' })));
    }
    if (focusId) panel.querySelector('[data-subject="' + focusId + '"]')?.focus({ preventScroll: true });
  }
  function submenu(options, title, back) {
    show(null, title);
    buttons.replaceChildren(...options.map(item => choiceButton(doc, item, () => play(item, back))));
    extra.replaceChildren(choiceButton(doc, { id: 'back', icon: 'go', label: 'Til baka' }, () => menu(back)));
    buttons.firstElementChild.focus({ preventScroll: true });
  }
  async function play(item, from) {
    if (busy || !open) return;
    busy = true;
    const id = item.id;
    buttons.inert = extra.inert = true;
    sheet.classList.add('fq-playing');
    panel.querySelector('[data-subject="' + id + '"]')?.classList.add('fq-current');
    let next;
    try {
      if (id === 'tune') {
        show(friend, 'Þrír tónar af bakinu á mér!');
        for (const index of plateTune(save)) {
          if (!open) return;
          audio?.sfx?.('plateNote', { index, level: .75 });
          await pause(380);
        }
        await say('fq_egill_mysong');
        await say('fq_kambedla_remember');
      } else if (id === 'name' || id === 'courage') {
        const name = id === 'name';
        const chosen = name ? birdName(save) : courage(save);
        const options = name ? NAMES : ANSWERS;
        if (!name || !chosen) await say(name ? 'fq_flugedla_name' : 'fq_sloedla_scare');
        if (chosen) {
          const known = options.find(o => o.id === chosen);
          await say(known.ask);
          if (known.answer) await say(known.answer);
        } else next = () => submenu(options, name ? 'Hvað á ég að heita?' : 'Hverju svara ég?', id);
      } else {
        if (from === 'name' && !birdName(save)) remember(save, 'bird/' + id);
        if (from === 'courage' && !courage(save)) remember(save, 'answer/' + id);
        await say(item.ask);
        if (!open) return;
        if (item.answer) await say(item.answer);
        else if (RUMBLES[id]) {
          show(friend, RUMBLES[id]);
          scene.dataset.rumble = id;
          if (id === 'gramedla_song') {
            for (const group of tuneFor(save?.getTune?.())) {
              if (!open) return;
              if (audio?.sfx) mountainReply(audio, group);
              await pause(570);
            }
            await pause(450);
          } else {
            audio?.sfx?.('friendReply', { id });
            await pause(1660);
          }
          delete scene.dataset.rumble;
        }
        if (item.after) await say(item.after);
        if (id === 'gramedla_softer') await say('k1_egill_giggle');
        if (id === 'sloedla_hum') await say('k5_egill_hum');
        if (!open) return;
        if (id === 'sloedla_frogs' || id === 'sloedla_hum' || id === 'thorsedla_blink' || from === 'name') {
          audio?.sfx?.('friendReply', { id });
          await pause(700);
        }
        if (!from) remember(save, id);
      }
    } finally {
      busy = false;
      if (open) {
        sheet.classList.remove('fq-playing');
        buttons.inert = extra.inert = false;
        if (next) next();
        else menu(from ?? id);
      }
    }
  }

  closeButton.addEventListener('click', close);
  panel.addEventListener('click', e => {
    e.stopPropagation();
    if (e.target === panel) close();
  });
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      const controls = [...panel.querySelectorAll('button')].filter(b => !b.closest('[inert]'));
      const first = controls[0], last = controls.at(-1);
      if (e.shiftKey && doc.activeElement === first || !e.shiftKey && doc.activeElement === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  });
  const visibility = () => { if (doc.hidden && busy) close(); };
  doc.addEventListener('visibilitychange', visibility);
  disposers.push(() => doc.removeEventListener('visibilitychange', visibility));
  menu();
  audio?.sfx?.('friendHello', { friend });
  buttons.firstElementChild.focus({ preventScroll: true });
  return { close, get isOpen() { return open; } };
}
