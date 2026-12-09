import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function readRepoFile(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

const html = readRepoFile("index.html");
const css = readRepoFile("src/hub.css");

const cards = [...html.matchAll(/<a class="game"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => match[1] ?? "");

test("the hub has exactly one <h1>, and it says Game Hub", () => {
  const h1s = [...html.matchAll(/<h1[\s>][\s\S]*?<\/h1>/g)].map((match) => match[0]);
  assert.equal(h1s.length, 1, "index.html should have exactly one <h1>");
  assert.equal(h1s[0], "<h1>Game Hub</h1>");
});

test("every card has exactly one <h2> holding the game's name, and no <strong>", () => {
  assert.equal(cards.length, 14, "expected fourteen game cards");
  for (const inner of cards) {
    const h2s = [...inner.matchAll(/<h2>([\s\S]*?)<\/h2>/g)].map((match) => (match[1] ?? "").trim());
    assert.equal(h2s.length, 1, `a card should hold one <h2>, found ${h2s.length}`);
    assert.ok((h2s[0] ?? "") !== "", "a card's <h2> is empty");
    assert.ok(!/<strong/.test(inner), `card "${h2s[0]}" still has a <strong>`);
  }
});

test("the card headings are the fourteen game names, nothing more", () => {
  const names = cards.map((inner) => (/<h2>([\s\S]*?)<\/h2>/.exec(inner)?.[1] ?? "").trim());
  assert.deepEqual(names, [
    "Balance",
    "Cube Paint",
    "Decant",
    "Dusk",
    "Etch",
    "Glimmer",
    "Mossbank Farm",
    "Plumb",
    "Solitaire",
    "Sudoku",
    "Thread",
    "Twins",
    "Twofold",
    "Word Ladder",
  ]);
});

test("hub.css styles the card headings as the names looked before", () => {
  const rule = /\.about h2\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.ok(rule !== "", "hub.css has no .about h2 rule");
  assert.match(rule, /font-size:\s*18px/);
  assert.match(rule, /font-weight:\s*700/);
  assert.match(rule, /margin:\s*0/);
  assert.ok(!/\.about strong/.test(css), "hub.css still has an .about strong rule");
});
