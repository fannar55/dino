// The school and its yard: two storeys with a red roof and big windows, the bicycle shed, the pencil fence, the games on the asphalt
// and the things to play on. Everything is made here from rounded shapes, in metres; the photographer looks from +z.
import * as T from 'three';
import { builder, paint, painted, pipe, roundBox, slab, v3 } from './kit.js';
import { YARD, STRIP, heightAt } from './land.js';

const { sin, cos, max, min, abs, PI, atan2, hypot, floor } = Math;

export const SCHOOL = { x0: -33, x1: -10.5, z0: -21, z1: -11.6, wall: 6.9, rise: 2.9 };
export const SHED = { x: 17.5, z: -14.6, w: 8.6, h: 2.35 };
export const PUDDLE = [9.6, 7.6, 2.7, 1.35]; // middle and half-width, x and z
export const SEESAW = { x: 24, z: 9.4, long: 3.6, high: 0.62 };
export const HOOP = { x: 7.4, z: -11.3 }; // facing the yard
export const BELL = [-16.2, 3.55, -9.9];
const FONT = '900 100px Nunito, sans-serif';
const FUN = ['#e4484d', '#f2b233', '#3f9fd8', '#58ab4c', '#9a62c4', '#ef7f3a'];

/** The games painted on the asphalt: hopscotch, a number snake, a sun and the lines of the basketball court. */
export function marks() {
  const k = 58, w = Math.round((YARD.x1 - YARD.x0) * k), h = Math.round((YARD.z1 - YARD.z0) * k);
  return painted(w, h, g => {
    g.setTransform(k, 0, 0, k, -YARD.x0 * k, -YARD.z0 * k);
    g.lineCap = g.lineJoin = 'round';
    const text = (s, x, z, size, tone, turn = 0) => { g.save(); g.translate(x, z); g.rotate(turn); g.scale(size / 100, size / 100); g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = tone; g.fillText(s, 0, 6); g.restore(); };
    // the court under the hoop
    g.strokeStyle = '#f6f3ea'; g.lineWidth = 0.09;
    g.save(); g.translate(HOOP.x, HOOP.z); g.rotate(-PI / 2); // drawn for a hoop that faces -x
    g.strokeRect(-5.85, -1.8, 5.8, 3.6);
    g.beginPath(); g.arc(-5.85, 0, 1.8, PI / 2, PI * 1.5); g.stroke();
    g.beginPath(); g.moveTo(-0.05, -5.6); g.lineTo(-1.85, -5.6); g.arc(-1.85, 0, 5.6, PI * 1.5, PI / 2, true); g.lineTo(-0.05, 5.6); g.stroke();
    g.restore();
    // hopscotch
    const cells = [[0, 0], [1, 0], [2, -0.5], [2, 0.5], [3, 0], [4, -0.5], [4, 0.5], [5, 0], [6, 0]];
    cells.forEach(([i, j], n) => {
      const x = -19 + i * 0.86, z = 8.2 + j * 0.86;
      g.fillStyle = FUN[n % FUN.length]; g.globalAlpha = 0.92; g.fillRect(x, z, 0.82, 0.82); g.globalAlpha = 1;
      g.strokeStyle = '#fffaf0'; g.lineWidth = 0.05; g.strokeRect(x, z, 0.82, 0.82);
      text(String(n + 1), x + 0.41, z + 0.41, 0.62, '#fffaf0');
    });
    g.fillStyle = '#f2b233'; g.beginPath(); g.arc(-12.55, 8.61, 0.72, -PI / 2, PI / 2); g.fill();
    text('10', -12.26, 8.61, 0.5, '#fffaf0');
    // the number snake, one to twenty
    const at = u => [-7.4 + u * 11.6, 13.6 + sin(u * PI * 3.1) * 1.75];
    g.strokeStyle = '#58ab4c'; g.lineWidth = 1.18; g.beginPath();
    for (let i = 0; i <= 90; i++) { const [x, z] = at(i / 90); if (i) g.lineTo(x, z); else g.moveTo(x, z); } g.stroke();
    for (let n = 1; n <= 20; n++) {
      const [x, z] = at((20.4 - n) / 20.6);
      g.fillStyle = n % 2 ? '#fdf3d3' : FUN[floor(n / 2) % FUN.length]; g.beginPath(); g.arc(x, z, 0.44, 0, 7); g.fill();
      text(String(n), x, z, 0.5, n % 2 ? '#2c4a3a' : '#fffaf0');
    }
    { const [x, z] = at(1.045); g.fillStyle = '#58ab4c'; g.beginPath(); g.ellipse(x, z, 0.86, 0.72, 0.3, 0, 7); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x + 0.24, z - 0.26, 0.17, 0, 7); g.arc(x + 0.36, z + 0.2, 0.17, 0, 7); g.fill(); g.fillStyle = '#23332b'; g.beginPath(); g.arc(x + 0.29, z - 0.26, 0.08, 0, 7); g.arc(x + 0.41, z + 0.2, 0.08, 0, 7); g.fill(); }
    // a sun by the seesaw
    g.fillStyle = '#f2b233';
    for (let i = 0; i < 12; i++) { g.save(); g.translate(17.2, 13.9); g.rotate(i * PI / 6); g.beginPath(); g.moveTo(1.24, -0.2); g.lineTo(2.05, 0); g.lineTo(1.24, 0.2); g.fill(); g.restore(); }
    g.beginPath(); g.arc(17.2, 13.9, 1.08, 0, 7); g.fill();
    g.strokeStyle = '#8a4d18'; g.lineWidth = 0.12; g.beginPath(); g.arc(17.2, 13.98, 0.56, 0.25, PI - 0.25); g.stroke();
    g.fillStyle = '#8a4d18'; g.beginPath(); g.arc(16.85, 13.64, 0.12, 0, 7); g.arc(17.55, 13.64, 0.12, 0, 7); g.fill();
  }, { flipY: false });
}

