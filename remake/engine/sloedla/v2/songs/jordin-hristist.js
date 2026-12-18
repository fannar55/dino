// The spoken bookends, DJ and frog are on the backing. In the drum break
// Þórseðla and Kambeðla trade footfalls and Slóeðla plays the clap.
import chart from './jordin-hristist.chart.js';

export default {
  version: 2,
  id: 'jordin-hristist',
  name: 'Jörðin hristist!',
  tempo: { bpm: 104, offset: 0.025 },
  key: { root: 'D', scale: 'minor' },
  gain: 0.9,
  sections: [
    { name: 'inngangur', bars: 4, fixed: true },
    { name: 'vers', bars: 8 },
    { name: 'vidlag', bars: 8 },
    { name: 'klapp', bars: 4 },
    { name: 'froskur', bars: 8 },
    { name: 'solo', bars: 8, fixed: true },
    { name: 'vidlag', bars: 8 },
    { name: 'utgangur', bars: 1, fixed: true },
    { name: 'endir', bars: 3, fixed: true },
  ],
  instruments: {},
  layers: [
    { id: 'songur', owner: 'a', stem: 'vocals.mp3', voice: true },
    { id: 'bassi', owner: 'b', stem: 'bass.mp3', accent: 2.2 },
    { id: 'trommur', owner: 'c', stem: 'drums.mp3', accent: 1.3 },
    { id: 'lagid', owner: null, stem: 'lagid.mp3' },
  ],
  chart,
};
