// A crossing joins two distant parts of the same lap in XZ only. Limit
// local interactions to one section, including when it straddles the line.
export const SECTION_METRES = 50;
export const DECK_CLEARANCE = 11;

export function differentSection(track, a, b) {
  if (!track?.overpass || !Number.isFinite(a) || !Number.isFinite(b)) return false;
  const d = Math.abs(a - b) % 1;
  return Math.min(d, 1 - d) * track.length > SECTION_METRES;
}

// Used only for cold starts and lost hints. Pick a deck by height, then let
// the ordinary horizontal projection interpolate progress. Including Y in
// every distance test would move a kart along the track on steep ascents.
export function selectDeck(px, py, pz, x, y, z, nearest, reach) {
  if (!Number.isFinite(y) || Math.abs(py[nearest] - y) < DECK_CLEARANCE / 2) return nearest;
  const count = px.length;
  const distance = i => (px[i] - x) ** 2 + (pz[i] - z) ** 2;
  let best = nearest, gap = Math.abs(py[nearest] - y);
  for (let i = 0; i < count; i++) {
    const dy = Math.abs(py[i] - y);
    if (dy >= gap) continue;
    const d = distance(i);
    if (d > reach * reach || d > distance((i + 1) % count) || d > distance((i + count - 1) % count)) continue;
    gap = dy;
    best = i;
  }
  return best;
}
