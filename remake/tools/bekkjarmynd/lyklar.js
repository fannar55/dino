// The key pictures of "Stærsta bekkjarmynd í heimi": one still a moment, for the owner to judge the look from before the film is built.
//   node remake/tools/bekkjarmynd/shoot.mjs remake/tools/bekkjarmynd/lyklar.js <outDir> [--size 1920x1080] [--only name,name] [--query samples=8]
const { T, stage, friends, pupils, props, things, lying, project, boxOf } = film;
const { camera, focus } = stage;
const samples = Number(new URLSearchParams(location.search).get('samples') ?? 10);
const H = friends.heights.egill, V = (x, y, z) => new T.Vector3(x, y, z);
/** `near`: what is closer than that is cut away, so a long lens may stand inside the slope. `far`: how large the mountains are. */
const look = (from, to, fov, { near = 0.1, far = 1 } = {}) => { camera.position.set(...from); camera.fov = fov; camera.near = near; film.far(far); camera.updateProjectionMatrix(); camera.lookAt(...to); camera.updateMatrixWorld(true); };
const light = (x, y, z, r) => { focus.centre.set(x, y, z); focus.radius = r; };
const clear = () => { friends.begin(); pupils.begin(); props.bus.visible = false; props.goal.visible = true; props.bird.hide(); props.bough.hide(); things.plank.rotation.z = 0.2; film.chalk?.clear(); };
/** Puts a friend so that its nose and tail (or its wing tips) lie between two marks on the ground: `left` is the picture's left end. */
const between = (name, left, z, options) => {
  const box = boxOf(friends.pose(name, { x: 0, z, ...options }));
  return friends.pose(name, { x: left - box.min.x, z, ...options });
};
/** The top of a friend at (x, z): where a bird can sit. */
const topOf = (root, x, z, wide = 0.2) => {
  let best = null; const v = V();
  root.traverse(o => { if (!o.isSkinnedMesh || o.material.name === 'eyelids') return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); if (Math.hypot(v.x - x, v.z - z) < wide && (!best || v.y > best.y)) best = v.clone(); } });
  return best;
};
/** The highest point of a friend. */
const peak = root => { let best = null; const v = V(); root.traverse(o => { if (!o.isSkinnedMesh || o.material.name === 'eyelids') return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); if (!best || v.y > best.y) best = v.clone(); } }); return best; };
/** A bone's turn over what the clip gave it, in degrees about the friend's own axes (x: roll, y: turn, z: lift). */
const bend = (root, name, x = 0, y = 0, z = 0) => {
  const bone = root.getObjectByName(name), about = (axis, deg) => { if (!deg) return; const q = new T.Quaternion().setFromAxisAngle(axis.applyQuaternion(root.getWorldQuaternion(new T.Quaternion())), deg * Math.PI / 180); const parent = bone.parent.getWorldQuaternion(new T.Quaternion()); bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent)); bone.updateMatrixWorld(true); };
  about(V(1, 0, 0), x); about(V(0, 1, 0), y); about(V(0, 0, 1), z);
};
/** How far off a photographer with one ordinary lens would stand to get this picture: as far as the picture is wide where the friends are. */
const away = at => { const d = camera.position.distanceTo(V(...at)); return Math.round(2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * d); };
/** Where a number goes: straight under the middle of a child lying in a row at `z`. */
const under = (x, z) => { const [a, b] = project([x, 0, z]); return [a, b + 0.052]; };
const finish = (name, options, notes = {}) => { film.air(options.time ?? 2); stage.render({ samples, time: 3, ...options }); save(name, notes); };

// ---- A: the class, line 2 ------------------------------------------------------------------------------------------------------------
if (want('a-bekkurinn')) {
  clear();
  const wide = 0.62, z = 2.35, clips = ['idle', 'wave', 'idle', 'idle', 'hop', 'idle', 'waveLeft', 'idle', 'idle'];
  let k = 0;
  for (let i = 0; i < 9; i++) { // in front, and nine more behind them in the gaps, a step up
    const x = (i - 4) * wide, turn = [12, 6, 0, -4, 0, 4, 0, -8, -12][i];
    if (i === 4) friends.pose('egill', { x, z, yaw: 90, time: 0.6, clip: 'wave', wave: 0 });
    else pupils.pose(k++, { x, z, yaw: 90 + turn, clip: clips[i], time: i * 0.77 });
  }
  for (let i = 0; i < 9; i++) pupils.pose(k++, { x: (i - 4.5) * wide + 0.1, z: z - 0.72, y: 0.3, yaw: 90 + [10, 4, 0, 0, 0, 0, -4, -6, -10][i], time: i * 0.9 + 0.4 });
  props.bench.visible = true; props.bench.position.set(0.1 - wide / 2, 0, z - 0.72);
  light(0, 1, 1.5, 13); look([0.55, 1.42, 8.9], [0.35, 1.22, 0], 34);
  props.bird.set(film.HOOP.x - 0.17, 3.068, film.HOOP.z + 1.265, 112, { turn: 14, size: 3.2 }); // on the rim, as in the script's table
  finish('a-bekkurinn', { sharp: 6.6, aperture: 0.02 }, { face: project([0, 0.97 * H / 1.2 + 0.02, z + 0.1]), meters: away([0, 1, z]) });
  props.bench.visible = false;
}

