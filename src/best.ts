// Each game's best saved result as one short line for its hub card.
// No screen code here and nothing runs at load: every reader is a pure function
// from the text a game stored (or null) to a line, or to null when there is
// nothing worth showing (never played, all zeros, or data the game itself would refuse).
// The checks are copied from each game's own read function rather than imported,
// so the hub does not load the games' puzzles, word lists or three.js.
import { PAIRS } from "./ladder/puzzles.ts";

export type Reader = (text: string | null) => string | null;
export interface BestSource {
  /** The localStorage key the game writes, or null for a game that saves no result. */
  key: string | null;
  read: Reader;
}

const numbers = new Intl.NumberFormat("en-US");

function parse(text: string | null): unknown {
  if (typeof text !== "string") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
function whole(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0;
}
function num(n: number): string {
  return numbers.format(n);
}
/** A plain object (not an array), or null. */
function object(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
/** "Solved: 12 (9 unaided)", leaving out the second part when it is 0, and null when nothing is solved. */
function solvedLine(solved: number, other: number, word: string): string | null {
  if (solved <= 0) return null;
  return other > 0 ? `Solved: ${num(solved)} (${num(other)} ${word})` : `Solved: ${num(solved)}`;
}

/** Balance, Decant, Sudoku: `{solved, unaided}`, both whole numbers (as their readTally). */
function readTally(text: string | null): string | null {
  const t = object(parse(text));
  if (!t || !whole(t.solved) || !whole(t.unaided)) return null;
  return solvedLine(t.solved, t.unaided, "unaided");
}

/** Cube: `{"<level>": {rolls, aided}}`; bad entries are skipped (as readProgress). */
function readCube(text: string | null): string | null {
  const raw = parse(text);
  if (!raw || typeof raw !== "object") return null;
  const kept = new Set<number>();
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const n = Number(key);
    const best = object(value);
    if (whole(n) && n >= 1 && best && whole(best.rolls)) kept.add(n);
  }
  return kept.size > 0 ? `Levels done: ${num(kept.size)}` : null;
}

/** Dusk: `{"4"|"5"|"6": {solved, atPar, fewest}}`; a bad size counts as zero (as readRecords). */
function readDusk(text: string | null): string | null {
  const r = object(parse(text));
  if (!r) return null;
  let solved = 0;
  let atPar = 0;
  for (const size of [4, 5, 6]) {
    const x = object(r[String(size)]);
    if (x && whole(x.solved) && whole(x.atPar) && x.atPar <= x.solved && (x.fewest === null || whole(x.fewest))) {
      solved += x.solved;
      atPar += x.atPar;
    }
  }
  return solvedLine(solved, atPar, "at par");
}

/** Etch: `{sizes: {"5"|"10"|"15": {solved, unaided}}, drawn}`; a bad size counts as zero (as readRecords). */
function readEtch(text: string | null): string | null {
  const o = object(parse(text));
  if (!o) return null;
  const given = typeof o.sizes === "object" && o.sizes !== null ? (o.sizes as Record<string, unknown>) : {};
  let solved = 0;
  let unaided = 0;
  for (const size of [5, 10, 15]) {
    const x = object(given[String(size)]);
    if (x && whole(x.solved) && whole(x.unaided) && x.unaided <= x.solved) {
      solved += x.solved;
      unaided += x.unaided;
    }
  }
  return solvedLine(solved, unaided, "unaided");
}

/** Glimmer: a list of `{score, level, seconds, moves, day}`, filtered and sorted as restoreList. */
function readGlimmer(text: string | null): string | null {
  const value = parse(text);
  if (!Array.isArray(value)) return null;
  const kept = value
    .map((e) => object(e))
    .filter(
      (e): e is { score: number; level: number; seconds: number } & Record<string, unknown> =>
        !!e && whole(e.score) && whole(e.level) && whole(e.seconds) && whole(e.moves) && typeof e.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.day),
    )
    .sort((p, q) => q.score - p.score || p.seconds - q.seconds);
  const top = kept[0];
  if (!top || top.score <= 0) return null;
  return `Best: ${num(top.score)} (level ${num(top.level)})`;
}

/** Ladder: `{solved, atBest, queue}`; anything else the game resets to zero (as readRecord). */
function readLadder(text: string | null): string | null {
  const r = object(parse(text));
  if (!r || !whole(r.solved) || !whole(r.atBest)) return null;
  if (!Array.isArray(r.queue) || !r.queue.every((i) => whole(i) && i < PAIRS.length)) return null;
  return solvedLine(r.solved, r.atBest, "at best");
}

/** Plumb: `{"5"|"7"|"9": {solved, unaided, best}}`; a bad size counts as zero (as readRecords). */
function readPlumb(text: string | null): string | null {
  const r = object(parse(text));
  if (!r) return null;
  let solved = 0;
  let unaided = 0;
  for (const size of [5, 7, 9]) {
    const x = object(r[String(size)]);
    if (x && whole(x.solved) && whole(x.unaided) && (x.best === null || whole(x.best))) {
      solved += x.solved;
      unaided += x.unaided;
    }
  }
  return solvedLine(solved, unaided, "unaided");
}

