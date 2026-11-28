// The page's rules for the app's download (remake/engine/offline/plan.js, spec §7): the line under Byrja in the owner's words,
// which files are still to fetch, how far the download is, which stored files no list uses any more, and who downloads at all:
// only the installed app, never a tab, and never the home server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lineFor, missingOf, percentOf, unusedOf, isInstalled, mayRegister, installHintFor } from '../engine/offline/plan.js';

const NB = ' ';

test('the line under Byrja says how far the download is, in the words the owner chose', () => {
  assert.equal(lineFor({ phase: 'first', percent: 40 }), `Sæki leikinn í tækið … 40${NB}%`);
  assert.equal(lineFor({ phase: 'update', percent: 7 }), `Sæki nýja útgáfu … 7${NB}%`);
  assert.equal(lineFor({ phase: 'ready' }), 'Tilbúinn án nets ✓');
  assert.equal(lineFor({ phase: 'needNet', percent: 60 }), `Vantar net til að klára (60${NB}%)`);
  assert.equal(lineFor({ phase: 'full' }), 'Ekki nóg pláss í tækinu');
});

test('what to fetch, how far it is, and what to throw away', () => {
  const list = { version: 'v', files: { '/a': { size: 30, hash: 'h1' }, '/b': { size: 70, hash: 'h2' }, '/c': { size: 70, hash: 'h2' } } };
  assert.deepEqual(missingOf(list, new Set(['h1'])), [{ path: '/b', size: 70, hash: 'h2' }]);
  assert.equal(percentOf(list, new Set(['h1'])), 17); // 30 of 170
  assert.equal(percentOf(list, new Set(['h1', 'h2'])), 100);
  assert.equal(percentOf({ version: 'v', files: { '/a': { size: 999, hash: 'h1' }, '/b': { size: 1, hash: 'h2' } } }, new Set(['h1'])), 99, 'never 100 before the last file');
  assert.equal(percentOf({ version: 'e', files: {} }, new Set()), 100);
  assert.deepEqual(unusedOf(new Set(['h1', 'h2', 'old']), [list]), ['old']);
});

/** A window at `href`, shown as `display` (what the display-mode media query matches), with or without a service worker. */
function win(href, { display = 'browser', standalone, serviceWorker = {}, userAgent = '', maxTouchPoints = 0 } = {}) {
  return {
    location: new URL(href),
    matchMedia: query => ({ matches: query === `(display-mode: ${display})` }),
    navigator: { standalone, userAgent, maxTouchPoints, ...(serviceWorker ? { serviceWorker } : {}) },
  };
}

test('only the installed app downloads, and the home server never registers', () => {
  const app = 'https://mosi.fannar55.workers.dev/remake/';
  assert.equal(isInstalled(win(app, { display: 'fullscreen' })), true);
  assert.equal(isInstalled(win(app, { display: 'standalone' })), true);
  assert.equal(isInstalled(win(app, { standalone: true })), true, 'the iPad home-screen app');
  assert.equal(isInstalled(win(app)), false, 'a tab');
  assert.equal(isInstalled(win('http://localhost:8797/remake/?forrit=uppsett')), true, 'the walk');
  assert.equal(isInstalled(win('https://x.example/remake/?forrit=uppsett')), false);

  assert.equal(mayRegister(win(app)), true);
  assert.equal(mayRegister(win('http://localhost:4231/remake/')), false, 'the home server');
  assert.equal(mayRegister(win('http://127.0.0.1:8797/remake/?forrit=1')), true);
  assert.equal(mayRegister(win('http://localhost:8797/remake/?forrit=uppsett')), true);
  assert.equal(mayRegister(win('http://192.168.1.10:4231/remake/?forrit=1')), false, 'a tablet at home');
  assert.equal(mayRegister(win(app, { serviceWorker: null })), false, 'a browser with no service workers');
});

test('installHintFor picks the right install button or hint per platform and stays quiet when installed or dismissed', () => {
  const app = 'https://mosi.fannar55.workers.dev/remake/';
  const androidChrome = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36';
  const androidFirefox = 'Mozilla/5.0 (Android 14; Mobile; rv:131.0) Gecko/131.0 Firefox/131.0';
  const androidFb = 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 [FBAN/MessengerForiOS;FBAV/450.0]';
  const iosSafari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 Version/17.6 Mobile/15E148 Safari/604.1';
  const ipadDesktop = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.6 Safari/605.1.15';
  const iosFb = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/450.0]';

  // Android Chrome: quiet before beforeinstallprompt, native prompt button once it fires
  assert.equal(installHintFor(win(app, { userAgent: androidChrome })), null);
  assert.deepEqual(installHintFor(win(app, { userAgent: androidChrome }), { canPrompt: true }), { kind: 'prompt', label: 'Setja upp forrit', detail: null });

  // Already installed, dismissed, or home server without ?forrit=: never shown
  assert.equal(installHintFor(win(app, { display: 'fullscreen', userAgent: androidChrome }), { canPrompt: true }), null);
  assert.equal(installHintFor(win(app, { standalone: true, userAgent: iosSafari })), null);
  assert.equal(installHintFor(win(app, { userAgent: androidChrome }), { canPrompt: true, dismissed: true }), null);
  assert.equal(installHintFor(win('http://localhost:4190/remake/', { userAgent: androidChrome }), { canPrompt: true }), null);

  // Embedded in-app browsers point to Chrome or Safari
  assert.deepEqual(installHintFor(win(app, { userAgent: androidFb })), { kind: 'inapp', label: 'Opnaðu í Chrome til að setja upp', detail: null });
  assert.deepEqual(installHintFor(win(app, { userAgent: iosFb })), { kind: 'inapp', label: 'Opnaðu í Safari til að setja upp', detail: null });

  // iPhone / iPad Safari & Android Firefox offer a tap-to-reveal one-line hint
  assert.equal(installHintFor(win(app, { userAgent: iosSafari }))?.kind, 'ios');
  assert.equal(installHintFor(win(app, { userAgent: ipadDesktop, maxTouchPoints: 5 }))?.kind, 'ios');
  assert.equal(installHintFor(win(app, { userAgent: androidFirefox }))?.kind, 'android-menu');
});
