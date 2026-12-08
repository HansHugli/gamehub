import assert from "node:assert/strict";
import { test } from "node:test";
import { SIZES, clues, countSolutions, lineSolvable, makePuzzle, puzzles, type Clues, type Puzzle } from "./game.ts";
import {
  CLUE_FONT,
  CLUE_GAP,
  DIGIT,
  GUTTER_PAD,
  MAX_CELL,
  MIN_CELL,
  NARROW_ROOM,
  SIDE,
  columnClueHeight,
  fitsNarrow,
  layout,
  minCell,
  numberWidth,
  rowClueWidth,
} from "./layout.ts";

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

/** The play area's height on a 320 by 568 phone, below the bar, status line and controls (assumed). */
const PHONE_HEIGHT = 360;

function generated(): Puzzle[] {
  const out: Puzzle[] = [];
  for (const size of SIZES) for (let seed = 1; seed <= 8; seed++) out.push(makePuzzle(size, seeded(seed * 131 + size)));
  return out;
}

function checkFits(c: Clues, size: number, label: string): void {
  for (const width of [NARROW_ROOM, 320]) {
    const l = layout(c, size, width, PHONE_HEIGHT);
    assert.equal(l.font, 14, label);
    assert.ok(l.fits, `${label} fits ${width} px (board ${l.boardWidth})`);
    assert.ok(l.boardWidth <= width, label);
    assert.ok(l.cell >= minCell(c), label);
    const widest = Math.max(...c.rows.map(rowClueWidth));
    assert.ok(l.rowGutter >= widest + GUTTER_PAD, label);
    const tallest = Math.max(...c.cols.map(columnClueHeight));
    assert.ok(l.colGutter >= tallest + GUTTER_PAD, label);
    assert.ok(l.fitsHeight, `${label} fits ${PHONE_HEIGHT} px high (board ${l.boardHeight})`);
  }
  assert.ok(fitsNarrow(c, size), label);
}

test("the arithmetic of clue sizes", () => {
  assert.equal(CLUE_FONT, 14);
  assert.equal(NARROW_ROOM, 320 - 2 * SIDE);
  assert.equal(numberWidth(3), DIGIT);
  assert.equal(numberWidth(12), 2 * DIGIT);
  assert.equal(rowClueWidth([1, 2, 3]), 3 * DIGIT + 2 * CLUE_GAP);
  assert.equal(rowClueWidth([10, 1]), 3 * DIGIT + CLUE_GAP);
  assert.equal(rowClueWidth([]), DIGIT);
  assert.equal(columnClueHeight([1, 1, 1]), 48);
  assert.equal(columnClueHeight([]), 16);
  assert.equal(minCell({ rows: [[1]], cols: [[1], [3]] }), MIN_CELL);
  assert.equal(minCell({ rows: [[10]], cols: [[10], [3]] }), 20);
});

test("every built-in puzzle fits a 320 px phone with 14 px clues", () => {
  for (const p of puzzles()) checkFits(clues(p.solution, p.size), p.size, p.name);
});

test("made puzzles fit a 320 px phone, and none falls back to a built-in", () => {
  let longestRow: number[] = [];
  let tallestCol: number[] = [];
  for (const p of generated()) {
    assert.equal(p.name, "", `size ${p.size} fell back to a built-in`);
    const c = clues(p.solution, p.size);
    checkFits(c, p.size, `made ${p.size}`);
    if (p.size === 15) {
      for (const col of c.cols) for (const n of col) assert.ok(n < 10, "no column run of 10 or more at 15");
    }
    for (const r of c.rows) if (rowClueWidth(r) > rowClueWidth(longestRow)) longestRow = r;
    for (const col of c.cols) if (col.length > tallestCol.length) tallestCol = col;
  }
  console.log(`longest row clue made: ${longestRow.join(" ")} (${rowClueWidth(longestRow)} px); tallest column clue: ${tallestCol.length} numbers`);
  // The worst clues seen, all on one 15 by 15 board, still fit
  const worst: Clues = { rows: Array(15).fill(longestRow), cols: Array(15).fill(tallestCol) };
  checkFits(worst, 15, "worst made clues");
});

test("made puzzles stay unique with the size rule, and the same seed gives the same one", () => {
  for (const size of SIZES) {
    for (let seed = 1; seed <= 3; seed++) {
      const p = makePuzzle(size, seeded(seed * 17 + size));
      const c = clues(p.solution, size);
      assert.ok(lineSolvable(c, size));
      assert.equal(countSolutions(c, size), 1);
      assert.deepEqual(makePuzzle(size, seeded(seed * 17 + size)).solution, p.solution);
    }
  }
});

test("the worst possible clues", () => {
  // Eight 1s in every row and column at 15: the widest row clue there can be
  const ones = [1, 1, 1, 1, 1, 1, 1, 1];
  const busy: Clues = { rows: Array(15).fill(ones), cols: Array(15).fill(ones) };
  const l = layout(busy, 15, NARROW_ROOM, Infinity);
  assert.ok(l.fits, `board ${l.boardWidth}`);
  assert.ok(l.cell >= 13);
  assert.ok(layout(busy, 15, NARROW_ROOM, PHONE_HEIGHT).fitsHeight);
  // A two-digit column number at 15 does not fit the narrow room
  const tall: Clues = { rows: Array(15).fill([1]), cols: [[10], ...Array(14).fill([1])] };
  assert.equal(fitsNarrow(tall, 15), false);
  // A full column at 10 does
  const full: Clues = { rows: Array(10).fill([10]), cols: Array(10).fill([10]) };
  assert.ok(fitsNarrow(full, 10));
  assert.equal(layout(full, 10, NARROW_ROOM, Infinity).cell >= 20, true);
});

test("cells are clamped, a short room shrinks them to the floor, and bad sizes do not fit", () => {
  const c = clues(puzzles()[0]!.solution, 5);
  assert.equal(layout(c, 5, 2000, 2000).cell, MAX_CELL);
  const p15 = puzzles().find((p) => p.size === 15)!;
  const c15 = clues(p15.solution, 15);
  const short = layout(c15, 15, NARROW_ROOM, 100);
  assert.equal(short.cell, minCell(c15));
  assert.equal(short.fitsHeight, false);
  assert.ok(short.fits);
  const roomy = layout(c15, 15, NARROW_ROOM, 1000);
  assert.ok(roomy.cell >= short.cell);
  for (const [w, h] of [
    [0, 300],
    [300, -1],
    [Number.NaN, 300],
    [Infinity, 300],
  ] as const) {
    const bad = layout(c15, 15, w, h);
    assert.equal(bad.fits, false);
    assert.equal(bad.cell, minCell(c15));
  }
});
