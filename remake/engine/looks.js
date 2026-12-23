// Light "looks" from the style guide (remake/STYLE.md). A chapter picks one by name.
// Colours are sRGB hex. Sun azimuth is in degrees from +X toward +Z; elevation in degrees above
// the horizon. Fog density is per metre at ground level and thins with height (heightFalloff, 1/m).
const morning = {
  sun: { azimuth: 135, elevation: 32, color: '#ffe3b8', intensity: 2.9 },
  hemi: { sky: '#cfe3f2', ground: '#5f6a3a', intensity: 0.55 },
  sky: { zenith: '#4f93d6', horizon: '#e9e8d8', glow: '#fff0d2', cloud: '#ffffff', cloudShade: '#d9e1ec', cloudCover: 0.55 },
  fog: { color: '#d6e2dc', sunColor: '#f6e2bf', sunStrength: 0.8, density: 0.014, heightFalloff: 0.08 },
  exposure: 1.0, envIntensity: 0.7,
};

export const LOOKS = {
  morning,
  // Chapter 1's: the same morning in clear air. The sun a little stronger and more golden and the mist thin near the camera, so the
  // trees keep their own colours to the far side of the clearing (with layout.lush: world/forest/config.js).
  clearMorning: {
    ...morning,
    sun: { ...morning.sun, color: '#ffdcae', intensity: 3.4 },
    fog: { ...morning.fog, density: 0.0105, clearNear: 30 }, // clear air up to the edge of the clearing, mist in the far forest
    grade: { contrast: 0.3, pivot: 0.3, vibrance: 1.05, shade: [-0.008, 0.018, 0.045], light: [0.018, 0.008, -0.009] }, // engine/fog.js: cool darks, warm lights
    skin: { chroma: 1.18, rim: 0.2 }, // the characters stay the clearest colours in the picture, a lit edge round them (engine/actor.js)
  },
  // Chapter 2's: later the same morning, the sun a little further round, lower and warmer, and the mist a touch lighter.
  lateMorning: {
    ...morning,
    sun: { azimuth: 150, elevation: 26, color: '#ffe0b0', intensity: 2.8 },
    fog: { ...morning.fog, color: '#dfe7df' },
  },
  // The memory game's (engine/memory/world.js): a golden morning, the sun high on the upper right of the search view, a deeper fill under
  // it and only a thin warm mist.
  memoryMorning: {
    ...morning,
    sun: { azimuth: 310, elevation: 38, color: '#ffdba2', intensity: 3.1 },
    hemi: { sky: '#c4dcec', ground: '#6e6a3a', intensity: 0.6 },
    fog: { color: '#d3d8b4', sunColor: '#ffd9a0', sunStrength: 1, density: 0.0055, heightFalloff: 0.035 },
    envIntensity: 0.5,
  },
  // Level 2's (engine/memory/levels/steinagljufur.js): the gorge in the afternoon, the sun high and warm over the search camera's right shoulder so
  // the sandstone walls facing the glade are lit and the friends' shadows fall away behind them, warm light bounced up from the sand and a dusty haze.
  // (Later stages of the round take it on to golden, sunset and evening: Task 7.)
  gorgeAfternoon: {
    ...morning,
    sun: { azimuth: 30, elevation: 42, color: '#ffe4c0', intensity: 2.8 },
    hemi: { sky: '#d0dcea', ground: '#85704f', intensity: 0.6 },
    fog: { color: '#e9dcc5', sunColor: '#ffe2b8', sunStrength: 0.8, density: 0.0042, heightFalloff: 0.04 },
    envIntensity: 0.55,
  },
  // Task 7: level 2's round goes on from the afternoon to the evening (levels/steinagljufur/world.js blends between these four, a stage after
  // each step). Every value is spelled out, so a blend never reads a field another look leaves out. The sun swings round from over the glade
  // (azimuth 30) to behind the cameras of the upper gorge (they look from about 136-150 degrees), so the friends' faces on Sólarsyllan catch the
  // last light and the sky the cameras see over the hillside is the darker, eastern one where the stars come out.
  gorgeGolden: {
    sun: { azimuth: 95, elevation: 24, color: '#ffcb8e', intensity: 2.9 },
    hemi: { sky: '#d6d4dc', ground: '#8a6a45', intensity: 0.58 },
    sky: { zenith: '#6f9bd0', horizon: '#f4d6a8', glow: '#ffd59a', cloud: '#fff0dc', cloudShade: '#d9b9a0', cloudCover: 0.5 },
    fog: { color: '#ecd3ae', sunColor: '#ffd29a', sunStrength: 0.8, density: 0.0044, heightFalloff: 0.04 },
    exposure: 1.0, envIntensity: 0.55,
  },
  gorgeSunset: {
    sun: { azimuth: 135, elevation: 14, color: '#ffa36a', intensity: 2.8 },
    hemi: { sky: '#d4bcc4', ground: '#8a5a3c', intensity: 0.62 },
    sky: { zenith: '#4a5c9a', horizon: '#f2a882', glow: '#ffb070', cloud: '#ffc6a4', cloudShade: '#a8879c', cloudCover: 0.45 },
    fog: { color: '#e8b190', sunColor: '#ffad74', sunStrength: 0.8, density: 0.0046, heightFalloff: 0.04 },
    exposure: 1.04, envIntensity: 0.5,
  },
  gorgeEvening: {
    sun: { azimuth: 150, elevation: 9, color: '#ff9470', intensity: 2.2 },
    hemi: { sky: '#97a6d6', ground: '#6a5248', intensity: 0.95 },
    sky: { zenith: '#0f1838', horizon: '#6e5a82', glow: '#ff9466', cloud: '#4a4266', cloudShade: '#2a2a48', cloudCover: 0.62 },
    fog: { color: '#6e5a82', sunColor: '#ff9466', sunStrength: 0.8, density: 0.0042, heightFalloff: 0.04 },
    exposure: 1.12, envIntensity: 0.4,
  },
  golden: {
    sun: { azimuth: 210, elevation: 15, color: '#ffc68a', intensity: 2.9 },
    hemi: { sky: '#cadcef', ground: '#6b5a37', intensity: 0.55 },
    sky: { zenith: '#729fd2', horizon: '#f6d3a4', glow: '#ffd79c', cloud: '#fff2e0', cloudShade: '#d6b8a4', cloudCover: 0.45 },
    fog: { color: '#e0d5c2', sunColor: '#f8c78c', sunStrength: 1, density: 0.016, heightFalloff: 0.07 },
    exposure: 1.0, envIntensity: 0.8,
  },
  evening: {
    sun: { azimuth: 250, elevation: 6, color: '#ff9f6e', intensity: 2.2 },
    hemi: { sky: '#a9b8d8', ground: '#4f4636', intensity: 0.5 },
    sky: { zenith: '#4f6fae', horizon: '#f2b28e', glow: '#ffb27a', cloud: '#ffd9c2', cloudShade: '#9c8aa6', cloudCover: 0.42 },
    fog: { color: '#c9b7b0', sunColor: '#f6a678', sunStrength: 1, density: 0.018, heightFalloff: 0.07 },
    exposure: 1.05, envIntensity: 0.7,
  },
};

