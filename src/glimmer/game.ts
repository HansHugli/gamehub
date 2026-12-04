// Glimmer: the rules, with no screen code.
//
// An 8 by 8 board of coloured pieces. Swap two pieces side by side; three or more alike in a
// row, a column or either diagonal are cleared, the pieces above fall and new ones drop in.
// Four in a line makes a flare (it blasts the 3 by 3 around it when cleared), two lines that
// cross make a star (it clears its row and column), five in a line makes a prism (swap it with
// any piece to clear every piece of that colour). Levels add colours and caged pieces that
// cannot be swapped. The game ends when no move is left and no shuffle is in hand.

export const SIZE = 8;
export const CELLS = SIZE * SIZE;

export const PLAIN = 0;
export const FLARE = 1;
export const STAR = 2;
export const PRISM = 3;
export type Power = typeof PLAIN | typeof FLARE | typeof STAR | typeof PRISM;

export interface Piece {
  id: number;
  /** 0 to 7; -1 for a prism, which has no colour. */
  colour: number;
  power: Power;
  /** A caged piece cannot be swapped. A line through it breaks the cage; a blast clears it. */
  caged: boolean;
}

export interface Game {
  board: Piece[];
  score: number;
  level: number;
  /** Shuffles in hand: one is used, by itself, when no move is left. */
  shuffles: number;
  moves: number;
  /** The longest run of cascades in one move. */
  bestChain: number;
  nextId: number;
  over: boolean;
}

export type Random = () => number;

/** The four ways a line can run: across, down, and both diagonals. */
const LINE_DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

export const MAX_SHUFFLES = 2;
/** Shuffles earned by reaching a level: one at every odd level from 3 on. */
export function shufflesEarned(from: number, to: number): number {
  let earned = 0;
  for (let level = from + 1; level <= to; level++) if (level >= 3 && level % 2 === 1) earned++;
  return earned;
}

export function colOf(cell: number): number {
  return cell % SIZE;
}
export function rowOf(cell: number): number {
  return Math.floor(cell / SIZE);
}
function at(x: number, y: number): number {
  return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x;
}
export function adjacent(a: number, b: number): boolean {
  const dx = Math.abs(colOf(a) - colOf(b));
  const dy = Math.abs(rowOf(a) - rowOf(b));
  return dx + dy === 1;
}

// ---------- levels ----------

/** How many colours new pieces come in at a level. */
export function coloursAt(level: number): number {
  return level <= 3 ? 7 : 8;
}
/** The chance that a new piece arrives caged at a level. */
export function cageChanceAt(level: number): number {
  return level < 3 ? 0 : Math.min(0.3, 0.05 * (level - 2));
}
/** The score at which a level begins: level 2 at 2,500, and each level after needs 500 more than the one before. */
export function levelStart(level: number): number {
  const n = level - 1;
  return 2000 * n + 250 * n * (n + 1);
}
/** The level a score belongs to. */
export function levelFor(score: number): number {
  let level = 1;
  while (score >= levelStart(level + 1)) level++;
  return level;
}

// ---------- lines ----------

function sameColour(a: Piece | null | undefined, b: Piece | null | undefined): boolean {
  return !!a && !!b && a.colour >= 0 && a.colour === b.colour;
}

/** Every line of three or more alike, in all four directions, as lists of cells. */
export function findLines(board: readonly (Piece | null)[]): number[][] {
  const lines: number[][] = [];
  for (const [dx, dy] of LINE_DIRS) {
    for (let cell = 0; cell < CELLS; cell++) {
      const x = colOf(cell);
      const y = rowOf(cell);
      const piece = board[cell];
      if (!piece || piece.colour < 0) continue;
      // Start only where the line starts
      const before = at(x - dx, y - dy);
      if (before >= 0 && sameColour(board[before], piece)) continue;
      const run = [cell];
      for (let k = 1; ; k++) {
        const next = at(x + dx * k, y + dy * k);
        if (next < 0 || !sameColour(board[next], piece)) break;
        run.push(next);
      }
      if (run.length >= 3) lines.push(run);
    }
  }
  return lines;
}

