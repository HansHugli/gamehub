import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BEST, SAMPLES, bestKeys, bestLine } from "./best.ts";
import { PAIRS } from "./ladder/puzzles.ts";
import { restoreTally } from "./thread/game.ts";
import { restoreBest } from "./twins/game.ts";

function read(id: string, value: unknown): string | null {
  const source = BEST[id];
  assert.ok(source, `no reader for ${id}`);
  return source.read(typeof value === "string" || value === null ? value : JSON.stringify(value));
}
/** Broken texts that every reader must turn into null without throwing. */
const JUNK = ["", "{not json", "null", "42", '"text"', "true"];

const IDS = ["balance", "cube", "decant", "dusk", "etch", "farm", "glimmer", "ladder", "plumb", "solitaire", "sudoku", "thread", "twins", "twofold"];

test("every game that keeps a result has a sample that gives a line; the farm has none", () => {
  for (const id of IDS) {
    if (id === "farm") {
      assert.equal(Object.prototype.hasOwnProperty.call(SAMPLES, id), false);
      assert.equal(bestLine(id, null), null);
      continue;
    }
    const line = bestLine(id, SAMPLES[id] ?? null);
    assert.equal(typeof line, "string", `no sample line for ${id}`);
    assert.ok(line!.length <= 32, `${id} sample line is long: ${line}`);
  }
  assert.deepEqual(Object.keys(SAMPLES).sort(), IDS.filter((id) => id !== "farm"));
});

test("a sample line with two numbers puts the second in brackets", () => {
  const expected: Record<string, string> = {
    balance: "Solved: 12,345 (9,876 unaided)",
    decant: "Solved: 12,345 (9,876 unaided)",
    sudoku: "Solved: 12,345 (9,876 unaided)",
    dusk: "Solved: 12,963 (9,630 at par)",
    etch: "Solved: 12,963 (9,630 unaided)",
    plumb: "Solved: 12,963 (9,630 unaided)",
    ladder: "Solved: 12,345 (9,876 at best)",
  };
  for (const [id, line] of Object.entries(expected)) {
    assert.equal(bestLine(id, SAMPLES[id] ?? null), line);
  }
});

test("each hub card carries the id of its own folder in data-best, with an empty slot", () => {
  const hub = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const cards = [...hub.matchAll(/<a class="game" href="\.\/([a-z]+)\/" data-best="([a-z]+)">/g)];
  assert.equal(cards.length, 14);
  for (const [, folder, id] of cards) {
    assert.equal(id, folder);
    assert.ok(Object.prototype.hasOwnProperty.call(BEST, id!), `${id} has no reader`);
  }
  assert.equal([...hub.matchAll(/<span class="best"><\/span>/g)].length, 14);
  assert.equal(bestLine("nosuchgame", "{}"), null);
});

test("the hub code only reads saved data", () => {
  const hub = readFileSync(new URL("./hub.ts", import.meta.url), "utf8");
  for (const word of ["setItem", "removeItem", ".clear(", "stored.set", "stored.remove"]) {
    assert.equal(hub.includes(word), false, `hub.ts uses ${word}`);
  }
});

test("the registry holds the fourteen games of the hub, with the keys their pages use", () => {
  assert.deepEqual(Object.keys(BEST).sort(), IDS);
  const hub = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const folders = [...hub.matchAll(/href="\.\/([a-z]+)\/"/g)].map((m) => m[1]).sort();
  assert.deepEqual(folders, IDS);
  for (const [id, source] of Object.entries(BEST)) {
    if (source.key === null) continue;
    const main = readFileSync(new URL(`./${id}/main.ts`, import.meta.url), "utf8");
    assert.ok(main.includes(`"${source.key}"`), `${id}/main.ts does not use ${source.key}`);
  }
  assert.equal(BEST.farm!.key, null);
  const keys = bestKeys();
  assert.equal(Object.keys(keys).length, 13);
  assert.ok(!("farm" in keys));
  assert.equal(keys.twofold, "gamehub.twofold.best.v1");
  assert.equal(keys.thread, "gamehub.thread.tally.v1");
});

test("every reader gives null for no record and for junk", () => {
  for (const id of IDS) {
    assert.equal(bestLine(id, null), null, id);
    for (const text of JUNK) {
      if (id === "twofold" && text === "42") continue; // a valid best score for Twofold
      assert.equal(bestLine(id, text), null, `${id}: ${JSON.stringify(text)}`);
    }
  }
});

