// The same pictures have the same meaning on stage and in the book.
// Only these fixed SVG paths are markup. Labels and captions are text nodes.
const ART = {
  oak: '<path fill="#8cb940" d="M12 32C0 34 1 19 8 18Q6 10 16 10C18 1 32 1 33 11Q43 10 41 21C51 28 40 37 32 32Q24 38 12 32Z"/><path fill="#c68045" d="M14 44Q24 38 20 30l-7-8 9 5 2-11 2 11 10-7-8 11Q25 37 34 44Z"/><path d="M11 17q0-4 5-4m6-4q4-3 7 0" fill="none" stroke="#efef85"/>',
  speaker: '<path d="M5 17h8L26 7v34L13 31H5Z" fill="currentColor" stroke="none"/><path d="M32 16q8 8 0 16M38 9q13 15 0 30" fill="none" stroke="currentColor" stroke-width="4"/>',
  leaf: '<path fill="#9dc74a" d="M7 39Q-2 14 41 5Q47 43 7 39Z"/><path fill="none" d="M3 45L33 13M21 27L20 18M14 34L29 32"/>',
  star: '<path fill="#ffcd3c" d="M24 3 31 16 46 19 35 30 37 44 24 37 10 44 13 30 2 19 17 16Z"/><path stroke="#fff4b1" stroke-width="3" d="M15 22l6-1 4-9" fill="none"/>',
  note: '<path fill="#e986a3" d="M14 12 41 4v30c0 10-17 13-17 4q0-7 12-8V15l-17 5v17C16 48 2 46 3 39q1-7 11-7Z"/>',
  frog: '<path d="M10 21C0 26 2 41 24 42c23-1 25-16 14-21" fill="#b0d969"/><path fill="#88bf4d" d="M5 26C1 7 13 4 22 14h5C38 2 48 12 43 28Q24 38 5 26Z"/><g fill="#fffbea"><circle cx="14" cy="18" r="6"/><circle cx="34" cy="18" r="6"/></g><path d="M14 17v2m20-2v2M12 30q12 11 24 0" fill="none"/>',
  fish: '<path fill="#ffad40" d="M4 23Q12 6 31 11l-2 4 5 4 11-7-3 13 3 12-11-7Q13 48 4 23Z"/><path d="M18 14q9 8 2 20M29 22l-5 4 5 2" fill="#ff8035"/><circle cx="13" cy="21" r="2" fill="#553126"/>',
  fly: '<ellipse cx="17" cy="16" rx="8" ry="12" transform="rotate(-45 17 16)" fill="#d2f6ff"/><ellipse cx="31" cy="16" rx="8" ry="12" transform="rotate(45 31 16)" fill="#e6fcff"/><ellipse cx="24" cy="33" rx="10" ry="12" fill="#ffd13a"/><circle cx="24" cy="19" r="8" fill="#c78145"/><path d="M21 12 16 4m11 8 5-8"/><path stroke="#fffae1" d="M20 18v2m8-2v2"/>',
  heart: '<path fill="#ff8973" d="M24 43Q0 24 4 14q5-14 20-2Q39 0 44 14q4 10-20 29Z"/><path stroke="#ffe0a9" d="M10 17q1-5 5-5"/>',
  mountain: '<path d="m3 40 14-23 6 7L32 6l14 34Z" fill="#9db0d8"/><path d="m24 22 8-16 8 19-9-5-4 5Z" fill="#fffdf2"/><path fill="#f3f5ff" d="M5 17Q0 9 9 10q5-10 12 0 7 0 3 7Z"/>',
  wing: '<path d="M10 39Q0 23 43 4q-1 10-10 15l8-1q-3 9-14 12l6 1q-4 9-23 8Z" fill="#f39db7"/><path d="M5 44 30 20" fill="none"/>',
  feather: '<path d="M12 35C6 27 19 3 39 5q2 6-1 14l-8 3 5 2Q25 37 12 35Z" fill="#ffedc3"/><path d="M4 44 32 14M17 31l-1-7" fill="none"/>',
  shell: '<path d="M16 34C-2 11 37-6 39 19Q41 38 12 37L8 42Q2 36 4 30Z" fill="#f0bd69"/><path d="M16 33Q38 27 30 17Q22 10 17 18Q15 26 24 23" fill="none"/>',
  bubbles: '<circle cx="16" cy="30" r="13" fill="#91dadd"/><circle cx="34" cy="13" r="9" fill="#aecdf7"/><circle cx="37" cy="35" r="5" fill="#cdf2fe"/><path d="M9 29q0-5 6-6m16-10q0-3 3-3" stroke="#fff"/>',
  flower: '<path d="M24 45V28M23 41Q5 40 7 31q9-2 16 10" fill="#92bb52"/><path d="M17 11Q26-5 32 11q19-2 8 12 3 14-15 7-14 9-14-6Q-3 10 17 11Z" fill="#fff1d2"/><circle cx="25" cy="19" r="7" fill="#ffca32"/>',
  air: '<path d="M4 17h27q13-8 1-13M7 24h33q10 3 2 10M4 31h17q13 4 3 12" fill="none" stroke="#459da3" stroke-width="5"/>',
  eye: '<path d="M3 24Q22-4 45 24 22 53 3 24Z" fill="#fff4df"/><circle cx="24" cy="24" r="10" fill="#66b6b5"/><circle cx="24" cy="24" r="5" fill="#503726"/><circle cx="21" cy="21" r="2.5" stroke="none" fill="#fff"/>',
  go: '<path d="M6 24h34M26 10l14 14-14 14" stroke="currentColor" stroke-linecap="round" fill="none" stroke-width="6"/>',
};

