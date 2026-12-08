import assert from "node:assert/strict";
import { test } from "node:test";
import { chroma, contrastRatio, deltaE2000, hexToLab, hueAngle, linearToLab, simulate, type Deficiency, type Lab } from "./colour.ts";
import { FACES, MAX_PAIRS } from "./faces.ts";

/** The card face, `--ivory` in twins.css (the same in the dark and the light scheme). */
const CARD = "#fbf7ee";
/** WCAG 2.x contrast every face needs against the card (the level for graphics). */
const MIN_CONTRAST = 3;
/** Smallest CIEDE2000 distance between any two faces. The floor is 10; this is the highest whole number the palette meets. */
const MIN_DE2000 = 18;
/** Two faces whose LCh hue angles are closer than this (degrees) count as similar in hue. */
const HUE_MARGIN = 30;
/** Faces similar in hue must differ in L* by at least this much. */
const MIN_DL = 8;
/** Below this chroma a colour is near grey and its hue angle means nothing. */
const MIN_CHROMA_FOR_HUE = 15;
/** Smallest CIEDE2000 distance between any two faces as seen with full deuteranopia or protanopia. */
const MIN_SIM_DE2000 = 7;

interface Pair {
  a: string;
  b: string;
  value: number;
}

/** The closest pair under a distance, so a failure names it. */
function closest(labs: readonly Lab[]): Pair {
  let worst: Pair = { a: "", b: "", value: Infinity };
  for (let i = 0; i < FACES.length; i++) {
    for (let j = i + 1; j < FACES.length; j++) {
      const value = deltaE2000(labs[i]!, labs[j]!);
      if (value < worst.value) worst = { a: FACES[i]!.id, b: FACES[j]!.id, value };
    }
  }
  return worst;
}

function hueGap(a: Lab, b: Lab): number {
  const d = Math.abs(hueAngle(a) - hueAngle(b));
  return Math.min(d, 360 - d);
}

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

test(`every colour has a contrast of at least ${MIN_CONTRAST}:1 against the card ${CARD}`, () => {
  for (const f of FACES) {
    const ratio = contrastRatio(f.colour, CARD);
    assert.ok(ratio >= MIN_CONTRAST, `${f.id} ${f.colour} has ${ratio.toFixed(2)}:1`);
  }
});

test(`every two colours are at least ${MIN_DE2000} apart in CIEDE2000`, () => {
  assert.ok(MIN_DE2000 >= 10);
  const worst = closest(FACES.map((f) => hexToLab(f.colour)));
  assert.ok(worst.value >= MIN_DE2000, `${worst.a} and ${worst.b} are ${worst.value.toFixed(2)} apart`);
});

// With weaker colour vision (and in dim light or on a washed-out screen) neighbouring hues
// run together, and lightness is the cue that survives. So two faces of similar hue must
// also be clearly lighter or darker than each other, or they would be told apart by hue
// alone. Near-grey faces (the charcoal) are left out because their hue angle means nothing;
// the distance tests above and below still cover them.
test(`faces within ${HUE_MARGIN} degrees of hue differ in L* by at least ${MIN_DL}`, () => {
  const labs = FACES.map((f) => hexToLab(f.colour));
  for (let i = 0; i < FACES.length; i++) {
    for (let j = i + 1; j < FACES.length; j++) {
      const a = labs[i]!;
      const b = labs[j]!;
      if (chroma(a) < MIN_CHROMA_FOR_HUE || chroma(b) < MIN_CHROMA_FOR_HUE) continue;
      const gap = hueGap(a, b);
      if (gap >= HUE_MARGIN) continue;
      const dL = Math.abs(a.L - b.L);
      assert.ok(
        dL >= MIN_DL,
        `${FACES[i]!.id} and ${FACES[j]!.id}: hue ${gap.toFixed(1)} degrees apart, L* only ${dL.toFixed(1)} apart`,
      );
    }
  }
});

// Red-green colour blindness at full severity (Machado 2009): every pair must stay apart
// as such a player would see it, not only for normal colour vision.
for (const kind of ["deuteranopia", "protanopia"] as const satisfies readonly Deficiency[]) {
  test(`with ${kind}, every two colours are still at least ${MIN_SIM_DE2000} apart in CIEDE2000`, () => {
    const worst = closest(FACES.map((f) => linearToLab(simulate(f.colour, kind))));
    assert.ok(worst.value >= MIN_SIM_DE2000, `${worst.a} and ${worst.b} are ${worst.value.toFixed(2)} apart`);
  });
}
