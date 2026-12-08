import assert from "node:assert/strict";
import { test } from "node:test";
import { SIZES, blank, done, hint, makePuzzle, neighbours, press, restore, solve, solved, tap, undo, type Board, type Game } from "./game.ts";

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

function lit(size: number, cells: number[]): Board {
  const b = blank(size);
  for (const i of cells) b[i] = 1;
  return b;
}

/** The fewest taps that clear the board, by trying every first row and chasing the lights down. */
function chase(board: Board, size: number): number | null {
  let best: number | null = null;
  for (let first = 0; first < 1 << size; first++) {
    let b = board;
    let taps = 0;
    for (let c = 0; c < size; c++) {
      if (first & (1 << c)) {
        b = press(b, size, c);
        taps++;
      }
    }
    for (let r = 1; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (b[(r - 1) * size + c] === 1) {
          b = press(b, size, r * size + c);
          taps++;
        }
      }
    }
    if (solved(b) && (best === null || taps < best)) best = taps;
  }
  return best;
}

test("a tap flips the light and its neighbours, three at a corner, four on an edge, five in the middle", () => {
  for (const size of SIZES) {
    const last = size * size - 1;
    assert.deepEqual(press(blank(size), size, 0), lit(size, [0, 1, size]));
    assert.deepEqual(press(blank(size), size, last), lit(size, [last, last - 1, last - size]));
    assert.deepEqual(press(blank(size), size, size - 1), lit(size, [size - 1, size - 2, 2 * size - 1]));
    assert.deepEqual(press(blank(size), size, 1), lit(size, [0, 1, 2, size + 1]), "top edge");
    assert.deepEqual(press(blank(size), size, size), lit(size, [0, size, 2 * size, size + 1]), "left edge");
    assert.deepEqual(press(blank(size), size, 2 * size - 1), lit(size, [size - 1, 2 * size - 1, 3 * size - 1, 2 * size - 2]), "right edge");
    assert.deepEqual(press(blank(size), size, last - 1), lit(size, [last - 2, last - 1, last, last - 1 - size]), "bottom edge");
    const mid = size + 1;
    assert.deepEqual(press(blank(size), size, mid), lit(size, [mid, mid - 1, mid + 1, mid - size, mid + size]));
    for (let i = 0; i <= last; i++) {
      const r = Math.floor(i / size);
      const c = i % size;
      const edges = (r === 0 || r === size - 1 ? 1 : 0) + (c === 0 || c === size - 1 ? 1 : 0);
      assert.equal(neighbours(size, i).length, 5 - edges);
    }
  }
  const board = lit(5, [3, 7, 12]);
  const copy = board.slice();
  assert.deepEqual(press(press(board, 5, 12), 5, 12), board, "a second tap undoes the first");
  assert.deepEqual(board, copy, "the board given is left as it was");
  assert.equal(press(board, 5, 25), board, "off the board changes nothing");
  assert.equal(press(board, 5, -1), board);
});

test("the game ends when every light is off, and undo takes a tap back", () => {
  assert.equal(solved(blank(4)), true);
  assert.equal(solved(lit(4, [9])), false);
  const game = makePuzzle(5, seeded(3));
  assert.equal(done(game), false);
  const answer = solve(game.start, 5)!;
  let g: Game = game;
  for (const t of answer.taps) g = tap(g, t);
  assert.equal(done(g), true);
  assert.equal(g.taps.length, game.par);
  assert.equal(g.taps.length, answer.par);

  const once = tap(game, 7);
  assert.deepEqual(once.taps, [7]);
  assert.deepEqual(once.lights, press(game.lights, 5, 7));
  assert.deepEqual(game.taps, [], "the game given is left as it was");
  const back = undo(once);
  assert.deepEqual(back.lights, game.lights);
  assert.equal(back.taps.length, 0);
  assert.equal(undo(game), game, "nothing to take back");
  assert.equal(tap(game, 99), game);
});

test("made puzzles can be solved, never start solved, and the same seed deals the same", () => {
  const least: Record<number, number> = { 4: 3, 5: 5, 6: 7 };
  for (const size of SIZES) {
    for (let seed = 1; seed <= 8; seed++) {
      const game = makePuzzle(size, seeded(seed * 31 + size));
      assert.equal(game.size, size);
      assert.equal(game.start.length, size * size);
      assert.equal(solved(game.start), false);
      assert.deepEqual(game.lights, game.start);
      assert.deepEqual(game.taps, []);
      assert.ok(game.par >= least[size]!, `par ${game.par} at ${size}`);
      const answer = solve(game.start, size);
      assert.ok(answer);
      assert.equal(answer.par, game.par);
      assert.equal(chase(game.start, size), game.par, "par agrees with trying every first row");
      let b = game.start;
      for (const t of answer.taps) b = press(b, size, t);
      assert.equal(solved(b), true);
      assert.deepEqual(makePuzzle(size, seeded(seed * 31 + size)), game);
    }
  }
});

