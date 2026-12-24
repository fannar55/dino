import { pressable, reducedMotion, sparkle } from './fx.js';
import { gamePictures, pictureArt } from './picture.js';
import { FIREFLY, LEAF, TICKET, firefly, leaf as goldLeaf, seal, ticket } from './keepsakes.js';
import { storyComplete } from './map-chapters.js';

const labels = {
  dinosaurs: 'Risaeðlur', animals: 'Dýrin', games: 'Leikir', map: 'Kortið',
  fossils: 'Safnið', keepsakes: 'Minjagripir', videos: 'Myndbönd',
  bonus: 'Bónusefni', story: 'Úr sögunni', learn: 'Fróðleikur', glasses: '3D með gleraugum',
};
const coverStar = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="29" fill="#ffb02e" stroke="#fff9bc" stroke-width="3"/>
  <path d="M32 9 39 24 55 27 43 38 46 54 32 46 18 54 21 38 9 27 25 24Z" fill="#fff49e" stroke="#953510" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
const icon = { [FIREFLY]: firefly, [TICKET]: ticket, [LEAF]: goldLeaf, awards: seal };
const portraits = {
  mosi: new URL('../../assets/book/images/mosi-render.webp', import.meta.url).href,
  egill: new URL('../../assets/book/images/egill-render.webp', import.meta.url).href,
};
const lineFor = item => {
  if (!item) return 'mosi_allt';
  if (item.id === LEAF) return 'egill_lauf';
  if (item.id === FIREFLY) return 'mosi_vinkona';
  if (item.kind === 'card' && item.id === 'thorsedla') return 'egill_thorsedla';
  return item.kind === 'video' || item.id === TICKET ? 'egill_aftur' : 'mosi_nytt';
};

// At most five pictures live on the paper. Keep the final page useful even
// when the total happens to be one more than a multiple of five.
function pageAt(items, index) {
  const count = Math.max(1, Math.ceil(items.length / 5));
  const page = Math.min(count - 1, Math.max(0, index));
  const end = Math.ceil((page + 1) * items.length / count);
  const start = Math.ceil(page * items.length / count);
  return { page, count, rows: items.slice(start, end) };
}

