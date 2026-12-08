// Thread: the rules, with no screen code. A square grid holds pairs of marks; each pair is
// joined by a path that goes square by square, up, down, left or right. Paths never cross
// or share a square. Solved when every pair is linked and every square is part of a path.

export type Rng = () => number;

export const SIZES = [5, 7, 9, 11] as const;
export type Size = (typeof SIZES)[number];

/** Directions: up, right, down, left. */
export const DIRS = [0, 1, 2, 3] as const;

export interface Puzzle {
  size: number;
  /** The two mark cells of each pair. */
  pairs: [number, number][];
}

export interface Game {
  puzzle: Puzzle;
  /** Per pair: the cells in order, starting at one of its marks; [] = nothing drawn. */
  paths: number[][];
  /** Per pair: set by a hint; a locked path cannot be changed or cut. */
  locked: boolean[];
  moves: number;
  hints: number;
}

/** What undo puts back. */
export interface Move {
  paths: number[][];
  locked: boolean[];
}

/** The cell next to a cell in a direction (0 up, 1 right, 2 down, 3 left), or -1 off the board. */
export function neighbour(size: number, cell: number, dir: number): number {
  const r = Math.floor(cell / size);
  const c = cell % size;
  if (dir === 0) return r > 0 ? cell - size : -1;
  if (dir === 2) return r < size - 1 ? cell + size : -1;
  if (dir === 1) return c < size - 1 ? cell + 1 : -1;
  if (dir === 3) return c > 0 ? cell - 1 : -1;
  return -1;
}

/** True only when two cells share a side (no diagonals, no wrap at a row end). */
export function adjacent(size: number, a: number, b: number): boolean {
  if (!inBoard(size, a) || !inBoard(size, b)) return false;
  for (const d of DIRS) if (neighbour(size, a, d) === b) return true;
  return false;
}

function inBoard(size: number, cell: number): boolean {
  return Number.isInteger(cell) && cell >= 0 && cell < size * size;
}

/** The pair whose mark is on this cell, or -1. */
export function markAt(puzzle: Puzzle, cell: number): number {
  return puzzle.pairs.findIndex(([a, b]) => a === cell || b === cell);
}

/** Per cell, the pair whose path holds it, or -1. */
export function owners(game: Game): number[] {
  const n = game.puzzle.size * game.puzzle.size;
  const own = new Array<number>(n).fill(-1);
  game.paths.forEach((path, p) => {
    for (const c of path) if (inBoard(game.puzzle.size, c)) own[c] = p;
  });
  return own;
}

export function newGame(puzzle: Puzzle): Game {
  return {
    puzzle,
    paths: puzzle.pairs.map(() => []),
    locked: puzzle.pairs.map(() => false),
    moves: 0,
    hints: 0,
  };
}

/** True when the path runs from one mark of the pair to the other, by side steps, without repeats. */
export function isLinked(puzzle: Puzzle, pair: number, path: readonly number[]): boolean {
  const marks = puzzle.pairs[pair];
  if (!marks || path.length < 2) return false;
  const first = path[0] as number;
  const last = path[path.length - 1] as number;
  const ok = (first === marks[0] && last === marks[1]) || (first === marks[1] && last === marks[0]);
  if (!ok) return false;
  const seen = new Set<number>();
  for (let i = 0; i < path.length; i++) {
    const c = path[i] as number;
    if (!inBoard(puzzle.size, c) || seen.has(c)) return false;
    seen.add(c);
    if (i > 0 && !adjacent(puzzle.size, path[i - 1] as number, c)) return false;
    if (i > 0 && i < path.length - 1 && markAt(puzzle, c) !== -1) return false;
  }
  return true;
}

function withPaths(game: Game, paths: number[][]): Game {
  return { ...game, paths };
}

function copyPaths(game: Game): number[][] {
  return game.paths.map((p) => p.slice());
}

/**
 * Starts drawing at a cell. On a mark of an unlocked pair the pair's path restarts from that
 * mark; on the last cell of an unfinished path the path goes on. Otherwise null.
 */
