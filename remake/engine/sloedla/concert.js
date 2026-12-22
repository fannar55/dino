import { timelineOf } from './v2/format.js';

// Whole bars, including the original cadence. Indices into the master, not elapsed seconds.
const SHORT = {
  sloedla: [0, 8, 12, 13, 14],
  'stattu-upp': [0, 9, 10, 11],
  froskadjamm: [0, 5, 6, 7, 8, 10],
  'jordin-hristist': [0, 5, 6, 7, 8],
  // Keep the entire ant exchange and the DJ's call straight into the last chorus.
  'upp-med-vaengina': [0, 5, 6, 7, 11, 12, 13],
  'eg-bid-eftir-ther': [0, 5, 6, 7],
};
export const recordId = (id, short) => short ? id + '-stutt' : id;

/** Keep the actual performance separate from a card being previewed. Accept older saves too. */
export function replayChoice(saved, songs) {
  const choice = saved?.played ?? saved;
  if (!choice || !songs.some(entry => entry.id === choice.song) ||
      !['barn', 'fullordinn'].includes(choice.level) || ![2, 3].includes(choice.lanes) ||
      (choice.short !== undefined && typeof choice.short !== 'boolean')) return null;
  return { song: choice.song, lanes: choice.lanes, level: choice.level, short: choice.short === true };
}
export const durationLabel = (entry, short) => {
  const seconds = Math.round(240 * (short ? entry.shortBars : entry.bars) / entry.bpm);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

// Rebuild all timelines from the same edit. Keep the decoded masters intact for replay, phones and switching length.
export function concertSong(master, short = false) {
  if (!short) return master;
  const { beat, sections } = timelineOf(master);
  const order = SHORT[master.id];
  let cursor = 0;
  const cuts = [];
  const chart = { barn: [], fullordinn: [] };
  const program = order.map(i => {
    const { startBeat, bars } = sections[i];
    const end = startBeat + bars * 4;
    const previous = cuts.at(-1);
    if (previous?.endBeat === startBeat) previous.endBeat = end;
    else cuts.push({ start: cursor * beat, from: startBeat * beat, endBeat: end });
    for (const [level, notes] of Object.entries(chart)) {
      for (const n of master.chart[level]) {
        if (n.beat >= startBeat && n.beat < end) notes.push({ ...n, beat: cursor + n.beat - startBeat });
      }
    }
    cursor += bars * 4;
    return master.sections[i];
  });
  const layers = master.layers.map(layer => {
    if (layer.id !== 'ludur') return layer;
    const sections = Object.fromEntries(Object.entries(layer.part.sections)
      .filter(([name]) => program.some(s => s.name === name)));
    return { ...layer, part: { ...layer.part, sections } };
  });
  const song = { ...master, layers, chart, sections: program, concert: true, short };
  const plan = timelineOf(song);
  song.cuts = cuts.map(({start, from}, i) => ({ start, from, until: cuts[i + 1]?.start ?? plan.length }));
  if (master.id === 'eg-bid-eftir-ther') {
    // Egill starts "Hérna er hún!" just before the firefly's downbeat.
    // Move the seam in all four tracks into the rest after the last bell.
    const [opening, ending] = song.cuts;
    opening.until -= beat;
    ending.start -= beat;
    ending.from -= beat;
  }
  if (master.id === 'stattu-upp') {
    // The sung phrase has a one-beat pickup. Both vocal passages breathe at beat 31, before
    // the instrumental edit on beat 32. Let the syllable start in that gap, in time with the original drums.
    const [opening, ending] = song.cuts;
    song.vocalCuts = [
      { ...opening, until: opening.until - beat },
      { ...ending, start: ending.start - beat, from: ending.from - beat },
    ];
  }
  return song;
}

export function sourceTime(cuts, time) {
  const cut = cuts?.find(c => time >= c.start && time < c.until);
  return cut ? cut.from + time - cut.start : time;
}
