import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave, defaultChapter, FLIGHT, flightCheckpoint } from '../engine/save.js';
import { chapterDone, chapterAsked, onwardChapter, MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { BOOK_SHOWS, isVideoUnlocked, isVideoNew, videoSeenId } from '../engine/book/videos.js';
import { chapter as show } from '../chapters/vaengir.js';
import { chapter } from '../chapters/kafli4.js';

const wings = BOOK_SHOWS.find(v => v.id === 'vaengir');
function story() {
  const values = new Map();
  const storage = { getItem:key=>values.get(key), setItem:(key,value)=>values.set(key,value) };
  const save = createSave(storage);
  for(const row of MAP_CHAPTERS.slice(0,3)) save.addStar(row.star);
  return {save, read:()=>createSave(storage)};
}

test('the fourth star survives a refresh, while the story waits for boarding, flight and the far pool', () => {
  const {save,read} = story();
  assert.ok(wings);
  assert.equal(show.id,wings.chapter);
  assert.equal(show.next,null);
  assert.equal(show.locations.ardalur,chapter.locations.ardalur);
  save.addSeen(FLIGHT.invitation);
  assert.equal(flightCheckpoint(read().get()),null,'a tap interrupted before the star is safe');
  assert.equal(save.addStar('k4_flugedla'),true);
  for(const [stage,flag,unlocked] of [['board',null,false],['flight',FLIGHT.boarded,false],['pool',FLIGHT.landed,true]]){
    if(flag) save.addSeen(flag);
    const current=read(), state=current.get();
    assert.equal(flightCheckpoint(state),stage);
    assert.equal(defaultChapter(current),'kafli4');
    assert.equal(chapterDone('kafli4',current),false);
    assert.equal(chapterAsked('flugedla',current,'kafli4'),null);
    assert.equal(chapterAsked('flugedla',current,'kafli1')?.chapter,'kafli4');
    assert.equal(onwardChapter({playing:'kafli1',next:'kafli2',again:true,save:current}),'kafli4');
    assert.equal(isVideoUnlocked(wings,state),unlocked);
    assert.equal(isVideoNew(wings,state),unlocked);
  }
  save.addSeen(videoSeenId('vaengir'));
  assert.equal(isVideoNew(wings,read().get()),false);
  assert.equal(flightCheckpoint(read().get()),'pool','opening the film does not complete the chapter');
  save.addSeen(FLIGHT.finished);
  assert.equal(flightCheckpoint(read().get()),null);
  assert.equal(chapterDone('kafli4',read()),true);
  assert.equal(defaultChapter(read()),'kafli5');
  assert.equal(save.addStar('k4_flugedla'),false);
  assert.equal(read().get().stars.length,4);
});

test('legacy saves can watch the flight and neither map replays nor later stars undo progress',()=>{
  const {save,read}=story();
  assert.equal(isVideoUnlocked(wings,read().get()),false);
  save.addStar('k4_flugedla');
  assert.equal(defaultChapter(read()),'kafli5');
  assert.equal(isVideoUnlocked(wings,read().get()),true);
  assert.equal(chapterAsked('flugedla',read(),'kafli5')?.chapter,'kafli4');
  save.addSeen(FLIGHT.invitation);
  save.addStar('k5_sloedla');
  assert.equal(defaultChapter(read()),'kafli6');
  assert.equal(isVideoUnlocked(wings,read().get()),true);
  assert.equal(chapterDone('kafli4',read()),true);
});
