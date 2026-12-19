// All dimensions are canvas CSS pixels. Keep the centre of every lane clear of the DJ and the audience.
const tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const gold = '#ffdb71';
const glints = ['#aef8ff', '#ffc554', '#ff9be1', '#e0c3ff', '#9bffca'];

function cell(g, image, index, x, y, w) {
  const cw = image.naturalWidth / 5,
    ch = image.naturalHeight / 4;
  g.drawImage(image, (index % 5) * cw, Math.floor(index / 5) * ch, cw, ch, x, y, w, w * 0.75);
}
function halo(g, x, y, r, colour) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, colour);
  light.addColorStop(1, 'transparent');
  g.fillStyle = light;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function oval(g, x, y, w, h, colour, stroke = 0) {
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, tau);
  if (stroke) {
    g.strokeStyle = colour;
    g.lineWidth = stroke;
    g.stroke();
  } else {
    g.fillStyle = colour;
    g.fill();
  }
}

// The same 4:3 view as the classic icons. These are rendered poses from the original rigs,
// one cell for each glance, blink and nap, then one flourish from rest back to rest.
export function drawPortrait(g, s, friend, index, playing, age, r) {
  const role = friend.role,
    image = s.portraits[role];
  const beats = Math.max(0, s.time / s.beat);
  const last = s.time - s.finale,
    final = last >= 0 && last < 1.6;
  const dancing = (playing || final) && !s.reduced;
  const jump = final ? Math.abs(Math.sin((Math.PI * last) / 0.53)) * (1 - last / 1.6) : 0;
  let frame = 0,
    hop = 0;
  if (!s.reduced && !playing && !final) frame = 4;
  else if (dancing) {
    const blink = (s.time + index * 1.6 + 3.1) % (4.1 + index * 0.47);
    const groove = s.power || s.spotlight || s.streak >= 5;
    const solo = role === 'a' && s.title >= 0 && s.title < 4;
    const idle = (beats + index * 3) % 16;
    const since = s.time - s.lastHit;
    const accent = final
      ? (last % 0.53) / 0.53
      : solo
        ? s.title / 4
        : age >= 0 && age < 0.56
          ? age / 0.56
          : groove && idle > 12
            ? (idle - 12) / 4
            : -1;
    if (accent >= 0) {
      frame = 5 + Math.round(14 * accent);
      hop = Math.sin(Math.PI * accent);
    } else if (blink < 0.14) frame = 3;
    else if (since < 0.48 && s.lastRole !== role) frame = role === 'c' || s.lastRole === 'b' ? 1 : 2;
  }
  g.save();
  g.beginPath();
  g.arc(0, 0, r - 5, 0, tau);
  g.clip();
  const bounce = dancing ? (1 - Math.cos(tau * beats)) * (s.power ? 0.047 : 0.023) : 0;
  const lift = role === 'c' ? -0.05 : role === 'a' ? 0.022 : 0.06;
  g.translate(
    role === 'c' ? -0.085 * r : role === 'b' ? -0.035 * r : 0,
    r * ((role === 'c' ? 0.09 : 0.06) - bounce - hop * lift - jump * 0.22),
  );
  if (dancing) {
    const sway = Math.sin(beats * Math.PI + index * 0.35) * (s.power ? 0.076 : 0.036);
    g.rotate(sway + (role === 'c' ? hop * 0.06 : 0));
    const stretch = (role === 'c' ? -0.075 : 0.038) * hop;
    g.scale(1 - stretch * 0.66, 1 + stretch);
  }
  const w = r * (role === 'c' ? 2.03 : role === 'b' ? 2.13 : 2.25);
  if (image?.naturalWidth) cell(g, image, frame, -w / 2, -w * 0.375, w);
  else if (friend.image?.naturalWidth) g.drawImage(friend.image, -w / 2, -w * 0.375, w, w * 0.75);
  g.restore();
}

