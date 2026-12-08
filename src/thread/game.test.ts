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
  hint,
  newTally,
  countSolved,
  saveTally,
  restoreTally,
  saveGame,
  restore,
  validPath,
  stepToward,
  type Game,
  type Puzzle,
} from "./game.ts";

function puzzleOf(size: number, pairs: [number, number][]): Puzzle {
  return { size, pairs };
}

test("stepToward takes one side step closer, larger gap first", () => {
  // 5 x 5: cell = row * 5 + column
  assert.equal(stepToward(5, 0, 4), 1); // same row, to the right
  assert.equal(stepToward(5, 4, 0), 3); // same row, to the left
  assert.equal(stepToward(5, 2, 22), 7); // same column, down
  assert.equal(stepToward(5, 22, 2), 17); // same column, up
  assert.equal(stepToward(5, 0, 13), 1); // 2 rows, 3 columns: columns first
  assert.equal(stepToward(5, 0, 11), 5); // 2 rows, 1 column: rows first
  assert.equal(stepToward(5, 0, 6), 5); // a tie goes by rows
  assert.equal(stepToward(5, 7, 7), -1);
  assert.equal(stepToward(5, -1, 3), -1);
  assert.equal(stepToward(5, 3, 25), -1);
  // Every step is to a neighbour, and walking always arrives
  for (const size of [5, 11]) {
    for (let from = 0; from < size * size; from++) {
      for (let to = 0; to < size * size; to++) {
        let at = from;
        let steps = 0;
        while (at !== to) {
          const next = stepToward(size, at, to);
          assert.ok(adjacent(size, at, next), `${size}: ${at} -> ${next}`);
          at = next;
          steps++;
        }
        const gap = Math.abs(Math.floor(to / size) - Math.floor(from / size)) + Math.abs((to % size) - (from % size));
        assert.equal(steps, gap);
      }
    }
  }
});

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

// ---- Hint ----

for (const size of [5, 7] as const) {
  test(`a hint on a blank ${size}x${size} puzzle draws one pair's answer and locks it`, () => {
    const q = makePuzzle(size, seeded(size * 31 + 1));
    const answer = answerOf(q) as number[][];
    const got = hint(newGame(q));
    assert.ok(got);
    const g = got.game;
    assert.equal(g.hints, 1);
    assert.equal(g.moves, 0);
    assert.deepEqual(
      g.locked,
      q.pairs.map((_, p) => p === 0),
    );
    assert.deepEqual(g.paths[0], answer[0]);
    for (let p = 1; p < q.pairs.length; p++) assert.deepEqual(g.paths[p], []);

    // The locked pair can no longer be started, tapped or cut into.
    const [a, b] = q.pairs[0] as [number, number];
    assert.equal(start(g, a), null);
    assert.equal(start(g, b), null);
    assert.equal(tap(g, a), null);
    assert.equal(tap(g, b), null);
    const route = answer[0] as number[];
    let tried = 0;
    for (const c of route.slice(1, -1)) {
      for (const d of [0, 1, 2, 3]) {
        const m = neighbour(size, c, d);
        if (m === -1 || route.includes(m) || markAt(q, m) !== -1) continue;
        const paths = g.paths.map((x) => x.slice());
        paths[1] = [(q.pairs[1] as [number, number])[0], m];
        assert.equal(extend({ ...g, paths }, 1, c), null, `step into the locked square ${c}`);
        tried++;
      }
    }
    assert.ok(tried > 0, "some square of the locked path was tried");
  });
}

// 0  1  2  3
// 4  5  6  7
// 8  9  10 11
// 12 13 14 15
const H = puzzleOf(4, [
  [0, 3],
  [12, 15],
]);
const H_ANSWER = [
  [0, 1, 2, 3],
  [12, 8, 4, 5, 6, 7, 11, 10, 9, 13, 14, 15],
];

