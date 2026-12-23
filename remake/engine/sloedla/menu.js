// The menu of Slóeðla's song game (the lab page), as logic only: no page, no sound. Step 'hver' has the mode, player, band size
// and (in multiplayer) seat cards. 'lag' has the songs. Each action returns cues for the page to carry out:
//   { say: key }   the DJ says a line (dj.js DJ_LINES: hverspilar, hvadalag, lag-<songId>; step 1's picks barn, fullordinn,
//                  thrjar, tvaer; tilbuin while a song loads)
//   { hush: true } the DJ stops the line he is saying
//   { brot: id }   the song's preview plays (brot.js)
//   { stop: true } the preview stops
// A browser lets sound begin only from a tap: until unlock() (the page calls it at the first tap) nothing is said or played, and
// the greeting is said then, once, if the menu is still on its first step. Steps after the songs: 'hlada' while the chosen song
// loads (go() after "Já", again() after "Spilum aftur"; a second tap starts nothing), 'umferd' once the round has begun.
// "Spilum saman" (together()): guests join from their phones (fjolspil-song.js); Egill picks his dinosaur first (setMine), and
// the band waits for a connected player on a different dinosaur. A guest who takes a dinosaur is welcomed (joined()).
import { rolesOf, SONG_AVATARS } from './lineup.js';

const LEVELS = ['barn', 'fullordinn'];
const ROLES = ['b', 'a', 'c'];

/**
 * The menu over `songs` (entries with an `id`), starting from the address or the saved choices (`level`, `lanes`, `song`).
 * `self` (the address's ?sjalf=, a pretend child) opens on the songs with the song picked, for captures and meters.
 */
export function createMenu({ songs, level = 'barn', lanes = 3, song = null, self = false, seats = () => [] }) {
  const known = id => songs.some(entry => entry.id === id);
  const now = {
    step: self ? 'lag' : 'hver',
    level: LEVELS.includes(level) ? level : 'barn',
    lanes: Number(lanes) === 2 ? 2 : 3,
    song: known(song) ? song : null,
    heard: false,
    together: false, // "Spilum saman": guests may join
    mine: null, // Egill's dinosaur while together ('b' | 'a' | 'c'), null until he picks
  };
  // The intent to play together precedes opening a room. Keep the last setup panel
  // when going to the songs so Til baka always retraces the path, including a return from another song.
  let panel = 'home', withFriends = false;
  let greeted = false;
  let playing = null; // the song whose preview is going round (a tap on its card again starts nothing new)
  let pending = null; // the selected preview still loading or decoding
  const loading = () => now.step === 'hlada';
  const heard = cues => (now.heard ? cues : cues.filter(cue => !('say' in cue) && !('brot' in cue)));

  // Read live seats even after the lobby closes, e.g. for "Spilum aftur" or a long download.
  // Scanning a QR code alone does not grant a seat. The phone must confirm its dinosaur.
  function ready() {
    if (!withFriends) return true;
    const roles = rolesOf(now.lanes);
    if (!now.together || panel !== 'friends' || !roles.includes(now.mine)) return false;
    return seats().some(seat => seat.kind === 'remote' && seat.present &&
      roles.some(role => role !== now.mine && seat.avatar === SONG_AVATARS[role]));
  }

  function alone() {
    panel = 'home';
    withFriends = false;
    now.together = false;
    now.mine = null;
    return [{ hush: true }];
  }

  return {
    state: () => ({ ...now }),
    ready,
    setup: () => ({ panel, withFriends }),
    mode(together) {
      withFriends = together;
      panel = 'level';
      return heard([{ hush: true }, { say: 'hverspilar' }]);
    },
    previous() {
      if (panel === 'friends') panel = 'lanes';
      else if (panel === 'lanes') panel = 'level';
      else return alone();
      return heard([{ hush: true }, ...(panel === 'level' ? [{ say: 'hverspilar' }] : [])]);
    },
    /** The first tap opened the sound: the greeting, once, if the menu is still on its first step. */
    unlock() {
      if (now.heard) return [];
      now.heard = true;
      if (now.step !== 'hver' || greeted) return [];
      greeted = true;
      return [{ say: 'hverspilar' }];
    },
    /** A setting: 'stig' (barn | fullordinn) or 'brautir' (3 | 2); the DJ says it (cutting the greeting if it is the first tap). */
    choose(name, value) {
      let say = null;
      if (name === 'stig' && LEVELS.includes(value)) {
        now.level = value;
        if (panel === 'level') panel = 'lanes';
        say = value;
      }
      if (name === 'brautir') {
        now.lanes = Number(value) === 2 ? 2 : 3;
        say = now.lanes === 2 ? 'tvaer' : 'thrjar';
      }
      return say && now.heard ? [{ hush: true }, { say }] : [];
    },
    toSongs() {
      if (!ready()) return null;
      now.step = 'lag';
      playing = pending = null;
      return heard([{ hush: true }, { say: 'hvadalag' }]);
    },
    pick(id) {
      if (!known(id)) return [];
      if (id === playing || id === pending) return [];
      now.song = id;
      playing = null;
      pending = now.heard ? id : null;
      return heard([{ hush: true }, { stop: true }, { say: `lag-${id}` }, { brot: id }]);
    },
    previewed(id, started) {
      if (pending !== id || started === undefined) return;
      pending = null;
      playing = started ? id : null;
    },
    back() {
      now.step = 'hver';
      playing = pending = null;
      const say = panel === 'home' || panel === 'level' ? [{ say: 'hverspilar' }] : [];
      return heard([{ hush: true }, { stop: true }, ...say]);
    },
    /** "Spilum saman": the DJ asks friends to join. */
    together() {
      now.step = 'hver';
      playing = pending = null;
      panel = 'friends';
      withFriends = true;
      now.together = true;
      return heard([{ hush: true }, { say: 'saman' }]);
    },
    /** Returning to the mode cards releases the host's seat. */
    alone,
    /** Egill's dinosaur while together (null: none). */
    setMine(role) {
      now.mine = ROLES.includes(role) ? role : null;
      return [];
    },
    /** A guest took a dinosaur: the DJ welcomes her (only while together). */
    joined() {
      return now.together ? heard([{ say: 'kom' }]) : [];
    },
    /** What to play ({ song, level, lanes, together, mine }), or null while no song is picked. */
    play() {
      return now.song ? { song: now.song, level: now.level, lanes: now.lanes, together: now.together, mine: now.mine } : null;
    },
    /** "Já": the chosen song loads, the DJ gets everyone ready; null with no song picked or while one loads. */
    go() {
      if (!now.song || loading() || !ready()) return null;
      now.step = 'hlada';
      playing = pending = null;
      return heard([{ hush: true }, { stop: true }, { say: 'tilbuin' }]);
    },
    /** "Spilum aftur": the same song through the short loading, no line; null while one loads. */
    again() {
      if (!now.song || loading() || !ready()) return null;
      now.step = 'hlada';
      playing = pending = null;
      return [{ hush: true }];
    },
    /** The round has begun. */
    begun() {
      now.step = 'umferd';
    },
    /** After a round: another song. */
    other() {
      if (!ready()) return null;
      now.step = 'lag';
      playing = pending = null;
      return heard([{ say: 'hvadalag' }]);
    },
  };
}
