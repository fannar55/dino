// Slóeðla sings and takes the synth lead above the clouds. The three
// speaking parts stay on the backing even when the band falls asleep.
import chart from './upp-med-vaengina.chart.js';

export default {
  version: 2,
  id: 'upp-med-vaengina',
  name: 'Upp með vængina!',
  tempo: { bpm: 148, offset: 0.02 },
  key: { root: 'D', scale: 'major' },
  gain: 0.86,
  sections: [
    { name: 'inngangur', bars: 4, fixed: true },
    { name: 'vers', bars: 8 },
    { name: 'flugtak', bars: 4, fixed: true },
    { name: 'vidlag', bars: 8 },
    { name: 'dyfa', bars: 4 },
    { name: 'maur', bars: 8 },
    { name: 'mosi', bars: 4, fixed: true },
    { name: 'kall', bars: 4 },
    { name: 'vidlag', bars: 8 },
    { name: 'sky', bars: 4 },
    { name: 'flug', bars: 4 },
    { name: 'vidlag', bars: 8 },
    { name: 'utgangur', bars: 3 },
    { name: 'endir', bars: 3, fixed: true },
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
