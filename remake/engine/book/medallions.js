// The same Blender relief on each memory and on the completed book's map.
export const RELIEFS = Object.freeze({
  gramedla: 'spor', sloedla: 'notur', flugedla: 'vaengur',
  thorsedla: 'ljosfluga', uggedla: 'fiskur', kambedla: 'hjartatre',
});

// From the stem to the tip, in the order of the goodbyes. The same six
// colours run through the aurora, the flying leaf and the pressed bookmark.
export const FRIEND_LIGHTS = Object.freeze(['#ff9b54', '#5ed8ff', '#e882b8', '#ffd966', '#4fd8b8', '#b88aff']);

export function medallion(doc, friend, className) {
  const image = doc.createElement('img');
  image.className = className;
  image.alt = '';
  image.draggable = false;
  image.decoding = 'async';
  image.onerror = () => { image.hidden = true; };
  image.src = new URL(`../../assets/ferdin/merki-${RELIEFS[friend]}.webp`, import.meta.url).href;
  return image;
}
