// Ferðin til baka's song as the ride reads it: assets/audio/ferdin/song.json as a module (read it through ferdin-score.js).
// Written by tools/ferdin-song.mjs: do not edit it by hand.
export const SONG = {
  "about": {
    "text": "Risaeðlu-skógur, the owner's own song (made by him with Suno on 2026-12-07, his own lyrics), as the ride back plays it: unchanged, only its level set in the player (`level`, to the festival song's -16 LUFS). `bars` are the seconds of its bar lines, measured one by one by tools/ferdin-song.mjs --measure (`fit.medianMs`: the median distance of a line from the nearest onset; `phase`: which beat is beat 1). `sections` are the sung spans of qa/remake/ferdin/lag/kaflar.json with the bar line before each; `line` the nine shown chorus lines \"Egill fer í gegnum skóginn\", the start of each of their five words and when the last one ends; `held` the long \"skóginn\" of the last chorus (not a shown line). Read it through chapters/ferdin-score.js.",
    "fit": {
      "medianMs": 8.91,
      "onsets": "analyze.mjs onsets() of the mono mix"
    },
    "phase": {
      "pick": 0,
      "byEar": false,
      "lowScores": [3.198, 2.99, 1.918, 2.73],
      "landmarksOnBar": [10, 4, 0, 1],
      "landmarks": 15
    }
  },
  "name": "Risaeðlu-skógur",
  "src": "risaedlu-skogur.mp3",
  "md5": "b5fa95652092089f9c353bc225b5963e",
  "seconds": 205.84,
  "bpm": 134.923,
  "beatsPerBar": 4,
  "keyName": {
    "root": "D",
    "mode": "major"
  },
  "loudness": {
    "lufs": -15.5,
    "truePeak": -0.7
  },
  "level": 0.944,
  "bars": [0.162, 1.939, 3.733, 5.521, 7.312, 9.1, 10.888, 12.676, 14.459, 16.242, 18.024, 19.805, 21.582, 23.363, 25.142, 26.92, 28.699, 30.476, 32.253, 34.031, 35.808, 37.587, 39.357, 41.126, 42.885, 44.645, 46.403, 48.162, 49.921, 51.683, 53.448, 55.211, 56.981, 58.75, 60.523, 62.292, 64.063, 65.844, 67.603, 69.36, 71.127, 72.888, 74.646, 76.405, 78.166, 79.917, 81.676, 83.426, 85.183, 86.936, 88.687, 90.438, 92.18, 93.928, 95.668, 97.405, 99.143, 100.869, 102.598, 104.32, 106.029, 107.746, 109.455, 111.168, 112.885, 114.6, 116.307, 118.02, 119.727, 121.434, 123.14, 124.846, 126.552, 128.251, 129.951, 131.65, 133.349, 135.045, 136.746, 138.442, 140.137, 141.832, 143.526, 145.216, 146.907, 148.597, 150.291, 151.979, 153.662, 155.344, 157.033, 158.718, 160.396, 162.081, 163.761, 165.438, 167.122, 168.8, 170.472, 172.145, 173.817, 175.495, 177.171, 178.849, 180.514, 182.188, 183.86, 185.525, 187.192, 188.857, 190.524, 192.189, 193.852, 195.516, 197.178, 198.837, 200.497, 202.157, 203.811, 205.467],
  "sections": [
    {
      "id": "intro",
      "from": 0,
      "to": 14.44,
      "bar": 0
    },
    {
      "id": "verse1a",
      "from": 14.44,
      "to": 26.76,
      "bar": 8
    },
    {
      "id": "verse1b",
      "from": 28.66,
      "to": 41.32,
      "bar": 16
    },
    {
      "id": "pre1",
      "from": 43.34,
      "to": 56.96,
      "bar": 24
    },
    {
      "id": "chorus1",
      "from": 57.04,
      "to": 82.08,
      "bar": 32
    },
    {
      "id": "verse2",
      "from": 84.74,
      "to": 99.06,
      "bar": 47
    },
    {
      "id": "pre2",
      "from": 99.12,
      "to": 109.22,
      "bar": 56
    },
    {
      "id": "chorus2",
      "from": 113.4,
      "to": 137.24,
      "bar": 64
    },
    {
      "id": "bridge",
      "from": 137.3,
      "to": 164.1,
      "bar": 78
    },
    {
      "id": "chorus3",
      "from": 164.18,
      "to": 190.9,
      "bar": 94
    },
    {
      "id": "outro",
      "from": 190.9,
      "to": 205.84,
      "bar": 110
    }
  ],
  "line": {
    "sung": [
      [57.04, 57.84, 58.14, 58.32, 58.68],
      [64.14, 64.92, 65.22, 65.38, 65.8],
      [74.7, 75.52, 75.84, 75.98, 76.36],
      [113.4, 113.72, 114.14, 114.36, 114.56],
      [119.78, 120.56, 120.86, 120.98, 121.38],
      [130, 130.4, 131.08, 131.2, 131.58],
      [164.18, 164.58, 164.88, 165.02, 165.4],
      [170.54, 171.28, 171.58, 171.74, 172.1],
      [180.58, 181.32, 181.64, 181.94, 182.16]
    ],
    "ends": [59.52, 66.58, 77.26, 115.3, 122.16, 132.46, 166.18, 172.88, 182.98]
  },
  "held": {
    "from": 183.82,
    "to": 189.04
  },
  "liftHead": 88.7,
  "lastNote": 203.807
};