// The accents stay on the rim, under any subsequent note. An expanding ring fades out before
// reaching a neighbouring target.
export function drawContact(g, s, { x, y, r, entry, friend }) {
  const age = s.time - entry.at;
  if (age < 0 || age > 0.44) return;
  const k = age / 0.44,
    strength = 1 - k;
  const perfect = entry.grade === 'perfect';
  const colour = perfect ? gold : friend.light;
  g.save();
  g.translate(x, y);
  g.globalAlpha = strength * 0.94;
  const radius = r * (1 + (s.reduced ? 0 : 0.26 * (1 - strength ** 3)));
  oval(g, 0, 0, radius, radius, colour, (perfect ? 6 : 3) * strength + 0.5);
  if (!s.reduced) {
    if (friend.role === 'a') {
      g.font = '900 ' + Math.round(r * 0.38) + 'px Nunito, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#aaeaff';
      for (const d of [-1, 1]) g.fillText('♫', d * r * (0.79 + 0.18 * k), -r * (0.5 + k));
    } else {
      const bass = friend.role === 'b';
      oval(g, 0, r * 0.77, r * (0.65 + k * 0.78), r * (0.16 + k * 0.13), bass ? '#dd9bff' : gold, 3 * strength);
      if (bass) oval(g, 0, r * 0.77, r * (0.58 + k * 0.61), r * (0.12 + k * 0.06), '#fdcafe', 2 * strength);
    }
    if (perfect) {
      const n = Math.min(13, 5 + s.perfect);
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n + k * 0.24,
          d = r * (1 + k * (0.36 + (j % 3) * 0.1));
        g.save();
        g.translate(Math.sin(a) * d, Math.cos(a) * d);
        g.rotate(-a + k * 1.5);
        g.fillStyle = j % 2 ? '#fffcec' : gold;
        const t = r * 0.091 * strength;
        g.beginPath();
        g.moveTo(0, -2 * t);
        g.lineTo(t, 0);
        g.lineTo(0, 2 * t);
        g.lineTo(-t, 0);
        g.fill();
        g.restore();
      }
    }
  }
  g.restore();
}

// A little floating turntable. The record reverses in the two scratches during the instrumental break.
function deck(g, d, beats, scratch, kick) {
  g.save();
  g.scale(d, d);
  halo(g, 0, 0, 0.62, '#af63ffb8');
  oval(g, 0, 0.049, 0.46, 0.126, '#170f34');
  oval(g, 0, 0.028, 0.452, 0.124, '#ffb643', 0.018);
  oval(g, 0, 0.005, 0.454, 0.119, '#654bb0');
  oval(g, 0, 0, 0.428, 0.114, '#ffc6eb', 0.012);
  g.scale(1, 0.26);
  oval(g, 0, 0, 0.4, 0.4, '#12132f');
  for (let i = 0; i < 5; i++) oval(g, 0, 0, 0.2 + i * 0.042, 0.2 + i * 0.042, '#555685', 0.008);
  g.rotate(scratch ? Math.sin(tau * beats) * 1.8 : beats * 1.5);
  for (let i = 0; i < 2; i++) {
    g.rotate(Math.PI);
    g.fillStyle = '#cffbff66';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 0.38, 0, 0.42);
    g.fill();
  }
  oval(g, 0, 0, 0.15, 0.15, kick > 0.7 ? '#fffcb6' : '#f78955');
  oval(g, 0, 0, 0.052, 0.052, '#352359');
  g.restore();
}