export function createDiscoverySpread(doc, { win, audio, root, leaf, bar, open, back, enter, ready }) {
  const make = (tag, cls, text) => {
    const node = doc.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const button = (cls, label, action) => {
    const el = make('button', cls);
    el.type = 'button';
    el.setAttribute('aria-label', label);
    pressable(el, { audio, win, sound: null, onTap: action });
    return el;
  };
  const image = (src, cls = '') => {
    const el = make('img', cls);
    el.alt = '';
    el.decoding = 'async';
    el.draggable = false;
    el.src = src;
    return el;
  };
  const [left, right] = leaf.tiles;
  const spread = bar.parentNode;
  leaf.el.classList.add('discovery-leaf');
  left.className = 'discovery-body discovery-feature';
  right.className = 'discovery-body discovery-stack';
  left.setAttribute('aria-live', 'polite');
  let active = false, locked = false, complete = false, metFly = false;
  let items = [], page = 0, signature = '', hero = null, lastRead = 0;
  let pending = null, voice = null, done = false;
  let lastPress = null, idle = null, returnTimer = null;
  const trail = make('span', 'discovery-trail');
  trail.setAttribute('aria-hidden', 'true');
  spread.append(trail);

  // A single, short, decorative layer. Remove its children even when the
  // browser cancels all animations on hiding or rapidly turning the page.
  function clearTrail() {
    clearTimeout(idle);
    trail.classList.remove('backwards');
    trail.replaceChildren();
  }
  function dust(forward) {
    if (locked || !spread.animate || reducedMotion(win)) return;
    clearTrail();
    trail.classList.toggle('backwards', !forward);
    for (let i = 0; i < 7; i++) {
      const spark = make('i', 'page-dust');
      spark.style.setProperty('--flake', String(i));
      spark.style.setProperty('--drift', (i % 2 ? -1 : 1) * (8 + 4 * i) + 'px');
      trail.append(spark);
    }
    idle = setTimeout(clearTrail, 910);
    idle?.unref?.();
  }

  function guide() {
    if (locked || !metFly || !items.length || !hero || !ready() || reducedMotion(win) || !spread.animate) return;
    if (pageAt(items, page).rows[0].id === FIREFLY) return;
    clearTrail();
    const fly = make('span', 'discovery-scout');
    fly.innerHTML = firefly;
    trail.append(fly);
    idle = setTimeout(clearTrail, 2650);
    idle?.unref?.();
  }

  // Capture the ribbon's position *before* a tap puts a reader in front of
  // it. Only release the gold when the underlying item leaves the unread list.
  function remember(target) {
    lastPress = null;
    if (locked || !root.animate) return;
    const tile = target?.closest?.('button');
    const key = tile?.getAttribute('data-discovery') ?? items.find(item => item.tile === tile)?.key;
    if (!key) return;
    const flag = tile.querySelector('.discovery-flag, .badge-new, .discovery-pearl');
    const rect = (flag ?? tile).getBoundingClientRect();
    if (!rect.width) return;
    lastPress = { key, rect, large: !!flag && (flag.classList.contains('discovery-flag') || tile.classList.contains('latest')), at: Date.now() };
  }
  function release(press) {
    if (locked || !press || Date.now() - press.at > 700) return;
    audio?.charm?.('glint');
    if (reducedMotion(win)) return;
    const { left, top, width, height } = press.rect;
    const flare = make('span', 'discovery-release');
    flare.setAttribute('aria-hidden', 'true');
    flare.style.cssText = 'left:' + (left + width / 2) + 'px;top:' + (top + height / 2) + 'px';
    const ribbon = make('i', 'discovery-remnant');
    if (press.large) {
      ribbon.style.width = width + 'px';
      ribbon.style.height = height * .78 + 'px';
      flare.append(ribbon);
    }
    for (let i = 0; i < 7; i++) {
      const glint = make('i', 'discovery-fleck');
      const angle = 2 * Math.PI * i / 7;
      glint.style.setProperty('--x', Math.round(47 * Math.cos(angle)) + 'px');
      glint.style.setProperty('--y', Math.round(35 * Math.sin(angle)) + 'px');
      glint.style.setProperty('--d', i * 18 + 'ms');
      flare.append(glint);
    }
    root.querySelector('.discovery-release')?.remove();
    root.append(flare);
    const remove = setTimeout(() => flare.remove(), 860);
    remove?.unref?.();
  }
  const more = button('discover-more', 'Nýtt í bókinni', () => active ? back() : open());
  const moreText = make('span', '');
  const arrow = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M34 20H6m12-12L6 20l12 12" fill="none" stroke="#ffe096" stroke-linecap="round" stroke-linejoin="round" stroke-width="6"/></svg>';
  bar.prepend(more);
  function showButton() {
    more.hidden = locked || !items.length;
    bar.hidden = more.hidden && !bar.querySelector('.egill-token');
    if (more.hidden) return;
    const label = active ? 'Bókin' : 'Nýtt';
    if (moreText.textContent === label) return;
    more.innerHTML = active ? arrow : coverStar;
    moreText.textContent = label;
    more.append(moreText);
    more.setAttribute('aria-label', active ? 'Til baka í bókina' : 'Nýtt í bókinni');
  }

  function cancel() {
    clearTimeout(pending);
    clearTimeout(returnTimer);
    clearTrail();
    lastPress = null;
    pending = null;
    voice?.cancel?.();
    voice = null;
  }

  // A reaction belongs to the quiet moment on the spread itself. Moving on,
  // even before the recording starts, must leave the next reader in peace.
  function react(ending = false) {
    if (!active || locked || !ready() || doc.hidden || pending) return;
    if (!ending && (complete || !items.length || Date.now() - lastRead < 12000)) return;
    const cue = lineFor(ending ? null : pageAt(items, page).rows[0]);
    pending = setTimeout(() => {
      pending = null;
      if (!active || locked || !ready() || doc.hidden || audio?.speaking) return;
      if (ending) {
        audio?.charm?.('done');
        if (hero && !reducedMotion(win)) sparkle(hero, 9, win);
      }
      if (complete || audio?.muted) return;
      lastRead = Date.now();
      voice = audio?.narrate?.('book_gull_' + cue);
    }, ending ? 480 : 960);
    pending?.unref?.();
  }

  function artwork(item) {
    const art = make('span', 'discovery-art');
    art.setAttribute('aria-hidden', 'true');
    const picture = gamePictures[item.id];
    if (item.kind === 'game' && picture) {
      art.classList.add('pc-' + picture.color);
      art.append(pictureArt(doc, picture.art));
    } else if (item.kind === 'fossil') {
      art.innerHTML = item.tile.querySelector('.tile-picture')?.innerHTML ?? seal;
    } else if (icon[item.id]) {
      art.innerHTML = icon[item.id];
    } else {
      const src = item.tile.querySelector('img')?.src;
      if (src) art.append(image(src));
      else art.innerHTML = coverStar;
    }
    if (item.kind === 'video') {
      const play = make('span', 'discovery-play');
      art.append(play);
      if (item.shelf === 'bonus' || item.shelf === 'glasses') {
        art.append(make('span', 'discovery-film-tag', item.shelf === 'bonus' ? 'Bónus' : '3D'));
      }
    }
    return art;
  }

  function card(item, large = false) {
    const art = artwork(item);
    const section = labels[item.shelf ?? item.tab];
    const net = item.tile.classList.contains('needs-net');
    const tile = button('discovery-card' + (large ? ' discovery-lead' : ''), item.name + ', ' + section + (net ? ', þarf net' : ''), () => {
      if (!active || locked || !ready() || tile.closest('.discovery-leaf') !== leaf.el) return;
      cancel();
      remember(tile);
      enter(item, art.getBoundingClientRect());
    });
    tile.setAttribute('data-discovery', item.key);
    tile.setAttribute('data-kind', item.kind);
    if (item.shelf) tile.setAttribute('data-shelf', item.shelf);
    if (net) art.append(make('span', 'discovery-net', 'Þarf net'));
    const mark = make('span', large ? 'discovery-flag' : 'discovery-pearl', large ? 'Nýtt!' : '');
    mark.setAttribute('aria-hidden', 'true');
    const name = make('strong', 'discovery-name', item.name);
    if (item.name.length > 18) name.classList.add('long-name');
    tile.append(art, name, mark);
    return tile;
  }

  function finished() {
    const portrait = make('div', 'discovery-friends');
    const snapshot = make('div', 'discovery-snapshot');
    snapshot.append(image(portraits.egill), image(portraits.mosi));
    portrait.append(snapshot, make('strong', 'discovery-name', 'Egill og Mosi'));
    hero = make('div', 'discovery-medal');
    hero.innerHTML = seal;
    const again = button('discovery-again', 'Skoða bókina', back);
    again.textContent = 'Skoða bókina';
    const end = make('div', 'discovery-end');
    end.append(hero, make('strong', 'discovery-title', 'Allt skoðað!'), again);
    left.replaceChildren(portrait);
    right.replaceChildren(end);
  }

  function render() {
    if (!active) return;
    const { rows, count, page: index } = pageAt(items, page);
    page = index;
    const key = [count, page, metFly, ...rows.map(row => row.key + (row.tile.classList.contains('needs-net') ? ':offline' : ''))].join('|');
    if (key === signature) return;
    signature = key;
    if (!rows.length) return finished();
    const [main, ...rest] = rows;
    hero = card(main, true);
    const subtitle = make('span', 'discovery-section', labels[main.shelf ?? main.tab]);
    left.replaceChildren(make('strong', 'discovery-title', 'Nýtt í bókinni'), hero, subtitle);
    const grid = make('div', 'discovery-grid');
    grid.setAttribute('data-size', String(rest.length));
    for (const item of rest) grid.append(card(item));
    if (!rest.length) {
      const guide = make('div', 'discovery-guide');
      if (metFly && main.id !== FIREFLY) guide.innerHTML = firefly;
      else guide.append(image(portraits.mosi));
      const point = button('discovery-again', 'Skoða ' + main.name, () => {
        if (!active || !ready() || locked || point.closest('.discovery-leaf') !== leaf.el) return;
        cancel();
        remember(hero);
        enter(main, hero.getBoundingClientRect());
      });
      point.textContent = 'Skoða';
      guide.append(point);
      grid.append(guide);
    }
    right.replaceChildren(grid);
    if (count < 2) return;
    const nav = make('div', 'discovery-pages');
    const prev = button('discovery-arrow', 'Fyrri uppgötvanir', () => move(-1));
    const next = button('discovery-arrow', 'Fleiri uppgötvanir', () => move(1));
    prev.innerHTML = next.innerHTML = arrow;
    prev.disabled = page === 0;
    next.disabled = page + 1 === count;
    nav.append(prev, make('span', '', (page + 1) + ' / ' + count), next);
    right.append(nav);
  }

  function move(delta) {
    if (!active || !ready() || locked || pageAt(items, page + delta).page === page) return;
    cancel();
    page += delta;
    audio?.sfx?.('turn');
    audio?.charm?.('turn');
    render();
    if (!reducedMotion(win)) {
      dust(delta > 0);
      for (const side of [left, right]) side.animate?.([
        { opacity: .5, transform: 'translateX(' + delta * 6 + '%)' }, { opacity: 1, transform: 'none' },
      ], { duration: 230, easing: 'ease-out' });
    }
  }

  let finger = null;
  leaf.el.addEventListener('pointerdown', e => {
    finger = !finger && e.button === 0 && e.isPrimary !== false ? e : null;
  });
  leaf.el.addEventListener('pointercancel', () => { finger = null; });
  leaf.el.addEventListener('pointerup', e => {
    const start = finger;
    finger = null;
    if (start?.pointerId !== e.pointerId || !start) return;
    const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
    if (Math.abs(dx) >= 55 && Math.abs(dx) > 1.65 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
  });

  function resume() {
    if (!active || !ready()) return;
    if (done) {
      done = false;
      react(true);
      // The book stays open. After the last reaction only the temporary
      // spread retires. Any touch or keyboard navigation cancels the return.
      if (!reducedMotion(win)) {
        returnTimer = setTimeout(() => {
          if (ready() && !items.length && !doc.hidden && !audio?.speaking) back();
        }, 5200);
        returnTimer?.unref?.();
      }
    } else if (items.length) {
      guide();
    }
    if (hero && doc.activeElement === doc.body) {
      (items.length ? hero : right.querySelector('button'))?.focus?.({ preventScroll: true });
    }
  }
  function update(fresh, state) {
    if (lastPress && !fresh.some(item => item.key === lastPress.key)) {
      release(lastPress);
      lastPress = null;
    }
    complete = storyComplete(state);
    metFly = state.seen.includes(FIREFLY) || complete;
    if (active && items.length && !fresh.length) done = true;
    if (fresh.length) done = false;
    items = fresh;
    showButton();
    render();
  }
  function show(on) {
    if (on || active) cancel();
    active = on;
    page = 0;
    done = false;
    finger = null;
    showButton();
    if (active) {
      render();
      guide();
      react();
    }
  }
  function findMore() {
    if (!active) return;
    page = 0;
    render();
    if (!ready() || !items.length) return;
    hero.focus?.({ preventScroll: true });
    if (!reducedMotion(win)) sparkle(hero, 7, win);
    guide();
    react();
  }
  function lock(on) {
    locked = on;
    if (on) cancel();
    showButton();
  }
  doc.addEventListener?.('visibilitychange', () => { if (doc.hidden) cancel(); });
  return { show, update, lock, resume, findMore, cancel, remember, dust, render };
}
