import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX, MIN, boardSize, cellSize } from "./fit.ts";
import { SIZES } from "./game.ts";

// A phone 320 px wide and 568 high, upright: the page's side padding is 12 px each side, and the
// top bar, the tally line, the status line and the tools leave about 330 px of height for the board.
const UPRIGHT_WIDTH = 320 - 24;
const UPRIGHT_HEIGHT = 330;

test("every size fits a 320 px wide phone upright, with lights of at least 36 px", () => {
  for (const size of SIZES) {
    const cell = cellSize(UPRIGHT_WIDTH, UPRIGHT_HEIGHT, size);
    assert.ok(cell >= 36, `${size} by ${size}: light of ${cell} px`);
    assert.ok(boardSize(cell, size) <= UPRIGHT_WIDTH, `${size} by ${size}: board of ${boardSize(cell, size)} px`);
    assert.ok(boardSize(cell, size) <= UPRIGHT_HEIGHT);
  }
  assert.equal(cellSize(UPRIGHT_WIDTH, UPRIGHT_HEIGHT, 6), 44);
});

test("a short, wide room is limited by its height", () => {
  for (const size of SIZES) {
    const cell = cellSize(500, 220, size);
    assert.ok(boardSize(cell, size) <= 220, `${size} by ${size}`);
    assert.equal(cell, cellSize(220, 220, size));
  }
});

test("a huge room is capped and a tiny one floored", () => {
  for (const size of SIZES) {
    assert.equal(cellSize(4000, 3000, size), MAX);
    assert.equal(cellSize(10, 10, size), MIN);
    assert.equal(cellSize(-5, Number.NaN, size), MIN);
  }
});

test("the light is a whole number of px", () => {
  for (const size of SIZES) assert.ok(Number.isInteger(cellSize(301, 299, size)));
});