// Chapter 4's (spec 2, "snemma síðdegis"): early afternoon, the sun lower and further round than chapter 2's late morning, and
// everything else 40 % of the way from lateMorning toward golden, the sun's colour too (warmer). The flight's golden light (chapters/
// kafli4-flight.js) goes the rest of the way over the falls and back.
LOOKS.earlyAfternoon = {
  ...blendLooks(LOOKS.lateMorning, LOOKS.golden, 0.4),
  sun: { ...blendLooks(LOOKS.lateMorning, LOOKS.golden, 0.4).sun, azimuth: 215, elevation: 22 },
};

// Chapter 5's (its spec 1, "gullið síðdegi"): the golden afternoon at the far pool, later the same day, everything 70 % of the way
// from lateMorning toward golden, the sun's colour too, and the sun lower than chapter 4's from the same way (heading 215), so the
// pool's shots keep their light as chapter 4 left it; not yet the sunset (chapter 6 and the festival have that).
LOOKS.goldenAfternoon = {
  ...blendLooks(LOOKS.lateMorning, LOOKS.golden, 0.7),
  sun: { ...blendLooks(LOOKS.lateMorning, LOOKS.golden, 0.7).sun, azimuth: 215, elevation: 14 },
};

// Chapter 6's (its spec 2: "síðdegi að sólsetri"), one fixed sun for all four, low in the west-south-west (azimuth 215, as chapters 4
// and 5 had it, elevation 10), the afternoon told by the place's look (engine/light-blend.js eases between them while the game runs):
// lowSun the chapter's own, a third of the way from the golden afternoon toward evening; redGold the slope's, two thirds; inCloud
// inside the cloud, its fog and sky one soft white (the sky's glow a third darker, so the sun's disc is no brighter than the white
// round it) and its light soft and from everywhere; sunset over the sea of cloud at the top, evening's colours and a thin, clear air.
const lowSunAt = (k, more = {}) => {
  const look = blendLooks(LOOKS.goldenAfternoon, LOOKS.evening, k);
  return { ...look, ...more, sun: { ...look.sun, ...more.sun, azimuth: 215, elevation: 10 } };
};
LOOKS.lowSun = lowSunAt(0.35);
LOOKS.redGold = lowSunAt(0.65);
LOOKS.inCloud = lowSunAt(0.35, {
  sun: { intensity: 1.2 },
  hemi: { ...LOOKS.lowSun.hemi, intensity: 0.95 },
  sky: { ...LOOKS.lowSun.sky, zenith: '#f1f3f0', horizon: '#f1f3f0', glow: '#a1a2a0', cloud: '#f6f7f4', cloudShade: '#e4e8e4' },
  fog: { ...LOOKS.lowSun.fog, color: '#f1f3f0', sunColor: '#fff6e4', density: 0.02 },
});
LOOKS.sunset = {
  ...LOOKS.evening,
  sun: { ...LOOKS.evening.sun, azimuth: 215, elevation: 10 },
  fog: { ...LOOKS.evening.fog, density: 0.004 },
};
// The belt the moment after Grameðla's roar (its spec: "above them the mountain top appears, golden in the sunset"): the sunset's
// sun and sky, the sun stronger and more golden, the light from all round warm (the sky's glow on them, the ground's light gold, not
// the evening's brown) and the exposure up a little, so the cloud's going is the brightest picture of the chapter; a thin haze stays
// (the cloud lies round them still, below the top). Light only: the ground's own colours are as they were.
LOOKS.afterRoar = {
  ...LOOKS.sunset,
  sun: { ...LOOKS.sunset.sun, color: '#ffb879', intensity: 3.4 },
  hemi: { sky: '#ffd6b4', ground: '#b08a52', intensity: 1.0 },
  sky: { ...LOOKS.sunset.sky, zenith: '#5f86c4', horizon: '#ffc994', glow: '#ffc27e', cloud: '#ffe6c8', cloudShade: '#c9a0a0' },
  fog: { ...LOOKS.sunset.fog, color: '#e8c7a8', sunColor: '#ffbe84', density: 0.006 },
  exposure: 1.2,
};

