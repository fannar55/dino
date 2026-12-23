// The menu of Slóeðla's song game on the lab page (sloedla-lab.html): step 1 (who plays) and step 2 (the song cards) of the
// start section, and the end's two buttons. The logic is menu.js's; this draws it and carries out its cues: the DJ's lines
// (dj.js: his words in the bubble, his picture bobbing while he talks), the songs' previews (brot.js), and sparks when a card is
// picked (menu-sparks.js). The cards show each song's records on this device at the chosen level (best.js): stars of five, and
// under them the most points ("Met: 7.480").
// It all stands on the menu's stage (spec 2026-10-31-sloedla-valmynd-svid): the evening Fen with the cast (stage.js or
// stage-flat.js, handed in by useStage), a beam of light on each friend, twinkling stars and the words in the game's letters
// (drawWord). .sl's data-screen says which screen shows (hver, lag, hlada, umferd, lok); the stage draws only on the first three.
// Setup uses picture cards. In the band room each friend has a seat card with the player's name under her picture.

import { DJ_LINES } from './dj.js';
import { createMenuClaps } from './menu-claps.js';
import { SONG_AVATARS, canTwoLanes } from './lineup.js';
import { bounce, loadingDone, nearestFriend, ringStep } from './stage-motion.js';
import { drawWord, pointsText } from './text.js';
import { FRIENDS } from './friends.js';
import { durationLabel } from './concert.js';

const LINE_GAP = 0.45; // s between two players' lines rising at a band's end
const LINE_BELLS = [880, 988, 1175]; // Hz: each line's bell, a little higher than the one before

const STAGE_SCREENS = new Set(['hver', 'lag', 'hlada']);
const LANDING = [1, 1.125, 1.25, 1.5, 1.667]; // the cards' bells as they land, over 660 Hz
/** `hex` (#rrggbb) at `alpha`, for a beam in a song's colour. */
const rgba = (hex, alpha) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
const MAX_RATIO = 2; // the sky's and the words' canvases, pixels per CSS pixel at most
/**
 * The menu over the page `root`. `onPlay({ song, level, lanes, together, mine }, { again })` starts a round (`again`: "Spilum aftur");
 * `onUnlock()` is called at the first tap (the page wakes its audio there); `save(state)` keeps the choices (and is told the step
 * changed); `onTogether()`, `onAlone()` and `onMine(role)` are "Spilum saman", "Spila einn" and a dinosaur tapped on the stage.
 * Returns { useStage, screen, showLoading, showStart, showEnd, enter, setBand, welcome }.
 */
