import * as THREE from 'three';
import { initKTX2Renderer } from '../../../dist/vendor/gltf-codecs.js';
import { pickQuality } from '../quality.js';
import { pickLook, LOOKS } from '../looks.js';
import { createLighting, sunDirection } from '../lighting.js';
import { installDepthShadows } from '../shadows.js';
import { installFog } from '../fog.js';
import { createSky } from '../sky.js';
import { createWind } from '../wind.js';
import { createPointResolver } from '../points.js';
import { createActor } from '../actor.js';
import { prepareCharacter, releaseCharacter, updateCharacterLods } from '../character-lod.js';
import { createForest } from '../../world/forest/forest.js';
import { createLeafResources, makeLeaf, poseLeaf, LEAF_SCALE, createContactResources, makeContact } from './world-props.js';
import { createMemoryShadowLods } from './world-character-shadows.js';
import { createCameraDirector } from './camera-director.js';
import { createWorldFx } from './world-fx.js';
import { measureActor, actorCollisionSnapshot } from './memory-clearance.js';
import { createHomeNavigation } from './world-home-nav.js';
import { createForestVisibility } from './world-forest-visibility.js';
import { createSceneRunner } from './scenes.js';
import { createMosiPuppet } from './mosi-puppet.js';
import { revealScene, mismatchScene, matchScene } from './scenes/first-minute.js';
import { loadLevelWorld } from './levels/worlds.js';
import { createGiftItem, createButterflyItem } from './surprise-items.js';
import { createIdlePlay, IDLE_GAMES } from './idle-play.js';