/** Would the piece at `cell` sit in a line? Only the lines through that one cell are looked at. */
function inLine(board: readonly Piece[], cell: number): number {
  const piece = board[cell]!;
  if (piece.colour < 0) return 0;
  let best = 0;
  for (const [dx, dy] of LINE_DIRS) {
    let count = 1;
    for (const sign of [1, -1]) {
      for (let k = 1; ; k++) {
        const next = at(colOf(cell) + dx * k * sign, rowOf(cell) + dy * k * sign);
        if (next < 0 || !sameColour(board[next], piece)) break;
        count++;
      }
    }
    if (count >= 3) best = Math.max(best, count);
  }
  return best;
}

// ---------- moves ----------

function swapped(board: readonly Piece[], a: number, b: number): Piece[] {
  const next = board.slice();
  next[a] = board[b]!;
  next[b] = board[a]!;
  return next;
}

/** Is this a swap of two power pieces, or of a prism with anything? Those always go. */
export function isPowerSwap(board: readonly Piece[], a: number, b: number): boolean {
  const p = board[a]!;
  const q = board[b]!;
  return p.power === PRISM || q.power === PRISM || (p.power !== PLAIN && q.power !== PLAIN);
}

/** How good a swap is: 0 when it may not be made. */
export function swapValue(board: readonly Piece[], a: number, b: number): number {
  if (!adjacent(a, b)) return 0;
  const p = board[a]!;
  const q = board[b]!;
  if (p.caged || q.caged) return 0;
  if (isPowerSwap(board, a, b)) return 20 + p.power + q.power;
  const next = swapped(board, a, b);
  const value = Math.max(inLine(next, a), inLine(next, b));
  return value >= 3 ? value : 0;
}

export interface Move {
  a: number;
  b: number;
  value: number;
}
/** Every swap that may be made. */
export function allMoves(board: readonly Piece[]): Move[] {
  const moves: Move[] = [];
  for (let cell = 0; cell < CELLS; cell++) {
    for (const other of [cell + 1, cell + SIZE]) {
      if (other >= CELLS || (other === cell + 1 && colOf(other) === 0)) continue;
      const value = swapValue(board, cell, other);
      if (value > 0) moves.push({ a: cell, b: other, value });
    }
  }
  return moves;
}
export function hasMove(board: readonly Piece[]): boolean {
  return allMoves(board).length > 0;
}
/** The move to show: the best one, the lowest on the board among equals (it tends to set off more). */
export function hint(board: readonly Piece[]): Move | null {
  let best: Move | null = null;
  for (const move of allMoves(board)) {
    if (!best || move.value > best.value || (move.value === best.value && Math.max(move.a, move.b) > Math.max(best.a, best.b))) best = move;
  }
  return best;
}

// ---------- making pieces and boards ----------

function newPiece(game: { nextId: number }, level: number, random: Random, allowCage = true): Piece {
  return {
    id: game.nextId++,
    colour: Math.floor(random() * coloursAt(level)),
    power: PLAIN,
    caged: allowCage && random() < cageChanceAt(level),
  };
}

/** A board with no line on it and at least one move, of plain pieces. */
export function makeBoard(ids: { nextId: number }, level: number, random: Random): Piece[] {
  for (;;) {
    const board: Piece[] = [];
    for (let cell = 0; cell < CELLS; cell++) {
      let piece = newPiece(ids, level, random, false);
      for (let tries = 0; tries < 20; tries++) {
        board[cell] = piece;
        if (!lineBehind(board, cell)) break;
        piece = { ...piece, colour: Math.floor(random() * coloursAt(level)) };
      }
      board[cell] = piece;
    }
    if (findLines(board).length === 0 && hasMove(board)) return board;
  }
}
/** Does the piece just placed at `cell` finish a line with the cells before it? */
function lineBehind(board: readonly Piece[], cell: number): boolean {
  const x = colOf(cell);
  const y = rowOf(cell);
  for (const [dx, dy] of [
    [-1, 0],
    [0, -1],
    [-1, -1],
    [1, -1],
  ] as const) {
    const one = at(x + dx, y + dy);
    const two = at(x + 2 * dx, y + 2 * dy);
    if (one >= 0 && two >= 0 && sameColour(board[one], board[cell]) && sameColour(board[two], board[cell])) return true;
  }
  return false;
}

