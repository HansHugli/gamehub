// How big Etch's board is drawn, with no screen. The plan, so clue text is never under 14 px:
// - Clue text never shrinks: it is always CLUE_FONT px.
// - The row gutter (left of the grid) is as wide as the widest row clue, written across, and the
//   column gutter (above the grid) as tall as the tallest column clue, numbers stacked. The grid
//   takes what remains.
// - A cell is between MIN_CELL and MAX_CELL px, and never narrower than the widest column number
//   plus 2 px, because each column's numbers sit inside one cell's width.
// - When the height is short, cells shrink, but never below that floor; `fitsHeight` then says
//   the board is taller than the room, so the page can let the play area scroll.
// - A puzzle that cannot fit the narrowest phone (NARROW_ROOM wide) is refused by `makePuzzle`,
//   and the built-in drawings are drawn to fit. In practice this means a 15 by 15 puzzle never has
//   a column run of 10 or more: two digits need 20 px cells, and 15 of those leave no room.

import type { Clues } from "./game.ts";

/** The clue text size, in px. */
export const CLUE_FONT = 14;
/** The width of one digit at CLUE_FONT with tabular figures, on the safe side, in px. */
export const DIGIT = 9;
/** The gap between two numbers of a row clue, in px. */
export const CLUE_GAP = 4;
/** The height of one stacked number of a column clue, in px. */
export const CLUE_LINE = 16;
/** The space between the clues and the grid, in px. */
export const GUTTER_PAD = 6;
/** The smallest and largest cell, in px. */
export const MIN_CELL = 13;
export const MAX_CELL = 44;
/** The page's padding on each side of the board, in px. */
export const SIDE = 6;
/** The room for the board on the narrowest phone, 320 px upright. */
export const NARROW_ROOM = 320 - 2 * SIDE;

export type Layout = {
  /** The clue text size, in px. */
  font: number;
  /** A cell's width and height, in px. */
  cell: number;
  /** The width of the row clues' gutter, padding included. */
  rowGutter: number;
  /** The height of the column clues' gutter, padding included. */
  colGutter: number;
  boardWidth: number;
  boardHeight: number;
  /** The board is no wider than the room. */
  fits: boolean;
  /** The board is no taller than the room. */
  fitsHeight: boolean;
};

/** A blank line is shown as a single 0. */
function shown(clue: readonly number[]): readonly number[] {
  return clue.length === 0 ? [0] : clue;
}

/** The width of one number, in px. */
export function numberWidth(n: number): number {
  return String(Math.max(0, Math.floor(n))).length * DIGIT;
}

/** The width of a row clue written across, in px. */
export function rowClueWidth(clue: readonly number[]): number {
  const s = shown(clue);
  let w = 0;
  for (const n of s) w += numberWidth(n);
  return w + (s.length - 1) * CLUE_GAP;
}

/** The height of a column clue with its numbers stacked, in px. */
export function columnClueHeight(clue: readonly number[]): number {
  return shown(clue).length * CLUE_LINE;
}

/** The smallest cell the clues allow: room for the widest column number. */
export function minCell(c: Clues): number {
  let widest = 0;
  for (const col of c.cols) for (const n of shown(col)) widest = Math.max(widest, numberWidth(n));
  return Math.max(MIN_CELL, widest + 2);
}

/** The board's measures for the clues of a `size` by `size` puzzle in a room of `width` by `height` px. */
export function layout(c: Clues, size: number, width: number, height: number): Layout {
  let rowWidest = 0;
  for (const r of c.rows) rowWidest = Math.max(rowWidest, rowClueWidth(r));
  let colTallest = 0;
  for (const col of c.cols) colTallest = Math.max(colTallest, columnClueHeight(col));
  const rowGutter = rowWidest + GUTTER_PAD;
  const colGutter = colTallest + GUTTER_PAD;
  const floor = minCell(c);
  // The width must be a real size; the height may be Infinity ("any height").
  const ok = Number.isFinite(width) && width > 0 && !Number.isNaN(height) && height > 0;
  const n = Math.max(1, size);
  let cell = floor;
  if (ok) {
    const room = Math.min((width - rowGutter) / n, (height - colGutter) / n);
    cell = Math.max(floor, Math.min(MAX_CELL, Math.floor(room)));
  }
  const boardWidth = rowGutter + n * cell;
  const boardHeight = colGutter + n * cell;
  return {
    font: CLUE_FONT,
    cell,
    rowGutter,
    colGutter,
    boardWidth,
    boardHeight,
    fits: ok && boardWidth <= width,
    fitsHeight: ok && boardHeight <= height,
  };
}

/** The clues fit the narrowest phone's width, 320 px upright, with any height. */
export function fitsNarrow(c: Clues, size: number): boolean {
  return layout(c, size, NARROW_ROOM, Infinity).fits;
}