function flier(g, s, { w, h, topY, laneX, laneW, kick, bar, meterAt, spark }) {
  const { time: t, beat, portraits, reduced } = s;
  const talking = t < s.talking && !s.answer;
  const strength = s.djLevel;
  const margin = laneX[0] - laneW / 2;
  if (!strength || !s.playing || (!portraits.dj && !portraits.pteranodon)) return;
  const compact = margin < 85;
  const beatNow = reduced ? 0 : t / beat;
  const dropBeat = (t - (s.set.drop?.start ?? Infinity)) / beat;
  const scratch = s.drop && ((dropBeat >= 8 && dropBeat <= 10) || (dropBeat >= 12 && dropBeat <= 13.5));
  const width = compact ? Math.min(w * 0.18, (topY - bar.y - bar.h) * 1.72) : Math.min(margin * 1.16, h * 0.435);
  const right = !compact && s.djSide === 1;
  const x = compact
    ? Math.max(meterAt.x, width * 0.55)
    : (right ? w - margin * 0.5 : margin * 0.5) + (reduced ? 0 : Math.sin(beatNow * 0.68) * margin * 0.032);
  const y = compact ? meterAt.y + meterAt.r + width * 0.425 : h * (right ? 0.35 : 0.313) + Math.sin(beatNow * 0.86) * h * 0.034;
  const drift = reduced ? 0 : (1 - strength) ** 2 * width;
  g.save();
  g.globalAlpha = strength;
  g.translate(x + (right ? drift : -drift), y);
  if (right) g.scale(-1, 1);
  if (s.set.flight && !reduced && s.section?.name === 'vidlag') {
    // Bank into the dive on “Nú!” after the two sets of three wingbeats.
    const b = (t - s.section.start) / beat;
    const rise = clamp((b % 16) / 3) * clamp((10 - b % 16) / 5);
    const dive = Math.sin(Math.PI * clamp((b - 27) / 5));
    g.translate(0, width * (compact ? .18 * dive : .49 * dive - .19 * rise));
    g.rotate(.42 * dive - .14 * rise);
  }
  if (!compact) {
    halo(g, 0, -width * 0.04, width * 0.52, '#825eff8a');
    if (!reduced) {
      for (let k = 0; k < 8; k++) {
        const part = (beatNow * 0.34 + k * 0.125) % 1,
          d = width * (0.036 + 0.06 * (1 - part));
        g.drawImage(spark, -width * part * 0.66, -width * (0.08 + Math.sin(k * 57 + part * 5) * 0.24), d, d);
      }
    }
    if (talking || scratch) {
      g.lineCap = 'round';
      for (let j = 0; j < 17; j++) {
        const v = width * (0.024 + 0.055 * (0.5 + 0.5 * Math.sin(beatNow * 5 + j * 3)) + 0.028 * kick);
        const jx = (j - 8) * width * 0.036;
        g.strokeStyle = glints[j % 5];
        g.lineWidth = width * 0.015;
        g.beginPath();
        g.moveTo(jx, width * 0.244);
        g.lineTo(jx, width * 0.244 - v);
        g.stroke();
      }
    }
    if (!s.set.flight || !['vidlag', 'sky', 'dyfa'].includes(s.section?.name))
      deck(g, width * 0.76, beatNow, scratch, kick);
  }
  g.save();
  if (!compact) g.translate(0, -width * (0.12 + 0.05 * (reduced ? 0 : Math.cos(tau * beatNow))));
  const bounce = talking && !reduced ? 1 + 0.08 * kick : 1;
  g.scale(bounce, bounce);
  if (!reduced) g.rotate((scratch ? 0.19 : 0.065) * Math.sin(beatNow * Math.PI * 2));
  if (portraits.dj) {
    const frame = Math.floor(((beatNow / 2 + 1) % 1) * 20);
    cell(g, portraits.dj, frame, -width * 0.5, -width * 0.375, width);
  } else g.drawImage(portraits.pteranodon, -width * 0.5, -width * 0.375, width, width * 0.75);
  g.restore();
  g.restore();
}

