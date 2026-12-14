// The story waits for the child's book. The theme can continue quietly, except under other audio or a hidden page.
export function createStoryHold(parts, music) {
  const story = createHold(parts);
  const theme = createHold([music]);
  return (reason, on) => {
    story(reason, on);
    if (reason === 'book') music.setReading(on);
    else theme(reason, on);
  };
}

/**
 * `parts` are what has setPaused(paused). Returns hold(reason, on): `on` says whether `reason` holds the sound now. A part is
 * told only when the sound goes from held to not held or back.
 */
export function createHold(parts) {
  const reasons = new Set();
  let held = false;
  return function hold(reason, on) {
    if (on) reasons.add(reason);
    else reasons.delete(reason);
    if ((reasons.size > 0) === held) return;
    held = !held;
    for (const part of parts) part.setPaused(held);
  };
}

/**
 * Parts that come and go while the page lives (a chapter's own sound: chapter 4's wind bed, engine/audio/flight-sounds.js), as one
 * part of a hold. `add(part)` returns the function that takes it out again; a part added while the sound is held is told at once.
 * `touch()` tells the parts that have a touch() that the child touched the page (chapter 4's flight song, engine/audio/song.js: a
 * browser may let an element start only from a touch). `update()` gives the parts that have an update() their frame: the page calls
 * it every frame, the game held or not, as it updates its theme (a song held with the book stops its element once its fade is out).
 */
export function holdLater() {
  const parts = new Set();
  let held = false;
  return {
    setPaused(paused) {
      held = Boolean(paused);
      for (const part of parts) part.setPaused(held);
    },
    touch() {
      for (const part of parts) part.touch?.();
    },
    update() {
      for (const part of parts) part.update?.();
    },
    add(part) {
      parts.add(part);
      if (held) part.setPaused(true);
      return () => parts.delete(part);
    },
  };
}