export function newGame(random: Random): Game {
  const game: Game = { board: [], score: 0, level: 1, shuffles: 1, moves: 0, bestChain: 0, nextId: 1, over: false };
  game.board = makeBoard(game, 1, random);
  return game;
}

/**
 * The same pieces in a new order, with no line and at least one move. Caged pieces stay where
 * they are. When no order works, a fresh board is made.
 */
export function shuffle(board: readonly Piece[], ids: { nextId: number }, level: number, random: Random): Piece[] {
  const free: number[] = [];
  board.forEach((piece, cell) => {
    if (!piece.caged) free.push(cell);
  });
  for (let tries = 0; tries < 300; tries++) {
    const pieces = free.map((cell) => board[cell]!);
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!];
    }
    const next = board.slice();
    free.forEach((cell, i) => (next[cell] = pieces[i]!));
    if (findLines(next).length === 0 && hasMove(next)) return next;
  }
  return makeBoard(ids, level, random);
}

// ---------- a move, worked out ----------

export type BlastKind = "flare" | "star" | "prism" | "inferno" | "crossfire" | "starburst" | "nova" | "eclipse";

export interface Blast {
  kind: BlastKind;
  /** Where it goes off. */
  at: number;
  /** The cells it reaches. */
  cells: number[];
  /** For a prism: the colour it took. */
  colour?: number;
}

export interface Step {
  /** 1 for what the swap itself set off, 2 for the first cascade, and so on. */
  chain: number;
  lines: number[][];
  blasts: Blast[];
  /** Pieces taken off the board, with the cells they were on. */
  cleared: { cell: number; piece: Piece }[];
  /** Cages broken by a line; those pieces stay. */
  freed: number[];
  /** Power pieces made by this step, and the cells they sit on. */
  made: { cell: number; piece: Piece }[];
  /** Pieces already on the board that fall. */
  falls: { id: number; from: number; to: number }[];
  /** New pieces: where they land, and how many rows above the board they start. */
  drops: { piece: Piece; to: number; above: number }[];
  points: number;
  /** The level after this step's points. */
  level: number;
  board: Piece[];
}

export interface Turn {
  a: number;
  b: number;
  steps: Step[];
  /** Set when no move was left and a shuffle was used: the board after it. */
  shuffled: Piece[] | null;
  game: Game;
}

/** A 3 by 3, 5 by 5 and so on around a cell. */
function square(cell: number, radius: number): number[] {
  const cells: number[] = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const c = at(colOf(cell) + dx, rowOf(cell) + dy);
      if (c >= 0) cells.push(c);
    }
  }
  return cells;
}
function rowsAndColumns(cell: number, rows: number[], cols: number[]): number[] {
  const cells = new Set<number>();
  for (const dy of rows) {
    const y = rowOf(cell) + dy;
    if (y < 0 || y >= SIZE) continue;
    for (let x = 0; x < SIZE; x++) cells.add(y * SIZE + x);
  }
  for (const dx of cols) {
    const x = colOf(cell) + dx;
    if (x < 0 || x >= SIZE) continue;
    for (let y = 0; y < SIZE; y++) cells.add(y * SIZE + x);
  }
  return [...cells];
}
/** The colour most pieces on the board have, for a prism set off by a blast. */
function commonest(board: readonly (Piece | null)[]): number {
  const counts = new Map<number, number>();
  for (const piece of board) if (piece && piece.colour >= 0) counts.set(piece.colour, (counts.get(piece.colour) ?? 0) + 1);
  let best = 0;
  let bestCount = -1;
  for (const [colour, count] of counts) {
    if (count > bestCount || (count === bestCount && colour < best)) {
      best = colour;
      bestCount = count;
    }
  }
  return best;
}
function cellsOfColour(board: readonly (Piece | null)[], colour: number): number[] {
  const cells: number[] = [];
  board.forEach((piece, cell) => {
    if (piece && piece.colour === colour) cells.push(cell);
  });
  return cells;
}

/**
 * Sets off every power piece among the cells to clear, and those its blast reaches, until none
 * is left. `done` holds cells whose power has already gone off.
 */
