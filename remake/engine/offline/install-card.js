// The card that asks the player to put the game on the home screen; forrit.js decides when. One <dialog> over the cover, in the paper of
// the game's other dialogs: the app's star, two lines, and either the button that opens the device's own dialog or the steps, each with
// the sign to look for and the word the menu itself has (Chrome's and Apple's menus say it in English: Apple's have no Icelandic).
//
//   const card = createInstallCard(doc, { chromeUrl, onInstall, onStay });
//   card.show('bod');   // one of CARDS below; the card opens if it was not
//   card.wait();        // its button stands still while the browser makes up its mind
//   card.close();       // card.state is then null
//
// It says nothing of who lives in the forest: the cover keeps that for the story (tests/byrjun.test.mjs).

const TITLE = 'Settu leikinn á heimaskjáinn';
const NEXT = 'Þá er hægt að setja hann á heimaskjáinn.';
const sign = name => ({ sign: name }), word = text => ({ word: text }), small = text => ({ small: text });
const APPLE = where => ({
  title: TITLE, text: 'Best er að gera þetta áður en ævintýrið byrjar.', // the app there keeps a save of its own, apart from Safari's
  steps: [['Ýttu á', sign('share'), ...where], ['Veldu', sign('add'), word('Add to Home Screen')], ['Ýttu á', word('Add')]],
});
export const CARDS = {
  bod: { title: TITLE, text: 'Þá fyllir hann allan skjáinn og virkar líka án nets.', main: 'Setja upp leikinn' },
  vinnur: { title: 'Andartak …', text: 'Tækið er að setja leikinn upp. Stjarnan birtist svo á heimaskjánum.' },
  komid: { title: 'Leikurinn er kominn á heimaskjáinn!', text: 'Lokaðu vafranum og ýttu á stjörnuna þar.' },
  android: { title: TITLE, steps: [['Ýttu á', sign('menu'), 'efst í horninu'], ['Veldu', sign('device'), word('Install')], ['Ýttu aftur á', word('Install')]] },
  ipad: APPLE(['efst á skjánum']),
  iphone: APPLE(['neðst á skjánum', small('(eða fyrst á ⋯)')]),
  chrome: { title: 'Opnaðu leikinn í Chrome', text: NEXT, main: 'Opna í Chrome', link: true },
  safari: { title: 'Opnaðu leikinn í Safari', text: NEXT, steps: [['Ýttu á', sign('more'), 'í horninu'], ['Veldu', word('Open in Safari')]] },
};

// The signs, as the browsers draw theirs: line icons, for finding the same shape on the screen.
const line = paths => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const dots = at => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1"/>`).join('')}</svg>`;
const SIGNS = {
  share: line('<path d="M12 15V3.5M8 7l4-3.8L16 7M8 10.5H6.2A1.7 1.7 0 0 0 4.5 12.2v7A1.7 1.7 0 0 0 6.2 21h11.6a1.7 1.7 0 0 0 1.7-1.8v-7a1.7 1.7 0 0 0-1.7-1.7H16"/>'),
  add: line('<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  device: line('<path d="M17 13.5V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M10 18h3M17.5 2.5v7m0 0-3-3m3 3 3-3"/>'),
  menu: dots([[12, 5], [12, 12], [12, 19]]),
  more: dots([[5, 12], [12, 12], [19, 12]]),
};
const SIGN_NAMES = { share: 'Share', add: 'plús', device: 'tæki með ör', menu: 'punktana þrjá', more: 'punktana þrjá' };

export function createInstallCard(doc, { chromeUrl = null, onInstall, onStay }) {
  let dialog = null, state = null;

  function el(tag, name, text = '') {
    const element = doc.createElement(tag);
    element.className = name;
    if (text) element.textContent = text;
    return element;
  }
  function part(what) {
    if (typeof what === 'string') return el('span', 'uppsetning-ord', what);
    if (what.word) return el('b', 'uppsetning-valmynd', what.word);
    if (what.small) return el('small', 'uppsetning-smatt', what.small);
    const icon = el('span', 'uppsetning-takn');
    icon.innerHTML = SIGNS[what.sign];
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', SIGN_NAMES[what.sign]);
    return icon;
  }
  function button(name, text, press) {
    const element = el('button', name, text);
    element.type = 'button';
    element.addEventListener('click', press);
    return element;
  }

  function show(name) {
    const { title, text, steps, main, link } = CARDS[name];
    state = name;
    const star = el('img', 'uppsetning-stjarna');
    star.src = './assets/icons/stjarna-192.png';
    star.alt = '';
    star.draggable = false;
    const heading = el('h2', 'uppsetning-titill', title);
    heading.id = 'uppsetning-titill';
    const parts = [star, heading];
    if (text) parts.push(el('p', 'uppsetning-texti', text));
    if (steps) {
      const list = el('ol', 'uppsetning-skref');
      for (const step of steps) {
        const row = el('li', 'uppsetning-skrefid');
        row.append(...step.map(part));
        list.append(row);
      }
      parts.push(list);
    }
    if (main && link) {
      const open = el('a', 'uppsetning-takki', main);
      open.href = chromeUrl;
      parts.push(open);
    } else if (main) parts.push(button('uppsetning-takki', main, onInstall));
    parts.push(button('uppsetning-spila', 'Spila í vafranum', onStay));
    const fresh = !dialog;
    if (fresh) {
      dialog = el('dialog', 'uppsetning');
      dialog.setAttribute('aria-labelledby', heading.id);
      dialog.setAttribute('aria-live', 'polite');
      dialog.tabIndex = -1;
      dialog.addEventListener('cancel', event => { event.preventDefault(); onStay(); }); // Escape and the tablet's back
    }
    dialog.dataset.state = name;
    dialog.replaceChildren(...parts);
    if (fresh) {
      doc.body.append(dialog);
      dialog.showModal?.();
      dialog.focus?.({ preventScroll: true }); // the card itself, so no button wears a ring nobody asked for
    }
  }

  function wait() {
    const main = dialog?.querySelector('.uppsetning-takki');
    if (!main) return;
    main.disabled = true;
    main.textContent = 'Andartak …';
  }

  function close() {
    dialog?.close?.();
    dialog?.remove();
    dialog = state = null;
  }

  return { show, wait, close, get state() { return state; } };
}
