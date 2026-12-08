// Ferðin til baka's song as the ride reads it: assets/audio/ferdin/song.json as a module (read it through ferdin-score.js).
// Written by tools/ferdin-song.mjs: do not edit it by hand.
export const SONG = {
  "about": {
    "text": "Risaeðlu-skógur, the owner's own song (made by him with Suno on 2026-12-07, his own lyrics), as the ride back plays it: unchanged, only its level set in the player (`level`, to the festival song's -16 LUFS). `bars` are the seconds of its bar lines, measured one by one by tools/ferdin-song.mjs --measure (`fit.medianMs`: the median distance of a line from the nearest onset; `phase`: which beat is beat 1). `sections` are the sung spans of qa/remake/ferdin/lag/kaflar.json with the bar line before each; `line` the nine chorus lines \"Egill fer í gegnum skóginn\", the start of each of their five words and when the last one ends; `lyrics` every sung line of the lyric as the screen writes it (as sung; Egill, og and Einn skuggarisi spelled so), a start second for each of its words and the line's end, laid against the word times by tools/ferdin-song.mjs --words (the one source of the words' times: `line` is read from it); `held` the long \"skóginn\" of the last chorus. Read it through chapters/ferdin-score.js.",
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
  "lyrics": [
    {
      "id": "verse1a-1",
      "section": "verse1a",
      "words": ["Egill", "fer", "inn", "í", "skóg"],
      "at": [14.44, 15.32, 16.06, 16.54, 16.8],
      "end": 17.26
    },
    {
      "id": "verse1a-2",
      "section": "verse1a",
      "words": ["með", "sokka", "fulla", "af", "sandi"],
      "at": [17.34, 17.54, 17.98, 19.2, 19.54],
      "end": 20.22
    },
    {
      "id": "verse1a-3",
      "section": "verse1a",
      "words": ["Ég", "held", "á", "korti,", "þú", "á", "steini"],
      "at": [20.94, 21.14, 21.4, 21.54, 21.96, 22.26, 22.38],
      "end": 22.86
    },
    {
      "id": "verse1a-4",
      "section": "verse1a",
      "words": ["og", "hjartað", "slær", "svo", "vandræðalega"],
      "at": [23.6, 23.74, 24.2, 24.66, 24.92],
      "end": 26.76
    },
    {
      "id": "verse1b-1",
      "section": "verse1b",
      "words": ["Milli", "trjánna", "heyrist", "glamur"],
      "at": [28.66, 29.06, 29.56, 30.2],
      "end": 31.04
    },
    {
      "id": "verse1b-2",
      "section": "verse1b",
      "words": ["eins", "og", "eitthvað", "stórt", "sé", "að", "vakna"],
      "at": [31.2, 31.64, 31.84, 32.16, 33.3, 33.64, 33.82],
      "end": 34.44
    },
    {
      "id": "verse1b-3",
      "section": "verse1b",
      "words": ["Við", "hlæjum", "hátt,", "en", "öll", "erum", "við"],
      "at": [35.12, 35.26, 35.78, 36.28, 36.54, 36.96, 37.36],
      "end": 37.96
    },
    {
      "id": "verse1b-4",
      "section": "verse1b",
      "words": ["með", "augun", "víð", "af", "forvitni"],
      "at": [38.68, 38.88, 39.34, 40.02, 40.22],
      "end": 41.32
    },
    {
      "id": "pre1-1",
      "section": "pre1",
      "words": ["Sérðu", "spor", "í", "moldinni?"],
      "at": [43.34, 43.47, 43.61, 43.74],
      "end": 44.16
    },
    {
      "id": "pre1-2",
      "section": "pre1",
      "words": ["Stærri", "en", "okkar", "fætur"],
      "at": [44.38, 44.92, 45.12, 45.5],
      "end": 45.92
    },
    {
      "id": "pre1-3",
      "section": "pre1",
      "words": ["Við", "stöðvumst,", "en", "förum", "samt"],
      "at": [45.94, 46.1, 47.08, 47.26, 47.94],
      "end": 48.7
    },
    {
      "id": "pre1-4",
      "section": "pre1",
      "words": ["því", "leiðin", "kallar", "hærra"],
      "at": [49.68, 49.94, 51.68, 52.5],
      "end": 56.96
    },
    {
      "id": "chorus1-1",
      "section": "chorus1",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [57.04, 57.84, 58.14, 58.32, 58.68],
      "end": 59.52
    },
    {
      "id": "chorus1-2",
      "section": "chorus1",
      "words": ["í", "gegnum", "skóginn", "fullan", "af", "risaeðlum"],
      "at": [59.9, 60.08, 60.48, 61.4, 61.9, 62.1],
      "end": 63.92
    },
    {
      "id": "chorus1-3",
      "section": "chorus1",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [64.14, 64.92, 65.22, 65.38, 65.8],
      "end": 66.58
    },
    {
      "id": "chorus1-4",
      "section": "chorus1",
      "words": ["og", "enginn", "snýr", "við", "núna"],
      "at": [66.98, 67.2, 67.54, 68.26, 68.44],
      "end": 68.88
    },
    {
      "id": "chorus1-5",
      "section": "chorus1",
      "words": ["Við", "hlaupum", "áfram,", "höldum", "fast"],
      "at": [68.94, 69.32, 70.28, 70.7, 71.1],
      "end": 71.48
    },
    {
      "id": "chorus1-6",
      "section": "chorus1",
      "words": ["þegar", "jörðin", "titrar", "undir"],
      "at": [71.52, 72.24, 73.34, 73.82],
      "end": 74.26
    },
    {
      "id": "chorus1-7",
      "section": "chorus1",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [74.7, 75.52, 75.84, 75.98, 76.36],
      "end": 77.26
    },
    {
      "id": "chorus1-8",
      "section": "chorus1",
      "words": ["í", "gegnum", "skóginn", "fullan", "af", "risaeðlum"],
      "at": [77.56, 77.74, 78.14, 80.12, 80.44, 80.82],
      "end": 82.08
    },
    {
      "id": "verse2-1",
      "section": "verse2",
      "words": ["Bak", "við", "runna", "blikar", "auga"],
      "at": [84.74, 84.96, 85.22, 85.6, 86.38],
      "end": 86.52
    },
    {
      "id": "verse2-2",
      "section": "verse2",
      "words": ["og", "greinar", "sveiflast", "hægt"],
      "at": [86.58, 86.72, 87.34, 87.82],
      "end": 88.02
    },
    {
      "id": "verse2-3",
      "section": "verse2",
      "words": ["Einn", "skuggarisi", "lyftir", "haus"],
      "at": [88.06, 88.22, 89.1, 89.54],
      "end": 89.76
    },
    {
      "id": "verse2-4",
      "section": "verse2",
      "words": ["og", "andar", "yfir", "lyngið"],
      "at": [89.82, 90.04, 90.92, 91.3],
      "end": 91.88
    },
    {
      "id": "verse2-5",
      "section": "verse2",
      "words": ["Þú", "hvíslar:", "„Ekki", "hlaupa", "burt“"],
      "at": [91.94, 92.12, 92.66, 93.02, 93.48],
      "end": 93.7
    },
    {
      "id": "verse2-6",
      "section": "verse2",
      "words": ["en", "þú", "ert", "samt", "á", "undan", "mér"],
      "at": [93.74, 93.9, 94.16, 94.34, 94.62, 94.82, 95.22],
      "end": 95.44
    },
    {
      "id": "verse2-7",
      "section": "verse2",
      "words": ["Við", "stígum", "létt", "á", "rætur"],
      "at": [95.58, 95.81, 96.1, 96.36, 96.52],
      "end": 96.96
    },
    {
      "id": "verse2-8",
      "section": "verse2",
      "words": ["og", "lærum", "að", "vera", "djörf"],
      "at": [97.02, 97.16, 97.68, 97.86, 98.26],
      "end": 99.06
    },
    {
      "id": "pre2-1",
      "section": "pre2",
      "words": ["Sérðu", "spor", "í", "moldinni?"],
      "at": [99.12, 99.51, 99.75, 99.98],
      "end": 100.4
    },
    {
      "id": "pre2-2",
      "section": "pre2",
      "words": ["Stærri", "en", "okkar", "fætur"],
      "at": [100.6, 101.14, 101.34, 101.72],
      "end": 102.1
    },
    {
      "id": "pre2-3",
      "section": "pre2",
      "words": ["Við", "stöðvumst,", "en", "förum", "samt"],
      "at": [102.14, 102.34, 103.26, 103.42, 104.08],
      "end": 105.2
    },
    {
      "id": "pre2-4",
      "section": "pre2",
      "words": ["því", "leiðin", "kallar", "hærra"],
      "at": [105.78, 106.88, 107.72, 108.47],
      "end": 109.22
    },
    {
      "id": "chorus2-1",
      "section": "chorus2",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [113.4, 113.72, 114.14, 114.36, 114.56],
      "end": 115.3
    },
    {
      "id": "chorus2-2",
      "section": "chorus2",
      "words": ["í", "gegnum", "skóginn", "fullan", "af", "risaeðlum"],
      "at": [115.7, 115.86, 116.26, 117.14, 117.64, 117.84],
      "end": 119.68
    },
    {
      "id": "chorus2-3",
      "section": "chorus2",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [119.78, 120.56, 120.86, 120.98, 121.38],
      "end": 122.16
    },
    {
      "id": "chorus2-4",
      "section": "chorus2",
      "words": ["og", "enginn", "snýr", "við", "núna"],
      "at": [122.56, 122.76, 123.1, 123.78, 123.96],
      "end": 124.38
    },
    {
      "id": "chorus2-5",
      "section": "chorus2",
      "words": ["Við", "hlaupum", "áfram,", "höldum", "fast"],
      "at": [124.44, 125.24, 125.74, 126.14, 126.56],
      "end": 126.9
    },
    {
      "id": "chorus2-6",
      "section": "chorus2",
      "words": ["þegar", "jörðin", "titrar", "undir"],
      "at": [127.02, 127.6, 128.68, 129.28],
      "end": 129.6
    },
    {
      "id": "chorus2-7",
      "section": "chorus2",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [130, 130.4, 131.08, 131.2, 131.58],
      "end": 132.46
    },
    {
      "id": "chorus2-8",
      "section": "chorus2",
      "words": ["í", "gegnum", "skóginn", "fullan", "af", "risaeðlum"],
      "at": [132.58, 132.68, 133.28, 135.24, 135.74, 135.92],
      "end": 137.24
    },
    {
      "id": "bridge-1",
      "section": "bridge",
      "words": ["Svo", "heyrirðu", "hljóð", "í", "fjarri"],
      "at": [137.3, 137.6, 138.2, 138.96, 139.04],
      "end": 139.68
    },
    {
      "id": "bridge-2",
      "section": "bridge",
      "words": ["eins", "og", "tromma", "í", "djúpum", "bergi"],
      "at": [140.58, 140.82, 140.98, 141.44, 141.62, 142.48],
      "end": 143.06
    },
    {
      "id": "bridge-3",
      "section": "bridge",
      "words": ["En", "það", "er", "bara", "hjartað", "mitt"],
      "at": [143.16, 143.56, 144, 144.38, 145.16, 145.88],
      "end": 146.3
    },
    {
      "id": "bridge-4",
      "section": "bridge",
      "words": ["sem", "lærði", "loks", "að", "syngja"],
      "at": [146.68, 146.88, 147.78, 148.2, 148.6],
      "end": 149.82
    },
    {
      "id": "bridge-5",
      "section": "bridge",
      "words": ["Og", "ef", "hún", "kemur", "nær", "í", "nótt"],
      "at": [150.12, 150.34, 150.52, 150.72, 151.14, 151.4, 151.58],
      "end": 151.96
    },
    {
      "id": "bridge-6",
      "section": "bridge",
      "words": ["segjum", "við:", "„Komdu", "bara“"],
      "at": [153.44, 154.1, 154.48, 155.18],
      "end": 155.58
    },
    {
      "id": "bridge-7",
      "section": "bridge",
      "words": ["Við", "erum", "ekki", "smá", "lengur"],
      "at": [156.42, 156.64, 157.1, 158.02, 158.5],
      "end": 159.52
    },
    {
      "id": "bridge-8",
      "section": "bridge",
      "words": ["við", "erum", "stormur", "í", "skógi"],
      "at": [159.74, 160, 160.36, 161.54, 161.78],
      "end": 164.1
    },
    {
      "id": "chorus3-1",
      "section": "chorus3",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [164.18, 164.58, 164.88, 165.02, 165.4],
      "end": 166.18
    },
    {
      "id": "chorus3-2",
      "section": "chorus3",
      "words": ["í", "gegnum", "skóginn", "fullan", "af", "risaeðlum"],
      "at": [166.54, 166.7, 167.06, 167.94, 168.42, 168.6],
      "end": 170.46
    },
    {
      "id": "chorus3-3",
      "section": "chorus3",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [170.54, 171.28, 171.58, 171.74, 172.1],
      "end": 172.88
    },
    {
      "id": "chorus3-4",
      "section": "chorus3",
      "words": ["og", "enginn", "snýr", "við", "núna"],
      "at": [173.26, 173.46, 173.78, 174.46, 174.64],
      "end": 175.04
    },
    {
      "id": "chorus3-5",
      "section": "chorus3",
      "words": ["Við", "hlaupum", "áfram,", "höldum", "fast"],
      "at": [175.1, 175.88, 176.38, 176.76, 177.16],
      "end": 177.52
    },
    {
      "id": "chorus3-6",
      "section": "chorus3",
      "words": ["þegar", "jörðin", "titrar", "undir"],
      "at": [177.66, 178.62, 179.28, 179.74],
      "end": 180.22
    },
    {
      "id": "chorus3-7",
      "section": "chorus3",
      "words": ["Egill", "fer", "í", "gegnum", "skóginn"],
      "at": [180.58, 181.32, 181.64, 181.94, 182.16],
      "end": 182.98
    },
    {
      "id": "chorus3-8",
      "section": "chorus3",
      "words": ["í", "gegnum", "skóginn", "fullan", "af", "risaeðlum"],
      "at": [183.1, 183.2, 183.82, 189.06, 189.52, 189.72],
      "end": 190.9
    }
  ],
  "held": {
    "from": 183.82,
    "to": 189.04
  },
  "liftHead": 88.7,
  "lastNote": 203.807,
  "seventh": {
    "src": "seventh-two.mp3",
    "notes": [1046.5, 1661.22],
    "seconds": 4.15
  }
};
