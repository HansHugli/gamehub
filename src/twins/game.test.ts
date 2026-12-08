import assert from "node:assert/strict";
import { test } from "node:test";
import { FACES } from "./faces.ts";
import {
  SIZES,
  deal,
  over,
  pairsFound,
  pending,
  record,
  restore,
  restoreBest,
  seeded,
  tap,
  type Game,
  type TapResult,
} from "./game.ts";

function must(r: TapResult | null): TapResult {
  assert.ok(r, "the tap was ignored");
  return r;
}

/** The other card with the same face. */
function twinOf(g: Game, card: number): number {
  return g.faces.findIndex((f, i) => i !== card && f === g.faces[card]);
}

/** A card whose face differs from this one's and is not matched. */
function otherThan(g: Game, card: number): number {
  return g.faces.findIndex((f, i) => i !== card && f !== g.faces[card] && !g.matched[i]);
}

/** A small hand-made game: faces 0,1,2 each twice. */
function small(): Game {
  const g = deal(12, seeded(1));
  return { ...g, faces: [0, 1, 2, 0, 1, 2, 3, 4, 5, 3, 4, 5], matched: Array(12).fill(false) as boolean[], open: [], turns: 0 };
}

test("a deal has the right cards, each face twice, nothing turned", () => {
  for (const size of SIZES) {
    for (const seed of [1, 2, 3]) {
      const g = deal(size, seeded(seed));
      assert.equal(g.size, size);
      assert.equal(g.faces.length, size);
      const count = new Map<number, number>();
      for (const f of g.faces) {
        assert.ok(Number.isInteger(f) && f >= 0 && f < FACES.length);
        count.set(f, (count.get(f) ?? 0) + 1);
      }
      assert.equal(count.size, size / 2);
      for (const c of count.values()) assert.equal(c, 2);
      assert.deepEqual(g.open, []);
      assert.ok(g.matched.every((m) => !m));
      assert.equal(g.matched.length, size);
      assert.equal(g.turns, 0);
      assert.equal(over(g), false);
      assert.equal(pairsFound(g), 0);
    }
  }
});

test("the same seed gives the same deal, other seeds differ", () => {
  for (const size of SIZES) {
    assert.deepEqual(deal(size, seeded(42)), deal(size, seeded(42)));
    assert.notDeepEqual(deal(size, seeded(42)).faces, deal(size, seeded(43)).faces);
  }
});

test("the first tap turns a card", () => {
  const g = small();
  const r = must(tap(g, 0));
  assert.equal(r.outcome, "first");
  assert.equal(r.shown, 0);
  assert.deepEqual(r.hid, []);
  assert.deepEqual(r.game.open, [0]);
  assert.equal(r.game.turns, 0);
  assert.deepEqual(g.open, [], "tap does not change the game it was given");
});

test("taps off the board, on an open card or on a matched card are ignored", () => {
  const g = small();
  for (const bad of [-1, 12, 1.5, Number.NaN]) assert.equal(tap(g, bad), null);
  const one = must(tap(g, 0)).game;
  assert.equal(tap(one, 0), null);
  const done = must(tap(one, 3)).game;
  assert.equal(tap(done, 0), null);
  assert.equal(tap(done, 3), null);
  const opened = must(tap(done, 1)).game;
  assert.equal(tap(opened, 3), null, "a matched card with one card open");
});

test("a match stays face up and counts one turn", () => {
  const r = must(tap(must(tap(small(), 0)).game, 3));
  assert.equal(r.outcome, "match");
  assert.equal(r.shown, 3);
  assert.equal(r.game.matched[0], true);
  assert.equal(r.game.matched[3], true);
  assert.deepEqual(r.game.open, []);
  assert.equal(r.game.turns, 1);
  assert.equal(pairsFound(r.game), 1);
  assert.equal(pending(r.game), false);
});

test("a mismatch is pending until the next tap", () => {
  const r = must(tap(must(tap(small(), 0)).game, 1));
  assert.equal(r.outcome, "miss");
  assert.equal(pending(r.game), true);
  assert.deepEqual(r.game.open, [0, 1]);
  assert.equal(r.game.turns, 1);
  assert.ok(r.game.matched.every((m) => !m));
});

test("the next tap on a third card turns the pair back and turns the third", () => {
  const miss = must(tap(must(tap(small(), 0)).game, 1)).game;
  const r = must(tap(miss, 2));
  assert.deepEqual(r.hid, [0, 1]);
  assert.equal(r.shown, 2);
  assert.equal(r.outcome, "first");
  assert.deepEqual(r.game.open, [2]);
  assert.equal(pending(r.game), false);
  assert.equal(r.game.turns, 1);
});

test("a tap on one of the mismatched cards turns both back, then that one", () => {
  const miss = must(tap(must(tap(small(), 0)).game, 1)).game;
  const r = must(tap(miss, 1));
  assert.deepEqual(r.hid, [0, 1]);
  assert.equal(r.shown, 1);
  assert.equal(r.outcome, "first");
  assert.deepEqual(r.game.open, [1]);
});

test("a tap on a matched card while a mismatch is pending only clears it", () => {
  let g = must(tap(must(tap(small(), 0)).game, 3)).game;
  g = must(tap(must(tap(g, 1)).game, 2)).game;
  assert.equal(pending(g), true);
  const r = must(tap(g, 0));
  assert.equal(r.outcome, "cleared");
  assert.deepEqual(r.hid, [1, 2]);
  assert.equal(r.shown, null);
  assert.deepEqual(r.game.open, []);
  assert.equal(r.game.turns, 2);
  assert.equal(tap(r.game, 0), null, "and then a matched card is ignored again");
});

