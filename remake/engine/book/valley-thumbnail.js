// Tiny, wordless field sketches for the six landings in kafli3-valley.
// The bottom right is reserved for the book's play button.
const skies = {
  reeds: '#a7eceb', frogs: '#66bcc8', forest: '#ffdc85', branch: '#d8efb5',
  lake: '#454e86', lookout: '#faaf74',
};
const sketches = {
  reeds: `<path fill="#48abc1" d="M0 39Q14 33 32 42T64 39V64H0Z"/>
    <path stroke="#267366" stroke-width="4" d="M18 60L15 25M32 64V19M42 60L50 31"/>
    <path stroke="#92462b" stroke-width="9" stroke-linecap="round" d="M15 30L13 18M32 24V10M49 32L52 22"/>
    <path fill="#6c9831" d="M28 66Q6 48 4 33Q24 40 28 66M34 66Q31 40 48 35L34 66"/> `,
  frogs: `<ellipse cx="30" cy="51" rx="29" ry="8" fill="#276e60"/>
    <g fill="#a8d844" stroke="#25573c" stroke-width="3">
      <path d="M10 31Q13 17 32 20Q54 17 55 35Q54 49 32 49Q8 49 10 31"/>
      <circle cx="19" cy="22" r="10"/><circle cx="44" cy="22" r="10"/>
    </g><g fill="#233e36"><circle cx="20" cy="22" r="5"/><circle cx="43" cy="22" r="5"/></g>
    <path stroke="#234635" stroke-width="3" fill="none" d="M20 34Q31 44 43 34"/> `,
  forest: `<circle cx="37" cy="19" r="12" fill="#fff9cd"/>
    <path fill="#31705f" d="M0 38L9 16L26 42L47 33L56 14L64 36V64H0Z"/>
    <path fill="#114c4a" d="M26 61V46H11L23 31H18L31 7L45 30H40L52 46H35V61Z"/>
    <path fill="#97be54" d="M0 53Q25 47 64 58V64H0Z"/> `,
  branch: `<path d="M-5 38Q21 39 36 28L58 17M25 35L19 17" stroke="#7f452b" fill="none" stroke-width="8"/>
    <path fill="#238756" d="M24 23Q20 4 38 6Q42 20 24 23M37 29Q49 21 63 36Q43 48 37 29"/>
    <path fill="#ffa72b" stroke="#925633" stroke-width="2" d="M29 36Q13 43 19 56Q38 56 29 36Z"/> `,
  lake: `<path fill="#5bc2c1" d="M0 38Q17 32 31 37T64 34V64H0Z"/>
    <path fill="#ffdb59" stroke="#fffaac" stroke-width="2" d="M31 6L36 16L48 18L40 26L42 37L31 32L20 37L22 26L14 18L26 16Z"/>
    <path stroke="#fff1aa" stroke-linecap="round" stroke-width="3" d="M17 44H40M22 51H34"/> `,
  lookout: `<circle cx="38" cy="15" r="10" fill="#fffad5"/>
    <path fill="#806b95" d="M0 44L18 15L37 40L49 22L64 36V64H0Z"/>
    <path fill="#fff5d5" d="M11 26L18 15L27 27L18 23Z"/>
    <path fill="#2f746a" d="M0 30Q31 51 64 32V64H0Z"/>
    <path fill="#8ad6da" d="M34 40Q7 48 33 51Q45 54 18 62H38Q62 51 35 48Q24 47 34 40"/> `,
};

export function valleyThumbnail(saved, earned) {
  // Match resumeValley, including legacy meadow saves and the moment between
  // awarding the star on the lake and reaching the lookout.
  const point = earned ? 'lookout' : saved === 'meadow' || saved === 'lookout' ? 'lake' : saved;
  if (!saved || !Object.hasOwn(sketches, point)) return '';
  return `<svg viewBox="0 0 64 64" class="chapter-scene" data-valley="${point}" aria-hidden="true">
    <rect width="64" height="64" fill="${skies[point]}"/>${sketches[point]}</svg>`;
}
