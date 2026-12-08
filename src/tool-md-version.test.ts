import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

/** The release's updater for tool.md (scripts/tool-md-version.cjs). */
const updater = createRequire(import.meta.url)("../scripts/tool-md-version.cjs") as {
  readVersion(contents: string): string;
  writeVersion(contents: string, version: string): string;
};

const SAMPLE = [
  "---",
  'title: "Game Hub"',
  'source: "https://example.com/repo"',
  'summary: "Some games."',
  'updated: "2026-12-07"',
  'version: "0.1.7"',
  "---",
  "",
  "# Game Hub",
  "",
  'version: "9.9.9"',
  "",
].join("\n");

test("readVersion gives the front matter's version", () => {
  assert.equal(updater.readVersion(SAMPLE), "0.1.7");
});

test("writeVersion changes only the version line", () => {
  const before = SAMPLE.split("\n");
  const after = updater.writeVersion(SAMPLE, "0.2.0").split("\n");
  assert.equal(after.length, before.length);
  before.forEach((line, i) => {
    if (i === 5) assert.equal(after[i], 'version: "0.2.0"');
    else assert.equal(after[i], line);
  });
});

test("a version line in the body is left alone", () => {
  const out = updater.writeVersion(SAMPLE, "1.0.0");
  assert.ok(out.endsWith('# Game Hub\n\nversion: "9.9.9"\n'));
  assert.equal(updater.readVersion(out), "1.0.0");
});

test("CRLF line endings are kept", () => {
  const crlf = SAMPLE.replace(/\n/g, "\r\n");
  const out = updater.writeVersion(crlf, "0.2.0");
  assert.equal(out, crlf.replace('version: "0.1.7"', 'version: "0.2.0"'));
  assert.equal(updater.readVersion(crlf), "0.1.7");
});

test("a front matter with no version line throws", () => {
  const none = SAMPLE.replace('version: "0.1.7"\n', "");
  assert.throws(() => updater.readVersion(none), /no version line/);
  assert.throws(() => updater.writeVersion(none, "0.2.0"), /no version line/);
});

test("the real tool.md carries package.json's version", () => {
  const tool = readFileSync(new URL("../tool.md", import.meta.url), "utf8");
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  assert.equal(updater.readVersion(tool), pkg.version);
});
