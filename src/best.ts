// Each game's best saved result as one short line for its hub card.
// No screen code here and nothing runs at load: every reader is a pure function
// from the text a game stored (or null) to a line, or to null when there is
// nothing worth showing (never played, all zeros, or data the game itself would refuse).
// The checks are copied from each game's own read function rather than imported,
// so the hub does not load the games' puzzles, word lists or three.js.
import { PAIRS } from "./ladder/puzzles.ts";

export type Reader = (text: string | null) => string | null;
export interface BestSource {
  /** The localStorage key the game writes. */
  key: string;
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
/** "Solved: 12, 9 unaided", leaving out the second part when it is 0, and null when nothing is solved. */
function solvedLine(solved: number, other: number, word: string): string | null {
  if (solved <= 0) return null;
  return other > 0 ? `Solved: ${num(solved)}, ${num(other)} ${word}` : `Solved: ${num(solved)}`;
}

/** Balance, Decant: `{solved, unaided}`, both whole numbers (as their readTally). */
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

/** The readers, keyed by the game's folder name (the id a hub card carries in data-best). */
export const BEST: Readonly<Record<string, BestSource>> = {
  balance: { key: "gamehub.balance.tally.v1", read: readTally },
  cube: { key: "gamehub.cube.progress.v1", read: readCube },
  decant: { key: "gamehub.decant.tally.v1", read: readTally },
  dusk: { key: "gamehub.dusk.records.v1", read: readDusk },
  etch: { key: "gamehub.etch.records.v1", read: readEtch },
  glimmer: { key: "gamehub.glimmer.scores.v1", read: readGlimmer },
  ladder: { key: "gamehub.ladder.record.v1", read: readLadder },
};
