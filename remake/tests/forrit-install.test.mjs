// The invitation to install the game (remake/engine/offline/forrit.js and install-card.js). The browser may offer it a second or two into
// the page, long before the game's code has come, so index.html keeps the offer from the first moment. On a tablet or a phone a card asks
// by itself once the cover has stood a moment: its button opens the device's own dialog, an iPad gets its steps in pictures, and a page
// inside Messenger the way to Chrome. „Spila í vafranum“ puts it away; it comes back on the next visits, three times at most, and the button in
// the corner stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createForrit } from '../engine/offline/forrit.js';
import { createCaches } from './fake-caches.mjs';
import { FakeDocument } from './fake-dom.mjs';

const ANDROID = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const MESSENGER = 'Mozilla/5.0 (Linux; Android 16; HNX; wv) AppleWebKit/537.36 Version/4.0 Chrome/158.0.0.0 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/530.0.0;]';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
const tick = () => new Promise(resolve => setImmediate(resolve));
const settle = async () => { for (let i = 0; i < 6; i++) await tick(); };

/** The browser's offer to install, as Chrome's beforeinstallprompt event: prompt() works once, and `answer` is what the player chose. */
function offerOf(answer = 'accepted') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  event.asked = 0;
  event.prompt = async () => { event.asked++; };
  event.userChoice = Promise.resolve({ outcome: answer });
  return event;
}

/** One visit to the game's page on a device; `kept` is what the page's first script kept, `memory` the browser's localStorage. */
function visit(userAgent, { kept = null, memory = new Map(), caches = createCaches('https://mosi.fannar55.workers.dev'), display = 'browser' } = {}) {
  const doc = new FakeDocument(['forrit-lina', 'forrit-uppsetning', 'forrit-setja-upp']);
  for (const id of ['forrit-lina', 'forrit-uppsetning']) doc.getElementById(id).hidden = true;
  const win = Object.assign(new EventTarget(), {
    location: new URL('https://mosi.fannar55.workers.dev/remake/'),
    matchMedia: query => ({ matches: query === `(display-mode: ${display})` }),
    navigator: { userAgent, maxTouchPoints: userAgent === PC ? 0 : 5, serviceWorker: { register: async () => ({}), ready: Promise.resolve({}), getRegistrations: async () => [] } },
    localStorage: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => { memory.set(key, String(value)); } },
    __uppsetning: kept,
  });
  const timers = [];
  const forrit = createForrit({
    win, doc, cachesImpl: caches, subtle: globalThis.crypto.subtle, fetchImpl: async () => { throw new TypeError('Failed to fetch'); },
    later: (fn, ms) => { const timer = { fn, ms, live: true }; timers.push(timer); return () => { timer.live = false; }; },
  });
  const card = () => doc.body.querySelector('dialog.uppsetning');
  const press = async name => { card().querySelector(`.${name}`).dispatchEvent(new Event('click')); await settle(); };
  return {
    doc, win, forrit, memory, press,
    corner: doc.getElementById('forrit-uppsetning'),
    /** The words on the card, or null while there is none. */
    says: () => (card() ? card().findAll(e => !e.children.length && e.textContent && !e.hidden && !e.closest('.uppsetning-falid')).map(e => e.textContent).join(' | ') : null),
    state: () => card()?.dataset.state ?? null,
    main: () => card()?.querySelector('.uppsetning-takki') ?? null,
    /** Everything waiting for `ms` or less goes off. */
    pass: async (ms = 5000) => { await settle(); for (const t of timers) if (t.live && t.ms <= ms) { t.live = false; t.fn(); } await settle(); },
  };
}

test('the browser\'s offer is kept from the page\'s first moment, before any stylesheet or module', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [script] = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].filter(m => m[1].includes('beforeinstallprompt'));
  assert.ok(script, 'index.html listens itself');
  assert.ok(script.index < html.indexOf('<link rel="stylesheet"'), 'a stylesheet still on its way would hold the script back');
  const page = Object.assign(new EventTarget(), {});
  vm.runInNewContext(script[1], Object.assign(page, { window: page, addEventListener: page.addEventListener.bind(page) }));
  const offer = offerOf();
  page.dispatchEvent(offer);
  assert.equal(page.__uppsetning, offer);
  assert.equal(offer.defaultPrevented, true, 'the browser leaves the asking to the game');
});

