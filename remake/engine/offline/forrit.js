// Mosi as an installed app that plays with no net (docs/superpowers/specs/2026-10-31-forrit-an-nets-design.md §7). On every
// start of the game page this registers the service worker (remake/sw.js) and, in the installed app, keeps the whole game in the
// device's store:
//   1. a version that was completed last time and is not yet active takes over first (with a reload when another was active);
//   2. the cloud's list (offline.json) is fetched; with no net the line says whether the game is all here;
//   3. the brake ({"burt":true}) removes the store and the worker;
//   4. what the device lacks is downloaded, four files at a time on the start screen and one at a time once Byrja is pressed, so
//      a chapter loading its song does not compete with it; each file is kept only when its size and fingerprint match;
//   5. a complete version takes over on the start screen; after Byrja it waits for the next start, never changing under play.
// The line under Byrja (index.html #forrit-lina) says how far it is, only on the start screen and only in the installed app.
// A browser tab never downloads the game; a tab beside the installed app (a PC or Android, where the two share one store and the
// worker answers both) keeps the kept version fresh, quietly. The rules themselves are in plan.js.
import { lineFor, missingOf, percentOf, unusedOf, isInstalled, mayRegister, installHintFor } from './plan.js';

const FILES = 'mosi-skrar';
const LISTS = 'mosi-listar';
const LIST_URL = '/remake/offline.json';
const DISMISS_KEY = 'mosi:install-dismissed';
const listKey = name => `/remake/__listar__/${name}`;
const fileKey = hash => `/remake/__skrar__/${hash}`;
const lastPart = url => url.slice(url.lastIndexOf('/') + 1);
const hex = buffer => Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
const asJson = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });

async function readJson(cache, key) {
  const found = await cache.match(key);
  return found ? found.json() : null;
}
const markOf = async (lists, name) => (await readJson(lists, listKey(name)))?.version ?? null;
const storedOf = async files => new Set((await files.keys()).map(request => lastPart(request.url)));

