import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY, FILLED, UNKNOWN, newGame, puzzles, set, undo, type Cell } from "./game.ts";
import { axisOf, modeState, strokeCells, strokeChanges, target } from "./stroke.ts";

test("a tap toggles the mode's state in both modes", () => {
  assert.equal(modeState("fill"), FILLED);
  assert.equal(modeState("mark"), EMPTY);
  assert.equal(target("fill", UNKNOWN), FILLED);
  assert.equal(target("fill", EMPTY), FILLED);
  assert.equal(target("fill", FILLED), UNKNOWN);
  assert.equal(target("mark", UNKNOWN), EMPTY);
  assert.equal(target("mark", FILLED), EMPTY);
  assert.equal(target("mark", EMPTY), UNKNOWN);
});

test("a stroke follows the row or column from the start to the finger", () => {
  // 5 by 5: square 6 is row 1, column 1
  assert.deepEqual(strokeCells(6, 6, 5), [6]);
  assert.deepEqual(strokeCells(6, 9, 5), [6, 7, 8, 9]);
  assert.deepEqual(strokeCells(9, 6, 5), [9, 8, 7, 6]);
  assert.deepEqual(strokeCells(6, 21, 5), [6, 11, 16, 21]);
  assert.deepEqual(strokeCells(21, 1, 5), [21, 16, 11, 6, 1]);
});

test("a diagonal drag snaps to the line it moved further along, or the one locked in", () => {
  // From 6 (row 1, col 1) to 18 (row 3, col 3): equal moves count as along the row
  assert.equal(axisOf(6, 18, 5), "row");
  assert.deepEqual(strokeCells(6, 18, 5), [6, 7, 8]);
  // From 6 to 17 (row 3, col 2): further down than across
  assert.equal(axisOf(6, 17, 5), "column");
  assert.deepEqual(strokeCells(6, 17, 5), [6, 11, 16]);
  // Locked to the row, a finger that wanders down still paints the row
  assert.deepEqual(strokeCells(6, 21, 5, "row"), [6]);
  assert.deepEqual(strokeCells(6, 23, 5, "row"), [6, 7, 8]);
  assert.equal(axisOf(6, 6, 5), null);
});

test("out of range squares are refused", () => {
  assert.deepEqual(strokeCells(-1, 3, 5), []);
  assert.deepEqual(strokeCells(25, 3, 5), []);
  assert.deepEqual(strokeCells(1.5, 3, 5), []);
  assert.deepEqual(strokeCells(3, -1, 5), [3]);
  assert.deepEqual(strokeCells(3, 99, 5), [3]);
  assert.equal(axisOf(3, 99, 5), null);
  assert.deepEqual(strokeChanges([UNKNOWN], [5], "fill", FILLED), []);
});

test("a stroke paints only unknown squares after the first, and clears only its own kind", () => {
  const cells: Cell[] = [UNKNOWN, EMPTY, UNKNOWN, FILLED, UNKNOWN];
  assert.deepEqual(strokeChanges(cells, [0, 1, 2, 3, 4], "fill", FILLED), [0, 2, 4]);
  // Starting on a marked square in fill mode inks that square
  assert.deepEqual(strokeChanges(cells, [1, 2], "fill", FILLED), [1, 2]);
  const clearing: Cell[] = [FILLED, EMPTY, FILLED, UNKNOWN, FILLED];
  assert.deepEqual(strokeChanges(clearing, [0, 1, 2, 3, 4], "fill", UNKNOWN), [0, 2, 4]);
  const marks: Cell[] = [UNKNOWN, FILLED, UNKNOWN];
  assert.deepEqual(strokeChanges(marks, [0, 1, 2], "mark", EMPTY), [0, 2]);
});

test("a whole stroke is one action that one undo takes back", () => {
  const p = puzzles()[0]!;
  let game = newGame(p);
  const covered = strokeCells(0, 4, p.size);
  const changes = strokeChanges(game.cells, covered, "fill", target("fill", game.cells[0]!));
  game = set(game, changes, FILLED);
  assert.equal(game.history.length, 1);
  assert.deepEqual(game.cells.slice(0, 5), [FILLED, FILLED, FILLED, FILLED, FILLED]);
  game = undo(game);
  assert.ok(game.cells.every((v) => v === UNKNOWN));
});
