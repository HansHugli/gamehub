import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY,
  FILLED,
  MAX_HISTORY,
  SIZES,
  UNKNOWN,
  clues,
  complete,
  countSolutions,
  cycle,
  hint,
  hintText,
  lineDone,
  lineMatches,
  lineSolvable,
  lines,
  makePuzzle,
  newGame,
  puzzles,
  restore,
  set,
  solveLine,
  undo,
  type Cell,
  type Game,
  type Picture,
  type Puzzle,
} from "./game.ts";

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

function draw(rows: string[]): Picture {
  return rows.flatMap((r) => Array.from(r, (ch) => (ch === "#" ? 1 : 0)));
}

function cellsOf(s: string): Cell[] {
  return Array.from(s, (ch) => (ch === "#" ? FILLED : ch === "." ? EMPTY : UNKNOWN));
}

const HEART: Puzzle = { size: 5, name: "Test", solution: draw([".#.#.", "#####", "#####", ".###.", "..#.."]) };

/** Every ink square of the answer filled. */
function fillAnswer(game: Game): Game {
  const ink: number[] = [];
  game.solution.forEach((v, i) => {
    if (v === 1) ink.push(i);
  });
  return set(game, ink, FILLED);
}

test("clues are the runs of ink along every row and column, in order", () => {
  const c = clues(draw(["#.##.", ".....", "#####", "##.#.", "....#"]), 5);
  assert.deepEqual(c.rows, [[1, 2], [], [5], [2, 1], [1]]);
  assert.deepEqual(c.cols, [[1, 2], [2], [1, 1], [1, 2], [1, 1]]);
  assert.deepEqual(clues(draw(["#...#", "#...#", "#...#", "#...#", "#...#"]), 5).rows[0], [1, 1]);
});

test("set changes the given squares as one action, and undo takes it back", () => {
  const g0 = newGame(HEART);
  assert.ok(g0.cells.every((v) => v === UNKNOWN));
  const g1 = set(g0, [0, 1, 2], FILLED);
  assert.deepEqual(g1.cells.slice(0, 4), [FILLED, FILLED, FILLED, UNKNOWN]);
  assert.equal(g1.history.length, 1);
  assert.ok(g0.cells.every((v) => v === UNKNOWN), "the game given is left as it was");
  const g2 = set(g1, [1, 3], EMPTY);
  assert.deepEqual(g2.cells.slice(0, 4), [FILLED, EMPTY, FILLED, EMPTY]);
  assert.equal(set(g2, [0, 2], FILLED), g2, "a move that changes nothing adds no entry");
  assert.equal(set(g2, [-1, 25, 1.5, Number.NaN], FILLED), g2, "squares off the grid are ignored");
  const back = undo(g2);
  assert.deepEqual(back.cells, g1.cells);
  assert.deepEqual(undo(back).cells, g0.cells);
  assert.equal(undo(g0), g0);
  assert.deepEqual([cycle(UNKNOWN), cycle(FILLED), cycle(EMPTY)], [FILLED, EMPTY, UNKNOWN]);
});

test("a line is done when its filled runs match the clue; the picture is complete when every line is", () => {
  assert.equal(lineMatches(cellsOf("#.##?"), [1, 2]), true);
  assert.equal(lineMatches(cellsOf("#?##."), [1, 2]), true, "unknown counts as not filled");
  assert.equal(lineMatches(cellsOf("####."), [1, 2]), false, "an extra square");
  assert.equal(lineMatches(cellsOf("#..#."), [1, 2]), false, "a missing square");
  assert.equal(lineMatches(cellsOf("....."), []), true);
  assert.equal(lineMatches(cellsOf("?????"), []), true);

  let g = newGame(HEART);
  g = set(g, [1, 3], FILLED);
  assert.equal(lineDone(g, 0), true, "row 1 is .#.#.");
  assert.equal(lineDone(g, 5), false, "column 1 wants two");
  assert.equal(lineDone(g, 99), false);
  assert.equal(complete(g), false);
  const full = fillAnswer(newGame(HEART));
  assert.equal(complete(full), true);
  assert.equal(complete(set(full, [0], FILLED)), false);
  assert.equal(complete(set(full, [0], EMPTY)), true, "marks do not matter");
});