// The dot at the pond turns out to be Mosi. Keep his shortcut clear of the
// buttons and the score, including on narrow screens with three lanes.
function onShortcut(s) {
  return s.set.flight && ['maur', 'mosi', 'kall', 'endir'].includes(s.section?.name);
}
function flight(g, s, { w, h, laneX, laneW, topY, spark }) {
  if (!s.section) return;
  const { name, start, end } = s.section;
  const b = (s.time - start) / s.beat;
  const margin = laneX[0] - laneW / 2;
  const compact = margin < 85;
  const room = compact ? Math.min((w - laneX.at(-1)) * .65, 72) : Math.min(margin * .93, h * .29);
  if (room < 16) return;
  const cx = w - (compact ? room * .55 : margin * .5);
  const cy = compact ? topY + room * 1.14 : h * .38;
  if (onShortcut(s)) {
    const mosi = s.portraits.mosi;
    if (!mosi) return;
    if (name === 'kall' && b >= 5) return;
    const reveal = name === 'maur' ? clamp((b - 23) / 9) : 1;
    const arrive = name === 'endir';
    const size = room * (s.reduced ? .95 : .18 + .82 * reveal);
    const running = !s.reduced && !arrive;
    g.save();
    g.globalAlpha = name === 'maur' ? clamp((b - 6) / 3) : name === 'kall' ? clamp(5 - b) : 1;
    g.translate(cx, cy + (running ? Math.cos(b * tau) * size * .028 : 0));
    if (compact) g.scale(-1, 1);
    halo(g, 0, 0, size * .64, '#80e7ffab');
    oval(g, 0, size * .3, size * .44, size * .055, '#ffe887bf');
    if (running) {
      for (let j = 0; j < 5; j++) {
        const k = (b * 1.4 + j / 5) % 1;
        const r = size * .055 * (1 - k);
        oval(g, -size * (.22 + .35 * k), size * (.26 - k * .13), r, r, '#ffdea078');
      }
    }
    if (running && s.portraits.runner)
      cell(g, s.portraits.runner, Math.floor((b / 2 % 1) * 20), -size / 2, -size * .375, size);
    else g.drawImage(mosi, -size / 2, -size * .375, size, size * .75);
    g.restore();
    return;
  }
  if (!['flugtak', 'vidlag', 'dyfa', 'sky', 'flug'].includes(name)) return;
  const sky = name === 'sky';
  const dive = name === 'vidlag' && b >= 27;
  // Cloud puffs and three ascending stars live in the space opposite the DJ.
  const x = !compact && s.djSide === 1 ? margin * .5 : cx;
  g.save();
  g.translate(x, cy);
  g.scale(room, room);
  g.globalAlpha = s.reduced ? .7 : Math.min(clamp(b * 2), clamp((end - s.time) / s.beat * 2));
  halo(g, 0, 0, .68, '#5ccfff96');
  for (let j = 0; j < 3; j++) {
    const k = s.reduced ? .5 : clamp((b % 16 - j) * 1.4) * clamp((14 - b % 16) / 4);
    const r = .13 + k * .14;
    const y = (.04 - j * .13) + (dive && !s.reduced ? (b - 27) * .1 : 0);
    g.drawImage(spark, (j - 1) * .23 - r / 2, y - r / 2, r, r);
  }
  for (let j = 0; j < 5; j++) {
    const y = .28 + (s.reduced ? 0 : Math.sin(j * .85 + b * .6) * .042);
    const r = (.11 + (j % 2) * .044) * (sky ? 1.26 : 1);
    oval(g, (j - 2) * .146, y, r, r * .64, '#8ad4ff99');
    oval(g, (j - 2) * .146, y - .025, r, r * .55, '#ecfaffc4');
  }
  g.restore();
}

