// Spoken in the story, before the child decides whether to leave it for a game.
const speech = {
  "bod_mosi": "Sjáðu teningana mína, Egill! Viltu kasta með mér?",
  "bod_kambedla": "Ég kann spil sem heitir Eitt! Finndu sama lit eða sömu tölu.",
  "bod_uggedla": "Nú erum við komin í land, Egill! Viltu veiða pör með mér í spilinu mínu, Veiddu?",
  "bod_thorsedla": "Í spilinu mínu, Háls og hali, klifrum við upp hálsana og rennum okkur niður halana! Viltu prófa, Egill?",
  "bod_flugedla": "Manstu eftir öllum dýrunum sem við sáum á fluginu? Þau eru í minnisspilinu mínu!",
  "bod_sloedla": "Veistu hvað, Egill? Nú getum við alltaf spilað saman, líka þegar þú ert kominn heim!",
  "bod_sloedla_song": "Í bókinni er tónlistarleikurinn minn. Þú getur líka búið til lag í tjörninni! Viltu prófa?"
};
const games = {
  'yatzy-junior': { friend: 'mosi', distance: 4.8 },
  eitt: { friend: 'kambedla', question: 'k1_kambedla_play', distance: 6.8 },
  // She has reached the bank facing away from the wide shot. Cut across
  // the lake to Egill's side instead of pushing through her sail.
  veiddu: { friend: 'uggedla', offset: [6.5, .45, 5.2], aimY: -.82 },
  // Stay at the promise and Slóeðla's last note. They already have a portrait.
  hals: { friend: 'thorsedla' },
  minnisspil: { friend: 'flugedla', question: 'k4_flugedla_play', distance: 8.2 },
  sloedla: { friend: 'sloedla' },
};

function* closeUp(s, c, { friend, distance, offset, aimY = 0 }) {
  const rig = c.world.director?.rig;
  if (!rig || s.journal.isOpen) return null;
  c.egill.lookAt(friend + '.head', { weight: .8, maxAngle: 70, maxPitch: 48 });
  c[friend].lookAt('egill.head', { weight: .72, maxAngle: 58, maxPitch: 36 });
  if (!distance && !offset) return null;
  const previous = { position: rig.position.toArray(), target: rig.target.toArray(), fov: rig.fov };
  const head = c[friend].raw.headPosition(rig.target.clone());
  const position = rig.position.clone().sub(head);
  if (offset) position.fromArray(offset);
  else position.setLength(Math.min(distance, position.length()));
  position.add(head);
  head.y += aimY;
  // A cut takes us across the lake or down from the star. Let the lens
  // settle while the friend speaks, well before any button is available.
  const shot = { label: 'invite_' + friend, position: position.toArray(), target: head.toArray(), fov: 38 };
  yield s.camera.cut(c.reduced ? shot : { ...shot, fov: 43 }, { check: false });
  if (!c.reduced) s.camera.move(shot, { duration: 2.45, ease: 'smooth' });
  return previous;
}

export function* inviteGame(s, c, id, { flourish, onChoice } = {}) {
  const ui = c.world.gameInvite;
  const game = games[id];
  const { friend, question } = game;
  // A film, deterministic capture or headless reader cannot answer a modal.
  if (!ui || s.seeking) {
    if (question) yield s.say(friend, question);
    return;
  }
  const inBook = s.journal.isOpen;
  let card;
  // Keep the chapters' optional hints quiet until the decision has been made.
  c.saying = (c.saying ?? 0) + 1;
  s.journal.lockTutorial('none');
  try {
    if (c.lines?.queue?.speaking) yield s.until(() => !c.lines.queue.speaking);
    const wide = yield* closeUp(s, c, game);
    const line = (speaker, audio) => s.say(speaker, { text: speech[audio], audio });
    yield line(friend, 'bod_' + friend);
    if (question) yield s.say(friend, question);
    if (id === 'sloedla') {
      yield line(friend, 'bod_sloedla_song');
      yield* flourish();
    }
    if (!inBook && !c.reduced) c[friend]?.raw?.nod?.();
    card = ui.open(id, { reduced: c.reduced });
    s.sfx('starBell', { frequency: 659.25, level: .64 });
    yield s.wait(c.reduced ? .85 : 1.63);
    s.sfx('starBell', { frequency: 987.77, level: .54 });
    card.reveal();
    // Both the lights and the short spoken hint use the scene clock. Leaving
    // the question (even halfway through a word) cancels the voice as well.
    const waiting = () => card.choice === null && !s.seeking;
    const start = s.time;
    yield s.until(() => !waiting() || s.time - start >= 5);
    if (waiting() && !card.touched && !s.journal.storyComplete) {
      const music = id === 'sloedla';
      const help = s.say(music ? friend : 'mosi', music
        ? { text: 'Viltu syngja með mér, búa til lag í tjörninni eða halda áfram?', audio: 'book_val_tjorn' }
        : { text: 'Hér spilum við. Hér höldum við áfram.', audio: 'book_mosi_leikval' },
        { listen: false, caption: false, hold: 0 });
      try {
        yield s.until(() => {
          if (!waiting() || card.touched || help.done) return true;
          const elapsed = s.time - start - 5;
          card.hint?.(elapsed < 1.7 ? 'play' : music && elapsed < 3.45 ? 'pond' : 'next');
          return false;
        });
      } finally {
        help.cancel();
        card.hint?.(null);
      }
    }
    if (waiting()) yield s.until(() => !waiting());
    const choice = card.choice;
    card.close();
    card = null;
    if (choice && !s.seeking) onChoice?.(choice);
    if (choice && choice !== 'continue' && !s.seeking) {
      if (!inBook) s.journal.open('games');
      const sample = choice === 'eitt' || choice === 'veiddu';
      const lesson = sample ? { tutorial: true, story: true } : { tutorial: true };
      yield s.journal.playGame(choice, s.journal.storyComplete ? undefined : lesson);
      // The first and fourth chapters end on the games spread.
      if (!inBook && id !== 'eitt' && id !== 'minnisspil') {
        s.journal.close();
        yield s.wait(.36);
      }
    }
    if (wide && !s.journal.isOpen) yield s.camera.cut(wide, { check: false });
  } finally {
    card?.close();
    c.saying--;
    s.journal.lockTutorial(null);
  }
}
