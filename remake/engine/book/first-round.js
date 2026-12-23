import { gamePictures, pictureButton } from './picture.js';

// The sample is over. A child can go straight back to the story here.
export function firstRound(doc, root, title, more, back, game = 'eitt') {
  const panel = doc.createElement('div');
  panel.className = 'first-round';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', title);
  const heading = doc.createElement('strong');
  heading.textContent = title;
  panel.append(heading);
  const next = pictureButton(doc, {
    ...gamePictures[game], label: 'Spila meira',
    onClick: () => { panel.remove(); more(); },
  });
  const story = pictureButton(doc, { art: 'walk', color: 'gold', label: 'Aftur í sögu', onClick: back });
  panel.append(next, story);
  root.append(panel);
  next.focus?.({ preventScroll: true });
  return panel;
}
