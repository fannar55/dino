import { FOSSIL_ART, FOSSIL_HUES } from './fossil-art.js';

// Keep ownership separate from the shared, depleted board. The race still
// has exactly the same random rolls, positions and winning square.
export function trackFinds(prev, outcome, local, computer) {
  const known = list => [...new Set((Array.isArray(list) ? list : []).filter(k => Object.hasOwn(FOSSIL_ART, k)))];
  const record = { mine: known(prev?.mine), theirs: known(prev?.theirs), asked: known(prev?.asked) };
  const kind = outcome.fossilFound?.kind;
  const bucket = local ? record.mine : computer ? record.theirs : null;
  if (bucket && kind && !bucket.includes(kind)) bucket.push(kind);
  return record;
}

export function offerFor(record, landed, final, collection = []) {
  if (record.mine.length && final) return null;
  const candidates = record.theirs.filter(k => !record.asked.includes(k) && !record.mine.includes(k));
  if (!final) return candidates.includes(landed) ? landed : null;
  return candidates.find(k => !collection.includes(k)) ?? candidates[0] ?? null;
}

export function askForImprint(doc, root, kind, name, portrait, calm, take) {
  const panel = doc.createElement('div');
  panel.className = 'hd-imprint';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Afþrykk með Þórseðlu');
  panel.innerHTML = `<div class="hd-imprint-paper">
    <div><img src="${portrait}" alt=""><strong>Viltu taka afþrykk með mér?</strong></div>
    <button class="hd-stone" type="button" aria-label="Taka afþrykk · ${name}">
      <span class="hd-sticker">${FOSSIL_ART[kind]}</span><i></i><b>${name}</b>
    </button>
    <button class="hd-pass" type="button">Halda áfram</button>
  </div>`;
  root.appendChild(panel);
  const stone = panel.querySelector('.hd-stone');
  const pass = panel.querySelector('.hd-pass');
  const sticker = stone.querySelector('.hd-sticker');
  sticker.style.setProperty('--hue', FOSSIL_HUES[kind]);
  let resolve, accepted = false, pointer = null, timer;
  const done = new Promise(finish => { resolve = finish; });
  const close = () => {
    clearTimeout(timer);
    panel.remove();
    resolve(accepted);
  };
  const press = () => {
    if (accepted || !panel.isConnected) return;
    accepted = true;
    pass.disabled = stone.disabled = true;
    panel.classList.add('printed');
    stone.querySelector('b').textContent = 'Í safninu!';
    take(sticker);
    timer = setTimeout(close, calm ? 650 : 1100);
  };
  stone.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || accepted) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    stone.setPointerCapture?.(e.pointerId);
  });
  stone.addEventListener('pointermove', e => {
    if (e.pointerId === pointer?.id && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) >= 16) press();
  });
  stone.addEventListener('lostpointercapture', () => { pointer = null; });
  stone.addEventListener('click', press);
  pass.addEventListener('click', close);
  stone.focus({ preventScroll: true });
  return { close, done };
}
