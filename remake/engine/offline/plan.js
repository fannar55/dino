// The rules of the app's download (docs/superpowers/specs/2026-10-31-forrit-an-nets-design.md §7), apart from the browser so
// they can be tested: the line under Byrja in the owner's words, which files are still to fetch, how far the download is, which
// stored files no list uses any more, and who downloads at all. forrit.js runs the download with them.
//
// A list is the cloud's offline.json: { version, files: { '/remake/…': { size, hash } } }. `stored` is the set of fingerprints
// already in the device's store.

const NB = ' '; // a no-break space, so the number and its % stay on one line

/** The line under Byrja for a phase of the download: 'first', 'update', 'ready', 'needNet' or 'full'. */
export function lineFor({ phase, percent = 0 }) {
  switch (phase) {
    case 'first': return `Sæki leikinn í tækið … ${percent}${NB}%`;
    case 'update': return `Sæki nýja útgáfu … ${percent}${NB}%`;
    case 'ready': return 'Tilbúinn án nets ✓';
    case 'needNet': return `Vantar net til að klára (${percent}${NB}%)`;
    case 'full': return 'Ekki nóg pláss í tækinu';
    default: return '';
  }
}

/** The files still to fetch: one per fingerprint not yet stored, under the first path that has it. */
export function missingOf(list, stored) {
  const wanted = new Map();
  for (const path of Object.keys(list.files).sort()) {
    const { size, hash } = list.files[path];
    if (!stored.has(hash) && !wanted.has(hash)) wanted.set(hash, { path, size, hash });
  }
  return [...wanted.values()];
}

/** How far the download is, in whole percent of the list's bytes: 100 only when every file is stored (or the list is empty). */
export function percentOf(list, stored) {
  const files = Object.values(list.files);
  if (files.every(({ hash }) => stored.has(hash))) return 100;
  const total = files.reduce((sum, { size }) => sum + size, 0);
  const have = files.reduce((sum, { size, hash }) => sum + (stored.has(hash) ? size : 0), 0);
  return total ? Math.min(99, Math.floor((have / total) * 100)) : 0;
}

/** The stored fingerprints that none of `lists` uses. */
export function unusedOf(stored, lists) {
  const used = new Set(lists.flatMap(list => Object.values(list.files).map(({ hash }) => hash)));
  return [...stored].filter(hash => !used.has(hash));
}

const isLocal = location => location.hostname === 'localhost' || location.hostname === '127.0.0.1';
const forritParam = location => new URLSearchParams(location.search).get('forrit');
const shownAs = (win, display) => Boolean(win.matchMedia?.(`(display-mode: ${display})`)?.matches);

/** Whether the game runs as the installed app (full screen or standalone, or the iPad's home-screen app), or as the walk's stand-in. */
export function isInstalled(win) {
  if (shownAs(win, 'fullscreen') || shownAs(win, 'standalone') || win.navigator?.standalone === true) return true;
  return isLocal(win.location) && forritParam(win.location) === 'uppsett';
}

/** Whether the page may register the service worker: in the cloud (https), or at home only when asked to with ?forrit=. */
export function mayRegister(win) {
  if (!win.navigator?.serviceWorker) return false;
  if (win.location.protocol === 'https:') return true;
  return isLocal(win.location) && ['1', 'uppsett'].includes(forritParam(win.location));
}

const uaOf = win => String(win?.navigator?.userAgent ?? '');
const isIos = win => {
  const ua = uaOf(win);
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && Number(win?.navigator?.maxTouchPoints) > 1;
};
const isAndroid = win => /Android/i.test(uaOf(win));
const isInAppBrowser = win => /FBAN|FBAV|Instagram|Messenger|WhatsApp|Line\/|MicroMessenger|Snapchat|TikTok|;\s*wv\)/i.test(uaOf(win));

/** A tablet or a phone: there the card asks by itself (forrit.js); a PC has the button in the corner. */
export const isHandheld = win => isAndroid(win) || isIos(win);

/**
 * How this browser puts the game on the home screen, as the name of the card that says it (install-card.js), or null where there is
 * nothing to ask: in the installed app, on a device that already has it (`kept`: its store is there), on the home server without ?forrit=,
 * and on a PC whose browser has not offered it. `canPrompt`: the browser has offered (beforeinstallprompt), so the game's button opens the
 * device's own dialog. Android's Chrome gets that button before the offer too: the tap on it can be what the browser was waiting for.
 */
export function installWay(win, { canPrompt = false, kept = false } = {}) {
  if (!win || isInstalled(win) || !mayRegister(win)) return null;
  if (canPrompt) return 'bod';
  if (kept) return null;
  if (isInAppBrowser(win)) return isIos(win) ? 'safari' : 'chrome';
  if (isIos(win)) return /iPhone|iPod/i.test(uaOf(win)) ? 'iphone' : 'ipad';
  if (isAndroid(win)) return /Firefox/i.test(uaOf(win)) ? 'android' : 'bod';
  return null;
}

/** The address that opens this page in Chrome from inside another Android app (Messenger, Facebook). */
export const chromeUrlFor = ({ host, pathname }) => `intent://${host}${pathname}#Intent;scheme=https;package=com.android.chrome;end`;
