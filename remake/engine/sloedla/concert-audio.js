// The spoken words in telja-1.mp3, cut on the silences before “koma svo!”.
// The fastest songs count in half-time so the words fit without changing the DJ's pitch.
export function countIn(bpm) {
  const beat = 60 / bpm;
  const interval = beat < .63 ? beat * 2 : beat;
  return { interval, words: [[0, .32], [.63, .62], [1.35, .63]] };
}

// One speaker at a time. Use the same audio clock as the band so an exit question freezes the sound check too.
export function concertAudio(context, mix, asset) {
  const buffers = new Map(), pending = new Map();
  let active;
  function load(id) {
    if (!pending.has(id)) pending.set(id, (async () => {
      try {
        const response = await fetch(asset('audio/tonleikar/' + id + '.mp3'));
        if (response.ok) buffers.set(id, await context.decodeAudioData(await response.arrayBuffer()));
      } catch { /* the gestures and captions still work */ }
    })());
    return pending.get(id);
  }
  function stop() {
    active?.stop();
    active = null;
  }
  function say(id) {
    if (!context || context.state === 'closed') return 0;
    const buffer = buffers.get(id);
    if (!buffer) return 0;
    stop();
    const source = context.createBufferSource(), gain = context.createGain();
    gain.gain.value = .95;
    source.buffer = buffer;
    source.connect(gain); gain.connect(mix);
    active = source;
    source.onended = () => {
      source.disconnect(); gain.disconnect();
      if (active === source) active = null;
    };
    source.start();
    return buffer.duration;
  }
  // Warm up the greeting. Only a player who opens the sound check needs the other lines.
  if (context) load('sl_svid');
  async function warmUp() {
    for (const id of ['sl_profa', 'sl_stapp', 'sl_thu', 'sl_ja']) {
      if (context.state === 'closed') break;
      await load(id);
    }
  }
  return { load, stop, say, warmUp };
}

// The two echo taps are a rehearsal, never part of a score. A child can listen again or go straight to the songs.
export function createRehearsal({ context, voice, view, chimes, dj, menu, setReady }) {
  const box = document.querySelector('[data-rehearsal]');
  const text = box.querySelector('p');
  const next = box.querySelector('[data-lesson-next]');
  const pads = [...box.querySelectorAll('[data-try]')];
  let step = 'idle', from = 0, after = 0, wait = 0, taps = 0, last = -Infinity, animation = 0;
  let cue = 0;
  const time = () => context.currentTime;
  const phase = (name, caption, line, action) => {
    text.textContent = caption;
    step = name; from = time();
    const token = ++cue;
    after = Infinity;
    // A quick first tap can precede decoding. A skipped line must never interrupt a later one.
    voice.stop();
    Promise.race([voice.load(line), new Promise(resolve => setTimeout(resolve, 1200))]).then(() => {
      if (token !== cue || box.hidden) return;
      from = time();
      after = voice.say(line) || 1.65;
    });
    next.textContent = action;
    box.dataset.phase = name;
    if (line) view.pick('a');
  };
  const play = role => {
    const button = pads.find(p => p.dataset.try === role);
    view.pick(role);
    chimes.instrument(role);
    button.animate?.([{ transform: 'scale(.91)' }, { transform: 'scale(1.09)' }, { transform: 'none' }], { duration: 330 });
  };
  function loop() {
    if (box.hidden) return;
    const age = time() - from;
    if (context.state !== 'running') { animation = requestAnimationFrame(loop); return; }
    if (step === 'hello' && age >= after) phase('try', 'Snertu okkur og hlustaðu!', 'sl_profa', 'Prófa taktinn');
    if (step === 'listen' && age >= after) {
      play('c');
      if (++wait === 2) { step = 'gap'; from = time(); }
      else after = age + .96;
    } else if (step === 'gap' && age >= .65) phase('echo', 'Nú þú!   ○  ○', 'sl_thu', 'Hlusta aftur');
    else if (step === 'bravo' && age >= after) close();
    if (!box.hidden) animation = requestAnimationFrame(loop);
  }
  function demo() {
    wait = taps = 0;
    phase('listen', 'Hlustaðu á Þórseðlu stappa tvisvar. Svo er komið að þér!', 'sl_stapp', 'Nú ég!');
  }
  function close() {
    cue++;
    cancelAnimationFrame(animation);
    voice.stop();
    box.hidden = true;
    document.querySelector('.sl').removeAttribute('data-lesson');
    document.getElementById('start').hidden = false;
    setReady();
  }
  function tap(role) {
    if (step === 'listen' || step === 'gap') return;
    play(role);
    if (step === 'echo' && role === 'c' && time() - last > .2) {
      last = time();
      if (++taps === 2) {
        phase('bravo', 'Já! Svona gerum við þetta!', 'sl_ja', 'Veljum lag');
        chimes.star(3);
      } else text.textContent = 'Einu sinni enn!   ●  ○';
    }
  }
  const begin = () => {
    if (!box.hidden) return;
    context.resume().catch(() => {});
    dj?.hush();
    voice.warmUp();
    menu.unlock();
    view.tryAll();
    box.hidden = false;
    document.querySelector('.sl').setAttribute('data-lesson','');
    document.getElementById('start').hidden = true;
    phase('hello', 'Egill! Við ætlum að halda tónleika. Vilt þú stjórna hljómsveitinni?', 'sl_svid', 'Prófa taktinn');
    loop();
  };
  pads.forEach(button => button.addEventListener('click', () => tap(button.dataset.try)));
  next.addEventListener('click', () => {
    if (step === 'bravo') close();
    else if (step === 'listen' || step === 'gap') phase('echo', 'Nú þú!   ○  ○', 'sl_thu', 'Hlusta aftur');
    else demo();
  });
  box.querySelector('[data-skip]').addEventListener('click', close);
  return { begin, active: () => !box.hidden, tap, stop() { cue++; cancelAnimationFrame(animation); voice.stop(); } };
}
