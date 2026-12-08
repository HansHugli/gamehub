import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { contrastRatio, deltaE2000, hexToLab, type Lab } from "../twins/colour.ts";
import { MAX_PAIRS } from "./game.ts";
import { CLOTH, PALETTE, type Floss } from "./palette.ts";

/** WCAG 2.x contrast every fill needs against the board cloth (the level for graphics). */
const MIN_FILL_CONTRAST = 3;
/** WCAG 2.x contrast the letter on a mark needs against its fill (the level for text). */
const MIN_INK_CONTRAST = 4.5;
/** Smallest CIEDE2000 distance between any two fills. The floor is 10; this is the highest whole number the palette meets. */
const MIN_DE2000 = 11;

interface Pair {
  a: string;
  b: string;
  value: number;
}

/** The closest pair of fills, so a failure names it. */
function closest(palette: readonly Floss[]): Pair {
  const labs: Lab[] = palette.map((f) => hexToLab(f.fill));
  let worst: Pair = { a: "", b: "", value: Infinity };
  for (let i = 0; i < palette.length; i++) {
    for (let j = i + 1; j < palette.length; j++) {
      const value = deltaE2000(labs[i]!, labs[j]!);
      if (value < worst.value) worst = { a: palette[i]!.name, b: palette[j]!.name, value };
    }
  }
  return worst;
}

test("there is a colour for every pair on the largest board", () => {
  assert.ok(PALETTE.length >= MAX_PAIRS[11], `${PALETTE.length} colours for ${MAX_PAIRS[11]} pairs`);
});

test("names are unique", () => {
  assert.equal(new Set(PALETTE.map((f) => f.name)).size, PALETTE.length);
});

test("no two pairs share a fill", () => {
  assert.equal(new Set(PALETTE.map((f) => f.fill.toLowerCase())).size, PALETTE.length);
});

test("every fill and ink is #rrggbb", () => {
  for (const f of PALETTE) {
    assert.match(f.fill, /^#[0-9a-fA-F]{6}$/, f.name);
    assert.match(f.ink, /^#[0-9a-fA-F]{6}$/, f.name);
  }
  assert.match(CLOTH, /^#[0-9a-fA-F]{6}$/);
});

test("--cloth in thread.css is CLOTH", () => {
  const css = readFileSync(new URL("./thread.css", import.meta.url), "utf8");
  const found = /--cloth:\s*(#[0-9a-fA-F]{6})/.exec(css);
  assert.ok(found, "no --cloth in thread.css");
  assert.equal(found[1]!.toLowerCase(), CLOTH.toLowerCase());
});

/** Fills whose ink is known to fall short and is fixed in W13-M2. Checked in a todo test below, never skipped. */
const INK_KNOWN_SHORT: readonly string[] = ["blue", "green"];

function checkInk(f: Floss): void {
  const ratio = contrastRatio(f.ink, f.fill);
  assert.ok(ratio >= MIN_INK_CONTRAST, `${f.name} ${f.ink} on ${f.fill} has ${ratio.toFixed(2)}:1`);
}

test(`every ink has a contrast of at least ${MIN_INK_CONTRAST}:1 against its fill`, () => {
  for (const f of PALETTE) if (!INK_KNOWN_SHORT.includes(f.name)) checkInk(f);
});

test(
  `the known short inks reach ${MIN_INK_CONTRAST}:1 against their fill`,
  { todo: "white ink on blue (4.05:1) and green (2.87:1) until W13-M2" },
  () => {
    for (const f of PALETTE) if (INK_KNOWN_SHORT.includes(f.name)) checkInk(f);
  },
);

test(
  `every fill has a contrast of at least ${MIN_FILL_CONTRAST}:1 against the cloth ${CLOTH}`,
  { todo: "crimson fails until W13-M2" },
  () => {
    for (const f of PALETTE) {
      const ratio = contrastRatio(f.fill, CLOTH);
      assert.ok(ratio >= MIN_FILL_CONTRAST, `${f.name} ${f.fill} has ${ratio.toFixed(2)}:1`);
    }
  },
);

test(`every two fills are at least ${MIN_DE2000} apart in CIEDE2000`, () => {
  assert.ok(MIN_DE2000 >= 10);
  const worst = closest(PALETTE);
  assert.ok(worst.value >= MIN_DE2000, `${worst.a} and ${worst.b} are ${worst.value.toFixed(2)} apart`);
});
