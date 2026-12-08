// The rules of Etch, with no screen: a picture logic puzzle. Every row and column has a clue,
// the lengths of its runs of inked squares in order. The player fills squares or marks them
// empty until the inked squares match every clue. Every puzzle here has exactly one answer and
// can be finished by reasoning one line at a time, which is also what a hint explains.

import { fitsNarrow } from "./layout.ts";

export type Rng = () => number;
/** The answer row by row: 1 is ink, 0 is blank. */
export type Picture = number[];
/** 0 unknown, 1 filled, 2 marked empty. */
export type Cell = 0 | 1 | 2;
export const UNKNOWN = 0;
export const FILLED = 1;
export const EMPTY = 2;

export type Clues = { rows: number[][]; cols: number[][] };
export type Puzzle = { size: number; solution: Picture; name: string };
/** One action: the squares it changed, each with the state it had before. */
export type Change = [index: number, before: Cell][];
export type Game = {
  size: number;
  solution: Picture;
  /** The name of a built-in picture; "" for a made one. */
  name: string;
  cells: Cell[];
  history: Change[];
};
export type Line = { kind: "row" | "column"; index: number; cells: number[] };
export type Hint = {
  index: number;
  value: typeof FILLED | typeof EMPTY;
  reason: "wrong" | "line" | "answer";
  line?: "row" | "column";
  lineIndex?: number;
};

/** The choices of grid size. */
export const SIZES = [5, 10, 15] as const;
/** The most actions a saved game may hold. */
export const MAX_HISTORY = 10_000;
/** How many guesses the solver may make before it gives up and reports "not unique". */
const NODE_BUDGET = 200_000;

export function isSize(size: unknown): size is number {
  return typeof size === "number" && (SIZES as readonly number[]).includes(size);
}

function isCell(v: unknown): v is Cell {
  return v === 0 || v === 1 || v === 2;
}

const lineCache = new Map<number, Line[]>();
/** Every row, then every column, as the cell indexes along it. */
export function lines(size: number): Line[] {
  let all = lineCache.get(size);
  if (!all) {
    all = [];
    for (let r = 0; r < size; r++) all.push({ kind: "row", index: r, cells: Array.from({ length: size }, (_, c) => r * size + c) });
    for (let c = 0; c < size; c++) all.push({ kind: "column", index: c, cells: Array.from({ length: size }, (_, r) => r * size + c) });
    lineCache.set(size, all);
  }
  return all;
}

/** The run lengths along one line, in order. */
export function runs<T>(values: readonly T[], isInk: (v: T) => boolean): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of values) {
    if (isInk(v)) run++;
    else if (run > 0) {
      out.push(run);
      run = 0;
    }
  }
  if (run > 0) out.push(run);
  return out;
}

function isOne(v: number): boolean {
  return v === 1;
}

/** The clues of a picture: the run lengths of every row and every column. */
export function clues(picture: Picture, size: number): Clues {
  const all = lines(size);
  const rows: number[][] = [];
  const cols: number[][] = [];
  for (const l of all) {
    const r = runs(
      l.cells.map((i) => picture[i] ?? 0),
      isOne,
    );
    if (l.kind === "row") rows.push(r);
    else cols.push(r);
  }
  return { rows, cols };
}

function clueOf(c: Clues, l: Line): number[] {
  return (l.kind === "row" ? c.rows[l.index] : c.cols[l.index]) ?? [];
}

