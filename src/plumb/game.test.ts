import assert from "node:assert/strict";
import { test } from "node:test";
import {
  E,
  N,
  S,
  SIZES,
  W,
  answerMasks,
  countSolutions,
  currentMasks,
  hint,
  isSolved,
  joined,
  kindOf,
  makePuzzle,
  neighbour,
  newGame,
  restore,
  rotate,
  seeded,
  sides,
  solutions,
  solved,
  turn,
  turnFor,
  undo,
  type Game,
  type Kind,
} from "./game.ts";

/** A small hand-made game from masks; the answer is the masks given. */
function gameOf(size: number, masks: number[]): Game {
  const kinds = masks.map((m) => kindOf(m)!);
  const answer = masks.map((m, i) => turnFor(kinds[i]!, m));
  return {
    puzzle: { size, source: Math.floor((size * size) / 2), kinds, answer },
    turns: answer.slice(),
    locked: masks.map(() => false),
    moves: 0,
    hints: 0,
  };
}

// A 3 by 3 snake: along the top, back along the middle, along the bottom
const SNAKE = [E, W | E, W | S, E | S, E | W, N | W, N | E, W | E, W];

test("pieces are side masks that turn clockwise", () => {
  assert.equal(rotate(N), E);
  assert.equal(rotate(W), N);
  assert.equal(rotate(N | E), E | S);
  assert.equal(sides("end", 0), N);
  assert.equal(sides("end", 3), W);
  assert.equal(sides("straight", 1), E | W);
  assert.equal(sides("straight", 0), sides("straight", 2));
  assert.equal(sides("corner", 2), S | W);
  assert.equal(sides("tee", 1), E | S | W);
  assert.equal(kindOf(N | S | E | W), null);
  assert.equal(kindOf(0), null);
  assert.equal(kindOf(E | W), "straight");
  assert.equal(kindOf(W | N), "corner");
});

test("a tap turns a piece a quarter turn, and a locked piece or a cell off the board refuses", () => {
  const g = gameOf(3, SNAKE);
  const r = turn(g, 0)!;
  assert.ok(r);
  assert.equal(currentMasks(r.game)[0], S);
  assert.equal(r.game.moves, 1);
  assert.equal(g.turns[0], turnFor("end", E), "the game passed in is not changed");
  assert.equal(g.moves, 0);
  assert.equal(turn(g, -1), null);
  assert.equal(turn(g, 9), null);
  assert.equal(turn(g, 1.5), null);
  const locked = { ...g, locked: g.locked.map((_, i) => i === 0) };
  assert.equal(turn(locked, 0), null);
  assert.ok(turn(locked, 1));
  // Four taps bring it back
  let h = g;
  for (let k = 0; k < 4; k++) h = turn(h, 2)!.game;
  assert.equal(currentMasks(h)[2], SNAKE[2]);
});

test("undo puts back the turn, and after a hint the lock as well", () => {
  const g = gameOf(3, SNAKE);
  const t = turn(g, 3)!;
  assert.deepEqual(undo(t.game, t.move).turns, g.turns);
  const h = hint(t.game)!;
  assert.equal(h.move.cell, 3);
  assert.equal(h.game.locked[3], true);
  const back = undo(h.game, h.move);
  assert.equal(back.locked[3], false);
  assert.equal(back.turns[3], t.game.turns[3]);
  assert.ok(turn(back, 3));
});

test("joined follows only sides open on both pieces", () => {
  assert.equal(joined(3, 4, SNAKE).size, 9);
  // The bottom middle opens only east, so the bottom left's east side leads nowhere
  const cut = SNAKE.slice();
  cut[7] = E;
  assert.deepEqual([...joined(3, 4, cut)].sort(), [0, 1, 2, 3, 4, 5, 6]);
});

