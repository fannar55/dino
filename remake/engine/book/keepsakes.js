// The page can be reopened in any chapter. The save holds just the two
// discovery flags. Replaying a recording never advances the chapter.
export const LETTER = 'k1-letter';
export const STAMP = 'k1-trail-stamp';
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
  let dialog = null, origin = null;
  function close() {
    if (!dialog) return;
    dialog.remove();
    dialog = null;
    spread.inert = false;
    audio?.stop?.();
    origin?.focus?.({ preventScroll: true });
    origin = null;
  }
  function show(btn, stamp) {
    claim();
    close();
    origin = btn;
    audio?.stop?.();
    dialog = doc.createElement('div');
    dialog.className = 'egill-letter-backdrop';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', btn.getAttribute('aria-label'));
    const card = note(doc, stamp);
    const x = doc.createElement('button');
    x.type = 'button';
    x.className = 'egill-letter-close';
    x.textContent = '×';
    x.setAttribute('aria-label', 'Loka');
    x.addEventListener('click', close);
    card.append(x);
    if (!stamp) {
      const read = doc.createElement('button');
      read.type = 'button';
      read.className = 'egill-letter-read';
      read.textContent = 'Lesa aftur';
      const speak = () => audio?.narrate?.(NARRATION);
      read.addEventListener('click', speak);
      card.append(read);
      speak();
    } else audio?.sfx?.('newAnimal');
    dialog.append(card);
    dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
    spread.inert = true;
    root.append(dialog);
    x.focus?.({ preventScroll: true });
  }
  function render() {
    const seen = save.get().seen ?? [];
    for (const id of [LETTER, STAMP]) {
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
      btn.setAttribute('aria-label', id === STAMP ? 'Gullstimpill' : 'Bréf frá Fannari');
      btn.innerHTML = id === STAMP ? seal : envelope;
      press(btn, () => show(btn, id === STAMP));
      bar.append(btn);
      items.set(id, btn);
    }
    bar.hidden = !items.size;
  }
  return { close, render, get isOpen() { return Boolean(dialog); } };
}
