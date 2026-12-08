import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_PAIRS,
  SIZES,
  adjacent,
  answerOf,
  countSolutions,
  makePuzzle,
  seeded,
  solutions,
  wellFormed,
  extend,
  finish,
  isLinked,
  isSolved,
  markAt,
  neighbour,
  newGame,
  owners,
  snapshot,
  start,
  tap,
  undo,
  type Game,
  type Puzzle,
} from "./game.ts";

function puzzleOf(size: number, pairs: [number, number][]): Puzzle {
  return { size, pairs };
}

// 0 1 2
// 3 4 5
// 6 7 8
// A at 0 and 6, B at 7 and 8. One answer: A = 0,1,2,5,4,3,6 and B = 7,8 (the other is
// A = 0,3,6 and B = 7,4,1,2,5,8).
const P = puzzleOf(3, [
  [0, 6],
  [7, 8],
]);

function withPaths(puzzle: Puzzle, paths: number[][], locked?: boolean[]): Game {
  const g = newGame(puzzle);
  return { ...g, paths, locked: locked ?? g.locked };
}

/** Draws a path for a pair from its first cell, step by step, failing on a refused step. */
function draw(game: Game, cells: number[]): Game {
  const s = start(game, cells[0] as number);
  assert.ok(s, `start at ${cells[0]}`);
  let g = s.game;
  for (const c of cells.slice(1)) {
    const next = extend(g, s.pair, c);
    assert.ok(next, `step to ${c}`);
    g = next;
  }
  return g;
}

test("sizes are 5, 7, 9 and 11", () => {
  assert.deepEqual([...SIZES], [5, 7, 9, 11]);
});

test("neighbour and adjacent: edges, no row wrap, no diagonals", () => {
  assert.equal(neighbour(3, 0, 0), -1);
  assert.equal(neighbour(3, 0, 3), -1);
  assert.equal(neighbour(3, 0, 1), 1);
  assert.equal(neighbour(3, 0, 2), 3);
  assert.equal(neighbour(3, 2, 1), -1);
  assert.equal(neighbour(3, 8, 2), -1);
  assert.equal(neighbour(3, 4, 0), 1);
  assert.equal(neighbour(3, 4, 3), 3);
  assert.ok(adjacent(3, 0, 1));
  assert.ok(adjacent(3, 1, 4));
  assert.ok(!adjacent(3, 2, 3), "no wrap from a row end");
  assert.ok(!adjacent(3, 0, 4), "no diagonal");
  assert.ok(!adjacent(3, 0, 2), "no jump");
  assert.ok(!adjacent(3, 0, 0));
  assert.ok(!adjacent(3, 8, 9), "off the board");
});

test("markAt and owners", () => {
  assert.equal(markAt(P, 0), 0);
  assert.equal(markAt(P, 6), 0);
  assert.equal(markAt(P, 8), 1);
  assert.equal(markAt(P, 4), -1);
  const g = withPaths(P, [[0, 1], [7, 8]]);
  assert.deepEqual(owners(g), [0, 0, -1, -1, -1, -1, -1, 1, 1]);
});

test("newGame starts empty", () => {
  const g = newGame(P);
  assert.deepEqual(g.paths, [[], []]);
  assert.deepEqual(g.locked, [false, false]);
  assert.equal(g.moves, 0);
  assert.equal(g.hints, 0);
  assert.ok(!isSolved(g));
});

test("start on a mark gives the mark alone", () => {
  const s = start(newGame(P), 6);
  assert.ok(s);
  assert.equal(s.pair, 0);
  assert.deepEqual(s.game.paths, [[6], []]);
});

test("start on the end of an unfinished path goes on with it", () => {
  const g = withPaths(P, [[0, 1, 2], []]);
  const s = start(g, 2);
  assert.ok(s);
  assert.equal(s.pair, 0);
  assert.deepEqual(s.game.paths, [[0, 1, 2], []]);
});

test("start refuses empty squares, the middle of a path, the end of a linked path and locked pairs", () => {
  const g = withPaths(P, [[0, 1, 2], []]);
  assert.equal(start(g, 4), null);
  assert.equal(start(g, 1), null);
  assert.equal(start(g, -1), null);
  assert.equal(start(g, 9), null);
  const locked = withPaths(P, [[0, 1, 2], []], [true, false]);
  assert.equal(start(locked, 0), null);
  assert.equal(start(locked, 2), null);
  const linked = withPaths(P, [[0, 3, 6], []]);
  assert.ok(start(linked, 6), "a mark always restarts");
});

