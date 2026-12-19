// The footsteps are Þórseðla's drums. The two friends' voices, the
// splash and the laugh stay on the backing throughout both edits.
import chart from './eg-bid-eftir-ther.chart.js';

export default {
  version: 2,
  id: 'eg-bid-eftir-ther',
  name: 'Ég bíð eftir þér',
  tempo: { bpm: 84, offset: 0.02 },
  key: { root: 'G', scale: 'major' },
  gain: 0.94,
  sections: [
    { name: 'inngangur', bars: 4, fixed: true },
    { name: 'vers', bars: 8 },
    { name: 'vidlag', bars: 8 },
    { name: 'skref', bars: 2, fixed: true },
    { name: 'lauf', bars: 8 },
    { name: 'ljosfluga', bars: 4, fixed: true },
    { name: 'vidlag', bars: 8 },
    { name: 'endir', bars: 4, fixed: true },
  ],
  instruments: {},
  layers: [
    { id: 'songur', owner: 'a', stem: 'vocals.mp3', voice: true },
    { id: 'bassi', owner: 'b', stem: 'bass.mp3', accent: 2 },
    { id: 'trommur', owner: 'c', stem: 'drums.mp3', accent: 1.15 },
    { id: 'lagid', owner: null, stem: 'lagid.mp3' },
  ],
  chart,
};
