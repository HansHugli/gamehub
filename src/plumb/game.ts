// Plumb: the rules, with no screen code. A square grid of pipe pieces (ends, straights,
// corners and tees); a tap turns a piece a quarter turn. Solved when every piece is joined
// to the source, no pipe end is left open and there is no closed loop.

export type Rng = () => number;
export type Kind = "end" | "straight" | "corner" | "tee";

/** Sides of a cell as bits. */
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
export const DIRS = [N, E, S, W] as const;

export const KINDS: readonly Kind[] = ["end", "straight", "corner", "tee"];
const BASE: Record<Kind, number> = { end: N, straight: N | S, corner: N | E, tee: N | E | S };

export const SIZES = [5, 7, 9] as const;
export type Size = (typeof SIZES)[number];

export interface Puzzle {
  size: number;
  /** The cell the water comes from (the centre). */
  source: number;
  kinds: Kind[];
  /** The turns (0 to 3) of the one answer. */
  answer: number[];
}

export interface Game {
  puzzle: Puzzle;
  /** Each piece's turn now, 0 to 3 (quarter turns clockwise from its base position). */
  turns: number[];
  /** A piece set right by a hint; it cannot be turned. */
  locked: boolean[];
  moves: number;
  hints: number;
}

/** What it takes to undo a turn or a hint. */
export interface Move {
  cell: number;
  before: number;
  wasLocked: boolean;
}

/** A side mask turned a quarter turn clockwise (N to E, E to S, S to W, W to N). */
export function rotate(mask: number): number {
  return ((mask << 1) | (mask >> 3)) & 15;
}

/** The side opposite a side. */
export function opposite(dir: number): number {
  return rotate(rotate(dir));
}

/** The open sides of a piece of this kind at this turn. */
export function sides(kind: Kind, turn: number): number {
  let m = BASE[kind];
  for (let t = 0; t < (((turn % 4) + 4) % 4); t++) m = rotate(m);
  return m;
}

export function masksOf(kinds: readonly Kind[], turns: readonly number[]): number[] {
  return kinds.map((k, i) => sides(k, turns[i] ?? 0));
}

function bits(m: number): number {
  let c = 0;
  for (let x = m; x; x &= x - 1) c++;
  return c;
}

/** The kind of piece with these open sides, or null for none or all four. */
export function kindOf(mask: number): Kind | null {
  const c = bits(mask);
  if (c === 1) return "end";
  if (c === 3) return "tee";
  if (c === 2) return mask === (N | S) || mask === (E | W) ? "straight" : "corner";
  return null;
}

/** The smallest turn that gives this kind these open sides, or -1. */
export function turnFor(kind: Kind, mask: number): number {
  for (let t = 0; t < 4; t++) if (sides(kind, t) === mask) return t;
  return -1;
}

/** The cell next to `cell` on side `dir`, or -1 off the board. */
export function neighbour(size: number, cell: number, dir: number): number {
  const r = Math.floor(cell / size);
  const c = cell % size;
  if (dir === N) return r > 0 ? cell - size : -1;
  if (dir === S) return r < size - 1 ? cell + size : -1;
  if (dir === E) return c < size - 1 ? cell + 1 : -1;
  return c > 0 ? cell - 1 : -1;
}

// Sets of the 16 side masks, as 16-bit numbers: OPEN[dir] holds every mask open on that side.
const OPEN: number[] = [];
const CLOSED: number[] = [];
const DOMAIN: Record<Kind, number> = { end: 0, straight: 0, corner: 0, tee: 0 };
buildTables();

function buildTables(): void {
  for (let dir = 0; dir < 16; dir++) {
    let open = 0;
    for (let m = 0; m < 16; m++) if (m & dir) open |= 1 << m;
    OPEN[dir] = open;
    CLOSED[dir] = 0xffff & ~open;
  }
  for (const k of KINDS) {
    let d = 0;
    for (let t = 0; t < 4; t++) d |= 1 << sides(k, t);
    DOMAIN[k] = d;
  }
}

