export function placePopover(
  el: HTMLElement,
  anchor: HTMLElement,
  desiredWidth: number,
  alignAboveOrBelowOnly = false,
): void {
  const r = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const m = 8;
  const w = Math.min(desiredWidth, vw - 2 * m);
  el.style.width = `${w}px`;
  el.style.left = `${Math.max(m, Math.min(r.left, vw - w - m))}px`;

  if (alignAboveOrBelowOnly) {
    const below = vh - r.bottom - m - 6;
    const above = r.top - m - 6;
    const hgt = el.scrollHeight + 2;
    if (hgt <= below || below >= above) {
      el.style.top = `${r.bottom + 6}px`;
      el.style.maxHeight = `${Math.max(120, below)}px`;
    } else {
      el.style.maxHeight = `${Math.max(120, above)}px`;
      el.style.top = `${Math.max(m, r.top - 6 - Math.min(hgt, above))}px`;
    }
    return;
  }

  const hgt = Math.min(el.scrollHeight + 2, vh - 2 * m);
  const below = vh - r.bottom - m - 6;
  const above = r.top - m - 6;
  el.style.maxHeight = `${vh - 2 * m}px`;
  let top: number;
  if (hgt <= below) top = r.bottom + 6;
  else if (hgt <= above) top = r.top - 6 - hgt;
  else top = Math.max(m, vh - hgt - m);
  el.style.top = `${top}px`;
}
