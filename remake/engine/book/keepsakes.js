import { storyComplete } from './map-chapters.js';
import { skyColours } from '../friends/sky.js';
import { plateTune } from '../friends/memory.js';
import { ICONS } from './icons.js';
import { travelLeaf } from './travel-leaf.js';
import { formatVideoTime } from './video-player.js';
import { videoUrl } from './video-assets.js';

// The page can be reopened in any chapter. The save holds only the
// discovery flags. Replaying a recording never advances the chapter.
export const LETTER = 'k1-letter';
export const STAMP = 'k1-trail-stamp';
export const TICKET = 'k2-ferry-ticket';
export const LEAF = 'k3-golden-leaf';
export const FIREFLY = 'k3-find-firefly';
export const MARKS = { bird: 'Bláberjavinur', eggs: 'Hreiður', baby: 'Sofandi ungi', butterfly: 'Gullfiðrildi', firefly: 'Gullna ljósflugan' };
export const firefly = `<svg viewBox="0 0 96 96" aria-hidden="true">
  <g stroke="#74381d" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M37 53Q-5 11 19 9Q41 6 46 45Q39 0 65 9Q83 20 57 53" fill="#bef8ff"/>
    <circle cx="32" cy="61" r="22" fill="#ffc028"/>
    <path d="M16 62Q18 47 31 47" fill="none" stroke="#fffad5" stroke-width="7"/>
    <path d="M61 39L59 24M72 39L80 26" fill="none"/>
    <circle cx="63" cy="55" r="22" fill="#ad5426"/>
  </g>
  <g fill="#fffdf2"><ellipse cx="57" cy="52" rx="7" ry="9"/><ellipse cx="74" cy="52" rx="7" ry="9"/></g>
  <path d="M59 51V54M75 51V54" stroke="#231536" stroke-linecap="round" stroke-width="7"/>
  <path d="M61 65Q66 70 72 65" fill="none" stroke="#42161a" stroke-linecap="round" stroke-width="3"/>
  <path d="M14 25L17 35L27 38L17 41L14 51L11 41L1 38L11 35ZM50 71L53 79L61 82L53 85L50 93L47 85L39 82L47 79Z" fill="#ffffcd"/>
</svg>`;
export const leaf = `<svg viewBox="0 0 96 96" aria-hidden="true">
  <path fill="#f3a320" stroke="#874623" stroke-width="4" d="M22 73Q1 23 81 10Q91 79 31 79Z"/>
  <path fill="#ffdd52" d="M23 70Q6 29 77 14Q46 42 23 70"/>
  <path fill="none" stroke="#995018" stroke-linecap="round" stroke-width="4" d="M12 88Q37 52 68 27M30 63L25 49M43 50L43 32M34 59L58 59M50 43L68 42"/>
  <path fill="#fff9bd" d="M26 2L30 15L43 19L30 23L26 36L22 23L9 19L22 15Z"/>
</svg>`;
export const ticket = `<svg viewBox="0 0 124 86" aria-hidden="true">
  <g stroke-linejoin="round" stroke-linecap="round">
  <path d="M5 10H119V31Q101 43 119 55V76H5V55Q23 43 5 31Z" fill="#ffcc47" stroke="#743c18" stroke-width="4"/>
  <path d="M15 17H109M15 69H109" stroke="#fff4b1" stroke-width="3"/>
  <path d="M80 13V73" stroke="#a75b19" stroke-width="2.5" stroke-dasharray="4 5"/>
  <path d="M25 54Q31 19 43 22T62 52" stroke="#9e3d21" stroke-width="2.5" fill="#eb6741"/>
  <path d="M33 48L42 25M43 48L49 27M52 49L55 37" stroke="#ffb258" stroke-width="3"/>
  <path d="M18 57Q31 41 45 45Q53 49 55 38Q56 28 64 32L74 40Q77 48 65 45Q61 63 42 57Z" fill="#51cdbe" stroke="#12565e" stroke-width="2.5"/>
  <circle cx="63" cy="37" r="2.2" fill="#242935"/>
  <path d="M21 61Q26 57 31 61T41 61T51 61T61 61T71 61" fill="none" stroke="#116b85" stroke-width="4"/>
  <g stroke="#245745" stroke-width="2.5" fill="#9ad655">
  <ellipse cx="96" cy="47" rx="12" ry="9"/><circle cx="89" cy="39" r="5"/><circle cx="102" cy="39" r="5"/>
  <path d="M90 47Q96 54 102 47M89 39h.1M102 39h.1" fill="none"/></g></g></svg>`;
