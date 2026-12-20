// The small Blender bakes are optional. Fetch only the ones in this chapter,
// alongside the forest and actors. Each chapter owns its textures for the page.
import { crowdModelFrom, loadCrowdModel } from './critters/crowd-models.js';

export const SPECIES = ['gullfiskur', 'aborri', 'bleikja'];
export const PRINT_MODELS = {
  dragonfly: 'drekafluga', waterBeetle: 'brunnklukka', waterStrider: 'vatnalaesingi', salamander: 'salamandra',
};
const poses = {
  ljosfluga: ['left', 'right'],
  drekafluga: ['hover'], brunnklukka: ['paddle'], vatnalaesingi: ['row'],
  salamandra: ['walkA', 'walkB', 'curl'], froskur: ['leap', 'crouch', 'breathe'],
};
const needed = {
  kafli1: ['hjartatre'],
  kafli2: ['runni', ...SPECIES, 'froskur', ...Object.values(PRINT_MODELS)],
  kafli3: ['runni', 'karfa', ...SPECIES, 'froskur', 'ljosfluga', 'butterfly'],
  kafli4: ['bleikja'],
  kafli5: [...SPECIES, 'drekafluga'],
  kafli6: ['hjartatre'],
  hatid: ['gullfiskur'],
  tjorn3d: SPECIES,
};
// The book opens these scenes on their own page, without the parent chapter.
const replays = {
  vaengir: 'kafli4', tjornin: 'kafli5', djamm: 'kafli5',
  veisla: 'hatid', stjornusmidja: 'hatid',
};

export async function loadStoryModels(world, chapterId) {
  const models = {};
  const jobs = (needed[replays[chapterId] ?? chapterId] ?? []).map(async name => {
    const dir = SPECIES.includes(name) || poses[name] || name === 'butterfly' ? 'critters' : 'props';
    const url = new URL(`../assets/${dir}/${name}.glb`, import.meta.url);
    try {
      if (name === 'butterfly') {
        const { GLTFLoader } = await import('../../dist/vendor/GLTFLoader.js');
        const gltf = world.loadModel ? await world.loadModel(url) : await new GLTFLoader().loadAsync(url.href);
        if (['Body', 'WingL', 'WingR'].every(id => gltf.scene.getObjectByName(id)?.isMesh)) models.butterfly = gltf.scene;
        return;
      }
      const model = world.loadModel ? crowdModelFrom(await world.loadModel(url)) : await loadCrowdModel(url.href);
      if (SPECIES.includes(name) && model.lods.some(l => l.geometry.morphAttributes.position?.[0]?.name !== 'flex')) {
        throw new Error('Missing swim pose');
      }
      if (poses[name]) {
        const geo = model.lods[0].geometry;
        if (!poses[name].every(key => geo.morphAttributes.position?.some(a => a.name === key)) ||
            (['drekafluga', 'ljosfluga'].includes(name) && !geo.attributes.aWing)) throw new Error('Missing wetland animation');
      }
      models[name] = model;
    } catch (error) {
      console.warn(`[story] Using the original ${name} geometry`, error?.message ?? error);
    }
  });
  if (!jobs.length) return;
  // Don't delay a chapter indefinitely on a stalled asset request. Take one
  // snapshot so a late download won't change a fish between jump and catch.
  let timer;
  await Promise.race([Promise.all(jobs), new Promise(resolve => { timer = setTimeout(resolve, 12000); })]);
  clearTimeout(timer);
  world.storyModels = { ...models };
}

// Each short-lived effect can safely dispose its own geometry and material.
export function storyGeometry(world, name, detailed = world.q?.name !== 'low') {
  const lods = world.storyModels?.[name]?.lods;
  return lods?.[detailed ? 0 : lods.length - 1].geometry.clone();
}