// The leaves in a grid turned toward the search camera (a level's `grid`): the `columns` of a row run across the screen (each `across`
// metres from the next), the `rows` are `deep` apart, so the board is as wide on the screen as it can be made narrow.
function leafGrid({ centre: [cx, cz], angle, across, deep, columns, rows }) {
  const a = [Math.cos(angle), -Math.sin(angle)], d = [-Math.sin(angle), -Math.cos(angle)], cells = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) cells.push([cx + a[0] * (col - (columns - 1) / 2) * across + d[0] * (row - (rows - 1) / 2) * deep, cz + a[1] * (col - (columns - 1) / 2) * across + d[1] * (row - (rows - 1) / 2) * deep].map(v => Math.round(v * 100) / 100));
  return cells;
}
const FAR_RINGS = [
  { radius: 60, rows: 2, spacing: 5, height: [9, 13], crown: [5.5, 8.5], strip: [2.6, 4.4], color: ['#2a4b2c', '#4b7537'], haze: '#c9d3a2', topHaze: .25, araucaria: 0 },
  { radius: 84, rows: 1, spacing: 5.6, height: [10, 14], crown: [6, 9], strip: [2.8, 4.6], color: ['#33563a', '#5a8644'], haze: '#d0d9b0', topHaze: .45, araucaria: 0 },
  { radius: 118, rows: 1, spacing: 7, height: [12, 16], crown: [6.5, 9.5], strip: [2.8, 4.6], color: ['#3e6242', '#6b9250'], haze: '#d5dcb8', topHaze: .55, araucaria: 0 },
];
// The six friends are seen small in most shots: below 700 px half their triangles, below 380 a quarter and below 190 an eighth (the
// error of each is under about a pixel at the size it is used). The engine's levels are 700 and 200 px. Their shadows stay cut from the quarter.
const BABY_LEVELS = [{ ratio: .5, maxError: .001, below: 700 }, { ratio: .25, maxError: .0025, below: 380 }, { ratio: .12, maxError: .006, below: 190 }];
const SHOT = { position: [12, 24, 25], target: [-1, .1, -2.8], fov: 35 };
// (Where Mosi stands, the leaves, the rests and the search view's directions are the level's: levels/*.js `mosiSpot`, `grid`, `nests`, `gladeView`.)
// A tapped leaf squashes first (TAP.squash), then swings away over TAP.swing; what it hid appears after. A gift stands up on its
// leaf (GIFT.pop); when its pair is found both rise (GIFT.rise) to GIFT.hover metres above their leaves, hold, then fly to the basket
// in the corner chip (GIFT.fly; the screen point basketPoint() says), `target` metres in front of the camera. A gift under a leaf that
// closes ducks (GIFT.duck). `apart`: how far the two of a pair fly from one another on the screen's side to side, in metres.
// `phone`: on a phone (under 600 px wide) the search view is far away and a gift is 25-30 px across, so it is drawn 1.75 times larger
// at 390 px wide (682 / width, between 1.55 and 2.2) from the pop on its leaf until it has flown to the basket (about 45-70 px).
const TAP = Object.freeze({ squash: .16, swing: .3 });
const GIFT = Object.freeze({ pop: .35, rise: .45, hold: .55, fly: .75, hover: .8, duck: .2, target: 6, shrink: .12, apart: .55, phone: 682, trail: .06 });
// The leaf's squash and rebound: a damped spring round 0 (stiffness, damping), kicked by a tap or a landing.
const SPRING = Object.freeze({ stiffness: 520, damping: 17 });
// A matched pair hops home in a straight line, lifted over the closed leaves it crosses (the board is too crowded for a
// walking route): metres per hop, average metres a second, the root's own arc, the lift over a leaf and how far its reach is.
const HOP = Object.freeze({ reach: 2.8, speed: 6.4, arc: .2, leap: .75, dome: 1, margin: 1.9 });
const smooth = t => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// A small seeded generator (mulberry32) for the friends' play, so a run with a seed plays the same games.
const seededRandom = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const easeOutBack = t => { const k = THREE.MathUtils.clamp(t, 0, 1) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
const turnToward = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;
const visibleStatus = value => ['open', 'revealed', 'selected', 'matched', 'found'].includes(value);
const matchedStatus = value => ['matched', 'found'].includes(value);
// Each friend's size is baked into its model (baby-actors.js lengthFactor: the Þórseðla baby stands
// tallest); the roots stay at scale 1. The culling sphere grows with that size.
const actorSize = actor => actor.lengthFactor ?? 1;
const restOffset = species => species === 'triceratops' ? 1.05 : species === 'stegosaurus' ? .85 : 1.15;
const restHeading = () => -Math.PI * 70 / 180;
// (level with the rest's root, which stands 4 cm over the ground as a walker's does: 10 cm higher, the pairs floated at their rests, veggir)
const restVector = (species, member) => new THREE.Vector3(Math.sin(restHeading()) * restOffset(species) * (member ? -1 : 1), 0, Math.cos(restHeading()) * restOffset(species) * (member ? -1 : 1));

/**
 * The memory clearing owns its render context; game.js owns the RAF and game clock. `level` is a level's description (levels/*.js).
 * This is the shared stage: the renderer, the camera director, the leaves, the nests, the friends, Mosi, the reveal, the match, the hops
 * home, the gifts, the effects, the waiting friends' play, the dynamic resolution and the debug. What belongs to one level (its ground,
 * props, scenes, the mover that plays its steps, Mosi's walk) is that level's world (levels/<id>/world.js, see levels/worlds.js), which
 * this stage builds, asks and updates.
 */
export async function createMemoryWorld({ canvas, onProgress = () => {}, basketPoint = () => null, level }) {
  if (!canvas) throw new TypeError('Memory world needs its canvas.');
  if (!level?.grid) throw new TypeError('Memory world needs the description of the level it builds.');
  const createLevelWorld = await loadLevelWorld(level.id);
  const CELLS = leafGrid(level.grid), NESTS = level.nests, SPECIES = level.friends, MOSI_SPOT = level.mosiSpot, GLADE_VIEW = level.gladeView;
  if (CELLS.length !== 2 * (SPECIES.length + level.gifts.length) || NESTS.length !== SPECIES.length) throw new RangeError(`The level ${level.id} has ${CELLS.length} hiding places and ${NESTS.length} rests for ${SPECIES.length} friends and ${level.gifts.length} gifts.`);
  // Where a ground plant may not stand: under a leaf (it would show on top of it) or where an opened leaf lies, with a margin.
  const onLeafGround = (x, z, margin = 0) => CELLS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 1.3 * LEAF_SCALE + .75 + margin || Math.hypot(x - cx - .45, z - cz + 1.35) < 1.3 * LEAF_SCALE + .5 + margin);
  const params = new URLSearchParams(globalThis.location?.search || '');
  const preset = pickQuality(params);
  const q = { ...preset, trees: preset.trees * .4, grass: preset.grass * .07, plants: preset.plants * .28 };
  const look = pickLook(level.look ?? 'memoryMorning');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: q.antialias, alpha: false, powerPreference: 'high-performance', stencil: false });
  initKTX2Renderer(renderer);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = look.exposure; renderer.shadowMap.enabled = q.shadowSize > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(SHOT.fov, 1.6, .1, 600);
  camera.name = 'Minnisspil · fast sjónarhorn';
  canvas.__drawNow = () => { if (!disposed) renderer.render(scene, camera); };
  // The canvas is empty once a lost WebGL context is back (a tablet's sleep), and nothing is drawn every frame behind a card: once more,
  // on the next frame, when the light and the shadows are back too.
  canvas.addEventListener('webglcontextrestored', () => requestAnimationFrame(canvas.__drawNow));
  const lighting = createLighting(scene, look, q), depthShadow = installDepthShadows(renderer, lighting.sun);
  lighting.sun.shadow.radius = 1.65;
  installFog(scene, look, lighting.direction);
  const sky = createSky({ renderer, scene, look, sunDir: lighting.direction });
  // (Task 7) The light `t` of the way from look `a` to look `b` (stage.daylight): the sun's colour, strength and direction (`turn` of the way), the
  // fill, the haze's colour and thickness, the sky's colours and clouds, the exposure and the sky's light on the friends. (The haze's glow toward
  // the sun is built into the shaders once and stays where the level's own look put it: it is faint, and only seen looking up into the sun.)
  const skyUniforms = sky.dome.material.uniforms, mixA = new THREE.Color(), mixB = new THREE.Color();
  function mixLook(a, b, t, turn = t) {
    const num = (x, y) => x + (y - x) * t, col = (target, x, y) => target.copy(mixA.set(x).lerp(mixB.set(y), t));
    col(lighting.sun.color, a.sun.color, b.sun.color); lighting.sun.intensity = num(a.sun.intensity, b.sun.intensity);
    lighting.direction.copy(sunDirection({ sun: { azimuth: a.sun.azimuth + (b.sun.azimuth - a.sun.azimuth) * turn, elevation: a.sun.elevation + (b.sun.elevation - a.sun.elevation) * turn } }));
    skyUniforms.uSunDir.value.copy(lighting.direction);
    col(lighting.hemi.color, a.hemi.sky, b.hemi.sky); col(lighting.hemi.groundColor, a.hemi.ground, b.hemi.ground); lighting.hemi.intensity = num(a.hemi.intensity, b.hemi.intensity);
    col(scene.fog.color, a.fog.color, b.fog.color); scene.fog.density = num(a.fog.density, b.fog.density);
    col(skyUniforms.uZenith.value, a.sky.zenith, b.sky.zenith); col(skyUniforms.uHorizon.value, a.sky.horizon, b.sky.horizon); col(skyUniforms.uGlow.value, a.sky.glow, b.sky.glow);
    col(skyUniforms.uCloud.value, a.sky.cloud, b.sky.cloud); col(skyUniforms.uCloudShade.value, a.sky.cloudShade, b.sky.cloudShade); skyUniforms.uCover.value = num(a.sky.cloudCover, b.sky.cloudCover);
    col(skyUniforms.uFogColor.value, a.fog.color, b.fog.color); col(skyUniforms.uFogSun.value, a.fog.sunColor, b.fog.sunColor); skyUniforms.uFogSunStrength.value = num(a.fog.sunStrength, b.fog.sunStrength);
    renderer.toneMappingExposure = num(a.exposure, b.exposure); scene.environmentIntensity = num(a.envIntensity, b.envIntensity);
  }
  const wind = createWind(); wind.uniforms.uWindStrength.value = .38;
  const layout = {
    seed: 251017, clearing: { center: [-1.5, -1.5], radius: 14 }, forestEdge: 20,
    glade: { ferns: 1.65, shafts: 2 }, leafShadows: true,
    // (the level's own: `path`, `keepOut`, `lift` and the `plants` that `dress` names are added from its world, once the stage is built)
    // The far treeline in warm greens, closer and in more rings than the forest's own (misty teal, two rings), so the overview ends in forest.
    farRings: FAR_RINGS,
    // Few trees stand in each ring here, so fewer sector meshes: the same plants culled the same way, in fewer draw calls.
    sectors: { clearing: 2, edge: 6, inner: 4, deep: 3 },
    shots: { board: SHOT },
    actors: { mosi: { position: [MOSI_SPOT.x, 0, MOSI_SPOT.z], heading: MOSI_SPOT.heading }, ...Object.fromEntries(CELLS.map(([x, z], i) => [`place${i}`, { position: [x, 0, z], heading: 90 }])) },
  };
  const actors = new Map();
  const world = { THREE, scene, camera, renderer, q, params, look, lighting, wind, actors, chapter: { look: level.look ?? 'memoryMorning', layout, shots: layout.shots, actors: layout.actors }, heightAt: () => 0 };
  world.resolvePoint = createPointResolver(world); world.points = world.resolvePoint;
  let disposed = false, time = 0, width = 1280, height = 800, resolution = 1, frameTime = 0, frameCount = 0, lastAdapt = -1e9, lastStep = 0;
  let forest, forestVisibility, mosi, mosiShade, mosiPuppet, babyActors = [], babyLibrary, babyShadows, resizeObserver, idlePlay, levelWorld;
  const leafResources = createLeafResources(), contactResources = createContactResources();
  leafResources.geometry.computeBoundingBox();
  const leafCorners = [], footBones = new WeakMap(), actorIds = new WeakMap(), leafBox = leafResources.geometry.boundingBox;
  for (const x of [leafBox.min.x, leafBox.max.x]) for (const y of [leafBox.min.y, leafBox.max.y]) for (const z of [leafBox.min.z, leafBox.max.z]) leafCorners.push(new THREE.Vector3(x, y, z));
  const cells = [], nests = [], byId = new Map(), leafBatches = [], contactMeshes = [], logicalToPhysical = SPECIES.map((_, index) => index);
  // The gifts: two instances of each animal (a pair shows on two leaves at once), by the id the rules hold in card.item; the butterfly
  // the waiting friends chase (it hides under no leaf any more).
  const giftModels = new Map();
  let butterfly = null;
  // (dispose's way to stop the gifts, put back their glowing materials and free the halo's texture: set where the gifts' state is made, below the build, so a build that
  // fails, and disposes before that state exists, has none)
  let releaseGifts = null;
  let contactBatch;
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), projection = new THREE.Vector3();
  const tCentre = new THREE.Vector3(), tSide = new THREE.Vector3(), tDepth = new THREE.Vector3(), tProbe = new THREE.Vector3();
  const projA = { x: 0, y: 0 }, projB = { x: 0, y: 0 }, projC = { x: 0, y: 0 }, projD = { x: 0, y: 0 };
  const projectPt = (point, out) => {
    projection.copy(point).project(camera);
    out.x = (projection.x + 1) * .5 * width;
    out.y = (1 - projection.y) * .5 * height;
    return out;
  };
  const pickables = [];
  const hitGeometry = new THREE.SphereGeometry(1, 12, 8);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  // The level's world answers for the ground under the effects (water, the boardwalk's wood) and the rivers the walks keep out of; it
  // exists once the stage below is built, long before any of these is asked.
  const fx = createWorldFx({ scene, heightAt: (x, z) => world.heightAt(x, z), wet: (x, z) => levelWorld?.wet?.(x, z) ?? false, wood: (x, z) => levelWorld?.wood?.(x, z) ?? false });
  const renderTargets = [];
  const deferredEvents = [];
  // The celebration's beats as they happen ({ name, t (game seconds), cut }), for the playthrough's report and pictures.
  const beats = [];
  // The step rules' state as game.js last sent it (setStepState): the finished steps, who is free, what is asked, failing or running.
  const initialStepState = () => ({ selected: null, unlocked: [], free: [], asking: null, failing: null, active: null, done: [], phase: 'locked' });
  let stepState = initialStepState();
  const homeNav = createHomeNavigation({ destinations: () => cells.filter(cell => cell.transfer).map(cell => ({ actor: cell.actor, point: cell.transfer.end, yaw: cell.transfer.endYaw })), heightAt: (x, z) => world.heightAt(x, z), riverDistance: (x, z) => levelWorld?.riverDistance?.(x, z) ?? { distance: Infinity }, actors: () => [...babyActors.filter(actor => levelWorld?.isBusy() ? !levelWorld.hasTravelReservation(actor) : !cells.some(cell => cell.actor === actor && cell.transfer && !cell.transfer.waiting)), ...(mosi && levelWorld?.mosiObstacle() ? [mosi] : [])], leaves: () => cells.filter(cell => !matchedStatus(cell.status)).map(cell => ({ x: cell.root.position.x, z: cell.root.position.z })), objects: () => levelWorld?.navObjects() ?? [] });
  const actorFrustum = new THREE.Frustum(), actorView = new THREE.Matrix4(), actorSphere = new THREE.Sphere();
  let cheerAge = 100, foldAge = 100, lastStats = {}, reducedMotion = false;

  // Mosi's standing place: his posed bounds (scaled rig, x forward) turned to his heading.
  function mosiPoints() {
    const heading = MOSI_SPOT.heading, yaw = -THREE.MathUtils.degToRad(heading), c = Math.cos(yaw), s = Math.sin(yaw), y0 = world.heightAt(MOSI_SPOT.x, MOSI_SPOT.z), points = [];
    for (const lx of [-2, 2.17]) for (const lz of [-.65, .65]) for (const ly of [0, 2.1]) points.push([MOSI_SPOT.x + lx * c + lz * s, y0 + ly, MOSI_SPOT.z - lx * s + lz * c]);
    return points;
  }
  function boardPoints() {
    const points = [];
    for (const [x, z] of CELLS) for (const dx of [-1.45, 1.45]) for (const dz of [-1.4, 1.4]) for (const y of [.03, 1.15]) points.push([x + dx, world.heightAt(x, z) + y, z + dz]);
    return points;
  }
  function nestPoints() {
    const points = [];
    for (const [x, z] of NESTS) for (const dx of [-1.85, 1.85]) for (const dz of [-1.1, 1.1]) points.push([x + dx, 1.6, z + dz]);
    return points;
  }
  // Every leaf and Mosi whole, and both places of each home spot with the friends' length (nose and tail), so a found pair
  // stays in the frame whichever way the search camera looks along the board.
  const HALF_LENGTH = { triceratops: 1.3, stegosaurus: 1, brontosaurus: 2.2, pteranodon: 1.3 };
  function homePoints() {
    const along = new THREE.Vector3(Math.cos(restHeading()), 0, -Math.sin(restHeading()));
    return NESTS.flatMap(([x, z], i) => [0, 1].flatMap(member => {
      const rest = restVector(SPECIES[i], member), y = world.heightAt(x, z);
      return [[0, 1.2], [HALF_LENGTH[SPECIES[i]], .5], [-HALF_LENGTH[SPECIES[i]], .5]].map(([reach, height]) => [x + rest.x + along.x * reach, y + height, z + rest.z + along.z * reach]);
    }));
  }
  // A cue for the camera director (camera-director.js): the points the shot keeps in the frame, wide and in the memory phase unless said otherwise.
  const cue = (points, options = {}) => ({ phase: 'memory', scale: 'wide', ...options, points });
  let gladePointsCache = null, gladeCuePortrait = null, gladeCueLandscape = null, overviewPointsCache = null;
  function gladePoints() {
    if (!forest) return [...boardPoints(), ...mosiPoints(), ...homePoints()];
    return gladePointsCache ??= [...boardPoints(), ...mosiPoints(), ...homePoints()];
  }
  function gladeCue() {
    const portrait = width / height < 1;
    if (!forest) return cue(gladePoints(), { key: 'glade', focus: GLADE_VIEW.focus ?? [-1.5, .5, 3.2], direction: portrait ? GLADE_VIEW.portrait : GLADE_VIEW.landscape });
    if (portrait) return gladeCuePortrait ??= cue(gladePoints(), { key: 'glade', focus: GLADE_VIEW.focus ?? [-1.5, .5, 3.2], direction: GLADE_VIEW.portrait });
    return gladeCueLandscape ??= cue(gladePoints(), { key: 'glade', focus: GLADE_VIEW.focus ?? [-1.5, .5, 3.2], direction: GLADE_VIEW.landscape });
  }
  // The overview shows the board, the rests, Mosi and the points the level adds (the way its steps lead on).
  function overviewCue() {
    // (a level whose friends have left the glade, level 2's after the tunnel, shows where they are: its own overview)
    const own = levelWorld?.overviewCue?.(cue); if (own) return own;
    const points = forest ? (overviewPointsCache ??= [...boardPoints(), ...nestPoints(), ...mosiPoints(), ...(levelWorld?.overviewPoints ?? [])]) : [...boardPoints(), ...nestPoints(), ...mosiPoints(), ...(levelWorld?.overviewPoints ?? [])];
    return cue(points, { key: 'overview', phase: 'overview', focus: GLADE_VIEW.overviewFocus ?? [0, .5, -10], direction: GLADE_VIEW.overviewDirection });
  }
  const cameraDirector = createCameraDirector({ camera, overview: overviewCue, fallback: gladeCue });
  // Scripts (scenes.js) run on the game clock. Their lines say what to do; this is where it happens.
  const call = value => typeof value === 'function' ? value() : value;
  const scenes = createSceneRunner({ perform(line) {
    if (line.shot?.release) cameraDirector.release({ cut: line.shot.cut, duration: line.shot.duration });
    else if (line.shot?.nudge) cameraDirector.nudge(call(line.shot.nudge), line.shot.amount ?? .06, line.shot.seconds ?? .5);
    else if (line.shot) cameraDirector.shot(line.shot);
    for (const act of [line.act ?? []].flat()) act();
    for (const effect of [line.fx ?? []].flat()) {
      if (effect.kind === 'shake') cameraDirector.shake(effect.strength, effect.seconds);
      // A task done: a big gold burst (never into the footstep dust's room) and a short shake, unless the moment has its own shake (`shake: false`).
      else if (effect.kind === 'done') { fx.emit('burst', call(effect.at), { count: effect.count ?? 30, spare: 48 }); if (effect.shake !== false) cameraDirector.shake(effect.strength ?? .1, effect.seconds ?? .3); }
      else fx.emit(effect.kind, call(effect.at), { count: effect.count, strength: effect.strength ?? 1 });
    }
    for (const sound of [line.sound ?? []].flat()) deferredEvents.push({ type: 'scene-sound', ...(typeof sound === 'string' ? { name: sound } : sound) });
    // A line of Mosi's: its name, or { line, queue } to have it wait until what he is saying is over (the celebration's).
    if (line.say) deferredEvents.push({ type: 'scene-say', ...(typeof line.say === 'string' ? { line: line.say } : line.say) });
  } });
  // A gift leaf has no friend under it: the scripts of a leaf opening (scenes/first-minute.js) look at, and shake the head of, the gift instead.
  const giftSpot = cell => cell.root.position.clone().add(new THREE.Vector3(0, .6, 0));
  const nose = cell => cell.actor ? cell.actor.getNosePosition(new THREE.Vector3()) : giftSpot(cell);
  // The crossing waits for the gifts: a leaf is still shut (or open and waiting for its other half), or a found pair is still rising or
  // flying to the basket (it has not landed yet).
  const giftsWait = () => cells.some(cell => cell.id != null && !cell.moved && !matchedStatus(cell.status)) || cells.some(cell => cell.gift && ['rise', 'fly'].includes(cell.gift.phase));
  // QA only (?planblock=cross,finish): the first plan of each named action is out of budget at once, to see a blocked crossing and its retry.
  const planBlock = new Set((params.get('planblock') ?? '').split(',').filter(Boolean));
  // The camera's cue now: the level's (what its mover shows), or the search view.
  const cameraCue = () => levelWorld?.cameraCue(gladeCue) ?? gladeCue();
  let lastCue = null;
  let leavesDirty = true, contactsDirty = true, mosiShadeKey = '';
  // What is given to a level's world (levels/worlds.js says what it does with it), then what the scene scripts use (scenes/*.js).
  const stage = {
    THREE, scene, params, level, nests, scenes, fx, cue,
    get forest() { return forest; },
    get babies() { return babyActors; },
    get director() { return cameraDirector; },
    get idle() { return idlePlay; },
    heightAt: (x, z) => world.heightAt(x, z),
    time: () => time,
    reducedMotion: () => reducedMotion,
    // the screen's width over its height now (a level's own camera cues differ for a portrait screen, as the glade's does)
    aspect: () => width / height,
    leaves: CELLS, onLeafGround, giftsWait: () => giftsWait(),
    // How high a friend must hop to pass over the closed leaves, for a walk that crosses the board.
    hopOver: point => leap(point),
    // The friends' walks (world-home-nav.js): the planner's route (points) for `actor` to `end`, undefined while the search is not over,
    // null when there is none; `planSpent` how much of the planner's budget the actor's search has used; `cancelWalk` gives it up.
    planWalk(actor, end, { yaw, allowEndContact = false, allowStartContact = false } = {}) {
      const route = homeNav.request(actor, end, yaw ?? actor.root.rotation.y, { allowEndContact, allowStartContact });
      if (route === undefined) return undefined;
      homeNav.release(actor);
      return route?.points ?? null;
    },
    planSpent: (actor, id) => planBlock.delete(id) ? Infinity : homeNav.spent(actor),
    cancelWalk: actor => homeNav.release(actor),
    // The camera's cue for the level's world has changed, or its targets: look again.
    refresh() { lastCue = null; cameraDirector.setCue(cameraCue()); updateTargets(); },
    head: nose,
    crown: cell => cell.actor ? cell.actor.getSupportPosition(new THREE.Vector3()) : giftSpot(cell),
    camera: () => camera.position.clone(),
    look(cell, point, options) { if (!cell.actor) return; if (point) cell.actor.lookAt(point, options); else cell.actor.clearLook(); },
    gesture: (cell, name) => { if (cell.actor) cell.actor.gesture(name); else if (name === 'oops') wobbleGift(cell); },
    mosi: {
      look(point) { mosi.lookAt(point.clone(), { weight: .6, maxAngle: 28 }); },
      gesture: name => mosiPuppet.gesture(name),
      head: () => mosi.headPosition(new THREE.Vector3()),
      body: () => mosi.root.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
      yaw: () => mosi.root.rotation.y,
      // The actor itself, for a level that moves him (its scripts' `walk` and `walking` are the level's own: levels/<id>/world.js).
      get actor() { return mosi; },
    },
    planMeeting,
    say: line => deferredEvents.push({ type: 'scene-say', line }),
    // A new shot from inside a wait's callback (a line's own `shot` is the usual way).
    cut: options => cameraDirector.shot({ cut: true, ...options }),
    pair: species => nests.find(nest => nest.species === species)?.members ?? [],
    friends: () => nests.flatMap(nest => nest.members),
    homeOf: species => (nests.find(nest => nest.species === species)?.root.position ?? new THREE.Vector3()).clone(),
    pairGesture: (species, name) => { for (const actor of stage.pair(species)) actor.gesture?.(name); },
    // (The obstacles' side of a task script, `task`, and Mosi's walk are the level's: its world adds them to the stage it hands its scripts.)
    beat: (name, cut = false) => { beats.push({ name, t: +time.toFixed(2), cut }); if (beats.length > 60) beats.shift(); },
    // The celebration's gifts (scenes/celebrate.js).
    gifts: { count: () => found().length, hover: i => giftHover(i), across: () => giftAcross(), start: startGifts, end: flyGifts },
    // (Task 7) The light between two looks (engine/looks.js names): `t` of the way from `from` to `to`, the sun's direction `turn` of the way
    // (a level may warm the light before it moves the shadows). Only a level that asks changes it; level 1 never does.
    daylight: (from, to = from, t = 0, turn = t) => mixLook(LOOKS[from] ?? look, LOOKS[to] ?? look, t, turn),
    sendHome(cell) { if (cell.home && !cell.transfer && !cell.moved) startHop(cell); },
    home: cell => cell.moved,
    forceHome(cell) {
      if (cell.moved || !cell.home) return;
      cell.dash = null; cell.transfer = null; homeNav.release(cell.actor);
      cell.actor.root.position.copy(cell.home.end); cell.actor.root.rotation.y = cell.home.nest.restYaw;
      cell.actor.walk?.(false); cell.actor.greet?.(); cell.moved = true; cell.home.nest.pulse = 0;
    },
    homePoint: cell => (cell.home?.nest.root.position ?? cell.root.position).clone().add(new THREE.Vector3(0, .9, 0)),
    homeEnd: cell => (cell.home?.end ?? cell.root.position).clone(),
    // Turn to show the face three-quarters, on the friend's own side: the triceratops nearly to the camera
    // (horns and frill), the long necks well round so the neck is not hidden behind the head.
    faceCamera(cell) {
      if (!cell.actor) return;
      const toward = camera.position.clone().sub(cell.actor.root.position).setY(0), yaw = Math.atan2(-toward.z, toward.x);
      const side = Math.sign(Math.atan2(Math.sin(cell.hideYaw - yaw), Math.cos(cell.hideYaw - yaw))) || 1;
      cell.faceYaw = yaw + side * (cell.species === 'triceratops' ? .45 : .8);
    },
    // A camera beside a walk, on the search camera's side of it: the walkers in profile, not from behind.
    sideOn(from, to) {
      const travel = to.clone().sub(from).setY(0), front = camera.position.clone().sub(cameraDirector.focus()).setY(0).normalize();
      if (travel.lengthSq() < 1e-4) return front;
      const side = new THREE.Vector3(travel.z, 0, -travel.x).normalize();
      // Halfway to the search camera's side keeps the bridge log and the branch out of the foreground.
      return (side.dot(front) < 0 ? side.negate() : side).lerp(front, .5).normalize();
    },
    // A camera side that sees the face of a friend turned `yaw`: in front of it, turned at most `turn` toward the
    // search camera's side (three-quarters), so the obstacle it faces is not between them.
    faceOn(yaw, turn = .8) {
      const ahead = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), search = camera.position.clone().sub(cameraDirector.focus()).setY(0).normalize();
      const angle = Math.atan2(ahead.z * search.x - ahead.x * search.z, ahead.x * search.x + ahead.z * search.z);
      return ahead.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.clamp(angle, -turn, turn));
    },
  };
  // The level's world (levels/<id>/world.js): made now so that it can say what the forest is grown from (its `layout`: where the trees may
  // not stand, the way the trail leads, how the ground is lifted and what low plants dress it); the rest is built once the forest stands.
  levelWorld = createLevelWorld(stage);
  { const { dress, ...fromLevel } = levelWorld.layout; Object.assign(layout, fromLevel, { plants: dress({ avoid: onLeafGround }) }); }

  // Where two friends meet nose to nose: across the screen, so the face shot sees both in profile,
  // in the open between leaves. Each runs there along a straight line on the game clock.
  function planMeeting(a, b) {
    const front = camera.position.clone().sub(cameraDirector.focus()).setY(0).normalize(), side = new THREE.Vector3(front.z, 0, -front.x);
    if (side.dot(b.actor.root.position.clone().sub(a.actor.root.position)) < 0) side.negate();
    // The larger Þórseðla babies stand a little further apart: their nuzzle leans in with their size.
    const reach = cell => cell.actor.noseLocal.x + .03 + .16 * ((cell.actor.lengthFactor ?? 1) - 1);
    const others = cells.filter(cell => cell !== a && cell !== b && !cell.moved && !matchedStatus(cell.status));
    const clearance = point => Math.min(Infinity, ...others.map(cell => Math.hypot(point.x - cell.root.position.x, point.z - cell.root.position.z)));
    const middle = a.actor.root.position.clone().add(b.actor.root.position).multiplyScalar(.5);
    let point = middle, best = -Infinity;
    for (const k of [0, 1.1, 2.2, -1.1, 3.1, -2.2]) {
      const candidate = middle.clone().addScaledVector(front, k), spots = [candidate.clone().addScaledVector(side, -reach(a)), candidate.clone().addScaledVector(side, reach(b))];
      const room = Math.min(clearance(candidate), ...spots.map(clearance)) - Math.abs(k) * .15;
      if (room > best + 1e-6) { best = room; point = candidate; }
      if (clearance(candidate) >= 2.1 && Math.min(...spots.map(clearance)) >= 1.7) { point = candidate; break; }
    }
    const yawA = Math.atan2(-side.z, side.x), plan = [
      { cell: a, to: point.clone().addScaledVector(side, -reach(a)), yaw: yawA },
      { cell: b, to: point.clone().addScaledVector(side, reach(b)), yaw: yawA + Math.PI },
    ];
    for (const spot of plan) spot.to.y = world.heightAt(spot.to.x, spot.to.z) + .085;
    const distance = Math.max(...plan.map(spot => spot.to.distanceTo(spot.cell.actor.root.position)));
    const duration = THREE.MathUtils.clamp(distance / 3.4, .5, 1.05);
    const meetPoint = point.clone().setY(Math.max(...plan.map(spot => spot.cell.actor.noseLocal.y)) + point.y);
    return {
      point: meetPoint, duration,
      start() { for (const spot of plan) { const actor = spot.cell.actor; spot.cell.away = true; spot.cell.dash = { from: actor.root.position.clone(), fromYaw: actor.root.rotation.y, to: spot.to, yaw: spot.yaw, age: 0, duration }; actor.walk?.(true); } },
      finish() { for (const spot of plan) { const actor = spot.cell.actor; spot.cell.dash = null; spot.cell.away = true; actor.root.position.copy(spot.to); actor.root.rotation.y = spot.yaw; actor.walk?.(false); } },
    };
  }
  // How high a friend must be to pass over the closed leaves (domes) it crosses: 0 clear of them, HOP.leap over one.
  function leap(point) {
    let lift = 0;
    for (const other of cells) {
      if (other.vanish > 0 || other.moved || other.open > .5 || matchedStatus(other.status)) continue;
      lift = Math.max(lift, HOP.leap * smooth((HOP.margin - Math.hypot(point.x - other.root.position.x, point.z - other.root.position.z)) / (HOP.margin - HOP.dome)));
    }
    return lift;
  }
  // A matched pair hops home: each friend runs hops straight to its place, a hop every HOP.reach metres.
  function startHop(cell) {
    const from = cell.actor.root.position.clone(), end = cell.home.end, distance = Math.hypot(end.x - from.x, end.z - from.z);
    cell.transfer = { age: 0, waiting: false, from, hops: Math.max(2, Math.round(distance / HOP.reach)), hop: -1, nest: cell.home.nest, end, member: cell.home.member, endYaw: cell.home.nest.restYaw, duration: Math.max(1, distance / HOP.speed) + .25, startedAt: time };
    cell.actor.walk?.(false); cell.actor.setMotion?.('idle');
  }
  function updateHop(cell, dt) {
    const move = cell.transfer, actor = cell.actor; if (!(dt > 0)) return;
    move.age += dt;
    const run = Math.min(1, move.age / (move.duration - .25)), phase = move.hops * run, hop = Math.min(move.hops - 1, Math.floor(phase));
    const x = THREE.MathUtils.lerp(move.from.x, move.end.x, run), z = THREE.MathUtils.lerp(move.from.z, move.end.z, run);
    if (hop !== move.hop) {
      // Each hop starts with the hop gesture; each landing puffs a little dust and thuds.
      if (move.hop >= 0) { fx.emit('poof', actor.root.position, { count: 3, ring: .3 }); deferredEvents.push({ type: 'footstep', surface: 'soil', pan: 0 }); }
      move.hop = hop; actor.gesture?.('hop');
    }
    actor.root.position.set(x, world.heightAt(x, z) + .085 + (run < 1 ? HOP.arc * Math.sin(Math.PI * (phase - hop)) : 0), z);
    actor.root.position.y += leap(actor.root.position);
    const wanted = run > .8 ? move.endYaw : Math.atan2(-(move.end.z - move.from.z), move.end.x - move.from.x);
    actor.root.rotation.y = turnToward(actor.root.rotation.y, wanted, reducedMotion ? 1 : 1 - Math.exp(-dt / .09));
    if (move.age < move.duration) return;
    actor.root.position.copy(move.end); actor.root.rotation.y = move.endYaw; actor.greet?.();
    cell.moved = true; cell.transfer = null; move.nest.pulse = 0; fx.emit('poof', move.end, { count: 5 });
  }
  function updateDash(cell, dt) {
    const dash = cell.dash, actor = cell.actor; if (!dash || !(dt > 0)) return;
    dash.age = Math.min(dash.duration, dash.age + dt);
    const t = dash.age / dash.duration, eased = smooth(t), heading = dash.to.clone().sub(dash.from).setY(0);
    actor.root.position.lerpVectors(dash.from, dash.to, eased); actor.root.position.y += leap(actor.root.position);
    if (heading.lengthSq() < 2.2 * 2.2) actor.root.rotation.y = turnToward(dash.fromYaw, dash.yaw, smooth(t / .55));
    else { const travelYaw = Math.atan2(-heading.z, heading.x); actor.root.rotation.y = t < .7 ? turnToward(dash.fromYaw, travelYaw, smooth(t / .25)) : turnToward(travelYaw, dash.yaw, smooth((t - .7) / .3)); }
    if (t >= 1) { actor.root.position.copy(dash.to); actor.root.rotation.y = dash.yaw; actor.walk?.(false); cell.dash = null; }
  }
  const sceneIds = new Map();
  function playFor(cell, lines) { if (sceneIds.has(cell)) scenes.cancel(sceneIds.get(cell)); sceneIds.set(cell, scenes.play(lines)); }

  function resize(nextWidth = canvas.clientWidth, nextHeight = canvas.clientHeight) {
    if (disposed) return;
    width = Math.max(1, Number(nextWidth) || 1280); height = Math.max(1, Number(nextHeight) || 800);
    const aspect = width / height;
    renderer.setPixelRatio(Math.min(q.pixelRatio * resolution, globalThis.devicePixelRatio || 1, q.maxPixelRatio));
    renderer.setSize(width, height, false);
    camera.fov = SHOT.fov; cameraDirector.setViewport(width, height);
    lastCue = null;
    const stand = levelWorld?.mosiPlace(); // (null while he walks)
    if (mosi && stand) mosi.place(stand.x, stand.z, stand.heading);
    lighting.focus(new THREE.Vector3(-.7, .6, -3.6), 15);
    forest?.update(0, time);
    updateTargets();
  }

  function addHit(root, width, depth, data) {
    const hit = new THREE.Mesh(hitGeometry, hitMaterial);
    hit.scale.set(width / 2, .3, depth / 2); hit.position.y = .3; hit.userData.memory = data;
    root.add(hit); pickables.push(hit); return hit;
  }

  try {
    onProgress('Skógarrjóðrið vaknar…'); resize();
    forest = await createForest(world, layout); world.forest = forest; world.heightAt = (x, z) => forest.heightAt(x, z); forest.actorWarm = .3;
    forestVisibility = createForestVisibility(forest, camera, lighting);
    // The authored journey supplies its own local pollen and water/build
    // effects. Do not also draw the story forest's distant air batches.
    const nativeAir = forest.group.getObjectByName('Atmosphere');
    if (nativeAir) nativeAir.visible = false;
    for (let i = 0; i < CELLS.length; i++) {
      const [x, z] = CELLS[i], y = world.heightAt(x, z);
      const root = new THREE.Group(); root.name = `Felustaður ${i + 1}`; root.position.set(x, y, z); scene.add(root);
      const shade = makeContact(contactResources, 2.6, 2.5); shade.position.y = .095; root.add(shade); contactMeshes.push(shade);
      const leaf = makeLeaf(leafResources); leaf.position.set(0, .32, -1.3); root.add(leaf);
      const hit = addHit(root, 2.4, 2.4, { type: 'leaf', index: i });
      cells.push({ root, leaf, shade, hit, index: i, id: null, species: null, item: null, status: 'hidden', targetOpen: 0, open: 0, revealAge: 100, pending: 0, spring: 0, springV: 0, vanish: 0, closing: false,
        turn: (i % 2 ? -1 : 1) * (Math.PI - .35 + i % 3 * .3), actor: null, gift: null, transfer: null, moved: false });
    }
    // Identical covers share two instanced draws and one shadow draw.
    // Their empty pose groups still animate independently and remain pickable.
    for (const cell of cells) cell.leaf.clear();
    for (const [geometry, material, castShadow] of [[leafResources.geometry, leafResources.material, true], [leafResources.veinGeometry, leafResources.veinMaterial, false]]) {
      const batch = new THREE.InstancedMesh(geometry, material, CELLS.length); batch.castShadow = castShadow; batch.receiveShadow = true; batch.frustumCulled = false;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(batch); leafBatches.push(batch);
    }
    for (let i = 0; i < NESTS.length; i++) {
      const [x, z] = NESTS[i], root = new THREE.Group(); root.name = 'Hvíldarstaður unga'; root.position.set(x, world.heightAt(x, z) + .04, z); scene.add(root);
      const shade = makeContact(contactResources, 3.6, 2.5); shade.position.y = .055; root.add(shade); contactMeshes.push(shade);
      const hit = addHit(root, 3.2, 2.2, { type: 'nest', index: i });
      nests.push({ root, index: i, physicalIndex: i, hit, species: null, members: [], pulse: 100, reunionAge: 100, reunited: false, restOffsets: [restVector(SPECIES[i], 0), restVector(SPECIES[i], 1)], restYaw: restHeading() });
    }
    // The level builds what it stands on and moves with now that the forest, the leaves and the rests exist: the ground's look, its props,
    // its mover (the one that plays the steps).
    await levelWorld.build(); // (a level's world may load its models: its build then returns a promise)
    onProgress('Mosi kemur að hjálpa…');
    mosi = await createActor(world, { name: 'mosi-memory', url: new URL('../../assets/characters/mosi.glb', import.meta.url).href, position: [MOSI_SPOT.x, 0, MOSI_SPOT.z], heading: MOSI_SPOT.heading });
    mosi.root.scale.setScalar(.49); mosi.controlled = true; mosi.lookYawLimit = 25; mosi.lookUpLimit = 20; mosi.species = 'mosi'; measureActor(mosi);
    mosi.lookAt(camera.position, { weight: .38, maxAngle: 20 }); actors.set('mosi', mosi);
    mosiPuppet = createMosiPuppet(mosi);
    mosiShade = makeContact(contactResources, 2.6, 3.8); mosiShade.position.set(MOSI_SPOT.x, world.heightAt(MOSI_SPOT.x, MOSI_SPOT.z) + .095, MOSI_SPOT.z); mosiShade.rotation.y = mosi.root.rotation.y + Math.PI / 2; scene.add(mosiShade);
    contactMeshes.push(mosiShade); contactMeshes.forEach(mesh => { mesh.visible = false; });
    contactBatch = new THREE.InstancedMesh(contactResources.geometry, contactResources.material, contactMeshes.length); contactBatch.frustumCulled = false; contactBatch.renderOrder = 8; scene.add(contactBatch);
    onProgress('Ungarnir finna felustaði…');
    const module = await import('./baby-actors.js');
    babyLibrary = await module.createBabyActors({ scene, species: SPECIES, length: 2.6, instancesPerSpecies: 2 });
    babyActors = Array.isArray(babyLibrary) ? babyLibrary : (babyLibrary.actors ?? []);
    if (babyActors.length < 2 * SPECIES.length) throw new Error(`Minnisspil needs ${2 * SPECIES.length} baby instances.`);
    const memberCounts = {};
    for (const actor of babyActors) {
      actor.root.visible = false; actor.root.scale.setScalar(1);
      actorIds.set(actor, `${actor.species}-${memberCounts[actor.species] ?? 0}`); memberCounts[actor.species] = (memberCounts[actor.species] ?? 0) + 1; measureActor(actor);
      const feet = []; actor.model.traverse(bone => { if (bone.isBone && /Foot/.test(bone.name)) feet.push(bone); }); footBones.set(actor, feet);
    }
    onProgress('Gjafirnar bíða…');
    // Every gift the level hides is made now, two of each, so the first one found shows at once and compiles with the scene.
    // A missing model costs only that gift's picture: the leaf still opens and the basket still counts.
    for (const id of level.gifts) {
      try {
        const pair = [await createGiftItem(id), await createGiftItem(id)];
        for (const item of pair) { item.group.visible = false; scene.add(item.group); }
        giftModels.set(id, pair);
      } catch (error) { console.warn(`The gift "${id}" has no picture:`, error?.message ?? error); }
    }
    try { butterfly = await createButterflyItem(); butterfly.group.visible = false; scene.add(butterfly.group); }
    catch (error) { console.warn('The butterfly has no picture:', error?.message ?? error); }
    onProgress('Ungarnir gera sig tilbúna…');
    await Promise.all(babyActors.map(actor => prepareCharacter(actor.model, lighting.sun, { levels: BABY_LEVELS, casterLevel: 2 })));
    levelWorld.afterBabies?.(babyActors); // (a level that does something to its friends' skins, level 2's plates that glow, does it here, before the scene is compiled)
    resize();
    babyShadows = createMemoryShadowLods(babyActors, lighting.sun);
    idlePlay = createIdlePlay({ actors: idleFriends, random: seededRandom((Number(params.get('seed')) || 251025) ^ 0x2f6e2b1), camera: () => camera, heightAt: (x, z) => world.heightAt(x, z), clear: idleClear, plantNear: idlePlant, butterfly, games: (params.get('idle') ?? '').split(',').filter(name => IDLE_GAMES.includes(name)).length ? params.get('idle').split(',').filter(name => IDLE_GAMES.includes(name)) : IDLE_GAMES,
      sound: name => deferredEvents.push({ type: 'scene-sound', name }) });
    resize();
    onProgress('Laufin eru tilbúin.');
    // Warm the visible scene before the first playable frame.
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
    resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
    resizeObserver?.observe(canvas);
  } catch (error) {
    dispose(); throw error;
  }

  function resetBoard(cards) {
    scenes.cancelAll(); sceneIds.clear(); mosiPuppet?.cancel(); idlePlay?.reset(); stopGifts(); beats.length = 0;
    // A new round starts at full sharpness; the frame times of the last one say nothing about this one.
    frameTime = frameCount = 0; lastAdapt = -1e9; lastStep = 0; if (resolution !== 1) { resolution = 1; resize(width, height); }
    // Mosi back at his place in the glade, standing (the level forgets his walk in its reset below).
    if (mosi) { mosi.root.rotation.z = 0; mosi.place(MOSI_SPOT.x, MOSI_SPOT.z, MOSI_SPOT.heading); mosi.play('idle', { fade: 0, timeScale: reducedMotion ? 0 : 1 }); }
    byId.clear(); fx.reset(); homeNav.reset(); deferredEvents.length = 0; cheerAge = 100; levelWorld.reset(); stepState = initialStepState(); cameraDirector.reset(); lastCue = null; leavesDirty = true; contactsDirty = true; mosiShadeKey = ''; logicalToPhysical.splice(0, logicalToPhysical.length, ...SPECIES.keys());
    for (const actor of babyActors) { actor.root.visible = false; actor.root.scale.setScalar(1); actor.walk?.(false); actor.setMotion?.('idle'); actor.stopGesture?.(); }
    for (const nest of nests) { nest.index = nest.physicalIndex; nest.species = null; nest.members = []; nest.pulse = 100; nest.reunionAge = 100; nest.reunited = false; }
    for (const pair of giftModels.values()) for (const item of pair) { item.group.visible = false; item.busy = false; }
    if (butterfly) butterfly.group.visible = false;
    const available = [...babyActors];
    cards.forEach((card, i) => {
      const cell = cells[i]; if (!cell) return;
      // A gift leaf hides no friend: its cell has no actor, only the item its card names (an instance of the animal comes when it opens).
      let actor = null;
      if (card.species) {
        const actorIndex = available.findIndex(value => value.species === card.species);
        if (actorIndex < 0) throw new Error(`Missing baby for ${card.species}.`);
        actor = available.splice(actorIndex, 1)[0];
      }
      Object.assign(cell, { id: card.id, species: card.species, item: card.item ?? null, status: card.status ?? 'hidden', actor, targetOpen: 0, open: 0, revealAge: 100, pending: 0, spring: 0, springV: 0, vanish: 0, closing: false, gift: null,
        transfer: null, moved: false, dash: null, away: false, home: null, wonderAt: 0, faceYaw: null, hideYaw: 0 });
      cell.leaf.visible = true; cell.shade.visible = false;
      poseLeaf(cell.leaf, leafResources, { turn: cell.turn });
      cell.hit.userData.memory.id = card.id; byId.set(card.id, cell);
      if (!actor) return;
      actor.root.position.copy(cell.root.position); actor.root.position.y += .085;
      // The Triceratops beak points 21° across its body; its own turn restores
      // a welcoming three-quarter face while the two long-bodied species show profile.
      actor.root.rotation.y = cell.hideYaw = card.species === 'triceratops' ? -Math.PI * .39 : -Math.PI / 5;
      actor.clearLook?.(); actor.root.visible = false;
    });
  }

  function setBoard(cards) {
    if (disposed || !Array.isArray(cards)) return;
    const expected = 2 * (level.friends.length + level.gifts.length);
    if (cards.length !== expected) throw new RangeError(`The memory board has ${expected} hiding places.`);
    // This is the init/restart boundary, never an incremental state update.
    // Reset even when a shuffled deck happens to repeat the previous order.
    resetBoard(cards);
    cards.forEach(card => {
      const cell = byId.get(card.id); if (!cell) return;
      cell.status = card.status ?? 'hidden';
      if (!cell.moved && !cell.transfer) cell.targetOpen = visibleStatus(cell.status) ? 1 : 0;
    });
    updateTargets();
  }

  // A tapped leaf squashes and bounces and puffs some dust: a poof to see and hear.
  function kick(cell, amount) { if (!reducedMotion) { cell.spring = amount; cell.springV = 0; } }
  function stepSpring(cell, dt) {
    if (!cell.spring && !cell.springV) return;
    for (let left = dt; left > 1e-6;) {
      const h = Math.min(left, 1 / 120); left -= h;
      cell.springV += (-SPRING.stiffness * cell.spring - SPRING.damping * cell.springV) * h; cell.spring += cell.springV * h;
    }
    if (Math.abs(cell.spring) < 1e-3 && Math.abs(cell.springV) < .01) cell.spring = cell.springV = 0;
  }
  function squash(cell) {
    kick(cell, -.42); fx.emit('poof', cell.root.position, { count: 9, ring: .95 });
    deferredEvents.push({ type: 'scene-sound', name: 'poof' });
  }
  // The leaf has squashed: it swings away and the friend springs out from under it.
  function openCell(cell) {
    cell.targetOpen = 1;
    if (cell.actor) { cell.actor.reveal?.(); cell.actor.root.visible = true; }
  }

  function reveal(id) {
    const cell = byId.get(id); if (!cell || cell.moved || cell.transfer || cell.away) return false;
    squash(cell);
    cell.pending = reducedMotion ? 0 : TAP.squash;
    const other = cells.find(value => value !== cell && value.status === 'revealed' && !value.away);
    cell.status = 'revealed'; cell.revealAge = 0; cell.wonderAt = cell.pending + 1.3;
    // A gift leaf: the animal stands up on the open leaf (updateGift).
    if (cell.item) cell.gift = { model: takeGift(cell.item), age: 0, shownAge: 0, shown: false, phase: 'stand', t: 0, pair: null, wobble: 0 };
    if (!cell.pending) openCell(cell);
    playFor(cell, revealScene(stage, cell, { second: Boolean(other), delay: cell.pending }));
    // A different friend or gift under the second leaf: both react before the leaves close.
    if (other && (other.species !== cell.species || other.item !== cell.item)) scenes.play(mismatchScene(stage, other, cell, { delay: cell.pending }));
    return true;
  }

  // ---- the gifts ----
  const hover = new THREE.Vector3(), flightFrom = new THREE.Vector3(), flightTo = new THREE.Vector3(), flightMid = new THREE.Vector3(), cameraRight = new THREE.Vector3();
  // One of the two instances of an animal that is not on a leaf now (a pair always finds one).
  function takeGift(id) {
    const pair = giftModels.get(id); if (!pair) return null;
    const model = pair.find(value => !value.busy) ?? pair[0]; model.busy = true; return model;
  }
  // Where the basket is on the screen, as the point GIFT.target metres in front of the camera.
  function basketWorldPoint(out) {
    const at = basketPoint();
    camera.updateMatrixWorld();
    out.set(at ? at.x / width * 2 - 1 : -.7, at ? 1 - at.y / height * 2 : .8, .5).unproject(camera).sub(camera.position).normalize();
    return out.multiplyScalar(GIFT.target).add(camera.position);
  }
  // A gift shows its face to the camera (a flat butterfly lies back toward it).
  function faceCamera(model) {
    cameraRight.setFromMatrixColumn(camera.matrixWorld, 0);
    model.group.rotation.set(model.tilt ?? 0, Math.atan2(-cameraRight.z, cameraRight.x), 0, 'YXZ');
  }
  // The pair is found (rules.js 'gift'): both animals rise from their leaves, hover, fly to the basket together and it counts.
  function foundGift(ids) {
    const pair = ids.map(id => byId.get(id)).filter(cell => cell?.gift && cell.gift.phase === 'stand');
    if (pair.length !== 2) return false;
    const record = { landed: 0, item: pair[0].item, cells: pair };
    pair.forEach((cell, index) => { cell.status = 'found'; Object.assign(cell.gift, { phase: 'rise', t: 0, pair: record, index }); });
    const middle = pair[0].root.position.clone().add(pair[1].root.position).multiplyScalar(.5).add(new THREE.Vector3(0, GIFT.hover * .6, 0));
    cameraDirector.nudge(middle, .13, 1.7); mosi.lookAt(middle.clone(), { weight: .6, maxAngle: 28 }); mosi.blink(); // the camera leans in toward the pair for as long as they rise and hover
    return true;
  }
  // A gift under a leaf that closes (a mismatch) ducks down before the leaf is over it.
  function duckGift(cell) { if (cell.gift && cell.gift.phase === 'stand') Object.assign(cell.gift, { phase: 'duck', t: 0 }); }
  // A small shake of the head for a gift that is not the one (the stage's 'oops').
  function wobbleGift(cell) { if (cell.gift) cell.gift.wobble = .6; }
  function releaseGift(cell) {
    const state = cell.gift; if (!state) return;
    if (state.model) { state.model.group.visible = false; state.model.busy = false; }
    cell.gift = null;
  }
  // The state machine runs whether or not the animal's model loaded (a pair must still reach the basket and count); only the drawing needs it.
  const spare = new THREE.Vector3();
  function updateGift(cell, dt) {
    const state = cell.gift; if (!state || state.phase === 'done' || !(dt > 0)) return;
    state.age += dt; state.t += dt;
    const model = state.model, ground = cell.root.position;
    // It comes up when the leaf has swung open; the pop is a little spring.
    if (!state.shown && cell.open > .17) { state.shown = true; state.shownAge = 0; }
    if (state.shown) state.shownAge += dt;
    const place = model ? model.group.position : spare, pop = !state.shown ? 0 : reducedMotion ? 1 : Math.max(.05, easeOutBack(state.shownAge / GIFT.pop));
    const boost = width < 600 ? THREE.MathUtils.clamp(GIFT.phone / width, 1.55, 2.2) : 1;
    let scale = pop * boost;
    place.copy(ground); place.y += .085;
    if (state.phase === 'duck') {
      const k = reducedMotion ? 1 : smooth(state.t / GIFT.duck); scale = pop * boost * (1 - k);
      if (k >= 1) { releaseGift(cell); return; }
    } else if (state.phase === 'rise') {
      const rise = reducedMotion ? 0 : GIFT.rise;
      if (!state.started) { state.started = true; fx.emit('stars', ground.clone().setY(ground.y + .5), { count: 10 }); }
      const e = rise ? easeOutBack(state.t / rise) : 1;
      place.y += THREE.MathUtils.lerp(0, GIFT.hover, e) + (state.t > rise ? Math.sin((state.t - rise) * 3.2 + state.index) * .06 : 0);
      if (state.t >= rise + (reducedMotion ? 0 : GIFT.hold)) { state.phase = 'fly'; state.t = 0; }
    }
    if (state.phase === 'fly') {
      const fly = reducedMotion ? 0 : GIFT.fly, e = smooth(fly ? state.t / fly : 1);
      flightFrom.copy(ground); flightFrom.y += .085 + GIFT.hover;
      basketWorldPoint(flightTo); cameraRight.setFromMatrixColumn(camera.matrixWorld, 0); flightTo.addScaledVector(cameraRight, (state.index - .5) * GIFT.apart);
      flightMid.lerpVectors(flightFrom, flightTo, .35); flightMid.y += 1;
      place.copy(flightFrom).multiplyScalar((1 - e) * (1 - e)).addScaledVector(flightMid, 2 * (1 - e) * e).addScaledVector(flightTo, e * e);
      scale = THREE.MathUtils.lerp(boost, GIFT.shrink, e);
      // A gold star trail behind each animal as it flies (one small star each GIFT.trail seconds, none in the last of the way, where it is near the camera)
      state.trailAge = (state.trailAge ?? 0) + dt;
      if (state.trailAge >= GIFT.trail && e < .85) { state.trailAge = 0; fx.emit('trail', place, { count: 1, spare: 64 }); }
      if (state.t >= fly) {
        if (model) model.group.visible = false;
        state.phase = 'done'; state.pair.landed++;
        if (state.pair.landed === 2) deferredEvents.push({ type: 'scene-sound', name: 'ding' }, { type: 'scene-basket', item: state.pair.item });
        return;
      }
    }
    if (!model) return;
    if (state.wobble > 0) { state.wobble = Math.max(0, state.wobble - dt); place.x += Math.sin(state.age * 38) * .03 * (state.wobble / .6); }
    model.group.visible = state.shown; model.group.scale.setScalar(scale); faceCamera(model); model.animate(state.age);
  }
  // The celebration's gifts (scenes/celebrate.js): the gifts the child found (one of each animal, all three in a finished round) rise from
  // Mosi's basket (his back), float above him and bob while his line says what they were, then fly to the basket in the corner chip, as a
  // found pair did. The same models as the leaves'.
  // (Task 7: a level may lay them out its own way, `layout` { hover(i, n), scale, glow }: level 2's glow in a row on Sólarsyllan. Level 1 gives none.)
  const gift = { phase: 'none', age: 0, flyAge: 0, entries: [], layout: null };
  const found = () => [...new Set(cells.filter(cell => cell.item && cell.status === 'found').map(cell => cell.item))]
    .filter(id => giftModels.get(id)).map(id => ({ id, model: giftModels.get(id)[0] }));
  // Round Mosi's head, a little toward the camera (the shot of them is a close one on his face): one at each side and one high above it
  // (metres across the picture, and the feet's height against his head), so that his face stays clear.
  const GIFT_SLOTS = [[-2.5, -.3], [2.5, -.3], [0, .9]];
  const giftAcross = () => { const front = stage.faceOn(mosi.root.rotation.y, .5); return new THREE.Vector3(front.z, 0, -front.x); };
  function giftHover(i) {
    if (gift.layout) return gift.layout.hover(i, Math.max(1, gift.entries.length));
    const head = mosi.headPosition(new THREE.Vector3()), front = stage.faceOn(mosi.root.rotation.y, .5), [across, rise] = GIFT_SLOTS[i % GIFT_SLOTS.length];
    return head.addScaledVector(giftAcross(), across).addScaledVector(front, 1.3).add(new THREE.Vector3(0, rise, 0));
  }
  function giftOrigin() { const yaw = mosi.root.rotation.y; return new THREE.Vector3(mosi.root.position.x - Math.cos(yaw) * .9, mosi.root.position.y + 1.7, mosi.root.position.z + Math.sin(yaw) * .9); }
  function startGifts(layout = null) {
    stopGifts(); gift.layout = typeof layout?.hover === 'function' ? layout : null; gift.entries = found().map(entry => ({ ...entry, shown: false })); gift.age = 0; gift.phase = gift.entries.length ? 'rise' : 'none';
  }
  function flyGifts() {
    if (gift.phase !== 'rise') return;
    gift.phase = 'fly'; gift.flyAge = 0;
    gift.entries.forEach((entry, i) => { entry.from = giftHover(i); });
  }
  function stopGifts() { for (const entry of gift.entries) entry.model.group.visible = false; unglowGifts(); gift.entries = []; gift.phase = 'none'; gift.layout = null; }
  // (Task 7) A layout's glow: the models' own materials lit warm and breathing, put back as they were when the gifts are gone (the materials are shared with the leaves' copies).
  // (Task 7 fix round 1: in the evening light a little gold over them left four pale stones. Now the texture itself is lit: its colour is raised and warmed, so the
  // pattern of each fossil shows brighter, not covered; a little gold in the emission; and a soft warm halo behind each, an additive sprite made in code, not a picture.
  // The lift is small (a third): more, and the pale ones, the fern and the footprint, went white and lost their prints.)
  const glowSaved = new Map(), GLOW_GOLD = new THREE.Color('#ffc56a'), GLOW_WARM = new THREE.Color(1, .9, .72), GLOW_WHITE = new THREE.Color(1, 1, 1), glowAdd = new THREE.Color(), halos = new Map();
  let haloTexture = null;
  const haloMap = () => haloTexture ??= (() => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d'), fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fill.addColorStop(0, 'rgba(255,226,160,1)'); fill.addColorStop(.3, 'rgba(255,205,130,.85)'); fill.addColorStop(.6, 'rgba(255,175,95,.34)'); fill.addColorStop(.85, 'rgba(255,165,85,.04)'); fill.addColorStop(1, 'rgba(255,160,80,0)');
    g.fillStyle = fill; g.fillRect(0, 0, 64, 64); const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
  })();
  const haloAt = new THREE.Vector3(), haloBox = new THREE.Box3(), haloSize = new THREE.Vector3();
  function glowGift(entry, amount) {
    entry.materials ??= (() => { const list = []; entry.model.group.traverse(object => { if (object.isMesh) for (const m of [object.material].flat()) if (m?.emissive && !list.includes(m)) list.push(m); }); return list; })();
    const k = Math.min(1, Math.max(0, amount));
    for (const m of entry.materials) {
      if (!glowSaved.has(m)) glowSaved.set(m, { color: m.emissive.clone(), intensity: m.emissiveIntensity, base: m.color.clone() });
      const saved = glowSaved.get(m);
      m.color.copy(saved.base).multiply(glowAdd.copy(GLOW_WARM).lerp(GLOW_WHITE, 1 - k)).multiplyScalar(1 + .32 * k);
      m.emissive.copy(saved.color).multiplyScalar(saved.intensity).add(glowAdd.copy(GLOW_GOLD).multiplyScalar(k * .14)); m.emissiveIntensity = 1;
    }
    let halo = halos.get(entry);
    if (!halo) {
      halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      halo.name = 'fossil-halo'; halo.renderOrder = 2; scene.add(halo); halos.set(entry, halo);
    }
    // (a little above the fossil's middle and a little behind it as the camera sees it, level, so the fossil stands in front of its own light and the
    // floor does not cut the light off in a straight line: a sprite faces the camera, so from above its lower half leans down into the ledge; its size is the fossil's, measured once, so it does not
    // breathe as the fossil turns)
    const group = entry.model.group;
    haloBox.setFromObject(group).getCenter(haloAt); haloBox.getSize(haloSize);
    halo.position.copy(haloAt); halo.position.y += .2; haloAt.sub(camera.position).setY(0).normalize();
    halo.position.addScaledVector(haloAt, .35); entry.haloUnit ??= Math.max(haloSize.x, haloSize.y, haloSize.z) / Math.max(.01, group.scale.x); halo.scale.setScalar(1.6 * entry.haloUnit * group.scale.x + .3); halo.material.opacity = .95 * k; halo.visible = group.visible && k > .01;
  }
  function unglowGifts() {
    for (const [m, saved] of glowSaved) { m.emissive.copy(saved.color); m.emissiveIntensity = saved.intensity; m.color.copy(saved.base); } glowSaved.clear();
    for (const halo of halos.values()) { scene.remove(halo); halo.material.dispose(); } halos.clear();
  }
  releaseGifts = () => { stopGifts(); haloTexture?.dispose(); haloTexture = null; };
  function updateGifts(dt) {
    if (gift.phase === 'none' || !(dt > 0)) return;
    gift.age += dt; if (gift.phase === 'fly') gift.flyAge += dt;
    const n = gift.entries.length, fly = reducedMotion ? 0 : GIFT.fly;
    let landed = 0;
    gift.entries.forEach((entry, i) => {
      const group = entry.model.group, delay = i * (gift.layout?.stagger ?? .4), rise = reducedMotion ? 0 : 1.1;
      if (!entry.shown && gift.age >= delay) { entry.shown = true; group.visible = true; fx.emit('stars', giftOrigin(), { count: 8 }); }
      if (!entry.shown) return;
      const k = rise ? THREE.MathUtils.clamp((gift.age - delay) / rise, 0, 1) : 1, e = easeOutBack(k), hover = giftHover(i), origin = giftOrigin();
      const size = gift.layout?.scale ?? 1;
      let scale = THREE.MathUtils.lerp(.05, size, Math.min(1, e));
      group.position.copy(origin).lerp(hover, e); if (k >= 1) group.position.y += Math.sin((gift.age - delay) * 3.1 + i) * .08;
      if (gift.phase === 'fly') {
        const t = smooth(fly ? gift.flyAge / fly : 1); basketWorldPoint(flightTo); flightMid.lerpVectors(entry.from, flightTo, .35); flightMid.y += 1;
        group.position.copy(entry.from).multiplyScalar((1 - t) * (1 - t)).addScaledVector(flightMid, 2 * (1 - t) * t).addScaledVector(flightTo, t * t);
        scale = THREE.MathUtils.lerp(size, GIFT.shrink, t);
        if (t >= 1) { group.visible = false; landed++; }
      }
      // (the glow comes up during the second half of the rise, so the row is lit while it is shown, and breathes a little: Task 7 fix round 1)
      if (gift.layout?.glow) glowGift(entry, (gift.phase === 'fly' ? 1 - smooth(fly ? gift.flyAge / fly : 1) : 1) * THREE.MathUtils.clamp((gift.age - delay - rise * .5) / .5, 0, 1) * (.82 + .18 * Math.sin((gift.age - delay) * 3 + i)));
      group.scale.setScalar(scale); faceCamera(entry.model); entry.model.animate(gift.age);
    });
    if (gift.phase === 'fly' && landed === n) stopGifts();
  }

  // ---- the waiting friends' play (idle-play.js) ----
  // A friend is free to play when it is at its waiting place (found, home, no task and no walk of its own) and not holding something up
  // (a pair the step rules do not count as free: level 1's Þórseðlur hold the branch). Nobody plays once the level is complete.
  const holdsSomething = species => stepState.unlocked.includes(species) && !stepState.free.includes(species);
  function idleFriends() {
    if (stepState.phase === 'complete') return [];
    return cells.filter(cell => cell.actor && cell.moved && !cell.transfer && !cell.dash && cell.actor.root.visible && !levelWorld.hasTravelReservation(cell.actor) && !holdsSomething(cell.species))
      .map(cell => ({ actor: cell.actor, id: actorIds.get(cell.actor), species: cell.species, partner: cells.find(other => other !== cell && other.species === cell.species && other.moved && other.actor)?.actor ?? null }));
  }
  // Nothing may be going on that the child watches or decides: a script, a task, a cut or a glide, the bubbles, a wrong friend's go,
  // a leaf opening or closing, a gift pair on its way to the basket, a pair on its way home.
  function idleBusy() {
    if (scenes.busy() || levelWorld.isBusy() || cameraDirector.isHeld() || cameraDirector.isMoving() || stepState.asking || stepState.failing || stepState.active || gift.phase !== 'none') return true;
    if (cells.filter(cell => cell.status === 'revealed' && !cell.away).length > 1) return true;
    return cells.some(cell => cell.pending > 0 || cell.closing || cell.transfer || cell.dash || (cell.gift && ['rise', 'fly', 'duck'].includes(cell.gift.phase)) || (cell.status === 'revealed' && cell.open < 1) || (cell.status === 'matched' && !cell.moved));
  }
  let solidsAt = -1, solids = [];
  const idleSolids = () => { if (time - solidsAt > .5 || time < solidsAt) { solids = levelWorld.navObjects(); solidsAt = time; } return solids; };
  const segmentGap = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
  const rectsOverlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  // In the search view a friend must not stand in front of a leaf that is still shut: its box on the screen against each leaf's.
  function idleCoversLeaf(actor, x, z) {
    if (cameraDirector.mode() !== 'auto' || cameraDirector.getDebug().intent !== 'glade') return false;
    const lf = actor.lengthFactor ?? 1, r = 1.2 * lf, y = world.heightAt(x, z), points = [];
    for (const dx of [-r, r]) for (const dz of [-r, r]) for (const dy of [0, 1.9 * lf]) points.push(new THREE.Vector3(x + dx, y + dy, z + dz));
    const box = screenBox(points);
    return cells.some(cell => !cell.moved && !matchedStatus(cell.status) && cell.id != null && rectsOverlap(box, screenBox(leafCorners.map(corner => corner.clone().applyMatrix4(cell.leaf.matrixWorld)))));
  }
  // May `actor` stand on `p` while it plays? Not where the level says (level 1: in water, on the boardwalk, by the river), not on a leaf's
  // ground, not by the log or the branch (the level's solids), never nearer to another friend, Mosi or a leaf than it is now, and never
  // in front of a leaf in the search view.
  const idleBlocked = {};
  function idleClear(actor, p) {
    const x = p.x, z = p.z, from = actor.root.position, size = 1.3 * (actor.lengthFactor ?? 1), no = why => { idleBlocked[why] = (idleBlocked[why] ?? 0) + 1; return false; };
    const avoided = levelWorld.avoidIdle(x, z); if (avoided) return no(avoided);
    if (Math.abs(world.heightAt(x, z) - world.heightAt(from.x, from.z)) > .2) return no('slope');
    if (onLeafGround(x, z, .35) && !onLeafGround(from.x, from.z, .35)) return no('leaf');
    const away = (ax, az, need) => Math.hypot(x - ax, z - az) >= Math.min(need, Math.hypot(from.x - ax, from.z - az)) - .01;
    for (const other of babyActors) if (other !== actor && other.root.visible && !away(other.root.position.x, other.root.position.z, (size + 1.3 * (other.lengthFactor ?? 1)) * .9 + .3)) return no('friend');
    if (!away(mosi.root.position.x, mosi.root.position.z, size + 2.4)) return no('mosi');
    for (const object of idleSolids()) if (segmentGap(x, z, object.a, object.b) < object.radius + size * .8 && segmentGap(from.x, from.z, object.a, object.b) >= object.radius + size * .8) return no(object.id ?? 'solid');
    return idleCoversLeaf(actor, x, z) ? no('covers-a-leaf') : true;
  }
  // A plant the layout placed that is worth a sniff, near a point: flowers, ferns, bushes and reeds (not the stones).
  const SNIFFABLE = { fern: .45, bush: .9, flowers: .2, horsetailReed: .5 };
  function idlePlant(x, z, radius) {
    let best = null, nearest = radius;
    for (const plant of layout.plants) {
      const foot = SNIFFABLE[plant.name]; if (foot === undefined) continue;
      const size = foot * plant.scale, gap = Math.hypot(plant.position[0] - x, plant.position[1] - z) - size;
      if (gap > .3 && gap < nearest) { nearest = gap; best = { x: plant.position[0], z: plant.position[1], radius: size }; }
    }
    return best;
  }

  function conceal(ids) {
    for (const id of ids) {
      const cell = byId.get(id); if (!cell || cell.moved || cell.transfer || cell.away) continue;
      // A gift ducks under the closing leaf (the 'oops' wobble of mismatchScene is over by now).
      if (cell.gift) { cell.status = 'hidden'; cell.targetOpen = 0; cell.pending = 0; cell.closing = true; duckGift(cell); continue; }
      if (!cell.actor) continue;
      // The friends already said "oops" (mismatchScene); they only duck under the closing leaf.
      cell.status = 'hidden'; cell.targetOpen = 0; cell.pending = 0; cell.closing = true; cell.actor.clearLook?.(); cell.faceYaw = cell.hideYaw;
      if (!cell.actor.getDebugState?.().gesture) cell.actor.gesture?.('settle');
    }
  }

  function match(ids, nestIndex, species) {
    const physicalIndex = SPECIES.indexOf(species), nest = nests[physicalIndex]; if (!nest || !Number.isInteger(nestIndex)) return false;
    // Discovery order remains the public API, while homes have a stable place.
    // Swapping the two unused slots keeps all three target keys present.
    const oldLogical = logicalToPhysical.indexOf(physicalIndex), displaced = logicalToPhysical[nestIndex];
    logicalToPhysical[nestIndex] = physicalIndex; logicalToPhysical[oldLogical] = displaced;
    nests.forEach(value => { value.index = logicalToPhysical.indexOf(value.physicalIndex); });
    nest.species = species; nest.members = []; nest.reunited = false;
    const pair = [];
    ids.forEach((id, member) => {
      const cell = byId.get(id); if (!cell || cell.moved || cell.transfer) return;
      cell.status = 'matched'; cell.targetOpen = 1; cell.actor.root.visible = true;
      // The walk home starts when the script says (matchScene: after the nuzzle).
      cell.home = { nest, member, end: nest.root.position.clone().add(nest.restOffsets[member]) };
      cell.actor.walk?.(false); cell.actor.setMotion?.('idle'); nest.members.push(cell.actor); pair.push(cell);
    });
    if (pair.length === 2) { for (const cell of pair) { scenes.cancel(sceneIds.get(cell)); sceneIds.delete(cell); } scenes.play(matchScene(stage, pair[0], pair[1], { nestIndex })); }
    else pair.forEach(cell => stage.sendHome(cell));
    mosi.blink(); return true;
  }

  function playNest(index) {
    const nest = nests[logicalToPhysical[index]]; if (!nest?.members.length) return false;
    if (levelWorld.visited()) { for (const actor of nest.members) { if (actor.delight) actor.delight(); else actor.greet?.(); } fx.emit('stars', levelWorld.pairCentre(nest.species), { count: 6 }); return true; }
    if (levelWorld.ownsPair(nest.species)) return false;
    if (nest.members.some(actor => !cells.some(cell => cell.actor === actor && cell.moved))) return false;
    nest.pulse = 0; nest.reunionAge = 0; nest.reunited = true;
    for (const actor of nest.members) {
      actor.greet?.(); actor.setMotion?.('greet');
    }
    fx.emit('reunion',nest.root.position,{count:18,strength:1}); return true;
  }

  function celebrate() {
    cheerAge = 0; mosi.closeEyes(.2, { duration: .15 });
    for (const nest of nests) if (nest.members.length) playNest(nest.index);
  }

  function updateTargets() {
    renderTargets.length = 0;
    tSide.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    tDepth.set(-tSide.z, 0, tSide.x);
    for (const cell of cells) {
      if (cell.id == null) continue;
      // The leaf's own size along the camera's side to side and its depth (not the world's x and z: the search view is turned to the grid), so
      // that neighbouring buttons only overlap where the leaves themselves are that close (44 px at least either way).
      tCentre.copy(cell.root.position); tCentre.y += .45; tCentre.z += .05;
      projectPt(tCentre, projA);
      projectPt(tProbe.copy(tCentre).addScaledVector(tSide, -1.25), projB);
      projectPt(tProbe.copy(tCentre).addScaledVector(tDepth, 1.2), projC);
      projectPt(tProbe.copy(tCentre).addScaledVector(tDepth, -1.2), projD);
      renderTargets.push({ type: 'leaf', id: cell.id, x: projA.x, y: projA.y, width: Math.max(44, Math.abs(projA.x - projB.x) * 2), height: Math.max(44, Math.abs(projC.y - projD.y)), enabled: !matchedStatus(cell.status) && !cell.transfer && !cell.moved });
    }
    for (const nest of nests) {
      // The home target follows the animals' heads. This leaves the lower
      // activity strip free for the stone controls, including on a phone.
      if (levelWorld.ownsPair(nest.species)) tCentre.copy(levelWorld.pairCentre(nest.species));
      else { tCentre.copy(nest.root.position); tCentre.y += 1; }
      projectPt(tCentre, projA);
      tProbe.copy(tCentre); tProbe.x += 1.2;
      projectPt(tProbe, projB);
      const ready = nest.members.length === 2 && nest.members.every(actor => cells.some(cell => cell.actor === actor && cell.moved));
      const minimum = width < 600 ? 44 : 64;
      const selectable = levelWorld.nestSelectable(nest.species);
      renderTargets.push({ type: 'nest', index: nest.index, x: projA.x, y: projA.y, width: Math.max(minimum, Math.min(width < 600 ? 54 : 98, Math.abs(projB.x - projA.x) * 2)), height: Math.max(minimum, Math.min(64, Math.abs(projB.x - projA.x))), enabled: ready && !levelWorld.isBusy() && selectable });
    }
    // A script waiting for taps on an obstacle (the tap-along) makes that obstacle one big target under the still shot, at the point the
    // level says (level 1: over the two crowns for the branch), kept inside the screen; every other target waits for world input to return.
    // A level may give an obstacle a `radius` (metres): its button is then at least as wide as the obstacle looks.
    for (const target of levelWorld.getTargets()) {
      const tapAlong = Boolean(target.tapAlong), point = tapAlong ? levelWorld.tapPoint(target.id) : target.point;
      projectPt(point, projA);
      let size = tapAlong ? Math.round(Math.max(width < 600 ? 150 : 200, Math.min(width, height) * .42)) : width < 600 ? 44 : 64;
      if (!tapAlong && target.radius > 0 && !(target.edge && width < 600)) {
        tProbe.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(target.radius).add(point);
        projectPt(tProbe, projB);
        size = Math.max(size, Math.round(Math.abs(projB.x - projA.x) * 2));
      }
      let px = projA.x, py = projA.y;
      // An obstacle at the very edge of the view (the log on a phone) keeps its button just inside the screen.
      // (a level may mark an obstacle `edge`: one that a narrow view leaves just outside its side, level 2's tunnel on a phone, keeps its button at the screen's edge too)
      if (tapAlong || target.edge || px >= 0 && px <= width && py >= 0 && py <= height) { px = THREE.MathUtils.clamp(px, size / 2 + 8, width - size / 2 - 8); py = THREE.MathUtils.clamp(py, size / 2 + 8, height - size / 2 - 8); }
      renderTargets.push({ type: 'task', id: target.id, x: px, y: py, width: size, height: size, enabled: tapAlong || target.enabled, next: Boolean(target.next), tapAlong, unbuilt: Boolean(target.unbuilt) });
    }
    for (const target of renderTargets) target.enabled &&= target.tapAlong || cameraDirector.isInteractive() && target.x - target.width / 2 >= 8 && target.x + target.width / 2 <= width - 8 && target.y - target.height / 2 >= 8 && target.y + target.height / 2 <= height - 8;
  }

  function update(dt = 0, externalTime) {
    if (disposed) return;
    const delta = Math.min(.1, Math.max(0, Number(dt) || 0));
    if (delta > 0) time = Number.isFinite(externalTime) ? externalTime : time + delta;
    const cameraTravel = cameraDirector.mode() === 'auto' && cameraDirector.isMoving();
    const revealDelta = cameraTravel ? 0 : delta;
    const focusHold = cameraTravel && levelWorld.isBusy();
    const actionDelta = focusHold ? 0 : delta;
    const homeDelta = levelWorld.isBusy() ? 0 : delta;
    if (delta > 0) homeNav.pump(3);
    scenes.update(delta);
    // One friend waits under an open leaf: it wonders where its friend is, again and again.
    const waitingAlone = cells.filter(cell => cell.status === 'revealed' && !cell.away);
    if (waitingAlone.length === 1 && !waitingAlone[0].actor) waitingAlone.length = 0; // a gift on its own leaf has no one to wonder
    if (waitingAlone.length === 1 && delta > 0) {
      const cell = waitingAlone[0]; cell.wonderAt -= revealDelta;
      if (cell.wonderAt <= 0) { if (!cell.actor.getDebugState?.().gesture) cell.actor.gesture('wonder'); cell.wonderAt = 2.7; }
    }
    for (const cell of cells) {
      const before = cell.open, prevSpring = cell.spring, prevVanish = cell.vanish, step = !(delta > 0) || cameraTravel ? 0 : reducedMotion ? 1 : revealDelta / TAP.swing;
      if (cell.pending > 0 && revealDelta > 0) { cell.pending -= revealDelta; if (cell.pending <= 0) { cell.pending = 0; openCell(cell); } }
      cell.open += THREE.MathUtils.clamp(cell.targetOpen - cell.open, -step, step);
      if (revealDelta > 0) {
        // Two leaves close together. Play their soft paper folds just once.
        if (before < 1 && cell.open >= 1) kick(cell, -.2);
        if (before > 0 && cell.open <= 0 && cell.closing) {
          kick(cell, -.34);
          if (foldAge > .12) deferredEvents.push({ type: 'scene-sound', name: 'fold' });
          foldAge = 0;
        }
        stepSpring(cell, revealDelta);
      }
      if (cell.open <= 0) cell.closing = false;
      // The leaf of a friend that has gone, or of a gift that has lifted off, shrinks away where it lies, with a puff.
      const leaving = cell.moved || Boolean(cell.transfer) || cell.away || ['fly', 'done'].includes(cell.gift?.phase);
      if (leaving && cell.vanish < 1 && delta > 0) {
        if (cell.vanish === 0) fx.emit('poof', cell.leaf.position.clone().add(cell.root.position), { count: 6, ring: .5 });
        cell.vanish = reducedMotion ? 1 : Math.min(1, cell.vanish + delta / .22);
      } else if (!leaving) cell.vanish = 0;
      if (cell.open !== before || cell.spring !== prevSpring || cell.vanish !== prevVanish) {
        leavesDirty = true;
        if (cell.open !== before || cell.vanish !== prevVanish) contactsDirty = true;
      }
      poseLeaf(cell.leaf, leafResources, { open: smooth(cell.open), bounce: cell.spring, vanish: cell.vanish, turn: cell.turn });
      const shade = (1 - smooth(cell.open)) * (1 - cell.vanish); cell.shade.scale.set(2.6 * shade + 1e-3, 1, 2.5 * shade + 1e-3);
      updateGift(cell, revealDelta);
      if (cell.dash) updateDash(cell, delta);
      if (cell.actor && !cell.moved && !cell.transfer && !cell.away) {
        cell.actor.root.visible = cell.open > .17;
        if (cell.open > 0) cell.revealAge += revealDelta;
        // The spring out of the leaf is the friend's own peek gesture; the root stays on the ground.
        cell.actor.root.position.y = cell.root.position.y + .085;
        if (cell.faceYaw != null && delta > 0) cell.actor.root.rotation.y = turnToward(cell.actor.root.rotation.y, cell.faceYaw, reducedMotion ? 1 : 1 - Math.exp(-delta / .16));
      }
      if (cell.transfer) updateHop(cell, homeDelta);
    }
    for (const nest of nests) {
      nest.pulse += delta;
      if (nest.members.length === 2 && nest.members.every(actor => cells.some(cell => cell.actor === actor && cell.moved))) levelWorld.bindPair(nest.species, nest.members);
      if (nest.members.length === 2 && !nest.reunited && nest.members.every(actor => cells.some(cell => cell.actor === actor && cell.moved))) playNest(nest.index);
      nest.reunionAge += delta;
    }
    levelWorld.update(actionDelta);
    // The waiting friends' play moves their roots and gestures before their own update reads them.
    idlePlay?.update(delta, { busy: idleBusy(), snap: scenes.busy() || levelWorld.isBusy() });
    for (const actor of babyActors) if (actor.root.visible && delta > 0) {
      const cell = cells.find(value => value.actor === actor);
      const revealHold = cameraTravel && cell && !cell.moved && !cell.transfer;
      actor.update?.(revealHold || cell?.transfer && !homeDelta || focusHold && levelWorld.ownsPair(actor.species) ? 0 : delta);
    }
    levelWorld.afterActors(actionDelta);
    const nextCue = cameraCue();
    if (nextCue !== lastCue) { lastCue = nextCue; cameraDirector.setCue(nextCue); }
    cameraDirector.update(delta);
    lighting.focus(cameraDirector.focus(), cameraDirector.mode() === 'overview' ? 22 : 15);
    cheerAge += delta; foldAge += delta;
    if (cheerAge > 1.2 && cheerAge - delta <= 1.2) mosi.openEyes();
    levelWorld.updateMosi?.(actionDelta); mosiPuppet.update(delta); mosi.update(delta); updateGifts(delta);
    // (each clap of Mosi's is heard: a scene sound, so a glide does not hold it back; game.js plays it where the level has the sound. Task 7 fix round 1)
    for (const hit of mosiPuppet.pollHits()) if (hit.name === 'clap') deferredEvents.push({ type: 'scene-sound', name: 'clap', index: hit.index });
    wind.update(reducedMotion ? 0 : time); sky.update(reducedMotion ? 0 : time, camera);
    scene.updateMatrixWorld();
    fx.update(delta, { actionDt: actionDelta, actors: babyActors, feet: actor => footBones.get(actor) ?? [], camera, viewportHeight: canvas.height });
    actorFrustum.setFromProjectionMatrix(actorView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // Keep animation/navigation alive off camera, but do not submit invisible
    // skins and their shadow-only twins. The generous spheres cover every
    // authored head/tail pose plus a nearby contact shadow.
    for (const actor of babyActors) {
      actorSphere.center.copy(actor.root.position); actorSphere.center.y += .8 * actorSize(actor); actorSphere.radius = 3 * actorSize(actor);
      actor.model.visible = !actor.root.visible || actorFrustum.intersectsSphere(actorSphere);
    }
    actorSphere.center.copy(mosi.root.position); actorSphere.center.y += 1.2; actorSphere.radius = 4.2;
    mosi.model.visible = actorFrustum.intersectsSphere(actorSphere);
    // The contact shade is long along its z: it lies along Mosi's body wherever he stands (not under him on the log).
    // (a level whose friends stand somewhere else than the glade's ground, level 2's upper gorge, says how high the ground is under him)
    const floorY = levelWorld.groundAt?.(mosi.root.position.x, mosi.root.position.z) ?? world.heightAt(mosi.root.position.x, mosi.root.position.z);
    const grounded = mosi.root.position.y < floorY + .3;
    mosiShade.position.set(mosi.root.position.x, floorY + .095, mosi.root.position.z); mosiShade.rotation.y = mosi.root.rotation.y + Math.PI / 2;
    mosiShade.scale.set(grounded ? 2.6 : 0, 1, grounded ? 3.8 : 0); mosiShade.updateMatrixWorld();
    const nextMosiKey = `${mosiShade.position.x.toFixed(3)}|${mosiShade.position.y.toFixed(3)}|${mosiShade.position.z.toFixed(3)}|${mosiShade.rotation.y.toFixed(3)}|${grounded ? 1 : 0}`;
    if (nextMosiKey !== mosiShadeKey) { mosiShadeKey = nextMosiKey; contactsDirty = true; }
    if (contactsDirty) {
      contactMeshes.forEach((mesh, index) => contactBatch.setMatrixAt(index, mesh.matrixWorld));
      contactBatch.instanceMatrix.needsUpdate = true;
      contactsDirty = false;
    }
    if (leavesDirty) {
      const remainingCovers = cells.filter(cell => cell.vanish < 1);
      for (const batch of leafBatches) {
        batch.count = remainingCovers.length; batch.visible = batch.count > 0;
        remainingCovers.forEach((cell, index) => batch.setMatrixAt(index, cell.leaf.matrixWorld)); batch.instanceMatrix.needsUpdate = true;
      }
      leavesDirty = false;
    }
    forest.update(delta, time);
    forestVisibility.update(cameraDirector.focus());
    // All six babies can walk at once. At tablet size the existing quarter
    // skin stays below 0.7 physical pixels of error through its 250px switch
    // (including hysteresis); eyelid/eye-region triangles are always retained.
    // This local threshold leaves screen sizes and other games unchanged.
    updateCharacterLods(camera, canvas.height * (q.name === 'tablet' ? .8 : 1));
    updateTargets(); renderer.info.reset(); renderer.render(scene, camera);
    // (programs: the shader programs the renderer holds, for QA: the playthrough reads them over level 2's through cut)
    lastStats = { drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, programs: renderer.info.programs?.length ?? 0, resolutionScale: resolution };
    if (q.dynamicResolution && delta > 0) {
      frameTime += delta; frameCount++;
      if (frameTime > 1.2) {
        // The shared rule (engine/renderer.js adapt, the Yatzy table): down when the 1.2 s average is slow, back up by .05 when there is headroom.
        // After any change 4 s pass (game time) before a step the other way, so it never flickers; further steps down in a row need no wait.
        const average = frameTime / frameCount, old = resolution, settled = time - lastAdapt >= 4;
        if (average > .038 && (lastStep <= 0 || settled)) resolution = Math.max(.65, Math.round((resolution - .1) * 100) / 100);
        else if (average < .025 && settled) resolution = Math.min(1, Math.round((resolution + .05) * 100) / 100);
        frameTime = frameCount = 0;
        if (old !== resolution) { lastAdapt = time; lastStep = resolution > old ? 1 : -1; resize(width, height); }
      }
    }
  }

  function pick(clientX, clientY) {
    if (disposed || !cameraDirector.isInteractive()) return null;
    const rect = canvas.getBoundingClientRect();
    for (const target of renderTargets) if (target.enabled && target.type !== 'leaf' && Math.abs(clientX - rect.left - target.x) <= target.width / 2 && Math.abs(clientY - rect.top - target.y) <= target.height / 2) return target.type === 'task' ? { type: 'task', id: target.id } : { type: 'nest', index: target.index };
    pointer.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    for (const hit of raycaster.intersectObjects(pickables, false)) {
      const data = hit.object.userData.memory;
      if (data.type === 'leaf') {
        const cell = cells[data.index]; if (cell.id != null && !cell.moved && !cell.transfer && !matchedStatus(cell.status)) return { type: 'leaf', id: cell.id };
      } else if (nests[data.index].members.length && !levelWorld.isBusy()) return { type: 'nest', index: nests[data.index].index };
    }
    return null;
  }

  function dispose() {
    if (disposed) return; disposed = true; resizeObserver?.disconnect();
    for (const actor of babyActors) { if (actor.model) releaseCharacter(actor.model); actor.dispose?.(); }
    babyShadows?.dispose();
    if (!Array.isArray(babyLibrary)) babyLibrary?.dispose?.();
    scenes.cancelAll(); releaseGifts?.(); mosiPuppet?.dispose(); levelWorld?.dispose(); mosi?.dispose(); forestVisibility?.dispose(); forest?.dispose(); sky.dispose();
    for (const pair of giftModels.values()) for (const item of pair) { item.group.removeFromParent(); item.dispose(); }
    if (butterfly) { butterfly.group.removeFromParent(); butterfly.dispose(); }
    leafResources.dispose(); contactResources.dispose(); hitGeometry.dispose(); hitMaterial.dispose();
    fx.dispose(); depthShadow?.target.dispose();
    lighting.sun.shadow.map = null; lighting.sun.dispose(); scene.environment = null; scene.clear(); renderer.renderLists.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }

  // On-screen size of a whole character (its posed, skinned bounds) or of a leaf (its own corners),
  // every corner projected. QA only: the playthrough measures the glade view with it.
  function screenBox(points) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const point of points) {
      projection.copy(point).project(camera);
      const px = (projection.x + 1) * width / 2, py = (1 - projection.y) * height / 2;
      left = Math.min(left, px); right = Math.max(right, px); top = Math.min(top, py); bottom = Math.max(bottom, py);
    }
    const round = value => Math.round(value * 10) / 10;
    return { left: round(left), top: round(top), right: round(right), bottom: round(bottom), width: round(right - left), height: round(bottom - top), inside: left >= 0 && top >= 0 && right <= width && bottom <= height };
  }
  // The posed skin's vertices (skinned meshes that draw, not their shadow twins), every third one.
  function skinPoints(object) {
    object.updateMatrixWorld(true);
    const points = [];
    object.traverse(mesh => {
      if (!mesh.isSkinnedMesh || !mesh.visible || mesh.name.endsWith(' shadow')) return;
      const count = mesh.geometry.attributes.position.count;
      for (let i = 0; i < count; i += 3) points.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
    });
    return points;
  }
  // The vertices of whatever is drawn under `object` (every third one), posed: a gift's silhouette on the screen.
  function drawnPoints(object) {
    object.updateMatrixWorld(true);
    const points = [];
    object.traverse(mesh => {
      if (!mesh.isMesh || !mesh.visible) return;
      const count = mesh.geometry.attributes.position.count;
      for (let i = 0; i < count; i += 3) points.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
    });
    return points;
  }
  function measureFrame() {
    return {
      size: { width, height }, camera: { position: camera.position.toArray(), quaternion: camera.quaternion.toArray() },
      // The gifts on screen now (on a leaf, risen or in flight): the silhouette's box in pixels.
      gifts: cells.filter(cell => cell.gift?.model?.group.visible).map(cell => ({ cell: cell.index, item: cell.item, phase: cell.gift.phase, scale: +cell.gift.model.group.scale.x.toFixed(3), ...screenBox(drawnPoints(cell.gift.model.group)) })),
      babies: cells.filter(cell => cell.actor).map(cell => ({ cell: cell.index, species: cell.species, visible: cell.actor.root.visible, ...screenBox(skinPoints(cell.actor.model)) })),
      mosi: screenBox(skinPoints(mosi.model)),
      homes: nests.map(nest => ({ index: nest.physicalIndex, ...screenBox([nest.root.position.clone().add(new THREE.Vector3(0, 1, 0))]) })),
      leaves: cells.filter(cell => !cell.moved).map(cell => ({ cell: cell.index, status: cell.status, ...screenBox(leafCorners.map(corner => corner.clone().applyMatrix4(cell.leaf.matrixWorld))) })),
    };
  }

  function getDebug({ collision = params.has('qa'), measure = false } = {}) {
    const project = point => { const p = point.clone().project(camera); return { x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2, visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1 }; };
    const leafBounds = cell => {
      if (cell.moved) return null;
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const corner of leafCorners) { const p = project(corner.clone().applyMatrix4(cell.leaf.matrixWorld)); left = Math.min(left, p.x); top = Math.min(top, p.y); right = Math.max(right, p.x); bottom = Math.max(bottom, p.y); }
      return { left, top, right, bottom, width: right - left, height: bottom - top };
    };
    const levelDebug = levelWorld.getDebug({ collision }), bridge = levelDebug.bridge;
    for (const [species, pair] of Object.entries(bridge.pairs ?? {})) {
      const members = nests.find(nest => nest.species === species)?.members ?? [];
      pair.actors = (pair.actors ?? members.map((actor, index) => ({ id: `${species}-${index}`, position: actor.root.position.toArray() }))).map((value, index) => {
        const actor = members[index]; if (!actor) return value;
        const pose = actor.getDebugState?.();
        return { ...value, motion: pose?.motion ?? null, gesture: pose?.gesture ?? null, gait: pose?.gait ?? null, screen: project(actor.root.position), headScreen: project(actor.getNosePosition?.() ?? actor.root.position.clone().add(new THREE.Vector3(0, 1, 0))) };
      });
    }
    const characterLod = babyActors.filter(actor => actor.root.visible).map(actor => {
      let mainTriangles = 0, shadowTriangles = 0; const levels = [];
      actor.model.traverse(mesh => {
        if (!mesh.isMesh) return;
        const count = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
        if (mesh.isSkinnedMesh && mesh.name.endsWith(' shadow')) shadowTriangles += count;
        else if (mesh.visible) { mainTriangles += count; if (mesh.geometry.userData.lod) levels.push({ mesh: mesh.name, triangles: count, source: mesh.geometry.userData.lod.sourceTriangles }); }
      });
      return { species: actor.species, rendered: actor.model.visible, mainTriangles: actor.model.visible ? mainTriangles : 0, shadowTriangles: actor.model.visible ? shadowTriangles : 0, levels };
    });
    const cameraState = cameraDirector.getDebug();
    const collisionActors = collision ? babyActors.filter(actor => actor.root.visible).map(actor => actorCollisionSnapshot(actor, actorIds.get(actor))) : [];
    if (collision) collisionActors.push(actorCollisionSnapshot(mosi, 'mosi'));
    const collisionObjects = (collision ? cells.filter(cell => !cell.moved && cell.open < .2 && !cell.actor?.root.visible) : []).map(cell => {
      const matrix = cell.leaf.matrixWorld, e = matrix.elements, axes = [[e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]], lengths = axes.map(axis => Math.hypot(...axis));
      axes.forEach((axis, i) => axis.forEach((value, j) => { axis[j] = value / lengths[i]; }));
      return { id: `leaf-${cell.id}`, parts: leafResources.collisionSlices.map((slice, i) => ({ name: `leaf-slice-${i}`, kind: 'leaf', center: slice.getCenter(new THREE.Vector3()).applyMatrix4(matrix).toArray(), axes, half: slice.getSize(new THREE.Vector3()).multiplyScalar(.5).toArray().map((value, j) => value * lengths[j]) })) };
    });
    if (collision) collisionObjects.push(...levelDebug.collisionObjects);
    const homeNavigation = { ...homeNav.getDebug(), queued: cells.filter(cell => cell.transfer?.waiting).map(cell => cell.id), active: cells.filter(cell => cell.transfer && !cell.transfer.waiting).map(cell => cell.id) };
    return { ...lastStats, camera: cameraState, cameraDirector: cameraState, scene: { busy: scenes.busy(), waiting: scenes.waiting(), beats, gifts: gift.phase, mosi: mosiPuppet?.current ?? null, mosiWalk: levelDebug.mosiWalk, mosiAcross: levelDebug.mosiAcross, mosiPosition: mosi.root.position.toArray(), mosiAnimation: (mosi.mixer?._actions ?? []).filter(action => action.isRunning() && action.getEffectiveWeight() > 0).map(action => ({ clip: action.getClip().name, timeScale: +action.getEffectiveTimeScale().toFixed(3), weight: +action.getEffectiveWeight().toFixed(2) })) }, cameraPosition: camera.position.toArray(), size: { width, height }, bridge, characterLod, shadowLod: babyShadows?.stats ?? [], fx: fx.getDebug(), forestVisibility: forestVisibility.getDebug(), homeNavigation, collisionActors, collisionObjects,
      // The plants the layout names (dressing.js), so a run can check that none stands where somebody walks.
      dressing: layout.plants, idle: idlePlay ? { ...idlePlay.getDebug(), blocked: idleBlocked } : null,
      glade: { leaves: CELLS, rests: NESTS, river: levelDebug.river }, levelStats: levelDebug.stats ?? null,
      cells: cells.map(cell => ({ id: cell.id, species: cell.species, item: cell.item, gift: cell.gift ? { age: cell.gift.age, phase: cell.gift.phase, shown: cell.gift.shown, t: cell.gift.t, model: cell.gift.model ? { visible: cell.gift.model.group.visible, position: cell.gift.model.group.position.toArray(), scale: cell.gift.model.group.scale.x } : null } : null, status: cell.status, open: cell.open, moving: Boolean(cell.transfer), queued: Boolean(cell.transfer?.waiting), moved: cell.moved, actorVisible: cell.actor?.root.visible ?? false, position: cell.actor?.root.visible ? cell.actor.root.position.toArray() : null, leafBounds: leafBounds(cell), feet: cell.actor?.root.visible ? (footBones.get(cell.actor) ?? []).map(bone => ({ name: bone.name, position: bone.getWorldPosition(new THREE.Vector3()).toArray() })) : [] })),
      nests: nests.map(nest => ({ index: nest.index, physicalIndex: nest.physicalIndex, species: nest.species, count: nest.members.length, reunionAge: nest.reunionAge, noseDistance: nest.species === 'triceratops' && nest.members.length === 2 ? nest.members[0].getNosePosition().distanceTo(nest.members[1].getNosePosition()) : null })),
      ...(measure ? { frame: measureFrame() } : {}),
    };
  }

  return { setBoard, reveal, conceal, match, celebrate, playNest, update, resize, pick,
    /** A gift pair is found (rules.js 'gift'): both animals rise, hover and fly to the basket (the count follows as a 'scene-basket' event). */
    foundGift: ids => foundGift(ids),
    /** True while a found pair is rising or flying to the basket: a leaf tapped then waits, as it does during a match. */
    giftBusy: () => cells.some(cell => cell.gift && ['rise', 'fly'].includes(cell.gift.phase)),
    /** Play a script (scenes.js lines) on the game clock; game.js never reaches the runner itself. */
    runScene: (lines, options) => scenes.play(lines, options),
    /** A tap the child made that a waiting script may take (true when one did). */
    tapScene: target => { const taken = scenes.tap(target); if (taken) updateTargets(); return taken; },
    /** Play a step of the level (a script of its scenes: the level's world says which). Returns the script's id, or null when it cannot start now (the camera or the friends are busy; a travel step is tried again later). */
    playStep: (id, options) => levelWorld.playStep(id, options),
    /** A wrong friend's funny go at an obstacle; the level's fail-done event says when the pair is back. False when it cannot start now. */
    startFail: (species, target) => levelWorld.startFail(species, target),
    /** Mosi's own reaction to a hint (a MOSI_GESTURES name). */
    mosiGesture: name => mosiPuppet.gesture(name),
    /** "Hver getur þetta?": the pairs that may answer bounce, keen (the bubbles are open). */
    eager(species = []) { for (const name of species) stage.pairGesture(name, 'eager'); },
    sceneBusy: () => scenes.busy(),
    getPairReadiness: () => Object.fromEntries(nests.filter(nest => nest.species).map(nest => [nest.species, nest.members.length === 2 && nest.members.every(actor => cells.some(cell => cell.actor === actor && cell.moved))])),
    /** The step rules' state (step-rules.js getState()): the world keeps it and hands it to the level's world. */
    setStepState(snapshot) { stepState = { ...snapshot }; levelWorld.setStepState(snapshot); lastCue = cameraCue(); cameraDirector.setCue(lastCue); updateTargets(); },
    /** The events since the last call: the level's own (a step done, blocked...), the effects' footsteps and the scripts' sounds and lines. */
    pollStepEvents() {
      deferredEvents.push(...levelWorld.pollEvents(), ...fx.pollSteps());
      if (cameraDirector.mode() === 'auto' && cameraDirector.isMoving() && levelWorld.isBusy()) { const ready = deferredEvents.filter(event => event.type === 'bridge-complete' || event.type === 'footstep' || event.type.startsWith('scene-')); for (const event of ready) deferredEvents.splice(deferredEvents.indexOf(event), 1); return ready; }
      return deferredEvents.splice(0);
    },
    setCameraMode(mode) { const changed = cameraDirector.setMode(mode); lastCue = null; updateTargets(); return changed; },
    getCameraState: () => cameraDirector.getDebug(),
    setReducedMotion(value) { reducedMotion = Boolean(value); fx.setReducedMotion(reducedMotion); cameraDirector.setReducedMotion(reducedMotion); mosiPuppet.setReducedMotion(reducedMotion); babyActors.forEach(actor => actor.setReducedMotion?.(reducedMotion)); idlePlay?.setReducedMotion(reducedMotion);
      // The level's mover is calm too, and it answers for Mosi's clip: on his way over the bridge or to the grove he keeps his walk clip (only
      // its time scale is set again); standing, he idles, still when calm.
      levelWorld.setReducedMotion(reducedMotion); },
    setMosiSpeech(amplitude = 0) { const loudness = THREE.MathUtils.clamp(Number(amplitude) || 0, 0, 1); if (loudness < .015) mosi.stopTalking(); else mosi.talk({ mouth: Math.round(loudness * 15).toString(16).repeat(5), duration: .25 }); },
    getTargets: () => renderTargets.map(target => ({ ...target })),
    getDebug,
    dispose,
  };
}