/** `promise`, or `fallback` when it has not settled within `ms`. */
function within(promise, ms, fallback) {
  let timer;
  const late = new Promise(resolve => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/** Runs `work` on each item, `limit()` at a time; stops starting new ones after the first error, which it resolves to (else null). */
function pool(items, limit, work) {
  return new Promise(resolve => {
    let next = 0, running = 0, failure = null;
    const pump = () => {
      while (!failure && running < limit() && next < items.length) {
        const item = items[next++];
        running++;
        work(item).catch(error => { failure ??= error; }).finally(() => { running--; pump(); });
      }
      if (running === 0 && (failure || next >= items.length)) resolve(failure);
    };
    pump();
  });
}

export function createForrit({
  win = globalThis.window, doc = globalThis.document, line = doc?.getElementById('forrit-lina'),
  installBox = doc?.getElementById?.('forrit-uppsetning') ?? null,
  installBtn = doc?.getElementById?.('forrit-setja-upp') ?? null,
  installText = doc?.getElementById?.('forrit-setja-upp-texti') ?? null,
  dismissBtn = doc?.getElementById?.('forrit-loka') ?? null,
  detailEl = doc?.getElementById?.('forrit-leidbeining') ?? null,
  fetchImpl, cachesImpl, subtle, reload, channel,
} = {}) {
  let phase = null;        // { phase, percent } for lineFor
  let installed = false;   // the line belongs to the installed app only
  let onStartScreen = false;
  let started = false;
  let gone = false;        // the brake
  let deferredPrompt = null;
  let appInstalled = false;
  let showDetail = false;
  let promptDismissed = (() => {
    try { return win?.localStorage?.getItem?.(DISMISS_KEY) === '1'; } catch { return false; }
  })();

  function show() {
    if (line) {
      if (installed && phase && !gone) {
        const text = lineFor(phase);
        if (line.textContent !== text) line.textContent = text;
      }
      line.hidden = !(installed && phase && onStartScreen && !started && !gone);
    }
    if (!installBox) return;
    const hint = (!appInstalled && !gone && onStartScreen && !started)
      ? installHintFor(win, { canPrompt: Boolean(deferredPrompt), dismissed: promptDismissed })
      : null;
    installBox.hidden = !hint;
    if (!hint) {
      if (detailEl) detailEl.hidden = true;
      return;
    }
    if (installText) installText.textContent = hint.label;
    else if (installBtn) installBtn.textContent = hint.label;
    if (installBtn) installBtn.disabled = hint.kind === 'inapp';
    if (detailEl) {
      detailEl.textContent = hint.detail ?? '';
      detailEl.hidden = !(hint.detail && showDetail);
    }
  }
  const setPhase = next => { phase = next; show(); };

  win?.addEventListener?.('beforeinstallprompt', event => {
    if (isInstalled(win) || appInstalled) return;
    event.preventDefault?.();
    deferredPrompt = event;
    show();
  });
  win?.addEventListener?.('appinstalled', () => {
    appInstalled = true;
    deferredPrompt = null;
    showDetail = false;
    show();
  });
  installBtn?.addEventListener?.('click', async () => {
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      try {
        await prompt.prompt?.();
        const choice = await prompt.userChoice;
        if (choice?.outcome === 'accepted') appInstalled = true;
      } catch {
        // user dismissed or browser declined the prompt
      }
      show();
      return;
    }
    const hint = installHintFor(win, { canPrompt: false, dismissed: promptDismissed });
    if (hint?.detail) {
      showDetail = !showDetail;
      show();
    }
  });
  dismissBtn?.addEventListener?.('click', () => {
    promptDismissed = true;
    showDetail = false;
    try { win?.localStorage?.setItem?.(DISMISS_KEY, '1'); } catch { /* private mode */ }
    show();
  });

  async function run() {
    if (!mayRegister(win)) return;
    const net = fetchImpl ?? ((...args) => win.fetch(...args));
    const store = cachesImpl ?? win.caches;
    const hasher = subtle ?? win.crypto.subtle;
    const restart = reload ?? (() => win.location.reload());
    const newChannel = channel ?? (() => new MessageChannel());
    const workers = win.navigator.serviceWorker;
    await workers.register('/remake/sw.js', { scope: '/remake/' });
    installed = isInstalled(win);
    if (!installed && !(await store.has(LISTS))) return; // a tab: the game is never downloaded here
    const lists = await store.open(LISTS);
    const files = await store.open(FILES);
    let virk = await markOf(lists, 'virk');
    if (!installed && !virk) return;

    /** Sends a control message to the active service worker and awaits its reply. */
    async function tellWorker(message, timeoutMs = 10000) {
      const ask = (async () => {
        const worker = (await workers.ready)?.active;
        if (!worker) return false;
        const { port1, port2 } = newChannel();
        try {
          const answer = new Promise(resolve => { port1.onmessage = event => resolve(Boolean(event.data?.ok)); });
          worker.postMessage(message, [port2]);
          return await within(answer, timeoutMs, false);
        } finally {
          port1.close?.();
        }
      })();
      return within(ask, timeoutMs + 5000, false);
    }

    /** Asks the worker to make `version` active; it refuses while another window of the app is open. */
    const takeOver = version => tellWorker({ type: 'forrit:virkja', version });

    /** Keeps only the lists of `versions`, the three marks and the files those lists use. */
    async function tidy(versions) {
      const kept = [];
      for (const version of new Set(versions.filter(Boolean))) {
        const list = await readJson(lists, listKey(version));
        if (list) kept.push(list);
      }
      if (!kept.length) return;
      const names = new Set(['virk', 'tilbuin', 'sidast', ...kept.map(list => list.version)]);
      for (const request of await lists.keys()) if (!names.has(lastPart(request.url))) await lists.delete(request);
      for (const hash of unusedOf(await storedOf(files), kept)) await files.delete(fileKey(hash));
    }

    // 1. A version completed last time takes over before anything else.
    const tilbuin = await markOf(lists, 'tilbuin');
    if (tilbuin && tilbuin !== virk) {
      const ok = await takeOver(tilbuin);
      if (ok && virk) { restart(); return; }
      if (ok) virk = tilbuin;
    }

    // 2. The cloud's list; with no net, the game plays from what is kept.
    let list;
    try {
      const response = await net(LIST_URL, { cache: 'no-store' });
      if (!response.ok) throw new Error(`${LIST_URL}: ${response.status}`);
      list = await response.json();
      if (!list.burt && (typeof list.version !== 'string' || !list.files)) throw new Error(`${LIST_URL}: not a list`);
    } catch {
      if (virk) { setPhase({ phase: 'ready' }); return; }
      const begun = await markOf(lists, 'sidast');
      const begunList = begun && await readJson(lists, listKey(begun));
      setPhase({ phase: 'needNet', percent: begunList ? percentOf(begunList, await storedOf(files)) : 0 });
      return;
    }

    // 3. The brake.
    if (list.burt) {
      gone = true;
      show();
      await tellWorker({ type: 'forrit:burt' }, 2000).catch(() => {});
      await store.delete(FILES);
      await store.delete(LISTS);
      for (const registration of await workers.getRegistrations()) await registration.unregister();
      return;
    }

    // 4. Nothing new.
    if (list.version === virk) {
      setPhase({ phase: 'ready' });
      if (tilbuin && tilbuin !== virk) await lists.delete(listKey('tilbuin')); // the cloud went back to the active version
      await tidy([virk]);
      return;
    }

    // 5. Download what is missing.
    await lists.put(listKey(list.version), asJson(list));
    await lists.put(listKey('sidast'), asJson({ version: list.version }));
    await tidy([virk, tilbuin, list.version]);
    const kind = virk ? 'update' : 'first';
    Promise.resolve().then(() => win.navigator.storage?.persist?.()).catch(() => {});
    const stored = await storedOf(files);
    const bytesByHash = new Map();
    let totalBytes = 0, haveBytes = 0, missingHashes = 0;
    for (const { size, hash } of Object.values(list.files)) {
      totalBytes += size;
      if (stored.has(hash)) {
        haveBytes += size;
      } else {
        if (!bytesByHash.has(hash)) missingHashes++;
        bytesByHash.set(hash, (bytesByHash.get(hash) ?? 0) + size);
      }
    }
    const percentNow = () => {
      if (missingHashes === 0) return 100;
      return totalBytes ? Math.min(99, Math.floor((haveBytes / totalBytes) * 100)) : 0;
    };
    if (!started) setPhase({ phase: kind, percent: percentNow() });
    const failure = await pool(missingOf(list, stored), () => (started ? 1 : 4), async file => {
      const response = await net(file.path, { cache: 'reload' }); // never the browser's day-old copy
      if (!response.ok) return;
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength !== file.size) return; // a newer deploy's file: not kept, fetched again next start
      if (hex(await hasher.digest('SHA-256', bytes)).slice(0, 16) !== file.hash) return;
      const type = response.headers.get('content-type') ?? 'application/octet-stream';
      await files.put(fileKey(file.hash), new Response(bytes, { headers: { 'content-type': type, 'content-length': String(bytes.byteLength) } }));
      if (!stored.has(file.hash)) {
        stored.add(file.hash);
        const added = bytesByHash.get(file.hash);
        if (added !== undefined) {
          haveBytes += added;
          bytesByHash.delete(file.hash);
          missingHashes--;
        }
      }
      if (!started) setPhase({ phase: kind, percent: percentNow() });
    });
    if (failure) {
      if (failure.name === 'QuotaExceededError') await tidy(virk ? [virk] : [list.version]).catch(() => {});
      setPhase({ phase: failure.name === 'QuotaExceededError' ? 'full' : 'needNet', percent: percentNow() });
      return;
    }
    if (missingHashes > 0) { // a file did not match: the next start fetches it
      setPhase({ phase: virk ? 'ready' : 'needNet', percent: percentNow() });
      return;
    }

    // 6. Complete: it takes over now on the start screen, or at the next start.
    await lists.put(listKey('tilbuin'), asJson({ version: list.version }));
    if (started) return;
    if (!(await takeOver(list.version))) return;
    await tidy([list.version]);
    if (virk) { restart(); return; }
    setPhase({ phase: 'ready' });
  }

  const done = run().catch(error => { console.warn('[forrit]', error); });

  return {
    /** The start screen shows Byrja: the line may show. */
    startScreen() { onStartScreen = true; show(); },
    /** The child pressed Byrja (or the page plays at once): the line goes, and the download takes one file at a time. */
    started() { started = true; show(); },
    done,
  };
}