test("turns count pairs turned, not cards", () => {
  let g = small();
  g = must(tap(g, 0)).game;
  assert.equal(g.turns, 0);
  g = must(tap(g, 1)).game;
  assert.equal(g.turns, 1);
  g = must(tap(g, 2)).game;
  assert.equal(g.turns, 1);
  g = must(tap(g, 5)).game;
  assert.equal(g.turns, 2);
  g = must(tap(g, 4)).game;
  g = must(tap(g, 1)).game;
  assert.equal(g.turns, 3);
});

test("the game ends when every pair is found", () => {
  for (const size of SIZES) {
    let g = deal(size, seeded(size));
    for (let pair = 0; pair < size / 2; pair++) {
      assert.equal(over(g), false);
      const a = g.matched.findIndex((m) => !m);
      g = must(tap(g, a)).game;
      g = must(tap(g, twinOf(g, a))).game;
    }
    assert.equal(over(g), true);
    assert.equal(g.turns, size / 2);
    assert.equal(pairsFound(g), size / 2);
    for (let c = 0; c < size; c++) assert.equal(tap(g, c), null);
  }
});

test("a game with misses ends too and counts them", () => {
  let g = deal(12, seeded(9));
  let misses = 0;
  while (!over(g)) {
    const a = g.matched.findIndex((m, i) => !m && !g.open.includes(i));
    g = must(tap(g, a)).game;
    const b = otherThan(g, a);
    if (b >= 0 && misses < 3) {
      g = must(tap(g, b)).game;
      misses++;
      assert.equal(pending(g), true);
      g = must(tap(g, a)).game;
    }
    g = must(tap(g, twinOf(g, a))).game;
  }
  assert.equal(g.turns, 6 + misses);
});

function finished(size: 12 | 20 | 30, extra: number): Game {
  const g = deal(size, seeded(5));
  return { ...g, matched: g.faces.map(() => true), turns: size / 2 + extra };
}

test("the best is kept per size, fewest turns", () => {
  let best = record({}, finished(12, 5));
  assert.deepEqual(best, { "12": 11 });
  best = record(best, finished(12, 8));
  assert.deepEqual(best, { "12": 11 }, "more turns do not raise it");
  best = record(best, finished(12, 2));
  assert.deepEqual(best, { "12": 8 });
  best = record(best, finished(20, 4));
  assert.deepEqual(best, { "12": 8, "20": 14 });
  best = record(best, finished(30, 0));
  assert.deepEqual(best, { "12": 8, "20": 14, "30": 15 });
  const unfinished = deal(12, seeded(1));
  assert.equal(record(best, { ...unfinished, turns: 1 }), best);
});

test("restoreBest keeps valid entries only", () => {
  assert.deepEqual(restoreBest({ "12": 9, "20": 30, "30": 40 }), { "12": 9, "20": 30, "30": 40 });
  assert.deepEqual(restoreBest({ "12": 5, "20": "x", "30": 1.5, "16": 9 }), {});
  assert.deepEqual(restoreBest({ "12": -1, "20": 10 }), { "20": 10 });
  for (const junk of [null, undefined, "x", 3, [1, 2]]) assert.deepEqual(restoreBest(junk), {});
});

function played(): Game {
  let g = deal(20, seeded(11));
  g = must(tap(g, 0)).game;
  g = must(tap(g, twinOf(g, 0))).game;
  const a = g.matched.findIndex((m) => !m);
  g = must(tap(g, a)).game;
  g = must(tap(g, otherThan(g, a))).game;
  assert.equal(pending(g), true);
  return g;
}

test("restore takes back a saved game, pending mismatch included", () => {
  const g = played();
  const back = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(back, g);
  const one = must(tap(g, 0)).game;
  assert.deepEqual(restore(JSON.parse(JSON.stringify(one))), one);
  const fresh = deal(30, seeded(3));
  assert.deepEqual(restore(JSON.parse(JSON.stringify(fresh))), fresh);
});

test("restore refuses bad saved data", () => {
  const g = played();
  const bad: unknown[] = [
    null,
    undefined,
    "a game",
    7,
    [g],
    { ...g, size: 16 },
    { ...g, size: "20" },
    { ...g, faces: g.faces.slice(1) },
    { ...g, faces: "x" },
    { ...g, faces: g.faces.map((f, i) => (i === 0 ? FACES.length : f)) },
    { ...g, faces: g.faces.map((f, i) => (i === 0 ? -1 : f)) },
    { ...g, faces: g.faces.map((f, i) => (i === 0 ? 0.5 : f)) },
    { ...g, faces: g.faces.map((f, i) => (i === twinOf(g, 0) ? g.faces[1] : f)) },
    { ...g, matched: g.matched.slice(1) },
    { ...g, matched: g.matched.map((m) => (m ? 1 : 0)) },
    { ...g, matched: g.matched.map((m, i) => (i === 0 ? false : m)) },
    { ...g, open: [1, 2, 3] },
    { ...g, open: [g.open[0], g.open[0]] },
    { ...g, open: [0] },
    { ...g, open: [99] },
    { ...g, open: ["1"] },
    { ...g, open: "1" },
    { ...g, open: [g.open[0], twinOf(g, g.open[0]!)] },
    { ...g, turns: 1 },
    { ...g, turns: -1 },
    { ...g, turns: 2.5 },
    { ...g, turns: "3" },
    { ...g, turns: Number.MAX_VALUE },
  ];
  for (const [i, b] of bad.entries()) assert.equal(restore(b), null, `case ${i}`);
});