const LEAF_CAPTIONS = [
  [.53, 5.94, '[Bjöllur óma hærra og hærra]'],
  [7.92, 11.77, 'Egill – Vá… Mosi er pínulítill!'],
  [12.25, 15.86, 'Mosi – Ég er ekki lítill, ég er langt í burtu!'],
  [18.25, 19.78, 'Egill – Vúúú!'],
  [20.67, 22.12, '[Egill hlær]'],
  [23.04, 24.33, 'Mosi – Úff!'],
  [24.96, 27.1, '[Stjarna ljósfluganna glitrar]'],
];
export const MESSAGE = 'Til Egils, besta landkönnuðar skógarins. Haltu áfram að vera forvitinn. Kveðja, Fannar';
export const NARRATION = 'book_k1_letter';
export const envelope = `<svg viewBox="0 0 96 76" aria-hidden="true">
 <g stroke="#874116" stroke-width="3" stroke-linejoin="round"><rect x="4" y="12" width="88" height="59" rx="8" fill="#ffce54"/>
 <path d="M7 67L45 37Q48 34 52 37L89 67" fill="#ffde76"/>
 <path d="M6 17L43 45Q48 49 53 45L90 17Q90 12 83 12H13Q6 12 6 17Z" fill="#fff1a7"/>
 <path d="M48 33C30 19 24 43 48 54C71 43 66 19 48 33Z" fill="#d95237"/></g></svg>`;
export const seal = `<svg viewBox="0 0 96 96" aria-hidden="true">
 <path d="M23 51L14 95L30 86L41 95L48 60L56 95L66 86L82 95L72 51" fill="#087d78" stroke="#154946" stroke-width="3"/>
 <circle cx="48" cy="41" r="37" fill="#ffcc47" stroke="#864010" stroke-width="4"/>
 <circle cx="48" cy="41" r="30" fill="#ffdf72" stroke="#c78215" stroke-width="3" stroke-dasharray="4 3"/>
 <path d="M48 18L54 33L71 35L58 46L62 62L48 53L34 62L38 46L25 35L42 33Z" fill="#fffbce" stroke="#9e570e" stroke-width="3" stroke-linejoin="round"/></svg>`;

export function note(doc, stamp = false) {
  const panel = doc.createElement('section');
  panel.className = 'egill-note';
  panel.setAttribute('aria-label', stamp ? 'Gullstimpill' : 'Bréf frá Fannari');
  const copy = stamp ? ['Gullstimpill', 'Þú fannst bjölluna, froskinn og snigilinn á slóðinni!', 'Landkönnuður skógarins'] : MESSAGE.split(/(?<=\.) /);
  panel.innerHTML = (stamp ? seal : envelope) + '<div>' + copy.map(p => '<p>' + p + '</p>').join('') + '</div>';
  return panel;
}

