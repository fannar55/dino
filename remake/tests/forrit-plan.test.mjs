// The page's rules for the app's download (remake/engine/offline/plan.js, spec §7): the line under Byrja in the owner's words,
// which files are still to fetch, how far the download is, which stored files no list uses any more, and who downloads at all:
// only the installed app, never a tab, and never the home server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lineFor, missingOf, percentOf, unusedOf, isInstalled, mayRegister, installWay, isHandheld, chromeUrlFor } from '../engine/offline/plan.js';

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

test('installWay names the card that fits the device, and none where there is nothing to ask', () => {
  const app = 'https://mosi.fannar55.workers.dev/remake/';
  const chrome = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/158.0.0.0 Mobile Safari/537.36';
  const firefox = 'Mozilla/5.0 (Android 16; Mobile; rv:141.0) Gecko/141.0 Firefox/141.0';
  const messenger = 'Mozilla/5.0 (Linux; Android 16; HNX; wv) AppleWebKit/537.36 [FB_IAB/Orca-Android;FBAV/530.0.0;]';
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1';
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15';
  const iosMessenger = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 [FBAN/MessengerForiOS;FBAV/530.0]';
  const pc = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0.0.0 Safari/537.36';
  const way = (userAgent, options, more = {}, href = app) => installWay(win(href, { userAgent, ...more }), options);
  assert.equal(way(chrome, { canPrompt: true }), 'bod');
  assert.equal(way(chrome), 'bod', 'before the offer too: the tap can bring it');
  assert.equal(way(firefox), 'android', 'Firefox never offers: the steps at once');
  assert.equal(way(messenger), 'chrome');
  assert.equal(way(iosMessenger), 'safari');
  assert.equal(way(iphone), 'iphone');
  assert.equal(way(ipad, {}, { maxTouchPoints: 5 }), 'ipad');
  assert.equal(way(pc, { canPrompt: true }), 'bod');
  // nothing to ask: a PC whose browser offers nothing, a Mac, the installed app, a device that has it, the home server
  assert.equal(way(pc), null);
  assert.equal(way(ipad, {}, { maxTouchPoints: 0 }), null);
  assert.equal(way(chrome, { canPrompt: true }, { display: 'fullscreen' }), null);
  assert.equal(way(iphone, {}, { standalone: true }), null);
  assert.equal(way(chrome, { kept: true }), null);
  assert.equal(way(chrome, { kept: true, canPrompt: true }), 'bod', 'taken off the device again: the browser offers it');
  assert.equal(way(chrome, { canPrompt: true }, {}, 'http://localhost:4190/remake/'), null);
  assert.deepEqual([chrome, iphone, pc].map(userAgent => isHandheld(win(app, { userAgent }))), [true, true, false]);
  assert.equal(isHandheld(win(app, { userAgent: ipad, maxTouchPoints: 5 })), true);
  assert.equal(chromeUrlFor(new URL(app)), 'intent://mosi.fannar55.workers.dev/remake/#Intent;scheme=https;package=com.android.chrome;end');
});