test("an id with no reader gives null", () => {
  assert.equal(bestLine("nope", "{}"), null);
  assert.equal(bestLine("toString", null), null);
  assert.equal(bestLine("__proto__", "8432"), null);
  assert.equal(bestLine("", "8432"), null);
});

for (const id of ["balance", "decant", "sudoku"]) {
  test(`${id}: solved and unaided`, () => {
    assert.equal(read(id, { solved: 12, unaided: 9 }), "Solved: 12 (9 unaided)");
    assert.equal(read(id, { solved: 1234, unaided: 0 }), "Solved: 1,234");
    assert.equal(read(id, { solved: 0, unaided: 0 }), null);
    assert.equal(read(id, []), null);
    assert.equal(read(id, { solved: -1, unaided: 0 }), null);
    assert.equal(read(id, { solved: 2.5, unaided: 1 }), null);
    assert.equal(read(id, { solved: 3 }), null);
    assert.equal(read(id, { solved: "3", unaided: 1 }), null);
  });
}

test("cube: levels done", () => {
  const progress = { "1": { rolls: 5, aided: false }, "2": { rolls: 9, aided: true }, "7": { rolls: 14, aided: false } };
  assert.equal(read("cube", progress), "Levels done: 3");
  assert.equal(read("cube", {}), null);
  assert.equal(read("cube", []), null);
  // Bad entries are skipped, as the game does
  assert.equal(read("cube", { "0": { rolls: 3 }, "-2": { rolls: 3 }, x: { rolls: 3 }, "3": { rolls: -1 }, "4": { rolls: 2.5 }, "5": null, "6": { rolls: 4 } }), "Levels done: 1");
  assert.equal(read("cube", { "0": { rolls: 3 }, "3": { rolls: "4" } }), null);
});

test("dusk: totals over the sizes", () => {
  const records = {
    "4": { solved: 5, atPar: 3, fewest: 6 },
    "5": { solved: 4, atPar: 2, fewest: 9 },
    "6": { solved: 3, atPar: 0, fewest: null },
  };
  assert.equal(read("dusk", records), "Solved: 12 (5 at par)");
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 0, fewest: null } }), "Solved: 2");
  const zeros = { "4": { solved: 0, atPar: 0, fewest: null }, "5": { solved: 0, atPar: 0, fewest: null }, "6": { solved: 0, atPar: 0, fewest: null } };
  assert.equal(read("dusk", zeros), null);
  assert.equal(read("dusk", []), null);
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 3, fewest: null } }), null);
  assert.equal(read("dusk", { "4": { solved: -2, atPar: 0, fewest: null } }), null);
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 1, fewest: 1.5 } }), null);
  // A valid size next to a broken one counts only the valid one
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 3, fewest: null }, "5": { solved: 7, atPar: 1, fewest: 8 } }), "Solved: 7 (1 at par)");
});

test("etch: totals over the sizes", () => {
  const records = {
    sizes: { "5": { solved: 4, unaided: 4 }, "10": { solved: 3, unaided: 2 }, "15": { solved: 1, unaided: 0 } },
    drawn: ["heart"],
  };
  assert.equal(read("etch", records), "Solved: 8 (6 unaided)");
  assert.equal(read("etch", { sizes: { "5": { solved: 1, unaided: 0 } }, drawn: [] }), "Solved: 1");
  assert.equal(read("etch", { sizes: { "5": { solved: 0, unaided: 0 }, "10": { solved: 0, unaided: 0 }, "15": { solved: 0, unaided: 0 } }, drawn: ["a"] }), null);
  assert.equal(read("etch", { drawn: [] }), null);
  assert.equal(read("etch", []), null);
  assert.equal(read("etch", { sizes: { "5": { solved: 1, unaided: 2 } } }), null);
  assert.equal(read("etch", { sizes: { "5": { solved: 1.5, unaided: 0 } } }), null);
  assert.equal(read("etch", { sizes: { "5": { solved: 1, unaided: 2 }, "15": { solved: 2, unaided: 1 } } }), "Solved: 2 (1 unaided)");
});

