// The last page needs only the pop-up book's Egill. Do not start a
// chapter, prepare the mountain, or touch a checkpoint on a finished save.
export const chapter = {
  id: 'heim',
  title: 'Landkönnuðabók Egils',
  look: 'morning',
  start: 'heim',
  startShot: 'home',
  locations: {
    heim: {
      build: ({ THREE }) => ({ group: new THREE.Group(), heightAt: () => 0 }),
      shots: { home: { position: [0, 1, 6], target: [0, 1, 0], fov: 42 } },
    },
  },
  actors: { egill: { url: '../assets/characters/egill.glb', position: [0, 0, 0], heading: 0 } },
  cast: { egill: { name: 'Egill', colour: '#355774' } },
  shots: {},
  lines: {},
  *script(s) { yield s.ready(); },
};
