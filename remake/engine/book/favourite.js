// One optional offline film, separate from both the story and the app cache.
// Keep the browser's disk-backed Blob intact. No base64 or whole-film JS buffer.
const SLOT = 'film';
const TABLE = 'favourites';
const formatSize = bytes => (bytes / 1e6).toFixed(1).replace('.', ',') + ' MB';

function database(win) {
  return new Promise((resolve, reject) => {
    const request = win.indexedDB.open('mosi-book-film', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(win, action, write = false, signal) {
  const db = await database(win);
  try {
    return await new Promise((resolve, reject) => {
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const tx = db.transaction(TABLE, write ? 'readwrite' : 'readonly');
      const cancel = () => { try { tx.abort(); } catch { /* already committed */ } };
      signal?.addEventListener('abort', cancel, { once: true });
      const request = action(tx.objectStore(TABLE));
      tx.oncomplete = () => {
        signal?.removeEventListener('abort', cancel);
        resolve(request.result);
      };
      tx.onabort = () => {
        signal?.removeEventListener('abort', cancel);
        reject(tx.error);
      };
    });
  } finally { db.close(); }
}

function checkResponse(response) {
  const bytes = Number(response.headers.get('content-length'));
  if (response.status !== 200 || !/^video\/mp4\b/i.test(response.headers.get('content-type')) ||
      !Number.isSafeInteger(bytes) || bytes <= 0) throw new Error('Film unavailable');
  return bytes;
}

export function createFavourite(win, onChange) {
  let film = null, version = 0, available = false;
  const matches = video => Boolean(film && film.src === video?.src && film.file?.size === film.size);
  async function refresh() {
    const token = ++version;
    try {
      const item = await transaction(win, store => store.get(SLOT));
      if (token !== version) return;
      available = true;
      film = item ?? null;
      onChange?.();
    } catch { /* the shelf and online player also work with blocked site storage */ }
  }
  async function store(video, size, signal, progress) {
    const { quota, usage } = await win.navigator.storage?.estimate?.().catch(() => null) ?? {};
    if (quota - usage < size) throw new DOMException('Full', 'QuotaExceededError');
    const response = await win.fetch(video.src, { signal, cache: 'no-store' });
    if (checkResponse(response) !== size) {
      response.body?.cancel();
      throw new Error('Film changed during download');
    }
    let bytes = 0, lastPercent = -1;
    const body = response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        const percent = Math.floor(100 * bytes / size);
        if (percent !== lastPercent) {
          lastPercent = percent;
          progress(percent);
        }
        controller.enqueue(chunk);
      },
    }));
    const file = await new Response(body, { headers: { 'Content-Type': 'video/mp4' } }).blob();
    if (file.size !== size || signal.aborted) throw new Error('Incomplete film');
    const next = { src: video.src, file, size };
    // A failed download or put leaves the previous film in the slot.
    await transaction(win, table => table.put(next, SLOT), true, signal);
    ++version;
    film = next;
    onChange?.();
  }
  async function remove(signal) {
    await transaction(win, table => table.delete(SLOT), true, signal);
    ++version;
    film = null;
    onChange?.();
  }
  try {
    if (win?.indexedDB) {
      refresh();
      win.addEventListener('pageshow', refresh);
      win.addEventListener('focus', refresh);
    }
  } catch { /* opaque origins */ }
  return {
    matches, store, remove,
    get available() { return available; },
    get size() { return film?.size ?? 0; },
    source(video) { return matches(video) ? win.URL.createObjectURL(film.file) : null; },
    async measure(video, signal) {
      return checkResponse(await win.fetch(video.src, { method: 'HEAD', signal, cache: 'no-store' }));
    },
  };
}

// A second, explicit tap confirms both storage and replacement. Do not fetch
// metadata on the shelf or while watching a streamed film normally.
export function filmControls({ panel, text, action, dismiss, button, favourite, win, current, pause, bind }) {
  let task = null, mode = '', size = 0;
  function refresh() {
    const video = current();
    button.hidden = !favourite?.available || !video?.src?.startsWith('/myndbond/');
    button.classList.toggle('kept', Boolean(favourite?.matches(video)));
    button.setAttribute('aria-label', favourite?.matches(video) ? 'Myndband í tækinu' : 'Geyma myndband án nets');
  }
  function show(message, label = '', next = '') {
    text.textContent = message;
    action.textContent = label;
    action.hidden = !label;
    dismiss.textContent = next === 'busy' ? 'Hætta við' : 'Loka';
    mode = next;
  }
  function close() {
    if (panel.hidden) return false;
    task?.abort();
    task = null;
    panel.hidden = true;
    return true;
  }
  async function open() {
    pause();
    const video = current();
    close();
    panel.hidden = false;
    if (favourite.matches(video)) {
      show('Í tækinu · ' + formatSize(favourite.size), 'Losa pláss', 'remove');
      return;
    }
    const mine = task = new AbortController();
    show('Athuga stærð …', '', 'busy');
    try {
      const bytes = await favourite.measure(video, mine.signal);
      if (task !== mine) return;
      size = bytes;
      const label = favourite.size ? 'Skipta um myndband' : 'Geyma í tækinu';
      show('Horfa án nets · ' + formatSize(size) + (favourite.size ? ' · Fyrri myndin fer úr tækinu.' : ''), label, 'save');
    } catch {
      if (task === mine) show('Náði ekki í stærð. Athugaðu tenginguna.', 'Reyna aftur', 'retry');
    }
  }
  async function choose() {
    if (mode === 'retry') return open();
    if (mode !== 'save' && mode !== 'remove') return;
    const remove = mode === 'remove';
    const mine = task = new AbortController();
    show(remove ? 'Losa pláss …' : 'Sæki myndband …', '', 'busy');
    try {
      if (remove) await favourite.remove(mine.signal);
      else await favourite.store(current(), size, mine.signal, percent => {
        if (task === mine) text.textContent = 'Sæki myndband · ' + percent + '%';
      });
      if (task === mine) show(remove ? 'Plássið er laust.' : 'Nú má horfa án nets!');
    } catch (error) {
      if (task === mine) show(error?.name === 'QuotaExceededError' ? 'Það vantar laust pláss.' :
        remove ? 'Tókst ekki að losa pláss.' : 'Tókst ekki að geyma myndina.', 'Reyna aftur', 'retry');
    }
  }
  button.hidden = panel.hidden = true;
  bind(button, open);
  bind(dismiss, close);
  bind(action, choose);
  return { close, refresh, get open() { return !panel.hidden; } };
}