function audience(g, s, { w, h, kick, laneX, laneW }) {
  const margin = laneX[0] - laneW / 2;
  if (margin < 55) return;
  const { time, beat, portraits, reduced, mood } = s;
  const beats = reduced ? 0 : time / beat;
  const bob = mood * (reduced ? 0.25 : kick);
  const loud = s.drop || s.streak >= 50 || time - s.celebrate < 1.7 || (s.answer && time < s.talking);
  for (const sign of [-1, 1]) {
    g.save();
    g.translate(sign === -1 ? 0 : w, h);
    g.scale(-sign, 1);
    const size = Math.min(margin * 0.68, h * 0.25);
    for (let i = 0; i < 2; i++) {
      if (i === 1 && s.streak < 25 && mood < 0.57) continue;
      if (i === 1 && sign === 1) continue;
      const image = portraits[sign === 1 ? 'trex' : i === 0 ? 'mosi' : 'spinosaurus'];
      if (image === portraits.mosi && onShortcut(s)) continue;
      if (!image) continue;
      const x = margin * (i === 0 ? 0.29 : 0.73),
        d = size * (i === 0 ? 0.97 : 0.7);
      const hop = Math.max(0, Math.sin(Math.PI * (beats + i * 0.5)));
      const y = -h * 0.048 - d * (0.25 + bob * 0.055 + (loud ? 0.24 : 0.068) * hop);
      g.save();
      g.globalAlpha = clamp(0.57 + mood * 0.43 + (loud ? 0.16 : 0));
      oval(g, x, -h * 0.047, d * 0.4, d * 0.062, '#0f1132af');
      oval(g, x, -h * 0.047, d * 0.38, d * 0.054, sign === 1 ? '#ffa96b85' : '#71ffde80', 1.8);
      g.translate(x, y);
      g.rotate((reduced ? 0 : 0.13) * Math.sin(beats * Math.PI + i));
      halo(g, 0, 0, d * 0.64, sign === 1 ? '#ffa96b75' : '#71ffde80');
      g.drawImage(image, -d / 2, -d * 0.375, d, d * 0.75);
      g.restore();
    }
    g.lineCap = 'round';
    const count = Math.floor(mood * 13) + (loud ? 5 : 0);
    for (let k = 0; k < count; k++) {
      const x = (margin * (((k * 7) % 17) + 0.25)) / 18;
      const y = h * (0.033 + 0.038 * (0.5 + 0.5 * Math.sin(beats * Math.PI + 7 * k)) + 0.026 * mood);
      g.strokeStyle = glints[k % 5];
      g.lineWidth = Math.min(5, w * 0.004);
      g.globalAlpha = 0.6 + 0.34 * kick;
      g.beginPath();
      g.moveTo(x, 4);
      g.lineTo(x + Math.cos(k + beats * 2) * y * 0.33, -y);
      g.stroke();
    }
    g.restore();
  }
}

function fireflyTune(g, s, { w, h, laneX, laneW, spark }) {
  if (s.title < 0 || s.title > 24) return;
  const margin = laneX[0] - laneW / 2;
  if (margin < 60) return;
  g.save();
  const d = Math.min(margin * 0.59, h * 0.27);
  g.translate(margin * 0.46, h * 0.305);
  g.strokeStyle = '#ffec9e';
  g.lineWidth = 1.8;
  g.globalAlpha = clamp((24 - s.title) / 4) * 0.88;
  const points = [
    [-0.36, 0.3],
    [-0.18, 0.37],
    [-0.12, 0.24],
    [-0.1, -0.27],
    [0.44, -0.45],
    [0.43, 0.1],
    [0.26, 0.08],
    [0.16, 0.22],
    [0.32, 0.29],
    [0.43, 0.1],
    [0.44, -0.29],
    [-0.11, -0.11],
    [-0.12, 0.24],
    [-0.29, 0.19],
    [-0.36, 0.3],
  ];
  let last;
  points.forEach(([px, py], i) => {
    const appear = clamp((s.title - i * 0.39) * 1.13);
    const x = px * d + Math.cos(i * 13) * (1 - appear) * d * 0.55;
    const y = py * d + Math.sin(i * 31) * (1 - appear) * d * 0.58;
    if (last && appear > 0) {
      g.beginPath();
      g.moveTo(...last);
      g.lineTo(x, y);
      g.stroke();
    }
    const size = d * (0.13 + 0.043 * Math.sin(i + s.title * 2));
    g.drawImage(spark, x - size * 0.5, y - size * 0.5, size, size);
    last = [x, y];
  });
  g.restore();
}

