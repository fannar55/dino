// A three-clap game in the song picker. Keep the child's swing intact:
// only the first of the DJ's answering claps lines up with the song.
export function createMenuClaps({ context, claps, chimes, brot, show, now = () => performance.now() / 1000 }) {
  const taps = [];
  const timers = [];
  const clock = () => context?.state === 'running' ? context.currentTime : now();
  function reset() {
    timers.forEach(clearTimeout);
    timers.length = taps.length = 0;
    show(0, false);
  }
  function clap(count, echo) {
    show(count, echo);
    // The bells also stand in while the handclap samples are still downloading.
    // Keep room for the DJ's voice. Each of her answering claps has two layers.
    if (!claps?.beat(context.currentTime, echo ? 8 : 0, echo ? .53 : .64)) {
      chimes?.sparkle((echo ? 988 : 659) * [1, 1.125, 1.25][count - 1]);
    }
  }
  function tap(bpm = 100) {
    const time = clock();
    const gap = time - taps.at(-1);
    if (gap >= 0 && gap < .075) return;
    if (taps.length === 3 || gap > 1.8 || gap < 0) reset();
    clearTimeout(timers.pop());
    taps.push(time);
    clap(taps.length, false);
    if (taps.length < 3) {
      timers.push(setTimeout(reset, 1800));
      return;
    }

    const beat = brot?.beats() ?? 0;
    const wait = (Math.floor(beat + .06) + 1 - beat) * (60 / bpm);
    taps.forEach((tapTime, i) => {
      const delay = wait + tapTime - taps[0];
      timers.push(setTimeout(() => {
        // Never play a burst of old claps after switching browser tabs.
        if (Math.abs(clock() - time - delay) < .15) clap(i + 1, true);
      }, delay * 1000));
    });
    timers.push(setTimeout(reset, (wait + time - taps[0] + .55) * 1000));
  }
  return { tap, reset };
}
