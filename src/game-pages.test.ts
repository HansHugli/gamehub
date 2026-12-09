import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

function readRepoFile(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

/** The game folders the hub's cards link, in the order of the cards. */
function hubFolders(html: string): string[] {
  const folders: string[] = [];
  for (const match of html.matchAll(/<a class="game" href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const href = match[1] ?? "";
    const folder = /^\.\/([a-z0-9-]+)\/$/.exec(href)?.[1] ?? "";
    assert.ok(folder !== "", `a card on the hub links "${href}", which is not of the form ./<folder>/`);
    folders.push(folder);
  }
  return folders;
}

const folders = hubFolders(readRepoFile("index.html"));

test("the hub has game cards", () => {
  assert.ok(folders.length > 0, "found no game cards in index.html");
});

for (const folder of folders) {
  const page = `${folder}/index.html`;
  test(`${page} has a title, a viewport and one link back to the hub`, () => {
    assert.ok(existsSync(new URL(`../${page}`, import.meta.url)), `${page} is missing (linked from the hub)`);
    const html = readRepoFile(page);

    const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    assert.ok(title !== null, `${page} has no <title>`);
    assert.ok((title[1] ?? "").trim() !== "", `${page} has an empty <title>`);

    assert.ok(/<meta\s[^>]*name=["']viewport["'][^>]*>/i.test(html), `${page} has no <meta name="viewport">`);

    const links = html.match(/href=["']\.\.\/["']/g)?.length ?? 0;
    assert.equal(links, 1, `${page} should have exactly one link back to the hub (href="../"), found ${links}`);
  });
}
