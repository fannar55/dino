// The director: draws the film at any moment. direct(film, times) gives still(t), sheet(…) to look a shot over and film(…) to record one.
import * as T from 'three';
import { mouthAt } from '../../../engine/talk.js';
import { company, hluti1 } from './hluti1.js';
import { flugedla } from './flugedla.js';
import { kambedla } from './kambedla.js';
import { mosi } from './mosi.js';
import { sloedla } from './sloedla.js';

// Lines 55-109: each part in a file of its own, loaded on its own, so that a mistake in one leaves the others' shots as they are.
const LATER = ['gramedla', 'uggedla', 'thorsedla', 'allir', 'egill'];
const later = await Promise.all(LATER.map(name => import(`./${name}.js${new URL(import.meta.url).search}`).then(m => ({ name, make: m[name] }), error => ({ name, error }))));

const SHUTTER = 1 / 60; // the shutter stands open half of each picture's time

export function direct(film, times) {
  const { stage } = film, { lines, shots, order } = times;
  const say = {
    ...times,
    at: key => lines[key].at, end: key => lines[key].end,
    word: (key, n) => lines[key].at + lines[key].words[n].start, wordEnd: (key, n) => lines[key].at + lines[key].words[n].end,
    /** How open a friend's mouth is at a moment (0 to 1). */
    mouth(speaker, t) { for (const l of Object.values(lines)) if (l.speaker === speaker && l.mouth && t >= l.at && t < l.end) return mouthAt(l.mouth, t - l.at); return 0; },
    speaking(speaker, t) { return Object.values(lines).some(l => l.speaker === speaker && t >= l.at && t < l.end - 0.35); },
  };
  const us = company(film, say), SCENES = { ...hluti1(film, say, us), ...flugedla(film, say, us), ...kambedla(film, say, us), ...mosi(film, say, us), ...sloedla(film, say, us) }, broken = [];
  for (const { name, make, error } of later) try { if (error) throw error; Object.assign(SCENES, make(film, say, us)); } catch (e) { broken.push(`${name}.js: ${e?.stack ?? e}`); }
  const shotAt = t => order.find(key => t >= shots[key].from - 1e-6 && t < shots[key].to - 1e-6) ?? order[order.length - 1];

  function pose(key, t) {
    const { from, to } = shots[key];
    film.clear();
    if (!SCENES[key]) throw new Error(`There is no shot called ${key}. ${broken.join('\n')}`);
    const { track, ...look } = SCENES[key](t, t - from, to - from) ?? {};
    film.air(t);
    return { look, track: track ?? {} };
  }
  function frame(t, samples, key = shotAt(t)) {
    const { look, track } = pose(key, t + SHUTTER / 2);
    stage.render({ time: t, ...look, samples, at: k => pose(key, t + k * SHUTTER).look });
    return track;
  }
  const canvas = stage.renderer.domElement;
  const round = x => (typeof x === 'number' ? Math.round(x * 1e4) / 1e4 : Array.isArray(x) ? x.map(round) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, round(v)])) : x);

  return {
    say,
    /** Everything in its place at a moment of a shot, nothing drawn (for measuring). */
    probe: (key, t) => pose(key, t).track,
    still(t, { samples = 8, w = 1280, h = 720 } = {}) { stage.resize(w, h); frame(t, samples); return canvas.toDataURL('image/jpeg', 0.94).split(',')[1]; },
    /** Small pictures through a shot, each with its time, the words then being said and the strip where the text goes. */
    sheet({ shot, from, to, n, samples, w, cols }) {
      const h = Math.round(w * 9 / 16), rows = Math.ceil(n / cols), c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = cols * w; c.height = rows * h; stage.resize(w * 2 > 1280 ? 1280 : w * 2, w * 2 > 1280 ? 720 : h * 2);
      for (let i = 0; i < n; i++) {
        const t = Math.round((from + (to - from) * (n > 1 ? i / (n - 1) : 0.5)) * 30) / 30 - (i === n - 1 && n > 1 ? 1 / 30 : 0), x = (i % cols) * w, y = Math.floor(i / cols) * h;
        const track = frame(t, samples, shot);
        g.imageSmoothingQuality = 'high'; g.drawImage(canvas, x, y, w, h);
        g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + h * 0.845, w, h * 0.155);
        const l = Object.values(lines).find(q => t >= q.at && t < q.end), now = l ? l.words.filter(q => t >= l.at + q.start - 0.05).slice(-3).map(q => q.text).join(' ') : '';
        g.font = '700 13px Nunito, sans-serif'; g.fillStyle = '#fff'; g.fillText(`${t.toFixed(2)}  (${(t - shots[shot].from).toFixed(2)})  ${now}`, x + 7, y + h - 8);
        if (track.focus) { g.strokeStyle = '#ffd23e'; g.lineWidth = 2; g.strokeRect(x + track.focus[0] * w - 16, y + track.focus[1] * h - 16, 32, 32); }
        for (const [k, a, b] of track.numbers ?? []) { g.fillStyle = '#e4484d'; g.beginPath(); g.arc(x + a * w, y + b * h, 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(String(k), x + a * w - 4, y + b * h + 5); }
        if (track.meters !== undefined) { g.fillStyle = '#fff'; g.fillText(`${Math.round(track.meters)} m`, x + w - 42, y + 18); }
        g.strokeStyle = '#000'; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      }
      return c.toDataURL('image/jpeg', 0.86).split(',')[1];
    },
    /** Every frame of a shot, sent to the studio as it is ready (three on the way at most). */
    async film({ from, to, fps, samples, w, h }) {
      stage.resize(w, h);
      const track = [], onWay = new Set(), key = shotAt((from + 0.5) / fps);
      for (let i = from; i < to; i++) {
        track.push(round(frame(i / fps, samples, key)));
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
        const sent = fetch(`/rammi?n=${i - from}`, { method: 'POST', body: blob }).then(() => onWay.delete(sent)); onWay.add(sent);
        if (onWay.size > 3) await Promise.race(onWay);
      }
      await Promise.all(onWay);
      return track;
    },
  };
}
