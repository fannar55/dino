// The six festival colours, kept as plain data so the letter in the book never imports the stage.
const colours = {
  kambedla: '#8f6aa3', uggedla: '#47908a', thorsedla: '#e9b14d',
  flugedla: '#dc8090', sloedla: '#6793d0', gramedla: '#b37955',
};
const prefix = 'friend/sky/';
const valid = order => order.length === 6 && new Set(order).size === 6 && order.every(key => Object.hasOwn(colours, key));

export function skyOrder(source) {
  const notes = source?.journal?.friendNotes ?? source?.get?.().seen ?? [];
  for (const id of notes) {
    if (typeof id !== 'string' || !id.startsWith(prefix)) continue;
    const order = id.slice(prefix.length).split(',');
    if (valid(order)) return order;
  }
  return [];
}

export function skyColours(source) {
  return skyOrder(source).map(key => colours[key]);
}

export function rememberSky(s, order) {
  if (s.seeking || s.journal?.screening || !valid(order) || skyOrder(s).length) return;
  s.journal?.seen?.(prefix + order.join(','));
}
