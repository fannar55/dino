// The 122 s game mix of Froskadjamm. The lead includes the little frog's replies
// and the low solo. Egill and the recorded DJ stay on the backing even on a miss.
import chart from './froskadjamm.chart.js';

export default {
  version: 2,
  id: 'froskadjamm',
  name: 'Froskadjamm',
  tempo: { bpm: 112, offset: 0.027 },
  key: { root: 'C', scale: 'major' },
  gain: 0.8,
  sections: [
    { name: 'inngangur', bars: 4, fixed: true },
    { name: 'vers', bars: 8 },
    { name: 'vidlag', bars: 8 },
    { name: 'svar', bars: 4 },
    { name: 'vers', bars: 8 },
    { name: 'kvakk', bars: 4 },
    { name: 'solo', bars: 4 },
    { name: 'vidlag', bars: 8 },
    { name: 'hopp', bars: 4 },
    { name: 'utgangur', bars: 4 },
    { name: 'endir', bars: 1, fixed: true },
  ],
  instruments: {},
  layers: [
    { id: 'songur', owner: 'a', stem: 'vocals.mp3', voice: true },
    { id: 'bassi', owner: 'b', stem: 'bass.mp3', accent: 5 },
    { id: 'trommur', owner: 'c', stem: 'drums.mp3', accent: 2.5 },
    { id: 'lagid', owner: null, stem: 'lagid.mp3' },
  ],
  chart,
};