/**
 * A look `k` of the way from `a` to `b` (0 is a, 1 is b): its colours mixed as written (sRGB hex, channel by channel) and its numbers
 * in between; the sun's place is a's.
 */
export function blendLooks(a, b, k) {
  const mix = (x, y) => {
    if (typeof x === 'number') return x + (y - x) * k;
    if (typeof x === 'string' && x.startsWith('#')) {
      const [p, q] = [x, y].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
      return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
    }
    if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).map(key => [key, key in y ? mix(x[key], y[key]) : x[key]]));
    return x;
  };
  const out = mix(a, b);
  out.sun = { ...out.sun, azimuth: a.sun.azimuth, elevation: a.sun.elevation };
  return out;
}

/**
 * `look` in the clear air of chapter 1's new look (clearMorning): its own sun and sky, three quarters of its mist and the least of it
 * near the camera, chapter 1's colours in the picture and its lit edge round the characters. `over` lies on top, part by part.
 * The colours (grade) and fog.clearNear are compiled with the chapter's first look: a light it eases to later keeps them.
 */
export function clearAir(look, over = {}) {
  const { grade, skin, fog: { clearNear } } = LOOKS.clearMorning, out = { ...look, grade, skin, fog: { ...look.fog, density: 0.75 * look.fog.density, clearNear } };
  for (const [part, value] of Object.entries(over)) out[part] = value && typeof value === 'object' ? { ...out[part], ...value } : value;
  return out;
}