// ---- B: Flugeðla and five children, lines 14 to 16 ------------------------------------------------------------------------------------
if (want('b-flugedla')) {
  clear();
  const x0 = -3, z = 0.75, kids = 2.05;
  const wings = {}, parts = ['UpperArm', 'Forearm', 'Wrist', 'Claws', 'Finger1', 'Finger2', 'Finger3'].flatMap(p => ['Left' + p, 'Right' + p]);
  let root = friends.pose('flugedla', { clip: 'glide', time: 1.2 });
  for (const name of parts) wings[name] = root.getObjectByName(name).quaternion.clone();
  const stand = { x: 0, z, yaw: 90, clip: 'happy', time: 0.75, look: -10 };
  const dress = r => { for (const name of parts) r.getObjectByName(name).quaternion.copy(wings[name]); r.updateMatrixWorld(true); return r; };
  root = dress(friends.pose('flugedla', stand));
  const box = boxOf(root), width = box.max.x - box.min.x;
  log('flugeðla', 'vænghaf í stöðunni', width.toFixed(2), 'hæð', box.max.y.toFixed(2), 'lægst', box.min.y.toFixed(2));
  root = dress(friends.pose('flugedla', { ...stand, x: -(box.min.x + box.max.x) / 2, y: -box.min.y }));
  const numbers = [];
  friends.pose('egill', lying({ x: x0, z: kids }, H));
  for (let i = 1; i < 5; i++) pupils.pose([0, 1, 5, 9][i - 1], lying({ x: x0 + i * H, z: kids }, H));
  light(0, 1, 0, 9); look([0.35, 2.3, 21], [0.35, 1.42, 0.8], 17.6, { far: 0.62 }); props.goal.visible = false;
  things.plank.rotation.z = 0;
  for (let i = 0; i < 5; i++) numbers.push([i + 1, ...under(x0 + (i + 0.5) * H, kids)]);
  const s = film.seesaw, at = [5.3, -4.4]; s.position.set(at[0] - film.SEESAW.x, 0, at[1] - film.SEESAW.z);
  props.bird.set(at[0], 0.765, at[1], 130, { turn: -20, size: 2.4 });
  finish('b-flugedla', { sharp: 19.5 }, { meters: away([0, 1.4, z]), numbers, ends: [project([x0, 0, kids + 0.3]), project([x0 + 5 * H, 0, kids + 0.3])] });
  s.position.set(0, 0, 0);
}

// ---- C: Grameðla, ten children and the bus, line 58 -----------------------------------------------------------------------------------
if (want('c-gramedla')) {
  clear();
  const x0 = -6, kids = 2.75, numbers = [];
  { const b = boxOf(between('gramedla', x0, -0.35, { yaw: 0, clip: 'idle', time: 0.4, look: 4, turn: 16 })); log('grameðla z', b.min.z.toFixed(2), b.max.z.toFixed(2), 'x', b.min.x.toFixed(2), b.max.x.toFixed(2)); }
  props.bus.visible = true; props.bus.position.set(0, 0, -3.35); props.goal.visible = false;
  friends.pose('egill', lying({ x: x0, z: kids }, H));
  for (let i = 1; i < 10; i++) pupils.pose(i - 1, lying({ x: x0 + i * H, z: kids }, H));
  film.chalk.line(x0, 3.1, x0, -5.2); film.chalk.line(x0 + 12, 3.1, x0 + 12, -5.2);
  light(0, 2, -2, 13); look([0.1, 6.6, 62], [0.1, 2.16, 0], 8.56, { near: 40, far: 0.29 });
  const mirror = props.bus.userData.mirror.clone().add(props.bus.position);
  props.bird.set(mirror.x, mirror.y, mirror.z, 70, { turn: 10, size: 2.6 });
  for (let i = 0; i < 10; i++) numbers.push([i + 1, ...under(x0 + (i + 0.5) * H, kids)]);
  finish('c-gramedla', { sharp: 62 }, { meters: away([0, 2, 0]), numbers });
}

