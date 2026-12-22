// A single same-document entry while the child is in the book or a game.
// Escape already knows the order of overlays, including the exit question.
// A manual close consumes the entry too. The next Back is the browser's.
const MARK = 'mosiBookLayer';

export function installBookBack(win, active) {
  const doc = win.document, history = win.history;
  let armed = false, clearing = false, leaving = false, disabled = false;
  function sync() {
    if (disabled || leaving || clearing) return;
    try {
      if (active()) {
        if (armed) return;
        if (!history.state?.[MARK]) history.pushState({ ...history.state, [MARK]: true }, '');
        armed = true;
      } else if (history.state?.[MARK]) {
        armed = false;
        clearing = true;
        history.back();
      }
    } catch { disabled = true; } // a restricted embed can still use the close buttons
  }
  function back() {
    if (disabled || leaving) return;
    if (clearing) { clearing = false; sync(); return; }
    if (armed && !history.state?.[MARK]) {
      armed = false;
      if (active()) {
        const child = !doc.querySelector('dialog[open], #villa:not([hidden])') && doc.querySelector('.junior-frame-page');
        const target = child?.contentDocument?.readyState === 'complete' ? child.contentDocument : doc;
        target.dispatchEvent(new win.KeyboardEvent('keydown', {
          key: 'Escape', code: 'Escape', bubbles: true, cancelable: true,
        }));
      }
    }
    sync();
  }
  win.addEventListener('popstate', back);
  win.addEventListener('pageshow', () => { leaving = false; sync(); });
  win.addEventListener('pagehide', () => { leaving = true; });
  // Watch only the top-level mounts, never the many animated children.
  const observer = new win.MutationObserver(sync);
  observer.observe(doc.body, { childList: true });
  for (const id of ['book', 'villa']) {
    const node = doc.getElementById(id);
    if (node) observer.observe(node, { attributes: true, attributeFilter: ['class', 'hidden'] });
  }
  sync();
  return {
    sync,
    navigate(search) {
      leaving = true;
      if (armed && history.state?.[MARK]) win.location.replace(search);
      else win.location.search = search;
    },
  };
}