// The pond sits opposite the DJ, above the streak counter. Its replies are part
// of the recording, so a missed note or a second player never shifts the hops.
const replies = {
  inngangur: [5, 6, 12, 14],
  vidlag: [0.5, 2, 16.5, 18],
  svar: [4, 5, 6, 7, 8, 9, 10, 11],
  kvakk: [0.5, 2, 3, 5, 6, 7, 8.5, 9.5, 11],
  solo: [0.5, 2, 3, 4, 5, 6, 7, 8.5, 9.5, 11],
  hopp: [0.5, 2, 5.5, 8, 12],
  utgangur: [0.5, 2, 4, 5, 6, 7, 8, 9, 10, 11, 15],
  endir: [0, 2.3],
};
// The frog rides the drum opposite the DJ. Cue jumps from the recording,
// even if a player misses, and use the same poses as the pond song.
const leaps = {
  inngangur: [8, 12], vers: [21, 22, 29.33], vidlag: [4, 6, 12, 14, 20, 22, 26, 30],
  klapp: [0, 2, 4, 6, 8, 10, 12, 14], froskur: [6.67, 14.75, 29.45],
  solo: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
  utgangur: [0, 2], endir: [0, 6.12, 7.31, 9.2],
};
function drum(g, age, clap) {
  if (age < 1) {
    g.save();
    g.globalAlpha *= 1 - age;
    for (let j = 0; j < 2; j++) {
      const r = .42 + age * (.3 + j * .18);
      oval(g, 0, -.15, r, r * .34, clap ? '#ffe892' : '#ffae60', .025);
    }
    for (let k = 0; k < 8; k++) {
      const a = k * 2.4, r = .36 + age * .28;
      const x = Math.cos(a) * r, y = -.16 - Math.abs(Math.sin(a)) * r;
      oval(g, x, y, .025, .04, k % 2 ? '#fff2b0' : '#ff9845');
    }
    g.restore();
  }
  g.fillStyle = '#b32e48';
  g.fillRect(-.42, -.14, .84, .15);
  oval(g, 0, 0, .42, .09, '#b32e48');
  oval(g, 0, 0, .42, .09, gold, .023);
  g.beginPath();
  for (let i = -4; i <= 4; i++) g.lineTo(i * .102, (i % 2 ? -.075 : .075) - i * i * .004);
  g.stroke();
  oval(g, 0, -.15, .43, .1, '#fff0bd');
  oval(g, 0, -.15, .43, .1, '#ffb346', .037);
}
function pondGuest(g, s, { w, h, topY, laneX, laneW, bar }) {
  const frog = s.portraits.frog;
  const stomp = s.set.stomp;
  const calls = (stomp ? leaps : replies)[s.section?.name];
  if (!frog || !calls) return;
  const margin = laneX[0] - laneW / 2;
  const compact = margin < 85;
  // On a phone the score moves below the star bar. Fit the lily to the
  // outside of the last note path, just below the score and close button.
  const size = compact ? Math.min((w - laneX.at(-1)) * .56, h * .1, 76) : Math.min(margin * .85, h * .22);
  if (size < 22) return;
  const x = w - (compact ? size * .64 : margin * .5);
  const y = compact ? Math.max(topY, bar.y + bar.h + 36) + size * 1.15 + 14 : h * .43;
  const t = (s.time - s.section.start) / s.beat;
  const last = calls.findLast(b => b <= t);
  const flying = stomp && s.section.name === 'vers' && last === leaps.vers.at(-1);
  const age = s.reduced || last === undefined ? 1 : clamp((t - last) / (flying ? 2.4 : .95));
  const hop = 4 * age * (1 - age);
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  // The drum stays on stage through the cuts, including the first beat of the finale.
  const edge = stomp ? Math.min(s.time, s.set.length - s.time) : Math.min(s.time - s.section.start, s.section.end - s.time);
  g.globalAlpha = s.reduced ? 1 : clamp(edge * 4 / s.beat);
  halo(g, 0, -.38, .77, stomp ? '#ff8b359c' : '#47f7bf9c');
  if (stomp) drum(g, age, last % 4 === 2);
  else {
    oval(g, 0, 0, .47, .086, '#1ba6d7bd');
    oval(g, 0, 0, .48, .09, '#99fbff', .014);
  }
  if (!stomp && age < 1) {
    g.save();
    g.globalAlpha *= 1 - age;
    oval(g, 0, 0, .43 + age * .19, .09 + age * .14, '#acfff5', .024);
    for (let i = 0; i < 6; i++) {
      const dx = (i % 2 ? 1 : -1) * (.23 + .25 * age + .04 * (i % 3));
      const dy = -hop * (.14 + (i % 3) * .13);
      oval(g, dx, dy, .024, .04, '#c9ffff');
    }
    g.restore();
  }
  // The first cell is the lily. The frog crouches, then extends its legs
  // through the take-off poses rendered from the pond model's leap.
  const cellSize = frog.naturalWidth / 5;
  const frame = i => g.drawImage(frog, (i % 5) * cellSize, Math.floor(i / 5) * cellSize,
    cellSize, cellSize, -.5, -.5, 1, 1);
  g.translate(0, stomp ? -.53 : -.42);
  g.scale(-1, 1);
  if (!stomp) frame(0);
  const crouch = !s.reduced && calls.some(b => b > t && b - t < .13);
  g.translate(0, -hop * (compact ? .18 : flying ? .75 : .35));
  frame(crouch ? 1 : 2 + Math.round(7 * hop));
  g.restore();
}

