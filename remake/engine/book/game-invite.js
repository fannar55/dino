import { gamePictures, pictureButton } from './picture.js';

// Use the same cover for the flying card, the choice and the book.
const covers = {
  'yatzy-junior': ['Litla Yatzy', '⚄'],
  eitt: ['Eitt!', '★'],
  veiddu: ['Veiddu', '◉'],
  hals: ['Háls og hali', '✦'],
  minnisspil: ['Saman getum við það!', '✦'],
  sloedla: ['Söngur Slóeðlu', '♫'],
};

export function createGameInvite(doc) {
  const win = doc.defaultView;
  function open(id, { reduced = false } = {}) {
    const [title, sign] = covers[id];
    const music = id === 'sloedla';
    const dialog = doc.createElement('dialog');
    dialog.className = 'game-invite';
    dialog.dataset.game = id;
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `
      <div class="game-flight" aria-hidden="true"></div>
      <section hidden>
        <div class="game-book-label">✦ &nbsp; Í bókinni þinni &nbsp; ✦</div>
        <div class="invite-options"></div>
      </section>`;
    const flight = dialog.querySelector('.game-flight');
    const panel = dialog.querySelector('section');
    const options = dialog.querySelector('.invite-options');
    const play = pictureButton(doc, { ...gamePictures[id], className: 'game-play', label: title, onClick: () => choose(id) });
    play.setAttribute('aria-label', 'Spila núna, ' + title);
    const cover = play.cloneNode(true);
    cover.disabled = true;
    cover.classList.add('invite-cover');
    flight.append(cover);
    const next = pictureButton(doc, { art: 'walk', color: 'gold', label: 'Halda áfram', className: 'game-next', onClick: () => choose('continue') });
    options.append(play);
    const pond = music ? pictureButton(doc, { ...gamePictures.tjornin, label: 'Tjörnin mín', className: 'game-pond', onClick: () => choose('tjornin') }) : null;
    if (pond) options.append(pond);
    options.append(next);
    let touched = false;
    const hint = target => {
      play.classList.toggle('invite-hint', target === 'play');
      pond?.classList.toggle('invite-hint', target === 'pond');
      next.classList.toggle('invite-hint', target === 'next');
    };
    const dismissHelp = () => { touched = true; hint(null); };
    panel.addEventListener('pointerdown', dismissHelp);
    panel.addEventListener('keydown', dismissHelp);
    let choice = null;
    const choose = game => {
      if (!panel.hidden && choice === null) choice = game;
    };
    function onKey(e) {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (!e.repeat) choose('continue');
    }
    dialog.addEventListener('cancel', e => { e.preventDefault(); choose('continue'); });
    win.addEventListener('keydown', onKey, true);
    doc.body.append(dialog);
    dialog.showModal();
    const still = reduced || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      const journal = doc.getElementById('journal-button');
      const book = (journal?.querySelector?.('.journal-icon') ?? journal)?.getBoundingClientRect();
      const dx = (book?.width ? book.left + book.width / 2 : win.innerWidth * .9) - win.innerWidth / 2;
      const dy = (book?.height ? book.top + book.height / 2 : 48) - win.innerHeight / 2;
      flight.animate([
        { transform: 'translateY(12vh) scale(.15) rotate(-18deg)', opacity: 0 },
        { transform: 'scale(1.09) rotate(6deg)', opacity: 1, offset: .24 },
        { transform: 'scale(1) rotate(-4deg)', opacity: 1, offset: .58 },
        { transform: `translate(${dx * .45}px, ${dy * .86}px) scale(.69) rotate(12deg)`, opacity: 1, offset: .82 },
        { transform: `translate(${dx}px, ${dy}px) scale(.06) rotate(20deg)`, opacity: 0 },
      ], { duration: 1630, easing: 'ease-in-out', fill: 'both' });
      for (let i = 0; i < 16; i++) {
        const mote = doc.createElement('i');
        mote.textContent = i % 3 === 0 ? sign : '✦';
        flight.append(mote);
        const angle = 2 * Math.PI * i / 16;
        const shift = `translate(${Math.cos(angle) * 21}vmin, ${Math.sin(angle) * 24}vmin)`;
        mote.animate([
          { transform: 'scale(.1)', opacity: 0 },
          { transform: shift, opacity: 1, offset: .45 },
          { transform: shift + ' scale(.28) rotate(50deg)', opacity: 0 },
        ], { duration: 940, delay: i * 36, fill: 'both' });
      }
    }
    return {
      get choice() { return choice; },
      get touched() { return touched; },
      hint,
      reveal() {
        flight.remove();
        panel.hidden = false;
        play.focus({ preventScroll: true });
        if (!still) panel.animate([
          { transform: 'translateY(30px) scale(.92)', opacity: 0 },
          { transform: 'translateY(-3px) scale(1.015)', opacity: 1, offset: .78 },
          { transform: 'none' },
        ], { duration: 330, easing: 'ease-out' });
      },
      close() {
        win.removeEventListener('keydown', onKey, true);
        dialog.close();
        dialog.remove();
      },
    };
  }
  return { open };
}
