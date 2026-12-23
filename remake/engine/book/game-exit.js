// A single modal for the table games and both kinds of embedded game. Keep the
// running game mounted until the child confirms. Code-driven teardown bypasses it.
export function createGameExit(doc, { lines, soundOn }) {
  const win = doc.defaultView;
  let active = null;
  return function confirmExit(close, frame = null) {
    if (active) return;
    const dialog = doc.createElement('dialog');
    active = dialog;
    dialog.className = 'game-exit';
    dialog.setAttribute('aria-labelledby', 'game-exit-title');
    dialog.innerHTML = `
      <img src="./assets/eitt/mosi.webp" alt="">
      <h2 id="game-exit-title">Viltu hætta?</h2>
      <div class="game-actions">
        <button type="button" class="game-yes"><span aria-hidden="true">↩</span> Já</button>
        <button type="button" class="game-no" autofocus><span aria-hidden="true">▶</span> Nei</button>
      </div>`;
    const previous = doc.activeElement;
    const no = dialog.querySelector('.game-no');
    const notify = paused => frame?.contentWindow?.postMessage({ type: 'book:confirm-exit', paused }, win.location.origin);
    // A tutorial can finish loading and focus a die or a card while the
    // question is already open. Keep keyboard input with the question.
    function keepFocus() {
      if (active === dialog && doc.activeElement === frame) no.focus({ preventScroll: true });
    }
    function frameReady() {
      frame.contentWindow?.addEventListener('keydown', onKey, true);
      notify(true);
      keepFocus();
    }
    const src = lines?.bod_haetta?.src;
    const question = soundOn() && src ? new win.Audio(src) : null;
    function answer(yes) {
      if (active !== dialog) return;
      active = null;
      question?.pause();
      win.removeEventListener('keydown', onKey, true);
      if (frame) {
        win.removeEventListener('blur', keepFocus);
        frame.contentWindow?.removeEventListener('keydown', onKey, true);
        frame.removeEventListener('load', frameReady);
        frame.inert = false;
      }
      dialog.close();
      dialog.remove();
      if (yes) close();
      else {
        notify(false);
        previous?.focus?.({ preventScroll: true });
      }
    }
    function onKey(e) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) answer(false);
    }
    dialog.querySelector('.game-yes').addEventListener('click', () => answer(true));
    no.addEventListener('click', () => answer(false));
    dialog.addEventListener('cancel', e => { e.preventDefault(); answer(false); });
    win.addEventListener('keydown', onKey, true);
    doc.body.append(dialog);
    if (frame) {
      frame.inert = true;
      frame.addEventListener('load', frameReady);
      win.addEventListener('blur', keepFocus);
    }
    dialog.showModal();
    no.focus({ preventScroll: true });
    if (frame) frameReady();
    // The parent audio context sleeps during 3D games, so play just this question separately.
    question?.play().catch(() => {});
  };
}