function chainBlasts(board: readonly (Piece | null)[], clear: Set<number>, done: Set<number>, blasts: Blast[]): void {
  const queue = [...clear];
  while (queue.length > 0) {
    const cell = queue.shift()!;
    if (done.has(cell)) continue;
    const piece = board[cell];
    if (!piece || piece.power === PLAIN) continue;
    done.add(cell);
    let blast: Blast;
    if (piece.power === FLARE) blast = { kind: "flare", at: cell, cells: square(cell, 1) };
    else if (piece.power === STAR) blast = { kind: "star", at: cell, cells: rowsAndColumns(cell, [0], [0]) };
    else {
      const colour = commonest(board);
      blast = { kind: "prism", at: cell, cells: [cell, ...cellsOfColour(board, colour)], colour };
    }
    blasts.push(blast);
    for (const c of blast.cells) {
      if (!board[c] || clear.has(c)) continue;
      clear.add(c);
      queue.push(c);
    }
  }
}

/** Where a line's power piece goes: the swapped cell if the line holds it, else its middle. */
function placeFor(line: number[], board: readonly (Piece | null)[], prefer: readonly number[], taken: Set<number>): number {
  const ok = (cell: number): boolean => !taken.has(cell) && !!board[cell] && !board[cell]!.caged;
  for (const cell of prefer) if (line.includes(cell) && ok(cell)) return cell;
  const middle = Math.floor(line.length / 2);
  const order = line.map((cell, i) => ({ cell, d: Math.abs(i - middle) })).sort((p, q) => p.d - q.d);
  for (const { cell } of order) if (ok(cell) && board[cell]!.power === PLAIN) return cell;
  for (const { cell } of order) if (ok(cell)) return cell;
  return -1;
}

/** Points for each piece cleared, by the step's place in the chain. */
export const POINTS_EACH = 10;
const MADE_BONUS: Record<number, number> = { [FLARE]: 50, [STAR]: 100, [PRISM]: 250 };
const SWAP_BONUS: Record<BlastKind, number> = { flare: 0, star: 0, prism: 100, inferno: 300, crossfire: 400, starburst: 400, nova: 600, eclipse: 1000 };

/** What a swap of two power pieces (or a prism with anything) sets off. */
function powerSwap(board: (Piece | null)[], a: number, b: number, clear: Set<number>, done: Set<number>, blasts: Blast[]): void {
  // After the swap, the piece that was moved by the player is at b
  const p = board[b]!;
  const q = board[a]!;
  done.add(a);
  done.add(b);
  clear.add(a);
  clear.add(b);
  if (p.power === PRISM && q.power === PRISM) {
    const cells = board.map((_, cell) => cell);
    blasts.push({ kind: "eclipse", at: b, cells });
    for (const cell of cells) clear.add(cell);
    return;
  }
  if (p.power === PRISM || q.power === PRISM) {
    const prismCell = p.power === PRISM ? b : a;
    const other = p.power === PRISM ? q : p;
    const cells = cellsOfColour(board, other.colour);
    if (other.power === PLAIN) {
      blasts.push({ kind: "prism", at: prismCell, cells: [prismCell, ...cells], colour: other.colour });
    } else {
      // Every piece of that colour takes the other piece's power, and they all go off
      for (const cell of cells) {
        if (board[cell]!.power === PLAIN) board[cell] = { ...board[cell]!, power: other.power };
      }
      blasts.push({ kind: "nova", at: prismCell, cells: [prismCell, ...cells], colour: other.colour });
      for (const cell of cells) clear.add(cell);
      chainBlasts(board, clear, new Set([a, b]), blasts);
      return;
    }
    for (const cell of cells) clear.add(cell);
    return;
  }
  // Two of flare and star
  let blast: Blast;
  if (p.power === FLARE && q.power === FLARE) blast = { kind: "inferno", at: b, cells: square(b, 2) };
  else if (p.power === STAR && q.power === STAR) blast = { kind: "starburst", at: b, cells: [...new Set([...rowsAndColumns(a, [0], [0]), ...rowsAndColumns(b, [0], [0])])] };
  else blast = { kind: "crossfire", at: b, cells: rowsAndColumns(b, [-1, 0, 1], [-1, 0, 1]) };
  blasts.push(blast);
  for (const cell of blast.cells) clear.add(cell);
}