// ---- E: everyone from the slope, line 87 ----------------------------------------------------------------------------------------------
if (want('e-allir')) {
  clear();
  const cast = [
    ['thorsedla', { x: 8, z: -6.9, yaw: 180, clip: 'idle', time: 1, turn: -28 }],
    ['uggedla', { x: 13.5, z: -1.4, yaw: 168, clip: 'idle', time: 0.8, turn: -30 }], ['gramedla', { x: -4.4, z: -1.6, yaw: 10, clip: 'idle', time: 0.4, turn: 26 }],
    ['sloedla', { x: 16.2, z: 5.4, yaw: 160, clip: 'idle', time: 1.2, turn: -30 }], ['mosi', { x: 3.6, z: 4.0, yaw: 62, clip: 'idle', time: 0.6 }], ['kambedla', { x: -8.4, z: 6.3, yaw: 14, clip: 'idle', time: 0.3, turn: 30 }],
    ['flugedla', { x: 9.2, z: 9.0, yaw: 90, clip: 'happy', time: 0.75 }], ['egill', { x: 0.2, z: 9.6, yaw: 90, clip: 'wave', time: 0.7 }],
  ];
  for (const [name, at] of cast) { const b = boxOf(friends.pose(name, at)); log(name, 'x', b.min.x.toFixed(1), b.max.x.toFixed(1), 'z', b.min.z.toFixed(1), b.max.z.toFixed(1), 'hæð', b.max.y.toFixed(1)); }
  for (let i = 0; i < 17; i++) { const row = i < 9 ? 0 : 1; pupils.pose(i, { x: (row ? -3.0 + (i - 9) * 0.78 : -3.5 + i * 0.78) + (i > 4 && !row ? 0.5 : 0), z: 9.6 - row * 0.95, yaw: 90 + (i % 3 - 1) * 7, clip: ['idle', 'wave', 'idle', 'hop', 'idle', 'waveLeft'][i % 6] }); }
  light(3, 2, 1, 24); look([9.5, 13.2, 48], [3.4, 3.2, -4], 32);
  { const p = props.bough.place(camera, -1.78, 0.99, 5.2); props.bird.set(p.x, p.y, p.z, 40, { turn: 25, size: 1.6 }); log('fuglinn á greininni', project(p.toArray())); }
  finish('e-allir', { sharp: 50, aperture: 0.012 }, { meters: away([3.4, 0, 2]) });
}

// ---- D: the photographs on the board of records, line 64 -----------------------------------------------------------------------------
const portrait = (name, set) => { if (!want(name)) return; clear(); const at = set(); finish(name, { sharp: at, aperture: at * 0.004 }); };
portrait('d-gramedla', () => { friends.pose('gramedla', { x: 0, z: 0, yaw: 40, clip: 'idle', time: 0.4, jaw: 0.62, turn: 12, look: -6 }); props.bird.set(3.35, 0, 1.7, 128, { turn: 24, tilt: 6, size: 2.6 }); light(0, 2, 0, 9); look([5.2, 3.0, 12.6], [0.9, 2.75, 0], 32); return 12.5; });
portrait('d-flugedla', () => { friends.pose('flugedla', { x: 0, z: 0, yaw: 66, clip: 'happy', time: 0.75, look: -6 }); light(0, 1, 0, 5); look([0.9, 1.9, 9.6], [0.1, 1.75, 0], 27); return 9.6; });
portrait('d-kambedla', () => { friends.pose('kambedla', { x: 0, z: 0, yaw: 158, clip: 'idle', time: 0.3, turn: -24 }); { const p = peak(friends.cast.pose('kambedla', { x: 0, z: 0, yaw: 158, clip: 'idle', time: 0.3, turn: -24, rim: 0, h: friends.heights.kambedla })); props.bird.set(p.x, p.y - 0.01, p.z, 60, { size: 2 }); } light(0, 1, 0, 6); look([-0.6, 2.2, 13], [0.1, 1.75, 0], 27); return 13; });
portrait('d-mosi', () => { friends.pose('mosi', { x: 0, z: 0, yaw: 58, clip: 'idle', time: 0.6 }); light(0, 1, 0, 7); look([1.6, 2.4, 13.6], [0.5, 2.1, 0], 27); return 13.6; });
portrait('d-sloedla', () => { friends.pose('sloedla', { x: 0, z: 0, yaw: 28, clip: 'idle', time: 1.2, turn: 24 }); light(0, 1, 0, 7); look([1.4, 2.6, 15.6], [0.4, 2.45, 0], 27); return 15.6; });
