// The rules of Dusk, with no screen: a square of lights, where a tap flips a light and the ones
// directly above, below, left and right of it. The puzzle is done when every light is off.
// The par, the fewest taps that put every light out, is found exactly by elimination over GF(2)
// and a search of the few answers that differ by taps which change nothing.

export type Rng = () => number;
/** The lights row by row: 1 is on, 0 is off. */
export type Board = number[];
export type Game = {
  size: number;
  /** The board as dealt. */
  start: Board;
  /** The board as it is now. */
  lights: Board;
  /** Every cell tapped so far, in order; the tap count is its length. */
  taps: number[];
  /** The fewest taps that put out every light of the start. */
  par: number;
};

/** The choices of board size. */
export const SIZES = [4, 5, 6] as const;
/** The most taps a saved game may hold. */
export const MAX_TAPS = 10_000;

/** How many lights a random deal presses, and the least par it accepts, by size. */
const DEAL: Record<number, { least: number; most: number; par: number }> = {
  4: { least: 4, most: 7, par: 3 },
  5: { least: 6, most: 10, par: 5 },
  6: { least: 8, most: 13, par: 7 },
};

export function isSize(size: unknown): size is number {
  return typeof size === "number" && (SIZES as readonly number[]).includes(size);
}

/** The cell itself and the cells above, below, left and right of it that are on the board. */
export function neighbours(size: number, i: number): number[] {
  const r = Math.floor(i / size);
  const c = i % size;
  const out = [i];
  if (r > 0) out.push(i - size);
  if (r < size - 1) out.push(i + size);
  if (c > 0) out.push(i - 1);
  if (c < size - 1) out.push(i + 1);
  return out;
}

/** The board after a tap on cell i; the board given is left as it was. */
export function press(board: Board, size: number, i: number): Board {
  if (!Number.isInteger(i) || i < 0 || i >= size * size) return board;
  const next = board.slice();
  for (const j of neighbours(size, i)) next[j] = next[j] === 1 ? 0 : 1;
  return next;
}

export function blank(size: number): Board {
  return new Array<number>(size * size).fill(0);
}

/** Every light is off. */
export function solved(board: Board): boolean {
  return board.every((v) => v === 0);
}

/**
 * The fewest taps that put out every light, as sorted cell numbers, with their count as par;
 * null when no taps can do it.
 */
export function solve(board: Board, size: number): { taps: number[]; par: number } | null {
  const n = size * size;
  if (board.length !== n) return null;
  // Row i says which taps flip light i; the last entry is whether light i is on.
  const rows: number[][] = [];
  for (let i = 0; i < n; i++) {
    const row = new Array<number>(n + 1).fill(0);
    for (const j of neighbours(size, i)) row[j] = 1;
    row[n] = board[i] === 1 ? 1 : 0;
    rows.push(row);
  }
  const pivotOf: number[] = []; // pivotOf[r] = the column the r-th row leads
  let r = 0;
  for (let c = 0; c < n && r < n; c++) {
    let p = r;
    while (p < n && rows[p]![c] !== 1) p++;
    if (p === n) continue;
    [rows[r], rows[p]] = [rows[p]!, rows[r]!];
    const lead = rows[r]!;
    for (let k = 0; k < n; k++) {
      const row = rows[k]!;
      if (k !== r && row[c] === 1) for (let j = c; j <= n; j++) row[j] = row[j]! ^ lead[j]!;
    }
    pivotOf.push(c);
    r++;
  }
  for (let k = r; k < n; k++) if (rows[k]![n] === 1) return null;

  const isPivot = new Array<boolean>(n).fill(false);
  for (const c of pivotOf) isPivot[c] = true;
  const free: number[] = [];
  for (let c = 0; c < n; c++) if (!isPivot[c]) free.push(c);

  // One answer, with every free tap left out
  const base = new Array<number>(n).fill(0);
  for (let k = 0; k < r; k++) base[pivotOf[k]!] = rows[k]![n]!;
  // Taps that change nothing, one for each free column
  const quiet: number[][] = free.map((f) => {
    const v = new Array<number>(n).fill(0);
    v[f] = 1;
    for (let k = 0; k < r; k++) if (rows[k]![f] === 1) v[pivotOf[k]!] = 1;
    return v;
  });

  let best: number[] = base;
  let bestCount = count(base);
  for (let mask = 1; mask < 1 << quiet.length; mask++) {
    const x = base.slice();
    for (let q = 0; q < quiet.length; q++) {
      if (!(mask & (1 << q))) continue;
      const v = quiet[q]!;
      for (let j = 0; j < n; j++) x[j] = x[j]! ^ v[j]!;
    }
    const k = count(x);
    if (k < bestCount) {
      best = x;
      bestCount = k;
    }
  }
  const taps: number[] = [];
  for (let j = 0; j < n; j++) if (best[j] === 1) taps.push(j);
  return { taps, par: taps.length };
}

