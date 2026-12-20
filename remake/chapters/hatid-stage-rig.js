// Concert stage architecture, overhead lighting truss + spotlight cans, and Flugeðla's real animated DJ booth for Stjörnuhátíðin
// (`?chapter=veisla`). Bake Blender paint and moving fixtures into 1 draw call each (Stage platform + Stage dj), zero
// shadows cast, deterministic from the song's beat, and pre-warmed by stageWarmers so zero shaders compile on the party's first frame.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const linear = new THREE.Color();

/**
 * Tiny indexed vertex-coloured mesh builder supporting an extra 4-component custom shader attribute `aFx` (vec4).
 * Every helper produces outward-facing CCW triangles in a right-handed coordinate system.
 */
function createBuilder() {
  const pos = [], col = [], fx = [], idx = [];
  const push = (x, y, z, hex, a = 0, b = 0, c = 0, d = 0) => {
    const i = pos.length / 3;
    pos.push(x, y, z);
    linear.set(hex);
    col.push(linear.r, linear.g, linear.b);
    fx.push(a, b, c, d);
    return i;
  };
  const quad = (a, b, c, d) => { idx.push(a, b, c, a, c, d); };
  const tri = (a, b, c) => { idx.push(a, b, c); };

  // Axis-aligned or Y-rotated / Euler-rotated box centred at (cx, cy, cz) with size (sx, sy, sz)
  const addBox = (cx, cy, cz, sx, sy, sz, hex, f = [0, 0, 0, 0], { rx = 0, ry = 0, rz = 0, faceHex = null, faceFx = null } = {}) => {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const e = (rx || ry || rz) ? new THREE.Euler(rx, ry, rz, 'YXZ') : null;
    const q = e ? new THREE.Quaternion().setFromEuler(e) : null;
    const v = new THREE.Vector3();
    const faces = [
      // +Z (front), -Z (back), +X (right), -X (left), +Y (top), -Y (bottom)
      { k: 'front', pts: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
      { k: 'back', pts: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
      { k: 'right', pts: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
      { k: 'left', pts: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
      { k: 'top', pts: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
      { k: 'bottom', pts: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    ];
    for (const face of faces) {
      const h = (faceHex && faceHex[face.k]) || hex;
      const g = (faceFx && faceFx[face.k]) || f;
      const ids = face.pts.map(([x, y, z]) => {
        v.set(x, y, z);
        if (q) v.applyQuaternion(q);
        return push(cx + v.x, cy + v.y, cz + v.z, h, g[0], g[1], g[2], g[3]);
      });
      quad(ids[0], ids[1], ids[2], ids[3]);
    }
  };

  // Tapered cylinder / frustum between two 3D points `p0` and `p1`, optional end caps
  const addTube = (p0, p1, r0, r1, segs, hex, f = [0, 0, 0, 0], { cap0 = false, cap1 = false, cap1Hex = null, cap1Fx = null } = {}) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const axis = b.clone().sub(a);
    const len = axis.length();
    if (len < 1e-5) return;
    const dir = axis.clone().divideScalar(len);
    const up = Math.abs(dir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(up, dir).normalize();
    const w = new THREE.Vector3().crossVectors(dir, u).normalize();
    const ring0 = [], ring1 = [];
    for (let k = 0; k < segs; k++) {
      const ang = (k / segs) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = u.x * ca + w.x * sa, ny = u.y * ca + w.y * sa, nz = u.z * ca + w.z * sa;
      ring0.push(push(a.x + nx * r0, a.y + ny * r0, a.z + nz * r0, hex, f[0], f[1], f[2], f[3]));
      ring1.push(push(b.x + nx * r1, b.y + ny * r1, b.z + nz * r1, hex, f[0], f[1], f[2], f[3]));
    }
    for (let k = 0; k < segs; k++) {
      const n = (k + 1) % segs;
      quad(ring0[k], ring0[n], ring1[n], ring1[k]);
    }
    if (cap0) {
      const c0 = push(a.x, a.y, a.z, hex, f[0], f[1], f[2], f[3]);
      const rim0 = [];
      for (let k = 0; k < segs; k++) {
        const ang = (k / segs) * TAU;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        rim0.push(push(a.x + (u.x * ca + w.x * sa) * r0, a.y + (u.y * ca + w.y * sa) * r0, a.z + (u.z * ca + w.z * sa) * r0, hex, f[0], f[1], f[2], f[3]));
      }
      for (let k = 0; k < segs; k++) tri(c0, rim0[(k + 1) % segs], rim0[k]);
    }
    if (cap1) {
      const ch = cap1Hex || hex;
      const cf = cap1Fx || f;
      const c1 = push(b.x, b.y, b.z, ch, cf[0], cf[1], cf[2], cf[3]);
      const rim1 = [];
      for (let k = 0; k < segs; k++) {
        const ang = (k / segs) * TAU;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        rim1.push(push(b.x + (u.x * ca + w.x * sa) * r1, b.y + (u.y * ca + w.y * sa) * r1, b.z + (u.z * ca + w.z * sa) * r1, ch, cf[0], cf[1], cf[2], cf[3]));
      }
      for (let k = 0; k < segs; k++) tri(c1, rim1[k], rim1[(k + 1) % segs]);
    }
  };

  // Flat horizontal ring (annulus) facing +Y, centred at (cx, y, cz)
  const addRingY = (cx, y, cz, rIn, rOut, segs, hex, f = [0, 0, 0, 0]) => {
    const inner = [], outer = [];
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      inner.push(push(cx + ca * rIn, y, cz + sa * rIn, hex, f[0], f[1], f[2], f[3]));
      outer.push(push(cx + ca * rOut, y, cz + sa * rOut, hex, f[0], f[1], f[2], f[3]));
    }
    for (let k = 0; k < segs; k++) {
      const n = (k + 1) % segs;
      quad(inner[k], inner[n], outer[n], outer[k]);
    }
  };

  // Build an open triangular concert truss between start/end arrays of 3 corner chords, with zigzag cross-bracing
  const addTruss = (sections, chordR, braceR, chordHex, braceHex, accentAt = []) => {
    const nSec = sections.length;
    for (let s = 0; s < nSec - 1; s++) {
      const A = sections[s], B = sections[s + 1];
      for (let c = 0; c < 3; c++) {
        addTube(A[c], B[c], chordR, chordR, 3, chordHex);
        const cn = (c + 1) % 3;
        // Alternate diagonal direction per bay for authentic concert-truss lattice look
        const d0 = (s + c) % 2 === 0 ? A[c] : A[cn];
        const d1 = (s + c) % 2 === 0 ? B[cn] : B[c];
        addTube(d0, d1, braceR, braceR, 3, braceHex);
      }
      // End cross-frame ring on accent sections
      if (accentAt.includes(s)) {
        for (let c = 0; c < 3; c++) addTube(A[c], A[(c + 1) % 3], braceR * 1.35, braceR * 1.35, 3, '#b8c4cc', [0.75, 0, 0, 0]);
      }
    }
  };

  const toGeometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // All props share the existing lighting passes. The vertex callback bakes
  // position, tint and motion weights once, even for the six separate lamps.
  const prop = (model, place) => {
    const first = pos.length / 3;
    const { x, rgb, index, size, floor } = model;
    for (let i = 0; i < x.length; i += 3) {
      const colour = linear.setRGB(rgb[i], rgb[i+1], rgb[i+2], THREE.SRGBColorSpace);
      const [point, weights] = place(x[i]/size.x, (x[i+1]-floor)/size.y, x[i+2]/size.z, colour);
      pos.push(...point);
      col.push(colour.r, colour.g, colour.b);
      fx.push(...weights);
    }
    for (const i of index) idx.push(first + i);
  };
  return { prop, push, quad, tri, addBox, addTube, addRingY, addTruss, toGeometry, get triangles() { return idx.length / 3; } };
}

/**
 * Superellipse point at angle `a` for a rounded-rectangle concert stage footprint (broader flat front & wings than an oval).
 */
function superPt(a, rx, rz, p = 3.0) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const exp = 2 / p;
  return [
    Math.sign(ca) * (Math.abs(ca) ** exp) * rx,
    Math.sign(sa) * (Math.abs(sa) ** exp) * rz,
  ];
}

/** Overhead spotlight fixture specs in stage local coordinates (x along stage width, z toward front/audience). */
export const OVERHEAD_LAMPS = [
  { x: -6.3, aim: [-3.4, 0, 0.2], kind: 'band' },
  { x: -3.2, aim: [-2.8, 0, -0.2], kind: 'sloedla' },
  { x: -0.7, aim: [-1.4, 0, 1.2], kind: 'band' },
  { x: 1.6, aim: [1.8, 0, 1.4], kind: 'band' },
  { x: 4.4, aim: [4.8, 0, 1.3], kind: 'flugedla' },
  { x: 6.5, aim: [4.8, 0, 2.3], kind: 'flugedla' },
];

/** Arch spine height `y` in stage local coordinates at horizontal position `x ∈ [-8.55, +8.55]`. */
function archY(x, spanX = 8.55, sideY = 7.15, crownY = 7.88) {
  const u = Math.min(1, Math.abs(x) / spanX);
  return sideY + (crownY - sideY) * (1 - u * u);
}

/**
 * Builds the complete rising concert stage (`'Stage platform'`):
 * - Two-tier rounded-rectangle stage deck with planked flooring, glowing edge rims, and central 3-step front concert staircase
 * - 7 warm front stage footlights along the front apron
 * - Low rear stage balustrade (keeps sky & constellations completely unobstructed)
 * - Left & right concert PA speaker stacks with beat-pulsing woofer rings
 * - Left & right open-lattice concert lighting truss towers + sweeping overhead arched gantry + 6-point star-festival crest
 * - 6 hanging overhead stage spotlight fixtures (+ 2 side-wash cans on the towers) with glowing lenses & world beam origins
 */
export function createConcertStage(world, { platform, stageDir, initialHue }) {
  const b = createBuilder();
  const [sx, sz] = stageDir;
  const across = [-sz, sx];
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(across[0], 0, across[1]),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(-sx, 0, -sz),
  );

  // 1. Two-tier rounded concert deck (upper tier y = 0..-step-0.12; lower grand surround step y = -step..-skirt)
  const SEGS = 28;
  const addTier = (rx, rz, yTop, yBot, rimBand, topHex, plankAltHex, bevelHex, wallHex, isTop) => {
    const outer = Array.from({ length: SEGS }, (_, k) => superPt((k / SEGS) * TAU, rx, rz, 3.0));
    const inner = Array.from({ length: SEGS }, (_, k) => superPt((k / SEGS) * TAU, rx - 0.36, rz - 0.30, 3.0));
    const skirt = Array.from({ length: SEGS }, (_, k) => superPt((k / SEGS) * TAU, rx + 0.38, rz + 0.34, 3.0));
    const center = b.push(0, yTop, 0, topHex);
    const iTop = inner.map(([x, z], k) => b.push(x, yTop, z, k % 2 ? topHex : plankAltHex));
    const iLip = outer.map(([x, z]) => b.push(x, yTop - 0.04, z, bevelHex, 0.25));
    const iGlow = outer.map(([x, z]) => b.push(x * 1.012, yTop - rimBand, z * 1.012, bevelHex, 1.0));
    const iWallTop = outer.map(([x, z]) => b.push(x * 1.018, yTop - rimBand - 0.08, z * 1.018, wallHex, 0.12));
    const iWallBot = skirt.map(([x, z]) => b.push(x, yBot, z, '#2c3135'));
    for (let k = 0; k < SEGS; k++) {
      const n = (k + 1) % SEGS;
      b.tri(center, iTop[n], iTop[k]);
      b.quad(iTop[k], iTop[n], iLip[n], iLip[k]);
      b.quad(iLip[k], iLip[n], iGlow[n], iGlow[k]);
      b.quad(iGlow[k], iGlow[n], iWallTop[n], iWallTop[k]);
      b.quad(iWallTop[k], iWallTop[n], iWallBot[n], iWallBot[k]);
    }
    if (isTop) {
      // Subtle alternating concert plank inlay bands across the flat stage deck (y = +0.008) + bronze trim rail
      const planks = 12;
      for (let i = 0; i < planks; i++) {
        const z0 = -rz * 0.80 + (i / planks) * rz * 1.60;
        const z1 = -rz * 0.80 + ((i + 0.84) / planks) * rz * 1.60;
        const zMid = (z0 + z1) / 2;
        const u = Math.min(0.95, Math.abs(zMid) / rz);
        const halfW = rx * Math.max(0.2, (1 - u ** 3.0) ** (1 / 3.0)) - 0.48;
        const pHex = i % 2 === 0 ? '#5c6066' : '#50555c';
        const p0 = b.push(-halfW, yTop + 0.008, z1, pHex);
        const p1 = b.push(halfW, yTop + 0.008, z1, pHex);
        const p2 = b.push(halfW, yTop + 0.008, z0, pHex);
        const p3 = b.push(-halfW, yTop + 0.008, z0, pHex);
        b.quad(p0, p1, p2, p3);
      }
    }
  };
  addTier(platform.rx, platform.rz, 0, -(platform.step + 0.14), 0.17, '#60666c', '#545b61', '#949ca4', '#444b52', true);
  addTier(platform.rx + platform.stepOut, platform.rz + platform.stepOut, -platform.step, -platform.skirt, 0.15, '#4b545a', '#424b50', '#7e8891', '#363d42', false);

  // 2. Central 3-step front concert staircase descending from upper deck (z = +rz) toward the dance floor
  const stairW = 4.6;
  for (let s = 0; s < 3; s++) {
    const sy = -(s + 1) * (platform.height / 3);
    const treadH = platform.height / 3 + 0.04;
    const zCenter = platform.rz + 0.35 + s * 0.62;
    b.addBox(0, sy + treadH / 2, zCenter, stairW + s * 0.35, treadH, 0.68, '#5a6269', [0, 0, 0, 0], {
      faceHex: { top: '#6d757c', front: '#4a5258' },
    });
    // Glowing step-edge riser strip
    b.addBox(0, sy + treadH - 0.04, zCenter + 0.345, stairW + s * 0.32, 0.065, 0.03, '#b8c4cc', [0.9, 0, 0, 0]);
  }
  // Low angled stone/bronze stair cheek walls flush with the upper stage deck
  for (const side of [-1, 1]) {
    b.addBox(side * (stairW / 2 + 0.32), -platform.height * 0.62, platform.rz + 0.96, 0.26, platform.height * 0.76, 1.92, '#4c535a', [0, 0, 0, 0], {
      rx: 0.30,
      faceHex: { top: '#8c8372' },
    });
  }

  // 3. Six warm concert footlight wedges along the front stage lip (clear of the DJ booth front!)
  for (const fx of [-6.2, -4.1, -1.9, 0.3, 2.3, 6.8]) {
    const u = Math.min(0.92, Math.abs(fx) / platform.rx);
    const fz = platform.rz * ((1 - u ** 3.0) ** (1 / 3.0)) - 0.38;
    const yaw = -Math.atan2(fx * 0.35, 6);
    b.addBox(fx, 0.13, fz, 0.52, 0.22, 0.36, '#363b42', [0, 0, 0, 0], { ry: yaw, rx: 0.22 });
    // Glowing footlight diffuser facing up/back toward the performers
    b.addBox(fx, 0.21, fz - 0.10, 0.42, 0.10, 0.12, '#fff5dc', [0.25, 1.35, 0, 0], { ry: yaw, rx: -0.45 });
  }

  // 4. Low rear concert balustrade / safety rail (height 0.78 m — never blocks constellations or moon)
  const railPts = [];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + 0.26 + (i / 8) * (Math.PI - 0.52); // back arc (-Z)
    const [rx, rz] = superPt(a, platform.rx - 0.45, platform.rz - 0.42, 3.0);
    railPts.push([rx, rz]);
    b.addTube([rx, 0, rz], [rx, 0.78, rz], 0.055, 0.045, 5, '#525860');
    b.addBox(rx, 0.82, rz, 0.11, 0.08, 0.11, '#d2c29c', [0.4, 0.45, 0, 0]);
  }
  for (let i = 0; i < railPts.length - 1; i++) {
    const [x0, z0] = railPts[i], [x1, z1] = railPts[i + 1];
    b.addTube([x0, 0.74, z0], [x1, 0.74, z1], 0.04, 0.04, 5, '#6c747e');
    b.addTube([x0, 0.38, z0], [x1, 0.38, z1], 0.028, 0.028, 4, '#565d66');
  }

  // 5. Left & right concert PA speaker stacks (bass sub + angled mid/high top cabinet, clear of Slóeðla & DJ booth)
  const speakers = [
    { x: -7.75, z: 1.45, yaw: 0.34 },
    { x: 7.95, z: 1.45, yaw: -0.34 },
  ];
  const low = world.q?.name === 'low';
  const fossil = world.forestModels?.get('kudungur')?.[low ? 2 : 1];
  const flower = world.forestModels?.get('blomaljos')?.[low ? 2 : 1];
  for (const sp of speakers) {
    const cy = Math.cos(sp.yaw), sy = Math.sin(sp.yaw);
    const toLocal = (lx, ly, lz) => [sp.x + lx * cy + lz * sy, ly, sp.z - lx * sy + lz * cy];
    if (fossil) {
      b.prop(fossil, (x, y, z, colour) => {
        const front = Math.max(0, z * 2);
        const shell = front * Math.max(0, Math.min(1, (0.32 - Math.hypot(x*.68, y-.34)) * 12));
        const gold = Math.max(0, colour.r - colour.b);
        const gem = Math.max(0, colour.g - colour.r);
        colour.multiplyScalar(1.47);
        return [toLocal(x*1.72, y*2.65, z*1.24),
          [.033*front + gem*.77 + shell*.105, gold*.34, -shell, -1.-z]];
      });
      continue;
    }
    // Lower sub cabinet
    b.addBox(sp.x, 0.68, sp.z, 1.38, 1.36, 0.98, '#2d3138', [0, 0, 0, 0], {
      ry: sp.yaw,
      faceHex: { front: '#1f2329', top: '#4a5159', left: '#3c424b', right: '#3c424b' },
    });
    // Upper array cabinet
    b.addBox(sp.x, 1.90, sp.z - 0.04, 1.24, 1.04, 0.86, '#323740', [0, 0, 0, 0], {
      ry: sp.yaw,
      faceHex: { front: '#22262c', top: '#545b64' },
    });
    // Vertical brushed-bronze accent trims on front corners of speaker stack
    for (const side of [-0.62, 0.62]) {
      const p0 = toLocal(side, 0.06, 0.49), p1 = toLocal(side, 2.38, 0.44);
      b.addTube(p0, p1, 0.045, 0.04, 5, '#a89268', [0.35, 0, 0, 0]);
    }
    // Glowing woofer & tweeter rings on front face (pulse with the band hue!)
    for (const [wy, wr, glow] of [[0.68, 0.42, [0.95, 0.15, 0, 0]], [1.68, 0.28, [0.85, 0.2, 0, 0]], [2.16, 0.18, [0.5, 0.55, 0, 0]]]) {
      const f0 = toLocal(0, wy, 0.48), f1 = toLocal(0, wy, 0.54);
      b.addTube(f0, f1, wr, wr * 0.94, 8, '#c8d2dc', glow, { cap1: true, cap1Hex: '#1b1f25', cap1Fx: [0.18, 0, 0, 0] });
    }
  }

  // 6. Left & right open-lattice concert lighting truss towers + sweeping arched overhead lighting gantry
  const spanX = 8.55;
  const towerZ = -1.35;
  const towerH = 7.20;
  const tw = 0.58;
  for (const side of [-1, 1]) {
    const tx = side * spanX;
    // Heavy carved steel/stone plinth base
    b.addBox(tx, 0.18, towerZ, 1.15, 0.36, 1.15, '#424952', [0, 0, 0, 0], { faceHex: { top: '#6d757e' } });
    b.addBox(tx, 0.37, towerZ, 1.06, 0.06, 1.06, '#b8c4cc', [0.85, 0, 0, 0]);
    // Open triangular lattice tower (6 bays)
    const bays = 6;
    const secs = Array.from({ length: bays + 1 }, (_, i) => {
      const y = 0.36 + (i / bays) * (towerH - 0.36);
      return [
        [tx - tw * 0.5, y, towerZ + tw * 0.45],
        [tx + tw * 0.5, y, towerZ + tw * 0.45],
        [tx, y, towerZ - tw * 0.52],
      ];
    });
    b.addTruss(secs, 0.055, 0.028, '#66707c', '#4c545f', [1, 3, 5]);
    // Top corner-block junction cube
    b.addBox(tx, towerH + 0.18, towerZ, 0.78, 0.78, 0.78, '#4e5660', [0, 0, 0, 0], { faceHex: { front: '#5f6873', top: '#78828d' } });
    b.addBox(tx, towerH + 0.18, towerZ + 0.40, 0.66, 0.12, 0.04, '#d8e4f0', [0.95, 0.25, 0, 0]);
    // Mid-tower side-wash spotlight can aimed inward at Slóeðla (left) & Flugeðla (right)
    const canStart = [tx - side * 0.35, 4.65, towerZ + 0.25];
    const canEnd = [tx - side * 0.82, 4.32, towerZ + 0.62];
    b.addTube([tx, 4.78, towerZ + 0.2], canStart, 0.04, 0.04, 4, '#525a64');
    b.addTube(canStart, canEnd, 0.18, 0.22, 7, '#363c44', [0.15, 0, 0, 0], {
      cap0: true,
      cap1: true,
      cap1Hex: '#fff5dc',
      cap1Fx: [0.35, 1.55, 0, 0],
    });
  }

  // Sweeping arched overhead concert lighting gantry (8 open triangular truss bays)
  const archBays = 8;
  const archZ = towerZ + 0.15;
  const archSecs = Array.from({ length: archBays + 1 }, (_, i) => {
    const x = -spanX + (i / archBays) * (spanX * 2);
    const y = archY(x, spanX, towerH, 7.88);
    return [
      [x, y - 0.26, archZ + 0.30],
      [x, y - 0.26, archZ - 0.30],
      [x, y + 0.32, archZ],
    ];
  });
  b.addTruss(archSecs, 0.058, 0.028, '#6a7480', '#4f5762', [2, 4, 6]);
  if (flower) {
    // Two tendrils, tucked into the truss so they never cover the drawings.
    for (const sign of [-1, 1]) {
      const stem = x => [x * sign, archY(x, spanX, towerH, 7.88) + .21 * Math.sin(x * 1.52), archZ + .38];
      for (let i = 1; i <= 14; i++) {
        const p = stem(i * .6);
        b.addTube(stem((i-1)*.6), p, .041, .041, 3, '#ffa536', [.12,.26,0,0]);
        if ([2,3,7,8,12,13].includes(i)) {
          b.addTube(p, [p[0]+.31*sign, p[1]+.39, p[2]], .128, .008, 3, '#ffd568', [.09,.38,0,0]);
        }
      }
    }
  }
  // Luminous overhead festival accent strip running under the front bottom chord of the arch
  for (let i = 0; i < archBays; i++) {
    const p0 = archSecs[i][0], p1 = archSecs[i + 1][0];
    b.addTube([p0[0], p0[1] - 0.05, p0[2] + 0.03], [p1[0], p1[1] - 0.05, p1[2] + 0.03], 0.035, 0.035, 3, '#d8e4f0', [0.9, 0.15, 0, 0]);
  }

  // 7. Glowing 6-pointed Star-Festival Crest nestled cleanly on the front crown of the overhead arch (fully in stage_front!)
  const starY = archY(0, spanX, towerH, 7.88) + 0.02;
  const starZ = archZ + 0.36;
  b.addTube([0, starY - 0.28, archZ + 0.12], [0, starY, starZ - 0.06], 0.055, 0.048, 4, '#6a7480');
  const starPts = 12;
  const starR0 = 0.54, starR1 = 0.23;
  const scF = b.push(0, starY, starZ + 0.09, '#fff7dc', 0.25, 1.55);
  const scB = b.push(0, starY, starZ - 0.09, '#fff7dc', 0.25, 1.15);
  const rimF = [], rimB = [];
  for (let k = 0; k < starPts; k++) {
    const a = Math.PI / 2 + (k / starPts) * TAU;
    const r = k % 2 === 0 ? starR0 : starR1;
    const px = Math.cos(a) * r, py = starY + Math.sin(a) * r;
    const gx = k % 2 === 0 ? 1.1 : 0.45;
    const gy = k % 2 === 0 ? 1.25 : 0.85;
    rimF.push(b.push(px, py, starZ + 0.04, '#ffe69e', gx, gy));
    rimB.push(b.push(px, py, starZ - 0.04, '#ffe69e', gx, gy));
  }
  for (let k = 0; k < starPts; k++) {
    const n = (k + 1) % starPts;
    b.tri(scF, rimF[k], rimF[n]);
    b.tri(scB, rimB[n], rimB[k]);
    b.quad(rimF[k], rimB[k], rimB[n], rimF[n]);
  }

  // 8. Six real hanging overhead stage spotlight cans suspended on forward booms under the arched truss
  const lampLocals = [];
  for (const lamp of OVERHEAD_LAMPS) {
    const ay = archY(lamp.x, spanX, towerH, 7.88) - 0.24;
    const mountZ = archZ + 0.55;
    // Short forward truss boom + mounting clamp + vertical yoke stem
    b.addTube([lamp.x, ay, archZ + 0.26], [lamp.x, ay, mountZ], 0.04, 0.04, 4, '#5a626c');
    b.addTube([lamp.x, ay, mountZ], [lamp.x, ay - 0.34, mountZ], 0.042, 0.036, 5, '#464d56');
    // Yoke fork arms
    b.addBox(lamp.x, ay - 0.36, mountZ, 0.48, 0.05, 0.06, '#565e68');
    const pivot = new THREE.Vector3(lamp.x, ay - 0.52, mountZ);
    const target = new THREE.Vector3(lamp.aim[0], lamp.aim[1] + 1.8, lamp.aim[2]);
    const dir = target.sub(pivot).normalize();
    const tail = pivot.clone().addScaledVector(dir, -0.26);
    const nose = pivot.clone().addScaledVector(dir, 0.36);
    // Dark charcoal cylindrical PAR / stage spotlight barrel with flared front lens hood
    b.addTube(tail.toArray(), nose.toArray(), 0.20, 0.26, 7, '#2e343c', [0.08, 0, 0, 0], {
      cap0: true,
      cap1: true,
      cap1Hex: '#fff7e0',
      cap1Fx: [0.35, 1.85, 0, 0],
    });
    // Glowing neon front bezel collar around each spotlight lens
    const collar0 = pivot.clone().addScaledVector(dir, 0.30);
    const collar1 = pivot.clone().addScaledVector(dir, 0.38);
    b.addTube(collar0.toArray(), collar1.toArray(), 0.265, 0.285, 7, '#e8eef5', [1.0, 0.45, 0, 0]);
    if (flower) {
      // The centre stays pinned to the original beam origin. aFx.z is
      // the opening order and w the uncurled petal's height on the lens.
      const id = lampLocals.length + 1;
      b.prop(flower, (x, y, z) => {
        const h = y - .5;
        return [[nose.x + x*1.23, nose.y + h*1.08, nose.z + z*.31 - .09],
          [.14, .23, id, h*1.08]];
      });
    }
    lampLocals.push({ local: nose.clone(), aim: new THREE.Vector3(...lamp.aim), kind: lamp.kind });
  }

  const geometry = b.toGeometry();
  const uniforms = {
    uRimColour: { value: new THREE.Color(initialHue) },
    uRimLevel: { value: 0 },
    uKick: { value: 0 },
    uBuild: { value: 1 },
    uLampLevel: { value: 0 },
  };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.name = 'stage platform';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', 'uniform float uKick, uBuild;\nattribute vec4 aFx;\nvarying vec4 vFx;\nvarying vec3 vStone;\n#include <common>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFx = aFx;
        vStone = position;
        if (aFx.z > .5) {
          float open = smoothstep(0., .34, uBuild - .28 - .063 * (aFx.z - 1.));
          transformed.y -= aFx.w * .83 * (1.-open);
          transformed.z += .11 * (1.-open);
        } else if (aFx.z < 0.) {
          transformed.z -= aFx.z * uKick * .087;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', 'uniform vec3 uRimColour;\nuniform float uBuild, uKick;\nuniform float uRimLevel;\nuniform float uLampLevel;\nvarying vec4 vFx;\nvarying vec3 vStone;\n#include <common>')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uBuild < 1.0) {
          vec3 cell = floor(vStone * 3.5);
          float grain = fract(sin(dot(cell, vec3(12.98, 78.23, 31.41))) * 4375.12);
          float edge = uBuild * 1.35 - (length(vStone.xz) * .043 + max(0., vStone.y) * .071 + grain * .14);
          if (edge < 0.0) discard;
          totalEmissiveRadiance += (1.0 - smoothstep(0., .15, edge)) * vec3(2.7, 1.6, .6);
        }
        vec3 lampTint = mix( vec3( 1.0, 0.94, 0.78 ), uRimColour, 0.24 );
        // Inlay on the real shell. Only shade the speaker fronts.
        if (vFx.w < -1.16) {
          float side = sign(vStone.x);
          vec2 d = vStone.xz - vec2(.1 + side*7.85, 1.45);
          vec2 q = vec2(dot(d, vec2(.94275, .33349*side)), vStone.y - .89);
          float cone = length(q-vec2(.115,1.15));
          q.x += .093;
          float r = length(q);
          if (r < .745) {
            float wave = fract(1.86*r - atan(q.y,q.x+.0001)/6.283185);
            float stripe = smoothstep(.34,.48,abs(wave-.5)) * (1.-smoothstep(.58,.745,r));
            float rim = 1.-smoothstep(.012,.042,abs(r-.659));
            float light = .12 + .5*uRimLevel + .72*uKick*(1.-smoothstep(.1,.45,abs(r-.65*(1.-uKick))));
            float enamel = (1.-stripe) * (1.-smoothstep(.59,.68,r));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.015,.125,.146), .78*enamel);
            totalEmissiveRadiance += (stripe + .7*rim) * mix(vec3(1.,.53,.1), uRimColour,.32)*light;
          }
          totalEmissiveRadiance += (1.-smoothstep(.018,.049,abs(cone-.307))) * uRimColour * uRimLevel;
          totalEmissiveRadiance += (1.-smoothstep(.064,.12,cone)) * vec3(.34,1.,.89)*(.52+.9*uKick);
        }
        float lacquer = vFx.z > .5 || vFx.w < -.45 ? .62 : .14;
        totalEmissiveRadiance += diffuseColor.rgb * lacquer + uRimColour * ( vFx.x * uRimLevel * 1.45 ) + lampTint * ( vFx.y * uLampLevel * 1.65 );`,
      );
  };
  material.customProgramCacheKey = () => 'stage concert platform v4';

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Stage platform';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.quaternion.setFromRotationMatrix(basis);
  mesh.position.set(platform.centre[0], -50, platform.centre[1]);
  world.scene?.add(mesh);

  const qWorld = new THREE.Quaternion().setFromRotationMatrix(basis);
  const tmp = new THREE.Vector3();
  /** Computes world-space [x, y, z] of a stage-local point when the platform top sits at `topY`. */
  const toWorld = (localVec, topY) => {
    tmp.copy(localVec).applyQuaternion(qWorld);
    return [platform.centre[0] + tmp.x, topY + tmp.y, platform.centre[1] + tmp.z];
  };

  return {
    mesh,
    geometry,
    material,
    uniforms,
    triangles: b.triangles,
    lamps: lampLocals,
    toWorld,
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Builds Flugeðla's real animated DJ booth (`'Stage dj'`) standing squarely in front of her on the raised concert stage:
 * - Sculpted concert console cabinet (`2.68 m × 1.06 m × 0.96 m`) with timber side cheeks, dark slate body, and neon front frame
 * - Live 7-band animated front LED equalizer (bouncing to `uBeat` & flashing brightly on `uScratch`)
 * - Two full spinning vinyl turntables (`x = ±0.68 m`) with animated grooves, rotating strobe marker (`uSpin`), neon rims & tonearms
 * - Central DJ mixer with 8 illuminated cue/drum pads, tactile faders/knobs, and twin animated channel VU meters
 * - Two angled tabletop DJ booth monitor speakers flanking the deck
 */
export function createDjBooth(world, { stageDir, colour }) {
  const b = createBuilder();
  const [sx, sz] = stageDir;
  const across = [-sz, sx];
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(across[0], 0, across[1]),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(-sx, 0, -sz),
  );

  // aFx layout for DJ shader:
  //   x = static neon trim / accent glow (uses uColour)
  //   y = animated LED EQ bar: colIndex (1..7) + normalized height (0.01..0.99)
  //   z = turntable vinyl disc id (1.0 = left platter, 2.0 = right platter)
  //   w = bright cyan/gold cue-pad & badge accent glow

  // 1. Base kick-plate & main sculpted console cabinet
  const cabinet = world.forestModels?.get('vaengbord')?.[world.q?.name === 'low' ? 1 : 0];
  if (cabinet) {
    // Keep the entire front behind the seven active bars at z=.495.
    b.prop(cabinet, (x, y, z, colour) => {
      const wing = THREE.MathUtils.smoothstep(Math.abs(x), .419, .49);
      const enamel = Math.max(0, colour.g-colour.r);
      const trim = Math.max(0, colour.r-colour.b);
      colour.multiplyScalar(1.5);
      return [[x*3.48, .054+y*.851, z*.93], [.06*trim, 0, -1-wing, .32*enamel]];
    });
  } else {
    b.addBox(0, 0.06, 0, 2.46, 0.12, 0.92, '#22262d');
    b.addBox(0, 0.50, 0, 2.54, 0.78, 0.96, '#2e333c', [0, 0, 0, 0], {
      faceHex: { front: '#1b1f27', back: '#282d36', left: '#6d503a', right: '#6d503a', top: '#323842' },
    });
    // Warm carved timber/bronze front corner pillars framing the booth
    for (const side of [-1.26, 1.26]) {
      b.addBox(side, 0.50, 0.47, 0.12, 0.80, 0.08, '#9a7b56', [0.2, 0, 0, 0]);
      b.addBox(side, 0.50, -0.47, 0.10, 0.80, 0.08, '#7a6144');
    }
    // Neon perimeter trim bars around the front DJ facade
    b.addBox(0, 0.87, 0.495, 2.44, 0.045, 0.03, '#ffe0f6', [1.25, 0, 0, 0]);
    b.addBox(0, 0.13, 0.495, 2.44, 0.045, 0.03, '#d6f8ff', [0.45, 0, 0, 1.1]);
  }

  // 2. Front Animated 7-Band Concert LED Equalizer (`z = +0.495`)
  const eqCols = 7;
  const eqSpan = 1.92;
  const eqY0 = 0.21, eqY1 = 0.78;
  for (let c = 0; c < eqCols; c++) {
    const cx = -eqSpan / 2 + (c / (eqCols - 1)) * eqSpan;
    const bw = 0.19;
    const colCode = c + 1;
    // Front quad with bottom y=0.01 and top y=0.99 encoded in aFx.y
    const p0 = b.push(cx - bw / 2, eqY0, 0.495, '#1d222b', 0, colCode + 0.01, 0, 0);
    const p1 = b.push(cx + bw / 2, eqY0, 0.495, '#1d222b', 0, colCode + 0.01, 0, 0);
    const p2 = b.push(cx + bw / 2, eqY1, 0.495, '#1d222b', 0, colCode + 0.99, 0, 0);
    const p3 = b.push(cx - bw / 2, eqY1, 0.495, '#1d222b', 0, colCode + 0.99, 0, 0);
    b.quad(p0, p1, p2, p3);
  }

  // 3. Overhanging DJ Tabletop Deck (`y = 0.89 .. 0.96`) + low glowing front riser lip
  b.addBox(0, 0.925, 0, 2.72, 0.07, 1.08, '#363c46', [0, 0, 0, 0], {
    faceHex: { top: '#444b56', front: '#2a3038' },
  });
  // Glowing top front bezel strip
  b.addBox(0, 0.955, 0.545, 2.70, 0.035, 0.03, '#ffe4f8', [1.3, 0, 0, 0]);
  // Low angled front splash lip (`0.11 m` tall so turntables & Flugeðla remain wide open to the camera)
  b.addBox(0, 1.01, 0.50, 2.28, 0.11, 0.07, '#2a303a', [0, 0, 0, 0], { rx: -0.18, faceHex: { top: '#b8c4d0' } });
  b.addBox(0, 1.055, 0.53, 0.52, 0.055, 0.03, '#fff0c0', [0.4, 0, 0, 1.25]); // glowing DJ nameplate badge

  // 4. Two Real Spinning Vinyl Turntables (`x = -0.68` and `x = +0.68`, raised visibly above the console deck)
  // Note: Flugeðla's left wing scratches directly at `x = +0.60..+0.68`!
  const deckY = 0.96;
  for (const [ti, tx] of [[-0.68, 1.0], [0.68, 2.0]].map(([x, id]) => [id, x])) {
    // Brushed dark-silver turntable plinth
    b.addBox(tx, deckY + 0.04, -0.02, 0.86, 0.08, 0.84, '#49525d', [0, 0, 0, 0], {
      faceHex: { top: '#58626e', front: '#5a6472' },
    });
    // Thick luminous neon outer platter strobe rim (reads clearly even from low audience cameras!)
    b.addTube([tx, deckY + 0.08, -0.02], [tx, deckY + 0.135, -0.02], 0.365, 0.365, 12, '#e6f2ff', [ti === 2.0 ? 1.3 : 0.8, 0, 0, ti === 1.0 ? 1.15 : 0.3]);
    // Glossy spinning vinyl record disc (top cap carries turntable id in aFx.z so shader spins grooves & strobe!)
    b.addTube([tx, deckY + 0.095, -0.02], [tx, deckY + 0.145, -0.02], 0.34, 0.34, 12, '#1b1f26', [0, 0, ti, 0], {
      cap1: true,
      cap1Hex: '#181c22',
      cap1Fx: [0, 0, ti, 0],
    });
    // Bright glowing center record label + silver center spindle pin
    b.addTube([tx, deckY + 0.146, -0.02], [tx, deckY + 0.156, -0.02], 0.12, 0.115, 10, ti === 2.0 ? '#ff6ad8' : '#58e8ff', [ti === 2.0 ? 1.2 : 0.3, 0, 0, ti === 1.0 ? 1.2 : 0.3], { cap1: true });
    b.addTube([tx, deckY + 0.156, -0.02], [tx, deckY + 0.20, -0.02], 0.02, 0.015, 5, '#dce6f0', [0, 0, 0, 0.5], { cap1: true });
    // Pitch fader slider & start/stop button on turntable deck
    b.addBox(tx - 0.35, deckY + 0.092, 0.28, 0.075, 0.03, 0.075, '#64f5ff', [0, 0, 0, 1.1]);
    b.addBox(tx + 0.35, deckY + 0.092, 0.02, 0.04, 0.03, 0.28, '#262b33');
    b.addBox(tx + 0.35, deckY + 0.115, 0.06, 0.065, 0.035, 0.055, '#c8d4e0');
    // Metallic tonearm pivot + S-arm resting on vinyl edge
    const px = tx + 0.34, pz = -0.31;
    b.addTube([px, deckY + 0.08, pz], [px, deckY + 0.185, pz], 0.058, 0.05, 6, '#8a94a0', [0, 0, 0, 0], { cap1: true });
    b.addTube([px, deckY + 0.172, pz], [tx + 0.24, deckY + 0.165, 0.14], 0.02, 0.018, 4, '#d0dae6');
    b.addBox(tx + 0.21, deckY + 0.16, 0.18, 0.055, 0.038, 0.095, '#ff72d8', [0.95, 0, 0, 0], { ry: -0.4 });
  }

  // 5b. Sleek angled DJ laptop / track-deck screen mounted low on the right-center mixer corner (never blocks Flugeðla's face!)
  b.addTube([-0.14, deckY + 0.07, 0.16], [-0.14, deckY + 0.22, 0.20], 0.028, 0.024, 4, '#5c6672');
  b.addBox(-0.14, deckY + 0.22, 0.18, 0.34, 0.024, 0.22, '#3a424d', [0, 0, 0, 0], { rx: -0.15 });
  // Angled screen lid facing Flugeðla (-Z), with a bright glowing music-star DJ emblem on the audience-facing lid (+Z)!
  b.addBox(-0.14, deckY + 0.33, 0.29, 0.34, 0.23, 0.024, '#363e4a', [0, 0, 0, 0], {
    rx: -0.22,
    faceHex: { back: '#6beeff', front: '#4a5462' },
    faceFx: { back: [0.3, 0, 0, 1.1] },
  });
  b.addBox(-0.14, deckY + 0.33, 0.312, 0.11, 0.11, 0.012, '#ff8be0', [1.15, 0, 0, 0.55], { rx: -0.22, rz: Math.PI / 4 });
  // Little arched LED console gooseneck lamp on the opposite mixer corner
  b.addTube([0.19, deckY + 0.07, 0.24], [0.21, deckY + 0.34, 0.20], 0.016, 0.014, 4, '#687280');
  b.addTube([0.21, deckY + 0.34, 0.20], [0.12, deckY + 0.38, 0.08], 0.014, 0.014, 4, '#687280');
  b.addBox(0.09, deckY + 0.37, 0.05, 0.10, 0.04, 0.06, '#fff4cc', [0.35, 0, 0, 1.3], { rx: 0.35 });

  // 5. Central DJ Mixer (`x ∈ [-0.24, +0.24]`) with faders, knobs, twin VU meters, and 8 neon cue pads
  b.addBox(0, deckY + 0.038, -0.02, 0.46, 0.076, 0.78, '#2b313a', [0, 0, 0, 0], {
    faceHex: { top: '#353c48' },
  });
  // Twin vertical animated VU meter strips in center of mixer
  for (const [ci, vx] of [[2, -0.045], [5, 0.045]]) {
    const yv = deckY + 0.080;
    const p0 = b.push(vx - 0.024, yv, 0.02, '#1d222b', 0, ci + 0.01, 0, 0);
    const p1 = b.push(vx + 0.024, yv, 0.02, '#1d222b', 0, ci + 0.01, 0, 0);
    const p2 = b.push(vx + 0.024, yv, -0.28, '#1d222b', 0, ci + 0.99, 0, 0);
    const p3 = b.push(vx - 0.024, yv, -0.28, '#1d222b', 0, ci + 0.99, 0, 0);
    b.quad(p0, p1, p2, p3);
  }
  // 6 rotary EQ knobs (2 columns of 3)
  for (const kx of [-0.15, 0.15]) {
    for (const kz of [-0.28, -0.17, -0.06]) {
      b.addTube([kx, deckY + 0.076, kz], [kx, deckY + 0.115, kz], 0.032, 0.028, 5, '#a8b4c2', [0.25, 0, 0, 0], { cap1: true, cap1Hex: '#ffd878', cap1Fx: [0, 0, 0, 0.6] });
    }
  }
  // Crossfader & 2 channel volume faders
  b.addBox(0, deckY + 0.084, 0.24, 0.26, 0.015, 0.03, '#181c22');
  b.addBox(0.03, deckY + 0.102, 0.24, 0.045, 0.035, 0.06, '#ff8be0', [0.9, 0, 0, 0]);
  for (const [fx, fz] of [[-0.14, 0.08], [0.14, 0.12]]) {
    b.addBox(fx, deckY + 0.084, 0.10, 0.03, 0.015, 0.18, '#181c22');
    b.addBox(fx, deckY + 0.102, fz, 0.065, 0.035, 0.042, '#dce6f2', [0.35, 0, 0, 0]);
  }
  // 8 illuminated DJ cue / sampler pads (2 rows of 4 across front edge of mixer)
  const padHex = ['#ff66d4', '#60f0ff', '#ffd662', '#a87dff'];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const px = -0.15 + c * 0.10;
      const pz = 0.30 + r * 0.065;
      b.addBox(px, deckY + 0.083, pz, 0.072, 0.02, 0.046, padHex[(c + r * 2) % 4], [r === 0 ? 0.95 : 0.35, 0, 0, r === 1 ? 0.95 : 0.35]);
    }
  }

  // 6. Two angled tabletop DJ booth monitor speakers flanking the outer front-side corners
  for (const side of [-1, 1]) {
    const mx = side * 1.24, mz = 0.22;
    const myaw = -side * 0.42;
    const cy = Math.cos(myaw), sy = Math.sin(myaw);
    const loc = (lx, ly, lz) => [mx + lx * cy + lz * sy, ly, mz - lx * sy + lz * cy];
    // Short stand post
    b.addTube([mx, deckY, mz], [mx, deckY + 0.08, mz], 0.06, 0.05, 6, '#48505a');
    // Speaker enclosure
    b.addBox(mx, deckY + 0.28, mz, 0.34, 0.42, 0.30, '#2a3038', [0, 0, 0, 0], {
      ry: myaw,
      faceHex: { front: '#1c2026', top: '#4a525c' },
    });
    // Glowing woofer ring on audience-facing front + small monitor ring on rear facing Flugeðla
    b.addTube(loc(0, deckY + 0.22, 0.145), loc(0, deckY + 0.22, 0.17), 0.10, 0.095, 10, '#ffc4ee', [1.1, 0, 0, 0], { cap1: true, cap1Hex: '#181c22', cap1Fx: [0.15, 0, 0, 0] });
    b.addTube(loc(0, deckY + 0.39, 0.145), loc(0, deckY + 0.39, 0.168), 0.05, 0.045, 8, '#7af4ff', [0, 0, 0, 1.0], { cap1: true, cap1Hex: '#181c22', cap1Fx: [0, 0, 0, 0.2] });
  }

  const geometry = b.toGeometry();
  const uniforms = {
    uColour: { value: new THREE.Color(colour) },
    uPower: { value: 0 },
    uBeat: { value: 0 },
    uScratch: { value: 0 },
    uSpin: { value: 0 },
  };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.name = 'stage dj booth';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', 'uniform float uScratch;\nattribute vec4 aFx;\nvarying vec4 vFx;\nvarying vec3 vLocal;\n#include <common>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFx = aFx;
        vLocal = position;
        if (aFx.z < -1.) {
          float wing = (-aFx.z - 1.) * uScratch;
          transformed.x += sign(position.x) * .28 * wing;
          transformed.y += .25 * wing;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', 'uniform vec3 uColour;\nuniform float uPower;\nuniform float uBeat;\nuniform float uScratch;\nuniform float uSpin;\nvarying vec4 vFx;\nvarying vec3 vLocal;\n#include <common>')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float idleDim = 0.18 + 0.82 * uPower;
        float beatPop = 0.72 + 0.28 * exp( -4.0 * fract( max( 0.0, uBeat ) ) );
        vec3 cyanGold = mix( vec3( 0.32, 0.92, 1.0 ), vec3( 1.0, 0.84, 0.42 ), 0.35 + 0.35 * sin( uBeat * 1.57 ) );
        vec3 em = diffuseColor.rgb * (vFx.z < -.5 ? .80 : .15) + uColour * ( vFx.x * idleDim * ( beatPop + 0.75 * uScratch ) * 1.15 ) + cyanGold * ( vFx.w * idleDim * beatPop * 1.05 );
        // Animated 7-column concert LED equalizer & mixer VU meters
        if ( vFx.y > 0.5 ) {
          float col = floor( vFx.y );
          float h = fract( vFx.y );
          float wave = 0.34 + 0.34 * sin( uBeat * 3.14159 + col * 1.15 ) + 0.24 * cos( uBeat * 6.28318 * 0.5 - col * 0.82 );
          float lvl = clamp( ( wave + 0.38 * uScratch ) * uPower, 0.04, 0.98 );
          float seg = step( 0.18, fract( h * 8.0 ) );
          float lit = step( h, lvl ) * seg;
          vec3 eqCol = mix( uColour, vec3( 1.0, 0.82, 0.32 ), smoothstep( 0.3, 0.72, h ) );
          eqCol = mix( eqCol, vec3( 0.48, 0.98, 1.0 ), smoothstep( 0.72, 0.96, h ) );
          em += eqCol * ( lit * 1.55 * ( 0.85 + 0.45 * uScratch ) ) + vec3( 0.04, 0.05, 0.07 ) * ( 1.0 - lit );
        }
        // Spinning grooved vinyl turntables with live rotating neon strobe marker
        if ( vFx.z > 0.5 ) {
          float cx = vFx.z > 1.5 ? 0.68 : -0.68;
          vec2 d = vec2( vLocal.x - cx, vLocal.z + 0.02 );
          float r = length( d );
          float ang = atan( d.y, d.x ) + uSpin * ( vFx.z > 1.5 ? 1.0 : -0.85 );
          float grooves = 0.5 + 0.5 * sin( r * 190.0 );
          float spoke = smoothstep( 0.86, 0.99, cos( ang ) ) * smoothstep( 0.12, 0.16, r ) * smoothstep( 0.33, 0.29, r );
          float rim = smoothstep( 0.28, 0.33, r );
          vec3 vinylCol = vFx.z > 1.5 ? uColour : vec3( 0.38, 0.92, 1.0 );
          em += vec3( 0.08, 0.09, 0.12 ) * grooves + vinylCol * ( spoke * ( 0.9 + 1.1 * uScratch ) + rim * 0.42 ) * idleDim;
        }
        totalEmissiveRadiance += em;`,
      );
  };
  material.customProgramCacheKey = () => 'stage dj booth v2';

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Stage dj';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.quaternion.setFromRotationMatrix(basis);
  mesh.position.set(0, -50, 0);
  world.scene?.add(mesh);

  return {
    mesh,
    geometry,
    material,
    uniforms,
    triangles: b.triangles,
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
