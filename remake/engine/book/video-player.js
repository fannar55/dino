import { pressable, reducedMotion, sparkle } from './fx.js';
import { ICONS } from './icons.js';
import { filmControls } from './favourite.js';

// The book's video player: a warm, illustrated frame over the spread (#book) that grows out of the video tile (or the card's
// video button) and plays a short educational MP4 from /myndbond/<id>.mp4. All controls are chunky 88 px targets for a six-year-old:
// a big play/pause button on the bar, a central play button when paused, a wide scrubbing bar with a round thumb, and the top-right
// close button. Opening a video stops the book's narrator so the two never speak at once, and closing pauses and unloads the stream.

const GROW_MS = 440;
const SHRINK_MS = 260;
const FADE_MS = 160;
const SAFETY_MS = 300;
const GROW_EASE = 'cubic-bezier(.3, .72, .3, 1.07)';
const SHRINK_EASE = 'cubic-bezier(.5, 0, .8, .3)';
const LIFT = 'translateY(28px) scale(.86)';

export function formatVideoTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function createVideoPlayer(doc, root, { audio = null, win = globalThis.window, onOpen = null, onClose = null, onPlaying = null, favourite = null } = {}) {
  const make = (tag, className) => {
    const element = doc.createElement(tag);
    element.className = className;
    return element;
  };
  const control = (className, label, icon = '') => {
    const element = make('button', className);
    element.setAttribute('type', 'button');
    element.setAttribute('aria-label', label);
    element.innerHTML = icon;
    return element;
  };

  const closeButton = control('video-close chunky', 'Loka myndbandi', ICONS.close);
  let screen = make('video', 'video-screen');
  const message = make('span', 'video-message');
  message.hidden = true;
  message.setAttribute('role', 'status');
  const centerPlay = control('video-center-play chunky', 'Spila myndband', ICONS.play);
  const stage = make('div', 'video-stage');
  const keep = control('video-keep', 'Geyma myndband án nets',
    '<svg viewBox="0 0 32 32" width="25" height="25" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3v17m-7-7 7 7 7-7M5 22v5h22v-5"/></svg>');
  const panel = make('div', 'video-keep-panel');
  const info = make('span', 'video-keep-info');
  info.setAttribute('role', 'status');
  const action = make('button', 'video-keep-action');
  const dismiss = make('button', 'video-keep-dismiss');
  panel.append(info, action, dismiss);
  stage.append(screen, centerPlay, message, panel);

  const toggleButton = control('video-toggle chunky', 'Spila myndband', ICONS.play);
  const title = make('h2', 'video-title');
  const fill = make('div', 'video-fill');
  const thumb = make('div', 'video-thumb');
  const track = make('div', 'video-track');
  track.append(fill, thumb);
  const time = make('span', 'video-time');
  time.textContent = '0:00 / 0:00';
  const meta = make('div', 'video-meta');
  meta.append(title, time);
  const progress = make('div', 'video-progress');
  progress.setAttribute('role', 'slider');
  progress.setAttribute('tabindex', '0');
  progress.setAttribute('aria-label', 'Staða í myndbandi');
  progress.setAttribute('aria-valuemin', '0');
  progress.setAttribute('aria-valuemax', '100');
  progress.setAttribute('aria-valuenow', '0');
  progress.append(meta, track);

  const bar = make('div', 'video-bar');
  bar.append(toggleButton, progress, keep);

  const frame = make('div', 'video-frame');
  frame.append(closeButton, stage, bar);

  const player = make('section', 'video-player');
  player.setAttribute('role', 'dialog');
  player.setAttribute('aria-modal', 'true');
  player.hidden = true;
  player.append(frame);
  root.append(player);

  let current = null;
  let isOpen = false;
  let playing = false;
  let origin = null;
  let motion = null;
  let scrubbing = null; // pointerId while dragging the progress bar
  let screenPress = null;
  let attempt = 0, failed = false, started = false, position = 0, resume = 0;
  let blobUrl = null, stallTimer = null;
  const storage = filmControls({ panel, text: info, action, dismiss, button: keep, favourite, win,
    pause: pauseMedia, current: () => current, bind: (el, onTap) => pressable(el, { audio, win, onTap }) });
  function release() {
    clearTimeout(stallTimer);
    screen.removeAttribute?.('src');
    if (!screen.removeAttribute || !screen.load) screen.src = '';
    screen.load?.();
    if (blobUrl) win.URL.revokeObjectURL(blobUrl);
    blobUrl = null;
  }
  function loadFilm() {
    if (blobUrl) win.URL.revokeObjectURL(blobUrl);
    blobUrl = favourite?.source(current) ?? null;
    screen.src = blobUrl ?? current.src;
  }
  function setFailed(next) {
    failed = next;
    player.classList.toggle('interrupted', next);
    message.hidden = !next;
    time.hidden = next;
    centerPlay.setAttribute('aria-label', next ? 'Reyna aftur' : 'Spila myndband');
    centerPlay.innerHTML = next ? '<span aria-hidden="true">↻</span> Reyna aftur' : ICONS.play;
    if (!next) return;
    const offline = !blobUrl && win?.navigator?.onLine === false;
    message.textContent = offline ? 'Við þurfum net fyrir þessa mynd.' : 'Ekki tókst að spila myndina.';
    if (offline) audio?.narrate?.('book_net');
  }
  function interrupt() {
    if (!isOpen || failed) return;
    ++attempt;
    clearTimeout(stallTimer);
    scrubbing = null;
    resume = screen.currentTime > 0 ? screen.currentTime : position;
    pauseMedia();
    setFailed(true);
    toggleButton.setAttribute('aria-label', 'Reyna aftur');
  }
  function checkStream() {
    clearTimeout(stallTimer);
    if (!playing || !isOpen || failed || blobUrl || screen.ended) return;
    if (win?.navigator?.onLine === false && screen.readyState < 3) return interrupt();
    const id = attempt;
    stallTimer = setTimeout(() => {
      if (isOpen && playing && id === attempt && screen.readyState < 3 && !doc.hidden) interrupt();
    }, 14000);
    stallTimer?.unref?.();
  }

  const canAnimate = () => typeof frame.animate === 'function';

  function setPlaying(next) {
    playing = Boolean(next);
    player.classList.toggle('playing', playing);
    player.classList.toggle('paused', !playing);
    centerPlay.hidden = playing;
    toggleButton.innerHTML = playing ? ICONS.pause : ICONS.play;
    toggleButton.setAttribute('aria-label', failed ? 'Reyna aftur' : playing ? 'Gera hlé á myndbandi' : 'Spila myndband');
  }

  function syncTime() {
    const cur = Number.isFinite(screen.currentTime) && screen.currentTime > 0 ? screen.currentTime : 0;
    const dur = Number.isFinite(screen.duration) && screen.duration > 0 ? screen.duration : 0;
    const ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
    const pct = `${(ratio * 100).toFixed(2)}%`;
    fill.style.setProperty('width', pct);
    thumb.style.setProperty('left', pct);
    progress.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    time.textContent = `${formatVideoTime(cur)} / ${formatVideoTime(dur)}`;
  }

  function playMedia() {
    if (!isOpen || storage.open) return;
    const id = ++attempt;
    if (failed) {
      audio?.stop?.();
      setFailed(false);
      loadFilm();
      screen.load?.();
    }
    const dur = Number.isFinite(screen.duration) && screen.duration > 0 ? screen.duration : 0;
    if (screen.ended || (dur > 0 && screen.currentTime >= dur)) {
      try { screen.currentTime = 0; } catch {}
    }
    if (typeof screen.play === 'function') {
      setPlaying(true);
      try {
        screen.play()?.catch(error => {
          if (!isOpen || id !== attempt) return;
          if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') setPlaying(false);
          else interrupt();
        });
        checkStream();
      } catch { interrupt(); }
    } else {
      screen.paused = false;
      screen.ended = false;
      setPlaying(true);
    }
  }

  function pauseMedia() {
    ++attempt;
    clearTimeout(stallTimer);
    if (typeof screen.pause === 'function') {
      try { screen.pause(); } catch {}
    } else {
      screen.paused = true;
    }
    setPlaying(false);
  }

  function toggle() {
    if (!isOpen || storage.open) return false;
    audio?.sfx?.('tap');
    if (playing) pauseMedia();
    else playMedia();
    return playing;
  }

  function seek(seconds) {
    if (!isOpen || failed || storage.open) return false;
    const dur = Number.isFinite(screen.duration) && screen.duration > 0 ? screen.duration : 0;
    const target = dur > 0 ? Math.max(0, Math.min(dur, seconds)) : Math.max(0, seconds);
    try {
      screen.currentTime = target;
    } catch {}
    syncTime();
    return true;
  }

  function scrubAt(clientX) {
    const rect = track.getBoundingClientRect();
    const box = rect.width > 0 ? rect : progress.getBoundingClientRect();
    if (!(box.width > 0)) return;
    const ratio = Math.max(0, Math.min(1, (clientX - box.left) / box.width));
    const dur = Number.isFinite(screen.duration) && screen.duration > 0 ? screen.duration : 0;
    if (dur > 0) seek(ratio * dur);
  }

  progress.addEventListener('pointerdown', event => {
    if (!isOpen || event.button > 0) return;
    scrubbing = event.pointerId;
    try { progress.setPointerCapture?.(event.pointerId); } catch {}
    scrubAt(event.clientX);
  });
  progress.addEventListener('pointermove', event => {
    if (scrubbing !== event.pointerId || !isOpen) return;
    scrubAt(event.clientX);
  });
  const endScrub = event => {
    if (scrubbing !== event.pointerId) return;
    scrubbing = null;
    try { progress.releasePointerCapture?.(event.pointerId); } catch {}
  };
  progress.addEventListener('pointerup', endScrub);
  progress.addEventListener('pointercancel', endScrub);
  progress.addEventListener('lostpointercapture', endScrub);
  progress.addEventListener('keydown', event => {
    if (!isOpen) return;
    const cur = Number.isFinite(screen.currentTime) ? screen.currentTime : 0;
    const dur = Number.isFinite(screen.duration) && screen.duration > 0 ? screen.duration : 0;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault?.();
      seek(cur - 5);
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault?.();
      seek(cur + 5);
    } else if (event.key === 'Home') {
      event.preventDefault?.();
      seek(0);
    } else if (event.key === 'End' && dur > 0) {
      event.preventDefault?.();
      seek(dur);
    }
  });

  // A fresh element per opening fences off queued events from a closed film.
  function connect(video) {
    video.setAttribute('playsinline', '');
    video.setAttribute('preload', 'metadata');
    video.playsInline = true;
    const on = (name, fn) => video.addEventListener(name, e => {
      if (isOpen && screen === video && !failed) fn(e);
    });
    on('playing', () => {
      clearTimeout(stallTimer);
      if (storage.open || doc.hidden) return pauseMedia();
      setPlaying(true);
      if (!started) { started = true; onPlaying?.(current); }
    });
    on('pause', () => { if (!screen.ended && screen.paused) setPlaying(false); });
    on('ended', () => {
      position = resume = 0;
      setPlaying(false);
      sparkle(toggleButton, 10, win);
    });
    on('error', interrupt);
    on('waiting', checkStream);
    on('stalled', checkStream);
    on('timeupdate', () => {
      if (!resume && !screen.ended && screen.currentTime > 0) position = screen.currentTime;
      syncTime();
    });
    on('loadedmetadata', () => {
      if (resume > 0 && resume < screen.duration) seek(resume);
      resume = 0;
      syncTime();
    });
    on('durationchange', syncTime);
    // Ignore a click carried over from the tile beneath the new player.
    on('pointerdown', e => { if (playing && e.button === 0) screenPress = e.pointerId; });
    on('pointerup', e => {
      if (screenPress !== e.pointerId) return;
      screenPress = null;
      if (playing) toggle();
    });
    on('pointercancel', () => { screenPress = null; });
    on('pointerleave', () => { screenPress = null; });
  }

  const onVisibility = () => {
    if (doc.hidden && isOpen && playing) pauseMedia();
  };

  // ---- Motion ------------------------------------------------------------------------------------------------------

  function here() {
    if (!motion || !win?.getComputedStyle) return null;
    return { transform: win.getComputedStyle(frame).transform, opacity: Number(win.getComputedStyle(frame).opacity) };
  }

  function halt() {
    const at = here();
    for (const animation of motion?.animations ?? []) animation.cancel();
    motion = null;
    return at;
  }

  function over(rect) {
    const whole = frame.getBoundingClientRect();
    const picture = stage.getBoundingClientRect();
    if (!(rect?.width > 0) || !(picture.width > 0) || !(whole.width > 0)) return LIFT;
    const scale = rect.width / picture.width;
    const [cx, cy] = [whole.left + whole.width / 2, whole.top + whole.height / 2];
    const [px, py] = [picture.left + picture.width / 2, picture.top + picture.height / 2];
    const [ox, oy] = [rect.left + rect.width / 2, rect.top + rect.height / 2];
    return `translate(${(ox - cx - scale * (px - cx)).toFixed(1)}px, ${(oy - cy - scale * (py - cy)).toFixed(1)}px) scale(${scale.toFixed(4)})`;
  }

  function grow() {
    const at = halt();
    player.classList.remove('closing');
    if (!canAnimate()) return;
    const animations = reducedMotion(win)
      ? [frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS })]
      : [
        frame.animate([{ transform: at?.transform ?? over(origin) }, { transform: 'none' }], { duration: GROW_MS, easing: GROW_EASE }),
        frame.animate([{ opacity: at?.opacity ?? 0 }, { opacity: 1 }], { duration: GROW_MS * 0.35, easing: 'ease-out' }),
      ];
    const mine = { animations };
    motion = mine;
    const settle = () => { if (motion === mine) motion = null; };
    animations[0].onfinish = settle;
    setTimeout(settle, GROW_MS + SAFETY_MS)?.unref?.();
  }

  function finishClose() {
    halt();
    player.hidden = true;
    player.classList.remove('closing', 'playing', 'paused');
    release();
  }

  function shrink() {
    const at = halt();
    if (!canAnimate() || player.hidden) {
      finishClose();
      return;
    }
    player.classList.add('closing');
    const from = at?.opacity ?? 1;
    const animations = reducedMotion(win)
      ? [frame.animate([{ opacity: from }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' })]
      : [
        frame.animate([{ transform: at?.transform ?? 'none' }, { transform: over(origin) }], { duration: SHRINK_MS, easing: SHRINK_EASE, fill: 'forwards' }),
        frame.animate([{ opacity: from }, { opacity: from, offset: 0.55 }, { opacity: 0 }], { duration: SHRINK_MS, fill: 'forwards' }),
      ];
    const mine = { animations };
    motion = mine;
    const settle = () => { if (motion === mine) finishClose(); };
    animations[0].onfinish = settle;
    setTimeout(settle, SHRINK_MS + SAFETY_MS)?.unref?.();
  }

  function open(video, fromRect = null) {
    if (isOpen || !video?.src) return false;
    halt();
    scrubbing = null;
    audio?.stop?.();
    if (current) {
      release();
      screen = make('video', 'video-screen');
      stage.replaceChildren(screen, centerPlay, message, panel);
    }
    connect(screen);
    current = video;
    storage.refresh();
    setFailed(false);
    started = false;
    resume = position = 0;
    origin = fromRect;
    isOpen = true;
    onOpen?.();
    player.setAttribute('data-video', video.id);
    player.setAttribute('aria-label', video.title ?? video.name ?? 'Myndband');
    frame.style.setProperty('--hue', video.hue ?? '#868862');
    title.textContent = video.title ?? video.name ?? '';
    screen.poster = video.poster ?? '';
    loadFilm();
    try { screen.currentTime = 0; } catch {}
    syncTime();
    player.hidden = false;
    doc.addEventListener?.('visibilitychange', onVisibility);
    win?.addEventListener?.('offline', checkStream);
    grow();
    playMedia();
    return true;
  }

  function close(instant = false) {
    if (!isOpen) return false;
    const shut = current;
    screenPress = null;
    isOpen = false;
    scrubbing = null;
    doc.removeEventListener?.('visibilitychange', onVisibility);
    win?.removeEventListener?.('offline', checkStream);
    storage.close();
    if (failed) audio?.stop?.();
    pauseMedia();
    if (instant) finishClose();
    else shrink();
    onClose?.(shut);
    return true;
  }

  pressable(closeButton, { audio, win, onTap: () => close() });
  pressable(toggleButton, { audio, sound: null, win, onTap: () => toggle() });
  pressable(centerPlay, { audio, sound: null, win, onTap: () => toggle() });
  return {
    open,
    close,
    toggle,
    seek,
    back() { return storage.close() || close(); },
    refresh() { if (isOpen) storage.refresh(); },
    get video() { return current; },
    get isOpen() { return isOpen; },
    get paused() { return !playing; },
    get screen() { return screen; },
  };
}
