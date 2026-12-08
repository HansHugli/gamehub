// How big Dusk's lights are drawn, with no screen: the board is a square of `size` lights with a
// gap of GAP of a light between them, made as large as the room allows within MIN and MAX.

/** The gap between two lights, as a share of a light's width. */
export const GAP = 0.14;
/** The smallest and largest light, in px. */
export const MIN = 24;
export const MAX = 76;

/** The board's width in lights: `size` lights and `size - 1` gaps. */
export function span(size: number): number {
  return size + (size - 1) * GAP;
}

/** The width in px of a board of `size` lights of `cell` px each. */
export function boardSize(cell: number, size: number): number {
  return cell * span(size);
}

/** The light's width in whole px for a room of `width` by `height` px. */
export function cellSize(width: number, height: number, size: number): number {
  const room = Math.min(width, height);
  if (!Number.isFinite(room) || room <= 0) return MIN;
  const cell = Math.floor(room / span(size));
  return Math.max(MIN, Math.min(MAX, cell));
}