// Chapters 2 to 6 in clear air, each tuned by eye from its own light.
// The fen is open and its ground dark gold: a stronger sun and more light from the sky, or the clearer colours leave its shade black.
LOOKS.kafli2Clear = clearAir(LOOKS.lateMorning, { sun: { intensity: 3.5 }, hemi: { intensity: 0.8 }, exposure: 1.04, grade: { contrast: 0.26, vibrance: 1 } });

// The same fen with Þórseðla in it, whose own colour is the reed's gold: a step calmer, or she turns lemon yellow close to.
LOOKS.kafli3Clear = clearAir(LOOKS.lateMorning, {
  sun: { intensity: 3.4 }, hemi: { intensity: 0.85 }, exposure: 1.04, grade: { contrast: 0.22, vibrance: 0.92, light: [0.006, 0.004, -0.002] }, skin: { chroma: 1.04 },
});

// Chapter 4 sees its valley from the air, hundreds of metres of it: half its mist, or the river and its woods are one pale haze. Her
// yellow and Flugeðla's red are strong of themselves, and the flight's low sun turns bright leaves lime: a step less colour than chapter 1.
LOOKS.kafli4Clear = clearAir(LOOKS.earlyAfternoon, { sun: { intensity: 3.2 }, fog: { density: 0.0074 }, grade: { vibrance: 0.94 }, skin: { chroma: 1.14 } });

// Chapter 5 looks from the shade under the big trees round the pool into the low sun: the sun stronger, and more of the sky's light in
// the shade. Its big trees fill the picture, so the colours are held back a step, or the leaves are lime and not gold green; and a gentler
// curve than chapter 1's, for its show goes on into the night and the ground there may not go black.
LOOKS.kafli5Clear = clearAir(LOOKS.goldenAfternoon, {
  sun: { intensity: 3.2 }, hemi: { intensity: 0.66 }, skin: { chroma: 1.16 }, grade: { contrast: 0.25, pivot: 0.23, vibrance: 0.94, shade: [-0.004, 0.014, 0.042] },
});

// Chapter 6's picture is dark for most of its way (kafli6-looks.js): a gentler curve round a darker middle, so nothing in its night goes
// black, a little more colour and a clearer lit edge round the characters. And its cloud lies close round them: clear for a few steps only.
LOOKS.kafli6Clear = clearAir(LOOKS.lowSun, {
  fog: { clearNear: 14 }, skin: { chroma: 1.12, rim: 0.3 },
  grade: { contrast: 0.22, pivot: 0.2, vibrance: 1.1, shade: [0, 0.008, 0.03], light: [0.014, 0.006, -0.004] },
});

export function pickLook(name) {
  return LOOKS[name] || LOOKS.morning;
}