test("start on a mark of a pair with a path restarts it", () => {
  const g = withPaths(P, [[0, 1, 2], []]);
  const s = start(g, 0);
  assert.ok(s);
  assert.deepEqual(s.game.paths, [[0], []]);
  const s2 = start(g, 6);
  assert.ok(s2);
  assert.deepEqual(s2.game.paths, [[6], []]);
});

test("extend appends an orthogonal step and refuses diagonals and jumps", () => {
  const s = start(newGame(P), 0);
  assert.ok(s);
  const g = extend(s.game, 0, 1);
  assert.ok(g);
  assert.deepEqual(g.paths[0], [0, 1]);
  assert.equal(extend(g, 0, 5), null, "diagonal");
  assert.equal(extend(g, 0, 3), null, "diagonal back");
  assert.equal(extend(g, 0, 7), null, "jump");
  assert.equal(extend(g, 0, 1), null, "same square");
  assert.equal(extend(g, 1, 4), null, "a pair with nothing drawn");
});

test("extend refuses another pair's mark", () => {
  const g = draw(newGame(P), [0, 3, 4]);
  assert.equal(extend(g, 0, 7), null);
});

test("reaching the other mark links the pair and further steps are refused", () => {
  const g = draw(newGame(P), [0, 3, 6]);
  assert.ok(isLinked(P, 0, g.paths[0] as number[]));
  assert.equal(extend(g, 0, 7), null);
  const h = draw(newGame(P), [6, 3, 0]);
  assert.ok(isLinked(P, 0, h.paths[0] as number[]), "either way round");
});

test("backing up along the own path shortens it, even when linked", () => {
  const g = draw(newGame(P), [0, 1, 2, 5]);
  const back = extend(g, 0, 2);
  assert.ok(back);
  assert.deepEqual(back.paths[0], [0, 1, 2]);
  const linked = draw(newGame(P), [0, 3, 6]);
  const undone = extend(linked, 0, 3);
  assert.ok(undone);
  assert.deepEqual(undone.paths[0], [0, 3]);
  const atMark = extend(undone, 0, 0);
  assert.ok(atMark);
  assert.deepEqual(atMark.paths[0], [0]);
});

test("drawing into another pair's path cuts it to just before the crossed square", () => {
  let g = withPaths(P, [[], [7, 4, 1]]);
  g = draw(g, [0, 1]);
  assert.deepEqual(g.paths[0], [0, 1]);
  assert.deepEqual(g.paths[1], [7, 4]);
});

test("a cut that leaves only the other pair's mark leaves nothing drawn", () => {
  let g = withPaths(P, [[0, 1], [7, 4]]);
  const s = start(g, 1);
  assert.ok(s);
  const next = extend(s.game, 0, 4);
  assert.ok(next);
  g = next;
  assert.deepEqual(g.paths[0], [0, 1, 4]);
  assert.deepEqual(g.paths[1], []);
});

test("cutting a linked path unlinks it", () => {
  let g = withPaths(P, [[], [7, 4, 5, 8]]);
  assert.ok(isLinked(P, 1, g.paths[1] as number[]));
  g = draw(g, [0, 1, 2, 5]);
  assert.deepEqual(g.paths[1], [7, 4]);
  assert.ok(!isLinked(P, 1, g.paths[1] as number[]));
});

test("cutting a locked pair is refused", () => {
  const g = withPaths(P, [[0, 1], [7, 4, 5, 8]], [false, true]);
  const s = start(g, 1);
  assert.ok(s);
  assert.equal(extend(s.game, 0, 4), null);
  assert.equal(extend(g, 1, 5), null, "a locked path does not change");
});

test("tap on a mark removes the pair's whole path from either mark", () => {
  const g = withPaths(P, [[0, 1, 2], [7, 8]]);
  const a = tap(g, 0);
  assert.ok(a);
  assert.deepEqual(a.paths, [[], [7, 8]]);
  const b = tap(g, 8);
  assert.ok(b);
  assert.deepEqual(b.paths, [[0, 1, 2], []]);
  const c = tap(withPaths(P, [[6, 3], []]), 0);
  assert.ok(c, "the mark the path does not start from");
  assert.deepEqual(c.paths, [[], []]);
});