function openSet(dir: number): number {
  return OPEN[dir] ?? 0;
}
function closedSet(dir: number): number {
  return CLOSED[dir] ?? 0;
}

/** The cells joined to the source: reached through sides open on both pieces. */
export function joined(size: number, source: number, masks: readonly number[]): Set<number> {
  const seen = new Set<number>([source]);
  const todo = [source];
  while (todo.length) {
    const c = todo.pop()!;
    const m = masks[c] ?? 0;
    for (const dir of DIRS) {
      if (!(m & dir)) continue;
      const n = neighbour(size, c, dir);
      if (n < 0 || seen.has(n) || !((masks[n] ?? 0) & opposite(dir))) continue;
      seen.add(n);
      todo.push(n);
    }
  }
  return seen;
}

export function currentMasks(game: Game): number[] {
  return masksOf(game.puzzle.kinds, game.turns);
}

export function joinedOf(game: Game): Set<number> {
  return joined(game.puzzle.size, game.puzzle.source, currentMasks(game));
}

/** Every piece joined to the source, no open end, no closed loop. */
export function solved(size: number, source: number, masks: readonly number[]): boolean {
  const n = size * size;
  if (masks.length !== n) return false;
  // No open end: each open side meets an open side
  for (let c = 0; c < n; c++) {
    const m = masks[c]!;
    for (const dir of DIRS) {
      if (!(m & dir)) continue;
      const o = neighbour(size, c, dir);
      if (o < 0 || !(masks[o]! & opposite(dir))) return false;
    }
  }
  // Walk from the source; reaching a seen cell other than the one we came from is a loop
  const parent = new Int32Array(n).fill(-2);
  parent[source] = -1;
  const todo = [source];
  let count = 1;
  while (todo.length) {
    const c = todo.pop()!;
    const m = masks[c]!;
    for (const dir of DIRS) {
      if (!(m & dir)) continue;
      const o = neighbour(size, c, dir);
      if (o === parent[c]) continue;
      if (parent[o] !== -2) return false;
      parent[o] = c;
      count++;
      todo.push(o);
    }
  }
  return count === n;
}

export function isSolved(game: Game): boolean {
  return solved(game.puzzle.size, game.puzzle.source, currentMasks(game));
}

/** Turn a piece a quarter turn clockwise. Null for a locked piece or a cell off the board. */
export function turn(game: Game, cell: number): { game: Game; move: Move } | null {
  if (!Number.isInteger(cell) || cell < 0 || cell >= game.turns.length || game.locked[cell]) return null;
  const before = game.turns[cell]!;
  const turns = game.turns.slice();
  turns[cell] = (before + 1) % 4;
  return { game: { ...game, turns, locked: game.locked.slice(), moves: game.moves + 1 }, move: { cell, before, wasLocked: false } };
}

/** Put back a piece's turn and lock as they were before a turn or a hint. The counts stay. */
export function undo(game: Game, move: Move): Game {
  const turns = game.turns.slice();
  const locked = game.locked.slice();
  turns[move.cell] = move.before;
  locked[move.cell] = move.wasLocked;
  return { ...game, turns, locked };
}

// ---- Solver ------------------------------------------------------------------------------

function find(parent: Int32Array, x: number): number {
  while (parent[x] !== x) {
    const p = parent[parent[x]!]!;
    parent[x] = p;
    x = p;
  }
  return x;
}

/**
 * Narrow each cell's set of possible masks until nothing changes. False when a cell has no
 * mask left, when certain pipes close a loop, or when a group can no longer reach the rest.
 */