// The light lands on Þórseðla's nose while he speaks. Leave the last
// lane clear on a phone by showing just the light at the edge.
function friends(g, s, { w, h, topY, laneX, laneW, bar, spark }) {
  const { section, reduced, time, beat } = s;
  if (!section || time < 0) return;
  const margin = laneX[0] - laneW / 2;
  const compact = margin < 85;
  const size = compact ? Math.min((w - laneX.at(-1)) * .45, h * .06) : Math.min(margin * .93, h * .29);
  const x = w - (compact ? size * .63 : margin * .5);
  const y = compact ? Math.max(topY, bar.y + bar.h + 46) + size : h * .335;
  const b = (time - section.start) / beat;
  const phase = reduced ? 0 : time / beat;
  const resting = section.name === 'ljosfluga' ? clamp((b - 5) / 3) * clamp((14 - b) / 2) : 0;
  const lift = reduced ? 0 : 1 - resting;
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  if (!compact && s.portraits.friends) {
    halo(g, 0, 0, .66, '#ff997c8c');
    g.drawImage(s.portraits.friends, -.5, -.5, 1, 1);
  }
  if (section.name === 'vidlag' && !reduced) {
    // Both choruses have a different pickup to "eitt stórt skref".
    const step = b - (section.start === s.set.last.start ? 18 : 17);
    for (let i = 0; i < 4; i++) {
      const age = step - (i ? 1.5 + .5 * i : 0);
      if (age < 0 || step > 5) continue;
      const px = compact ? 0 : -.27 + i * .18;
      const py = compact ? .8 + i * .45 : .55 + (i % 2) * .06;
      const r = (compact ? .14 : .075) * (i ? .58 : 1);
      const colour = i ? '#fff7be' : gold;
      g.globalAlpha = clamp(5 - step);
      halo(g, px, py, r * 2.8, '#ffa946cf');
      oval(g, px, py, r, r * .78, colour);
      for (let toe = -1; toe <= 1; toe++)
        oval(g, px + toe * r * .67, py - r * (toe ? .82 : 1.15), r * .27, r * .36, colour);
      g.globalAlpha *= clamp(1 - age);
      oval(g, px, py, r * (1 + age * 2), r * (.4 + age), colour, r * .1);
    }
    g.globalAlpha = 1;
  }
  const fx = compact ? 0 : .063 + lift * (.18 * Math.sin(phase * .72) - .08);
  const fy = compact ? 0 : -.17 + lift * (.1 * Math.cos(phase * 1.24) - .2);
  g.translate(fx, fy);
  const r = compact ? .18 : .037;
  const flap = .68 + .27 * lift * Math.sin(phase * 17);
  halo(g, 0, 0, r * (5 + lift * Math.cos(phase * Math.PI)), '#fff671');
  for (const sign of [-1, 1]) {
    g.save();
    g.rotate(sign * flap);
    oval(g, 0, -r * 1.6, r * .62, r * 1.35, '#dcffffe0');
    g.restore();
  }
  oval(g, 0, -r * .7, r * .7, r * .68, '#6d354f');
  oval(g, 0, r * .44, r, r * 1.22, gold);
  oval(g, 0, r * .55, r * .77, r * .9, '#fffde4');
  if (!reduced && section.name === 'endir' && b >= 10) {
    const t = clamp((b - 10) / 4);
    g.globalAlpha = 1 - t;
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12;
      g.drawImage(spark, .47 * t * Math.cos(a) - .05, .47 * t * Math.sin(a) - .05, .1, .1);
    }
  }
  g.restore();
}