test("tap does nothing on an empty square, a pair with nothing drawn, or a locked pair", () => {
  const g = withPaths(P, [[0, 1, 2], []]);
  assert.equal(tap(g, 4), null);
  assert.equal(tap(g, 1), null, "middle of a path is not a mark");
  assert.equal(tap(g, 7), null);
  assert.equal(tap(withPaths(P, [[0, 1, 2], []], [true, false]), 0), null);
});

test("isSolved is true for the answer", () => {
  const g = draw(draw(newGame(P), [0, 1, 2, 5, 4, 3, 6]), [7, 8]);
  assert.ok(isSolved(g));
});

test("isSolved is false with a pair linked and squares left empty", () => {
  const g = draw(draw(newGame(P), [0, 3, 6]), [7, 8]);
  assert.ok(isLinked(P, 0, g.paths[0] as number[]));
  assert.ok(isLinked(P, 1, g.paths[1] as number[]));
  assert.ok(!isSolved(g));
});

test("isSolved is false for a full but wrong board", () => {
  // A at 0 and 8, B at 1 and 2. B = 1,2 and A = 0,3,6,7,4,5 cover every square but
  // A's end mark, and A is not linked.
  const Q = puzzleOf(3, [
    [0, 8],
    [1, 2],
  ]);
  const g = draw(draw(newGame(Q), [1, 2]), [0, 3, 6, 7, 4, 5]);
  const own = owners(g);
  assert.equal(own.filter((o) => o === -1).length, 1, "only the end mark is not on a path");
  assert.equal(extend(g, 0, 2), null, "cannot go onto B's mark");
  assert.ok(!isSolved(g));
});

test("isSolved is false for hand-built paths with a repeat or a diagonal step", () => {
  const repeat = withPaths(P, [[0, 1, 2, 5, 4, 1, 4, 3, 6], [7, 8]]);
  assert.ok(!isSolved(repeat));
  assert.ok(!isLinked(P, 0, [0, 1, 2, 5, 4, 1, 4, 3, 6]));
  // Every square used once, but A steps diagonally from 2 to 4.
  const diagonal = withPaths(P, [[0, 1, 2, 4, 5, 3, 6], [7, 8]]);
  assert.ok(!isLinked(P, 0, diagonal.paths[0] as number[]));
  assert.ok(!isSolved(diagonal));
  const Q = puzzleOf(3, [
    [0, 8],
    [2, 6],
  ]);
  assert.ok(!isLinked(Q, 0, [0, 4, 8]), "diagonal steps");
  const shared = withPaths(P, [[0, 1, 2, 5, 4, 3, 6], [7, 4, 8]]);
  assert.ok(!isSolved(shared));
  assert.ok(!isLinked(P, 0, [0, 7, 6]), "through another pair's mark");
});

test("a whole drag is one undo step and the move count stays", () => {
  const g0 = withPaths(P, [[], [7, 8]]);
  const before = snapshot(g0);
  const drawn = draw(g0, [0, 1, 2, 5]);
  const done = finish(before, drawn);
  assert.ok(done);
  assert.equal(done.game.moves, 1);
  assert.deepEqual(done.game.paths, [[0, 1, 2, 5], [7, 8]]);
  const back = undo(done.game, done.move);
  assert.deepEqual(back.paths, [[], [7, 8]]);
  assert.deepEqual(back.locked, [false, false]);
  assert.equal(back.moves, 1);
});

test("a cut is undone and the cut path comes back", () => {
  const g0 = withPaths(P, [[], [7, 4, 1]]);
  const before = snapshot(g0);
  const done = finish(before, draw(g0, [0, 1]));
  assert.ok(done);
  assert.deepEqual(done.game.paths[1], [7, 4]);
  assert.deepEqual(undo(done.game, done.move).paths, [[], [7, 4, 1]]);
});

test("a tap is undone", () => {
  const g0 = withPaths(P, [[0, 1, 2], [7, 8]]);
  const before = snapshot(g0);
  const tapped = tap(g0, 6);
  assert.ok(tapped);
  const done = finish(before, tapped);
  assert.ok(done);
  assert.deepEqual(undo(done.game, done.move).paths, [[0, 1, 2], [7, 8]]);
});