function sameRuns(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

// ---------------------------------------------------------------- moves

export function newGame(puzzle: Puzzle): Game {
  const n = puzzle.size * puzzle.size;
  return {
    size: puzzle.size,
    solution: puzzle.solution.slice(),
    name: puzzle.name,
    cells: new Array<Cell>(n).fill(UNKNOWN),
    history: [],
  };
}

/** The game with the given squares set to a state, as one action; the game given is left as it was. */
export function set(game: Game, indexes: readonly number[], state: Cell): Game {
  if (!isCell(state)) return game;
  const n = game.size * game.size;
  const cells = game.cells.slice();
  const change: Change = [];
  const seen = new Set<number>();
  for (const i of indexes) {
    if (!Number.isInteger(i) || i < 0 || i >= n || seen.has(i)) continue;
    seen.add(i);
    const before = cells[i]!;
    if (before === state) continue;
    change.push([i, before]);
    cells[i] = state;
  }
  if (change.length === 0) return game;
  const history = [...game.history, change];
  if (history.length > MAX_HISTORY) history.shift();
  return { ...game, cells, history };
}

/** The game with the last action taken back. */
export function undo(game: Game): Game {
  const last = game.history[game.history.length - 1];
  if (!last) return game;
  const cells = game.cells.slice();
  for (const [i, before] of last) cells[i] = before;
  return { ...game, cells, history: game.history.slice(0, -1) };
}

/** The state a tap moves a square to: unknown, filled, empty, unknown again. */
export function cycle(state: Cell): Cell {
  return state === UNKNOWN ? FILLED : state === FILLED ? EMPTY : UNKNOWN;
}

// ---------------------------------------------------------------- checks

function isFilled(v: Cell): boolean {
  return v === FILLED;
}

/** The filled runs of a line equal its clue; unknown squares count as not filled. */
export function lineMatches(cells: readonly Cell[], clue: readonly number[]): boolean {
  return sameRuns(runs(cells, isFilled), clue);
}

/** Line k of the game (rows first, then columns, as in `lines`) matches its clue. */
export function lineDone(game: Game, k: number): boolean {
  const l = lines(game.size)[k];
  if (!l) return false;
  const want = runs(
    l.cells.map((i) => game.solution[i] ?? 0),
    isOne,
  );
  return lineMatches(
    l.cells.map((i) => game.cells[i] ?? UNKNOWN),
    want,
  );
}

/** Every row and column matches its clue: the picture is complete. */
export function complete(game: Game): boolean {
  const all = lines(game.size);
  for (let k = 0; k < all.length; k++) if (!lineDone(game, k)) return false;
  return true;
}

// ---------------------------------------------------------------- line logic

/**
 * Everything one line's clue settles, given what is known: the line with every square that only
 * one state fits set to it, or null when no placement of the runs agrees with what is known.
 */
export function solveLine(clue: readonly number[], line: readonly Cell[]): Cell[] | null {
  const L = line.length;
  const k = clue.length;
  // emptyBefore[i] = how many squares before i are marked empty
  const emptyBefore = new Array<number>(L + 1).fill(0);
  for (let i = 0; i < L; i++) emptyBefore[i + 1] = emptyBefore[i]! + (line[i] === EMPTY ? 1 : 0);
  function canFill(a: number, len: number): boolean {
    return a >= 0 && a + len <= L && emptyBefore[a + len]! - emptyBefore[a]! === 0;
  }
  function canBlank(i: number): boolean {
    return line[i] !== FILLED;
  }
  // f[i][j]: the first j runs fit in the first i squares
  const f: boolean[][] = [];
  for (let i = 0; i <= L; i++) f.push(new Array<boolean>(k + 1).fill(false));
  f[0]![0] = true;
  for (let i = 1; i <= L; i++) {
    for (let j = 0; j <= k; j++) {
      let ok = f[i - 1]![j]! && canBlank(i - 1);
      if (!ok && j > 0) {
        const len = clue[j - 1]!;
        const a = i - len;
        if (canFill(a, len)) {
          if (j === 1) ok = f[a]![0]!;
          else ok = a >= 1 && canBlank(a - 1) && f[a - 1]![j - 1]!;
        }
      }
      f[i]![j] = ok;
    }
  }
  if (!f[L]![k]) return null;
  // b[i][j]: runs j and later fit in the squares from i on
  const b: boolean[][] = [];
  for (let i = 0; i <= L; i++) b.push(new Array<boolean>(k + 1).fill(false));
  b[L]![k] = true;
  for (let i = L - 1; i >= 0; i--) {
    for (let j = k; j >= 0; j--) {
      let ok = b[i + 1]![j]! && canBlank(i);
      if (!ok && j < k) {
        const len = clue[j]!;
        if (canFill(i, len)) {
          const e = i + len;
          if (j === k - 1) ok = b[e]![k]!;
          else ok = e < L && canBlank(e) && b[e + 1]![j + 1]!;
        }
      }
      b[i]![j] = ok;
    }
  }
  const mayBlank = new Array<boolean>(L).fill(false);
  for (let i = 0; i < L; i++) {
    if (!canBlank(i)) continue;
    for (let j = 0; j <= k; j++) {
      if (f[i]![j] && b[i + 1]![j]) {
        mayBlank[i] = true;
        break;
      }
    }
  }
  // mark[i] > 0 when some placement inks square i (by a running sum of starts and ends)
  const mark = new Array<number>(L + 1).fill(0);
  for (let j = 0; j < k; j++) {
    const len = clue[j]!;
    for (let a = 0; a + len <= L; a++) {
      if (!canFill(a, len)) continue;
      const left = j === 0 ? f[a]![0]! : a >= 1 && canBlank(a - 1) && f[a - 1]![j]!;
      if (!left) continue;
      const e = a + len;
      const right = j === k - 1 ? b[e]![k]! : e < L && canBlank(e) && b[e + 1]![j + 1]!;
      if (!right) continue;
      mark[a]!++;
      mark[e]!--;
    }
  }
  const out: Cell[] = line.slice();
  let ink = 0;
  for (let i = 0; i < L; i++) {
    ink += mark[i]!;
    const mayInk = ink > 0;
    if (mayInk && !mayBlank[i]) out[i] = FILLED;
    else if (!mayInk && mayBlank[i]) out[i] = EMPTY;
    else if (!mayInk && !mayBlank[i]) return null;
  }
  return out;
}

/**
 * Line logic over the whole grid until nothing changes. Returns the grid reached, or null when
 * some line cannot be met. `start` lists the lines to look at first (all of them when left out).
 */
export function propagate(c: Clues, size: number, cells: readonly Cell[], start?: readonly number[]): Cell[] | null {
  const all = lines(size);
  const grid: Cell[] = cells.slice();
  const queued = new Array<boolean>(all.length).fill(false);
  const queue: number[] = [];
  for (const k of start ?? all.map((_, k) => k)) {
    if (!queued[k]) {
      queued[k] = true;
      queue.push(k);
    }
  }
  while (queue.length > 0) {
    const k = queue.shift()!;
    queued[k] = false;
    const l = all[k]!;
    const before = l.cells.map((i) => grid[i]!);
    const after = solveLine(clueOf(c, l), before);
    if (!after) return null;
    for (let p = 0; p < size; p++) {
      if (after[p] === before[p]) continue;
      grid[l.cells[p]!] = after[p]!;
      // The crossing line: a row's p-th square lies in column p, and the other way round
      const cross = l.kind === "row" ? size + p : p;
      if (!queued[cross]) {
        queued[cross] = true;
        queue.push(cross);
      }
    }
  }
  return grid;
}

/**
 * How many pictures meet the clues, counting no further than `limit`. Line logic first, then a
 * guess on a square of the line with the fewest unknowns. If the search runs past its budget it
 * reports `limit`, so a puzzle it is unsure of is never taken for one with a single answer.
 */
export function countSolutions(c: Clues, size: number, limit = 2): number {
  const all = lines(size);
  let nodes = 0;
  let found = 0;
  let gaveUp = false;
  function search(cells: Cell[], start?: number[]): void {
    if (found >= limit || gaveUp) return;
    if (++nodes > NODE_BUDGET) {
      gaveUp = true;
      return;
    }
    const grid = propagate(c, size, cells, start);
    if (!grid) return;
    let pick = -1;
    let fewest = Infinity;
    for (const l of all) {
      let unknown = 0;
      let first = -1;
      for (const i of l.cells) {
        if (grid[i] === UNKNOWN) {
          unknown++;
          if (first < 0) first = i;
        }
      }
      if (unknown > 0 && unknown < fewest) {
        fewest = unknown;
        pick = first;
      }
    }
    if (pick < 0) {
      found++;
      return;
    }
    const touched = [Math.floor(pick / size), size + (pick % size)];
    for (const v of [FILLED, EMPTY] as const) {
      const next = grid.slice();
      next[pick] = v;
      search(next, touched);
      if (found >= limit || gaveUp) return;
    }
  }
  search(new Array<Cell>(size * size).fill(UNKNOWN));
  return gaveUp ? limit : Math.min(found, limit);
}

/** Line logic alone, from a blank grid, settles every square. */
export function lineSolvable(c: Clues, size: number): boolean {
  const grid = propagate(c, size, new Array<Cell>(size * size).fill(UNKNOWN));
  return grid !== null && grid.every((v) => v !== UNKNOWN);
}

// ---------------------------------------------------------------- puzzles

/** The built-in pictures, drawn with "#" for ink and "." for blank. */
const DRAWINGS: { name: string; rows: string[] }[] = [
  { name: "Heart", rows: [".#.#.", "#####", "#####", ".###.", "..#.."] },
  { name: "House", rows: ["..#..", ".###.", "#####", ".#.#.", ".###."] },
  { name: "Arrow", rows: ["..#..", ".###.", "#.#.#", "..#..", "..#.."] },
  { name: "Tree", rows: ["..#..", ".###.", "#####", "..#..", ".###."] },
  {
    name: "Cat",
    rows: [
      "#........#",
      "##......##",
      "###....###",
      "##########",
      "#.##..##.#",
      "#.##..##.#",
      "##########",
      "####..####",
      ".########.",
      "..######..",
    ],
  },
  {
    name: "Mushroom",
    rows: [
      "...####...",
      ".########.",
      "##..##..##",
      "##########",
      "##########",
      "...#..#...",
      "...#..#...",
      "...####...",
      "..######..",
      ".########.",
    ],
  },
  {
    name: "Duck",
    rows: [
      "..###.....",
      ".#####....",
      ".##.##....",
      "######....",
      "..###.....",
      "..####..##",
      ".#########",
      ".#########",
      "..#######.",
      "...#####..",
    ],
  },
  {
    name: "Cottage",
    rows: [
      "......###..##..",
      ".....#####.##..",
      "....##########.",
      "...###########.",
      "..#############",
      "....#######....",
      "...#########...",
      "...#..###..#...",
      "...#..###..#...",
      "...###...###...",
      "...###...###...",
      "...###...###...",
      "......###......",
      ".#############.",
      "###############",
    ],
  },
  {
    name: "Cup",
    rows: [
      "...#...#...#...",
      "..#...#...#....",
      "...#...#...#...",
      "..#...#...#....",
      "#############..",
      "##############.",
      "#.##.##.##.##.#",
      "##.##.##.##.#.#",
      "##############.",
      ".###########...",
      "..#########....",
      "....##.##......",
      ".#############.",
      "###############",
      "..###########..",
    ],
  },
];

let builtIns: Puzzle[] | null = null;
/** The built-in puzzles, made from the drawings the first time they are asked for. */
export function puzzles(): Puzzle[] {
  if (!builtIns) {
    builtIns = DRAWINGS.map((d) => ({
      size: d.rows.length,
      name: d.name,
      solution: d.rows.flatMap((row) => Array.from(row, (ch) => (ch === "#" ? 1 : 0))),
    }));
  }
  return builtIns;
}

/** Every row and every column has some ink, and not every square is ink. */
function fair(picture: Picture, size: number): boolean {
  const c = clues(picture, size);
  if (c.rows.some((r) => r.length === 0) || c.cols.some((r) => r.length === 0)) return false;
  return picture.some((v) => v === 0);
}

/**
 * A new puzzle: a random picture that line logic alone can finish (so it has exactly one answer
 * and a hint can always explain the next step). Falls back to a built-in of the size.
 */
export function makePuzzle(size: number, rng: Rng = Math.random): Puzzle {
  const n = size * size;
  for (let attempt = 0; attempt < 300; attempt++) {
    const density = 0.55 + rng() * 0.1;
    const picture: Picture = [];
    for (let i = 0; i < n; i++) picture.push(rng() < density ? 1 : 0);
    if (!fair(picture, size)) continue;
    if (!fitsNarrow(clues(picture, size), size)) continue;
    if (lineSolvable(clues(picture, size), size)) return { size, solution: picture, name: "" };
  }
  const own = puzzles().filter((p) => p.size === size);
  const pick = own[Math.min(own.length - 1, Math.floor(rng() * own.length))] ?? puzzles()[0]!;
  return { size: pick.size, solution: pick.solution.slice(), name: pick.name };
}

// ---------------------------------------------------------------- hint

/**
 * The next square to set and why: a wrong square first, then the first square line logic settles
 * on the player's own grid. Null when the picture is complete.
 */
export function hint(game: Game): Hint | null {
  if (complete(game)) return null;
  const { size, solution, cells } = game;
  for (let i = 0; i < cells.length; i++) {
    const v = cells[i];
    if (v === FILLED && solution[i] !== 1) return { index: i, value: EMPTY, reason: "wrong" };
    if (v === EMPTY && solution[i] === 1) return { index: i, value: FILLED, reason: "wrong" };
  }
  const c = clues(solution, size);
  for (const l of lines(size)) {
    const before = l.cells.map((i) => cells[i]!);
    const after = solveLine(clueOf(c, l), before);
    if (!after) continue;
    for (let p = 0; p < size; p++) {
      const v = after[p]!;
      if (before[p] === UNKNOWN && v !== UNKNOWN) {
        return { index: l.cells[p]!, value: v, reason: "line", line: l.kind, lineIndex: l.index };
      }
    }
  }
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === UNKNOWN) return { index: i, value: solution[i] === 1 ? FILLED : EMPTY, reason: "answer" };
  }
  return null;
}