/**
 * Plays a swap and everything it sets off. Returns null when the swap may not be made (the
 * board is then unchanged). The swap of `a` onto `b`: `a` is where the finger started.
 */
export function play(game: Game, a: number, b: number, random: Random): Turn | null {
  if (game.over || swapValue(game.board, a, b) === 0) return null;
  const ids = { nextId: game.nextId };
  let score = game.score;
  let level = game.level;
  let shuffles = game.shuffles;
  const steps: Step[] = [];
  let board: (Piece | null)[] = swapped(game.board, a, b);
  let first = true;

  for (let chain = 1; ; chain++) {
    const lines = first && isPowerSwap(game.board, a, b) ? [] : findLines(board);
    const blasts: Blast[] = [];
    const clear = new Set<number>();
    const done = new Set<number>();
    const freed: number[] = [];
    const made: { cell: number; piece: Piece }[] = [];
    let bonus = 0;

    if (first && isPowerSwap(game.board, a, b)) {
      powerSwap(board, a, b, clear, done, blasts);
      bonus += SWAP_BONUS[blasts[0]!.kind];
    } else {
      if (lines.length === 0) break;
      // Power pieces made by the lines: prisms first, then stars where lines cross, then flares
      const taken = new Set<number>();
      const used = new Set<number[]>();
      const prefer = first ? [b, a] : [];
      for (const line of lines) {
        if (line.length < 5) continue;
        const cell = placeFor(line, board, prefer, taken);
        if (cell < 0) continue;
        taken.add(cell);
        used.add(line);
        made.push({ cell, piece: { id: ids.nextId++, colour: -1, power: PRISM, caged: false } });
      }
      const count = new Map<number, number[][]>();
      for (const line of lines) for (const cell of line) count.set(cell, [...(count.get(cell) ?? []), line]);
      for (const [cell, through] of count) {
        if (through.length < 2 || taken.has(cell) || through.some((line) => used.has(line)) || board[cell]!.caged) continue;
        taken.add(cell);
        for (const line of through) used.add(line);
        made.push({ cell, piece: { id: ids.nextId++, colour: board[cell]!.colour, power: STAR, caged: false } });
      }
      for (const line of lines) {
        if (line.length !== 4 || used.has(line)) continue;
        const cell = placeFor(line, board, prefer, taken);
        if (cell < 0) continue;
        taken.add(cell);
        used.add(line);
        made.push({ cell, piece: { id: ids.nextId++, colour: board[cell]!.colour, power: FLARE, caged: false } });
      }
      for (const line of lines) {
        for (const cell of line) {
          if (board[cell]!.caged) {
            if (!freed.includes(cell)) freed.push(cell);
          } else clear.add(cell);
        }
      }
      for (const { piece } of made) bonus += MADE_BONUS[piece.power] ?? 0;
    }

    chainBlasts(board, clear, done, blasts);

    // Take the pieces off. A cage hit by a blast goes with its piece; one in a line only breaks.
    const cleared: { cell: number; piece: Piece }[] = [];
    const madeAt = new Set(made.map((m) => m.cell));
    for (const cell of clear) {
      if (madeAt.has(cell) && board[cell] && board[cell]!.power === PLAIN) {
        // The piece becomes the power piece made here
        cleared.push({ cell, piece: board[cell]! });
        board[cell] = null;
        continue;
      }
      if (!board[cell]) continue;
      cleared.push({ cell, piece: board[cell]! });
      board[cell] = null;
    }
    for (const cell of freed) {
      const piece = board[cell];
      if (piece) board[cell] = { ...piece, caged: false };
    }
    for (const { cell, piece } of made) board[cell] = piece;

    const points = (cleared.length * POINTS_EACH + bonus) * chain;
    score += points;
    const reached = levelFor(score);
    if (reached > level) {
      shuffles = Math.min(MAX_SHUFFLES, shuffles + shufflesEarned(level, reached));
      level = reached;
    }

    // Fall and fill
    const falls: Step["falls"] = [];
    const drops: Step["drops"] = [];
    for (let x = 0; x < SIZE; x++) {
      let write = SIZE - 1;
      for (let y = SIZE - 1; y >= 0; y--) {
        const cell = y * SIZE + x;
        const piece = board[cell];
        if (!piece) continue;
        const to = write * SIZE + x;
        if (to !== cell) {
          falls.push({ id: piece.id, from: cell, to });
          board[to] = piece;
          board[cell] = null;
        }
        write--;
      }
      const empty = write + 1;
      for (let y = 0; y < empty; y++) {
        const piece = newPiece(ids, level, random);
        board[y * SIZE + x] = piece;
        drops.push({ piece, to: y * SIZE + x, above: empty });
      }
    }

    steps.push({ chain, lines, blasts, cleared, freed, made, falls, drops, points, level, board: board.slice() as Piece[] });
    first = false;
  }

  let finalBoard = board as Piece[];
  let shuffled: Piece[] | null = null;
  let over = false;
  if (!hasMove(finalBoard)) {
    if (shuffles > 0) {
      shuffles--;
      finalBoard = shuffle(finalBoard, ids, level, random);
      shuffled = finalBoard;
    } else over = true;
  }
  const next: Game = {
    board: finalBoard,
    score,
    level,
    shuffles,
    moves: game.moves + 1,
    bestChain: Math.max(game.bestChain, steps.length),
    nextId: ids.nextId,
    over,
  };
  return { a, b, steps, shuffled, game: next };
}