function count(x: number[]): number {
  let k = 0;
  for (const v of x) k += v;
  return k;
}

/**
 * A new puzzle: distinct random taps on a dark board, so it can always be solved; dealt again
 * while the par is under the size's least. Never starts solved.
 */
export function makePuzzle(size: number, rng: Rng = Math.random): Game {
  const rule = DEAL[size] ?? DEAL[5]!;
  const n = size * size;
  let fallback: Game | null = null;
  for (let attempt = 0; attempt < 500; attempt++) {
    const k = rule.least + Math.min(rule.most - rule.least, Math.floor(rng() * (rule.most - rule.least + 1)));
    const cells: number[] = [];
    for (let i = 0; i < n; i++) cells.push(i);
    for (let i = 0; i < k; i++) {
      const j = i + Math.min(n - 1 - i, Math.floor(rng() * (n - i)));
      [cells[i], cells[j]] = [cells[j]!, cells[i]!];
    }
    let board = blank(size);
    for (let i = 0; i < k; i++) board = press(board, size, cells[i]!);
    const answer = solve(board, size);
    if (!answer || answer.par < 1) continue;
    const game: Game = { size, start: board, lights: board.slice(), taps: [], par: answer.par };
    if (answer.par >= rule.par) return game;
    if (!fallback || answer.par > fallback.par) fallback = game;
  }
  if (fallback) return fallback;
  // Cannot happen in practice; a single tap in the middle is always a puzzle
  const one = press(blank(size), size, Math.floor(n / 2));
  return { size, start: one, lights: one.slice(), taps: [], par: 1 };
}

/** The game after a tap on cell i; a cell off the board changes nothing. */
export function tap(game: Game, i: number): Game {
  if (!Number.isInteger(i) || i < 0 || i >= game.size * game.size) return game;
  return { ...game, lights: press(game.lights, game.size, i), taps: [...game.taps, i] };
}

/** The game with the last tap taken back; a tap undoes itself. */
export function undo(game: Game): Game {
  const last = game.taps[game.taps.length - 1];
  if (last === undefined) return game;
  return { ...game, lights: press(game.lights, game.size, last), taps: game.taps.slice(0, -1) };
}

export function done(game: Game): boolean {
  return solved(game.lights);
}

/** One light that belongs to a shortest way out from the board as it is now; null when done. */
export function hint(game: Game): number | null {
  const answer = solve(game.lights, game.size);
  return answer?.taps[0] ?? null;
}

function isBoard(v: unknown, n: number): v is Board {
  return Array.isArray(v) && v.length === n && v.every((x) => x === 0 || x === 1);
}

/** A saved game read back, or null when it is not a game this could be in. */
export function restore(saved: unknown): Game | null {
  if (typeof saved !== "object" || saved === null || Array.isArray(saved)) return null;
  const s = saved as Record<string, unknown>;
  if (!isSize(s.size)) return null;
  const size = s.size;
  const n = size * size;
  if (!isBoard(s.start, n) || !isBoard(s.lights, n)) return null;
  const taps = s.taps;
  if (!Array.isArray(taps) || taps.length > MAX_TAPS) return null;
  if (!taps.every((t) => typeof t === "number" && Number.isInteger(t) && t >= 0 && t < n)) return null;
  if (typeof s.par !== "number" || !Number.isInteger(s.par)) return null;
  const start = s.start.slice();
  if (solved(start)) return null;
  const answer = solve(start, size);
  if (!answer || answer.par !== s.par) return null;
  let board = start;
  for (const t of taps as number[]) board = press(board, size, t);
  const lights = s.lights;
  if (board.some((v, i) => v !== lights[i])) return null;
  return { size, start: start.slice(), lights: board, taps: (taps as number[]).slice(), par: answer.par };
}