export function drawFestival(g, s, layout) {
  const { w, h, kick, meterAt, laneX, laneW } = layout;
  if (!s.playing) return;
  const { time, reduced, power, starAt } = s;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const flash = Math.max(0, 1 - Math.abs(time - s.flash) * 1.9);
  const last = clamp(1 - (time - s.finale) / 1.8);
  const wave = time - starAt;
  const intensity = Math.min(0.95, s.mood * 0.65 + flash * 0.2 + last * 0.22 + (power ? 0.16 : 0));
  for (const sign of [-1, 1]) {
    const x = sign === 1 ? w : 0;
    halo(g, x, h * 0.91, Math.min(w, h) * 0.47, sign === 1 ? '#da617c' + byte(intensity) : '#4379be' + byte(intensity));
    if (s.spotlight || power || last) {
      for (let i = 0; i < 3; i++) {
        const point = Math.min(laneX[0] - laneW * 0.5, w * 0.21);
        const foot = x - sign * point * 0.6;
        const tx = x - sign * point * (0.15 + i * 0.39 + 0.47 * Math.sin(i * 4 + (reduced ? 0 : time * 1.42)));
        const gradient = g.createLinearGradient(0, h, 0, 0);
        gradient.addColorStop(0, glints[(i + (sign === 1 ? 2 : 0)) % 5]);
        gradient.addColorStop(1, 'transparent');
        g.fillStyle = gradient;
        g.globalAlpha = intensity * (0.28 + kick * 0.22);
        g.beginPath();
        g.moveTo(foot, h);
        g.lineTo(tx - point * 0.25, 0);
        g.lineTo(tx + point * 0.25, 0);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  const { x, y, r } = meterAt;
  if (!reduced && s.meter > 0.75 && !power) {
    for (let i = 0; i < 14; i++) {
      const a = i * 4.55 + time,
        k = 1 - ((time * 1.33 + i * 0.71) % 1);
      const d = (0.85 + 1.15 * k) * r;
      g.drawImage(layout.spark, x + Math.cos(a) * d - 6, y + Math.sin(a) * d - 6, 12, 12);
    }
  }
  if (!reduced && (wave < 1.18 || last > 0)) {
    const k = clamp(wave < 1.18 ? wave / 1.18 : 1 - last);
    const cx = wave < 1.18 ? x : w / 2,
      cy = wave < 1.18 ? y : h * 0.78;
    g.globalAlpha = 0.58 * (1 - k);
    const dist = (1 - (1 - k) ** 2) * Math.hypot(w * 0.92, h * 0.76);
    oval(g, cx, cy, dist, dist, '#fff0ad', 5);
    oval(g, cx, cy, dist * 0.92, dist * 0.92, '#ffac69', 24);
    halo(g, cx, cy, Math.max(1, dist * 0.79), '#e48528');
  }
  g.restore();
  fireflyTune(g, s, layout);
  audience(g, s, layout);
  if (s.set.pond || s.set.stomp) pondGuest(g, s, layout);
  if (s.set.flight) flight(g, s, layout);
  if (s.set.promise) friends(g, s, layout);
  flier(g, s, layout);
}
const byte = (k) =>
  Math.round(clamp(k) * 255)
    .toString(16)
    .padStart(2, '0');
