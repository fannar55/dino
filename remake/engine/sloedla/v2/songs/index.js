// The songs of the new kind (v2/format.js) in Slóeðla's song game, by id, in the order the lab offers them.
// Each module's default export is a song. A slot whose `file` is not there yet is skipped by the tests. `by`, if there, is a line
// shown under the song title on its card and loading screen. `brot`: the song time (s) of its preview in the
// menu, its chorus (tools/sloedla-brot.mjs makes its brot.mp3 from there). `card`: its picture in assets/sloedla/valmynd/
// (KREDIT.md), `hue`: the card's glow. `bpm`: its tempo, the same as the song's own (the menu dances to its preview without
// loading the song).
export const SONGS_V2 = [
  // chapter 5's song: its preview is her tune's first round (bar 25 of the record)
  { id: 'sloedla', name: 'Lag Slóeðlu', by: 'Lagið sem dýrin fundu', card: 'sloedla.webp', hue: '#6793d0', bpm: 125, brot: 46.08, file: 'sloedla.js', load: () => import('./sloedla.js'), bars: 100, shortBars: 28 },
  { id: 'stattu-upp', name: 'Stattu upp', card: 'stattu-upp.webp', hue: '#ffd76a', bpm: 130, brot: 81.23, file: 'stattu-upp.js', load: () => import('./stattu-upp.js'), bars: 96, shortBars: 32 },
  { id: 'froskadjamm', name: 'Froskadjamm', by: 'Kvakk, kvakk!', card: 'froskadjamm.webp', hue: '#59e5a4', bpm: 112, brot: 23.57, file: 'froskadjamm.js', load: () => import('./froskadjamm.js'), bars: 57, shortBars: 25 },
  { id: 'jordin-hristist', name: 'Jörðin hristist!', by: 'Stapp, stapp, klapp!', card: 'jordin-hristist.webp', hue: '#ff9258', bpm: 104, brot: 29.42, file: 'jordin-hristist.js', load: () => import('./jordin-hristist.js'), bars: 52, shortBars: 24 },
  { id: 'upp-med-vaengina', name: 'Upp með vængina!', by: 'Tökum dýfu!', card: 'upp-med-vaengina.webp', hue: '#74e7ff', bpm: 148, brot: 63 * 60 / 148, file: 'upp-med-vaengina.js', load: () => import('./upp-med-vaengina.js'), bars: 74, shortBars: 34 },
  { id: 'eg-bid-eftir-ther', name: 'Ég bíð eftir þér', by: 'Hlið við hlið', card: 'eg-bid-eftir-ther.webp', hue: '#ffb1ca', bpm: 84, brot: 49 * 60 / 84, file: 'eg-bid-eftir-ther.js', load: () => import('./eg-bid-eftir-ther.js'), bars: 46, shortBars: 20 },
];

/** The v2 song called `id`, or null. */
export async function loadSongV2(id) {
  const entry = SONGS_V2.find(song => song.id === id);
  return entry ? (await entry.load()).default : null;
}