function propagate(size: number, dom: Uint16Array): boolean {
  const n = size * size;
  const parent = new Int32Array(n);
  const groupSize = new Int32Array(n);
  const exits = new Int32Array(n);
  const exitCell = new Int32Array(n);
  const exitDir = new Int32Array(n);
  for (;;) {
    // Each side agrees with the neighbour's side
    let changed = true;
    while (changed) {
      changed = false;
      for (let c = 0; c < n; c++) {
        const d0 = dom[c]!;
        let d = d0;
        for (const dir of DIRS) {
          const o = neighbour(size, c, dir);
          if (o < 0) {
            d &= closedSet(dir);
            continue;
          }
          const back = opposite(dir);
          const dm = dom[o]!;
          let allow = 0;
          if (dm & openSet(back)) allow |= openSet(dir);
          if (dm & closedSet(back)) allow |= closedSet(dir);
          d &= allow;
        }
        if (d === 0) return false;
        if (d !== d0) {
          dom[c] = d;
          changed = true;
        }
      }
    }
    // Groups joined by certain pipes
    for (let c = 0; c < n; c++) {
      parent[c] = c;
      groupSize[c] = 1;
      exits[c] = 0;
    }
    for (let c = 0; c < n; c++) {
      for (const dir of [E, S]) {
        const o = neighbour(size, c, dir);
        if (o < 0 || dom[c]! & closedSet(dir)) continue;
        const a = find(parent, c);
        const b = find(parent, o);
        if (a === b) return false; // a closed loop
        parent[b] = a;
        groupSize[a] = groupSize[a]! + groupSize[b]!;
      }
    }
    let progress = false;
    for (let c = 0; c < n; c++) {
      for (const dir of [E, S]) {
        const o = neighbour(size, c, dir);
        if (o < 0) continue;
        const back = opposite(dir);
        const canOpen = dom[c]! & openSet(dir) && dom[o]! & openSet(back);
        const certain = !(dom[c]! & closedSet(dir));
        if (!canOpen || certain) continue;
        const a = find(parent, c);
        const b = find(parent, o);
        if (a === b) {
          // Opening it would close a loop
          dom[c] = dom[c]! & closedSet(dir);
          dom[o] = dom[o]! & closedSet(back);
          progress = true;
          continue;
        }
        exits[a] = exits[a]! + 1;
        exitCell[a] = c;
        exitDir[a] = dir;
        exits[b] = exits[b]! + 1;
        exitCell[b] = c;
        exitDir[b] = dir;
      }
    }
    for (let c = 0; c < n; c++) {
      if (find(parent, c) !== c || groupSize[c] === n) continue;
      if (exits[c] === 0) return false; // shut off from the rest
      if (exits[c] === 1) {
        const ec = exitCell[c]!;
        const dir = exitDir[c]!;
        const o = neighbour(size, ec, dir);
        dom[ec] = dom[ec]! & openSet(dir);
        dom[o] = dom[o]! & openSet(opposite(dir));
        progress = true;
      }
    }
    if (!progress) return true;
  }
}

function search(size: number, source: number, dom: Uint16Array, limit: number, out: number[][]): void {
  if (!propagate(size, dom)) return;
  let best = -1;
  let bestCount = 99;
  for (let c = 0; c < dom.length; c++) {
    const k = bits(dom[c]!);
    if (k > 1 && k < bestCount) {
      best = c;
      bestCount = k;
      if (k === 2) break;
    }
  }
  if (best < 0) {
    const masks = Array.from(dom, (d) => Math.log2(d));
    if (solved(size, source, masks)) out.push(masks);
    return;
  }
  for (let m = 0; m < 16; m++) {
    if (!(dom[best]! & (1 << m))) continue;
    const next = dom.slice();
    next[best] = 1 << m;
    search(size, source, next, limit, out);
    if (out.length >= limit) return;
  }
}

/** Up to `limit` ways (as side masks) to turn these pieces into a solved board. */
export function solutions(size: number, source: number, kinds: readonly Kind[], limit = 2): number[][] {
  const dom = Uint16Array.from(kinds, (k) => DOMAIN[k]);
  const out: number[][] = [];
  if (kinds.length === size * size) search(size, source, dom, limit, out);
  return out;
}