test('on a tablet the card comes by itself on the cover, and its button opens the device\'s own dialog', async () => {
  const offer = offerOf(), run = visit(ANDROID, { kept: offer });
  await run.pass();
  assert.equal(run.state(), null, 'nothing before the cover is up');
  run.forrit.startScreen();
  await settle();
  assert.equal(run.state(), null, 'the cover stands alone first');
  await run.pass();
  assert.equal(run.state(), 'bod');
  assert.match(run.says(), /Settu leikinn á heimaskjáinn/);
  assert.match(run.says(), /Setja upp leikinn/);
  assert.match(run.says(), /Spila í vafranum/);
  assert.equal(run.corner.hidden, false, 'the button in the corner is there too');
  await run.press('uppsetning-takki');
  assert.equal(offer.asked, 1, 'the device asks');
  assert.equal(run.state(), 'vinnur', 'and the card says the device is at work');
  run.win.dispatchEvent(new Event('appinstalled'));
  await settle();
  assert.equal(run.state(), 'komid');
  assert.match(run.says(), /kominn á heimaskjáinn/);
  assert.match(run.says(), /stjörnuna/, 'what to press there: the app\'s icon is the star');
  assert.equal(run.corner.hidden, true, 'nothing left to install');
});

test('„Hætta við“ in the device\'s dialog leaves the card, and the browser\'s next offer is used', async () => {
  const run = visit(ANDROID, { kept: offerOf('dismissed') });
  run.forrit.startScreen();
  await run.pass();
  await run.press('uppsetning-takki');
  assert.equal(run.state(), 'bod', 'the card is still there');
  const next = offerOf();
  run.win.dispatchEvent(next);
  assert.equal(next.defaultPrevented, true);
  await run.press('uppsetning-takki');
  assert.equal(next.asked, 1);
  assert.equal(run.state(), 'vinnur');
});

test('a player who plays in the browser is asked again on later visits, three times at most, and keeps the button in the corner', async () => {
  const memory = new Map();
  for (let time = 1; time <= 3; time++) {
    const run = visit(ANDROID, { kept: offerOf(), memory });
    run.forrit.startScreen();
    await run.pass();
    assert.equal(run.state(), 'bod', `visit ${time}`);
    await run.press('uppsetning-spila');
    assert.equal(run.state(), null, 'the card goes');
    assert.equal(run.corner.hidden, false);
    await run.pass();
    assert.equal(run.state(), null, 'once a visit');
  }
  const fourth = visit(ANDROID, { kept: offerOf(), memory });
  fourth.forrit.startScreen();
  await fourth.pass();
  assert.equal(fourth.state(), null, 'not a fourth time');
  assert.equal(fourth.corner.hidden, false, 'but the button in the corner stays');
  fourth.doc.getElementById('forrit-setja-upp').dispatchEvent(new Event('click'));
  await settle();
  assert.equal(fourth.state(), 'vinnur', 'and goes straight to the device\'s dialog');
});

test('Byrja before the card: it never comes over the game', async () => {
  const run = visit(ANDROID, { kept: offerOf() });
  run.forrit.startScreen();
  run.forrit.started();
  await run.pass();
  assert.equal(run.state(), null);
  assert.equal(run.corner.hidden, true);
  const open = visit(ANDROID, { kept: offerOf() });
  open.forrit.startScreen();
  await open.pass();
  open.forrit.started();
  assert.equal(open.state(), null, 'and a card that is up goes with the start screen');
});

