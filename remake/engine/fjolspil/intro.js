// A short illustrated invitation at the end of each game's first completed lesson.
// Only the final invitation button can ask the game to open a room. The QR symbol is a drawing, never a live code.
import { createSave } from '../save.js';
import { storyComplete } from '../book/map-chapters.js';
import { gamePictures, pictureButton } from '../book/picture.js';

const invite = ['saman', 'Egill, viltu bjóða vini að spila? Veldu þá Spilum saman.', 'Spilum saman', 'Veldu í byrjun leiks'];
const phones = ['simar', 'Viltu spila við vin sem er með síma? Veldu þá Með símum.', 'Með símum', 'Veldu í byrjun leiks'];
const hands = ['eitt', 'Þú sérð spilin þín hér. Vinur þinn sér sín spil í símanum!', 'Egill', 'Vinur'];
const scan = ['sima', 'Vinur þinn skannar kóðann með símanum sínum og velur sér eðlu.', 'Skanna kóðann', 'Velja nafn og eðlu'];
const lessons = {
  'yatzy-junior': [invite, scan, ['yatzy', 'Þú kastar hér. Vinur þinn kastar á símanum sínum!', 'Egill', 'Vinur']],
  eitt: [invite, scan, hands],
  veiddu: [invite, scan, hands],
  hals: [phones, scan, ['hals', 'Vinur þinn kastar teningnum í símanum. Þið sjáið báða kallana færast hér á borðinu!', 'Leikborð', 'Vinur']],
  sloedla: [
    ['hljom', 'Viltu fá vin í hljómsveitina? Ýttu á Spilum saman og veldu þér eðlu.', 'Spilum saman', 'Veldu eðlu'],
    ['lag', 'Vinur þinn skannar kóðann með símanum sínum. Svo spilar hvor á sína eðlu!', 'Egill', 'Vinur'],
  ],
};

const art = name => '<img alt="" src="' + new URL('../../assets/eitt/' + name + '.webp', import.meta.url).href + '">';
const qr = '<svg viewBox="0 0 25 25" class="fi-qr"><path fill="none" stroke="currentColor" stroke-width="2" d="M2 2h7v7H2zM16 2h7v7h-7zM2 16h7v7H2zM3 12h6m3-10v7m0 2v3h5v-2h6m-11 5v6m4-6v3h4v3m2-7v3"/><path d="M4 4h3v3H4zM18 4h3v3h-3zM4 18h3v3H4z"/></svg>';
const dice = '<span class="fi-die"><i></i><i></i><i></i><i></i><i></i></span>';
const cards = '<span class="fi-cards"><i></i><i></i><i></i></span>';
const pair = () => art('brontosaurus') + art('parasaurolophus');

function picture([id, , left, right]) {
  const invite = id === 'saman' || id === 'simar' || id === 'hljom';
  const screen = (label, thing, phone = false) => '<div><div class="fi-device' + (phone ? ' fi-phone' : '') + '">' + thing + '</div><b>' + label + '</b></div>';
  if (invite) return '<div><div class="fi-button">' + qr + left + '</div></div><div><div class="fi-pair"><img alt="" src="' +
    new URL('../../assets/sloedla/valmynd/spilum-saman.webp', import.meta.url).href + '"></div><b>' + right + '</b></div>';
  if (id === 'sima') return screen(left, qr) + screen(right, art('brontosaurus'), true);

  if (id === 'lag') return screen(left, art('parasaurolophus') + '<em>♫</em>') + screen(right, art('brontosaurus') + '<em>♪</em>', true);
  return screen(left, id === 'eitt' ? cards : id === 'hals' ? pair() : dice) + screen(right, id === 'eitt' ? cards : dice, true);
}