test("solved needs every piece joined, no open end and no loop", () => {
  assert.equal(solved(3, 4, SNAKE), true);
  assert.equal(isSolved(gameOf(3, SNAKE)), true);
  // An open end at the border
  const border = SNAKE.slice();
  border[8] = W | S;
  assert.equal(solved(3, 4, border), false);
  // An open end facing a closed side
  const facing = SNAKE.slice();
  facing[0] = E | S;
  assert.equal(solved(3, 4, facing), false);
  // Everything joined and nothing open, but a ring of four in the top left
  const ring = [E | S, W | S, S, N | E, N | W | S, N | S, E, N | E | W, W | N];
  assert.equal(joined(3, 4, ring).size, 9);
  assert.equal(solved(3, 4, ring), false);
  // A pair on its own with no open end
  const apart = [E, W, S, E | S, E | W, N | W, N | E, W | E, W];
  assert.equal(solved(3, 4, apart), false);
});

test("the solver finds the snake's own answer", () => {
  const g = gameOf(3, SNAKE);
  const found = solutions(3, 4, g.puzzle.kinds, 5);
  assert.ok(found.some((s) => s.every((m, i) => m === SNAKE[i])));
  for (const s of found) assert.equal(solved(3, 4, s), true);
});

test("every puzzle has exactly one answer and never starts solved, at every size", () => {
  for (const size of SIZES) {
    for (let seed = 1; seed <= 5; seed++) {
      const g = newGame(size, seeded(seed * 97 + size));
      const p = g.puzzle;
      assert.equal(p.kinds.length, size * size);
      assert.equal(p.source, Math.floor((size * size) / 2));
      const want = answerMasks(p);
      assert.equal(solved(size, p.source, want), true);
      for (const m of want) assert.ok(kindOf(m), `${size}: a piece with ${m}`);
      const found = solutions(size, p.source, p.kinds, 2);
      assert.equal(found.length, 1, `${size}, seed ${seed}: ${found.length} answers`);
      assert.deepEqual(found[0], want);
      assert.equal(isSolved(g), false);
      assert.ok(g.locked.every((b) => !b));
      assert.equal(g.moves, 0);
    }
  }
});

test("the same seed makes the same puzzle", () => {
  assert.deepEqual(makePuzzle(7, seeded(42)), makePuzzle(7, seeded(42)));
  assert.deepEqual(newGame(5, seeded(3)), newGame(5, seeded(3)));
});

test("a hint sets one wrong piece right and locks it, and hints alone finish the game", () => {
  let g = newGame(5, seeded(11));
  const want = answerMasks(g.puzzle);
  const before = currentMasks(g);
  const r = hint(g)!;
  const after = currentMasks(r.game);
  const changed = after.flatMap((m, i) => (m !== before[i] ? [i] : []));
  assert.deepEqual(changed, [r.move.cell]);
  assert.notEqual(before[r.move.cell], want[r.move.cell]);
  assert.equal(after[r.move.cell], want[r.move.cell]);
  assert.equal(r.game.locked[r.move.cell], true);
  assert.equal(r.game.hints, 1);
  assert.equal(turn(r.game, r.move.cell), null);
  for (let k = 0; k < 25 && !isSolved(g); k++) g = hint(g)!.game;
  assert.equal(isSolved(g), true);
  assert.equal(hint(g), null);
});

/** A random spanning tree with no cell over three pipes, as side masks. */
function randomTree(size: number, rng: () => number): number[] | null {
  const n = size * size;
  const links = new Array<number>(n).fill(0);
  const group = Array.from({ length: n }, (_, i) => i);
  const root = (x: number): number => (group[x] === x ? x : (group[x] = root(group[x]!)));
  const edges: [number, number][] = [];
  for (let c = 0; c < n; c++) for (const d of [E, S]) if (neighbour(size, c, d) >= 0) edges.push([c, d]);
  for (let i = edges.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [edges[i], edges[j]] = [edges[j]!, edges[i]!];
  }
  let added = 0;
  const count = (m: number): number => [N, E, S, W].filter((d) => m & d).length;
  for (const [c, d] of edges) {
    const o = neighbour(size, c, d);
    if (root(c) === root(o) || count(links[c]!) >= 3 || count(links[o]!) >= 3) continue;
    group[root(c)] = root(o);
    links[c] = links[c]! | d;
    links[o] = links[o]! | (d === E ? W : N);
    added++;
  }
  return added === n - 1 ? links : null;
}