// Native video toolbars add their own volume and subtitle switches. Keep
// playback and scrubbing, with captions following the film even across seeks.
function clipPlayer(doc, movie) {
  const player = doc.createElement('div');
  player.className = 'egill-clip';
  const bar = doc.createElement('div');
  bar.className = 'egill-clip-bar';
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'egill-clip-play';
  const seek = doc.createElement('input');
  seek.type = 'range';
  seek.min = '0';
  seek.step = '0.01';
  seek.setAttribute('aria-label', 'Spóla í myndbandi');
  const time = doc.createElement('span');
  function position() {
    const duration = Number.isFinite(movie.duration) ? movie.duration : 0;
    seek.disabled = !duration;
    seek.max = String(duration);
    seek.value = String(movie.currentTime || 0);
    time.textContent = formatVideoTime(movie.currentTime) + ' / ' + formatVideoTime(duration);
    seek.setAttribute('aria-valuetext', time.textContent);
  }
  function status() {
    const playing = !movie.paused && !movie.ended;
    toggle.innerHTML = playing ? ICONS.pause : ICONS.play;
    toggle.setAttribute('aria-label', playing ? 'Gera hlé á myndbandi' : 'Spila myndband');
  }
  function playPause() {
    if (movie.paused || movie.ended) movie.play()?.catch(status);
    else movie.pause();
  }
  for (const event of ['play', 'pause', 'ended']) movie.addEventListener(event, status);
  for (const event of ['durationchange', 'timeupdate', 'seeked']) movie.addEventListener(event, position);
  movie.addEventListener('click', playPause);
  toggle.addEventListener('click', playPause);
  seek.addEventListener('input', () => { movie.currentTime = Number(seek.value); });
  bar.append(toggle, seek, time);
  if (player.requestFullscreen && doc.fullscreenEnabled) {
    const expand = doc.createElement('button');
    expand.type = 'button';
    expand.innerHTML = '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="M5 13V5h8m6 0h8v8m0 6v8h-8m-6 0H5v-8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
    expand.setAttribute('aria-label', 'Fylla skjá');
    expand.addEventListener('click', () => {
      const request = doc.fullscreenElement === player ? doc.exitFullscreen() : player.requestFullscreen();
      request.catch(() => {});
    });
    player.addEventListener('fullscreenchange', () => {
      expand.setAttribute('aria-label', doc.fullscreenElement === player ? 'Minnka myndband' : 'Fylla skjá');
    });
    bar.append(expand);
  }
  player.append(movie, bar);
  status();
  position();
  return player;
}

// The seal is also a keyboard target. A stroke on any edge of the paper
// starts the same six lights, even if the finger comes in from the middle.
function lightLetter(doc, card, save, audio) {
  const colours = skyColours(save), tune = plateTune(save);
  const seal = doc.createElement('button');
  seal.type = 'button';
  seal.className = 'letter-edge';
  seal.setAttribute('aria-label', colours.length ? 'Kveikja á stjörnum Egils' : 'Lýsa upp bréfið');
  card.classList.add('letter-home');
  card.append(seal);
  const stars = colours.map(colour => {
    const star = doc.createElement('span');
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '★';
    star.style.setProperty('--friend-light', colour);
    seal.append(star);
    return star;
  });
  let reading = null, notes = null, end = null;
  const lights = [];
  function clear() {
    clearTimeout(end);
    lights.splice(0).forEach(clearTimeout);
    seal.classList.remove('lit');
    for (const star of stars) star.classList.remove('lit');
  }
  function glow() {
    if (seal.classList.contains('lit')) return;
    seal.classList.add('lit');
    const quiet = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    stars.forEach((star, i) => lights.push(setTimeout(() => star.classList.add('lit'), quiet ? 0 : 295 * i)));
    end = setTimeout(clear, stars.length ? 3000 : 1650);
  }
  function stroke(event) {
    if (event.type === 'pointermove' && !event.buttons) return;
    if (event.target.closest?.('button:not(.letter-edge)')) return;
    const rect = card.getBoundingClientRect();
    if (Math.min(event.clientX - rect.left, rect.right - event.clientX, event.clientY - rect.top, rect.bottom - event.clientY) < 30) glow();
  }
  seal.addEventListener('click', glow);
  card.addEventListener('pointerdown', stroke);
  card.addEventListener('pointermove', stroke);
  function read(handle) {
    clearTimeout(notes);
    reading = handle;
    if (!tune.length || !handle || audio?.muted) return;
    let i = 0;
    function finish() {
      if (handle !== reading || handle.cancelled || doc.hidden || audio?.muted) return;
      if (!handle.done) { notes = setTimeout(finish, 100); return; }
      if (i === 0) glow();
      audio?.sfx?.('plateNote', { index: tune[i++], level: .64 });
      if (i < tune.length) notes = setTimeout(finish, 380);
    }
    notes = setTimeout(finish, 200);
  }
  return { read, stop() { clear(); clearTimeout(notes); reading = null; } };
}

