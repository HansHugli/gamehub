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

/**
 * The cell next to `from` that is one side step closer to `to`, along the axis with the larger
 * gap first (rows on a tie), or -1 when `from` is `to` or either is off the board. A fast drag
 * that skips squares is walked one square at a time with this.
 */
export function stepToward(size: number, from: number, to: number): number {
  if (!inBoard(size, from) || !inBoard(size, to) || from === to) return -1;
  const dr = Math.floor(to / size) - Math.floor(from / size);
  const dc = (to % size) - (from % size);
  if (Math.abs(dr) >= Math.abs(dc)) return from + Math.sign(dr) * size;
  return from + Math.sign(dc);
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

/** True when the size is a whole number from 1, every mark is on the board and no square holds two marks. */
export function wellFormed(puzzle: Puzzle): boolean {
  const { size, pairs } = puzzle;
  if (!Number.isInteger(size) || size < 1 || !Array.isArray(pairs)) return false;
  const seen = new Set<number>();
  for (const pair of pairs) {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    for (const c of pair) {
      if (!inBoard(size, c) || seen.has(c)) return false;
      seen.add(c);
    }
  }
  return true;
}

/** Side neighbours of every cell, worked out once per board size. */
function neighbourLists(size: number): Int16Array[] {
  const lists: Int16Array[] = [];
  for (let c = 0; c < size * size; c++) {
    const near: number[] = [];
    for (const d of DIRS) {
      const m = neighbour(size, c, d);
      if (m !== -1) near.push(m);
    }
    lists.push(Int16Array.from(near));
  }
  return lists;
}

/**
 * The answers of a puzzle in which every pair is linked and every square is used, up to
 * `limit` of them. Each answer is one path per pair, in pair order, from the pair's first mark
 * to its second. "unknown" when the search took more than `budget` steps first. A puzzle that
 * is not well formed has no answers.
 *
 * Each pair's path grows from both of its marks until the two ends meet. The end with the
 * fewest ways on goes next, so forced steps come first. A branch is dropped as soon as the
 * board shows it cannot be finished (see `possible`).
 */
export function solutions(puzzle: Puzzle, limit = 2, budget = Infinity): number[][][] | "unknown" {
  if (!wellFormed(puzzle) || limit < 1) return [];
  const { size, pairs } = puzzle;
  const n = size * size;
  const count = pairs.length;
  const near = neighbourLists(size);
  const owner = new Int16Array(n).fill(-1);
  // End e of pair e >> 1: even ends grow from the first mark, odd ends from the second.
  const tip = new Int16Array(2 * count);
  const done = new Uint8Array(count);
  const grown: number[][] = [];
  pairs.forEach(([a, b], p) => {
    owner[a] = p;
    owner[b] = p;
    tip[2 * p] = a;
    tip[2 * p + 1] = b;
    grown.push([a], [b]);
  });
  const answer = (): number[][] =>
    pairs.map((_, p) => [...(grown[2 * p] as number[]), ...(grown[2 * p + 1] as number[]).slice().reverse()]);
  let empty = n - 2 * count;
  let left = count;

  const found: number[][][] = [];
  let nodes = 0;
  let outOfBudget = false;

  // Scratch for `possible`.
  const open = new Uint8Array(n);
  const region = new Int16Array(n);
  const stack = new Int16Array(n);
  const useMasks = count <= 30;

  /** False when the board as it stands cannot be finished; never false for a board that can. */
  function possible(): boolean {
    open.fill(0);
    for (let p = 0; p < count; p++) {
      if (done[p]) continue;
      open[tip[2 * p] as number] = 1;
      open[tip[2 * p + 1] as number] = 1;
    }
    // (a) Every empty square needs two neighbours a path could come from and go on to. When
    // both are ends of paths, they must be the two ends of one pair.
    for (let c = 0; c < n; c++) {
      if (owner[c] !== -1) continue;
      let ways = 0;
      let blank = 0;
      let first = -1;
      let second = -1;
      for (const m of near[c] as Int16Array) {
        if (owner[m] === -1) {
          ways++;
          blank++;
        } else if (open[m]) {
          ways++;
          if (first === -1) first = m;
          else second = m;
        }
      }
      if (ways < 2) return false;
      if (ways === 2 && blank === 0 && owner[first] !== owner[second]) return false;
    }
    if (!useMasks) return true;
    // (b) The two ends of each unfinished pair touch, or meet through empty squares.
    // (c) Each empty region is touched by both ends of at least one unfinished pair.
    region.fill(-1);
    let joined = 0;
    for (let p = 0; p < count; p++) {
      if (!done[p]) {
        for (const m of near[tip[2 * p] as number] as Int16Array) if (m === tip[2 * p + 1]) joined |= 1 << p;
      }
    }
    let label = 0;
    for (let s = 0; s < n; s++) {
      if (owner[s] !== -1 || region[s] !== -1) continue;
      let heads = 0;
      let goals = 0;
      let top = 0;
      stack[top++] = s;
      region[s] = label;
      while (top > 0) {
        const c = stack[--top] as number;
        for (const m of near[c] as Int16Array) {
          const o = owner[m] as number;
          if (o === -1) {
            if (region[m] === -1) {
              region[m] = label;
              stack[top++] = m;
            }
          } else if (!done[o]) {
            if (tip[2 * o] === m) heads |= 1 << o;
            if (tip[2 * o + 1] === m) goals |= 1 << o;
          }
        }
      }
      const both = heads & goals;
      if (both === 0) return false;
      joined |= both;
      label++;
    }
    for (let p = 0; p < count; p++) if (!done[p] && !(joined & (1 << p))) return false;
    return true;
  }

  function search(): boolean {
    if (++nodes > budget) {
      outOfBudget = true;
      return true;
    }
    if (left === 0) {
      if (empty === 0) found.push(answer());
      return found.length >= limit;
    }
    // The end with the fewest ways on goes next; one way is a forced step. Every answer
    // takes exactly one of the chosen end's ways, so each answer is found once.
    let best = -1;
    let fewest = 5;
    for (let e = 0; e < 2 * count; e++) {
      if (done[e >> 1]) continue;
      const other = tip[e ^ 1];
      let ways = 0;
      for (const m of near[tip[e] as number] as Int16Array) if (owner[m] === -1 || m === other) ways++;
      if (ways === 0) return false;
      if (ways < fewest) {
        fewest = ways;
        best = e;
        if (ways === 1) break;
      }
    }
    const e = best;
    const p = e >> 1;
    const from = tip[e] as number;
    const path = grown[e] as number[];
    for (const m of near[from] as Int16Array) {
      if (m === tip[e ^ 1]) {
        done[p] = 1;
        left--;
        if (possible() && search()) return true;
        left++;
        done[p] = 0;
      } else if (owner[m] === -1) {
        owner[m] = p;
        tip[e] = m;
        empty--;
        path.push(m);
        if (possible() && search()) return true;
        path.pop();
        empty++;
        tip[e] = from;
        owner[m] = -1;
      }
    }
    return false;
  }

  if (possible()) search();
  if (outOfBudget) return "unknown";
  return found;
}

/** How many answers a puzzle has, counting no further than `limit`. */
export function countSolutions(puzzle: Puzzle, limit = 2): number {
  const s = solutions(puzzle, limit);
  return s === "unknown" ? limit : s.length;
}

/** One answer of the puzzle (paths in pair order, each from the pair's first mark), or null. */
export function answerOf(puzzle: Puzzle): number[][] | null {
  const s = solutions(puzzle, 1);
  return s === "unknown" ? null : (s[0] ?? null);
}

/** The most pairs a made puzzle of each size can have. */
export const MAX_PAIRS: Record<Size, number> = { 5: 6, 7: 9, 9: 13, 11: 16 };

/** Search steps allowed per check while making a puzzle; a harder layout is dropped. */
const MAKE_BUDGET = 60000;

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length) % items.length] as T;
}

