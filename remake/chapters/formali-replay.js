// The live opening over the contents page. The parent owns the pause, the
// close button and the bookmark. This frame never opens a save or a chapter.
import { Scene } from 'three';
import { createActor } from '../engine/actor.js';
import { createAudioContext, createOutput, soundAwake } from '../engine/audio/output.js';
import { playStart } from '../engine/book/show-cards.js';
import { leaveShow } from '../engine/book/show-player.js';
import { pickQuality } from '../engine/quality.js';
import { createRenderer } from '../engine/renderer.js';
import { openingArt } from './formali-props.js';
import { openingSound, startOpening } from './formali.js';

async function replay() {
  const params = new URLSearchParams(location.search);
  const q = pickQuality(params);
  const { renderer, applySize, adapt } = createRenderer(document.getElementById('view'), q);
  applySize();
  const world = { params, q, renderer, scene: new Scene(), actors: new Map(), heightAt: () => 0 };
  const context = createAudioContext();
  const output = context && createOutput(context);
  const cast = { mosi: 'mosi', egill: 'egill', kambedla: 'stegosaurus' };
  const [buffer, art] = await Promise.all([
    openingSound(context), openingArt(),
    ...Object.entries(cast).map(async ([name, model]) => {
      const url = new URL('../assets/characters/' + model + '.glb', import.meta.url).href;
      world.actors.set(name, await createActor(world, { name, url }));
    }),
  ]);
  world.openingArt = art;
  const loading = document.getElementById('loading');
  if (buffer && !await soundAwake(context)) {
    const { element, button } = playStart(document);
    loading.hidden = true;
    element.hidden = false;
    await new Promise(resolve => button.addEventListener('click', () => resolve(soundAwake(context, 2500)), { once: true }));
    element.remove();
  }
  const finish = () => {
    renderer.setAnimationLoop(null);
    leaveShow();
  };
  const player = startOpening({ world, context, output, buffer, finish, replay: true });
  loading.hidden = true;
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = (now - last) / 1000;
    last = now;
    player.tick(false);
    if (dt > 0 && dt < .5) adapt(dt, document.hidden);
  });
}

replay().catch(error => {
  console.error('[formáli]', error);
  leaveShow();
});
