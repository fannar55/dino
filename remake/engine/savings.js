// What a frame saves without the picture changing, for a chapter that asks for it (chapter.savings). Each has a switch in the address, so
// the tablet itself can say what it is worth: ?spar=0 turns all of them off, ?spar=skuggar,ljos has only those two on, ?spar=-ljos all but it.
//
//   ljos      a point light that is out is not reckoned for every pixel (engine/dark-lights.js)
//   litur     the shadow map's unused colour is neither loaded nor stored, and its casters write none (engine/shadows.js)
//   skuggar   the sun's shadows are drawn anew in every other frame while nobody walks (createShadowRate below)
//   rammi     the warm dark corners are the scene's last triangle, not a layer of the page (engine/vignette.js)
//   villur    three does not wait for each shader's error report (main.js)
//   skogur    a place's plants are drawn in two calls, near ones first (world/forest/join.js)
const ALL = ['ljos', 'litur', 'skuggar', 'rammi', 'villur', 'skogur'];

export function pickSavings(params, own = false) {
  const names = params?.get?.('spar')?.split(',') ?? [], less = names.filter(n => n.startsWith('-')).map(n => n.slice(1));
  const asked = n => (Array.isArray(own) ? own.includes(n) : Boolean(own)); // chapter.savings: true for all of them, or their names
  const on = names.length > less.length ? n => names.includes(n) : n => (asked(n) || less.length > 0) && !less.includes(n);
  return Object.fromEntries(ALL.map(n => [n, on(n)]));
}

const WALKS = 0.004; // m a frame: a root that moves more is walking, riding or falling
const JUMP = 1; // m: the camera's aim has cut to somewhere else

/** Whether this frame's shadows are to be drawn: every other frame, and every frame while an actor moves about or the aim jumps. */
export function createShadowRate({ actors, now = () => 0 }) {
  const last = new Map();
  let waited = 1, x = Infinity, z = Infinity, at = -1;
  return function due(focus) {
    let moves = false;
    for (const [name, a] of actors) {
      const p = a.root?.position;
      if (!p || a.root.visible === false) continue;
      const was = last.get(name);
      if (was) {
        moves ||= Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z) > WALKS;
        was.x = p.x; was.y = p.y; was.z = p.z;
      } else {
        last.set(name, { x: p.x, y: p.y, z: p.z });
        moves = true;
      }
    }
    const jumped = Math.hypot(focus.x - x, focus.z - z) > JUMP;
    if (waited < 1 && !moves && !jumped && now() !== at) {
      waited++;
      return false;
    }
    waited = 0;
    x = focus.x;
    z = focus.z;
    at = now();
    return true;
  };
}

/** Evenly paced frames, at most `fps` a second, whatever the display's own rate: true for the display's frames to draw. 0 draws them all. */
export function createFrameCap(fps = 0) {
  let last = -Infinity;
  return function due(now) {
    if (fps > 0 && now - last < 1000 / fps - 2) return false; // (a display's frames come a little unevenly)
    last = now;
    return true;
  };
}