test("finish gives null when nothing changed and stores a lone mark as nothing drawn", () => {
  const g0 = withPaths(P, [[0, 1], []]);
  const before = snapshot(g0);
  const s = start(g0, 1);
  assert.ok(s);
  assert.equal(finish(before, s.game), null);
  const pressed = start(newGame(P), 7);
  assert.ok(pressed);
  assert.equal(finish(snapshot(newGame(P)), pressed.game), null, "a press on a mark alone is no move");
  const back = draw(newGame(P), [0, 1]);
  const shortened = extend(back, 0, 0);
  assert.ok(shortened);
  const done = finish(snapshot(back), shortened);
  assert.ok(done);
  assert.deepEqual(done.game.paths[0], []);
});

test("inputs are never changed", () => {
  const g = withPaths(P, [[0, 1], [7, 4]], [false, false]);
  const copy = structuredClone(g);
  start(g, 0);
  start(g, 1);
  extend(g, 0, 4);
  extend(g, 0, 0);
  extend(g, 0, 2);
  tap(g, 0);
  isSolved(g);
  owners(g);
  const before = snapshot(g);
  const beforeCopy = structuredClone(before);
  const s = start(g, 1);
  assert.ok(s);
  const e = extend(s.game, 0, 4);
  assert.ok(e);
  const eCopy = structuredClone(e);
  const done = finish(before, e);
  assert.ok(done);
  undo(done.game, done.move);
  assert.deepEqual(g, copy);
  assert.deepEqual(before, beforeCopy);
  assert.deepEqual(e, eCopy);
  const pCopy = structuredClone(P);
  solutions(P, 2);
  countSolutions(P);
  answerOf(P);
  assert.deepEqual(P, pCopy);
});

// ---- Solver ----

test("the solver finds the one answer of a 3x3 puzzle, each path from its first mark", () => {
  // 0 1 2 / 3 4 5 / 6 7 8 with A at 0 and 2, B at 5 and 3, C at 6 and 8.
  const Q = puzzleOf(3, [
    [0, 2],
    [5, 3],
    [6, 8],
  ]);
  const one = [
    [0, 1, 2],
    [5, 4, 3],
    [6, 7, 8],
  ];
  assert.deepEqual(solutions(Q), [one]);
  assert.equal(countSolutions(Q), 1);
  assert.deepEqual(answerOf(Q), one);
});

test("the solver finds both answers of the 3x3 puzzle P", () => {
  const found = solutions(P, 5);
  assert.ok(Array.isArray(found));
  assert.deepEqual(
    found.map((a) => JSON.stringify(a)).sort(),
    [
      [
        [0, 1, 2, 5, 4, 3, 6],
        [7, 8],
      ],
      [
        [0, 3, 6],
        [7, 4, 1, 2, 5, 8],
      ],
    ]
      .map((a) => JSON.stringify(a))
      .sort(),
  );
});

test("a puzzle with two answers counts 2, and the limit is kept", () => {
  const Q = puzzleOf(3, [[0, 2]]);
  const found = solutions(Q, 5);
  assert.ok(Array.isArray(found));
  assert.deepEqual(
    found.map((a) => a[0]).sort(),
    [
      [0, 1, 4, 3, 6, 7, 8, 5, 2],
      [0, 3, 6, 7, 8, 5, 4, 1, 2],
    ].sort(),
  );
  assert.equal(countSolutions(Q), 2);
  assert.equal(countSolutions(Q, 1), 1);
  const one = solutions(Q, 1);
  assert.ok(Array.isArray(one));
  assert.equal(one.length, 1);
});

test("a puzzle with no answer counts 0", () => {
  assert.equal(countSolutions(puzzleOf(2, [[0, 3], [1, 2]])), 0);
  assert.equal(answerOf(puzzleOf(2, [[0, 3], [1, 2]])), null);
  assert.equal(countSolutions(puzzleOf(3, [[0, 1]])), 0, "squares left over");
});

test("puzzles that are not well formed have no answers", () => {
  const bad: Puzzle[] = [
    puzzleOf(3, [[0, 9]]),
    puzzleOf(3, [[-1, 2]]),
    puzzleOf(3, [[0, 0]]),
    puzzleOf(3, [[0, 2], [2, 8]]),
    puzzleOf(3, [[0, 1.5]]),
    puzzleOf(0, []),
    puzzleOf(2.5, [[0, 1]]),
  ];
  for (const q of bad) {
    assert.ok(!wellFormed(q), JSON.stringify(q));
    assert.equal(countSolutions(q), 0, JSON.stringify(q));
  }
  assert.ok(wellFormed(P));
});

