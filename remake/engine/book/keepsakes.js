// The page can be reopened in any chapter. The save holds only the
// discovery flags. Replaying a recording never advances the chapter.
export const LETTER = 'k1-letter';
export const STAMP = 'k1-trail-stamp';
export const TICKET = 'k2-ferry-ticket';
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

export function createKeepsakes(doc, { root, spread, save, audio, claim, press }) {
  const bar = doc.createElement('div');
  bar.className = 'egill-keepsakes';
  spread.append(bar);
  const items = new Map();
  let dialog = null, origin = null, movie = null;
  function close() {
    if (!dialog) return;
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
  }
  function hold() { if (doc.hidden) movie?.pause(); }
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
    const card = id === TICKET ? doc.createElement('section') : note(doc, id === STAMP);
    if (id === TICKET) {
      card.className = 'egill-note egill-ferry';
      card.innerHTML = '<header>' + ticket + '<span>Ferjumiði Egils</span></header>';
      movie = doc.createElement('video');
      movie.setAttribute('aria-label', 'Laumufarþeginn á horni Mosa');
      movie.controls = true;
      movie.playsInline = true;
      movie.muted = Boolean(audio?.muted);
      movie.src = 'assets/book/videos/ferjumidi.mp4';
      // Native CC follows the system video preferences. No extra request
      // or caption timer is needed when the film pauses or is scrubbed.
      const Cue = doc.defaultView?.VTTCue;
      if (movie.addTextTrack && Cue) {
        const cc = movie.addTextTrack('captions', 'Íslenska', 'is');
        cc.addCue(new Cue(1.79, 2.55, '[Skvamp!]'));
        cc.addCue(new Cue(2.7, 5.69, 'Mosi – Hei! Nú er ég ennþá blautari!'));
        cc.addCue(new Cue(6.2, 6.8, '[Kvakk!]'));
        cc.addCue(new Cue(6.81, 8.38, '[Egill hlær]'));
      }
      doc.addEventListener?.('visibilitychange', hold);
      card.append(movie);
    }
    const x = doc.createElement('button');
    x.type = 'button';
    x.className = 'egill-letter-close';
    x.textContent = '×';
    x.setAttribute('aria-label', 'Loka');
    x.addEventListener('click', close);
    card.append(x);
    if (id === LETTER) {
      const read = doc.createElement('button');
      read.type = 'button';
      read.className = 'egill-letter-read';
      read.textContent = 'Lesa aftur';
      const speak = () => audio?.narrate?.(NARRATION);
      read.addEventListener('click', speak);
      card.append(read);
      speak();
    } else if (id === STAMP) audio?.sfx?.('newAnimal');
    dialog.append(card);
    dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
    spread.inert = true;
    root.append(dialog);
    movie?.play()?.catch(() => {}); // A browser may require the native play button.
    x.focus?.({ preventScroll: true });
  }
  function render() {
    const seen = save.get().seen ?? [];
    for (const id of [LETTER, STAMP, TICKET]) {
      if (!seen.includes(id)) {
        items.get(id)?.remove();
        items.delete(id);
        continue;
      }
      if (items.has(id)) continue;
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'egill-token';
      btn.setAttribute('data-keepsake', id);
      btn.setAttribute('aria-label', id === TICKET ? 'Ferjumiði Egils' : id === STAMP ? 'Gullstimpill' : 'Bréf frá Fannari');
      btn.innerHTML = id === TICKET ? ticket : id === STAMP ? seal : envelope;
      press(btn, () => show(btn, id));
      bar.append(btn);
      items.set(id, btn);
    }
    bar.hidden = !items.size;
  }
  return { close, render, get isOpen() { return Boolean(dialog); } };
}