export function countSolutions(size: number, source: number, kinds: readonly Kind[], limit = 2): number {
  return solutions(size, source, kinds, limit).length;
}

// ---- Making a puzzle ---------------------------------------------------------------------

/** A repeatable random number source for a numbered seed. */
export function seeded(seed: number): Rng {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

function pick(n: number, rng: Rng): number {
  return Math.min(n - 1, Math.floor(rng() * n));
}

/** A random spanning tree from the source, no cell with more than three pipes; null if stuck. */
function spanningTree(size: number, source: number, rng: Rng): number[] | null {
  const n = size * size;
  const links = new Array<number>(n).fill(0);
  const inTree = new Array<boolean>(n).fill(false);
  inTree[source] = true;
  let frontier: [number, number][] = DIRS.filter((d) => neighbour(size, source, d) >= 0).map((d) => [source, d]);
  for (let count = 1; count < n; count++) {
    frontier = frontier.filter(([c, d]) => !inTree[neighbour(size, c, d)] && bits(links[c]!) < 3);
    if (frontier.length === 0) return null;
    const [c, d] = frontier[pick(frontier.length, rng)]!;
    const o = neighbour(size, c, d);
    links[c] = links[c]! | d;
    links[o] = links[o]! | opposite(d);
    inTree[o] = true;
    for (const dir of DIRS) if (neighbour(size, o, dir) >= 0) frontier.push([o, dir]);
  }
  return links;
}

/** The tree's pipes from a to b, as [cell, dir] steps. */
function treePath(size: number, links: readonly number[], a: number, b: number): [number, number][] {
  const from = new Map<number, [number, number]>();
  from.set(a, [-1, 0]);
  const todo = [a];
  while (todo.length) {
    const c = todo.shift()!;
    if (c === b) break;
    for (const dir of DIRS) {
      if (!(links[c]! & dir)) continue;
      const o = neighbour(size, c, dir);
      if (from.has(o)) continue;
      from.set(o, [c, dir]);
      todo.push(o);
    }
  }
  const path: [number, number][] = [];
  for (let c = b; c !== a; ) {
    const [p, dir] = from.get(c)!;
    path.unshift([p, dir]);
    c = p;
  }
  return path;
}

/**
 * Change the tree near a cell where two answers differ: add a pipe from it to a neighbour,
 * then take out another pipe of the loop that makes, so it is a spanning tree again.
 */
function perturb(size: number, links: number[], cells: number[], rng: Rng): boolean {
  const order = cells.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = pick(i + 1, rng);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  for (const c of order) {
    const options = DIRS.filter((d) => {
      const o = neighbour(size, c, d);
      if (o < 0 || links[c]! & d) return false;
      return bits(links[c]!) < 3 || bits(links[o]!) < 3;
    });
    if (options.length === 0) continue;
    const dir = options[pick(options.length, rng)]!;
    const o = neighbour(size, c, dir);
    const path = treePath(size, links, c, o);
    let cut: [number, number];
    if (bits(links[c]!) >= 3) cut = path[0]!;
    else if (bits(links[o]!) >= 3) cut = path[path.length - 1]!;
    else cut = path[pick(path.length, rng)]!;
    const [pc, pd] = cut;
    const po = neighbour(size, pc, pd);
    links[pc] = links[pc]! & ~pd;
    links[po] = links[po]! & ~opposite(pd);
    links[c] = links[c]! | dir;
    links[o] = links[o]! | opposite(dir);
    return true;
  }
  return false;
}

/** A puzzle of this size with exactly one answer. */
export function makePuzzle(size: number, rng: Rng = Math.random): Puzzle {
  const source = Math.floor((size * size) / 2);
  for (;;) {
    const links = spanningTree(size, source, rng);
    if (!links) continue;
    for (let tries = 0; tries <= 60; tries++) {
      const kinds = links.map((m) => kindOf(m)!);
      const found = solutions(size, source, kinds, 2);
      if (found.length === 1) return { size, source, kinds, answer: links.map((m, i) => turnFor(kinds[i]!, m)) };
      const other = found.find((s) => s.some((m, i) => m !== links[i]));
      if (!other) break;
      const differ = other.flatMap((m, i) => (m !== links[i] ? [i] : []));
      if (!perturb(size, links, differ, rng)) break;
    }
  }
}

/** The answer as side masks. */
export function answerMasks(puzzle: Puzzle): number[] {
  return masksOf(puzzle.kinds, puzzle.answer);
}

/** A new game: the puzzle's pieces turned at random, never already solved. */
export function newGame(size: number, rng: Rng = Math.random): Game {
  const puzzle = makePuzzle(size, rng);
  const n = size * size;
  let turns: number[];
  do {
    turns = Array.from({ length: n }, () => pick(4, rng));
  } while (solved(size, puzzle.source, masksOf(puzzle.kinds, turns)));
  return { puzzle, turns, locked: new Array<boolean>(n).fill(false), moves: 0, hints: 0 };
}

/**
 * Set one wrong piece to its place in the answer and lock it. A piece next to the joined part
 * comes first. Null when no piece is wrong.
 */
export function hint(game: Game): { game: Game; move: Move } | null {
  const { size, source } = game.puzzle;
  const want = answerMasks(game.puzzle);
  const now = currentMasks(game);
  const near = joined(size, source, now);
  const wrong: number[] = [];
  for (let c = 0; c < now.length; c++) if (!game.locked[c] && now[c] !== want[c]) wrong.push(c);
  if (wrong.length === 0) return null;
  const touches = (c: number): boolean => near.has(c) || DIRS.some((d) => near.has(neighbour(size, c, d)));
  const cell = wrong.find(touches) ?? wrong[0]!;
  const turns = game.turns.slice();
  const locked = game.locked.slice();
  const move: Move = { cell, before: turns[cell]!, wasLocked: locked[cell]! };
  turns[cell] = game.puzzle.answer[cell]!;
  locked[cell] = true;
  return { game: { ...game, turns, locked, hints: game.hints + 1 }, move };
}

// ---- Saved games -------------------------------------------------------------------------

function isTurn(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 3;
}
function isCount(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

/** A saved game read back, or null when it is not a game this could be in. */
export function restore(saved: unknown): Game | null {
  if (typeof saved !== "object" || saved === null) return null;
  const g = saved as Record<string, unknown>;
  if (typeof g.puzzle !== "object" || g.puzzle === null) return null;
  const p = g.puzzle as Record<string, unknown>;
  const size = p.size;
  if (typeof size !== "number" || !(SIZES as readonly number[]).includes(size)) return null;
  const n = size * size;
  const source = p.source;
  if (typeof source !== "number" || !Number.isInteger(source) || source < 0 || source >= n) return null;
  const { kinds, answer } = p;
  const { turns, locked, moves, hints } = g;
  if (!Array.isArray(kinds) || kinds.length !== n || !kinds.every((k) => (KINDS as readonly unknown[]).includes(k))) return null;
  if (!Array.isArray(answer) || answer.length !== n || !answer.every(isTurn)) return null;
  if (!Array.isArray(turns) || turns.length !== n || !turns.every(isTurn)) return null;
  if (!Array.isArray(locked) || locked.length !== n || !locked.every((b) => typeof b === "boolean")) return null;
  if (!isCount(moves) || !isCount(hints)) return null;
  const puzzle: Puzzle = { size, source, kinds: (kinds as Kind[]).slice(), answer: (answer as number[]).slice() };
  const want = answerMasks(puzzle);
  if (!solved(size, source, want)) return null;
  const now = masksOf(puzzle.kinds, turns as number[]);
  if ((locked as boolean[]).some((b, i) => b && now[i] !== want[i])) return null;
  if (countSolutions(size, source, puzzle.kinds) !== 1) return null;
  return { puzzle, turns: (turns as number[]).slice(), locked: (locked as boolean[]).slice(), moves, hints };
}
