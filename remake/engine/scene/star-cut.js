// Faceted star, shared by the HUD, book and chapter seals.
const STAR_CUT = 'M22 4Q24 0 26 4L31.5 14.8L43.6 16.4Q48 17 44.8 20.3L36 28.9L38.1 41.1Q38.8 45.4 34.9 43.4L24 37.6L13.1 43.4Q9.2 45.4 9.9 41.1L12 28.9L3.2 20.3Q0 17 4.4 16.4L16.5 14.8Z';
export const SLOT_ART = `<svg viewBox="0 0 48 48" aria-hidden="true" stroke-linejoin="round">
  <path class="star-socket" d="${STAR_CUT}"/>
  <g class="star-jewel">
    <path d="${STAR_CUT}" fill="#b85b13" stroke="#432030" stroke-width="2.6" transform="translate(0 1.5)"/>
    <path d="${STAR_CUT}" fill="#ffcf19" stroke="#fff094" stroke-width="1.7"/>
    <path d="M24 3V24L16.5 14.8Z" fill="#ffffcd"/>
    <path d="M24 3V24L31.5 14.8Z" fill="#ffe551"/>
    <path d="M3 18L16.5 14.8L24 24Z" fill="#fff49c"/>
    <path d="M3 18L24 24L12 28.9Z" fill="#ffde34"/>
    <path d="M12 28.9L24 24L10.8 43Z" fill="#ffb109"/>
    <path d="M10.8 43L24 24V37.6Z" fill="#ff9400"/>
    <path d="M24 24L37.2 43L24 37.6Z" fill="#ffbd0a"/>
    <path d="M24 24L36 28.9L37.2 43Z" fill="#ed7912"/>
    <path d="M24 24L45 18L36 28.9Z" fill="#ffad09"/>
    <path d="M24 24L31.5 14.8L45 18Z" fill="#ffed65"/>
    <path d="M6 18L17 16L22 7" fill="none" stroke="#fffce1" stroke-width="2.5" stroke-linecap="round"/>
  </g>
</svg>`;
