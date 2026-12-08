import assert from "node:assert/strict";
import { test } from "node:test";
import {
  contrastRatio,
  deltaE2000,
  hexToLab,
  hueAngle,
  linearToLab,
  parseHex,
  relativeLuminance,
  simulate,
  type Lab,
} from "./colour.ts";

function lab(L: number, a: number, b: number): Lab {
  return { L, a, b };
}

// Pairs from the CIEDE2000 test data of Sharma, Wu and Dalal (2005), table 1.
const SHARMA: [number, Lab, Lab, number][] = [
  [1, lab(50, 2.6772, -79.7751), lab(50, 0, -82.7485), 2.0425],
  [2, lab(50, 3.1571, -77.2803), lab(50, 0, -82.7485), 2.8615],
  [7, lab(50, 0, 0), lab(50, -1, 2), 2.3669],
  [13, lab(50, 2.49, -0.001), lab(50, -2.49, 0.0009), 7.1792],
  [15, lab(50, 2.49, -0.001), lab(50, -2.49, 0.0011), 7.2195],
  [17, lab(50, -0.001, 2.49), lab(50, 0.0009, -2.49), 4.8045],
  [19, lab(50, 2.5, 0), lab(73, 25, -18), 27.1492],
  [22, lab(50, 2.5, 0), lab(50, 3.1736, 0.5854), 1.0],
  [25, lab(60.2574, -34.0099, 36.2677), lab(60.4626, -34.1751, 39.4387), 1.2644],
  [26, lab(63.0109, -31.0961, -5.8663), lab(62.8187, -29.7946, -4.0864), 1.263],
  [34, lab(2.0776, 0.0795, -1.135), lab(0.9033, -0.0636, -0.5514), 0.9082],
];

test("CIEDE2000 matches Sharma's test pairs to 4 decimals, either way round", () => {
  for (const [n, p, q, expected] of SHARMA) {
    const got = deltaE2000(p, q);
    assert.ok(Math.abs(got - expected) < 5e-5, `pair ${n}: got ${got}, expected ${expected}`);
    const back = deltaE2000(q, p);
    assert.ok(Math.abs(back - got) < 1e-9, `pair ${n} is not symmetric`);
  }
});

test("identical colours are 0 apart", () => {
  assert.equal(deltaE2000(lab(40, 20, -30), lab(40, 20, -30)), 0);
  assert.equal(deltaE2000(lab(50, 0, 0), lab(50, 0, 0)), 0);
});

function near(got: number, expected: number, tol: number, what: string): void {
  assert.ok(Math.abs(got - expected) <= tol, `${what}: got ${got}, expected ${expected}`);
}

test("Lab of white, black, red and grey", () => {
  const w = hexToLab("#ffffff");
  near(w.L, 100, 1e-3, "white L");
  near(w.a, 0, 1e-3, "white a");
  near(w.b, 0, 1e-3, "white b");
  const k = hexToLab("#000000");
  assert.deepEqual(k, { L: 0, a: 0, b: 0 });
  const r = hexToLab("#FF0000");
  near(r.L, 53.2408, 0.01, "red L");
  near(r.a, 80.0925, 0.01, "red a");
  near(r.b, 67.2032, 0.01, "red b");
  const g = hexToLab("#808080");
  near(g.a, 0, 1e-3, "grey a");
  near(g.b, 0, 1e-3, "grey b");
});

test("hue angle is in degrees from 0 up to 360", () => {
  near(hueAngle(hexToLab("#ff0000")), 40.0, 0.05, "red hue");
  near(hueAngle(lab(50, 0, 1)), 90, 1e-9, "(0, 1)");
  near(hueAngle(lab(50, 0, -1)), 270, 1e-9, "(0, -1)");
});

test("WCAG luminance and contrast", () => {
  assert.equal(relativeLuminance("#ffffff"), 1);
  assert.equal(relativeLuminance("#000000"), 0);
  near(contrastRatio("#000000", "#ffffff"), 21, 1e-9, "black on white");
  near(contrastRatio("#ffffff", "#000000"), 21, 1e-9, "white on black");
  assert.equal(contrastRatio("#fbf7ee", "#fbf7ee"), 1);
  near(contrastRatio("#767676", "#ffffff"), 4.54, 0.01, "#767676 on white");
});

test("parseHex takes only #rrggbb", () => {
  assert.deepEqual(parseHex("#FF8000"), { r: 1, g: 128 / 255, b: 0 });
  for (const bad of ["#fff", "red", "#12345g", "ff0000", "#ff00000"]) {
    assert.throws(() => parseHex(bad), Error, bad);
  }
});

test("simulation keeps white and greys and pulls red and green together", () => {
  for (const kind of ["deuteranopia", "protanopia"] as const) {
    const w = simulate("#ffffff", kind);
    for (const v of [w.r, w.g, w.b]) near(v, 1, 1e-5, `${kind} white`);
    const g = linearToLab(simulate("#808080", kind));
    near(g.a, 0, 0.05, `${kind} grey a`);
    near(g.b, 0, 0.05, `${kind} grey b`);

    const plain = deltaE2000(hexToLab("#ff0000"), hexToLab("#00ff00"));
    const seen = deltaE2000(
      linearToLab(simulate("#ff0000", kind)),
      linearToLab(simulate("#00ff00", kind)),
    );
    assert.ok(seen < plain / 2, `${kind}: red-green ${seen} is not under half of ${plain}`);
  }
});
