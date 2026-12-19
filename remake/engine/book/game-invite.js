// The same little cover travels to the journal and identifies the game at the choice.
const covers = {
  'yatzy-junior': ['Litla Yatzy', 'eitt/mosi', '⚄', '#31795e'],
  eitt: ['Eitt!', 'book/images/kambedla-render', '★', '#bd533c'],
  veiddu: ['Veiddu', 'book/images/uggedla-render', '◉', '#096d92'],
  hals: ['Háls og hali', 'eitt/brontosaurus', '✦', '#386c48'],
  minnisspil: ['Saman getum við það!', 'eitt/pteranodon', '✦', '#315c98'],
  sloedla: ['Söngur Slóeðlu', 'eitt/parasaurolophus', '♫', '#784a9c'],
  bergmal: ['Bergmálshellirinn', 'eitt/trex', '✧', '#8e483d'],
};

export function createGameInvite(doc) {
  const win = doc.defaultView;
  function open(id, { reduced = false } = {}) {
    const [title, image, sign, color] = covers[id];
    const music = id === 'sloedla';
    const dialog = doc.createElement('dialog');
    dialog.className = 'game-invite';
    dialog.dataset.game = id;
    dialog.style.setProperty('--cover', color);
    dialog.setAttribute('aria-label', title);
    const art = `<img alt="" src="./assets/${image}.webp">`;
    dialog.innerHTML = `
      <div class="game-flight" aria-hidden="true">
        <div class="game-cover">${art}<strong>${title}</strong></div>
      </div>
      <section hidden>
        <div class="game-portrait" aria-hidden="true">${art}<b>${sign}</b></div>
        <div class="game-book-label">✦ &nbsp; Í bókinni þinni &nbsp; ✦</div>
        ${music ? `<div class="game-songs" role="group" aria-label="Veldu leik">
          <button type="button" aria-pressed="true" data-id="sloedla"><span aria-hidden="true">♫</span> Söngur Slóeðlu</button>
          <button type="button" aria-pressed="false" data-id="tjornin"><span aria-hidden="true">≋</span> Tjörnin mín</button>
        </div>` : `<h2>${title}</h2>`}
        <div class="game-actions">
          <button type="button" class="game-play"><span aria-hidden="true">▶</span> Spila núna</button>
          <button type="button" class="game-next">Halda áfram <span aria-hidden="true">➜</span></button>
        </div>
      </section>`;
    const flight = dialog.querySelector('.game-flight');
    const panel = dialog.querySelector('section');
    const play = dialog.querySelector('.game-play');
    const next = dialog.querySelector('.game-next');
    let touched = false;
    const hint = target => {
      play.classList.toggle('invite-hint', target === 'play');
      next.classList.toggle('invite-hint', target === 'next');
    };
    const dismissHelp = () => { touched = true; hint(null); };
    panel.addEventListener('pointerdown', dismissHelp);
    panel.addEventListener('keydown', dismissHelp);
    const songs = dialog.querySelectorAll('.game-songs button');
    let selected = id;
    let choice = null;
    const choose = game => {
      if (!panel.hidden && choice === null) choice = game;
    };
    for (const song of songs) song.addEventListener('click', () => {
      selected = song.dataset.id;
      for (const item of songs) item.setAttribute('aria-pressed', String(item === song));
      play.setAttribute('aria-label', 'Spila núna, ' + song.lastChild.textContent.trim());
    });
    play.addEventListener('click', () => choose(selected));
    dialog.querySelector('.game-next').addEventListener('click', () => choose('continue'));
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
      const book = doc.getElementById('journal-button')?.getBoundingClientRect();
      const dx = (book?.width ? book.left + book.width * .35 : win.innerWidth * .9) - win.innerWidth / 2;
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
