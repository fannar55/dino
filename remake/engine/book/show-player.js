import { pressable } from './fx.js';
import { ICONS } from './icons.js';

// The book's show player: a "3D myndbönd" show (videos.js BOOK_3D) is a chapter of its own (chapters/fidrildi3d.js), and so is a
// show of the game's own (BOOK_SHOWS: chapters/djamm.js, chapter 5's music show alone), so it plays
// in a full-screen frame of this same page at ?chapter=<the show's chapter>&syning=1 (main.js: only the show, no book button, no
// first-run line), laid over the open book as the video player is. The child's place is kept: the chapter behind stands still
// under the book (main.js holds the clock while the child has the book open, and draws nothing while a show is open), and the
// close button, top right as the video player's, or Escape (in the frame too: main.js passes it up), takes the frame away, its
// drawing and its sound with it, and the Myndbönd page is there again.

export const SHOW_CLOSE = 'mosi-syning-loka'; // the message the frame sends up for Escape (main.js)

/** The address of a show's frame: this page with only the show's chapter, syning=1, and the quality and debug it has. */
export function showAddress(entry, search = '') {
  const params = new URLSearchParams(search);
  const next = new URLSearchParams();
  next.set('chapter', entry.chapter);
  next.set('syning', '1');
  for (const key of ['quality', 'debug']) if (params.get(key)) next.set(key, params.get(key));
  return `?${next}`;
}

/**
 * "Hætta" on a show's end card (round 6): in the book's frame (syning=1, with a page round it) it closes the show as the frame's
 * close button does (SHOW_CLOSE up to the book, which takes the frame away and shows Myndbönd again); opened on its own it goes to
 * the game's own start, this page without the show (quality and debug kept). Returns 'closed' or 'start'.
 */
export function leaveShow(win = globalThis.window) {
  const params = new URLSearchParams(win.location.search);
  if (params.get('syning') === '1' && win.parent && win.parent !== win) {
    win.parent.postMessage(SHOW_CLOSE, win.location.origin);
    return 'closed';
  }
  const next = new URLSearchParams();
  for (const key of ['quality', 'debug']) if (params.get(key)) next.set(key, params.get(key));
  const query = next.toString();
  win.location.assign(`${win.location.pathname}${query ? '?' + query : ''}`);
  return 'start';
}

export function createShowPlayer(doc, root, { audio = null, win = globalThis.window, onOpen = null, onClose = null, confirmExit = close => close() } = {}) {
  const player = doc.createElement('section');
  player.className = 'show-player';
  player.setAttribute('role', 'dialog');
  player.setAttribute('aria-modal', 'true');
  player.hidden = true;
  const closeButton = doc.createElement('button');
  closeButton.className = 'video-close show-close chunky';
  closeButton.setAttribute('type', 'button');
  closeButton.setAttribute('aria-label', 'Loka myndbandi');
  closeButton.innerHTML = ICONS.close;
  player.append(closeButton);
  root.append(player);

  let current = null;
  let frame = null;

  function open(entry) {
    if (!entry?.chapter) return false;
    close();
    audio?.stop?.(); // the book's narrator is quiet while the show plays
    current = entry;
    closeButton.setAttribute('aria-label', entry.play ? 'Loka leik' : 'Loka myndbandi');
    frame = doc.createElement('iframe');
    frame.className = 'show-frame';
    frame.setAttribute('title', entry.title ?? entry.name ?? 'Myndband');
    frame.setAttribute('allow', 'autoplay; fullscreen; screen-wake-lock');
    frame.src = showAddress(entry, win?.location?.search ?? '');
    player.insertBefore(frame, closeButton);
    player.hidden = false;
    onOpen?.(entry);
    try { closeButton.focus?.({ preventScroll: true }); } catch {}
    return true;
  }

  function close() {
    if (!current) return false;
    const shut = current;
    current = null;
    if (frame) {
      try { frame.src = 'about:blank'; } catch {}
      frame.remove(); // its WebGL, its sound and its clock go with it
    }
    frame = null;
    player.hidden = true;
    onClose?.(shut);
    return true;
  }

  function requestClose() {
    if (current?.play) confirmExit(close, frame);
    else close();
  }
  pressable(closeButton, { audio, win, onTap: requestClose });
  win?.addEventListener?.('keydown', event => {
    if (event.defaultPrevented || event._bookHandled || !current || event.key !== 'Escape') return;
    event._bookHandled = true;
    event.preventDefault?.();
    if (!event.repeat) requestClose();
  });
  win?.addEventListener?.('message', event => {
    if (!current || event.data !== SHOW_CLOSE) return;
    if (frame && event.source !== frame.contentWindow) return;
    requestClose();
  });

  return {
    open,
    close,
    requestClose,
    get show() { return current; },
    get isOpen() { return current !== null; },
    get frame() { return frame; },
  };
}