function ambiguousGame(): Game {
  const rng = seeded(5);
  for (;;) {
    const tree = randomTree(5, rng);
    if (tree && countSolutions(5, 12, tree.map((m) => kindOf(m) as Kind)) === 2) return gameOf(5, tree);
  }
}

test("the solver counts the same answers as trying every turn, on small boards", () => {
  const rng = seeded(77);
  let checked = 0;
  while (checked < 8) {
    const tree = randomTree(3, rng);
    if (!tree) continue;
    const kinds = tree.map((m) => kindOf(m) as Kind);
    let count = 0;
    const turns = new Array<number>(9).fill(0);
    for (let k = 0; k < 4 ** 9; k++) {
      for (let i = 0, x = k; i < 9; i++, x >>= 2) turns[i] = x & 3;
      // Straights repeat every two turns; count each position once
      if (kinds.some((kind, i) => kind === "straight" && turns[i]! > 1)) continue;
      if (solved(3, 4, kinds.map((kind, i) => sides(kind, turns[i]!)))) count++;
    }
    assert.equal(solutions(3, 4, kinds, 100).length, count);
    checked++;
  }
});

test("restore keeps a good saved game", () => {
  const g = hint(turn(newGame(7, seeded(8)), 0)!.game)!.game;
  const back = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(back, g);
});

test("restore refuses anything that is not a game this could be in", () => {
  const g = newGame(5, seeded(2));
  const copy = (): Game => JSON.parse(JSON.stringify(g)) as Game;
  assert.equal(restore(null), null);
  assert.equal(restore("plumb"), null);
  assert.equal(restore({}), null);
  assert.equal(restore({ ...copy(), puzzle: { ...copy().puzzle, size: 6 } }), null);
  assert.equal(restore({ ...copy(), puzzle: { ...copy().puzzle, source: 25 } }), null);
  assert.equal(restore({ ...copy(), turns: g.turns.slice(1) }), null);
  assert.equal(restore({ ...copy(), locked: g.locked.slice(1) }), null);
  const kinds = copy();
  kinds.puzzle.kinds[0] = "cross" as Kind;
  assert.equal(restore(kinds), null);
  for (const bad of [4, 1.5, -1, "1"]) {
    const t = copy();
    (t.turns as unknown[])[3] = bad;
    assert.equal(restore(t), null, `turn ${String(bad)}`);
    const a = copy();
    (a.puzzle.answer as unknown[])[3] = bad;
    assert.equal(restore(a), null, `answer turn ${String(bad)}`);
  }
  const lockType = copy();
  (lockType.locked as unknown[])[0] = 1;
  assert.equal(restore(lockType), null);
  assert.equal(restore({ ...copy(), moves: -1 }), null);
  assert.equal(restore({ ...copy(), hints: 0.5 }), null);
  // A lock on a piece that is not in its right place
  const want = answerMasks(g.puzzle);
  const now = currentMasks(g);
  const wrong = now.findIndex((m, i) => m !== want[i]);
  const lockWrong = copy();
  lockWrong.locked[wrong] = true;
  assert.equal(restore(lockWrong), null);
  // An answer that is not solved
  const unsolved = copy();
  unsolved.puzzle.answer[0] = (unsolved.puzzle.answer[0]! + 1) % 4;
  assert.equal(restore(unsolved), null);
  // Pieces that can be put right in two ways
  const twice = ambiguousGame();
  assert.equal(solved(5, 12, answerMasks(twice.puzzle)), true);
  assert.equal(restore(twice), null);
});
