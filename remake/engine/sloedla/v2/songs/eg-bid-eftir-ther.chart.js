// Quarter notes at 84 BPM. Keep the steps and the answering bells
// playable even when the bass is on automatic in the two-lane game.
const layers = { a: 'songur', b: 'bassi', c: 'trommur' };
const barn = [], extra = [];
function phrase(start, chart, notes) {
  for (const [owner, beats] of Object.entries(notes)) {
    for (const beat of beats) chart.push({ beat: start + beat, owner, layer: layers[owner], dur: 1 });
  }
}

phrase(0, barn, { b: [4] });
for (const start of [8, 80]) {
  phrase(start, barn, { c: [0, 4], a: [2, 6] });
  phrase(start, extra, { a: [1, 5], c: [2.5, 3, 6.5] });
}

// Step in the puddle on 28, then let Egill laugh.
phrase(16, barn, {
  c: [0, 8, 16, 22, 28], a: [2, 5, 10, 18, 24.5, 30], b: [12, 20],
});
phrase(16, extra, {
  a: [0.5, 1.5, 3, 4.5, 5.5, 8.5, 9.5, 13.5, 17, 18.5, 19.5, 21, 22.5, 25.5, 27.5, 29],
  b: [4, 17.5, 24], c: [2.5, 6, 7, 11, 19, 23, 26, 31],
});

// One large step and three small ones. The child plays the first
// tap of each answer. The second chorus starts with a longer pickup.
for (const start of [65, 154]) {
  phrase(start, barn, { c: [0, 2] });
  phrase(start, extra, { a: [1], c: [2.5, 3] });
}
phrase(48, barn, {
  b: [0, 8, 14, 24, 28], a: [2, 6, 10, 21.5, 26, 30], c: [4, 12],
});
phrase(48, extra, {
  a: [2.5, 3.5, 5, 7.5, 9.5, 11, 12.5, 14.5, 15.5, 22, 22.5, 23.5, 25.5, 27, 29.5, 31],
  b: [11.5, 16], c: [1.5, 7, 9, 10.5, 13, 15, 23, 25, 26.5, 29],
});

// A glimmer under the leaf, then a soft piano under the conversation.
phrase(88, barn, {
  c: [0, 6, 12, 20, 26], b: [4, 8, 16, 24, 28], a: [2, 10, 14, 18, 22, 30],
});
phrase(88, extra, {
  a: [1, 3.5, 5.5, 7.5, 9.5, 11.5, 13.5, 15, 15.5, 17, 19, 21.5, 23.5, 25, 27.5, 29, 30.5],
  b: [11, 19.5], c: [3, 5, 7, 10.5, 13, 18.5, 21, 23, 26.5],
});
phrase(120, barn, { a: [0, 6, 12, 14], b: [2, 10] });
phrase(120, extra, { a: [2.5, 12.5, 13, 14.5, 15], b: [4, 8] });

phrase(136, barn, {
  c: [2, 6, 12, 26], b: [8, 14, 22, 28], a: [4, 10, 16, 24, 30],
});
phrase(136, extra, {
  a: [1.5, 3, 4.5, 5.5, 6.5, 7.5, 9.5, 11.5, 13.5, 15, 17, 22.5, 23, 23.5, 25, 27.5, 29, 31],
  b: [9, 17.5, 26.5], c: [3.5, 5, 7, 8.5, 11, 13, 15.5, 21.5, 25.5],
});
// The low answering notes, then one shared landing at 178.
phrase(168, barn, { b: [0], a: [2, 4, 6, 10] });
phrase(168, extra, { a: [1.5, 3.5, 9, 9.5] });

const inTime = (a, b) => a.beat - b.beat;
export default { barn: barn.sort(inTime), fullordinn: [...barn, ...extra].sort(inTime) };
