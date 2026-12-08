import assert from "node:assert/strict";
import { test } from "node:test";
import { FACES, MAX_PAIRS } from "./faces.ts";

test("there are at least 15 faces", () => {
  assert.ok(FACES.length >= 15);
  assert.equal(MAX_PAIRS, FACES.length);
});

test("face ids are unique", () => {
  assert.equal(new Set(FACES.map((f) => f.id)).size, FACES.length);
});

test("no two faces share a shape", () => {
  assert.equal(new Set(FACES.map((f) => f.shape.toLowerCase())).size, FACES.length);
});

test("no two faces share a colour", () => {
  assert.equal(new Set(FACES.map((f) => f.colour.toLowerCase())).size, FACES.length);
});

test("every colour is #rrggbb", () => {
  for (const f of FACES) assert.match(f.colour, /^#[0-9a-fA-F]{6}$/, f.id);
});

test("every face is plain SVG path data, not markup, an image or an emoji", () => {
  for (const f of FACES) {
    assert.ok(f.path.length > 0, f.id);
    assert.match(f.path, /^[MLHVCSQTAZmlhvcsqtaz0-9 .,-]+$/, f.id);
    assert.ok(!f.path.includes("<"), f.id);
    assert.ok(f.name.length > 0, f.id);
  }
});