/**
 * Covers the board with paths of at least three squares by joining path ends, starting from
 * every square on its own. Null when it gets stuck.
 */
function cover(size: number, target: number, rng: Rng): number[][] | null {
  const n = size * size;
  const near = neighbourLists(size);
  const pathOf = new Int32Array(n);
  const paths = new Map<number, number[]>();
  for (let c = 0; c < n; c++) {
    paths.set(c, [c]);
    pathOf[c] = c;
  }
  let next = n;
  const ends = (path: number[]): number[] =>
    path.length === 1 ? [path[0] as number] : [path[0] as number, path[path.length - 1] as number];
  // Joining path a at e to path b at m must not make the path run alongside itself: such
  // paths are the usual source of a second answer.
  const touches = (a: number[], b: number, e: number, m: number): boolean => {
    for (const x of a) {
      for (const y of near[x] as Int16Array) {
        if (pathOf[y] === b && !(x === e && y === m)) return true;
      }
    }
    return false;
  };

  /** The ways to join path a to the end of a neighbouring path; strict: without touching itself. */
  const optionsOf = (a: number[], strict: boolean): [number, number][] => {
    const options: [number, number][] = [];
    for (const e of ends(a)) {
      for (const m of near[e] as Int16Array) {
        const other = paths.get(pathOf[m] as number) as number[];
        if (other === a) continue;
        if (other[0] !== m && other[other.length - 1] !== m) continue;
        if (strict && touches(a, pathOf[m] as number, e, m)) continue;
        options.push([e, m]);
      }
    }
    return options;
  };

  while (true) {
    const all = [...paths.values()];
    const short = all.filter((p) => p.length < 3);
    if (short.length === 0 && all.length <= target) break;
    let a: number[] | null = null;
    let options: [number, number][] = [];
    if (short.length > 0) {
      // The most hemmed-in short path goes first. Only when it has no clean way may it
      // run alongside itself.
      let fewest = Infinity;
      for (const s of short) {
        const o = optionsOf(s, true);
        if (o.length < fewest || (o.length === fewest && rng() < 0.5)) {
          fewest = o.length;
          a = s;
          options = o;
        }
      }
      if (a && options.length === 0) options = optionsOf(a, false);
      if (options.length === 0) return null;
    } else {
      const order = all.slice();
      while (order.length > 0 && options.length === 0) {
        const i = Math.floor(rng() * order.length) % order.length;
        a = order.splice(i, 1)[0] as number[];
        options = optionsOf(a, true);
      }
      // No clean join left: the cover is done; the caller checks the count.
      if (options.length === 0) return all;
    }
    const from = a as number[];
    const [e, m] = pick(options, rng);
    const b = paths.get(pathOf[m] as number) as number[];
    const left = from[from.length - 1] === e ? from : from.slice().reverse();
    const right = b[0] === m ? b : b.slice().reverse();
    const merged = [...left, ...right];
    paths.delete(pathOf[e] as number);
    paths.delete(pathOf[m] as number);
    const id = next++;
    paths.set(id, merged);
    for (const c of merged) pathOf[c] = id;
  }
  return [...paths.values()];
}