/** Everything that stands in the yard. Answers with what moves: the flag, the seesaw's plank, the swings. */
export function yard(scene, warm) {
  const b = builder(paint()), metal = builder(paint({ roughness: 0.42, metalness: 0.15 })), glass = builder(paint({ roughness: 0.06, metalness: 0.62, envMapIntensity: 1.5 }));
  const S = SCHOOL, white = '#fbf6ea', cream = '#f3e3c3', teal = '#3f9a9c', red = '#c03a3d', frame = '#ffffff', stone = '#c9c4b8';

  // --- the school ------------------------------------------------------------------------------------------------------------------
  // A wall with windows in it: piers, sills and lintels round recessed panes, so the light has edges to catch.
  const front = (z, x0, x1, y0, h, bays, { tone, ribs, pane = 1.62, sill = 0.92, head = 0.72, drawings = 0 }) => {
    const step = (x1 - x0) / bays, deep = 0.34, open = h - sill - head;
    b.box(tone, (x0 + x1) / 2, y0 + sill / 2, z - deep / 2, x1 - x0, sill, deep, 0.02);
    b.box(tone, (x0 + x1) / 2, y0 + h - head / 2, z - deep / 2, x1 - x0, head, deep, 0.02);
    for (let i = 0; i <= bays; i++) {
      const w = (step - pane) * (i === 0 || i === bays ? 0.5 : 1), x = x0 + i * step + (i === 0 ? w / 2 : i === bays ? -w / 2 : 0);
      b.box(tone, x, y0 + sill + open / 2, z - deep / 2, w, open, deep, 0.02);
    }
    if (ribs) for (let x = x0 + 0.14; x < x1; x += 0.28) {
      const inBay = ((x - x0) % step + step) % step, glassy = inBay > (step - pane) / 2 - 0.02 && inBay < (step + pane) / 2 + 0.02;
      for (const [a, c] of glassy ? [[0.02, sill - 0.14], [h - head + 0.12, h - 0.02]] : [[0.02, h - 0.02]]) metal.add(new T.CylinderGeometry(0.055, 0.055, c - a, 6, 1, true), ribs, x, y0 + (a + c) / 2, z + 0.01);
    }
    for (let i = 0; i < bays; i++) {
      const x = x0 + (i + 0.5) * step, y = y0 + sill + open / 2;
      glass.plain('#54758f', x, y, z - 0.25, pane, open, 0.05);
      for (const s of [-1, 1]) { b.box(frame, x + s * (pane / 2 + 0.02), y, z - 0.06, 0.13, open + 0.16, 0.2, 0.025); b.box(frame, x, y + s * (open / 2 + 0.02), z - 0.06, pane + 0.18, 0.13, 0.2, 0.025); }
      b.box(frame, x, y, z - 0.13, 0.07, open, 0.12, 0.015); b.box(frame, x, y + open * 0.2, z - 0.13, pane, 0.06, 0.12, 0.015);
      b.box(stone, x, y - open / 2 - 0.09, z + 0.05, pane + 0.3, 0.08, 0.3, 0.02);
      // the class's pictures on the inside of the glass
      if (drawings) for (let k = 0; k < drawings; k++) { const u = sin(i * 7.3 + k * 2.9) * 0.5, q = cos(i * 3.1 + k * 4.7) * 0.5; b.plain(FUN[(i * 2 + k) % 6], x + u * (pane - 0.5), y + q * (open - 0.55) - 0.1, z - 0.215, 0.28, 0.24, 0.012, { rz: sin(i + k * 3) * 0.2 }); }
    }
  };
  const mid = -21.6, wide = 5.4; // the entrance wing
  const low = 3.35, up = S.wall - low;
  b.box(cream, (S.x0 + S.x1) / 2, S.wall / 2, (S.z0 + S.z1) / 2 - 0.2, S.x1 - S.x0 - 0.2, S.wall, S.z1 - S.z0 - 0.5, 0.03);
  for (const [x0, x1, bays] of [[S.x0, mid - wide / 2, 3], [mid + wide / 2, S.x1, 3]]) {
    front(S.z1, x0, x1, 0, low, bays, { tone: white, drawings: 5 });
    front(S.z1, x0, x1, low, up, bays, { tone: teal, ribs: '#4bb0b0', sill: 0.86, head: 0.84 });
    b.box(frame, (x0 + x1) / 2, low, S.z1 + 0.03, x1 - x0, 0.16, 0.16, 0.03);
    b.box(stone, (x0 + x1) / 2, 0.12, S.z1 + 0.05, x1 - x0, 0.3, 0.16, 0.03);
  }
  // the gable end towards the yard: the corner Mosi comes round
  { const z0 = S.z0, z1 = S.z1, x = S.x1, half = (z1 - z0) / 2, zm = (z0 + z1) / 2;
    b.box(white, x - 0.1, low / 2, zm, 0.34, low, z1 - z0, 0.03); b.box(teal, x - 0.1, low + up / 2, zm, 0.34, up, z1 - z0, 0.03);
    for (let z = z0 + 0.14; z < z1; z += 0.28) metal.add(new T.CylinderGeometry(0.055, 0.055, up - 0.04, 6, 1, true), '#4bb0b0', x + 0.08, low + up / 2, z);
    b.box(frame, x + 0.03, low, zm, 0.2, 0.16, z1 - z0, 0.03); b.box(stone, x + 0.05, 0.12, zm, 0.2, 0.3, z1 - z0, 0.03);
    for (const [y, h] of [[1.75, 1.7], [5.05, 1.5]]) for (const z of [zm - 2.4, zm + 2.4]) {
      glass.plain('#54758f', x + 0.09, y, z, 0.06, h, 1.5);
      for (const s of [-1, 1]) { b.box(frame, x + 0.13, y, z + s * 0.77, 0.16, h + 0.16, 0.13, 0.02); b.box(frame, x + 0.13, y + s * (h / 2 + 0.02), z, 0.16, 0.13, 1.68, 0.02); }
      b.box(frame, x + 0.12, y, z, 0.12, h, 0.07, 0.015); b.box(stone, x + 0.17, y - h / 2 - 0.1, z, 0.26, 0.08, 1.8, 0.02);
    }
    const wall = slab([[-half + 0.05, 0], [half - 0.05, 0], [0, S.rise - 0.1]], 0.34, 0.02);
    b.add(wall, white, x - 0.1, S.wall, zm, { ry: PI / 2 }); b.add(wall, white, S.x0 + 0.1, S.wall, zm, { ry: PI / 2 });
    glass.add(new T.CylinderGeometry(0.62, 0.62, 0.08, 28).rotateZ(PI / 2), '#54758f', x + 0.09, S.wall + 1.05, zm);
    b.add(new T.TorusGeometry(0.66, 0.09, 8, 32).rotateY(PI / 2), frame, x + 0.12, S.wall + 1.05, zm);
  }
  // roofs of ribbed iron
  const roof = (cx, cz, run, long, rise, y, along, tone, rib) => { // two slopes; `along` 0: the ridge along x, 1: along z
    const angle = atan2(rise, run), length = hypot(rise, run) + 0.55;
    for (const s of [-1, 1]) {
      const g = roundBox(along ? length : long, 0.16, along ? long : length, 0.05, 1);
      const out = (run / 2 + 0.2) * s, high = y + rise / 2 - 0.02;
      const o = along ? { rz: -s * angle } : { rx: s * angle };
      metal.add(g, tone, cx + (along ? out : 0), high, cz + (along ? 0 : out), o);
      for (let u = -long / 2 + 0.2; u < long / 2; u += 0.42) {
        const line = new T.CylinderGeometry(0.045, 0.045, length, 6, 1, true);
        line.rotateZ(along ? PI / 2 : 0); if (!along) line.rotateX(PI / 2);
        line.translate(along ? 0 : u, 0.09, along ? u : 0);
        metal.add(line, rib, cx + (along ? out : 0), high, cz + (along ? 0 : out), o);
      }
      const eave = run + 0.52; // the gutter and the white board under it
      if (along) b.box(frame, cx + s * (eave - 0.1), y - 0.2, cz, 0.12, 0.24, long - 0.1, 0.03); else { b.box(frame, cx, y - 0.2, cz + s * (eave - 0.1), long - 0.1, 0.24, 0.12, 0.03); metal.stick('#eef0ee', [cx - long / 2 + 0.1, y - 0.16, cz + s * (eave + 0.04)], [cx + long / 2 - 0.1, y - 0.16, cz + s * (eave + 0.04)], 0.09); }
    }
    metal.add(roundBox(along ? 0.42 : long, 0.14, along ? long : 0.42, 0.05, 1), rib, cx, y + rise + 0.13, cz);
  };
  const zm = (S.z0 + S.z1) / 2, half = (S.z1 - S.z0) / 2;
  roof((S.x0 + S.x1) / 2, zm, half, S.x1 - S.x0 + 1, S.rise, S.wall, 0, red, '#d4514e');
  for (const x of [S.x0 + 0.35, mid + wide / 2 + 0.3, S.x1 - 0.35]) metal.stick('#eef0ee', [x, 0.1, S.z1 + 0.22], [x, S.wall - 0.2, S.z1 + 0.22], 0.07);
  metal.box('#8f9698', -27, S.wall + S.rise + 0.35, zm, 1.1, 1.1, 0.9, 0.06); metal.box('#c9cdcd', -14.5, S.wall + 2.5, zm + 1.3, 0.8, 0.9, 0.8, 0.06);
  // the entrance wing, yellow, with the clock
  { const z = S.z1 + 1.5, yellow = '#f0b43a', x0 = mid - wide / 2, x1 = mid + wide / 2, h = S.wall + 0.25;
    b.box(yellow, mid, h / 2, (z + S.z1) / 2 - 0.8, wide, h, z - S.z1 + 1.6, 0.05);
    b.add(slab([[-wide / 2, 0], [wide / 2, 0], [0, 2.25]], z - S.z1 + 1.6, 0.03), yellow, mid, h, (z + S.z1) / 2 - 0.8);
    roof(mid, (z + S.z1) / 2 - 2.1, wide / 2, z - S.z1 + 4.6, 2.25, h, 1, red, '#d4514e');
    // the door, its steps and its little roof
    b.box('#2d6f9f', mid, 1.42, z + 0.03, 2.5, 2.7, 0.16, 0.04);
    for (const s of [-1, 1]) { glass.plain('#54758f', mid + s * 0.58, 1.72, z + 0.12, 0.72, 1.5, 0.04); b.box(frame, mid + s * 0.58, 0.55, z + 0.12, 0.8, 0.08, 0.05, 0.02); metal.stick('#f2e8cf', [mid + s * 0.14, 1.05, z + 0.22], [mid + s * 0.14, 1.75, z + 0.22], 0.035); b.box(frame, mid + s * 1.33, 1.42, z + 0.05, 0.16, 2.84, 0.24, 0.03); }
    b.box(frame, mid, 2.82, z + 0.05, 2.82, 0.16, 0.24, 0.03); b.box('#275f89', mid, 1.42, z + 0.12, 0.05, 2.6, 0.05, 0.01);
    b.box(stone, mid, 0.08, z + 0.95, 4.2, 0.2, 1.9, 0.05); b.box(stone, mid, 0.05, z + 1.35, 4.8, 0.1, 1.9, 0.04);
    b.box(red, mid, 3.14, z + 0.85, 3.9, 0.15, 1.8, 0.06);
    for (const s of [-1, 1]) metal.stick('#fdfaf0', [mid + s * 1.75, 0.15, z + 1.55], [mid + s * 1.75, 3.1, z + 1.55], 0.07);
    for (const s of [-1, 1]) { glass.plain('#54758f', mid + s * 1.35, 4.95, z + 0.03, 1.25, 1.5, 0.06); for (const q of [-1, 1]) { b.box(frame, mid + s * 1.35 + q * 0.66, 4.95, z + 0.06, 0.12, 1.7, 0.14, 0.02); b.box(frame, mid + s * 1.35, 4.95 + q * 0.79, z + 0.06, 1.4, 0.12, 0.14, 0.02); } b.box(frame, mid + s * 1.35, 4.95, z + 0.05, 0.06, 1.5, 0.1, 0.01); b.box(stone, mid + s * 1.35, 4.06, z + 0.12, 1.6, 0.08, 0.26, 0.02); }
    b.add(new T.CylinderGeometry(0.66, 0.66, 0.14, 36).rotateX(PI / 2), frame, mid, 7.62, z + 0.03);
    b.add(new T.TorusGeometry(0.66, 0.075, 8, 40), '#2d6f9f', mid, 7.62, z + 0.1);
    for (let i = 0; i < 12; i++) b.plain('#33414d', mid + sin(i * PI / 6) * 0.5, 7.62 + cos(i * PI / 6) * 0.5, z + 0.115, 0.045, i % 3 ? 0.07 : 0.14, 0.02, { rz: -i * PI / 6 });
    b.box('#33414d', mid - 0.13, 7.72, z + 0.13, 0.07, 0.36, 0.03, 0.01, { rz: 0.92 }); b.box('#33414d', mid + 0.01, 7.42, z + 0.14, 0.05, 0.46, 0.03, 0.01);
    b.add(new T.SphereGeometry(0.06, 12, 8), red, mid, 7.62, z + 0.14);
    // SKÓLI, one colour a letter
    const word = painted(1024, 256, g => { g.clearRect(0, 0, 1024, 256); g.font = '900 200px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const wide = [...'SKÓLI'].map(c => g.measureText(c).width), gap = 58; let left = 512 - (wide.reduce((a, b) => a + b) + gap * 4) / 2; [...'SKÓLI'].forEach((c, i) => { const x = left + wide[i] / 2; left += wide[i] + gap; g.lineWidth = 26; g.strokeStyle = '#fffaf0'; g.strokeText(c, x, 140); g.fillStyle = ['#c03a3d', '#2d6f9f', '#3c8f4d', '#9a4fb0', '#d86b2a'][i]; g.fillText(c, x, 140); }); });
    const sign = new T.Mesh(new T.PlaneGeometry(3.3, 0.825), new T.MeshStandardMaterial({ map: word, transparent: true, roughness: 0.7 }));
    sign.position.set(mid, 3.66, z + 0.1); sign.receiveShadow = true; scene.add(sign);
  }
  // the school bell on its arm, by the door
  { const [x, y, z] = BELL;
    metal.add(pipe([[x, y + 0.5, z - 0.25], [x, y + 0.56, z + 0.12], [x, y + 0.44, z + 0.3]], 0.035), '#3b434a');
    metal.box('#3b434a', x, y + 0.42, z - 0.24, 0.16, 0.42, 0.06, 0.02);
    const cup = [[0.03, 0.4], [0.1, 0.385], [0.155, 0.31], [0.175, 0.18], [0.2, 0.07], [0.255, 0], [0.225, 0.0], [0.15, 0.14], [0.02, 0.33]].map(([a, c]) => new T.Vector2(a, c));
    metal.add(new T.LatheGeometry(cup, 28), '#e2b13c', x, y, z + 0.3); metal.ball('#7d5a22', x, y + 0.0, z + 0.3, 0.055); }
  // planters with flowers either side of the door
  const flowers = [];
  for (const x of [mid - 3.6, mid + 3.6, -13, -30]) { b.box('#a5683c', x, 0.27, S.z1 + 0.95, 1.7, 0.54, 0.62, 0.05); b.box('#4a3524', x, 0.52, S.z1 + 0.95, 1.56, 0.06, 0.5, 0.02); for (let i = 0; i < 16; i++) flowers.push([x - 0.7 + (i % 8) * 0.2, 0.53, S.z1 + 0.82 + (i > 7 ? 0.25 : 0), FUN[(i * 5 + floor(x)) % 6 < 0 ? 0 : (i * 5 + abs(floor(x))) % 6]]); }
  for (const [x, y, z, tone] of flowers) { const h = 0.2 + 0.1 * abs(sin(x * 9 + z)); b.stick('#5b8f3e', [x, y, z], [x + 0.02, y + h, z], 0.012); b.ball('#4f8437', x, y + 0.07, z, 0.075, { scale: [1, 0.8, 1] }); for (let k = 0; k < 6; k++) b.ball(tone, x + 0.02 + cos(k * 1.05) * 0.05, y + h + sin(k * 1.05) * 0.05, z + 0.02, 0.034); b.ball('#fff0b8', x + 0.02, y + h, z + 0.045, 0.032); }

  // --- the kerb round the asphalt and the strip's edges -------------------------------------------------------------------------------
  { const { x0, x1, z0, z1, round: r } = YARD, kerb = (x, z, turn, long = 0.98) => b.box('#d3cec2', x, 0.035, z, long, 0.17, 0.16, 0.03, { ry: turn });
    for (let x = x0 + r + 0.5; x < x1 - r; x += 1) { if (!(x > S.x0 - 1 && x < S.x1 + 1)) kerb(x, z0, 0); kerb(x, z1, 0); }
    for (let z = z0 + r + 0.5; z < z1 - r; z += 1) { kerb(x0, z, PI / 2); kerb(x1, z, PI / 2); }
    for (const [cx, cz, a0] of [[x0 + r, z0 + r, PI], [x1 - r, z0 + r, PI * 1.5], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, PI / 2]]) for (let i = 0; i < 8; i++) { const a = a0 + (i + 0.5) * PI / 16; kerb(cx + cos(a) * r, cz + sin(a) * r, -a + PI / 2, 0.96); }
  }

  // --- the pencil fence ---------------------------------------------------------------------------------------------------------------
  const pencil = (x, z, h, r, tone) => {
    const y = heightAt(x, z);
    b.add(new T.CylinderGeometry(r, r, h, 6), tone, x, y + h / 2, z, { ry: x }); b.add(new T.ConeGeometry(r, r * 2.1, 6), '#f0d7a8', x, y + h + r * 1.05, z, { ry: x }); b.add(new T.ConeGeometry(r * 0.36, r * 0.76, 6), tone, x, y + h + r * 1.74, z, { ry: x });
  };
  const fence = (ax, az, bx, bz) => {
    const long = hypot(bx - ax, bz - az), n = Math.round(long / 2.3), turn = -atan2(bz - az, bx - ax);
    for (let i = 0; i <= n; i++) pencil(ax + (bx - ax) * i / n, az + (bz - az) * i / n, 1.12, 0.105, FUN[i % 6]);
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, x = ax + (bx - ax) * (u0 + u1) / 2, z = az + (bz - az) * (u0 + u1) / 2, y0 = heightAt(ax + (bx - ax) * u0, az + (bz - az) * u0), y1 = heightAt(ax + (bx - ax) * u1, az + (bz - az) * u1);
      for (const h of [0.34, 0.84]) b.box('#b98552', x, (y0 + y1) / 2 + h, z, long / n, 0.09, 0.05, 0.015, { ry: turn, rz: atan2(y1 - y0, long / n) });
      for (let k = 1; k < 7; k++) { const u = u0 + (u1 - u0) * k / 7, px = ax + (bx - ax) * u, pz = az + (bz - az) * u; b.box(k % 2 ? '#dcae74' : '#d3a267', px, heightAt(px, pz) + 0.53, pz + 0.045, 0.17, 0.96, 0.035, 0.012, { ry: turn }); }
    }
  };
  fence(-10.2, -23.6, 47, -23.6); fence(47, -23.6, 47, 17); fence(-34, -23.6, -46, -23.6); fence(-46, -23.6, -46, 17);

  b.box('#bdb8ac', SHED.x - 0.6, 0.02, SHED.z + 0.35, SHED.w + 3.4, 0.12, 3.9, 0.03); // the slab it stands on
  // --- the bicycle shed ---------------------------------------------------------------------------------------------------------------
  { const { x, z, w, h } = SHED, y = 0;
    for (let i = 0; i < 4; i++) { const px = x - w / 2 + 0.25 + i * (w - 0.5) / 3; metal.add(pipe([[px, 0, z - 1.0], [px, h - 0.25, z - 1.0], [px, h + 0.1, z - 0.6], [px, h + 0.24, z + 0.5], [px, h + 0.2, z + 1.05]], 0.055, { steps: 30 }), '#f7f4ea'); }
    const arch = []; for (let i = 0; i <= 14; i++) { const u = i / 14; arch.push([-1.15 + u * 2.45, h + 0.05 + sin(u * PI * 0.62) * 0.36 - (1 - u) ** 3 * 0.25]); }
    const sheet = [...arch, ...[...arch].reverse().map(([a, c]) => [a, c + 0.07])];
    metal.add(slab(sheet.map(([a, c]) => [-a, c]).reverse(), w + 0.3, 0.01), '#2f8d90', x, y, z, { ry: PI / 2 });
    for (let u = -w / 2; u <= w / 2 + 0.01; u += 0.36) metal.add(pipe(arch.filter((_, i) => i % 2 === 0).map(([a, c]) => [x + u, c + 0.09, z + a]), 0.035, { steps: 14, sides: 6 }), '#46a9aa');
    for (let i = 0; i < 9; i++) b.box(i % 2 ? '#d7a86d' : '#cf9d60', x, 0.3 + i * 0.19, z - 1.06, w, 0.15, 0.04, 0.012);
    for (let i = 0; i < 7; i++) metal.add(pipe([[x - w / 2 + 0.9 + i * 1.12, 0, z + 0.55], [x - w / 2 + 0.9 + i * 1.12, 0.62, z + 0.55], [x - w / 2 + 1.12 + i * 1.12, 0.62, z + 0.55], [x - w / 2 + 1.12 + i * 1.12, 0, z + 0.55]], 0.024, { steps: 18 }), '#c8ced0');
    const bike = (bx, tone, lean, size = 1) => {
      const at = (u, q, s = 0) => [bx + s + lean * q, q * size, z + 0.12 + u * size], R = 0.29;
      for (const u of [-0.48, 0.48]) { b.add(new T.TorusGeometry(R * size, 0.028, 8, 28).rotateY(PI / 2), '#2a2e33', ...at(u, R)); metal.add(new T.TorusGeometry((R - 0.035) * size, 0.012, 6, 28).rotateY(PI / 2), '#d7dcde', ...at(u, R)); for (let i = 0; i < 6; i++) metal.stick('#d7dcde', at(u, R), at(u + cos(i * PI / 3) * R * 0.92, R + sin(i * PI / 3) * R * 0.92), 0.005); }
      const f = (p, q, r = 0.024) => metal.stick(tone, p, q, r);
      f(at(-0.48, R), at(-0.12, 0.27)); f(at(-0.12, 0.27), at(-0.22, 0.68)); f(at(-0.48, R), at(-0.2, 0.62)); f(at(-0.12, 0.27), at(0.3, 0.6)); f(at(-0.2, 0.62), at(0.29, 0.66)); f(at(0.48, R), at(0.27, 0.78)); f(at(0.27, 0.78), at(0.25, 0.86));
      b.box('#2a2e33', ...at(-0.23, 0.72), 0.12, 0.05, 0.22, 0.02); metal.stick('#2a2e33', at(0.24, 0.87, -0.22), at(0.24, 0.87, 0.22), 0.017); for (const s of [-1, 1]) metal.stick(FUN[1], at(0.2, 0.87, s * 0.23), at(0.15, 0.86, s * 0.25), 0.024);
    };
    bike(x - 3.2, '#e4484d', 0.06); bike(x - 2.1, '#3f9fd8', -0.05, 0.92); bike(x - 0.95, '#f2b233', 0.07); bike(x + 1.35, '#58ab4c', -0.06, 1.05); bike(x + 2.5, '#ef7fb0', 0.05, 0.9);
  }

  // --- things to play on ----------------------------------------------------------------------------------------------------------------
  // the basketball hoop
  const board = new T.Group();
  { const x = 0, z = 0, b = builder(paint()), metal = builder(paint({ roughness: 0.42, metalness: 0.15 }));
    metal.add(pipe([[x + 0.55, 0, z], [x + 0.55, 2.3, z], [x + 0.2, 3.0, z], [x - 0.75, 3.12, z]], 0.075, { steps: 40 }), '#3d6f9e');
    b.box('#fffdf6', x - 0.8, 3.35, z, 0.07, 1.05, 1.7, 0.03); for (const [y, h, w] of [[3.8, 0.06, 1.6], [2.9, 0.06, 1.6]]) b.plain(red, x - 0.845, y, z, 0.012, h, w); for (const s of [-1, 1]) { b.plain(red, x - 0.845, 3.35, z + s * 0.79, 0.012, 0.92, 0.06); b.plain(red, x - 0.845, 3.29, z + s * 0.29, 0.012, 0.42, 0.045); } for (const y of [3.07, 3.5]) b.plain(red, x - 0.845, y, z, 0.012, 0.045, 0.6);
    metal.add(new T.TorusGeometry(0.235, 0.02, 8, 32).rotateX(PI / 2), '#ef6a2c', x - 1.1, 3.05, z);
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const a = i * PI / 6, c = a + s * 0.42; b.stick('#fffaf0', [x - 1.1 + cos(a) * 0.23, 3.04, z + sin(a) * 0.23], [x - 1.1 + cos(c) * 0.14, 2.62, z + sin(c) * 0.14], 0.0075); }
    b.mesh('hoop', board); metal.mesh('hoop pole', board); board.position.set(HOOP.x, 0, HOOP.z); board.rotation.y = PI / 2; scene.add(board); }
  // the swings
  { const x = 29, z = -8.4, w = 4.2, h = 2.35;
    for (const s of [-1, 1]) for (const q of [-1, 1]) metal.stick('#f2b233', [x + s * (w / 2 + 0.25), 0, z + q * 1.05], [x + s * w / 2, h, z], 0.06);
    metal.stick(red, [x - w / 2 - 0.12, h, z], [x + w / 2 + 0.12, h, z], 0.075);
    for (const [u, a, tone] of [[-1.0, 0.16, '#3f9fd8'], [1.0, -0.1, '#58ab4c']]) { const L = 1.82, sy = h - cos(a) * L, sz = z + sin(a) * L; for (const s of [-1, 1]) metal.stick('#59616a', [x + u + s * 0.24, h - 0.05, z], [x + u + s * 0.24, sy, sz], 0.014); b.box(tone, x + u, sy, sz, 0.56, 0.05, 0.24, 0.02, { rx: a }); } }
  // two lamp posts, bins and a bench
  for (const [x, z] of [[-8.4, -10.2], [26, -13.2]]) { metal.add(pipe([[x, 0, z], [x, 4.0, z], [x + 0.1, 4.45, z + 0.2], [x + 0.2, 4.5, z + 0.75]], 0.055, { steps: 30 }), '#48525c'); b.box('#fff6da', x + 0.21, 4.47, z + 0.92, 0.22, 0.09, 0.42, 0.04); }
  for (const [i, tone] of ['#3f9fd8', '#58ab4c', '#e4a72f'].entries()) { b.box(tone, 11.6 + i * 0.74, 0.56, -13.3, 0.62, 0.94, 0.6, 0.06); b.box('#39424a', 11.6 + i * 0.74, 1.06, -13.3, 0.66, 0.1, 0.64, 0.04); }
  { const x = -5.6, z = -13.2; for (let i = 0; i < 3; i++) { b.box('#c98a4e', x, 0.45, z + i * 0.15 - 0.15, 2.1, 0.05, 0.125, 0.015); b.box('#c98a4e', x, 0.62 + i * 0.15, z - 0.28 - i * 0.03, 2.1, 0.115, 0.045, 0.015); } for (const s of [-1, 1]) { b.box('#48525c', x + s * 0.8, 0.22, z, 0.08, 0.44, 0.5, 0.02); b.box('#48525c', x + s * 0.8, 0.65, z - 0.33, 0.07, 0.62, 0.06, 0.02); } }

  // the flag: a pole, and the cloth on it (it moves)
  metal.stick('#fdfaf2', [-7.4, 0, -20.6], [-7.4, 6.75, -20.6], 0.075, 0.045); metal.ball('#e7c65b', -7.4, 6.82, -20.6, 0.11);
  const cloth = painted(500, 360, (g, w, h) => { const u = w / 25; g.fillStyle = '#02529c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(7 * u, 0, 4 * u, h); g.fillRect(0, 7 * u, w, 4 * u); g.fillStyle = '#dc1e35'; g.fillRect(8 * u, 0, 2 * u, h); g.fillRect(0, 8 * u, w, 2 * u); });
  const flagShape = new T.PlaneGeometry(2.1, 1.51, 30, 12).translate(1.05, 0, 0), still = flagShape.attributes.position.array.slice();
  const flag = new T.Mesh(flagShape, new T.MeshStandardMaterial({ map: cloth, side: T.DoubleSide, roughness: 0.85 }));
  flag.position.set(-7.34, 5.88, -20.6); flag.castShadow = flag.receiveShadow = true;
  scene.add(flag);

  // the seesaw: a stand, and the plank that rocks
  const { x: sx, z: sz, long, high } = SEESAW;
  const seesaw = new T.Group(), stand = builder(paint({ roughness: 0.42, metalness: 0.15 }));
  stand.stick('#48525c', [sx, 0, sz - 0.34], [sx, high, sz - 0.12], 0.055); stand.stick('#48525c', [sx, 0, sz + 0.34], [sx, high, sz + 0.12], 0.055); stand.stick('#48525c', [sx, high, sz - 0.2], [sx, high, sz + 0.2], 0.07);
  stand.mesh('seesaw stand', seesaw); scene.add(seesaw);
  const plank = new T.Group();
  { const p = builder(paint({ roughness: 0.55 }));
    p.box('#e4484d', 0, 0.09, 0, long, 0.1, 0.28, 0.04);
    for (const s of [-1, 1]) { p.box('#3f9fd8', s * (long / 2 - 0.22), 0.165, 0, 0.36, 0.06, 0.34, 0.03); const h = s * (long / 2 - 0.55); p.stick('#fffaf0', [h, 0.12, 0], [h, 0.42, 0], 0.025); p.stick('#fffaf0', [h, 0.42, -0.17], [h, 0.42, 0.17], 0.025); }
    p.mesh('seesaw plank', plank); }
  plank.position.set(sx, high, sz); plank.rotation.z = 0.2;
  seesaw.add(plank);

  b.mesh('yard', scene); metal.mesh('yard metal', scene); glass.mesh('yard glass', scene);
  return {
    plank,
    /** The whole seesaw; its position moves it from where it stands (SEESAW). */
    seesaw,
    /** What the wind moves, at a moment of the film. */
    update(t) {
      const p = flagShape.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = still[i * 3], y = still[i * 3 + 1], k = x / 2.1; p.setXYZ(i, x * (1 - 0.05 * k), y - 0.26 * k * k + 0.05 * k * sin(t * 2.1), 0.27 * k * sin(x * 2.7 - t * 5.2 + y * 0.5) + 0.1 * k * sin(x * 5.1 - t * 7.7)); }
      p.needsUpdate = true; flagShape.computeVertexNormals();
    },
  };
}