export function createMultiplayerIntro(doc, game, { save = createSave(), enabled = true, muted = () => false } = {}) {
  const win = doc?.defaultView;
  const key = 'fjolspil/intro/' + game;
  const steps = lessons[game];
  let pending = null, cancel = null;

  function show({ offer = true } = {}) {
    if (pending) return pending;
    const state = save?.get?.();
    if (!enabled || !steps || !save?.addSeen || state?.seen?.includes(key) || storyComplete(state) || !win?.HTMLDialogElement) return;
    const box = doc.createElement('dialog');
    box.className = 'fi-intro';
    box.setAttribute('aria-labelledby', 'fi-title');
    box.setAttribute('aria-describedby', 'fi-caption');
    box.dataset.game = game;
    const band = game === 'sloedla';
    box.innerHTML = '<header><h2 id="fi-title">Spilum saman</h2><span>Þarf nettengingu</span></header>' +
      '<div class="fi-art" aria-hidden="true"></div>' +
      '<div class="fi-line">' + art(band ? 'parasaurolophus' : 'mosi') + '<p id="fi-caption" aria-live="polite"></p></div>' +
      '<footer><button type="button" class="fi-skip">Sleppa</button><div class="fi-dots" aria-hidden="true"></div><button type="button" class="fi-next" autofocus>Áfram</button></footer>' +
      '<div class="fi-choices" hidden></div>';
    const next = box.querySelector('.fi-next');
    const skip = box.querySelector('.fi-skip');
    const footer = box.querySelector('footer');
    const choices = box.querySelector('.fi-choices');
    let deciding = false;
    let index = 0, timer, audio, confirm = false, paused = false, deadline, remaining;
    let resolve;
    pending = new Promise(done => { resolve = done; });
    const result = pending;
    function stop() {
      win.clearTimeout(timer);
      if (audio) {
        audio.onended = audio.onerror = null;
        audio.pause();
        audio.removeAttribute('src');
        audio = null;
      }
    }
    function finish(seen, together = false) {
      if (cancel !== abort) return;
      cancel = pending = null;
      stop();
      doc.removeEventListener('visibilitychange', sync);
      win.removeEventListener('message', message);
      win.removeEventListener('pagehide', abort);
      if (box.open) box.close();
      box.remove();
      if (seen) save.addSeen(key);
      resolve(together);
    }
    function abort() { finish(false); }
    // Do not change the meaning of either navigation button on the last page.
    // Wait for a deliberate choice after the demonstration, even with no sound.
    function advance(tap) {
      if (paused || deciding || cancel !== abort) return;
      if (++index < steps.length) return draw();
      if (!offer) return finish(true);
      stop();
      deciding = true;
      box.dataset.choosing = 'true';
      box.querySelector('.fi-art').hidden = true;
      box.querySelector('p').textContent = band ? 'Hver spilar?' : 'Viltu spila með vini?';
      footer.hidden = true;
      // A quick second tap where “Áfram” was must not choose a phone game.
      const protectUntil = win.performance.now() + 350;
      const choose = together => event => {
        if (paused) return;
        if (tap?.detail && event.detail && win.performance.now() < protectUntil &&
            Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) < 52) return;
        finish(true, together);
      };
      const solo = pictureButton(doc, { ...gamePictures[game], label: 'Spila sjálfur', className: 'fi-solo', onClick: choose(false) });
      const friend = pictureButton(doc, { art: 'phone', label: game === 'hals' ? 'Með símum' : 'Spilum saman',
        color: 'pink', className: 'fi-invite', onClick: choose(true) });
      choices.replaceChildren(solo, friend);
      choices.hidden = false;
      solo.focus?.({ preventScroll: true });
    }
    function wait(ms) {
      win.clearTimeout(timer);
      remaining = ms;
      if (paused) return;
      deadline = win.performance.now() + ms;
      timer = win.setTimeout(advance, ms);
    }
    function speak() {
      const current = audio;
      if (!current) return;
      current.play().catch(() => { if (audio === current && !paused) current.onerror?.(); });
    }
    function sync() {
      const was = paused;
      paused = doc.hidden || confirm;
      if (deciding || paused === was) return;
      if (paused) {
        audio?.pause();
        remaining = Math.max(0, deadline - win.performance.now());
        win.clearTimeout(timer);
      } else {
        wait(remaining);
        speak();
      }
    }
    function message(e) {
      if (e.source !== win.parent || e.origin !== win.location.origin || e.data?.type !== 'book:confirm-exit') return;
      confirm = e.data.paused === true;
      sync();
    }
    function draw() {
      stop();
      const step = steps[index], [id, text] = step;
      box.dataset.line = id;
      box.querySelector('.fi-art').innerHTML = picture(step);
      box.querySelector('p').textContent = text;
      box.querySelector('.fi-dots').innerHTML = steps.map((_, n) => n === index ? '<i class="here"></i>' : '<i></i>').join('');
      const last = index === steps.length - 1;
      const reading = Math.max(5000, text.length * 94);
      if (muted() || !win.Audio) return wait(reading);
      audio = new win.Audio(new URL('../../assets/audio/book/book_fj_' + id + '.mp3', import.meta.url).href);
      audio.onended = () => { audio = null; wait(last ? 850 : 480); };
      audio.onerror = () => { stop(); wait(reading); };
      wait(12000);
      if (!paused) speak();
    }
    cancel = abort;
    next.addEventListener('click', advance);
    skip.addEventListener('click', () => { if (!deciding) finish(true); });
    box.addEventListener('keydown', e => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      e.stopPropagation();
    });
    box.addEventListener('cancel', e => { e.preventDefault(); finish(true); });
    box.addEventListener('close', abort, { once: true });
    doc.addEventListener('visibilitychange', sync);
    win.addEventListener('message', message);
    win.addEventListener('pagehide', abort);
    doc.body.append(box);
    paused = doc.hidden;
    draw();
    box.showModal();
    return result;
  }

  return { show, cancel: () => cancel?.(), get active() { return Boolean(pending); } };
}