// Same small stills on the questions and when recalling an answer.
export const PICTURES = {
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

const BIRD = '<g class="fq-bird"><path d="M18 22Q12 17 2 17l5 8-4 4 14 1Q29 44 38 27Q44 8 27 13Q21 14 18 22" fill="#61c9d8"/><path d="M21 27Q12 32 7 11Q29 14 24 24" fill="#acf1ec"/><path d="m37 18 9 4-9 4Z" fill="#ffb332"/><circle cx="31" cy="19" r="2" fill="#412e2b" stroke="none"/></g>';
const SKY = {
  pila: '<path d="M3 9h12M1 34h17M9 39h15" stroke="#3084aa" stroke-width="3"/>',
  fifa: '<path d="M5 15 9 9l2 5m23 22 3 7 5-6" fill="none" stroke="#548785"/><path d="M12 38q6-9 12-4" stroke="#548785" fill="none"/>',
  neisti: '<g class="fq-sparks" fill="#ffcb31"><path d="m6 3 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z M30 0l2 4 4 2-4 1-2 4-1-4-4-1 4-2Z M38 29l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/></g>',
};
function subjectPicture(doc, item) {
  const { id, icon } = item;
  const art = picture(doc, icon);
  if (SKY[id]) {
    art.classList.add('fq-sky');
    art.innerHTML = '<svg viewBox="0 0 48 48">' + SKY[id] + BIRD + '</svg>';
  } else if (id === 'uggedla_fish') {
    art.innerHTML = '<svg viewBox="0 0 64 48"><g transform="translate(24,-1) scale(.8)">' + ART.fish +
      '</g><g transform="translate(3,0) scale(.42)">' + ART.fish +
      '</g><g transform="translate(0,20) scale(.6)">' + ART.fish + '</g></svg>';
  } else if (PICTURES[id]) {
    const img = el(doc, 'img', 'fq-thumb');
    img.alt = '';
    img.draggable = false;
    img.addEventListener('load', () => art.replaceChildren(img), { once: true });
    img.src = new URL('../../assets/book/images/' + PICTURES[id][0] + '.webp', import.meta.url).href;
  }
  return art;
}

export function el(doc, tag, css, text) {
  const node = doc.createElement(tag);
  node.className = css;
  if (text) node.textContent = text;
  return node;
}
export function picture(doc, icon) {
  const frame = el(doc, 'span', 'fq-art');
  frame.setAttribute('aria-hidden', 'true');
  frame.innerHTML = '<svg viewBox="0 0 48 48">' + ART[icon] + '</svg>';
  return frame;
}
// A hold previews a single recording. The click following a hold belongs
// to that gesture only. The next tap, including on the same button, chooses.
export function questionPreview(doc, { canRead, read, show }) {
  const win = doc.defaultView ?? globalThis;
  let held, current;
  function release() {
    if (!held) return;
    win.clearTimeout(held.timer);
    held.button.classList.remove('fq-holding');
    held = null;
  }
  function refresh() {
    if (current && !current.finished && current.sound?.done) {
      current.finished = true;
      current.button.classList.remove('fq-listening');
      show(null);
    }
  }
  function clear() {
    release();
    if (current) {
      current.sound?.cancel?.();
      current.button.classList.remove('fq-listening');
      current = null;
    }
  }
  function bind(button, item, speaker) {
    let consumed = false;
    button.setAttribute('aria-description', 'Haltu inni til að hlusta. Ýttu stutt til að velja.');
    function listen() {
      if (!button.isConnected || doc.hidden || !canRead()) return release();
      if (current && current.item === item && !current.finished) return;
      current?.sound?.cancel?.();
      current?.button.classList.remove('fq-listening');
      button.classList.add('fq-listening');
      show(item);
      current = { item, button, sound: read(item) };
    }
    speaker.addEventListener('click', event => {
      event.stopPropagation();
      release();
      listen();
    });
    function down(key, event) {
      if (held || !canRead()) return;
      consumed = false;
      button.classList.add('fq-holding');
      const timer = win.setTimeout(() => {
        consumed = true;
        listen();
      }, 460);
      held = { button, timer, key, x: event.clientX, y: event.clientY };
    }
    function up(key) {
      if (held?.button === button && key === held.key) release();
    }
    function cancel() {
      if (held?.button === button) { consumed = true; release(); }
    }
    button.addEventListener('contextmenu', event => event.preventDefault());
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      down(event.pointerId, event);
      if (button.hasPointerCapture?.(event.pointerId) === false) button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', event => {
      if (held?.key === event.pointerId && Math.hypot(event.clientX - held.x, event.clientY - held.y) > 18) cancel();
    });
    button.addEventListener('pointerup', event => up(event.pointerId));
    button.addEventListener('pointercancel', cancel);
    button.addEventListener('lostpointercapture', cancel);
    button.addEventListener('blur', cancel);
    button.addEventListener('keydown', event => {
      if (!event.repeat && event.key === ' ') down('space', event);
      if (event.key === 'Enter') consumed = false;
    });
    button.addEventListener('keyup', event => { if (event.key === ' ') up('space'); });
    return () => {
      const skip = consumed;
      consumed = false;
      return skip;
    };
  }
  return {
    bind, clear, refresh, release,
    get listening() { return Boolean(held || current && !current.finished); },
    take(id) {
      release();
      if (!current || current.item.id !== id || current.sound?.cancelled) return clear();
      const { sound, button } = current;
      button.classList.remove('fq-listening');
      current = null;
      return sound;
    },
  };
}
export function choiceButton(doc, item, onChoose, heard = false, preview = null) {
  const { id, label, icon } = item;
  const button = el(doc, 'button', 'fq-choice');
  button.type = 'button';
  button.dataset.subject = id;
  if (heard) {
    button.classList.add('fq-heard');
    button.setAttribute('aria-label', label + ' — hlusta aftur');
  }
  button.append(subjectPicture(doc, item), el(doc, 'span', 'fq-label', label));
  let consumed;
  let topic;
  if (preview) {
    topic = el(doc, 'span', 'fq-topic');
    const speaker = el(doc, 'button', 'fq-hear');
    speaker.type = 'button';
    speaker.setAttribute('aria-label', 'Hlusta á Egil · ' + label);
    speaker.append(picture(doc, 'speaker'));
    consumed = preview.bind(button, item, speaker);
    topic.append(button, speaker);
  }
  button.addEventListener('click', event => {
    event.stopPropagation();
    if (!button.disabled && !consumed?.()) onChoose(id);
  });
  return topic ?? button;
}