/** A hint in words for the status line. */
export function hintText(h: Hint): string {
  const state = h.value === FILLED ? "filled" : "empty";
  if (h.reason === "wrong") return h.value === FILLED ? "This square should be filled, not marked empty." : "This square should be empty, not filled.";
  if (h.reason === "line" && h.line && h.lineIndex !== undefined) {
    const name = h.line === "row" ? "Row" : "Column";
    return `${name} ${h.lineIndex + 1} forces this square ${state}.`;
  }
  return `This square should be ${state}.`;
}

// ---------------------------------------------------------------- saving

/** A saved game read back, or null when it is not a game this could be in. */
export function restore(saved: unknown): Game | null {
  if (typeof saved !== "object" || saved === null || Array.isArray(saved)) return null;
  const s = saved as Record<string, unknown>;
  if (!isSize(s.size)) return null;
  const size = s.size;
  const n = size * size;
  if (typeof s.name !== "string") return null;
  const sol = s.solution;
  if (!Array.isArray(sol) || sol.length !== n || !sol.every((v) => v === 0 || v === 1)) return null;
  const solution = (sol as number[]).slice();
  if (!fair(solution, size)) return null;
  const cs = s.cells;
  if (!Array.isArray(cs) || cs.length !== n || !cs.every(isCell)) return null;
  const hs = s.history;
  if (!Array.isArray(hs) || hs.length > MAX_HISTORY) return null;
  const history: Change[] = [];
  for (const entry of hs) {
    if (!Array.isArray(entry) || entry.length === 0) return null;
    const change: Change = [];
    for (const pair of entry) {
      if (!Array.isArray(pair) || pair.length !== 2) return null;
      const [i, before] = pair as unknown[];
      if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= n || !isCell(before)) return null;
      change.push([i, before]);
    }
    history.push(change);
  }
  if (countSolutions(clues(solution, size), size) !== 1) return null;
  return { size, solution, name: s.name, cells: (cs as Cell[]).slice(), history };
}