test("the par at 4x4 equals brute force over every set of taps", () => {
  const size = 4;
  const masks: number[] = [];
  for (let i = 0; i < 16; i++) {
    let m = 0;
    for (const j of neighbours(size, i)) m |= 1 << j;
    masks.push(m);
  }
  const fewest = new Array<number>(1 << 16).fill(-1);
  for (let set = 0; set < 1 << 16; set++) {
    let board = 0;
    let n = 0;
    for (let i = 0; i < 16; i++) {
      if (set & (1 << i)) {
        board ^= masks[i]!;
        n++;
      }
    }
    if (fewest[board] === -1 || n < fewest[board]!) fewest[board] = n;
  }
  const toBoard = (bits: number): Board => Array.from({ length: 16 }, (_, i) => (bits >> i) & 1);
  let reachable = 0;
  for (let bits = 0; bits < 1 << 16; bits++) {
    const answer = solve(toBoard(bits), size);
    if (fewest[bits] === -1) {
      assert.equal(answer, null, `board ${bits} cannot be solved`);
      continue;
    }
    reachable++;
    assert.ok(answer, `board ${bits} can be solved`);
    assert.equal(answer.par, fewest[bits]);
    let b = toBoard(bits);
    for (const t of answer.taps) b = press(b, size, t);
    assert.equal(solved(b), true);
  }
  assert.equal(reachable, 4096, "4x4 has four taps that change nothing");
  assert.equal(solve(lit(4, [0]), 4), null, "one light in the corner cannot be put out at 4x4");
});

test("at 5x5 and 6x6 the par equals the best of every first row", () => {
  for (const size of [5, 6]) {
    const rng = seeded(size * 7);
    for (let k = 0; k < 40; k++) {
      let board = blank(size);
      let pressed = 0;
      for (let i = 0; i < size * size; i++) {
        if (rng() < 0.3) {
          board = press(board, size, i);
          pressed++;
        }
      }
      const answer = solve(board, size);
      assert.ok(answer);
      assert.ok(answer.par <= pressed);
      assert.equal(answer.par, chase(board, size));
    }
  }
  assert.equal(solve(lit(5, [0]), 5), null, "5x5 has boards that cannot be solved");
  // Every 6x6 board can be solved
  assert.equal(chase(lit(6, [0]), 6), solve(lit(6, [0]), 6)!.par);
});

test("tapping the hint lowers the remaining par by one, down to done", () => {
  for (const size of SIZES) {
    for (let seed = 1; seed <= 4; seed++) {
      let game = makePuzzle(size, seeded(seed * 101 + size));
      // Start from a board the player has already changed
      game = tap(tap(game, 0), size * size - 1);
      let left = solve(game.lights, size)!.par;
      let steps = 0;
      while (!done(game)) {
        const h = hint(game);
        assert.notEqual(h, null);
        game = tap(game, h!);
        const now = solve(game.lights, size)!.par;
        assert.equal(now, left - 1);
        left = now;
        steps++;
        assert.ok(steps <= size * size);
      }
      assert.equal(left, 0);
      assert.equal(hint(game), null);
    }
  }
});

test("restore takes back a saved game and refuses anything else", () => {
  const game = makePuzzle(4, seeded(9));
  assert.deepEqual(restore(JSON.parse(JSON.stringify(game))), game);
  const played = tap(tap(tap(game, 3), 5), 3);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(played))), played);

  const bad = (change: Record<string, unknown>): unknown => ({ ...JSON.parse(JSON.stringify(played)), ...change });
  for (const junk of [null, undefined, "game", 42, [], [1, 2], {}]) assert.equal(restore(junk), null);
  assert.equal(restore(bad({ size: 3 })), null);
  assert.equal(restore(bad({ size: 7 })), null);
  assert.equal(restore(bad({ size: "4" })), null);
  assert.equal(restore(bad({ lights: played.lights.slice(1) })), null);
  assert.equal(restore(bad({ start: [...game.start, 0] })), null);
  assert.equal(restore(bad({ lights: [2, ...played.lights.slice(1)] })), null);
  assert.equal(restore(bad({ lights: ["1", ...played.lights.slice(1)] })), null);
  assert.equal(restore(bad({ taps: [1.5] })), null);
  assert.equal(restore(bad({ taps: [16] })), null);
  assert.equal(restore(bad({ taps: [-1] })), null);
  assert.equal(restore(bad({ taps: "3,5,3" })), null);
  assert.equal(restore(bad({ taps: new Array(10_001).fill(0) })), null);
  assert.equal(restore(bad({ par: String(game.par) })), null);
  assert.equal(restore(bad({ par: game.par + 1 })), null);
  assert.equal(restore(bad({ par: 1.5 })), null);
  assert.equal(restore(bad({ start: blank(4), lights: blank(4), taps: [], par: 0 })), null, "a start already solved");
  assert.equal(restore(bad({ start: lit(4, [0]), lights: lit(4, [0]), taps: [], par: 1 })), null, "a start that cannot be solved");
  assert.equal(restore(bad({ lights: press(played.lights, 4, 10) })), null, "lights that do not follow from the taps");
  assert.equal(restore(bad({ taps: [3, 5] })), null);
});
