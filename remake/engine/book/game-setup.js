// The same questions in the same order, whatever game the child picked.
// Only the last "Já" hands the choice to the game. Back never changes a save.
import { pictureButton, playChoiceVoice, stopChoiceVoice } from './picture.js';
import { pressable } from './fx.js';

const games = {
  eitt: {
    title: 'Eitt!', solo: 'Við Kambeðlu', art: 'cards',
    prompt: 'Hve mörg spil?',
    short: ['four', 'green', 'Fjögur spil', 'Án plússpilanna', 'Tökum stuttan leik? Fjögur spil á hendi. Engin plússpil!'],
    full: ['seven', 'gold', 'Sjö spil', 'Með plússpilunum', 'Spilum með öllum spilunum? Sjö spil á hendi, líka plússpil!'],
  },
  veiddu: {
    title: 'Veiddu!', solo: 'Við Uggeðlu og Mosa', art: 'duo',
    prompt: 'Hvaða torfa?',
    short: ['pool', 'pond', 'Litla torfan', '12 pör', 'Veiðum litlu torfuna? Finnum tólf pör!'],
    full: ['sea', 'lake', 'Stóra torfan', '26 pör', 'Veiðum stóru torfuna? Finnum tuttugu og sex pör!'],
  },
  hals: {
    title: 'Háls og hali', solo: 'Við Kambeðlu', art: 'kamba',
    prompt: 'Hve langt klifrum við?',
    short: ['half', 'lake', 'Hálft fjall', 'Með skjöld', 'Tökum stuttan leik upp fjallið? Við byrjum í miðjunni, með skjöld!'],
    full: ['full', 'green', 'Allt fjallið', 'Frá rótum fjallsins', 'Klifrum alla leið? Við byrjum neðst á fjallinu!'],
  },
};

export function createGameSetup(doc, el, game, { active, tap, onExit, onResume, onStart, muted, multiplayer = true }) {
  if (doc.head && !doc.getElementById('game-setup-style')) {
    const link = doc.createElement('link');
    link.id = 'game-setup-style';
    link.rel = 'stylesheet';
    link.href = new URL('./game-setup.css', import.meta.url).href;
    doc.head.append(link);
  }
  const info = games[game];
  const mountain = game === 'hals';
  const prefix = mountain ? 'hd-' : game + '-';
  const win = doc.defaultView;
  let previous, kept, grid, mode, players, lastTouch, speaking;
  el.classList.add('game-setup');
  function make(tag, name, text) {
    const node = doc.createElement(tag);
    node.className = name;
    if (text) node.textContent = text;
    return node;
  }
  function bind(button, action) {
    const activate = event => {
      if (!active() || el.hidden || el.contains?.(button) === false) return;
      if (event.type === 'pointerup') {
        // A quick second tap mustn't pick a card on the next page too.
        if (lastTouch && event.timeStamp - lastTouch.timeStamp < 240 &&
            Math.hypot(event.clientX - lastTouch.clientX, event.clientY - lastTouch.clientY) < 30) return;
        lastTouch = event;
      }
      tap();
      action();
    };
    pressable(button, { win, onTap: activate });
    button.addEventListener('click', e => {
      if (!e.detail && !e.pointerType && !e.defaultPrevented && !doc.getElementById?.('book')?._keyboardAllow?.(button)) activate(e);
    });
    return button;
  }
  function stop() {
    if (speaking) stopChoiceVoice(doc);
    speaking = false;
  }
  function page(title, back) {
    stop();
    previous = back;
    const sheet = make('div', 'round-sheet');
    const heading = make('h2', 'round-title', title);
    const arrow = make('button', 'round-back', '←');
    arrow.type = 'button';
    arrow.setAttribute('aria-label', back ? 'Til baka' : 'Aftur í bókina');
    grid = make('div', 'round-options');
    sheet.append(bind(arrow, back || onExit), make('div', 'round-name', info.title), heading, grid);
    el.replaceChildren(sheet);
  }
  function card(name, art, color, label, action, sub) {
    const btn = pictureButton(doc, { art, label, sub, color, className: prefix + name });
    grid.append(bind(btn, action));
    return btn;
  }
  function resume() {
    page('Höldum við áfram?', null);
    card('continue', mountain ? 'trail' : info.art, 'green', 'Halda áfram', onResume);
    card('fresh', mountain ? 'full' : game === 'veiddu' ? 'fishing' : 'four', 'gold', 'Nýr leikur', who);
  }
  function who() {
    page('Hver spilar?', kept ? resume : null);
    card('solo', info.art, 'green', info.solo, () => length('solo'));
    if (mountain) card('share', 'shared', 'lake', 'Deila spjaldi', count);
    if (multiplayer) card(game === 'veiddu' ? 'multi-button' : 'multi', 'phone', 'plum',
      mountain ? 'Með símum' : 'Spilum saman', () => length('online'));
  }
  function count() {
    page('Hvað eruð þið mörg?', who);
    for (const [n, art, color] of [[2, 'two', 'green'], [3, 'three', 'lake'], [4, 'many', 'gold']]) {
      const btn = card('choice', art, color, n + ' leikmenn', () => length('shared', n));
      btn.dataset.players = String(n);
    }
  }
  function length(nextMode, n = 1) {
    mode = nextMode;
    players = n;
    page(info.prompt, mode === 'shared' ? count : who);
    for (const key of ['short', 'full']) {
      const [art, color, label, sub] = info[key];
      card(key, art, color, label, () => confirm(key), sub);
    }
  }
  function confirm(key) {
    const short = key === 'short';
    const [art, color, , , line] = info[key];
    const [question, detail] = line.split('? ');
    const replay = () => {
      if (muted?.()) return;
      speaking = true;
      playChoiceVoice(doc, 'book_val_' + game + (short ? '_stutt' : '_allt'));
    };
    page(question + '?', () => length(mode, players));
    grid.classList.add('round-confirm');
    const choice = card('prompt', art, color, detail, replay);
    choice.setAttribute('aria-label', 'Heyra aftur. ' + line);
    const answers = make('div', 'round-answers');
    const yes = make('button', 'round-yes', '✓ Já');
    const no = make('button', 'round-no', '× Nei');
    answers.append(bind(yes, () => {
      stop();
      // Leave the length choice ready if the lobby is cancelled.
      if (mode === 'online') length(mode, players);
      onStart({ short, online: mode === 'online', players });
    }), bind(no, previous));
    grid.append(answers);
    replay();
  }
  return {
    show(saved, first) {
      kept = !!saved;
      lastTouch = null;
      if (first) length(first);
      else if (kept) resume();
      else who();
    },
    back() {
      if (!previous || !active() || el.hidden) return false;
      previous();
      return true;
    },
    stop,
  };
}
