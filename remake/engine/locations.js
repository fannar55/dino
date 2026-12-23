// Chapter locations: one chapter, several forests (a clearing, a fern glade), switched under a fade.
//
//   chapter.locations = { rjodur: { layout, shots }, burknalaut: { layout, shots } }
//   chapter.start = 'rjodur'          the location built and shown first
//
// A location is a forest's layout plus the shots set in that place. The forest is built from the
// layout with the shots in `layout.shots`, which the planner keeps clear (world/forest/plan.js); the
// director gets the shots of every location (main.js). A layout may also carry `actors` ({ name: { position,
// heading } }: who stands in that place, which the planner keeps clear as well, else it keeps the chapter's
// actors clear), `glade` ({ ferns, shafts }: a fern glade) and `leafShadows` (true: leaf shadows drifting over the
// floor, which a glade has too), see world/forest/forest.js.
//
//   const locations = createLocations({ world, locations: chapter.locations, build: layout => createForest(world, layout) });
//   await locations.setLocation(chapter.start);   // builds the first forest and shows it
//   await locations.setLocation('burknalaut');    // hides it, builds the next one if need be, shows that
//
// A forest is built the first time its location is shown and kept after that, hidden while another
// one shows. world.forest, world.heightAt and world.location follow the location in view. A switch
// is real async work (a build), so setLocation returns a promise; call it one switch at a time, as
// a script does with s.goTo. prepare(name, options) builds a place ahead of time and keeps it hidden (main.js does it for
// chapter.prepare once the start button shows, a slice at a time: `options` go to the build), so the change to it later is only
// the fades; a change to a place still being built waits for that build. A change to a place already built is made in the call
// itself, before it returns, so a script can cut to it with no black in between (s.goTo with fade 0: chapter 4's cut into Árdalurinn
// under the close-up of Egill).
//
// A place that is not a forest gives its own builder instead of a layout: `{ build: (world, options) => place, shots }` (chapter 4's
// Árdalurinn, world/ardalur/index.js). The place stands where a forest would: it has a `group`, `heightAt(x, z)` and, if it moves or
// builds as the camera goes, `update(dt, time)`, which main.js calls each frame as it does a forest's. Prepared ahead, its `options`
// hold `slice`, main.js's slicer: a builder that can stop between its steps hands it to world/forest/slices.js runSliced and gives
// the promise of its place (chapter 6's three: world/fjall); one that takes no notice of it is built at once. A place that waits for
// frames adds itself to the scene only when it is whole, as a forest does.

/**
 * Every shot of a chapter, wherever it is set, for the director: its own (`chapter.shots`) and, for a chapter in several places,
 * each location's. A name set twice would frame one of the two wrongly without a word, so it is said: the place listed last
 * keeps it, as it always did.
 */
export function shotsOf(chapter) {
  if (!chapter.locations) return chapter.shots;
  const shots = { ...chapter.shots };
  const setIn = new Map(Object.keys(shots).map(name => [name, 'the chapter']));
  for (const [place, location] of Object.entries(chapter.locations)) {
    for (const [name, shot] of Object.entries(location.shots ?? {})) {
      if (setIn.has(name)) console.warn(`[locations] shot "${name}" is set in ${setIn.get(name)} and in ${place}: the director keeps ${place}'s`);
      setIn.set(name, place);
      shots[name] = shot;
    }
  }
  return shots;
}

/** The place a chapter in several places begins in, `chapter.start`, said clearly when it is missing or not one of them. */
export function startOf(chapter) {
  const names = Object.keys(chapter.locations);
  if (chapter.start == null) throw new Error(`A chapter with locations needs \`start\`, the place it begins in: one of ${names.join(', ')}`);
  if (!names.includes(chapter.start)) throw new Error(`The chapter starts in "${chapter.start}", which is not one of its places (${names.join(', ')})`);
  return chapter.start;
}

export function createLocations({ world, locations, build }) {
  const names = Object.keys(locations);
  const forests = new Map(); // location name -> promise of its forest, so a build is never started twice
  const built = new Map(); // location name -> its forest, once built
  const generation = new Map(); // location name -> build generation (incremented on release to drop stale in-flight builds)
  let current = null; // the name in view
  let shown = null; // the forest in view

  function forestOf(name, options) {
    if (!forests.has(name)) {
      const gen = (generation.get(name) ?? 0) + 1;
      generation.set(name, gen);
      const { layout, shots = {}, build: own } = locations[name];
      const building = Promise.resolve(own ? own(world, options) : build({ ...layout, shots }, options));
      forests.set(name, building);
      building.then(
        forest => {
          if (generation.get(name) !== gen) {
            // Released while still building: dispose orphaned forest immediately so it cannot leak in scene.
            forest?.group?.removeFromParent?.();
            forest?.dispose?.();
            return;
          }
          built.set(name, forest);
        },
        () => { if (forests.get(name) === building) forests.delete(name); }, // a failed build may be tried again
      );
    }
    return forests.get(name);
  }

  function show(name, forest) {
    if (shown && shown !== forest) shown.group.visible = false;
    forest.group.visible = true;
    shown = forest;
    current = name;
    world.forest = forest;
    world.heightAt = (x, z) => forest.heightAt(x, z);
    world.location = name;
  }

  return {
    names,
    get current() { return current; },
    /** Build a place now and keep it, hidden unless it is the place in view; going there later builds nothing. Returns its forest (or null if released while building). */
    async prepare(name, options) {
      if (!names.includes(name)) throw new Error(`No location named "${name}" (the chapter has ${names.join(', ')})`);
      const forest = await forestOf(name, options);
      if (built.get(name) !== forest) return null; // released while building
      if (forest !== shown) forest.group.visible = false; // a forest is built shown
      return forest;
    },
    /** Whether `forest` is still the live built instance for `name` (used by multi-frame warm-ups to skip disposed places). */
    isAlive(name, forest) {
      return built.get(name) === forest;
    },
    async setLocation(name) {
      if (!names.includes(name)) throw new Error(`No location named "${name}" (the chapter has ${names.join(', ')})`);
      const old = shown;
      if (built.has(name)) return show(name, built.get(name)); // built: changed now, with no wait
      if (old) old.group.visible = false; // out of the picture while the next one builds
      let forest;
      try {
        forest = await forestOf(name);
      } catch (error) {
        if (old) old.group.visible = true; // a failed build leaves the old location in view
        throw error;
      }
      show(name, forest);
    },
    /** Dispose a previously built location that is no longer in view so multi-stage chapters can free GPU memory. */
    release(name) {
      if (!names.includes(name) || name === current) return false;
      generation.set(name, (generation.get(name) ?? 0) + 1);
      const forest = built.get(name);
      built.delete(name);
      forests.delete(name);
      if (forest) {
        forest.group?.removeFromParent?.();
        forest.dispose?.();
      }
      return Boolean(forest);
    },
  };
}
