import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

/** A game card on the hub: the name it shows and the folder it links. */
interface Card {
  name: string;
  href: string;
  folder: string;
}

function readRepoFile(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

function unescapeHtml(text: string): string {
  return text.replace(/&amp;/g, "&");
}

function hubCards(html: string): Card[] {
  const cards: Card[] = [];
  for (const match of html.matchAll(/<a class="game" href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const href = match[1] ?? "";
    const inner = match[2] ?? "";
    const name = unescapeHtml((/<strong>([\s\S]*?)<\/strong>/.exec(inner)?.[1] ?? "").trim());
    const folder = /^\.\/([a-z0-9-]+)\/$/.exec(href)?.[1] ?? "";
    assert.ok(name !== "", `card linking "${href}" shows no name in a <strong>`);
    assert.ok(folder !== "", `card "${name}" links "${href}", which is not of the form ./<folder>/`);
    cards.push({ name, href, folder });
  }
  return cards;
}

function viteFolders(config: string): Set<string> {
  const folders = new Set<string>();
  for (const match of config.matchAll(/here\("\.\/([^"]+)\/index\.html"\)/g)) {
    const folder = match[1];
    if (folder !== undefined) folders.add(folder);
  }
  return folders;
}

const cards = hubCards(readRepoFile("index.html"));
const pages = viteFolders(readRepoFile("vite.config.ts"));

test("the hub has game cards and vite.config.ts has game pages", () => {
  assert.ok(cards.length > 0, "found no game cards in index.html");
  assert.ok(pages.size > 0, "found no game pages in vite.config.ts");
});

test("the hub lists its games in alphabetical order by the name on the card", () => {
  for (let i = 1; i < cards.length; i++) {
    const before = cards[i - 1]?.name ?? "";
    const after = cards[i]?.name ?? "";
    assert.ok(
      before.localeCompare(after, "en", { sensitivity: "base" }) < 0,
      `card "${after}" should come before card "${before}" (or the two share a name)`,
    );
  }
});

test("every card links a folder that holds an index.html", () => {
  for (const card of cards) {
    assert.ok(
      existsSync(new URL(`../${card.folder}/index.html`, import.meta.url)),
      `card "${card.name}" links ${card.href}, which has no index.html`,
    );
  }
});

test("every game folder linked from the hub is a page in vite.config.ts", () => {
  for (const card of cards) {
    assert.ok(pages.has(card.folder), `card "${card.name}" links ${card.href}, which is not an input in vite.config.ts`);
  }
});
