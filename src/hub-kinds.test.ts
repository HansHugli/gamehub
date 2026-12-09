import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/** The kinds of game a hub card may name. */
const KINDS = new Set(["Logic", "Puzzle", "Cards", "Memory", "Words", "Match", "Building"]);

/** The kind each game's card shows, keyed by the folder the card links. */
const EXPECTED: Record<string, string> = {
  balance: "Logic",
  dusk: "Logic",
  etch: "Logic",
  plumb: "Logic",
  sudoku: "Logic",
  thread: "Logic",
  cube: "Puzzle",
  decant: "Puzzle",
  twofold: "Puzzle",
  solitaire: "Cards",
  twins: "Memory",
  ladder: "Words",
  glimmer: "Match",
  farm: "Building",
};

function readRepoFile(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

interface Card {
  folder: string;
  inner: string;
}

function hubCards(html: string): Card[] {
  const cards: Card[] = [];
  for (const match of html.matchAll(/<a class="game" href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const href = match[1] ?? "";
    const folder = /^\.\/([a-z0-9-]+)\/$/.exec(href)?.[1] ?? "";
    cards.push({ folder, inner: match[2] ?? "" });
  }
  return cards;
}

const cards = hubCards(readRepoFile("index.html"));

test("the hub has fourteen game cards", () => {
  assert.equal(cards.length, 14);
});

test("every card shows exactly one kind of game, from the allowed words", () => {
  for (const card of cards) {
    const kinds = [...card.inner.matchAll(/<small class="kind">([\s\S]*?)<\/small>/g)].map((m) => (m[1] ?? "").trim());
    assert.equal(kinds.length, 1, `card "${card.folder}" has ${kinds.length} kinds, not one`);
    const kind = kinds[0] ?? "";
    assert.ok(KINDS.has(kind), `card "${card.folder}" shows kind "${kind}", which is not an allowed word`);
  }
});

test("every card shows the kind decided for its game", () => {
  for (const card of cards) {
    const kind = (/<small class="kind">([\s\S]*?)<\/small>/.exec(card.inner)?.[1] ?? "").trim();
    assert.equal(kind, EXPECTED[card.folder], `card "${card.folder}"`);
  }
  assert.equal(cards.length, Object.keys(EXPECTED).length);
});

test("the kind sits on the name's line, straight after the name", () => {
  for (const card of cards) {
    assert.match(
      card.inner,
      /<span class="about">\s*<([a-z0-9]+)>[^<\r\n]+<\/\1> <small class="kind">[^<\r\n]+<\/small>\r?\n/,
      `card "${card.folder}" does not put the kind straight after the name`,
    );
  }
});

test("the hub's script does not add the kind itself", () => {
  assert.ok(!readRepoFile("src/hub.ts").includes("kind"), "src/hub.ts mentions kind");
});
