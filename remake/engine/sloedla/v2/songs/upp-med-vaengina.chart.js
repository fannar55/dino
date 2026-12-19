// Quarter notes in the 148 BPM recording. The bass moves onto the offbeat
// at take-off. Keep each "Upp!" on Slóeðla's button, even with two lanes.
const layers = { a: 'songur', b: 'bassi', c: 'trommur' };
const barn = [], extra = [];
function phrase(start, chart, notes) {
  for (const [owner, beats] of Object.entries(notes)) {
    for (const beat of beats) chart.push({ beat: start + beat, owner, layer: layers[owner], dur: 1 });
  }
}

// One last wingbeat, then the rising chimes under the DJ.
phrase(0, barn, { c: [7], a: [12] });
phrase(0, extra, { a: [13, 14, 15], c: [15.5] });
phrase(16, barn, { a: [0.5, 4.5, 8.5, 12, 17, 20, 25, 29], b: [2.5, 6.5, 14, 22] });
phrase(16, extra, {
  a: [1.5, 3.5, 5, 7, 9.5, 11, 13, 15, 17.5, 19, 21, 23, 26, 27.5, 28, 30],
  b: [0, 5.5, 8, 10, 12.5, 16, 18, 19.5, 24, 27, 31],
  c: [24.5, 26.5],
});
// Wingbeats turn into a countdown. Leave silence for the DJ's "Nú!".
phrase(48, barn, { c: [0, 4], a: [8, 10], b: [12] });
phrase(48, extra, { c: [2, 6, 9, 11, 13, 13.5, 14], b: [1, 3, 5, 7] });

for (const start of [64, 176, 240]) {
  // Two spaced taps for children, three quick ones for grown-ups.
  for (const call of [start, start + 16]) {
    phrase(call, barn, { a: [0, 2], c: [4], b: [6.5] });
    phrase(call, extra, { a: [1, 3, 5.5], b: [3.5], c: [5, 7] });
  }
  phrase(start, barn, { a: [9, 25, 28], b: [11.5], c: [14, 30] });
  phrase(start, extra, {
    a: [8, 10.5, 12, 24, 26, 27.5], b: [9.5, 13.5, 24.5, 26.5, 29.5, 30.5],
    c: [10, 13, 15, 27, 29, 31],
  });
}

// Drums dive low, bass answers. Let the instruments fall away for "Er þetta maur?"
phrase(96, barn, { c: [0, 5, 10], b: [2.5, 7.5], a: [14] });
phrase(96, extra, { c: [1, 3, 4, 7, 8, 11, 13, 15], b: [1.5, 5.5, 9.5, 12.5] });
phrase(112, barn, { c: [0, 6, 12, 16, 22], a: [3, 10, 14, 18, 20, 26, 28] });
phrase(112, extra, {
  c: [1, 2, 4, 7, 8, 11, 13, 15, 17, 21, 23, 24, 27],
  a: [3.5, 5, 9.5, 10.5, 14.5, 16.5, 19, 21.5, 26.5],
});
// A quiet answer from Mosi, played on the arpeggio. The beat returns at 156.
phrase(144, barn, { b: [4], a: [8], c: [12] });
phrase(144, extra, { b: [6, 10, 13.5], a: [5, 7, 9], c: [13, 14, 15] });
phrase(160, barn, { c: [0, 5, 10], b: [2.5, 7.5, 13.5] });
phrase(160, extra, { c: [1, 3, 4, 7, 8, 9, 11, 12], b: [1.5, 5.5, 9.5, 12.5, 14.5] });

// Floating above the clouds, the original tune returns on the synth.
phrase(208, barn, { c: [0, 14], a: [2, 10, 12], b: [8] });
phrase(208, extra, { c: [3], a: [1, 4, 6, 9, 11, 13, 15], b: [7] });
phrase(224, barn, { a: [0, 4, 8], b: [2, 6], c: [10, 12] });
phrase(224, extra, { a: [1.5, 3, 5.5, 7, 9], b: [0.5, 4.5, 8.5, 11.5], c: [1, 5, 9.5, 11] });
phrase(272, barn, { c: [0, 5], b: [2.5, 7.5], a: [10] });
phrase(272, extra, { c: [1, 3, 4, 7, 9, 11], b: [1.5, 5.5, 8.5], a: [9.5] });
phrase(284, barn, { c: [0], a: [2] });
phrase(284, extra, { c: [1], b: [1.5] });

const inTime = (a, b) => a.beat - b.beat;
export default { barn: barn.sort(inTime), fullordinn: [...barn, ...extra].sort(inTime) };