export function createKeepsakes(doc, { root, spread, save, audio, claim, press, onChange, onClose }) {
  const bar = doc.createElement('div');
  bar.className = 'egill-keepsakes';
  spread.append(bar);
  const items = new Map();
  let firstShelf = true;
  let dialog = null, origin = null, movie = null, letter = null;
  function close() {
    if (!dialog) return;
    letter?.stop();
    letter = null;
    if (movie) {
      doc.removeEventListener?.('visibilitychange', hold);
      movie.pause();
      movie.removeAttribute('src');
      movie.load?.();
      movie = null;
    }
    dialog.remove();
    dialog = null;
    spread.inert = false;
    audio?.stop?.();
    origin?.focus?.({ preventScroll: true });
    origin = null;
    onClose?.();
  }
  function hold() { if (doc.hidden) movie?.pause(); }
  function markRead(btn, id) {
    if (!btn.classList.contains('has-unseen')) return;
    save.addSeen('keepsake:' + id);
    btn.classList.remove('has-unseen');
    btn.removeAttribute('aria-description');
    onChange?.();
  }
  function show(btn, id) {
    claim();
    close();
    origin = btn;
    audio?.stop?.();
    dialog = doc.createElement('div');
    dialog.className = 'egill-letter-backdrop';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', btn.getAttribute('aria-label'));
    const golden = id === LEAF;
    const card = id === LETTER || id === STAMP ? note(doc, id === STAMP) : doc.createElement('section');
    if (id === LETTER && storyComplete(save.get())) {
      card.append(travelLeaf(doc, 'home', 'leaf-pressed'));
      letter = lightLetter(doc, card, save, audio);
    }
    if (id === FIREFLY) {
      markRead(btn, id);
      card.className = 'egill-note egill-firefly';
      card.innerHTML = firefly + '<p>Gullna ljósflugan</p><p>Egill og Þórseðla hjálpuðu mér heim til hinna ljósfluganna við Spegilvatn.</p>';
    }
    if (golden || id === TICKET) {
      card.className = 'egill-note egill-ferry' + (golden ? ' egill-leaf' : '');
      card.innerHTML = golden ? '<header>' + leaf + '<span>Hátt yfir trjánum</span></header>' : '<header>' + ticket + '<span>Ferjumiði Egils</span></header>';
      movie = doc.createElement('video');
      movie.addEventListener('playing', () => markRead(btn, id), { once: true });
      movie.setAttribute('aria-label', golden ? 'Egill á hálsi Þórseðlu' : 'Laumufarþeginn á horni Mosa');
      movie.playsInline = true;
      movie.muted = Boolean(audio?.muted);
      movie.src = videoUrl(golden ? 'gulllauf.mp4' : 'ferjumidi.mp4');
      const Cue = doc.defaultView?.VTTCue;
      if (movie.addTextTrack && Cue) {
        const cc = movie.addTextTrack('captions', 'Íslenska', 'is');
        cc.mode = 'showing';
        if (golden) {
          for (const cue of LEAF_CAPTIONS) cc.addCue(new Cue(...cue));
        } else {
          cc.addCue(new Cue(1.79, 2.55, '[Skvamp!]'));
          cc.addCue(new Cue(2.7, 5.69, 'Mosi – Hei! Nú er ég ennþá blautari!'));
          cc.addCue(new Cue(6.2, 6.8, '[Kvakk!]'));
          cc.addCue(new Cue(6.81, 8.38, '[Egill hlær]'));
        }
      }
      doc.addEventListener?.('visibilitychange', hold);
      card.append(clipPlayer(doc, movie));
      if (golden) {
        const words = doc.createElement('p');
        words.textContent = '„Stundum þarf maður að fara svolítið hátt upp til að sjá hvað heimurinn er stór og fallegur.“ — Þórseðla';
        card.append(words);
        const marks = Object.entries(MARKS).filter(([key]) => save.get().seen?.includes('k3-find-' + key));
        if (marks.length) {
          const finds = doc.createElement('small');
          finds.textContent = marks.map(([, title]) => '✦ ' + title).join('   ');
          card.append(finds);
        }
      }
    }
    const x = doc.createElement('button');
    x.type = 'button';
    x.className = 'egill-letter-close';
    x.textContent = '×';
    x.setAttribute('aria-label', 'Loka');
    x.addEventListener('click', close);
    card.append(x);
    if (id === LETTER || id === FIREFLY) {
      const read = doc.createElement('button');
      read.type = 'button';
      read.className = 'egill-letter-read';
      read.textContent = id === LETTER ? 'Lesa aftur' : 'Hlusta aftur';
      const speak = () => {
        const handle = audio?.narrate?.(id === LETTER ? NARRATION : 'k3_egill_gold');
        letter?.read(handle);
      };
      read.addEventListener('click', speak);
      card.append(read);
      speak();
    } else if (id === STAMP) audio?.sfx?.('newAnimal');
    dialog.append(card);
    // The token opens on pointerup. A touchscreen can send that tap's click to
    // the new backdrop or a player control before either has been pressed.
    let pressedInside = false;
    dialog.addEventListener('pointerdown', () => { pressedInside = true; }, { capture: true, once: true });
    dialog.addEventListener('click', e => {
      if (!pressedInside && e.detail > 0) {
        e.preventDefault();
        e.stopPropagation();
      } else if (e.target === dialog) close();
    }, true);
    spread.inert = true;
    root.append(dialog);
    movie?.play()?.catch(() => {}); // The play button can retry after a blocked start.
    x.focus?.({ preventScroll: true });
  }
  let shone = false;
  function showBookmark(btn) {
    if (shone || btn.classList.contains('leaf-returned')) return;
    btn.classList.add('leaf-returned');
    btn.addEventListener('animationend', e => {
      if (e.animationName !== 'leaf-shine') return;
      shone = true;
      btn.classList.remove('leaf-returned');
    });
  }
  function render() {
    const state = save.get();
    const complete = storyComplete(state);
    let arriving = 0;
    for (const [id, label, icon] of [
      [LETTER, 'Bréf frá Fannari', envelope], [STAMP, 'Gullstimpill', seal],
      [TICKET, 'Ferjumiði Egils', ticket], [LEAF, 'Gulllauf Þórseðlu', leaf],
      [FIREFLY, MARKS.firefly, firefly],
    ]) {
      // The letter, clips and firefly can be revisited after the story.
      // The trail stamp still certifies the three actual discoveries.
      if (!state.seen?.includes(id) && (!complete || id === STAMP)) {
        items.get(id)?.remove();
        items.delete(id);
        continue;
      }
      if (items.has(id)) {
        if (id === LETTER && complete) showBookmark(items.get(id));
        continue;
      }
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'egill-token';
      if (id === LETTER && complete) showBookmark(btn);
      btn.setAttribute('data-keepsake', id);
      btn.setAttribute('aria-label', label);
      btn.innerHTML = icon;
      // Only a new delivery should fly in. An old collection opens at rest.
      // Animate the drawing, leaving the full button tappable from the start.
      if (!firstShelf) {
        btn.classList.add('token-arriving');
        btn.style.setProperty('--token-delay', (arriving++ * 95) + 'ms');
        btn.addEventListener('animationend', event => {
          if (event.animationName === 'charm-arrives') btn.classList.remove('token-arriving');
        });
      }
      press(btn, () => show(btn, id));
      bar.append(btn);
      items.set(id, btn);
    }
    // The letter and stamp are presented in the forest. The two short
    // films and the firefly's page are discoveries inside the book.
    for (const [id, btn] of items) {
      const fresh = [TICKET, LEAF, FIREFLY].includes(id) && !state.seen.includes('keepsake:' + id);
      btn.classList.toggle('has-unseen', fresh);
      if (fresh) btn.setAttribute('aria-description', 'Nýtt!');
      else btn.removeAttribute('aria-description');
    }
    firstShelf = false;
    bar.hidden = !items.size;
  }
  // The discoveries spread opens the same note or player as the charm. In
  // particular, a film remains new until the player has actually started it.
  function enter(id) {
    const btn = items.get(id);
    if (!btn || btn.parentNode !== bar) return false;
    show(btn, id);
    return true;
  }
  const hasNew = () => [...items.values()].some(btn => btn.classList.contains('has-unseen'));
  return { bar, enter, close, render, hasNew, get isOpen() { return Boolean(dialog); } };
}