test("the budget gives unknown rather than waiting", () => {
  assert.equal(solutions(puzzleOf(5, [[0, 24]]), 2, 10), "unknown");
});

/** Plain search with no pruning: each pair in turn, from its first mark, every way round. */
function bruteCount(q: Puzzle): number {
  const n = q.size * q.size;
  const own = new Array<number>(n).fill(-1);
  q.pairs.forEach(([a, b], p) => {
    own[a] = p;
    own[b] = p;
  });
  let total = 0;
  const walk = (p: number, at: number): void => {
    if (p === q.pairs.length) {
      if (own.every((o) => o !== -1)) total++;
      return;
    }
    const goal = (q.pairs[p] as [number, number])[1];
    for (const d of [0, 1, 2, 3]) {
      const m = neighbour(q.size, at, d);
      if (m === -1) continue;
      if (m === goal) {
        const nextPair = q.pairs[p + 1];
        walk(p + 1, nextPair ? nextPair[0] : -1);
      } else if (own[m] === -1) {
        own[m] = p;
        walk(p, m);
        own[m] = -1;
      }
    }
  };
  walk(0, (q.pairs[0] as [number, number])[0]);
  return total;
}

test("the solver agrees with a plain search on random 3x3 and 4x4 layouts", () => {
  const rng = seeded(7);
  let some = 0;
  for (let k = 0; k < 300; k++) {
    const size = k % 2 === 0 ? 3 : 4;
    const cells = Array.from({ length: size * size }, (_, i) => i);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cells[i], cells[j]] = [cells[j] as number, cells[i] as number];
    }
    const count = 1 + Math.floor(rng() * (size === 3 ? 3 : 4));
    const pairs: [number, number][] = [];
    for (let p = 0; p < count; p++) pairs.push([cells[2 * p] as number, cells[2 * p + 1] as number]);
    const q = puzzleOf(size, pairs);
    const expected = bruteCount(q);
    const found = solutions(q, 1000);
    assert.ok(Array.isArray(found));
    assert.equal(found.length, expected, JSON.stringify(q));
    if (expected > 0) some++;
    for (const answer of found) {
      assert.ok(isSolved({ ...newGame(q), paths: answer }), JSON.stringify(q));
    }
  }
  assert.ok(some > 20, `layouts with an answer: ${some}`);
});

// ---- Generator and the uniqueness proof ----

const SEEDS_PER_SIZE: Record<number, number> = { 5: 10, 7: 10, 9: 10, 11: 12 };

for (const size of SIZES) {
  test(`made ${size}x${size} puzzles have exactly one answer, fill the board and never start solved`, (t) => {
    const times: number[] = [];
    for (let seed = 1; seed <= (SEEDS_PER_SIZE[size] as number); seed++) {
      const t0 = performance.now();
      const q = makePuzzle(size, seeded(seed * 7919 + size));
      const ms = performance.now() - t0;
      times.push(Math.round(ms));
      assert.ok(ms < 3000, `seed ${seed} took ${ms} ms`);

      assert.ok(wellFormed(q));
      assert.equal(q.size, size);
      assert.ok(q.pairs.length >= 2 && q.pairs.length <= MAX_PAIRS[size], `${q.pairs.length} pairs`);

      const found = solutions(q, 2);
      assert.ok(Array.isArray(found));
      assert.equal(found.length, 1, `seed ${seed}: exactly one answer`);
      const answer = found[0] as number[][];
      const solved = { ...newGame(q), paths: answer };
      assert.ok(isSolved(solved));
      assert.deepEqual(
        owners(solved).filter((o) => o === -1),
        [],
        "every square used",
      );
      for (const path of answer) assert.ok(path.length >= 3, "paths of three squares or more");

      assert.ok(!isSolved(newGame(q)), "never starts solved");
      assert.deepEqual(makePuzzle(size, seeded(seed * 7919 + size)), q, "same seed, same puzzle");
    }
    t.diagnostic(`${size}x${size} make times (ms): ${times.join(", ")}`);
  });
}