export function createFriendTalk(doc, { preload, canChoose } = {}) {
  const forward = { id: 'continue', label: 'Áfram', icon: 'go' };
  return {
    warm(items) {
      preload?.(items.flatMap(q => [q.ask, q.answer, q.after]).filter(Boolean));
    },
    open({ items, title, seconds, read, caption }) {
      const row = el(doc, 'section', 'fq-stage');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', title);
      const label = el(doc, 'h2', 'fq-title', title);
      const bar = el(doc, 'div', 'fq-choices');
      const progress = el(doc, 'span', 'fq-count');
      const before = doc.activeElement;
      let choice = null, last = -1, heard, engaged = false;
      function thinking() {
        engaged = true;
        progress.hidden = true;
      }
      // A glance at an untouched menu can time out. Once Egill explores a
      // question he has all the time he needs, including after the sound ends.
      for (const type of ['pointerdown', 'keydown', 'click']) row.addEventListener(type, thinking, true);
      const preview = read && questionPreview(doc, {
        canRead: () => !choice && canChoose?.() !== false, read,
        show(item) {
          if (item) thinking();
          label.textContent = item ? caption(item) : title;
        },
      });
      const interrupt = () => { if (doc.hidden) preview?.release(); };
      doc.addEventListener('visibilitychange', interrupt);
      function choose(id) {
        if (choice !== null || !row.isConnected || canChoose?.() === false) return;
        heard = preview?.take(id);
        choice = id;
        row.inert = true;
        row.hidden = true;
      }
      for (const q of items) bar.append(choiceButton(doc, q, choose, false, preview));
      const next = choiceButton(doc, forward, choose);
      next.append(progress);
      bar.append(next);
      row.append(label, bar);
      row.addEventListener('keydown', event => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
        if (event.key === 'Escape' && !event.repeat) choose('continue');
      });
      doc.body.append(row);
      if (before === doc.body) bar.querySelector('.fq-choice')?.focus({ preventScroll: true });
      return {
        get choice() { return choice; },
        get heard() { return heard; },
        get listening() { preview?.refresh(); return preview?.listening; },
        get engaged() { return engaged; },
        countdown(remaining) {
          const fraction = Math.max(0, Math.ceil(remaining * 10)) / (seconds * 10);
          if (fraction === last) return;
          last = fraction;
          progress.style.transform = 'scaleX(' + fraction + ')';
        },
        close() {
          doc.removeEventListener('visibilitychange', interrupt);
          preview?.clear();
          if (heard && !heard.done) heard.cancel?.();
          const hadFocus = row.contains(doc.activeElement);
          row.remove();
          if (hadFocus && before?.isConnected && before !== doc.body) before.focus({ preventScroll: true });
        },
      };
    },
  };
}