/** The puzzle of a set of paths, in a fixed order: lower mark first, pairs by first mark. */
function puzzleOfPaths(size: number, paths: number[][]): { puzzle: Puzzle; paths: number[][] } {
  const ordered = paths
    .map((p) => ((p[0] as number) < (p[p.length - 1] as number) ? p.slice() : p.slice().reverse()))
    .sort((a, b) => (a[0] as number) - (b[0] as number));
  return {
    puzzle: { size, pairs: ordered.map((p) => [p[0] as number, p[p.length - 1] as number]) },
    paths: ordered,
  };
}

/**
 * Makes a puzzle with exactly one answer that uses every square, with at least two pairs and
 * every path at least three squares long. The same random source gives the same puzzle.
 *
 * A random cover of the board by paths is checked with the solver. While a second answer
 * exists, a path of the cover is split in two pairs at a step the second answer does not take:
 * every answer of the new puzzle is an answer of the old one, and the second one is gone.
 */
export function makePuzzle(size: Size, rng: Rng = Math.random): Puzzle {
  const most = MAX_PAIRS[size];
  const low = Math.max(2, size - 1);
  while (true) {
    const target = low + Math.floor(rng() * 3);
    const made = cover(size, target, rng);
    if (!made || made.length < 2 || made.length > most) continue;
    let { puzzle, paths } = puzzleOfPaths(size, made);
    while (true) {
      const found = solutions(puzzle, 2, MAKE_BUDGET);
      // Too hard to settle quickly (or, never expected, no answer): try another cover.
      if (found === "unknown" || found.length === 0) break;
      if (found.length === 1) return puzzle;
      if (paths.length >= most) break;
      const other = found.find((answer) => !same(answer, paths)) as number[][];
      const taken = new Set<number>();
      for (const path of other) {
        for (let i = 1; i < path.length; i++) taken.add(edgeKey(size, path[i - 1] as number, path[i] as number));
      }
      const splits: [number, number][] = [];
      paths.forEach((path, p) => {
        // Both pieces keep at least three squares: path[0..i] and path[i+1..].
        for (let i = 2; i <= path.length - 4; i++) {
          if (!taken.has(edgeKey(size, path[i] as number, path[i + 1] as number))) splits.push([p, i]);
        }
      });
      if (splits.length === 0) break;
      const [p, i] = pick(splits, rng);
      const path = paths[p] as number[];
      const pieces = paths.filter((_, k) => k !== p);
      pieces.push(path.slice(0, i + 1), path.slice(i + 1));
      ({ puzzle, paths } = puzzleOfPaths(size, pieces));
    }
  }
}