test("glimmer: the top score", () => {
  const entry = (score: number, level: number, seconds = 300) => ({ score, level, seconds, moves: 120, day: "2026-12-03" });
  assert.equal(read("glimmer", [entry(8432, 9), entry(5000, 6)]), "Best: 8,432 (level 9)");
  // Unsorted: the highest wins
  assert.equal(read("glimmer", [entry(120, 1), entry(25000, 12), entry(9000, 8)]), "Best: 25,000 (level 12)");
  // Ties go to the faster game
  assert.equal(read("glimmer", [entry(500, 2, 400), entry(500, 3, 200)]), "Best: 500 (level 3)");
  assert.equal(read("glimmer", []), null);
  assert.equal(read("glimmer", [entry(0, 1)]), null);
  assert.equal(read("glimmer", {}), null);
  // Broken entries are skipped
  const broken = [
    null,
    { ...entry(99999, 20), day: "yesterday" },
    { ...entry(88888, 20), moves: -1 },
    { ...entry(77777, 20), score: 1.5 },
    { score: 66666, level: 20, seconds: 1, moves: 1 },
    entry(300, 2),
  ];
  assert.equal(read("glimmer", broken), "Best: 300 (level 2)");
  assert.equal(read("glimmer", broken.slice(0, 5)), null);
});

test("ladder: solved and at best", () => {
  assert.equal(read("ladder", { solved: 12, atBest: 7, queue: [3, 0, 5] }), "Solved: 12 (7 at best)");
  // The queue empties as play goes on; that is still a valid record
  assert.equal(read("ladder", { solved: 40, atBest: 0, queue: [] }), "Solved: 40");
  assert.equal(read("ladder", { solved: 0, atBest: 0, queue: [1, 2] }), null);
  assert.equal(read("ladder", []), null);
  assert.equal(read("ladder", { solved: 3, atBest: 1 }), null);
  assert.equal(read("ladder", { solved: 3, atBest: 1, queue: [PAIRS.length] }), null);
  assert.equal(read("ladder", { solved: 3, atBest: 1, queue: [-1] }), null);
  assert.equal(read("ladder", { solved: 3, atBest: 1, queue: "1,2" }), null);
  assert.equal(read("ladder", { solved: -3, atBest: 1, queue: [] }), null);
  assert.equal(read("ladder", { solved: 3, atBest: 0.5, queue: [] }), null);
});

test("plumb: totals over the sizes", () => {
  const records = {
    "5": { solved: 6, unaided: 5, best: 14 },
    "7": { solved: 4, unaided: 3, best: 30 },
    "9": { solved: 2, unaided: 1, best: null },
  };
  assert.equal(read("plumb", records), "Solved: 12 (9 unaided)");
  assert.equal(read("plumb", { "5": { solved: 1200, unaided: 0, best: null } }), "Solved: 1,200");
  const zeros = { "5": { solved: 0, unaided: 0, best: null }, "7": { solved: 0, unaided: 0, best: null }, "9": { solved: 0, unaided: 0, best: null } };
  assert.equal(read("plumb", zeros), null);
  assert.equal(read("plumb", {}), null);
  assert.equal(read("plumb", []), null);
  // A missing best fails, as it does in the game
  assert.equal(read("plumb", { "5": { solved: 3, unaided: 1 } }), null);
  assert.equal(read("plumb", { "5": { solved: -3, unaided: 1, best: null } }), null);
  assert.equal(read("plumb", { "5": { solved: 3, unaided: 1.5, best: null } }), null);
  assert.equal(read("plumb", { "5": { solved: 3, unaided: 1, best: 2.5 } }), null);
  // A valid size next to a broken one counts only the valid one
  assert.equal(read("plumb", { "5": { solved: 3, unaided: 1 }, "9": { solved: 2, unaided: 2, best: 40 } }), "Solved: 2 (2 unaided)");
});

test("solitaire: wins", () => {
  assert.equal(read("solitaire", { back: "ocean", won: 12 }), "Wins: 12");
  assert.equal(read("solitaire", { back: "ocean", won: 2500 }), "Wins: 2,500");
  // The game rounds down
  assert.equal(read("solitaire", { back: "ocean", won: 3.7 }), "Wins: 3");
  assert.equal(read("solitaire", { back: "ocean", won: 0 }), null);
  assert.equal(read("solitaire", { back: "ocean", won: 0.5 }), null);
  assert.equal(read("solitaire", { back: "ocean", won: -1 }), null);
  assert.equal(read("solitaire", { back: "ocean", won: "5" }), null);
  assert.equal(read("solitaire", { back: "ocean" }), null);
  assert.equal(read("solitaire", [5]), null);
  assert.equal(read("solitaire", '{"won":1e999}'), null);
});