export function start(game: Game, cell: number): { game: Game; pair: number } | null {
  const { puzzle } = game;
  if (!inBoard(puzzle.size, cell)) return null;
  const mark = markAt(puzzle, cell);
  if (mark !== -1) {
    if (game.locked[mark]) return null;
    const paths = copyPaths(game);
    paths[mark] = [cell];
    return { game: withPaths(game, paths), pair: mark };
  }
  for (let p = 0; p < game.paths.length; p++) {
    const path = game.paths[p] as number[];
    if (path.length === 0 || path[path.length - 1] !== cell) continue;
    if (game.locked[p] || isLinked(puzzle, p, path)) return null;
    return { game, pair: p };
  }
  return null;
}

/**
 * Takes the pair's path one square further, to a cell next to its end. Backing up along its
 * own path shortens it; reaching its other mark links it; going into another pair's path cuts
 * that path back to just before the crossed square. Null when the step is not allowed.
 */
export function extend(game: Game, pair: number, cell: number): Game | null {
  const { puzzle } = game;
  const path = game.paths[pair];
  if (!path || path.length === 0 || game.locked[pair]) return null;
  const end = path[path.length - 1] as number;
  if (!adjacent(puzzle.size, end, cell)) return null;

  const own = path.indexOf(cell);
  if (own !== -1) {
    const paths = copyPaths(game);
    paths[pair] = path.slice(0, own + 1);
    return withPaths(game, paths);
  }
  if (isLinked(puzzle, pair, path)) return null;

  const mark = markAt(puzzle, cell);
  if (mark !== -1 && mark !== pair) return null;

  const paths = copyPaths(game);
  if (mark === -1) {
    for (let p = 0; p < paths.length; p++) {
      if (p === pair) continue;
      const other = paths[p] as number[];
      const j = other.indexOf(cell);
      if (j === -1) continue;
      if (game.locked[p]) return null;
      const cut = other.slice(0, j);
      paths[p] = cut.length <= 1 ? [] : cut;
    }
  }
  paths[pair] = [...path, cell];
  return withPaths(game, paths);
}

/** A tap on a mark of an unlocked pair with a path drawn removes the whole path; otherwise null. */
export function tap(game: Game, cell: number): Game | null {
  const mark = markAt(game.puzzle, cell);
  if (mark === -1 || game.locked[mark]) return null;
  if ((game.paths[mark] ?? []).length === 0) return null;
  const paths = copyPaths(game);
  paths[mark] = [];
  return withPaths(game, paths);
}

/** True only when every pair is linked, no square is in two paths and every square is used. */
export function isSolved(game: Game): boolean {
  const { puzzle } = game;
  const n = puzzle.size * puzzle.size;
  if (game.paths.length !== puzzle.pairs.length) return false;
  const used = new Array<boolean>(n).fill(false);
  let count = 0;
  for (let p = 0; p < puzzle.pairs.length; p++) {
    const path = game.paths[p] as number[];
    if (!isLinked(puzzle, p, path)) return false;
    for (const c of path) {
      if (used[c]) return false;
      used[c] = true;
      count++;
    }
  }
  return count === n;
}

/** The paths and locks as they are, for undo. */
export function snapshot(game: Game): Move {
  return { paths: copyPaths(game), locked: game.locked.slice() };
}

function same(a: readonly number[][], b: readonly number[][]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] as number[];
    const y = b[i] as number[];
    if (x.length !== y.length) return false;
    for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return false;
  }
  return true;
}

/**
 * Ends a whole move (a drag or a tap) that began at `before`. A path left as only its mark is
 * stored as nothing drawn. Null when the paths did not change; otherwise the game with one
 * more move and the record that undoes it.
 */
export function finish(before: Move, game: Game): { game: Game; move: Move } | null {
  const paths = game.paths.map((p) => (p.length <= 1 ? [] : p.slice()));
  if (same(before.paths, paths)) return null;
  return {
    game: { ...game, paths, moves: game.moves + 1 },
    move: { paths: before.paths.map((p) => p.slice()), locked: before.locked.slice() },
  };
}

/** Puts back the paths and locks from before a move; the counts stay. */
export function undo(game: Game, move: Move): Game {
  return { ...game, paths: move.paths.map((p) => p.slice()), locked: move.locked.slice() };
}

export function seeded(seed: number): Rng {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}