test("one line's logic settles what every placement agrees on", () => {
  assert.deepEqual(solveLine([3], cellsOf("?????")), cellsOf("??#??"));
  assert.deepEqual(solveLine([5], cellsOf("?????")), cellsOf("#####"));
  assert.deepEqual(solveLine([], cellsOf("?????")), cellsOf("....."));
  assert.deepEqual(solveLine([1, 1, 1], cellsOf("?????")), cellsOf("#.#.#"));
  assert.deepEqual(solveLine([2], cellsOf("#????")), cellsOf("##..."));
  assert.equal(solveLine([3], cellsOf("?.?.?")), null);
  assert.equal(solveLine([1], cellsOf("#?#??")), null);
  assert.equal(solveLine([], cellsOf("??#??")), null);
});

/** What every placement of the clue that agrees with the line says, by trying them all. */
function bruteLine(clue: number[], line: Cell[]): Cell[] | null {
  const L = line.length;
  let ink = false;
  let fit: boolean[] | null = null;
  const mayInk = new Array<boolean>(L).fill(false);
  const mayBlank = new Array<boolean>(L).fill(false);
  for (let mask = 0; mask < 1 << L; mask++) {
    const bits = Array.from({ length: L }, (_, i) => ((mask >> i) & 1) === 1);
    if (bits.some((b, i) => (b && line[i] === EMPTY) || (!b && line[i] === FILLED))) continue;
    const r: number[] = [];
    let run = 0;
    for (const b of bits) {
      if (b) run++;
      else if (run) {
        r.push(run);
        run = 0;
      }
    }
    if (run) r.push(run);
    if (r.length !== clue.length || r.some((v, i) => v !== clue[i])) continue;
    ink = true;
    fit = bits;
    bits.forEach((b, i) => {
      if (b) mayInk[i] = true;
      else mayBlank[i] = true;
    });
  }
  if (!ink || !fit) return null;
  return line.map((v, i) => (mayInk[i] && !mayBlank[i] ? FILLED : !mayInk[i] && mayBlank[i] ? EMPTY : v));
}

test("one line's logic agrees with trying every placement, for every line up to 7 long", () => {
  const rng = seeded(7);
  for (let L = 1; L <= 7; L++) {
    const clueSet: number[][] = [[]];
    for (let m = 0; m < 1 << L; m++) {
      const bits = Array.from({ length: L }, (_, i) => ((m >> i) & 1) === 1);
      const r: number[] = [];
      let run = 0;
      for (const b of bits) {
        if (b) run++;
        else if (run) {
          r.push(run);
          run = 0;
        }
      }
      if (run) r.push(run);
      if (!clueSet.some((c) => c.length === r.length && c.every((v, i) => v === r[i]))) clueSet.push(r);
    }
    for (const clue of clueSet) {
      for (let k = 0; k < 40; k++) {
        const line: Cell[] = Array.from({ length: L }, () => {
          const x = rng();
          return x < 0.6 ? UNKNOWN : x < 0.8 ? FILLED : EMPTY;
        });
        assert.deepEqual(solveLine(clue, line), bruteLine(clue, line), `clue ${clue.join(",")} line ${line.join("")}`);
      }
    }
  }
});

test("every built-in puzzle has exactly one answer and can be finished line by line", () => {
  const all = puzzles();
  for (const size of SIZES) assert.ok(all.filter((p) => p.size === size).length >= (size === 5 ? 4 : size === 10 ? 3 : 2), `built-ins at ${size}`);
  for (const p of all) {
    assert.ok(SIZES.includes(p.size as 5 | 10 | 15), p.name);
    assert.ok(p.name.length > 0);
    assert.equal(p.solution.length, p.size * p.size, p.name);
    const c = clues(p.solution, p.size);
    assert.ok(c.rows.every((r) => r.length > 0) && c.cols.every((r) => r.length > 0), `${p.name} has no blank line`);
    assert.equal(countSolutions(c, p.size), 1, p.name);
    assert.ok(lineSolvable(c, p.size), p.name);
    assert.ok(restore(newGame(p)), `${p.name} survives a save`);
  }
});

test("made puzzles have exactly one answer, at every size, and the same seed makes the same one", () => {
  for (const size of SIZES) {
    for (let seed = 1; seed <= 5; seed++) {
      const p = makePuzzle(size, seeded(seed * 31 + size));
      assert.equal(p.size, size);
      assert.equal(p.solution.length, size * size);
      const c = clues(p.solution, size);
      assert.equal(countSolutions(c, size), 1, `size ${size} seed ${seed}`);
      assert.ok(lineSolvable(c, size));
      assert.deepEqual(makePuzzle(size, seeded(seed * 31 + size)).solution, p.solution);
    }
  }
});

test("a picture with two answers is counted as two", () => {
  const two = draw(["#....", ".#...", "..###", "..###", "..###"]);
  assert.equal(countSolutions(clues(two, 5), 5), 2);
  assert.equal(lineSolvable(clues(two, 5), 5), false);
  assert.equal(countSolutions(clues(two, 5), 5, 1), 1, "the count stops at the limit");
});