test('without an offer Android\'s button waits a moment for one, which a tap can bring, and then shows the steps', async () => {
  const late = visit(ANDROID);
  late.forrit.startScreen();
  await late.pass();
  assert.equal(late.state(), 'bod');
  await late.press('uppsetning-takki');
  assert.equal(late.main().disabled, true, 'it waits');
  const offer = offerOf();
  late.win.dispatchEvent(offer);
  await settle();
  assert.equal(offer.asked, 1, 'the offer the tap brought is used at once');
  assert.equal(late.state(), 'vinnur');

  const never = visit(ANDROID);
  never.forrit.startScreen();
  await never.pass();
  await never.press('uppsetning-takki');
  await never.pass();
  assert.equal(never.state(), 'android');
  assert.match(never.says(), /Install/, 'the menu\'s own word');
  never.win.dispatchEvent(offerOf());
  await settle();
  assert.equal(never.state(), 'bod', 'an offer that comes later brings the button back');
});

test('an offer whose tap is too old is kept for the next one', async () => {
  const offer = offerOf(), run = visit(ANDROID, { kept: offer });
  offer.prompt = async () => { if (++offer.asked === 1) throw new DOMException('a gesture is needed', 'NotAllowedError'); };
  run.forrit.startScreen();
  await run.pass();
  await run.press('uppsetning-takki');
  assert.equal(run.state(), 'bod');
  await run.press('uppsetning-takki');
  assert.equal(offer.asked, 2);
  assert.equal(run.state(), 'vinnur');
});

test('an iPad and an iPhone get their own steps, with the words their menus have', async () => {
  for (const [agent, state] of [[IPAD, 'ipad'], [IPHONE, 'iphone']]) {
    const run = visit(agent);
    run.forrit.startScreen();
    await run.pass();
    assert.equal(run.state(), state);
    assert.match(run.says(), /Add to Home Screen/);
    assert.match(run.says(), /áður en ævintýrið byrjar/, 'the app there begins with a save of its own');
    assert.equal(run.main(), null, 'no button that could only disappoint: Safari has none to give');
    await run.press('uppsetning-spila');
    assert.equal(run.state(), null);
  }
});

test('inside Messenger the card leads to Chrome', async () => {
  const run = visit(MESSENGER);
  run.forrit.startScreen();
  await run.pass();
  assert.equal(run.state(), 'chrome');
  const link = run.main();
  assert.equal(link.tagName, 'A');
  assert.equal(link.href, 'intent://mosi.fannar55.workers.dev/remake/#Intent;scheme=https;package=com.android.chrome;end');
  assert.match(run.says(), /Opna í Chrome/);
});

test('never in the installed app, nor on a device that already has it; a PC gets the button only', async () => {
  const app = visit(ANDROID, { display: 'fullscreen' });
  app.forrit.startScreen();
  await app.pass();
  assert.equal(app.state(), null);
  assert.equal(app.corner.hidden, true);

  const caches = createCaches('https://mosi.fannar55.workers.dev');
  await caches.open('mosi-listar'); // the store only the installed app makes
  const has = visit(ANDROID, { caches });
  has.forrit.startScreen();
  await has.pass();
  assert.equal(has.state(), null, 'the browser offers nothing, for the app is there');
  assert.equal(has.corner.hidden, true);
  const again = visit(ANDROID, { caches, kept: offerOf() });
  again.forrit.startScreen();
  await again.pass();
  assert.equal(again.state(), 'bod', 'it was taken off the device: the browser offers it again');

  const offer = offerOf(), pc = visit(PC, { kept: offer });
  pc.forrit.startScreen();
  await pc.pass();
  assert.equal(pc.state(), null);
  assert.equal(pc.corner.hidden, false);
  pc.doc.getElementById('forrit-setja-upp').dispatchEvent(new Event('click'));
  await settle();
  assert.equal(offer.asked, 1);
  assert.equal(pc.state(), null, 'a PC opens the app by itself');
});

test('the card tells nothing of who is in the forest', async () => {
  for (const [agent, kept] of [[ANDROID, offerOf()], [ANDROID, null], [IPAD, null], [IPHONE, null], [MESSENGER, null]]) {
    const run = visit(agent, { kept });
    run.forrit.startScreen();
    await run.pass();
    assert.doesNotMatch(run.says(), /mos[ia]|risaeðl/i);
  }
});
