import { TITLE_NOTES } from '../audio/title-notes.js';
import { FRIEND_LIGHTS } from './medallions.js';

// This narrow birch leaf belongs to the reader. The gold leaf in the collection
// belongs to Þórseðla and still opens its own film.
export const BOOKMARK = 'k1-birch-leaf';

export function leafStage({ stars = [], seen = [] }, home = false) {
  if (home) return 'home';
  if (stars.includes('k6_gramedla')) return 'frost';
  if (stars.includes('k5_sloedla')) return 'music';
  if (stars.includes('k4_flugedla')) return 'wing';
  if (stars.includes('k2_thorsedla')) return 'light';
  if (seen.includes('ferry-landed') || seen.includes('k2-ferry-crossed') ||
      (stars.includes('k2_uggedla') && !seen.includes('ferry-invited'))) return 'water';
  return seen.includes(BOOKMARK) || stars.includes('k1_kambedla') ? 'forest' : null;
}

const details = {
  home: [[24, 61, 11, 49], [24, 61, 40, 49], [24, 49, 13, 37],
    [24, 49, 39, 35], [26, 35, 19, 26], [26, 35, 35, 26]].map(([x,y,u,v], i) =>
    `<path d="M${x} ${y}L${u} ${v}" stroke="${FRIEND_LIGHTS[i]}" stroke-width="3"/>
    <circle cx="${u}" cy="${v}" r="3.3" fill="${FRIEND_LIGHTS[i]}" stroke="#7c4c18" stroke-width="1"/>`).join(''),
  water: '<g stroke="#e8ffff" stroke-width="1.6"><path d="M37 34Q22 48 30 55C41 63 48 51 37 34" fill="#569fac"/><path d="M31 49q0-3 3-5" fill="none" stroke-width="3"/></g>',
  light: '<g class="leaf-spark"><circle cx="37" cy="33" r="13" fill="#fff679" opacity=".42"/><path d="M38 31Q25 15 23 25Q22 32 38 31M38 31Q46 12 51 24Q52 32 38 31" fill="#ebffff" stroke="#34736a"/><circle cx="38" cy="29" r="5" fill="#523620"/><circle cx="38" cy="37" r="6" fill="#fff589" stroke="#aa650c" stroke-width="2"/></g>',
  wing: '<path d="M5 38Q19 27 26 40L28 34L32 39Q43 30 54 43Q38 39 28 51Q19 38 5 38" fill="#16434c" opacity=".72"/>',
  music: '<g fill="#fff6bb" stroke="#754016" stroke-width="1.6" class="leaf-spark"><path d="M30 33l17-4v8l-17 4z"/><path d="M30 40v13M47 36v13" stroke-width="4"/><ellipse cx="26" cy="53" rx="6" ry="5"/><ellipse cx="43" cy="49" rx="6" ry="5"/></g>',
  frost: '<path d="M12 29l-4 14 2 7-5 3 6 12 5 1 11 8 11-11 5-2 2-10M35 21l8 13-2 3 5 6" fill="none" stroke="#d8fbff" stroke-width="5"/><path d="M34 33v24M24 39l20 12M44 39L24 51" stroke="#fff" stroke-width="3"/>',
};

export function travelLeaf(doc, stage, where) {
  const el = doc.createElement('span');
  el.className = 'travel-leaf ' + where;
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('data-season', stage);
  el.innerHTML = `<svg viewBox="0 0 56 94" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M27 75 13 67l-7-13 4-2-4-10 4 1 1-13 3 2Q21 13 32 4l4 15 3-1 1 9 3 1 1 9 4-1-2 12 3 2-5 11-4 1Q38 71 27 75Z" fill="currentColor" stroke="#fff4cc" stroke-width="5"/>
    <path d="M27 75Q18 50 32 4l4 15 3-1 1 9 3 1 1 9 4-1-2 12 3 2-5 11-4 1Q38 71 27 75Z" fill="#4a3307" opacity=".22"/>
    <path d="M28 89Q18 49 31 12M24 61 11 49M24 61 40 49M24 49 13 37M24 49 39 35M26 35 19 26M26 35 35 26" stroke="#fff3ac" stroke-width="2.3"/>
    <path d="M28 89 25 73" stroke="#895327" stroke-width="3.5"/>
    ${details[stage] ?? ''}</svg>`;
  return el;
}

export function keepLeaf(c, position) {
  const { s, world } = c;
  if (s.seeking || s.journal.hasSeen(BOOKMARK)) return;
  s.journal.seen(BOOKMARK);
  const doc = world.page ?? globalThis.document;
  const button = doc?.getElementById?.('journal-button');
  if (!button || !doc.body || !c.animate) return;
  // On the very first visit the button is still locked until the butterfly
  // lesson. Borrow just its drawing, without showing controls or star slots.
  const icon = button.querySelector?.('.journal-icon');
  const token = button.hidden && icon ? icon.cloneNode(true) : null;
  if (token) {
    token.classList.add('leaf-destination');
    doc.body.append(token);
  }
  const target = (token ?? icon ?? button).getBoundingClientRect?.();
  if (!target?.width) { token?.remove(); return; }
  const bookX = target.left + target.width / 2, bookY = target.top + target.height / 2;
  const canvas = world.renderer?.domElement?.getBoundingClientRect?.();
  const point = canvas && position?.clone().project(world.camera);
  const x = point ? canvas.left + canvas.width * (.5 + .5 * point.x) : bookX;
  const y = point ? canvas.top + canvas.height * (.5 - .5 * point.y) : bookY;
  const leaf = travelLeaf(doc, 'forest', 'leaf-in-flight');
  doc.body.append(leaf);
  const still = c.reduced || !point || point.z > 1 || point.z < -1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
  const travel = still ? .65 : 1.18;
  const gap = still ? .96 : 1.68;
  c.animate({
    duration: gap,
    step(age) {
      const t = Math.min(1, age / travel);
      if (token) token.style.opacity = String(Math.min(1, age * 6, (gap - age) * 4));
      const u = still ? 1 : t * t * (3 - 2 * t);
      const arc = still ? 0 : Math.sin(t * Math.PI);
      const dx = x * (1 - u) + bookX * u + 36 * arc, dy = y * (1 - u) + bookY * u - 76 * arc;
      leaf.style.transform = `translate(${dx}px,${dy}px) translate(-50%,-50%) rotate(${-35 + arc * 96}deg) scale(${1 - u * .43 + arc * .35})`;
      leaf.style.opacity = String(Math.min(1, (1 - t) * 5));
    },
    end() { leaf.remove(); token?.remove(); },
  });
  s.sfx('grassSwish');
  s.after(still ? .1 : .79, () => { s.sfx('leafBookmark'); });
  for (const {hz, at} of TITLE_NOTES) {
    s.after((still ? .12 : .91) + at, () => { s.sfx('starBell', { frequency: hz, level: .21 }); });
  }
  return gap;
}