function checkHint(g: Game): void {
  const h = hint(g);
  assert.ok(h);
  const want = g.solution[h.index] === 1 ? FILLED : EMPTY;
  assert.equal(h.value, want, `hint at ${h.index} agrees with the answer`);
  if (h.reason === "line") {
    const l = lines(g.size).find((x) => x.kind === h.line && x.index === h.lineIndex);
    assert.ok(l && l.cells.includes(h.index), "the line named holds the square");
  }
  assert.ok(hintText(h).length > 0);
}

test("the hint agrees with the answer, names a wrong square first, and gives a line's reason", () => {
  const rng = seeded(3);
  for (const p of [...puzzles(), makePuzzle(10, seeded(9))]) {
    let g = newGame(p);
    checkHint(g);
    // Part played along the answer
    for (let i = 0; i < g.cells.length; i++) if (rng() < 0.4) g = set(g, [i], g.solution[i] === 1 ? FILLED : EMPTY);
    if (!complete(g)) checkHint(g);
    // A wrong fill and a wrong mark
    const blank = g.solution.findIndex((v) => v === 0);
    const ink = g.solution.findIndex((v) => v === 1);
    const wrongFill = set(g, [blank], FILLED);
    const h1 = hint(wrongFill);
    assert.ok(h1 && h1.reason === "wrong" && h1.value === EMPTY);
    checkHint(wrongFill);
    const wrongMark = set(newGame(p), [ink], EMPTY);
    const h2 = hint(wrongMark);
    assert.deepEqual(h2, { index: ink, value: FILLED, reason: "wrong" });
  }
  const h = hint(newGame(HEART));
  assert.ok(h && h.reason === "line");
  assert.match(hintText(h), /^(Row|Column) \d+ forces this square (filled|empty)\.$/);
});

test("following the hint from a blank grid finishes the picture by line logic alone", () => {
  const all = [...puzzles(), ...SIZES.map((s) => makePuzzle(s, seeded(s * 7)))];
  for (const p of all) {
    let g = newGame(p);
    for (let step = 0; step <= p.size * p.size; step++) {
      const h = hint(g);
      if (!h) break;
      assert.equal(h.reason, "line", `${p.name || p.size} step ${step}`);
      assert.equal(h.value, g.solution[h.index] === 1 ? FILLED : EMPTY);
      g = set(g, [h.index], h.value);
    }
    assert.equal(complete(g), true);
    assert.equal(hint(g), null);
  }
});

test("restore takes back a saved game and refuses anything else", () => {
  let g = newGame(HEART);
  g = set(g, [0, 1], FILLED);
  g = set(g, [2], EMPTY);
  const saved = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
  assert.deepEqual(restore(saved), g);
  assert.deepEqual(undo(restore(saved)!).cells, undo(g).cells);
  const big = newGame(puzzles().find((p) => p.size === 15)!);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(big))), big);

  function bad(change: Record<string, unknown>, why: string): void {
    assert.equal(restore({ ...saved, ...change }), null, why);
  }
  for (const v of [null, undefined, 3, "game", [], [saved]]) assert.equal(restore(v), null);
  bad({ size: 6 }, "a size not offered");
  bad({ size: "5" }, "a size that is not a number");
  bad({ solution: HEART.solution.slice(1) }, "a short answer");
  bad({ solution: HEART.solution.map((v, i) => (i === 0 ? 3 : v)) }, "an answer square that is not 0 or 1");
  bad({ solution: draw(["#####", ".....", "#####", "#####", "#####"]) }, "a blank row");
  bad({ solution: draw(["#....", ".#...", "..###", "..###", "..###"]) }, "two answers");
  bad({ solution: new Array<number>(25).fill(1) }, "all ink");
  bad({ cells: g.cells.slice(1) }, "short cells");
  bad({ cells: g.cells.map((v, i) => (i === 0 ? 3 : v)) }, "a cell that is not a state");
  bad({ history: [[[25, 0]]] }, "a history square off the grid");
  bad({ history: [[[0, 5]]] }, "a history state that is not a state");
  bad({ history: [[]] }, "an empty action");
  bad({ history: [[[0]]] }, "a pair that is not a pair");
  bad({ history: "x" }, "history that is not a list");
  bad({ history: new Array(MAX_HISTORY + 1).fill([[0, 0]]) }, "history over the cap");
  bad({ name: 7 }, "a name that is not text");
  bad({ name: undefined }, "no name");
});