test("a hint cuts a path in its way back to before the first shared square", () => {
  const g = withPaths(H, [[], [15, 14, 13, 9, 5, 1, 2]]);
  const got = hint(g, H_ANSWER);
  assert.ok(got);
  assert.deepEqual(got.game.paths, [
    [0, 1, 2, 3],
    [15, 14, 13, 9, 5],
  ]);
  assert.deepEqual(got.game.locked, [true, false]);
});

test("a hint that cuts a path down to its mark leaves nothing drawn", () => {
  const answer = [
    [0, 1, 2, 5, 4, 3, 6],
    [7, 8],
  ];
  const got = hint(withPaths(P, [[], [8, 5, 4]]), answer);
  assert.ok(got);
  assert.deepEqual(got.game.paths, [answer[0], []]);
});

test("a hint skips pairs already right, even drawn backwards", () => {
  const g = withPaths(H, [[3, 2, 1, 0], []]);
  const got = hint(g, H_ANSWER);
  assert.ok(got);
  assert.deepEqual(got.game.locked, [false, true]);
  assert.deepEqual(got.game.paths, [[3, 2, 1, 0], H_ANSWER[1]]);
  assert.ok(isSolved(got.game));
  assert.equal(hint(got.game, H_ANSWER), null, "nothing left to hint");
});

test("a hint gives null without an answer", () => {
  assert.equal(
    hint(
      newGame(
        puzzleOf(2, [
          [0, 3],
          [1, 2],
        ]),
      ),
    ),
    null,
  );
});

for (const size of SIZES) {
  test(`hints alone finish a ${size}x${size} puzzle, one per pair not already right`, () => {
    const q = makePuzzle(size, seeded(size * 53 + 2));
    const answer = answerOf(q) as number[][];
    let g = newGame(q);
    // One pair already right, drawn backwards, takes no hint.
    g = { ...g, paths: g.paths.map((_, p) => (p === 1 ? (answer[1] as number[]).slice().reverse() : [])) };
    let count = 0;
    while (true) {
      const got = hint(g, answer);
      if (!got) break;
      g = got.game;
      count++;
      assert.ok(count <= q.pairs.length);
    }
    assert.equal(count, q.pairs.length - 1);
    assert.equal(g.hints, q.pairs.length - 1);
    assert.ok(isSolved(g));
  });
}

test("undo takes a hint back, lock included, and the pair can be drawn again", () => {
  const before = withPaths(H, [[], [15, 14, 13, 9, 5, 1, 2]]);
  const got = hint(before, H_ANSWER);
  assert.ok(got);
  const back = undo(got.game, got.move);
  assert.deepEqual(back.paths, before.paths);
  assert.deepEqual(back.locked, [false, false]);
  assert.equal(back.hints, 1, "the hint still counts");
  const s = start(back, 0);
  assert.ok(s);
  assert.ok(extend(s.game, 0, 4));
});

test("hint and countSolved never change their inputs", () => {
  const g = withPaths(H, [[], [15, 14, 13, 9, 5, 1, 2]]);
  const copy = JSON.parse(JSON.stringify(g));
  hint(g, H_ANSWER);
  assert.deepEqual(g, copy);
  const t = newTally();
  countSolved(t, 7);
  assert.deepEqual(t, newTally());
});

// ---- Counting ----

test("counting puzzles solved per size", () => {
  const zero = newTally();
  assert.deepEqual(zero, { 5: 0, 7: 0, 9: 0, 11: 0 });
  let t = countSolved(zero, 7);
  t = countSolved(t, 7);
  t = countSolved(t, 11);
  assert.deepEqual(t, { 5: 0, 7: 2, 9: 0, 11: 1 });
  const text = saveTally(t);
  assert.deepEqual(JSON.parse(text), { "5": 0, "7": 2, "9": 0, "11": 1 });
  assert.deepEqual(restoreTally(text), t);
});

