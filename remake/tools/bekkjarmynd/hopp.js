// Looks for jumps: nobody's head, hands, feet or hips may leap from one picture to the next. Run it on the studio's open page, after a
// look at any sheet (that puts the newest shots on the page):  node remake/tools/bekkjarmynd/studio.mjs gera remake/tools/bekkjarmynd/hopp.js
// It lists, for every shot, the largest changes of speed between two pictures, in centimetres; over some 15 cm the eye sees a jump. A
// cut inside a shot (the camera itself leaps) begins the measuring anew.
const V3 = film.T.Vector3, say = window.__leikur.say, only = window.__hopp ?? say.filmed, WATCH = ['Head', 'LeftHand', 'RightHand', 'LeftWrist', 'RightWrist', 'LeftFoot', 'RightFoot', 'Hips'];
const names = new Map(); for (let i = 0; i < film.pupils.size; i++) names.set(film.pupils.root(i), `child ${i}`);
const nameOf = mesh => { let o = mesh; while (o) { if (names.has(o)) return names.get(o); if (!o.parent || o.parent.isScene) return o.name || 'a friend'; o = o.parent; } };
for (const key of only) {
  const { from, to } = say.shots[key], first = Math.round(from * 30), last = Math.round(to * 30), was = new Map(), found = new Map();
  let eye = null;
  for (let i = first; i < last; i++) {
    window.__leikur.probe(key, i / 30);
    const now = film.stage.camera.position.clone(); if (eye && eye.distanceTo(now) > 1.5) was.clear(); eye = now;
    const seen = new Map();
    film.stage.scene.traverseVisible(o => { if (o.isSkinnedMesh && !seen.has(o.skeleton)) seen.set(o.skeleton, o); });
    for (const [skeleton, mesh] of seen) for (const bone of skeleton.bones) if (WATCH.includes(bone.name)) {
      const id = `${mesh.uuid}${bone.name}`, p = bone.getWorldPosition(new V3()), old = was.get(id), speed = old && old.i === i - 1 ? p.clone().sub(old.p) : null;
      if (speed && old.speed) { const jump = speed.clone().sub(old.speed).length(); if (jump > 0.12) { const who = `${nameOf(mesh)} ${Math.round(i / 6) / 5}`, best = found.get(who); if (!best || best[0] < jump) found.set(who, [jump, i / 30, nameOf(mesh), bone.name, p.toArray().map(x => Math.round(x * 10) / 10).join(' ')]); } }
      was.set(id, { i, p, speed });
    }
  }
  const list = [...found.values()].sort((a, b) => b[0] - a[0]);
  log(`${key}: ${list.length}${list.slice(0, 9).map(([j, t, who, bone, at]) => `\n    ${(j * 100).toFixed(0)} cm  ${t.toFixed(2)}  ${who}  ${bone}  (${at})`).join('')}`);
}
