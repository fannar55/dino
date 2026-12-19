// Spoken in the story, before the child decides whether to leave it for a game.
const speech = {
  "bod_mosi": "Sjáðu teningana mína, Egill! Viltu kasta með mér?",
  "bod_kambedla": "Ég kann spil sem heitir Eitt! Finndu sama lit eða sömu tölu.",
  "bod_uggedla": "Nú erum við komin í land, Egill! Viltu veiða pör með mér í spilinu mínu, Veiddu?",
  "bod_thorsedla": "Í spilinu mínu, Háls og hali, klifrum við upp hálsana og rennum okkur niður halana! Viltu prófa, Egill?",
  "bod_flugedla": "Manstu eftir öllum dýrunum sem við sáum á fluginu? Þau eru í minnisspilinu mínu!",
  "bod_sloedla": "Veistu hvað, Egill? Nú getum við alltaf spilað saman, líka þegar þú ert kominn heim!",
  "bod_sloedla_song": "Í bókinni er tónlistarleikurinn minn. Þú getur líka búið til lag í tjörninni! Viltu prófa?",
  "bod_bergmal": "Heyrðirðu þetta, Egill? Grameðla býður þér í Bergmálshellinn! Eigum við að kalla með henni?"
};
const games = {
  'yatzy-junior': { friend: 'mosi' },
  eitt: { friend: 'kambedla', question: 'k1_kambedla_play', distance: 6.8 },
  // She has reached the bank facing away from the wide shot. Cut across
  // the lake to Egill's side instead of pushing through her sail.
  veiddu: { friend: 'uggedla', offset: [6.5, .45, 5.2], aimY: -.82 },
  hals: { friend: 'thorsedla', distance: 8.6 },
  minnisspil: { friend: 'flugedla', question: 'k4_flugedla_play', distance: 8.2 },
  sloedla: { friend: 'sloedla' },
  bergmal: { friend: 'gramedla', distance: 9.2 },
};

function* closeUp(s, c, { friend, distance, offset, aimY = 0 }) {
  const rig = c.world.director?.rig;
  if (!rig || (!distance && !offset)) return null;
  const previous = { position: rig.position.toArray(), target: rig.target.toArray(), fov: rig.fov };
  const head = c[friend].raw.headPosition(rig.target.clone());
  const position = rig.position.clone().sub(head);
  if (offset) position.fromArray(offset);
  else position.setLength(Math.min(distance, position.length()));
  position.add(head);
  head.y += aimY;
  const shot = { position: position.toArray(), target: head.toArray(), fov: 40 };
  if (c.reduced || offset) yield s.camera.cut(shot, { check: false });
  else yield s.camera.move(shot, { duration: .84 });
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
    if (id === 'bergmal') {
      yield* flourish();
      yield line('mosi', 'bod_bergmal');
    } else {
      yield line(friend, 'bod_' + friend);
      if (question) yield s.say(friend, question);
      if (id === 'sloedla') {
        yield line(friend, 'bod_sloedla_song');
        yield* flourish();
      }
    }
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
    if (waiting() && !card.touched) {
      const help = s.say('mosi', { text: 'Hér spilum við. Hér höldum við áfram.', audio: 'book_mosi_leikval' },
        { listen: false, caption: false, hold: 0 });
      try {
        yield s.until(() => {
          if (!waiting() || card.touched || help.done) return true;
          card.hint?.(s.time - start < 6.7 ? 'play' : 'next');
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
      yield s.journal.playGame(choice, sample ? { tutorial: true, story: true } : { tutorial: true });
      // The first and fourth chapters end on the games spread.
      if (!inBook && id !== 'eitt' && id !== 'minnisspil') {
        s.journal.close();
        yield s.wait(.36);
      }
    }
    if (wide && !s.journal.isOpen) {
      if (c.reduced || game.offset) yield s.camera.cut(wide, { check: false });
      else yield s.camera.move(wide, { duration: .7 });
    }
  } finally {
    card?.close();
    c.saying--;
    s.journal.lockTutorial(null);
  }
}