test("restoreTally refuses malformed data", () => {
  const bad: (string | null)[] = [
    null,
    "",
    "{",
    "[]",
    "null",
    "3",
    '"x"',
    '{"5":0,"7":0,"9":0}',
    '{"5":0,"7":0,"9":0,"11":0,"13":0}',
    '{"5":0,"7":0,"9":0,"12":0}',
    '{"5":-1,"7":0,"9":0,"11":0}',
    '{"5":1.5,"7":0,"9":0,"11":0}',
    '{"5":"2","7":0,"9":0,"11":0}',
    '{"5":null,"7":0,"9":0,"11":0}',
    '{"5":1e999,"7":0,"9":0,"11":0}',
    '{"5":true,"7":0,"9":0,"11":0}',
  ];
  for (const text of bad) assert.equal(restoreTally(text), null, String(text));
  assert.deepEqual(restoreTally('{"11":4,"9":3,"7":2,"5":1}'), { 5: 1, 7: 2, 9: 3, 11: 4 });
});

// ---- Saving and restoring a game ----

// A 5x5 with one answer: each row joins its two ends.
const ROWS = puzzleOf(5, [
  [0, 4],
  [5, 9],
  [10, 14],
  [15, 19],
  [20, 24],
]);

interface Saved {
  puzzle: { size: unknown; pairs: unknown };
  paths: unknown;
  locked: unknown;
  moves?: unknown;
  hints: unknown;
}

function rowsSave(): Saved {
  return {
    puzzle: { size: 5, pairs: ROWS.pairs.map((p) => p.slice()) },
    paths: [[0, 1, 2, 3, 4], [9, 8], [], [], []],
    locked: [true, false, false, false, false],
    moves: 3,
    hints: 1,
  };
}

function refused(change: (s: Saved) => void, why: string): void {
  const s = rowsSave();
  change(s);
  assert.equal(restore(JSON.stringify(s)), null, why);
}

test("restore keeps a good save", () => {
  assert.equal(countSolutions(ROWS), 1);
  const good = restore(JSON.stringify(rowsSave()));
  assert.ok(good);
  assert.deepEqual(good, { ...rowsSave(), puzzle: ROWS });
  assert.ok(
    restore(JSON.stringify({ ...rowsSave(), paths: [[4, 3, 2, 1, 0], [], [], [], []] })),
    "a lock drawn backwards",
  );

  const q = makePuzzle(7, seeded(99));
  let g = (hint(newGame(q)) as { game: Game }).game;
  const mark = (q.pairs[1] as [number, number])[0];
  const s = start(g, mark);
  assert.ok(s);
  for (const d of [0, 1, 2, 3]) {
    const m = neighbour(7, mark, d);
    if (m === -1 || owners(g)[m] !== -1 || markAt(q, m) !== -1) continue;
    const stepped = extend(s.game, 1, m);
    if (stepped) {
      g = { ...stepped, moves: 4 };
      break;
    }
  }
  assert.deepEqual(restore(saveGame(g)), g);
});

test("restore refuses text that is not a game", () => {
  for (const text of [null, "", "{", "[]", "null", "7", '"game"', "{}", '{"puzzle":null}']) {
    assert.equal(restore(text), null, String(text));
  }
});

test("restore refuses a wrong size or a malformed puzzle", () => {
  refused((s) => (s.puzzle.size = 3), "size 3");
  refused((s) => (s.puzzle.size = 6), "size 6");
  refused((s) => (s.puzzle.size = "5"), "size as text");
  refused(
    (s) =>
      (s.puzzle.pairs = [
        [0, 25],
        [5, 9],
        [10, 14],
        [15, 19],
        [20, 24],
      ]),
    "a mark off the board",
  );
  refused(
    (s) =>
      (s.puzzle.pairs = [
        [0, 4],
        [4, 9],
        [10, 14],
        [15, 19],
        [20, 24],
      ]),
    "two marks on one square",
  );
  refused((s) => (s.puzzle.pairs = "rows"), "pairs not a list");
  refused((s) => {
    s.puzzle.pairs = [[0, 24]];
    s.paths = [[]];
    s.locked = [false];
  }, "too few pairs");
  refused((s) => {
    s.puzzle.pairs = [
      [0, 4],
      [5, 9],
      [10, 14],
      [15, 19],
      [20, 24],
      [1, 2],
      [6, 7],
    ];
    s.paths = [[], [], [], [], [], [], []];
    s.locked = [false, false, false, false, false, false, false];
  }, "too many pairs");
});

