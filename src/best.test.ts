import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BEST } from "./best.ts";
import { PAIRS } from "./ladder/puzzles.ts";

function read(id: string, value: unknown): string | null {
  const source = BEST[id];
  assert.ok(source, `no reader for ${id}`);
  return source.read(typeof value === "string" || value === null ? value : JSON.stringify(value));
}
/** Broken texts that every reader must turn into null without throwing. */
const JUNK = ["", "{not json", "null", "42", '"text"', "true"];

test("the registry holds the seven games, with the keys their pages use", () => {
  assert.deepEqual(Object.keys(BEST).sort(), ["balance", "cube", "decant", "dusk", "etch", "glimmer", "ladder"]);
  for (const [id, source] of Object.entries(BEST)) {
    const main = readFileSync(new URL(`./${id}/main.ts`, import.meta.url), "utf8");
    assert.ok(main.includes(`"${source.key}"`), `${id}/main.ts does not use ${source.key}`);
  }
});

test("every reader gives null for no record and for junk", () => {
  for (const [id, source] of Object.entries(BEST)) {
    assert.equal(source.read(null), null, id);
    for (const text of JUNK) assert.equal(source.read(text), null, `${id}: ${JSON.stringify(text)}`);
  }
});

for (const id of ["balance", "decant"]) {
  test(`${id}: solved and unaided`, () => {
    assert.equal(read(id, { solved: 12, unaided: 9 }), "Solved: 12, 9 unaided");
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
  assert.equal(read("dusk", records), "Solved: 12, 5 at par");
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 0, fewest: null } }), "Solved: 2");
  const zeros = { "4": { solved: 0, atPar: 0, fewest: null }, "5": { solved: 0, atPar: 0, fewest: null }, "6": { solved: 0, atPar: 0, fewest: null } };
  assert.equal(read("dusk", zeros), null);
  assert.equal(read("dusk", []), null);
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 3, fewest: null } }), null);
  assert.equal(read("dusk", { "4": { solved: -2, atPar: 0, fewest: null } }), null);
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 1, fewest: 1.5 } }), null);
  // A valid size next to a broken one counts only the valid one
  assert.equal(read("dusk", { "4": { solved: 2, atPar: 3, fewest: null }, "5": { solved: 7, atPar: 1, fewest: 8 } }), "Solved: 7, 1 at par");
});

test("etch: totals over the sizes", () => {
  const records = {
    sizes: { "5": { solved: 4, unaided: 4 }, "10": { solved: 3, unaided: 2 }, "15": { solved: 1, unaided: 0 } },
    drawn: ["heart"],
  };
  assert.equal(read("etch", records), "Solved: 8, 6 unaided");
  assert.equal(read("etch", { sizes: { "5": { solved: 1, unaided: 0 } }, drawn: [] }), "Solved: 1");
  assert.equal(read("etch", { sizes: { "5": { solved: 0, unaided: 0 }, "10": { solved: 0, unaided: 0 }, "15": { solved: 0, unaided: 0 } }, drawn: ["a"] }), null);
  assert.equal(read("etch", { drawn: [] }), null);
  assert.equal(read("etch", []), null);
  assert.equal(read("etch", { sizes: { "5": { solved: 1, unaided: 2 } } }), null);
  assert.equal(read("etch", { sizes: { "5": { solved: 1.5, unaided: 0 } } }), null);
  assert.equal(read("etch", { sizes: { "5": { solved: 1, unaided: 2 }, "15": { solved: 2, unaided: 1 } } }), "Solved: 2, 1 unaided");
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
  assert.equal(read("ladder", { solved: 12, atBest: 7, queue: [3, 0, 5] }), "Solved: 12, 7 at best");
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
