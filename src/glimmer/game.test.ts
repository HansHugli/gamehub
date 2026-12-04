import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CELLS,
  FLARE,
  LIST_LENGTH,
  PLAIN,
  PRISM,
  SIZE,
  STAR,
  allMoves,
  coloursAt,
  enter,
  findLines,
  hasMove,
  hint,
  levelFor,
  levelStart,
  newGame,
  play,
  restore,
  restoreList,
  shuffle,
  swapValue,
  type Entry,
  type Game,
  type Piece,
  type Power,
} from "./game.ts";

function source(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const cell = (x: number, y: number): number => y * SIZE + x;

/**
 * A board from eight rows of eight characters: a digit is a piece of that colour, "." a
 * background piece that never lines up with anything (colours 4 to 7 in a pattern no two
 * neighbours share, in any direction). `extra` gives cells a power or a cage.
 */
function board(rows: string[], extra: Record<number, { power?: Power; caged?: boolean }> = {}): Piece[] {
  assert.equal(rows.length, SIZE);
  const pieces: Piece[] = [];
  rows.forEach((row, y) => {
    assert.equal(row.length, SIZE);
    [...row].forEach((ch, x) => {
      const c = y * SIZE + x;
      const colour = ch === "." ? 4 + ((x + 2 * y) % 4) : Number(ch);
      const more = extra[c] ?? {};
      const power = more.power ?? PLAIN;
      pieces.push({ id: c + 1, colour: power === PRISM ? -1 : colour, power, caged: more.caged ?? false });
    });
  });
  return pieces;
}
function game(pieces: Piece[], more: Partial<Game> = {}): Game {
  return { board: pieces, score: 0, level: 1, shuffles: 1, moves: 0, bestChain: 0, nextId: CELLS + 1, over: false, ...more };
}
const EMPTY = ["........", "........", "........", "........", "........", "........", "........", "........"];

test("the background used by these tests has no line and no move", () => {
  const b = board(EMPTY);
  assert.deepEqual(findLines(b), []);
  assert.equal(hasMove(b), false);
});

test("lines are found across, down and on both diagonals, three or more long", () => {
  const b = board(["000.....", "1.......", "1.......", "1.......", "....2...", ".....2..", "......2.", "3......."]);
  b[cell(7, 7)] = { ...b[cell(7, 7)]!, colour: 4 };
  const lines = findLines(b).map((line) => line.length);
  assert.deepEqual(lines.sort(), [3, 3, 3]);
  const anti = board(["........", "........", "........", "........", "......3.", ".....3..", "....3...", "...3...."]);
  assert.deepEqual(findLines(anti), [[cell(3, 7), cell(4, 6), cell(5, 5), cell(6, 4)]]);
});

test("a swap that makes no line may not be made, and caged pieces may not be swapped", () => {
  const b = board(["00.0....", "........", "........", "........", "........", "........", "........", "........"]);
  assert.ok(swapValue(b, cell(2, 0), cell(3, 0)) >= 3);
  assert.equal(swapValue(b, cell(4, 4), cell(5, 4)), 0);
  assert.equal(swapValue(b, cell(0, 0), cell(2, 0)), 0, "not side by side");
  assert.equal(play(game(b), cell(4, 4), cell(5, 4), source(1)), null);
  const caged = board(["00.0....", "........", "........", "........", "........", "........", "........", "........"], { [cell(3, 0)]: { caged: true } });
  assert.equal(swapValue(caged, cell(2, 0), cell(3, 0)), 0);
});

test("a diagonal swap-in counts: a piece moved into a diagonal line clears it", () => {
  const b = board(["0.......", ".0......", "...0....", "........", "........", "........", "........", "........"]);
  assert.ok(swapValue(b, cell(3, 2), cell(2, 2)) >= 3);
  const turn = play(game(b), cell(3, 2), cell(2, 2), source(2));
  assert.ok(turn);
  const first = turn.steps[0]!;
  assert.deepEqual(first.lines, [[cell(0, 0), cell(1, 1), cell(2, 2)]]);
  assert.equal(first.cleared.length, 3);
  assert.equal(first.points, 30);
});

test("four in a line makes a flare where the piece was moved, and it stays", () => {
  const b = board(["000.....", "........", "........", "........", "........", "........", "........", "........"]);
  b[cell(3, 1)] = { ...b[cell(3, 1)]!, colour: 0 };
  const turn = play(game(b), cell(3, 1), cell(3, 0), source(3))!;
  const first = turn.steps[0]!;
  assert.equal(first.made.length, 1);
  assert.equal(first.made[0]!.cell, cell(3, 0));
  assert.equal(first.made[0]!.piece.power, FLARE);
  assert.equal(first.made[0]!.piece.colour, 0);
  assert.equal(first.cleared.length, 4, "the four pieces go and the flare takes the moved one's place");
  assert.equal(first.board[cell(3, 0)]!.power, FLARE);
});

test("two lines that cross make a star, five in a line makes a prism", () => {
  // An L: two of a row and two of a column meet where the piece is moved in
  const ell = board(["........", "........", "00.0....", "..0.....", "..0.....", "........", "........", "........"]);
  const turn = play(game(ell), cell(3, 2), cell(2, 2), source(4))!;
  assert.ok(turn, "the swap is allowed");
  const made = turn.steps[0]!.made;
  assert.equal(made.length, 1);
  assert.equal(made[0]!.piece.power, STAR);
  assert.equal(made[0]!.cell, cell(2, 2));

  const five = board(["00.00...", "........", "........", "........", "........", "........", "........", "........"]);
  five[cell(2, 1)] = { ...five[cell(2, 1)]!, colour: 0 };
  const t5 = play(game(five), cell(2, 1), cell(2, 0), source(5))!;
  const m5 = t5.steps[0]!.made;
  assert.equal(m5.length, 1);
  assert.equal(m5[0]!.piece.power, PRISM);
  assert.equal(m5[0]!.piece.colour, -1);
});

test("a flare in a line blasts the 3 by 3 around it", () => {
  const b = board(["........", "........", "........", "...00...", "........", "........", "........", "........"], { [cell(3, 3)]: { power: FLARE } });
  b[cell(5, 4)] = { ...b[cell(5, 4)]!, colour: 0 };
  const turn = play(game(b), cell(5, 4), cell(5, 3), source(6))!;
  const first = turn.steps[0]!;
  const flare = first.blasts.find((x) => x.kind === "flare");
  assert.ok(flare);
  assert.equal(flare.at, cell(3, 3));
  assert.equal(flare.cells.length, 9);
  assert.equal(first.cleared.length, 3 + 7, "the line of three, then the seven of the 3 by 3 not already in it");
});

test("a star clears its row and column, and blasts set off other power pieces", () => {
  const b = board(["........", "........", "........", "...00...", "........", "........", "........", "...1...."], {
    [cell(3, 3)]: { power: STAR },
    [cell(3, 7)]: { power: FLARE },
  });
  b[cell(5, 4)] = { ...b[cell(5, 4)]!, colour: 0 };
  const turn = play(game(b), cell(5, 4), cell(5, 3), source(7))!;
  const kinds = turn.steps[0]!.blasts.map((x) => x.kind);
  assert.deepEqual(kinds, ["star", "flare"]);
  // row 3 (8) + column 3 (8) - the shared cell + the flare's 3 by 3 at the bottom edge not in column 3 (4)
  assert.equal(turn.steps[0]!.cleared.length, 8 + 8 - 1 + 4);
});

test("a prism swapped with a piece clears every piece of that colour", () => {
  const b = board(["2.......", "........", "..2.....", "........", "....2...", "........", "......2.", ".......2"], { [cell(1, 0)]: { power: PRISM } });
  b[cell(7, 7)] = { ...b[cell(7, 7)]!, colour: 2 };
  const turn = play(game(b), cell(1, 0), cell(0, 0), source(8))!;
  const blast = turn.steps[0]!.blasts[0]!;
  assert.equal(blast.kind, "prism");
  assert.equal(blast.colour, 2);
  assert.equal(turn.steps[0]!.cleared.length, 6, "five pieces of colour 2 and the prism");
});

test("two power pieces swapped together make the big blasts", () => {
  const twoFlares = board(EMPTY, { [cell(3, 3)]: { power: FLARE }, [cell(4, 3)]: { power: FLARE } });
  const inferno = play(game(twoFlares), cell(3, 3), cell(4, 3), source(9))!.steps[0]!.blasts[0]!;
  assert.equal(inferno.kind, "inferno");
  assert.equal(inferno.cells.length, 25);
  const mixed = board(EMPTY, { [cell(3, 3)]: { power: FLARE }, [cell(4, 3)]: { power: STAR } });
  const cross = play(game(mixed), cell(3, 3), cell(4, 3), source(10))!.steps[0]!.blasts[0]!;
  assert.equal(cross.kind, "crossfire");
  assert.equal(cross.cells.length, 3 * 8 + 3 * 8 - 9);
  const prisms = board(EMPTY, { [cell(3, 3)]: { power: PRISM }, [cell(4, 3)]: { power: PRISM } });
  const eclipse = play(game(prisms), cell(3, 3), cell(4, 3), source(11))!;
  assert.equal(eclipse.steps[0]!.blasts[0]!.kind, "eclipse");
  assert.equal(eclipse.steps[0]!.cleared.length, CELLS);
  const nova = board(["........", "........", "....3...", "........", "........", "........", "........", "3......."], { [cell(3, 3)]: { power: PRISM }, [cell(4, 3)]: { power: FLARE } });
  nova[cell(4, 3)] = { ...nova[cell(4, 3)]!, colour: 3 };
  const novaTurn = play(game(nova), cell(3, 3), cell(4, 3), source(12))!;
  assert.equal(novaTurn.steps[0]!.blasts[0]!.kind, "nova");
  assert.ok(novaTurn.steps[0]!.blasts.filter((x) => x.kind === "flare").length >= 2, "the pieces of that colour turned to flares and went off");
});

test("a line through a caged piece breaks the cage and leaves the piece; a blast clears it", () => {
  const b = board(["00.0....", "........", "........", "........", "........", "........", "........", "........"], { [cell(0, 0)]: { caged: true } });
  const turn = play(game(b), cell(3, 0), cell(2, 0), source(13))!;
  const first = turn.steps[0]!;
  assert.deepEqual(first.freed, [cell(0, 0)]);
  assert.equal(first.cleared.length, 2);
  const kept = first.board.find((p) => p.id === b[cell(0, 0)]!.id);
  assert.ok(kept);
  assert.equal(kept.caged, false);
});

test("after a turn the board is full, every piece is different, and there is no line left", () => {
  const random = source(14);
  let g = newGame(random);
  for (let i = 0; i < 300 && !g.over; i++) {
    const moves = allMoves(g.board);
    const move = moves[Math.floor(random() * moves.length)]!;
    const turn = play(g, move.a, move.b, random)!;
    for (const step of turn.steps) {
      assert.equal(step.board.length, CELLS);
      // Every empty cell is filled by a fall or a drop
      const landed = new Set([...step.falls.map((f) => f.to), ...step.drops.map((d) => d.to)]);
      for (const { cell: c } of step.cleared) {
        if (step.made.some((m) => m.cell === c)) continue;
        // the column above a cleared cell moves; the cell itself is filled by something
        assert.ok(landed.has(c) || step.made.some((m) => m.cell === c) || step.falls.some((f) => f.to === c), `cell ${c} filled`);
      }
    }
    g = turn.game;
    assert.equal(g.board.length, CELLS);
    assert.equal(new Set(g.board.map((p) => p.id)).size, CELLS);
    assert.deepEqual(findLines(g.board), []);
    assert.ok(g.board.every((p) => p.id < g.nextId));
    assert.equal(g.over, !hasMove(g.board));
  }
});

test("a new game has no line and has a move; a shuffle keeps the pieces and the cages", () => {
  for (let seed = 0; seed < 20; seed++) {
    const g = newGame(source(seed));
    assert.deepEqual(findLines(g.board), []);
    assert.ok(hasMove(g.board));
    assert.ok(g.board.every((p) => p.colour < coloursAt(1)));
  }
  const random = source(99);
  const g = newGame(random);
  g.board[10] = { ...g.board[10]!, caged: true };
  const next = shuffle(g.board, g, 1, random);
  assert.deepEqual(findLines(next), []);
  assert.ok(hasMove(next));
  assert.equal(next[10], g.board[10], "a caged piece does not move");
  assert.deepEqual(new Set(next.map((p) => p.id)), new Set(g.board.map((p) => p.id)));
});

test("when no move is left a shuffle is used, and with none in hand the game is over", () => {
  const b = board(["00.0....", "........", "........", "........", "........", "........", "........", "........"]);
  // Only one move on the board; after it, refills are random, so try seeds until a turn leaves no move
  let sawShuffle = false;
  let sawOver = false;
  for (let seed = 0; seed < 400 && !(sawShuffle && sawOver); seed++) {
    const withShuffle = play(game(b, { shuffles: 1 }), cell(3, 0), cell(2, 0), source(seed))!;
    if (withShuffle.shuffled) {
      sawShuffle = true;
      assert.equal(withShuffle.game.shuffles, 0);
      assert.equal(withShuffle.game.over, false);
      assert.ok(hasMove(withShuffle.game.board));
      const without = play(game(b, { shuffles: 0 }), cell(3, 0), cell(2, 0), source(seed))!;
      assert.equal(without.game.over, true);
      assert.equal(without.shuffled, null);
      assert.equal(play(without.game, 0, 1, source(1)), null, "nothing can be played once over");
      sawOver = true;
    }
  }
  assert.ok(sawShuffle && sawOver, "some seed left the board without a move");
});

test("later steps of a turn score more: points are multiplied by the step's place in the chain", () => {
  const random = source(15);
  let g = newGame(random);
  let checked = 0;
  for (let i = 0; i < 400 && checked < 20 && !g.over; i++) {
    const move = hint(g.board)!;
    const turn = play(g, move.a, move.b, random)!;
    for (const step of turn.steps) {
      if (step.made.length === 0 && step.blasts.length === 0) {
        assert.equal(step.points, step.cleared.length * 10 * step.chain);
        checked++;
      }
    }
    assert.equal(turn.game.score, g.score + turn.steps.reduce((s, x) => s + x.points, 0));
    g = turn.game;
  }
  assert.ok(checked > 0);
});

test("levels: the thresholds, colours, and the level a score is at", () => {
  assert.equal(levelStart(1), 0);
  assert.equal(levelStart(2), 2500);
  assert.equal(levelStart(3), 5500);
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(2499), 1);
  assert.equal(levelFor(2500), 2);
  assert.equal(levelFor(5500), 3);
  assert.equal(coloursAt(1), 7);
  assert.equal(coloursAt(4), 8);
});

