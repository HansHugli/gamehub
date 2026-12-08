// Twins: the rules, with no screen code. Cards lie face down in pairs; the player turns two
// at a time. A matching pair stays face up. A pair that does not match stays up as a pending
// state until the next tap, which turns it back and then turns the tapped card: no clock.

import { FACES } from "./faces.ts";

export type Rng = () => number;

export const SIZES = [12, 20, 30] as const;
export type Size = (typeof SIZES)[number];

export interface Game {
  size: Size;
  /** The face (index into FACES) of each card. */
  faces: number[];
  /** Cards whose pair has been found. */
  matched: boolean[];
  /** Face-up cards not yet matched: none, one, or two (a pending mismatch). */
  open: number[];
  /** Pairs turned so far. */
  turns: number;
}

export type Outcome = "first" | "match" | "miss" | "cleared";

export interface TapResult {
  game: Game;
  /** Cards turned back by this tap (a pending mismatch cleared). */
  hid: number[];
  /** The card turned face up by this tap, if any. */
  shown: number | null;
  outcome: Outcome;
}

/** Fewest turns per size, keyed by the card count. */
export type Best = Partial<Record<"12" | "20" | "30", number>>;

export function isSize(n: unknown): n is Size {
  return typeof n === "number" && (SIZES as readonly number[]).includes(n);
}

export function seeded(seed: number): Rng {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

function pick(n: number, rng: Rng): number {
  return Math.min(n - 1, Math.max(0, Math.floor(rng() * n)));
}

function shuffleInPlace<T>(list: T[], rng: Rng): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = pick(i + 1, rng);
    const t = list[i]!;
    list[i] = list[j]!;
    list[j] = t;
  }
  return list;
}

/** A new deal: size/2 different faces, each twice, shuffled. */
export function deal(size: Size, rng: Rng = Math.random): Game {
  const chosen = shuffleInPlace(FACES.map((_, i) => i), rng).slice(0, size / 2);
  const faces = shuffleInPlace([...chosen, ...chosen], rng);
  return { size, faces, matched: faces.map(() => false), open: [], turns: 0 };
}

export function pending(game: Game): boolean {
  return game.open.length === 2;
}

export function over(game: Game): boolean {
  return game.matched.every(Boolean);
}

export function pairsFound(game: Game): number {
  return game.matched.filter(Boolean).length / 2;
}

function copy(game: Game): Game {
  return {
    size: game.size,
    faces: [...game.faces],
    matched: [...game.matched],
    open: [...game.open],
    turns: game.turns,
  };
}

/**
 * A tap on a card. Returns null when the tap does nothing: a card off the board, or (with no
 * mismatch pending) a card already face up or matched. With a mismatch pending, the tap first
 * turns both cards back, then turns the tapped card if it is face down.
 */
export function tap(game: Game, card: number): TapResult | null {
  if (!Number.isInteger(card) || card < 0 || card >= game.faces.length) return null;
  const next = copy(game);
  let hid: number[] = [];
  if (pending(next)) {
    hid = next.open;
    next.open = [];
    if (next.matched[card]) return { game: next, hid, shown: null, outcome: "cleared" };
  } else if (next.matched[card] || next.open.includes(card)) {
    return null;
  }
  if (next.open.length === 0) {
    next.open = [card];
    return { game: next, hid, shown: card, outcome: "first" };
  }
  const first = next.open[0]!;
  next.turns += 1;
  if (next.faces[first] === next.faces[card]) {
    next.matched[first] = true;
    next.matched[card] = true;
    next.open = [];
    return { game: next, hid, shown: card, outcome: "match" };
  }
  next.open = [first, card];
  return { game: next, hid, shown: card, outcome: "miss" };
}

/** The record with this game's turns, if it is finished and beats (or sets) the best. */
export function record(best: Best, game: Game): Best {
  if (!over(game)) return best;
  const key = String(game.size) as keyof Best;
  const was = best[key];
  if (was !== undefined && was <= game.turns) return best;
  return { ...best, [key]: game.turns };
}

/** The saved records, keeping only valid entries. */
export function restoreBest(saved: unknown): Best {
  const out: Best = {};
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return out;
  const raw = saved as Record<string, unknown>;
  for (const size of SIZES) {
    const key = String(size) as keyof Best;
    const v = raw[key];
    if (typeof v === "number" && Number.isSafeInteger(v) && v >= size / 2) out[key] = v;
  }
  return out;
}

/** A saved game, or null when it is not a valid game. */
export function restore(saved: unknown): Game | null {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return null;
  const s = saved as Record<string, unknown>;
  const size = s.size;
  if (!isSize(size)) return null;
  const { faces, matched, open, turns } = s;

  if (!Array.isArray(faces) || faces.length !== size) return null;
  const count = new Map<number, number>();
  for (const f of faces) {
    if (typeof f !== "number" || !Number.isInteger(f) || f < 0 || f >= FACES.length) return null;
    count.set(f, (count.get(f) ?? 0) + 1);
  }
  for (const c of count.values()) if (c !== 2) return null;

  if (!Array.isArray(matched) || matched.length !== size) return null;
  if (!matched.every((m) => typeof m === "boolean")) return null;
  for (let i = 0; i < size; i++) {
    for (let j = i + 1; j < size; j++) {
      if (faces[i] === faces[j] && matched[i] !== matched[j]) return null;
    }
  }

  if (!Array.isArray(open) || open.length > 2) return null;
  for (const c of open) {
    if (typeof c !== "number" || !Number.isInteger(c) || c < 0 || c >= size) return null;
    if (matched[c]) return null;
  }
  if (open.length === 2 && (open[0] === open[1] || faces[open[0]] === faces[open[1]])) return null;

  const found = matched.filter(Boolean).length / 2;
  if (typeof turns !== "number" || !Number.isSafeInteger(turns) || turns < 0) return null;
  if (turns < found + (open.length === 2 ? 1 : 0)) return null;

  return {
    size,
    faces: [...(faces as number[])],
    matched: [...(matched as boolean[])],
    open: [...(open as number[])],
    turns,
  };
}