test("thread: solved over the sizes", () => {
  assert.equal(read("thread", { "5": 4, "7": 3, "9": 3, "11": 2 }), "Solved: 12");
  assert.equal(read("thread", { "5": 0, "7": 0, "9": 0, "11": 1500 }), "Solved: 1,500");
  assert.equal(read("thread", { "5": 0, "7": 0, "9": 0, "11": 0 }), null);
  assert.equal(read("thread", { "5": 4, "7": 3, "9": 3 }), null);
  assert.equal(read("thread", { "5": 4, "7": 3, "9": 3, "11": 2, "13": 1 }), null);
  assert.equal(read("thread", { "5": 4, "7": 3, "9": 3, "12": 2 }), null);
  assert.equal(read("thread", { "5": 4, "7": 3.5, "9": 3, "11": 2 }), null);
  assert.equal(read("thread", { "5": 4, "7": -3, "9": 3, "11": 2 }), null);
  assert.equal(read("thread", { "5": "4", "7": 3, "9": 3, "11": 2 }), null);
  assert.equal(read("thread", [4, 3, 3, 2]), null);
});

test("thread: the reader agrees with the game's restoreTally", () => {
  const texts = [
    null,
    ...JUNK,
    "[]",
    "{}",
    JSON.stringify({ "5": 4, "7": 3, "9": 3, "11": 2 }),
    JSON.stringify({ "5": 0, "7": 0, "9": 0, "11": 0 }),
    JSON.stringify({ "5": 0, "7": 1, "9": 0, "11": 0 }),
    JSON.stringify({ "5": 4, "7": 3, "9": 3 }),
    JSON.stringify({ "5": 4, "7": 3, "9": 3, "11": 2, x: 1 }),
    JSON.stringify({ "5": 4, "7": 3, "9": 3, "12": 2 }),
    JSON.stringify({ "5": 4, "7": 1.5, "9": 3, "11": 2 }),
    JSON.stringify({ "5": 4, "7": null, "9": 3, "11": 2 }),
  ];
  for (const text of texts) {
    const tally = restoreTally(text);
    const sum = tally ? Object.values(tally).reduce((a, b) => a + b, 0) : 0;
    assert.equal(read("thread", text) !== null, sum > 0, String(text));
    if (sum > 0) assert.equal(read("thread", text), `Solved: ${sum}`);
  }
});

test("twins: fewest turns at the largest size played", () => {
  assert.equal(read("twins", { "12": 9 }), "Best: 9 turns (12 cards)");
  assert.equal(read("twins", { "12": 9, "20": 14 }), "Best: 14 turns (20 cards)");
  assert.equal(read("twins", { "12": 9, "20": 14, "30": 1234 }), "Best: 1,234 turns (30 cards)");
  assert.equal(read("twins", {}), null);
  assert.equal(read("twins", []), null);
  // Below size/2 cannot be done; the game skips it
  assert.equal(read("twins", { "30": 14 }), null);
  assert.equal(read("twins", { "30": 14, "12": 6 }), "Best: 6 turns (12 cards)");
  assert.equal(read("twins", { "20": 14.5 }), null);
  assert.equal(read("twins", { "20": "14" }), null);
  assert.equal(read("twins", { "20": 14.5, "12": 8 }), "Best: 8 turns (12 cards)");
  assert.equal(read("twins", { "16": 10 }), null);
});

test("twins: the reader agrees with the game's restoreBest", () => {
  const values: unknown[] = [null, [], {}, 42, "x", { "12": 9 }, { "12": 5 }, { "20": 14, "30": 14 }, { "30": 22, "12": 7 }, { "20": "14" }, { "20": 1e20 }, { "16": 10 }];
  for (const value of values) {
    const best = restoreBest(value) as Record<string, number>;
    const largest = ["30", "20", "12"].find((size) => best[size] !== undefined);
    const expected = largest ? `Best: ${best[largest]!.toLocaleString("en-US")} turns (${largest} cards)` : null;
    assert.equal(read("twins", JSON.stringify(value)), expected, JSON.stringify(value));
  }
});

test("twofold: the best score", () => {
  assert.equal(read("twofold", "8432"), "Best score: 8,432");
  assert.equal(read("twofold", "42"), "Best score: 42");
  assert.equal(read("twofold", "1234567"), "Best score: 1,234,567");
  for (const text of ["0", "", "12.5", "0x10", "Infinity", "-3", "abc", " 12", "1e3", "99999999999999999999", null]) {
    assert.equal(read("twofold", text), null, String(text));
  }
});

test("farm: never a line, whatever is saved", () => {
  assert.equal(read("farm", null), null);
  assert.equal(read("farm", { v: 1, day: 12, coins: 4000 }), null);
  assert.equal(read("farm", { game: { v: 1 }, saved: "Spring 3" }), null);
  assert.equal(read("farm", "8432"), null);
  assert.equal(bestLine("farm", '{"solved":12,"unaided":9}'), null);
});
