// A tap anywhere will answer Flugeðla. The small hand leaves the middle
// for the performers and the big words, even with captions turned off.
const drawings = {
  clap: 'M6 17L4 13Q3 10 5 10L8 13L6 6Q6 4 8 5L11 12L11 5Q12 3 13 5L14 12L16 8Q18 7 18 10L17 17Q14 23 8 20ZM18 3L19 1M20 6L23 5',
  stomp: 'M7 3H14V12L20 14Q23 15 21 18H5V12L7 10ZM4 21H22M2 14L1 11',
  higher: 'M5 18L12 11 19 18M5 10L12 3 19 10',
  yes: 'M3 9Q3 3 11 3H14Q21 3 21 10T14 17H10L5 21V16Q3 14 3 9ZM12 6V10M12 13V13.3',
  again: 'M4 10Q6 3 13 4A8 8 0 1 1 6 17M3 4L4 10 10 9',
  freeze: 'M12 2V22M3 7L21 17M3 17L21 7M9 4L12 7 15 4M9 20L12 17 15 20',
  jump: 'M5 10L12 3 19 10M12 3V16M4 17L2 15M20 17L22 15M7 21H17',
  click: 'M4 16L7 13 11 20 15 5 18 12 21 8M3 4L5 7M11 1V4M19 3L17 6',
};

export function answerCue(c) {
  const doc = c.world.page ?? globalThis.document;
  if (!doc?.body?.append) return null;
  const ui = doc.createElement('div');
  ui.className = 'pond-answer';
  ui.setAttribute('aria-hidden', 'true');
  ui.hidden = true;
  doc.body.append(ui);
  let current = null;
  return {
    show(action, beat, answered) {
      if (current !== action) {
        current = action;
        ui.hidden = !action;
        if (action) ui.innerHTML = `<svg viewBox="0 0 58 32" fill="none" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <g transform="translate(30 4)" stroke="#fff9cd"><path d="${drawings[action]}"/></g>
          <circle cx="13" cy="10" r="7" stroke="#fffaae" opacity=".8"/>
          <path stroke="#633918" fill="#ffda66" d="M11 26L5 18Q4 14 8 15L11 18V10Q13 6 15 10V15Q17 12 19 15Q22 14 22 17Q26 17 25 21L23 28H12Z"/>
        </svg>`;
      }
      if (!action) return;
      const pulse = c.reduced ? 0 : (1 - (beat % 1)) ** 3;
      ui.style.transform = 'translateY(-50%) scale(' + (1 + pulse * .1) + ')';
      ui.style.backgroundColor = answered ? '#076a64ed' : '#163947de';
    },
    remove() { ui.remove(); },
  };
}