export function createMenuView({ onTry = () => {}, root = document, menu, songs, best, dj = null, brot = null, sparks = null, chimes = null, claps = null, context = null, reduced = false, asset, onPlay, onUnlock = () => {}, save = () => {}, onTogether = () => {}, onAlone = () => {}, onMine = () => {}, onOther = () => {} }) {
  const $ = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const win = root.defaultView ?? globalThis;
  const stageRoot = $('.sl');
  const sky = $('[data-sky]');
  const wordsCanvas = $('[data-words]');
  const beams = Object.fromEntries(all('[data-beam]').map(beam => [beam.dataset.beam, beam]));
  const beamHalf = {};
  const measureBeams = () => {
    for (const [id, beam] of Object.entries(beams)) beamHalf[id] = (beam.offsetWidth || 0) / 2;
  };
  let stage = null; // stage.js or stage-flat.js, once the page has one
  let screenName = stageRoot?.dataset.screen ?? 'hver';
  let words = []; // [{ text, style, y(), size(), wave, at }] drawn in the game's letters
  let clock = 0;
  let raf = 0;
  let last = 0;
  let beamColour = ''; // the beams' colour now ('' white)
  let talkUntil = 0; // the frame clock when the DJ's line ends (0: he says nothing)
  let load = null; // the loading show while it runs (showLoading)
  const loadingBox = $('#loading');
  const disc = $('[data-disc]');
  const discImg = $('[data-disc-img]');
  const tip = $('[data-disc-tip]');
  const flashBox = $('[data-flash]');
  const endCanvas = $('[data-end-words]');
  const endText = $('#end-words');
  let endRaf = 0;
  let endFrom = 0; // when the end showed (the page's ms), for its words' pop and wave
  const discY = () => win.innerHeight * (portrait() ? 0.27 : 0.3);
  const discD = () => Math.min(win.innerHeight * 0.36, win.innerWidth * 0.62);
  const BYRJUM = 0.9; // s of "Byrjum!" before the flash
  const FLASH = 0.65; // s of the white flash; the round takes over at its brightest (0.3 of it)
  const skyStars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random() * 0.55, r: Math.random() * 1.6 + 0.4, p: Math.random() * 6 }));
  const portrait = () => win.innerHeight > win.innerWidth;
  const setWords = list => {
    words = list.filter(Boolean).map(word => ({ ...word, at: clock }));
    if (!words.length) drawWords();
  };
  let band = { together: false, mine: null, seats: [] }; // setBand's
  const castBox = $('.sl-cast');
  const tagsBox = $('[data-tags]');
  const tags = Object.fromEntries(all('[data-tag]').map(tag => [tag.dataset.tag, tag]));
  const panels = all('.sl-options');
  const setupBack = $('[data-setup-back]');
  const toSongsButton = $('[data-to-songs]');
  const waiting = $('[data-wait-for-friend]');
  const twoButton = $('[data-option="brautir=2"]');
  const title = $('.sl-title');
  const ask = $('.sl-ask');
  const flyer = $('.sl-dj .sl-dj-pic');
  let sprite = -1;

  function fit(canvas) {
    if (!canvas) return;
    const ratio = Math.min(MAX_RATIO, win.devicePixelRatio || 1);
    canvas.width = Math.round(win.innerWidth * ratio);
    canvas.height = Math.round(win.innerHeight * ratio);
    canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function drawSky() {
    if (!sky) return;
    const g = sky.getContext('2d');
    const w = win.innerWidth, h = win.innerHeight;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    for (const star of skyStars) {
      g.globalAlpha = reduced ? 0.7 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * 2 + star.p));
      g.beginPath();
      g.arc(star.x * w, star.y * h, star.r, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawWords() {
    if (!wordsCanvas) return;
    const g = wordsCanvas.getContext('2d');
    g.clearRect(0, 0, win.innerWidth, win.innerHeight);
    for (const word of words) {
      drawWord(g, word.text, win.innerWidth / 2, word.y(), word.size(), { style: word.style, time: reduced ? 0 : clock, age: reduced ? 9 : clock - word.at, stagger: 0.05, pop: 0.35, wave: reduced ? 0 : word.wave ?? 0.06, fit: win.innerWidth * 0.9 });
    }
  }
  /** Each friend's beam of light down to her feet, off while she is out (or not on the stage). */
  function placeBeams(hop = 0, feet = stage?.feet() ?? []) {
    for (const [id, beam] of Object.entries(beams)) {
      const foot = feet.find(f => f.id === id);
      beam.classList.toggle('on', Boolean(foot && !foot.out));
      if (!foot) continue;
      const half = beamHalf[id] || (beamHalf[id] = (beam.offsetWidth || 0) / 2);
      beam.style.left = `${foot.x - half}px`;
      beam.style.height = `${foot.y + win.innerHeight * 0.06}px`;
      beam.style.opacity = foot.out ? '0' : (0.73 + hop * 0.26).toFixed(2);
    }
  }
  function scheduleFrame() {
    if (!STAGE_SCREENS.has(screenName) || raf) return;
    last = 0;
    raf = win.requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (!STAGE_SCREENS.has(screenName)) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    if (load) load.dt = dt;
    drawSky();
    if (words.length) drawWords();
    // step 2 with a song picked: everyone in the round dances to its preview's beat, the beams take its colour and flash on
    // the beat, its card's picture hops
    const picked = screenName === 'lag' ? songs.find(song => song.id === menu.state().song) ?? null : null;
    const beats = !reduced && !load ? brot?.beats() ?? null : null;
    const hop = beats === null ? 0 : bounce(beats);
    stage?.frame(dt, beats, brot?.bpm ?? picked?.bpm ?? null);
    if (flyer && !reduced) {
      const pose = Math.floor((beats ?? clock * 2) * 5) % 20;
      if (sprite !== pose) {
        sprite = pose;
        flyer.style.backgroundPosition = `${pose % 5 * 25}% ${Math.floor(pose / 5) * 100 / 3}%`;
      }
    }
    const feet = stage?.feet() ?? [];
    placeBeams(hop, feet);
    const beam = picked?.hue ? rgba(picked.hue, 0.66) : '';
    if (beam !== beamColour) {
      beamColour = beam;
      for (const each of Object.values(beams)) beam ? each.style.setProperty('--beam', beam) : each.style.removeProperty('--beam');
    }
    for (const card of cards.children) card.style.setProperty('--hop', card.dataset.song === picked?.id ? hop.toFixed(3) : '0');
    if (prompt.open) cover.style.setProperty('--hop', hop.toFixed(3));
    if (load) loadingFrame();
    if (!STAGE_SCREENS.has(screenName)) return;
    // Under reduced motion, pause once the stage cast is in place and no loading show is running.
    if (reduced && !load && (!stage || stage.flat || feet.length >= 4)) return;
    raf = win.requestAnimationFrame(frame);
  }
  /** One frame of the loading show: the ring after the song, a tick each tenth, then "Byrjum!", the flash, the round. */
  function loadingFrame() {
    const t = clock - load.at;
    if (!load.cheered && !load.again && t >= 0.3) {
      load.cheered = true;
      stage?.cheer();
    }
    load.shown = ringStep(load.shown, load.real, load.dt);
    disc?.style.setProperty('--p', load.shown.toFixed(4));
    if (tip) {
      const a = load.shown * Math.PI * 2, r = 0.5 - 13.5 / discD();
      tip.style.left = `${(0.5 + Math.sin(a) * r) * 100}%`;
      tip.style.top = `${(0.5 - Math.cos(a) * r) * 100}%`;
    }
    const tenth = Math.floor(load.shown * 10 + 1e-9);
    if (tenth > load.ticks) {
      load.ticks = tenth;
      chimes?.tick(1100 + 130 * tenth);
    }
    if (!load.byrjum && loadingDone({ shown: load.shown, now: clock, talkUntil })) {
      load.byrjum = clock;
      setWords([{ text: 'Byrjum!', style: 'cream', y: discY, size: () => Math.min(win.innerWidth * 0.17, 120), wave: 0.1 }]);
      chimes?.star(5);
      sparks?.burst(win.innerWidth / 2, discY(), load.song.hue ?? '#ffd24a');
      sparks?.burst(win.innerWidth / 2, discY(), '#ffd24a');
      stage?.cheer();
      disc?.classList.add('done');
    }
    if (load.byrjum && !load.flashed && clock >= load.byrjum + BYRJUM) {
      load.flashed = clock;
      if (!reduced) flashBox?.animate([{ opacity: 0 }, { opacity: 0.92, offset: 0.3 }, { opacity: 0 }], { duration: FLASH * 1000, easing: 'ease-out' });
    }
    if (load.flashed && clock >= load.flashed + (reduced ? 0 : FLASH * 0.3)) {
      endLoading();
      screen('umferd');
    }
  }
  function endLoading() {
    load.resolve();
    load = null;
    if (loadingBox) loadingBox.hidden = true;
    stageRoot?.removeAttribute('data-again');
    setWords([]);
  }
  const chimeTimers = new Set();
  function chimeLater(ms, fn) {
    const id = win.setTimeout(() => {
      chimeTimers.delete(id);
      fn();
    }, ms);
    chimeTimers.add(id);
    return id;
  }
  function clearChimes() {
    for (const id of chimeTimers) win.clearTimeout?.(id);
    chimeTimers.clear();
  }
  /** Shows screen `name` (hver, lag, hlada, umferd, lok); the stage draws only on the menu's own screens. */
  function screen(name) {
    if (name !== screenName) {
      rhythm.reset();
      clearChimes();
      const back = !STAGE_SCREENS.has(screenName) && STAGE_SCREENS.has(name);
      screenName = name;
      if (stageRoot) stageRoot.dataset.screen = name;
      // back from a round: the stage was hidden, and the tablet may have turned since
      if (back || name === 'hver') stage?.resize();
      if (name === 'hver' || (name === 'lag' && !brot?.bpm)) playTheme();
      if (name === 'lag' || name === 'lok' || name === 'umferd') setWords([]);
    }
    scheduleFrame();
  }
  /** The end's words (#end-words' text), cream in the game's letters over the buttons, while the end shows. */
  function drawEnd(now) {
    endRaf = 0;
    if (!endCanvas || end.hidden) return;
    if (!endFrom) endFrom = now;
    const t = (now - endFrom) / 1000;
    const g = endCanvas.getContext('2d');
    g.clearRect(0, 0, win.innerWidth, win.innerHeight);
    const size = Math.min(win.innerWidth * 0.053, win.innerHeight * .043, 28);
    // a band's end has the players' lines where these words would stand (the words stay in #end-words, read aloud)
    if (!endLines) drawWord(g, endText?.textContent ?? '', win.innerWidth / 2, win.innerHeight * (portrait() ? 0.747 : 0.758), size, { style: 'cream', time: reduced ? 0 : t, age: reduced ? 9 : t, stagger: 0.05, pop: 0.35, wave: reduced ? 0 : 0.08, fit: win.innerWidth * 0.9 });
    if (endLines > 0 || reduced) return;
    endRaf = win.requestAnimationFrame(drawEnd);
  }
  fit(sky);
  fit(wordsCanvas);
  fit(endCanvas);
  measureBeams();
  win.addEventListener('resize', () => {
    fit(sky);
    fit(wordsCanvas);
    fit(endCanvas);
    measureBeams();
    stage?.resize();
    scheduleFrame();
    if (endCanvas && !end.hidden && !endRaf) endRaf = win.requestAnimationFrame(drawEnd);
  });
  const start = $('#start');
  const end = $('#end');
  const linesBox = $('[data-lines]');
  const prompt = $('.sl-confirm');
  const cover = prompt.querySelector('img');
  const songName = $('#sl-song-name');
  const play = $('#play');
  const cards = $('[data-cards]');
  const sparkCanvas = $('[data-sparks]');
  const bubble = $('[data-say]');
  const djBox = $('.sl-dj');
  const deck = $('[data-clap]');
  const rhythm = createMenuClaps({
    context, claps, chimes, brot,
    show(count, echo) {
      if (!deck) return;
      deck.dataset.clap = count;
      deck.classList.toggle('answer', echo);
      if (!count || reduced) return;
      deck.querySelector('.sl-vinyl').animate(
        [{ transform: 'scale(.88) rotate(-32deg)' }, { transform: 'scale(1) rotate(0)' }],
        { duration: 230, easing: 'ease-out' },
      );
      if (echo) {
        for (const wing of deck.querySelectorAll('svg')) {
          const rotate = wing === deck.firstElementChild ? '42deg' : '-42deg';
          wing.animate([{ rotate: '0deg' }, { rotate, offset: .24 }, { rotate: '0deg' }], 235);
        }
        djBox.querySelector('.sl-dj-pic').animate([{ translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 0' }], 220);
      }
    },
  });
  deck?.addEventListener('click', () => {
    if (screenName !== 'lag' && screenName !== 'hver') return;
    onUnlock();
    rhythm.tap(brot?.bpm ?? 120);
  });
  let talkTimer = 0;
  let newBest = null; // the song whose best stars just rose (they twinkle)
  let endLines = 0; // the players' lines at the end now (none when one plays)

  /**
   * A band's end (`players`, the result's lines, two or more): a line for each under the stars, her dinosaurs (Egill's every
   * one), her name, her points and „Frábært! ×N“, rising one by one with a bell; the buttons rise after them (--after).
   */
  function showLines(players) {
    const list = Array.isArray(players) && players.length >= 2 ? players : [];
    endLines = list.length;
    end.style.setProperty('--after', `${endLines * LINE_GAP}s`);
    if (!linesBox) return;
    linesBox.replaceChildren(...list.map(lineOf));
    linesBox.hidden = endLines === 0;
    list.forEach((_, i) => chimeLater((0.25 + i * LINE_GAP) * 1000, () => chimes?.sparkle(LINE_BELLS[i % LINE_BELLS.length])));
  }
  function lineOf({ name, roles = [], points = 0, great = 0 }, i) {
    const make = (tag, className, text = null) => {
      const el = document.createElement(tag);
      el.className = className;
      if (text !== null) el.textContent = text;
      return el;
    };
    const line = make('li', 'sl-line');
    line.style.setProperty('--i', i);
    const pics = make('span', 'sl-line-pics');
    for (const role of roles) {
      const friend = FRIENDS[role];
      if (!friend) continue;
      const img = make('img', 'sl-line-pic');
      img.alt = friend.name;
      img.src = friend.src;
      img.style.setProperty('--light', friend.light);
      img.style.setProperty('--hue', friend.hue);
      pics.append(img);
    }
    const score = make('span', 'sl-line-score');
    score.append(make('span', 'sl-line-points', pointsText(points)));
    if (great > 0) score.append(make('span', 'sl-line-great', `Frábært! ×${great}`));
    const who = make('span', 'sl-line-who');
    who.append(make('span', 'sl-line-name', name ?? ''), score);
    line.append(pics, who);
    return line;
  }

  const line = key => DJ_LINES[key]?.[0] ?? '';
  function talking(seconds) {
    clearTimeout(talkTimer);
    djBox?.classList.toggle('talking', seconds > 0);
    if (seconds > 0) talkTimer = setTimeout(() => djBox?.classList.remove('talking'), seconds * 1000);
  }
  /** Carries out the menu's cues; the bubble shows the words he says, or `words` (a line's key) while there is no sound yet. */
  function run(cues, words = null) {
    for (const cue of cues) {
      if (cue.hush) {
        dj?.hush();
        talking(0);
        talkUntil = 0;
      }
      if (cue.stop) {
        rhythm.reset();
        brot?.stop();
      }
      if (cue.say) {
        const seconds = dj?.play(cue.say) ?? 0;
        if (bubble) bubble.textContent = seconds ? dj.said() : line(cue.say);
        talking(seconds);
        talkUntil = seconds ? clock + seconds : 0;
      }
      if (cue.brot) brot?.play(cue.brot)?.then(started => menu.previewed(cue.brot, started));
    }
    if (words && bubble && !cues.some(cue => cue.say)) bubble.textContent = line(words);
  }

  // the cards, one a song: its picture (on a glow of its colour, which stays if the picture cannot be loaded), name, whose
  // song it is, best stars
  cards.innerHTML = '';
  songs.forEach((song, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `sl-songcard${song.by ? ' gold' : ''}`;
    card.dataset.song = song.id;
    card.setAttribute('aria-haspopup', 'dialog');
    card.style.setProperty('--hue', song.hue ?? '#6793d0');
    card.style.setProperty('--i', String(i));
    const pic = document.createElement('span');
    pic.className = 'sl-cardpic';
    if (song.card) {
      const img = document.createElement('img');
      img.alt = '';
      img.src = asset(`sloedla/valmynd/${song.card}`);
      img.addEventListener('error', () => img.remove());
      pic.append(img);
    }
    const name = document.createElement('span');
    name.className = 'sl-cardname';
    name.textContent = song.name;
    const duration = document.createElement('span');
    duration.className = 'sl-duration';
    duration.textContent = durationLabel(song, false);
    pic.append(duration);
    card.append(pic, name);
    if (song.by) {
      const by = document.createElement('span');
      by.className = 'sl-cardby';
      by.textContent = song.by;
      card.append(by);
    }
    const stars = document.createElement('span');
    stars.className = 'sl-stars';
    card.append(stars);
    const met = document.createElement('span'); // the most points, under the stars
    met.className = 'sl-met';
    card.append(met);
    cards.append(card);
  });

  function render() {
    const s = menu.state();
    start.dataset.step = s.step;
    if (!start.hidden && (s.step === 'hver' || s.step === 'lag')) screen(s.step);
    for (const view of all('[data-step-view]')) view.hidden = view.dataset.stepView !== s.step;
    renderSetup(s);
    for (const card of all('[data-song]')) {
      card.setAttribute('aria-pressed', String(card.dataset.song === s.song));
      const { stars: n, points } = best.get(card.dataset.song, s.level);
      const stars = card.querySelector('.sl-stars');
      const won = document.createElement('b'); // the stars won, gold; the rest faint
      won.textContent = '★'.repeat(n);
      stars.replaceChildren(won, '★'.repeat(Math.max(0, 5 - n)));
      stars.setAttribute('aria-label', `${n} af 5 stjörnum`);
      stars.classList.toggle('new', card.dataset.song === newBest);
      const met = card.querySelector('.sl-met');
      met.textContent = points > 0 ? `Met: ${pointsText(points)}` : '';
      met.hidden = !(points > 0);
    }
    cards.classList.toggle('has-pick', Boolean(s.song));
    if (reduced && STAGE_SCREENS.has(screenName)) scheduleFrame();
  }
  function renderSetup(s) {
    const { panel } = menu.setup();
    const ready = panel === 'friends' && menu.ready();
    const question = {
      home: '', level: 'Hver spilar?', lanes: 'Hve margar eðlur?',
      friends: !band.mine ? 'Veldu þér eðlu' : ready ? 'Hljómsveitin' : 'Bjóðum vini!',
    }[panel];
    if (ask.textContent !== question) ask.textContent = question;
    ask.hidden = panel === 'home';
    title.hidden = !ask.hidden;
    stageRoot.dataset.panel = panel;
    stageRoot.toggleAttribute('data-band', band.together);
    for (const section of panels) section.hidden = section.dataset.panel !== panel;
    setupBack.hidden = panel === 'home';
    toSongsButton.disabled = toSongsButton.hidden = !ready;
    waiting.hidden = panel !== 'friends' || !band.mine || ready;
    twoButton.disabled = band.together && !canTwoLanes(band.seats);
    tagsBox.classList.toggle('sl-pair', s.lanes === 2);
    for (const [role, tag] of Object.entries(tags)) {
      const seat = band.seats.find(each => each.kind === 'remote' && each.avatar === SONG_AVATARS[role]);
      const mine = role === band.mine;
      const label = tag.querySelector('[data-player]');
      const text = seat ? (seat.present ? seat.name : '…') : mine ? 'Egill' : 'Laus';
      tag.setAttribute('aria-pressed', String(mine));
      tag.disabled = Boolean(seat);
      tag.hidden = role === 'b' && s.lanes === 2;
      tag.classList.toggle('away', Boolean(seat && !seat.present));
      if (label.textContent === text) continue;
      label.textContent = text;
      if (!reduced && (mine || seat)) label.animate([{ scale: '.74' }, { scale: '1.12' }, { scale: '1' }], 300);
    }
  }
  /** The cards fly in one by one; a bell, higher and higher, as each lands. */
  function cardsIn() {
    songs.forEach((song, i) => chimeLater((0.38 + i * 0.09) * 1000, () => chimes?.sparkle(660 * LANDING[i % LANDING.length])));
  }

  // A tap on the picture previews the song. Only Já starts the round.
  function askToPlay() {
    const { step, song } = menu.state();
    if (step !== 'lag' || start.hidden || prompt.open) return;
    const entry = songs.find(each => each.id === song);
    if (!entry) return;
    songName.textContent = entry.name;
    prompt.style.setProperty('--hue', entry.hue ?? '#6793d0');
    cover.hidden = !entry.card;
    if (entry.card) cover.src = asset(`sloedla/valmynd/${entry.card}`);
    prompt.showModal();
  }
  cover.addEventListener('error', () => { cover.hidden = true; });
  // Escape cancels the dialog in the browser, without asking to leave the minigame in the book.
  prompt.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  });
  $('[data-decline]').addEventListener('click', () => prompt.close());
  play.addEventListener('click', () => { if (prompt.open) go(); });

  /** Já (or, `again`, "Spilum aftur"): start once, when the page is ready to play. */
  function go({ again = false } = {}) {
    if (play.disabled) return;
    if (again && !menu.ready()) return otherSong();
    const cues = again ? menu.again() : menu.go();
    if (!cues) return;
    if (prompt.open) prompt.close();
    run(cues);
    newBest = null;
    onPlay(menu.play(), { again });
  }

  function stageChoice() {
    const s = menu.state();
    // Start with everyone dancing, even if a grown-up last played with just two dinosaurs.
    if (s.step !== 'hver') return s;
    const { panel } = menu.setup();
    if (panel === 'home' || panel === 'level') return { level: 'barn', lanes: 3 };
    return panel === 'lanes' ? { level: s.level, lanes: 3 } : s;
  }
  function showSetup(cues) {
    run(cues);
    chimes?.sparkle(880);
    stage?.setChoice(stageChoice());
    render();
    (ask.hidden ? title : ask).focus({ preventScroll: true });
  }
  function toSongs(announcement = null) {
    const cues = menu.toSongs();
    if (!cues) return; // wait for both the host and a friend
    stage?.setChoice(menu.state());
    save(menu.state());
    render();
    // Give DJ Flugeðla time to announce the two or three friends, unless a song is already being previewed.
    if (announcement) run(announcement);
    if (announcement && talkUntil > clock) chimeLater((talkUntil - clock) * 1000 + 120, () => run(cues, 'hvadalag'));
    else run(cues, 'hvadalag');
    cardsIn();
  }
  function openBand() {
    if (load) endLoading();
    end.hidden = true;
    start.hidden = false;
    showSetup(menu.together());
    onTogether();
  }
  $('[data-solo]').addEventListener('click', () => showSetup(menu.mode(false)));
  $('[data-together]').addEventListener('click', () => showSetup(menu.mode(true)));
  for (const button of all('#start [data-option]')) {
    button.addEventListener('click', () => {
      const [name, value] = button.dataset.option.split('=');
      const cues = menu.choose(name, value);
      if (name === 'brautir' && !menu.setup().withFriends) return toSongs(cues);
      save(menu.state());
      if (name === 'brautir') openBand();
      else showSetup(cues);
    });
  }
  setupBack.addEventListener('click', () => {
    showSetup(menu.previous());
    if (band.together && !menu.state().together) onAlone();
  });
  toSongsButton.addEventListener('click', () => toSongs());
  for (const [role, tag] of Object.entries(tags)) {
    tag.addEventListener('click', () => {
      if (!band.together || tag.disabled) return;
      chimes?.instrument(role);
      onMine(role);
    });
  }
  // The cast above the cards still responds to taps.
  stageRoot?.addEventListener('pointerdown', event => {
    if (screenName !== 'hver' || !stage || start.hidden) return;
    if (event.target?.closest?.('button, .sl-saman, .sl-dj')) return;
    const box = castBox.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return;
    const feet = stage.feet().filter(foot => !foot.out);
    const x = (event.clientX - box.left) * win.innerWidth / box.width;
    const y = (event.clientY - box.top) * win.innerHeight / box.height;
    const role = nearestFriend(feet, x, y, { reach: win.innerWidth * .12 });
    if (!role) return;
    if (band.together && menu.setup().panel === 'friends') tags[role]?.click();
    else onTry(role);
  });
  // Ask on every tap, even when the preview of this song is already playing.
  cards.addEventListener('click', event => {
    const card = event.target.closest('[data-song]');
    if (!card || prompt.open || menu.state().step !== 'lag') return;
    card.focus({ preventScroll: true }); // return here after Nei, including on touch screens
    clearChimes();
    run(menu.pick(card.dataset.song), 'lag-' + card.dataset.song);
    save(menu.state());
    render();
    chimes?.sparkle(990);
    card.classList.remove('just');
    void card.offsetWidth; // start the pop again
    card.classList.add('just');
    if (sparks && sparkCanvas) {
      const a = card.getBoundingClientRect(), b = sparkCanvas.getBoundingClientRect();
      sparks.burst(a.left + a.width / 2 - b.left, a.top + a.height * 0.4 - b.top, card.style.getPropertyValue('--hue'));
    }
    askToPlay();
  });
  $('[data-back]')?.addEventListener('click', () => {
    const cues = menu.back();
    save(menu.state());
    showSetup(cues);
  });
  $('[data-again]')?.addEventListener('click', () => go({ again: true }));
  // "Annað lag" shows a little fan of the songs' pictures
  const fan = $('[data-fan]');
  if (fan) {
    for (const song of songs) {
      if (!song.card) continue;
      const img = root.createElement?.('img') ?? new Image();
      img.alt = '';
      img.src = asset(`sloedla/valmynd/${song.card}`);
      fan.append(img);
    }
  }
  async function otherSong() {
    if (end.hidden) return;
    end.hidden = true;
    const invite = await onOther();
    if (invite === null) return; // page closed during the first multiplayer invitation
    if (invite || !menu.ready()) return openBand();
    start.hidden = false;
    const cues = menu.other();
    render();
    if (menu.state().together) onTogether();
    run(cues, 'hvadalag');
    cardsIn();
  }
  $('[data-other]')?.addEventListener('click', otherSong);
  // Queue the band on the audio clock. Browsers blocking autoplay start it on the first gesture.
  function playTheme() {
    if (!menu.state().heard && menu.state().step === 'lag') return; // direct playback / replay
    brot?.play('svid');
  }
  function unlock(event) {
    onUnlock();
    const greeting = menu.unlock();
    // The first mode tap has its own spoken response. Avoid playing the same question twice.
    if (!event.target?.closest?.('.sl-tile')) run(greeting);
    root.removeEventListener('pointerdown', unlock, true);
    root.removeEventListener('keydown', unlock, true);
  }
  root.addEventListener('pointerdown', unlock, true);
  root.addEventListener('keydown', unlock, true);
  if (menu.state().step === 'hver') playTheme();

  if (bubble) bubble.textContent = line(menu.state().step === 'lag' ? 'hvadalag' : 'hverspilar');
  render();
  screen(screenName);

  return {
    openBand,
    /** The stage to draw the cast on (stage.js, or stage-flat.js in its place); it takes the current choice, with no reactions. */
    pick(role) { stage?.pick(role); scheduleFrame(); },
    useStage(next) {
      stage = next;
      stage?.setChoice(stageChoice());
      stage?.resize();
      scheduleFrame();
    },
    screen,
    /**
     * The wait while `song` (a SONGS_V2 entry) loads, as a show: the stage moves down and closer, its picture on a disc, a gold
     * ring that fills as the page says (progress(share), 0..1 of its parts in), never faster than RING_MIN; then "Byrjum!" once
     * the DJ has finished his line, and a flash. `again` ("Spilum aftur"): the ring full at once, no name. `finished` resolves
     * when the round should begin.
     */
    showLoading(song, { again = false } = {}) {
      start.hidden = true;
      end.hidden = true;
      if (loadingBox) loadingBox.hidden = false;
      if (disc) {
        disc.classList.remove('done');
        disc.style.setProperty('--hue', song.hue ?? '#ffd24a');
        disc.style.setProperty('--y', `${discY()}px`);
        disc.style.setProperty('--d', `${discD()}px`);
        disc.style.setProperty('--p', again ? '1' : '0');
      }
      if (discImg) discImg.src = song.card ? asset(`sloedla/valmynd/${song.card}`) : '';
      stageRoot?.toggleAttribute('data-again', again); // "Spilum aftur": only the disc and "Byrjum!", the DJ quiet and away
      screen('hlada');
      const below = () => discY() + discD() / 2 + Math.min(54, win.innerHeight * .065);
      setWords(again ? [] : [
        { text: song.name, style: 'cream', y: below, size: () => Math.min(win.innerWidth * .1, win.innerHeight * .078, 60) },
        song.by && { text: song.by, style: 'cream', y: () => below() + Math.min(54, win.innerHeight * .077), size: () => Math.min(win.innerWidth * .06, win.innerHeight * .042, 30), wave: 0.03 },
      ]);
      let resolve;
      const finished = new Promise(r => { resolve = r; });
      load = { song, again, at: clock, dt: 0, real: again ? 1 : 0, shown: again ? 1 : 0, ticks: again ? 10 : 0, cheered: false, byrjum: 0, flashed: 0, resolve };
      const show = load;
      return {
        /** The share of the song's parts in so far (0..1); the ring follows it, never ahead. */
        progress(share) {
          show.real = Math.max(show.real, Math.min(1, Math.max(0, share)));
        },
        finished,
      };
    },
    showStart() {
      end.hidden = true;
      start.hidden = false;
      render();
    },
    /**
     * The round ended: its words (or a band's lines, `result.players`), and the two buttons; `rose` says the song's best stars
     * rose.
     */
    showEnd(result, rose = false) {
      clearChimes();
      newBest = rose ? menu.state().song : null;
      end.hidden = false;
      screen('lok');
      showLines(result?.players);
      render();
      endFrom = 0;
      if (!endRaf) endRaf = win.requestAnimationFrame(drawEnd);
      // two bells as the buttons come up (after the lines)
      const after = endLines * LINE_GAP * 1000;
      chimeLater(650 + after, () => chimes?.sparkle(880));
      chimeLater(750 + after, () => chimes?.sparkle(1175));
    },
    /**
     * "Spilum saman" as the page has it: `together`, Egill's dinosaur (`mine`) and the room's `seats`. A newly picked dinosaur
     * of Egill's jumps; the question gives way to the title once he has one.
     */
    setBand({ together, mine, seats = [] }) {
      const before = band;
      band = { together: Boolean(together), mine: mine ?? null, seats };
      if (band.mine && band.mine !== before.mine) {
        stage?.pick(band.mine);
        scheduleFrame();
      }
      // A phone may leave while we are previewing a song, even with the Já/Nei dialog open.
      // Keep the room, the QR code and the selected song. Rejoining never starts a round by itself.
      if (together && menu.state().step === 'lag' && !menu.ready()) {
        if (prompt.open) prompt.close();
        showSetup(menu.back());
        return;
      }
      renderSetup(menu.state());
    },
    /** A guest took `role`'s dinosaur: the DJ welcomes her, the dinosaur jumps, a bell and sparks at her name tag. */
    welcome(role) {
      run(menu.joined());
      stage?.pick(role);
      chimes?.sparkle(1175);
      const tag = tags[role];
      if (sparks && sparkCanvas && tag && !tag.hidden && !tagsBox.hidden && screenName === 'hver') {
        const a = tag.getBoundingClientRect(), b = sparkCanvas.getBoundingClientRect();
        sparks.burst(a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top, '#ffd24a');
      }
    },
    askToPlay,
    playReplay: () => go(),
    /** Keyboard defaults follow the saved level and number of dinosaurs. */
    enter() {
      if (!end.hidden) return go({ again: true });
      if (start.hidden) return;
      const { step, level, lanes } = menu.state();
      if (step === 'lag') return cards.querySelector('[aria-pressed=true]')?.click();
      if (step !== 'hver') return;
      const target = {
        home: '[data-solo]', level: `[data-option="stig=${level}"]`, lanes: `[data-option="brautir=${lanes}"]`,
        friends: band.mine ? '[data-to-songs]' : '[data-tag]:not([hidden]):not(:disabled)',
      }[menu.setup().panel];
      $(target)?.click();
    },
    stop() {
      if (prompt.open) prompt.close();
      if (raf) win.cancelAnimationFrame?.(raf);
      raf = 0;
      if (endRaf) win.cancelAnimationFrame?.(endRaf);
      endRaf = 0;
      win.clearTimeout?.(talkTimer);
      clearChimes();
    },
  };
}
