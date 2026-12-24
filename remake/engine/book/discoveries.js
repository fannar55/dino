import { MAP_CHAPTERS, STORY_COMPLETE } from './map-chapters.js';
import { isVideoNew } from './videos.js';

// A discovery has its own identity, even when two things share a name (Slóeðla's
// card and her game, the two Ferðin til baka films). Buttons are the live sources
// of their pictures and actions. Opening this index never opens or marks a tile.
const chapters = new Map(MAP_CHAPTERS.map(row => [row.star, row.number]));
chapters.set('k3_gramedla', 6); // her star in older saves
const games = { eitt: 1, veiddu: 2, hals: 3, minnisspil: 4, sloedla: 5, tjornin: 5, stjornusmidja: 7 };
const byId = items => new Map(items.map(item => [item.id, item]));
// Many things arrive with a single star. Give its friend the largest picture.
const priority = {
  bonus: 9, dinosaurs: 8, keepsakes: 7, map: 6, fossil: 5, games: 4,
  story: 3, glasses: 3, awards: 3, animals: 2, learn: 1, guide: 0,
};

// Chapter is a fallback for older finds. The save keeps the order *within*
// each list, without timestamps linking a find to a star or an award.
function chapterOf(item, state) {
  if (item.unlock.seen === STORY_COMPLETE) return 8;
  if (item.unlock.seen === 'hatid') return 7;
  if (item.id === 'vaengir') return 4;
  for (const unlock of [item.unlock, item.altUnlock]) {
    if (unlock?.star && state.stars.includes(unlock.star)) return chapters.get(unlock.star) ?? 0;
  }
  if (item.unlock.place === 'uggedla') return 2;
  if (item.unlock.fossil || item.altUnlock?.fossil) return 3;
  return chapters.get(item.altUnlock?.star) ?? 0;
}

/** Refresh after the book has refreshed its marks. Only visible *choices*
 * count, including choices behind a page turn or inside a film category.
 * The first item is the hero of the spread. The rest keep a stable order
 * as the child reads, changes tabs, and opens and closes film categories. */
export function createDiscoveries({ cards = [], videos = [] } = {}) {
  const cardById = byId(cards);
  const cardByFind = new Map(cards.filter(card => card.unlock?.found).map(card => [card.unlock.found, card]));
  const filmById = byId(videos);
  const videosOrder = new Map(videos.map((film, i) => [film.id, i]));
  let arrivals = new Map();
  let batch = 0;

  function update({ state, leaves, map, newAwards = [], awardsButton, keepsakes = [], videos = [] }) {
    const next = new Map();
    const rows = [];
    ++batch;
    // A forest animal found on a replay after the Fen's turtle is newer.
    // Include finds already read so opening the turtle cannot reorder others.
    const encounters = new Map();
    let chapter = 0;
    state.findings.forEach((id, order) => {
      const card = cardByFind.get(id);
      if (!card) return;
      chapter = Math.max(chapter, chapterOf(card, state));
      encounters.set(card.id, { chapter, order });
    });

    function add(kind, id, tab, tile, name, { chapter, order = 0, event = id, shelf, rank = shelf ?? tab }) {
      if (!id || !name || !tile) return;
      const key = kind + ':' + id;
      if (next.has(key)) return;
      const last = arrivals.get(key);
      // A new page for a familiar frog or a new type of award should take
      // the lead even when its previous notification was never opened.
      const since = last?.event === event ? last.since : batch;
      next.set(key, { event, since });
      const item = { key, kind, id, tab, tile, name };
      if (shelf) item.shelf = shelf;
      rows.push({ item, since, chapter, priority: priority[rank], order });
    }

    // Reuse the badge pass in book.js. A page may be out of view, while a
    // locked game or a pond/festival button with a hidden badge must stay out.
    for (const leaf of leaves) {
      const tab = leaf.el.getAttribute('data-tab');
      if (!['dinosaurs', 'animals', 'games', 'fossils'].includes(tab)) continue;
      for (const tile of leaf.fresh) {
        if (tab === 'games') {
          const id = tile.getAttribute('data-game') ?? tile.getAttribute('data-activity');
          add('game', id, tab, tile, tile.querySelector('.pc-label')?.textContent, { chapter: games[id] ?? 0 });
        } else if (tab === 'fossils') {
          const id = tile.getAttribute('data-fossil');
          const found = state.fossils.indexOf(id);
          // A field guide after the ending can still become a genuine find.
          add('fossil', id, tab, tile, tile.querySelector('.tile-name')?.textContent, {
            chapter: 3, rank: found < 0 ? 'guide' : 'fossil', order: found, event: found >= 0,
          });
        } else {
          const id = tile.getAttribute('data-card');
          const card = cardById.get(id);
          if (!card) continue;
          const again = state.seen.includes('refind:' + id) && !state.seen.includes('reread:' + id);
          const hit = encounters.get(id);
          add('card', id, tab, tile, card.name, {
            chapter: again ? 3 : hit?.chapter ?? chapterOf(card, state), event: again,
            order: again ? state.findings.length : hit?.order ?? -1,
          });
        }
      }
    }

    // A movie's tile can be hidden on another shelf. Use the same unlock
    // and watch history as Myndbönd, including a failed start and bonus films.
    for (const tile of videos) {
      const id = tile.getAttribute('data-video');
      const film = filmById.get(id);
      if (!isVideoNew(film, state)) continue;
      const shelf = film.bonus ? 'bonus' : tile.classList.contains('video-tile-3d') ? 'glasses' : film.chapter ? 'story' : 'learn';
      add('video', id, 'videos', tile, film.name, { chapter: chapterOf(film, state), shelf, order: videosOrder.get(id) });
    }
    for (const [id, tile] of map.markers) {
      if (!tile.classList.contains('has-unseen')) continue;
      add('place', id, 'map', tile, tile.getAttribute('aria-label'), {
        chapter: id === 'uggedla' ? 2 : 3, order: state.places.indexOf(id),
      });
    }
    for (const tile of keepsakes) {
      if (!tile.classList.contains('has-unseen')) continue;
      const id = tile.getAttribute('data-keepsake');
      add('keepsake', id, 'keepsakes', tile, tile.getAttribute('aria-label'), {
        chapter: id.startsWith('k2-') ? 2 : 3, order: state.seen.indexOf(id),
      });
    }
    // A single action opens and acknowledges the whole award sheet.
    if (newAwards.length) {
      const chapter = Math.max(...newAwards.map(key => key.startsWith('ticket:') ? 5 : games[key.slice('sticker:'.length)] ?? 1));
      add('awards', 'awards', 'fossils', awardsButton, 'Límmiðar og miðar', {
        chapter, rank: 'awards', event: [...newAwards].sort().join('/'),
      });
    }

    arrivals = next;
    rows.sort((a, b) => b.since - a.since || b.chapter - a.chapter || b.priority - a.priority || b.order - a.order
      || (a.item.key < b.item.key ? -1 : 1));
    return rows.map(row => row.item);
  }

  return { update };
}