function edgeKey(size: number, a: number, b: number): number {
  return Math.min(a, b) * size * size + Math.max(a, b);
}

// ---- Hint ----

/** True when a path is the answer path, drawn either way round. */
function sameRoute(path: readonly number[], route: readonly number[]): boolean {
  if (path.length !== route.length || path.length === 0) return false;
  let forward = true;
  let backward = true;
  for (let i = 0; i < path.length; i++) {
    if (path[i] !== route[i]) forward = false;
    if (path[i] !== route[route.length - 1 - i]) backward = false;
  }
  return forward || backward;
}

/**
 * Draws the answer path of the first pair (in pair order) that is not locked and not already
 * right, and locks it. Any other path in its way is cut back to just before the first square
 * the two share; a cut down to its mark leaves nothing drawn. One more hint; moves stay. The
 * move undoes the hint, lock included. Null when there is no answer or every pair is right.
 */
export function hint(
  game: Game,
  answer: number[][] | null = answerOf(game.puzzle),
): { game: Game; move: Move } | null {
  if (!answer || answer.length !== game.puzzle.pairs.length) return null;
  let pair = -1;
  for (let p = 0; p < answer.length; p++) {
    if (game.locked[p]) continue;
    if (!sameRoute(game.paths[p] ?? [], answer[p] as number[])) {
      pair = p;
      break;
    }
  }
  if (pair === -1) return null;
  const route = answer[pair] as number[];
  const onRoute = new Set(route);
  const paths = copyPaths(game);
  for (let p = 0; p < paths.length; p++) {
    if (p === pair) continue;
    const other = paths[p] as number[];
    const j = other.findIndex((c) => onRoute.has(c));
    if (j === -1) continue;
    const cut = other.slice(0, j);
    paths[p] = cut.length <= 1 ? [] : cut;
  }
  paths[pair] = route.slice();
  const locked = game.locked.slice();
  locked[pair] = true;
  return {
    game: { ...game, paths, locked, hints: game.hints + 1 },
    move: snapshot(game),
  };
}

// ---- Puzzles solved, per size ----

/** Puzzles solved for each size, as plain JSON: { "5": 0, "7": 0, "9": 0, "11": 0 }. */
export type Tally = Record<"5" | "7" | "9" | "11", number>;

const TALLY_KEYS = SIZES.map((s) => String(s)) as (keyof Tally)[];

export function newTally(): Tally {
  return { 5: 0, 7: 0, 9: 0, 11: 0 };
}