test("restore refuses a puzzle with no answer or more than one", () => {
  const none = puzzleOf(5, [
    [0, 2],
    [4, 10],
  ]);
  assert.equal(countSolutions(none), 0);
  const two = puzzleOf(5, [
    [0, 5],
    [2, 24],
  ]);
  assert.equal(countSolutions(two), 2);
  for (const q of [none, two]) {
    refused((s) => {
      s.puzzle.pairs = q.pairs;
      s.paths = [[], []];
      s.locked = [false, false];
    }, JSON.stringify(q));
  }
});

test("restore refuses paths that break the rules", () => {
  const withPath = (p: number, path: unknown) => (s: Saved) => {
    (s.paths as unknown[])[p] = path;
  };
  refused((s) => (s.paths = [[0, 1, 2, 3, 4], [], [], []]), "too few paths");
  refused((s) => (s.paths = "none"), "paths not a list");
  refused(withPath(1, "5,6"), "a path not a list");
  refused(withPath(1, [5]), "a lone mark");
  refused(withPath(1, [6, 7]), "not starting on its mark");
  refused(withPath(1, [5, 11]), "a diagonal");
  refused(withPath(1, [5, 7]), "a jump");
  refused(withPath(1, [5, 6, 5]), "a repeat");
  refused(withPath(1, [5, 6.5]), "not a whole square");
  refused(withPath(1, [5, 0]), "into another pair's mark");
  refused(withPath(2, [10, 15, 16]), "through another pair's mark");
  refused(withPath(2, [10, 11, 12, 13, 14, 19]), "past its own other mark");
  refused(withPath(2, [10, 11, 6, 7, 8]), "a square shared with another path");
  assert.ok(validPath(ROWS, 2, [10, 11, 12, 13, 14]));
  assert.ok(validPath(ROWS, 2, [14, 13]));
  assert.ok(validPath(ROWS, 2, [10, 11, 6, 7]));
  assert.ok(!validPath(ROWS, 2, [10, 11, 12, 13, 14, 19]));
});

test("restore refuses bad locks and bad counts", () => {
  refused((s) => (s.paths = [[0, 1], [9, 8], [], [], []]), "a locked path that is not its answer");
  refused((s) => (s.paths = [[], [9, 8], [], [], []]), "a locked pair with nothing drawn");
  refused((s) => (s.locked = [true, false, false, false]), "locks of the wrong length");
  refused((s) => (s.locked = [1, 0, 0, 0, 0]), "locks not true or false");
  refused((s) => (s.locked = "yes"), "locks not a list");
  refused((s) => (s.moves = -1), "negative moves");
  refused((s) => (s.moves = 1.5), "fractional moves");
  refused((s) => (s.hints = -2), "negative hints");
  refused((s) => (s.hints = 0.5), "fractional hints");
  refused((s) => (s.hints = "1"), "hints as text");
  refused((s) => delete s.moves, "moves missing");
});

test("restore accepts every made puzzle again", () => {
  for (const size of SIZES) {
    const q = makePuzzle(size, seeded(size * 7 + 5));
    assert.ok(restore(saveGame(newGame(q))), `${size}x${size}`);
  }
});

test("a new game of every size starts unsolved and keeps its size when saved", () => {
  for (const size of SIZES) {
    const g = newGame(makePuzzle(size, seeded(size * 11 + 3)));
    assert.ok(!isSolved(g), `${size}x${size} starts unsolved`);
    const back = restore(saveGame(g));
    assert.ok(back, `${size}x${size} restores`);
    assert.equal(back.puzzle.size, size);
  }
});
