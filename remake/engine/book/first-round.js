// End of the little game offered in the story. Keep the table and the cheering
// friend visible above the paper. A full game is always available in the book.
export function firstRound(doc, root, title, more, back) {
  const panel = doc.createElement('div');
  panel.className = 'first-round';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', title);
  const heading = doc.createElement('strong');
  heading.textContent = title;
  panel.append(heading);
  const button = (label, symbol, fn) => {
    const b = doc.createElement('button');
    b.type = 'button';
    const glyph = doc.createElement('span');
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = symbol;
    b.append(glyph, label);
    b.onclick = fn;
    panel.append(b);
    return b;
  };
  const next = button('Spila meira', '▶', () => { panel.remove(); more(); });
  button('Aftur í sögu', '↪', back);
  root.append(panel);
  next.focus?.({ preventScroll: true });
  return panel;
}