/** A new tally with one more puzzle solved at this size; the input is not changed. */
export function countSolved(tally: Tally, size: Size): Tally {
  const key = String(size) as keyof Tally;
  return { ...tally, [key]: tally[key] + 1 };
}

export function saveTally(tally: Tally): string {
  return JSON.stringify(tally);
}

function isCount(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** The tally in a saved text, or null when it is not exactly the four sizes with whole counts. */
export function restoreTally(text: string | null): Tally | null {
  if (typeof text !== "string") return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const keys = Object.keys(data);
  if (keys.length !== TALLY_KEYS.length) return null;
  const tally = newTally();
  for (const key of TALLY_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(data, key)) return null;
    const v = data[key];
    if (!isCount(v)) return null;
    tally[key] = v;
  }
  return tally;
}

// ---- A game in progress, saved and restored ----

export function saveGame(game: Game): string {
  return JSON.stringify({
    puzzle: { size: game.puzzle.size, pairs: game.puzzle.pairs },
    paths: game.paths,
    locked: game.locked,
    moves: game.moves,
    hints: game.hints,
  });
}

/**
 * True when a path is a drawn path of the pair: two squares or more on the board, starting on
 * one of its marks, side steps only, no repeats, no mark inside it and its other mark only last.
 */
export function validPath(puzzle: Puzzle, pair: number, path: readonly number[]): boolean {
  const marks = puzzle.pairs[pair];
  if (!marks || path.length < 2) return false;
  const first = path[0];
  if (first !== marks[0] && first !== marks[1]) return false;
  const seen = new Set<number>();
  for (let i = 0; i < path.length; i++) {
    const c = path[i] as number;
    if (!inBoard(puzzle.size, c) || seen.has(c)) return false;
    seen.add(c);
    if (i > 0) {
      if (!adjacent(puzzle.size, path[i - 1] as number, c)) return false;
      const mark = markAt(puzzle, c);
      if (mark !== -1 && (mark !== pair || i !== path.length - 1)) return false;
    }
  }
  return true;
}

/**
 * The game in a saved text, or null when it is not a valid game: bad JSON, a size that is not
 * offered, a puzzle without exactly one answer, paths that break the rules or overlap, a lock
 * on a path that is not its answer, or counts that are not whole numbers of 0 or more.
 */
export function restore(text: string | null): Game | null {
  if (typeof text !== "string") return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || !isRecord(data.puzzle)) return null;
  const { size, pairs } = data.puzzle;
  if (typeof size !== "number" || !(SIZES as readonly number[]).includes(size)) return null;
  if (!Array.isArray(pairs)) return null;
  const puzzle: Puzzle = {
    size,
    pairs: pairs.map((p: unknown) => (Array.isArray(p) ? (p.slice() as [number, number]) : p)) as [number, number][],
  };
  if (!wellFormed(puzzle)) return null;
  if (puzzle.pairs.length < 2 || puzzle.pairs.length > MAX_PAIRS[size as Size]) return null;
  const found = solutions(puzzle, 2, MAKE_BUDGET);
  if (found === "unknown" || found.length !== 1) return null;
  const answer = found[0] as number[][];

  const { paths, locked, moves, hints } = data;
  if (!Array.isArray(paths) || paths.length !== puzzle.pairs.length) return null;
  const used = new Set<number>();
  const kept: number[][] = [];
  for (let p = 0; p < paths.length; p++) {
    const path: unknown = paths[p];
    if (!Array.isArray(path)) return null;
    if (path.length > 0 && !validPath(puzzle, p, path as number[])) return null;
    for (const c of path as number[]) {
      if (used.has(c)) return null;
      used.add(c);
    }
    kept.push((path as number[]).slice());
  }
  if (!Array.isArray(locked) || locked.length !== puzzle.pairs.length) return null;
  for (let p = 0; p < locked.length; p++) {
    if (typeof locked[p] !== "boolean") return null;
    if (locked[p] && !sameRoute(kept[p] as number[], answer[p] as number[])) return null;
  }
  if (!isCount(moves) || !isCount(hints)) return null;
  return { puzzle, paths: kept, locked: (locked as boolean[]).slice(), moves, hints };
}