test("a saved game comes back, and a damaged one is refused", () => {
  const g = newGame(source(16));
  const back = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(back, g);
  assert.equal(restore(null), null);
  assert.equal(restore({ ...g, board: g.board.slice(1) }), null);
  assert.equal(restore({ ...g, nextId: 3 }), null);
  const lined = board(["000.....", "........", "........", "........", "........", "........", "........", "........"]);
  assert.equal(restore({ ...g, board: lined }), null);
  const badPrism = g.board.slice();
  badPrism[0] = { ...badPrism[0]!, power: PRISM };
  assert.equal(restore({ ...g, board: badPrism }), null);
});

test("the list of scores keeps the best ten, best first, and says where a new one landed", () => {
  let list: Entry[] = [];
  const entry = (score: number, seconds = 60): Entry => ({ score, level: 2, seconds, moves: 10, day: "2026-12-03" });
  for (let i = 1; i <= LIST_LENGTH; i++) list = enter(list, entry(i * 100)).list;
  assert.equal(list.length, LIST_LENGTH);
  assert.equal(list[0]!.score, 1000);
  const high = enter(list, entry(550));
  assert.equal(high.place, 5);
  assert.equal(high.list.length, LIST_LENGTH);
  assert.equal(high.list.at(-1)!.score, 200);
  assert.equal(enter(list, entry(50)).place, -1);
  const tie = enter([entry(500, 90)], entry(500, 30));
  assert.equal(tie.place, 0, "the faster of two equal scores goes first");
  assert.deepEqual(restoreList([...list, { score: "x" }, null]), list);
  assert.deepEqual(restoreList("nope"), []);
});