// ---------- keeping a game ----------

function isPiece(value: unknown): value is Piece {
  const p = value as Partial<Piece> | null;
  return (
    !!p &&
    typeof p.id === "number" &&
    Number.isInteger(p.id) &&
    typeof p.colour === "number" &&
    Number.isInteger(p.colour) &&
    p.colour >= -1 &&
    p.colour < 8 &&
    (p.power === PLAIN || p.power === FLARE || p.power === STAR || p.power === PRISM) &&
    (p.power === PRISM) === (p.colour === -1) &&
    typeof p.caged === "boolean"
  );
}
/** A saved game, or null when it is not one. */
export function restore(value: unknown): Game | null {
  const g = value as Partial<Game> | null;
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (!g || !Array.isArray(g.board) || g.board.length !== CELLS || !g.board.every(isPiece)) return null;
  if (!whole(g.score) || !whole(g.level) || g.level < 1 || !whole(g.shuffles) || !whole(g.moves) || !whole(g.bestChain) || !whole(g.nextId)) return null;
  const ids = new Set(g.board.map((p) => p.id));
  if (ids.size !== CELLS || Math.max(...ids) >= g.nextId) return null;
  if (findLines(g.board).length > 0) return null;
  return {
    board: g.board.map((p) => ({ id: p.id, colour: p.colour, power: p.power, caged: p.caged })),
    score: g.score,
    level: Math.max(g.level, levelFor(g.score)),
    shuffles: Math.min(MAX_SHUFFLES, g.shuffles),
    moves: g.moves,
    bestChain: g.bestChain,
    nextId: g.nextId,
    over: g.over === true || !hasMove(g.board),
  };
}

// ---------- the list of scores ----------

export interface Entry {
  score: number;
  level: number;
  /** Seconds of play. */
  seconds: number;
  moves: number;
  /** The day it ended, as YYYY-MM-DD. */
  day: string;
}
export const LIST_LENGTH = 10;

/** The list with a new entry in it, best first, and where the entry landed (-1 when it did not make the list). */
export function enter(list: readonly Entry[], entry: Entry): { list: Entry[]; place: number } {
  const next = [...list, entry].sort((p, q) => q.score - p.score || p.seconds - q.seconds);
  const place = next.indexOf(entry);
  const kept = next.slice(0, LIST_LENGTH);
  return { list: kept, place: place < LIST_LENGTH ? place : -1 };
}
export function restoreList(value: unknown): Entry[] {
  if (!Array.isArray(value)) return [];
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  return value
    .filter((e): e is Entry => !!e && whole(e.score) && whole(e.level) && whole(e.seconds) && whole(e.moves) && typeof e.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.day))
    .map((e) => ({ score: e.score, level: e.level, seconds: e.seconds, moves: e.moves, day: e.day }))
    .sort((p, q) => q.score - p.score || p.seconds - q.seconds)
    .slice(0, LIST_LENGTH);
}
