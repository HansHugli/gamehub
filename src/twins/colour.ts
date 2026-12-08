// Colour maths for checking the Twins palette in tests: sRGB, WCAG contrast,
// CIELAB (D65), LCh hue, CIEDE2000 and a colour-vision simulation.
// Pure functions only; nothing here draws on screen.

/** sRGB or linear RGB, each channel 0 to 1. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** CIELAB, D65 white. */
export interface Lab {
  L: number;
  a: number;
  b: number;
}

/** "#rrggbb" (either case) to sRGB 0 to 1. Anything else throws. */
export function parseHex(hex: string): Rgb {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`not a #rrggbb colour: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

/**
 * The sRGB transfer to linear light (IEC 61966-2-1). WCAG 2.x writes the
 * threshold as 0.03928; for 8-bit values both give the same result.
 */
export function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearRgb(hex: string): Rgb {
  const s = parseHex(hex);
  return { r: toLinear(s.r), g: toLinear(s.g), b: toLinear(s.b) };
}

/** WCAG 2.x relative luminance. */
export function relativeLuminance(hex: string): number {
  const l = linearRgb(hex);
  return 0.2126 * l.r + 0.7152 * l.g + 0.0722 * l.b;
}

/** WCAG 2.x contrast ratio, 1 to 21; the order of the two does not matter. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

// Linear sRGB to XYZ, D65 (IEC 61966-2-1, as given by Lindbloom).
const M = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
] as const;

// The white point is the matrix's row sums, so #ffffff comes out exactly neutral.
const WHITE = {
  x: M[0][0] + M[0][1] + M[0][2],
  y: M[1][0] + M[1][1] + M[1][2],
  z: M[2][0] + M[2][1] + M[2][2],
};

const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;

function labF(t: number): number {
  return t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116;
}

/** Linear sRGB (0 to 1) to CIELAB, D65. */
export function linearToLab(rgb: Rgb): Lab {
  const x = M[0][0] * rgb.r + M[0][1] * rgb.g + M[0][2] * rgb.b;
  const y = M[1][0] * rgb.r + M[1][1] * rgb.g + M[1][2] * rgb.b;
  const z = M[2][0] * rgb.r + M[2][1] * rgb.g + M[2][2] * rgb.b;
  const fx = labF(x / WHITE.x);
  const fy = labF(y / WHITE.y);
  const fz = labF(z / WHITE.z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function hexToLab(hex: string): Lab {
  return linearToLab(linearRgb(hex));
}

/** LCh chroma. */
export function chroma(lab: Lab): number {
  return Math.hypot(lab.a, lab.b);
}

/** LCh hue angle in degrees, 0 up to 360 (never negative). */
export function hueAngle(lab: Lab): number {
  const h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  return h < 0 ? h + 360 : h;
}

function rad(d: number): number {
  return (d * Math.PI) / 180;
}

/** CIEDE2000 colour difference (Sharma, Wu and Dalal 2005), kL = kC = kH = 1. */
export function deltaE2000(lab1: Lab, lab2: Lab): number {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const h1p = hPrime(a1p, b1);
  const h2p = hPrime(a2p, b2);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp: number;
  if (C1p * C2p === 0) hbarp = h1p + h2p;
  else if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
  else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
  else hbarp = (h1p + h2p - 360) / 2;

  const T =
    1 -
    0.17 * Math.cos(rad(hbarp - 30)) +
    0.24 * Math.cos(rad(2 * hbarp)) +
    0.32 * Math.cos(rad(3 * hbarp + 6)) -
    0.2 * Math.cos(rad(4 * hbarp - 63));
  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + Math.pow(25, 7)));
  const Lm = Math.pow(Lbarp - 50, 2);
  const SL = 1 + (0.015 * Lm) / Math.sqrt(20 + Lm);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(rad(2 * dTheta)) * RC;

  const l = dLp / SL;
  const c = dCp / SC;
  const h = dHp / SH;
  return Math.sqrt(l * l + c * c + h * h + RT * c * h);
}

function hPrime(ap: number, b: number): number {
  if (ap === 0 && b === 0) return 0;
  const h = (Math.atan2(b, ap) * 180) / Math.PI;
  return h < 0 ? h + 360 : h;
}

export type Deficiency = "deuteranopia" | "protanopia";

// Machado, Oliveira and Fernandes (2009), severity 1.0, on linear RGB.
const SIM: Record<Deficiency, readonly (readonly [number, number, number])[]> = {
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** How a colour looks with the given deficiency, as linear RGB clamped to 0 to 1. */
export function simulate(hex: string, kind: Deficiency): Rgb {
  const l = linearRgb(hex);
  const m = SIM[kind];
  const row = (i: number): number => {
    const r = m[i];
    if (!r) throw new Error("bad matrix");
    return clamp01(r[0] * l.r + r[1] * l.g + r[2] * l.b);
  };
  return { r: row(0), g: row(1), b: row(2) };
}
