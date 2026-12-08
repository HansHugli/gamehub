// How a tap or a drag on Etch's board turns into one action, with no screen. A stroke starts on a
// square; that square decides what the whole stroke does, and a drag stays on one row or column.

import { EMPTY, FILLED, UNKNOWN, type Cell } from "./game.ts";

/** What the player is putting down: ink, or the mark for an empty square. */
export type Mode = "fill" | "mark";
export type Axis = "row" | "column";

/** The state the mode puts down. */
export function modeState(mode: Mode): Cell {
  return mode === "fill" ? FILLED : EMPTY;
}

/**
 * The state a stroke sets, decided by the square it starts on: the mode's state, or back to
 * unknown when that square already holds the mode's state (a tap toggles).
 */
export function target(mode: Mode, current: Cell): Cell {
  const own = modeState(mode);
  return current === own ? UNKNOWN : own;
}

function inside(i: number, size: number): boolean {
  return Number.isInteger(i) && i >= 0 && i < size * size;
}

/** The line a drag from `start` to `here` runs along: the one it moved further along; null for no move. */
export function axisOf(start: number, here: number, size: number): Axis | null {
  if (!inside(start, size) || !inside(here, size) || start === here) return null;
  const dr = Math.abs(Math.floor(here / size) - Math.floor(start / size));
  const dc = Math.abs((here % size) - (start % size));
  return dc >= dr ? "row" : "column";
}

/**
 * The squares a drag covers: from the start square to the square under the finger, along the
 * start's row or column (the given axis, else the one it moved further along). A start outside the
 * board gives nothing; a finger outside it gives the start alone.
 */
export function strokeCells(start: number, here: number, size: number, axis?: Axis | null): number[] {
  if (!inside(start, size)) return [];
  if (!inside(here, size)) return [start];
  const along = axis ?? axisOf(start, here, size);
  if (!along) return [start];
  const r0 = Math.floor(start / size);
  const c0 = start % size;
  const out: number[] = [];
  if (along === "row") {
    const c1 = here % size;
    const step = c1 >= c0 ? 1 : -1;
    for (let c = c0; c !== c1 + step; c += step) out.push(r0 * size + c);
  } else {
    const r1 = Math.floor(here / size);
    const step = r1 >= r0 ? 1 : -1;
    for (let r = r0; r !== r1 + step; r += step) out.push(r * size + c0);
  }
  return out;
}

/**
 * The squares of a stroke that actually change. The start square always takes the stroke's state.
 * The others: a stroke that puts something down only covers unknown squares, so a drag never
 * paints over the other kind; a stroke that clears only clears squares holding the mode's state.
 */
export function strokeChanges(cells: readonly Cell[], covered: readonly number[], mode: Mode, state: Cell): number[] {
  const own = modeState(mode);
  const out: number[] = [];
  covered.forEach((i, k) => {
    const now = cells[i];
    if (now === undefined || now === state) return;
    if (k === 0 || (state === UNKNOWN ? now === own : now === UNKNOWN)) out.push(i);
  });
  return out;
}
