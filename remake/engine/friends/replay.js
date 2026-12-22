import { el, choiceButton, picture, questionPreview } from './ui.js';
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

// One still per exchange. It belongs to the answer, not the question or
// the next menu. The images are small captures from the playable scenes.
const PICTURES = {
  mosi_wait: ['bidin-eik', 'Egill og Mosi líta upp í eik sem gnæfir yfir skóginum.'],
  mosi_alone: ['samtal-sniglaslod', 'Slóð snigilsins glitrar í grasinu.'],
  kambedla_song: ['samtal-plotur', 'Plöturnar á baki Kambeðlu lýsa.'],
  uggedla_frog: ['samtal-froskur', 'Lítill froskur bíður á vatnalilju.'],
  uggedla_fish: ['samtal-litli-fiskur', 'Fiskur stekkur upp úr vatninu.'],
  thorsedla_blink: ['samtal-blik', 'Egill horfir á ljósfluguna við auga Þórseðlu.'],
  thorsedla_slow: ['samtal-lauf', 'Laufblað svífur í augnhæð Egils.'],
  flugedla_wing: ['samtal-vaengir', 'Flugeðla hallar sér með Egil á bakinu.'],
  flugedla_wind: ['samtal-kinnar', 'Egill í hnakknum á Flugeðlu.'],
  sloedla_hum: ['samtal-raul', 'Slóeðla lyftir höfðinu við vatnaliljurnar.'],
  gramedla_softer: ['samtal-hvisl', 'Egill og Mosi hlusta á Grameðlu hvísla.'],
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
  // Load only what Egill asks about. Keep both faces on a cache miss and
  // ignore a late load if the child has already turned to another question.
  let still, answer;
  function preparePicture(item) {
    const art = PICTURES[item.id];
    if (!art) { answer = null; return; }
    answer = item.answer ?? item.id;
    const [file, alt] = art;
    if (still?.dataset.file === file) return;
    still?.remove();
    const image = still = el(doc, 'img', 'fq-still');
    image.alt = alt;
    image.dataset.file = file;
    image.addEventListener('load', () => {
      if (open && image === still && scene.dataset.line === answer) scene.classList.add('fq-illustrated');
    });
    image.src = new URL('../../assets/book/images/' + file + '.webp', import.meta.url).href;
    scene.append(image);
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
  let promptText, previewTimer;
  const preview = questionPreview(doc, {
    canRead: () => open && !busy,
    read(item) {
      const handle = audio?.narrate?.(item.ask);
      // The book has its own sound and clock. A short silent reading
      // interval still gives the child the whole question when offline.
      const start = win.performance.now();
      const duration = 850 + friendEntry(item.ask).text.length * 38;
      const take = {
        get done() {
          const age = win.performance.now() - start;
          return age > 15000 || (handle && !handle.cancelled && !audio?.muted
            ? handle.done && age >= 400 : age >= duration);
        },
        cancel() { handle?.cancel?.(); },
      };
      win.clearTimeout(previewTimer);
      function tick() {
        if (!open || busy) return;
        if (take.done) preview.refresh();
        else previewTimer = win.setTimeout(tick, 50);
      }
      previewTimer = win.setTimeout(tick, 50);
      return take;
    },
    show(item) {
      if (item) show('egill', friendEntry(item.ask).text, item.ask);
      else show(null, promptText);
    },
  });

  function close() {
    if (!open) return;
    open = false;
    win.clearTimeout(previewTimer);
    preview.clear();
    win.clearTimeout(timer);
    pending?.();
    activeSound?.cancel?.();
    for (const dispose of disposers) dispose();
    panel.remove();
    onClose?.();
  }
  function show(who, text, id = '') {
    scene.dataset.line = id;
    scene.classList.toggle('fq-illustrated', id === answer && !!still?.naturalWidth);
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
    return choiceButton(doc, item, () => play(item), remembers(save, item.id), preview);
  }
  function menu(focusId) {
    preview.clear();
    win.clearTimeout(previewTimer);
    const subjects = QUESTIONS[friend];
    const again = subjects.every(q => remembers(save, q.id));
    promptText = again ? 'Hvað langar þig að heyra aftur?' : 'Hvað langar þig að spyrja um?';
    show(null, promptText);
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
    promptText = title;
    show(null, title);
    buttons.replaceChildren(...options.map(item => choiceButton(doc, item, () => play(item, back), false, preview)));
    extra.replaceChildren(choiceButton(doc, { id: 'back', icon: 'go', label: 'Til baka' }, () => menu(back)));
    buttons.firstElementChild.focus({ preventScroll: true });
  }
  async function play(item, from) {
    if (busy || !open) return;
    busy = true;
    const id = item.id;
    win.clearTimeout(previewTimer);
    const heard = preview.take(id);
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
        preparePicture(item);
        if (heard) {
          activeSound = heard;
          await pause(0, heard);
          activeSound = null;
        } else await say(item.ask);
        if (!open) return;
        if (item.answer) await say(item.answer);
        else if (RUMBLES[id]) {
          show(friend, RUMBLES[id], id);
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
  const visibility = () => {
    if (!doc.hidden) return;
    if (busy) close();
    else { preview.clear(); win.clearTimeout(previewTimer); show(null, promptText); }
  };
  doc.addEventListener('visibilitychange', visibility);
  disposers.push(() => doc.removeEventListener('visibilitychange', visibility));
  menu();
  audio?.sfx?.('friendHello', { friend });
  buttons.firstElementChild.focus({ preventScroll: true });
  return { close, get isOpen() { return open; } };
}