/** Solitaire: `{back, won}`; the game keeps `won` when it is a number of 0 or more, rounded down. */
function readSolitaire(text: string | null): string | null {
  const p = object(parse(text));
  if (!p || typeof p.won !== "number" || !Number.isFinite(p.won) || p.won < 0) return null;
  const won = Math.floor(p.won);
  return won > 0 ? `Wins: ${num(won)}` : null;
}

/** Thread: exactly the keys "5", "7", "9" and "11", each a whole number (as restoreTally). */
function readThread(text: string | null): string | null {
  const t = object(parse(text));
  if (!t) return null;
  const sizes = ["5", "7", "9", "11"];
  if (Object.keys(t).length !== sizes.length) return null;
  let solved = 0;
  for (const size of sizes) {
    if (!Object.prototype.hasOwnProperty.call(t, size)) return null;
    const v = t[size];
    if (!whole(v)) return null;
    solved += v;
  }
  return solvedLine(solved, 0, "");
}

/** Twins: `{"12"|"20"|"30": fewest turns}`; values below size/2 are skipped (as restoreBest). Shows the largest size. */
function readTwins(text: string | null): string | null {
  const b = object(parse(text));
  if (!b) return null;
  for (const size of [30, 20, 12]) {
    const v = b[String(size)];
    if (typeof v === "number" && Number.isSafeInteger(v) && v >= size / 2) return `Best: ${num(v)} turns (${size} cards)`;
  }
  return null;
}

/** Twofold: the best score as plain digits (the game writes String(best)). */
function readTwofold(text: string | null): string | null {
  if (typeof text !== "string" || !/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n > 0 ? `Best score: ${num(n)}` : null;
}

/** The farm saves a game and settings only, no result. */
function readNothing(): null {
  return null;
}

/** The readers, keyed by the game's folder name (the id a hub card carries in data-best). */
export const BEST: Readonly<Record<string, BestSource>> = {
  balance: { key: "gamehub.balance.tally.v1", read: readTally },
  cube: { key: "gamehub.cube.progress.v1", read: readCube },
  decant: { key: "gamehub.decant.tally.v1", read: readTally },
  dusk: { key: "gamehub.dusk.records.v1", read: readDusk },
  etch: { key: "gamehub.etch.records.v1", read: readEtch },
  farm: { key: null, read: readNothing },
  glimmer: { key: "gamehub.glimmer.scores.v1", read: readGlimmer },
  ladder: { key: "gamehub.ladder.record.v1", read: readLadder },
  plumb: { key: "gamehub.plumb.records.v1", read: readPlumb },
  solitaire: { key: "gamehub.solitaire.prefs.v1", read: readSolitaire },
  sudoku: { key: "gamehub.sudoku.tally.v1", read: readTally },
  thread: { key: "gamehub.thread.tally.v1", read: readThread },
  twins: { key: "gamehub.twins.best.v1", read: readTwins },
  twofold: { key: "gamehub.twofold.best.v1", read: readTwofold },
};

/**
 * Built-in sample texts, one per game that keeps a result, for pictures of the hub
 * (`?sample`). Each gives its reader its longest plausible line. Never written anywhere.
 */
export const SAMPLES: Readonly<Record<string, string>> = {
  balance: '{"solved":12345,"unaided":9876}',
  cube: JSON.stringify(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [String(i + 1), { rolls: 12, aided: false }]))),
  decant: '{"solved":12345,"unaided":9876}',
  dusk: '{"4":{"solved":4321,"atPar":3210,"fewest":5},"5":{"solved":4321,"atPar":3210,"fewest":8},"6":{"solved":4321,"atPar":3210,"fewest":11}}',
  etch: '{"sizes":{"5":{"solved":4321,"unaided":3210},"10":{"solved":4321,"unaided":3210},"15":{"solved":4321,"unaided":3210}},"drawn":[]}',
  glimmer: '[{"score":1842500,"level":12,"seconds":1830,"moves":238,"day":"2026-12-01"}]',
  ladder: '{"solved":12345,"atBest":9876,"queue":[]}',
  plumb: '{"5":{"solved":4321,"unaided":3210,"best":12},"7":{"solved":4321,"unaided":3210,"best":30},"9":{"solved":4321,"unaided":3210,"best":60}}',
  solitaire: '{"back":"teal","won":12345}',
  sudoku: '{"solved":12345,"unaided":9876}',
  thread: '{"5":3210,"7":3210,"9":3210,"11":3210}',
  twins: '{"30":123}',
  twofold: "1234567",
};

/** The line for one card, or null when the id has no reader or there is nothing to show. */
export function bestLine(id: string, text: string | null): string | null {
  if (!Object.prototype.hasOwnProperty.call(BEST, id)) return null;
  return BEST[id]!.read(text);
}

/** The localStorage key each id reads; games that save no result (the farm) are left out. */
export function bestKeys(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, source] of Object.entries(BEST)) if (source.key !== null) out[id] = source.key;
  return out;
}
