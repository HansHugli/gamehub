// Mossbank Farm: the pictures, drawn in code one square pixel at a time. Nothing is loaded.
//
// A tile is 16 by 16 pixels. Trees, people and buildings are taller and stand on the bottom
// of their tile. What changes with the season (grass, trees, roofs under snow) is drawn again
// for each season; crops, items, tools and people are drawn once and kept.

export type Sprite = HTMLCanvasElement;
type Pen = (colour: string, x: number, y: number, w?: number, h?: number) => void;

function sprite(w: number, h: number, draw: (pen: Pen) => void): Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas to draw on");
  draw((colour, x, y, pw = 1, ph = 1) => {
    ctx.fillStyle = colour;
    ctx.fillRect(Math.round(x), Math.round(y), pw, ph);
  });
  return canvas;
}

/** A filled oval, pixel by pixel. */
function blob(pen: Pen, colour: string, cx: number, cy: number, rx: number, ry: number): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) pen(colour, x, y);
    }
  }
}

/** A colour made darker (below 1) or lighter (above 1). */
function shade(hex: string, by: number): string {
  const n = parseInt(hex.slice(1), 16);
  const part = (shift: number): number => {
    const v = (n >> shift) & 255;
    return Math.max(0, Math.min(255, Math.round(by <= 1 ? v * by : v + (255 - v) * (by - 1))));
  };
  return `rgb(${part(16)},${part(8)},${part(0)})`;
}

/** A number from 0 to 1 that is always the same for the same place. */
export function noise(x: number, y: number, salt = 0): number {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(salt + 1, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- the land, by season

interface Tones {
  grass: string;
  grassDark: string;
  grassLight: string;
  leaf: string;
  leafDark: string;
  leafLight: string;
  /** Dots in the crown of a tree: blossom, fruit, or none. */
  fleck: string | null;
  weed: string;
  water: string;
  waterLight: string;
  woods: string;
}

const TONES: readonly Tones[] = [
  { grass: "#74c053", grassDark: "#62ad48", grassLight: "#8fd066", leaf: "#4ba646", leafDark: "#35843b", leafLight: "#6cc05a", fleck: "#f9c4dc", weed: "#3f8f3c", water: "#4a9bd8", waterLight: "#86c4ee", woods: "#3c8a3c" },
  { grass: "#5cab40", grassDark: "#4d9839", grassLight: "#74bd4c", leaf: "#2f8a3a", leafDark: "#226c33", leafLight: "#4ba646", fleck: null, weed: "#2f7a34", water: "#3f90d2", waterLight: "#7dbdea", woods: "#2c7534" },
  { grass: "#b3a94e", grassDark: "#9c9443", grassLight: "#c8bd5e", leaf: "#dd7a2a", leafDark: "#b3561f", leafLight: "#f2a63c", fleck: "#f6d24a", weed: "#a9853c", water: "#4a8fc4", waterLight: "#84b8de", woods: "#8f7a34" },
  { grass: "#e9f0f6", grassDark: "#d3deea", grassLight: "#ffffff", leaf: "#dbe7f0", leafDark: "#7f9aa6", leafLight: "#ffffff", fleck: null, weed: "#9a8f78", water: "#8fc4e6", waterLight: "#c4e2f4", woods: "#c2d2de" },
];

export interface Land {
  grass: Sprite[];
  path: Sprite;
  water: Sprite[];
  woods: Sprite;
  soil: Sprite;
  soilWet: Sprite;
  tree: Sprite;
  sapling: Sprite;
  rock: Sprite;
  weed: Sprite;
  /** The floor of the quarry, the rock wall round it, and its rocks that hold ore, by what they hold. */
  stone: Sprite[];
  cliff: Sprite;
  ore: Readonly<Record<string, Sprite>>;
  /** The farmhouse as it was found, with the kitchen built on, and with the upstairs too. */
  house: Sprite[];
  shop: Sprite;
  cottage1: Sprite;
  cottage2: Sprite;
  /** The hen house and the byre, mended and as they were found. */
  coop: Sprite;
  coopOld: Sprite;
  barn: Sprite;
  barnOld: Sprite;
  bin: Sprite;
  bench: Sprite;
  well: Sprite;
  /** For the edges of paths and ponds. */
  grassDark: string;
  bank: string;
}

function scatter(pen: Pen, colour: string, count: number, salt: number, w = 1, h = 1): void {
  for (let i = 0; i < count; i++) pen(colour, Math.floor(noise(i, salt, 1) * 15), Math.floor(noise(i, salt, 2) * 15), w, h);
}

function drawTree(pen: Pen, t: Tones, snow: boolean): void {
  pen("#5f3f24", 6, 22, 4, 10);
  pen("#7a5230", 7, 22, 2, 10);
  pen("#5f3f24", 5, 30, 6, 2);
  blob(pen, t.leafDark, 8, 13, 8, 10.5);
  blob(pen, t.leaf, 8, 12, 7, 9.5);
  blob(pen, t.leafLight, 6, 8.5, 3.6, 3.6);
  blob(pen, t.leafLight, 10.5, 13, 2.2, 2);
  blob(pen, t.leafDark, 5, 17, 2, 1.6);
  blob(pen, t.leafDark, 11.5, 18.5, 1.8, 1.4);
  if (t.fleck) for (let i = 0; i < 7; i++) pen(t.fleck, 3 + Math.floor(noise(i, 5, 3) * 10), 5 + Math.floor(noise(i, 5, 4) * 14));
  if (snow) {
    blob(pen, "#ffffff", 8, 5.5, 5, 2.6);
    blob(pen, "#ffffff", 4.5, 10, 2, 1.4);
    blob(pen, "#ffffff", 11.5, 9.5, 2, 1.3);
  }
}

function drawRoof(pen: Pen, colour: string, x: number, y: number, w: number, h: number, snow: boolean): void {
  pen(shade(colour, 0.78), x, y, w, h);
  pen(colour, x + 1, y, w - 2, h - 2);
  pen(colour, x + 3, y - 2, w - 6, 2);
  for (let row = y + 4; row < y + h - 3; row += 5) pen(shade(colour, 0.86), x + 1, row, w - 2, 1);
  for (let row = y + 1, i = 0; row < y + h - 3; row += 5, i++) {
    for (let col = x + 4 + (i % 2) * 5; col < x + w - 3; col += 10) pen(shade(colour, 0.86), col, row, 1, 3);
  }
  pen(shade(colour, 1.25), x + 3, y - 2, w - 6, 1);
  if (snow) {
    pen("#ffffff", x + 3, y - 2, w - 6, 4);
    pen("#ffffff", x + 1, y + 2, w - 2, 3);
    for (let col = x + 2; col < x + w - 3; col += 7) pen("#ffffff", col, y + 5, 4, 1 + Math.floor(noise(col, y) * 3));
    pen("#e3edf5", x, y + h - 2, w, 1);
  }
}

function drawWalls(pen: Pen, colour: string, x: number, y: number, w: number, h: number): void {
  pen(colour, x, y, w, h);
  for (let col = x + 7; col < x + w - 2; col += 8) pen(shade(colour, 0.9), col, y, 1, h);
  pen(shade(colour, 0.82), x, y, w, 2);
  pen("#6b5a4a", x, y + h - 3, w, 3);
  pen("#5a4a3c", x, y + h - 1, w, 1);
}

function drawWindow(pen: Pen, x: number, y: number, w: number, h: number): void {
  pen("#6e4326", x, y, w, h);
  pen("#a8dcf0", x + 1, y + 1, w - 2, h - 2);
  pen("#d6f0fa", x + 2, y + 2, 2, 2);
  pen("#6e4326", x + Math.floor(w / 2) - 1, y + 1, 2, h - 2);
  pen("#6e4326", x + 1, y + Math.floor(h / 2), w - 2, 1);
  pen("#c9b48a", x - 1, y + h, w + 2, 2);
}

function drawDoor(pen: Pen, x: number, y: number, w: number, h: number): void {
  pen("#5f3f24", x, y, w, h);
  pen("#8a5a32", x + 2, y + 2, w - 4, h - 2);
  pen("#7a4e2a", x + Math.floor(w / 2), y + 2, 1, h - 2);
  pen("#f2d16b", x + w - 5, y + Math.floor(h / 2), 2, 2);
  pen("#b8b0a0", x - 2, y + h, w + 4, 2);
}

/** The farmhouse, 80 wide: 64 tall, or 88 once it has an upstairs (level 2). Level 1 has the kitchen. */
function drawHouse(pen: Pen, snow: boolean, level: number): void {
  const wall = "#ead9b0";
  const roof = "#b5533c";
  // with an upstairs, the ground floor starts lower down the picture
  const d = level >= 2 ? 24 : 0;
  pen("#8d6a5a", 59, 0, 9, 10);
  pen("#74564a", 59, 0, 9, 2);
  if (level >= 2) {
    drawWalls(pen, wall, 2, 30, 76, 26);
    for (const x of [9, 34, 59]) drawWindow(pen, x, 37, 12, 11);
    // curtains in the bedroom
    pen("#d9534a", 35, 38, 2, 9);
    pen("#d9534a", 43, 38, 2, 9);
  }
  drawWalls(pen, wall, 2, 30 + d, 76, 34);
  drawRoof(pen, roof, 0, 4, 80, 28, snow);
  if (level >= 1) {
    // the stone stack of the kitchen range, up the front of the roof
    pen("#5e646d", 11, 1, 12, 15);
    pen("#9aa1ab", 12, 1, 10, 14);
    pen("#7d8794", 20, 1, 2, 14);
    pen("#5e646d", 10, 0, 14, 3);
    pen("#7d8794", 11, 0, 12, 2);
    pen("#b4bac2", 13, 5, 3, 1);
    pen("#b4bac2", 16, 9, 3, 1);
    pen("#7d8794", 13, 12, 4, 1);
    if (snow) pen("#ffffff", 10, 0, 14, 2);
  }
  drawDoor(pen, 33, 42 + d, 14, 20);
  drawWindow(pen, 57, 38 + d, 14, 12);
  if (level < 1) {
    drawWindow(pen, 9, 38 + d, 14, 12);
    return;
  }
  // the kitchen window, wide and lit, with a box of flowers under it
  pen("#6e4326", 7, 38 + d, 18, 12);
  pen("#f3cf7a", 8, 39 + d, 16, 10);
  pen("#fbe6a8", 9, 40 + d, 4, 2);
  pen("#6e4326", 15, 39 + d, 2, 10);
  pen("#6e4326", 8, 44 + d, 16, 1);
  pen("#c9b48a", 6, 50 + d, 20, 2);
  for (const [x, w] of [[6, 20], [56, 16]] as const) {
    pen("#8a5a32", x, 52 + d, w, 3);
    pen("#6e4a26", x, 54 + d, w, 1);
    for (let i = 0; i * 4 + 3 < w; i++) {
      pen(i % 2 ? "#f06f8f" : "#f6d24a", x + 2 + i * 4, 51 + d, 2, 1);
      pen("#4ba646", x + 4 + i * 4, 51 + d, 1, 1);
    }
  }
  // a porch over the door
  pen("#6e4326", 29, 41 + d, 2, 21);
  pen("#6e4326", 49, 41 + d, 2, 21);
  pen(shade(roof, 0.7), 27, 39 + d, 26, 2);
  pen(roof, 28, 36 + d, 24, 3);
  pen(shade(roof, 1.25), 30, 35 + d, 20, 1);
  if (snow) pen("#ffffff", 28, 35 + d, 24, 2);
}

/** A boulder, as the fields and the quarry have them. */
function drawBoulder(pen: Pen, snow: boolean): void {
  blob(pen, "#5e646d", 8, 10, 6.5, 5);
  blob(pen, "#8d939c", 8, 9, 5.8, 4.3);
  blob(pen, snow ? "#ffffff" : "#b4bac2", 6.5, 7, 3.2, 1.8);
  pen("#5e646d", 9, 10, 3, 1);
  pen("#5e646d", 5, 12, 2, 1);
}
/** Shards of quartz, standing up out of whatever is under them. */
function drawQuartz(pen: Pen): void {
  pen("#b3a6dd", 5, 5, 3, 8);
  pen("#e9e4f7", 5, 4, 2, 8);
  pen("#f7f4ff", 5, 3, 1, 6);
  pen("#9a8cc9", 8, 7, 3, 6);
  pen("#d6cdf2", 8, 6, 2, 6);
  pen("#f7f4ff", 8, 5, 1, 4);
  pen("#9a8cc9", 11, 9, 2, 4);
  pen("#d6cdf2", 11, 8, 1, 4);
  pen("#ffffff", 6, 5);
  pen("#ffffff", 9, 8);
}

function drawCottage(pen: Pen, roof: string, wall: string, snow: boolean): void {
  pen("#8d6a5a", 8, 2, 7, 9);
  drawWalls(pen, wall, 2, 32, 60, 32);
  drawRoof(pen, roof, 0, 6, 64, 28, snow);
  drawDoor(pen, 34, 44, 12, 18);
  drawWindow(pen, 9, 40, 14, 12);
  // a flower box
  pen("#8a5a32", 8, 52, 16, 3);
  for (let i = 0; i < 4; i++) pen(i % 2 ? "#f06f8f" : "#f6d24a", 10 + i * 4, 51, 2, 1);
}

function drawShop(pen: Pen, snow: boolean): void {
  drawWalls(pen, "#e2c79a", 2, 26, 92, 38);
  drawRoof(pen, "#3f8f8a", 0, 4, 96, 24, snow);
  // the sign: a sprout
  pen("#6e4326", 36, 8, 24, 13);
  pen("#f1e4bf", 37, 9, 22, 11);
  pen("#4ba646", 47, 12, 2, 6);
  blob(pen, "#4ba646", 44.5, 12.5, 2.5, 1.6);
  blob(pen, "#6cc05a", 51.5, 13.5, 2.5, 1.6);
  pen("#8a5a32", 43, 18, 10, 1);
  // the counter, open to the square
  pen("#3b2a20", 26, 36, 44, 17);
  pen("#5a4030", 26, 42, 44, 1);
  const goods = ["#e0456b", "#f5d143", "#4ba646", "#f08a24", "#9c2a55", "#7fb8e6"];
  goods.forEach((colour, i) => pen(colour, 28 + i * 3, 39, 2, 3));
  goods.forEach((colour, i) => pen(colour, 53 + i * 3 - (i > 4 ? 3 : 0), 38, 2, 4));
  // the shopkeeper
  pen("#f0c8a0", 44, 40, 8, 7);
  pen("#7a3b2a", 43, 38, 10, 3);
  pen("#7a3b2a", 43, 40, 1, 4);
  pen("#7a3b2a", 52, 40, 1, 4);
  pen("#2a2233", 46, 43);
  pen("#2a2233", 49, 43);
  pen("#4b8f6a", 42, 47, 12, 6);
  pen("#f6efe2", 46, 47, 4, 6);
  pen("#d8b178", 24, 52, 48, 3);
  pen("#a87c45", 25, 55, 46, 6);
  pen("#946a38", 25, 55, 46, 1);
  // the awning
  for (let i = 0; i < 7; i++) {
    const colour = i % 2 ? "#f6efe2" : "#d9534a";
    pen(colour, 20 + i * 8, 27, 8, 7);
    pen(colour, 21 + i * 8, 34, 6, 1);
    pen(shade(colour, 0.85), 20 + i * 8, 33, 8, 1);
  }
  // a crate of greens and a barrel
  pen("#8a5a32", 5, 47, 14, 14);
  pen("#a8733f", 6, 48, 12, 12);
  pen("#8a5a32", 6, 53, 12, 1);
  blob(pen, "#4ba646", 9, 47, 2.5, 2);
  blob(pen, "#e0456b", 14, 47, 2.5, 2);
  pen("#7a5230", 78, 45, 12, 16);
  pen("#a8733f", 79, 45, 10, 16);
  pen("#5f6770", 78, 48, 12, 1);
  pen("#5f6770", 78, 57, 12, 1);
  pen("#c79a5b", 80, 46, 3, 14);
}

/** What years of neglect do to a shed: holes in the roof, boards over the door, ivy up the wall. */
function drawRuin(pen: Pen, w: number, roofY: number, roofH: number, door: readonly [number, number, number, number]): void {
  for (let i = 0; i < 5; i++) {
    const x = 4 + Math.floor(noise(i, w, 31) * (w - 14));
    const y = roofY + 2 + Math.floor(noise(i, w, 32) * (roofH - 8));
    pen("#2b2119", x, y, 4 + Math.floor(noise(i, w, 33) * 4), 3);
    pen("#4a3a2c", x + 1, y, 2, 1);
  }
  const [dx, dy, dw, dh] = door;
  pen("#2b2119", dx, dy, dw, dh);
  for (let i = 0; i < dw; i++) {
    pen("#8a7a5a", dx + i, dy + 2 + Math.floor((i * (dh - 6)) / dw), 1, 2);
    pen("#7a6a4c", dx + dw - 1 - i, dy + 3 + Math.floor((i * (dh - 6)) / dw), 1, 2);
  }
  for (let i = 0; i < 16; i++) {
    const x = 3 + Math.floor(noise(i, w, 34) * 9) + (i % 2 ? w - 16 : 0);
    pen(i % 3 ? "#35843b" : "#4ba646", x, roofY + roofH + 2 + Math.floor(noise(i, w, 35) * (dh + 4)), 2, 2);
  }
}

function drawCoop(pen: Pen, snow: boolean, old: boolean): void {
  drawWalls(pen, old ? "#9a8463" : "#c7955a", 3, 22, 42, 26);
  drawRoof(pen, old ? "#8f8468" : "#d9b24a", 0, 6, 48, 18, snow);
  // a round window and the hens' hatch, with its ramp
  pen("#6e4326", 33, 28, 8, 8);
  pen(old ? "#3b2a20" : "#a8dcf0", 34, 29, 6, 6);
  pen("#6e4326", 36, 29, 2, 6);
  if (old) return drawRuin(pen, 48, 6, 18, [18, 32, 12, 14]);
  pen("#5f3f24", 18, 32, 12, 14);
  pen("#2b2119", 20, 34, 8, 12);
  pen("#8a5a32", 16, 45, 16, 3);
  for (let x = 17; x < 31; x += 3) pen("#6e4a26", x, 45, 1, 3);
  // a nesting box under the window
  pen("#8a5a32", 32, 39, 11, 6);
  pen("#e2c14a", 33, 39, 9, 2);
}

function drawBarn(pen: Pen, snow: boolean, old: boolean): void {
  const red = old ? "#8a6a5c" : "#b5483c";
  const trim = old ? "#b9ad98" : "#f1e4d0";
  drawWalls(pen, red, 2, 24, 60, 32);
  drawRoof(pen, old ? "#6f6a66" : "#7a4a3a", 0, 6, 64, 20, snow);
  pen(trim, 2, 24, 60, 2);
  pen(trim, 2, 24, 2, 29);
  pen(trim, 60, 24, 2, 29);
  // the hay loft
  pen(trim, 27, 10, 10, 9);
  pen("#2b2119", 28, 11, 8, 7);
  if (!old) pen("#e2c14a", 28, 15, 8, 3);
  if (old) return drawRuin(pen, 64, 6, 20, [20, 32, 24, 21]);
  // the great doors, braced
  pen(trim, 19, 31, 26, 22);
  pen(shade(red, 0.82), 21, 33, 22, 20);
  pen(trim, 31, 33, 2, 20);
  for (let i = 0; i < 10; i++) {
    pen(trim, 21 + i, 33 + i * 2, 1, 2);
    pen(trim, 30 - i, 33 + i * 2, 1, 2);
    pen(trim, 33 + i, 33 + i * 2, 1, 2);
    pen(trim, 42 - i, 33 + i * 2, 1, 2);
  }
  pen("#8a5a32", 5, 45, 9, 8);
  pen("#e2c14a", 5, 44, 9, 4);
  pen("#c9a23c", 6, 46, 7, 1);
}

export function landArt(season: number): Land {
  const t = TONES[season] ?? TONES[0]!;
  const snow = season === 3;
  const grass = [0, 1, 2, 3].map((variant) =>
    sprite(16, 16, (pen) => {
      pen(t.grass, 0, 0, 16, 16);
      scatter(pen, t.grassDark, 7, variant * 3 + 1, 1, 2);
      scatter(pen, t.grassLight, 5, variant * 3 + 2, 1, 1);
      if (variant === 3 && season === 0) {
        pen("#ffffff", 4, 9);
        pen("#f6d24a", 11, 4);
        pen("#f9c4dc", 9, 12);
      }
      if (variant === 3 && season === 2) pen("#dd7a2a", 5, 10, 2, 1);
    }),
  );
  const water = [0, 1].map((frame) =>
    sprite(16, 16, (pen) => {
      pen(t.water, 0, 0, 16, 16);
      pen(t.waterLight, 2 + frame * 3, 3, 4, 1);
      pen(t.waterLight, 10 - frame * 2, 8, 4, 1);
      pen(t.waterLight, 4 + frame * 2, 13, 3, 1);
    }),
  );
  return {
    grass,
    water,
    grassDark: t.grassDark,
    bank: snow ? "#b9cbd8" : "#c9b27a",
    path: sprite(16, 16, (pen) => {
      pen(snow ? "#d9cdb8" : "#dcbc7c", 0, 0, 16, 16);
      scatter(pen, snow ? "#c4b8a2" : "#c8a664", 6, 40, 2, 1);
      scatter(pen, snow ? "#efe6d6" : "#ead29a", 5, 41, 1, 1);
    }),
    woods: sprite(16, 16, (pen) => {
      pen(snow ? "#d3deea" : shade(t.woods, 0.82), 0, 0, 16, 16);
      scatter(pen, t.woods, 8, 50, 2, 1);
    }),
    soil: sprite(16, 16, (pen) => {
      pen("#7d5330", 1, 1, 14, 14);
      pen("#9b6b3f", 2, 2, 12, 12);
      for (let y = 4; y < 14; y += 4) pen("#855a33", 2, y, 12, 1);
      pen("#ad7c4c", 3, 2, 3, 1);
      pen("#ad7c4c", 9, 6, 3, 1);
      pen("#ad7c4c", 4, 10, 3, 1);
    }),
    soilWet: sprite(16, 16, (pen) => {
      pen("#4a2f1b", 1, 1, 14, 14);
      pen("#644027", 2, 2, 12, 12);
      for (let y = 4; y < 14; y += 4) pen("#543520", 2, y, 12, 1);
      pen("#7a8fa8", 4, 6, 2, 1);
      pen("#7a8fa8", 10, 10, 2, 1);
    }),
    tree: sprite(16, 32, (pen) => drawTree(pen, t, snow)),
    sapling: sprite(16, 16, (pen) => {
      pen("#7a5230", 7, 9, 2, 6);
      blob(pen, t.leafDark, 8, 6.5, 4, 4);
      blob(pen, t.leaf, 8, 6, 3, 3);
      pen(t.leafLight, 6, 4, 2, 1);
    }),
    rock: sprite(16, 16, (pen) => drawBoulder(pen, snow)),
    stone: [0, 1, 2].map((variant) =>
      sprite(16, 16, (pen) => {
        pen(snow ? "#cfd6dd" : "#a09c93", 0, 0, 16, 16);
        scatter(pen, snow ? "#bac2cb" : "#8c887f", 6, 60 + variant * 3, 2, 1);
        scatter(pen, snow ? "#e8edf2" : "#b5b1a7", 5, 61 + variant * 3, 1, 1);
        scatter(pen, snow ? "#a9b2bc" : "#77736b", 2, 62 + variant * 3, 1, 1);
      }),
    ),
    cliff: sprite(16, 16, (pen) => {
      pen("#6f6b63", 0, 0, 16, 16);
      pen("#847f76", 0, 3, 16, 4);
      pen("#5c5852", 0, 7, 16, 1);
      pen("#5c5852", 2, 12, 11, 1);
      pen("#4d4a45", 5, 8, 1, 4);
      pen("#4d4a45", 11, 13, 1, 3);
      pen("#4d4a45", 13, 4, 1, 3);
      pen("#948f85", 3, 4, 4, 1);
      pen("#948f85", 8, 9, 3, 1);
      // the turf of the land above
      pen(snow ? "#ffffff" : t.grassDark, 0, 0, 16, 3);
      pen(snow ? "#e3edf5" : t.grass, 0, 0, 16, 2);
      for (let x = 1; x < 16; x += 4) pen(snow ? "#ffffff" : t.grassDark, x, 3, 2, 1);
    }),
    ore: {
      copper: sprite(16, 16, (pen) => {
        drawBoulder(pen, snow);
        for (const [x, y, w] of [[4, 9, 2], [9, 7, 3], [7, 11, 2], [12, 10, 1], [5, 12, 1]] as const) {
          pen("#b8642a", x, y, w, 2);
          pen("#f2a65a", x, y, w, 1);
        }
      }),
      iron: sprite(16, 16, (pen) => {
        drawBoulder(pen, snow);
        for (const [x, y, w] of [[4, 8, 3], [10, 8, 2], [6, 11, 3], [11, 11, 2]] as const) {
          pen("#3b3f4a", x, y, w, 2);
          pen("#a85a44", x, y, Math.max(1, w - 1), 1);
        }
      }),
      quartz: sprite(16, 16, (pen) => {
        blob(pen, "#5e646d", 8, 12.5, 6.5, 3);
        blob(pen, "#8d939c", 8, 12, 5.8, 2.4);
        drawQuartz(pen);
      }),
    },
    weed: sprite(16, 16, (pen) => {
      const blades: [number, number, number][] = [[3, 9, 6], [5, 6, 9], [7, 8, 7], [9, 5, 10], [11, 8, 7], [13, 10, 5]];
      for (const [x, y, h] of blades) {
        pen(t.weed, x, y, 1, h);
        pen(shade(t.weed, 1.3), x + (x % 4 === 1 ? 1 : -1), y + 1, 1, 2);
      }
      pen(shade(t.weed, 0.8), 4, 14, 9, 1);
    }),
    house: [0, 1, 2].map((level) => sprite(80, level >= 2 ? 88 : 64, (pen) => drawHouse(pen, snow, level))),
    shop: sprite(96, 64, (pen) => drawShop(pen, snow)),
    cottage1: sprite(64, 64, (pen) => drawCottage(pen, "#5b7aa6", "#e9e0cf", snow)),
    cottage2: sprite(64, 64, (pen) => drawCottage(pen, "#8a5fa0", "#f0e2c4", snow)),
    coop: sprite(48, 48, (pen) => drawCoop(pen, snow, false)),
    coopOld: sprite(48, 48, (pen) => drawCoop(pen, snow, true)),
    barn: sprite(64, 56, (pen) => drawBarn(pen, snow, false)),
    barnOld: sprite(64, 56, (pen) => drawBarn(pen, snow, true)),
    bin: sprite(16, 20, (pen) => {
      pen("#6e4a26", 1, 8, 14, 12);
      pen("#a8733f", 2, 9, 12, 10);
      pen("#8a5a32", 2, 13, 12, 1);
      pen("#8a5a32", 7, 9, 1, 10);
      // the lid, propped open
      pen("#6e4a26", 0, 3, 16, 5);
      pen("#b98549", 1, 4, 14, 3);
      pen("#d4a468", 2, 4, 12, 1);
      pen("#f2d16b", 9, 14, 3, 3);
      pen("#c9a23c", 10, 15, 1, 1);
    }),
    bench: sprite(16, 20, (pen) => {
      pen("#6e4a26", 1, 12, 2, 8);
      pen("#6e4a26", 13, 12, 2, 8);
      pen("#8a5a32", 2, 16, 12, 1);
      pen("#a87c45", 0, 9, 16, 3);
      pen("#d8b178", 0, 8, 16, 2);
      // a hammer and a saw
      pen("#8a5a32", 4, 4, 1, 4);
      pen("#aab4c0", 2, 3, 5, 2);
      pen("#c9d2dc", 9, 5, 6, 3);
      pen("#8a5a32", 8, 5, 2, 3);
      for (let x = 10; x < 15; x += 2) pen("#7d8794", x, 7);
    }),
    well: sprite(16, 26, (pen) => {
      pen("#6e4a26", 2, 5, 2, 14);
      pen("#6e4a26", 12, 5, 2, 14);
      pen("#8a5a32", 3, 8, 10, 1);
      pen("#c9c2a8", 7, 9, 1, 5);
      pen(shade("#b5533c", 0.78), 0, 3, 16, 3);
      pen("#b5533c", 1, 1, 14, 3);
      pen("#b5533c", 3, 0, 10, 1);
      if (snow) pen("#ffffff", 1, 0, 14, 2);
      blob(pen, "#6b717a", 8, 20, 7.5, 5.5);
      blob(pen, "#9aa1ab", 8, 19, 6.8, 4.8);
      blob(pen, "#1f2c44", 8, 17.5, 4.6, 2.2);
      pen("#3f6ea0", 6, 17, 3, 1);
      for (let x = 2; x < 14; x += 4) pen("#7d8794", x, 22, 2, 1);
    }),
  };
}

// ---------------------------------------------------------------- crops

type Form = "root" | "bush" | "tall" | "gourd" | "leaf" | "stalk";

interface Look {
  form: Form;
  leaf: string;
  fruit: string;
  /** The oval of the picked crop in its icon. */
  size: readonly [number, number];
}

const LOOKS: Readonly<Record<string, Look>> = {
  radish: { form: "root", leaf: "#4fae4a", fruit: "#e0456b", size: [4, 4.5] },
  potato: { form: "root", leaf: "#3f9a4a", fruit: "#c9a36a", size: [6, 4.5] },
  strawberry: { form: "bush", leaf: "#3f9a4a", fruit: "#e23b4a", size: [4.5, 4.5] },
  pepper: { form: "bush", leaf: "#3a9150", fruit: "#f2c230", size: [3.6, 5.5] },
  tomato: { form: "bush", leaf: "#3a9150", fruit: "#e5482f", size: [5.5, 5] },
  melon: { form: "gourd", leaf: "#4a9f45", fruit: "#f0c87a", size: [6.5, 5.5] },
  corn: { form: "tall", leaf: "#5aa844", fruit: "#f5d143", size: [3, 6] },
  turnip: { form: "root", leaf: "#4fae4a", fruit: "#c98ae0", size: [5, 4.5] },
  beet: { form: "root", leaf: "#7a9f4a", fruit: "#9c2a55", size: [4.5, 4.5] },
  pumpkin: { form: "gourd", leaf: "#4a9f45", fruit: "#f08a24", size: [6.8, 5.5] },
  leek: { form: "stalk", leaf: "#5fae7a", fruit: "#eef3d8", size: [2, 6] },
  kale: { form: "leaf", leaf: "#2f7f6a", fruit: "#3f9a80", size: [6, 5] },
};
const PLAIN: Look = { form: "bush", leaf: "#4ba646", fruit: "#e0456b", size: [4.5, 4.5] };

function drawFruit(pen: Pen, colour: string, x: number, y: number): void {
  pen(shade(colour, 0.75), x, y, 3, 3);
  pen(colour, x, y, 2, 2);
  pen(shade(colour, 1.5), x, y);
}

/** A crop in the ground: 0 just sown, 1 a sprout, 2 grown but not ripe, 3 ripe. */
function drawCrop(pen: Pen, look: Look, stage: number): void {
  const leaf = look.leaf;
  const dark = shade(leaf, 0.72);
  const light = shade(leaf, 1.35);
  if (stage === 0) {
    pen("#6b4526", 4, 9, 3, 2);
    pen("#6b4526", 9, 6, 3, 2);
    pen("#6b4526", 8, 11, 3, 2);
    pen("#e2cfa0", 5, 9);
    pen("#e2cfa0", 10, 6);
    pen("#e2cfa0", 9, 11);
    return;
  }
  if (stage === 1) {
    pen(dark, 7, 9, 2, 4);
    pen(leaf, 5, 8, 3, 2);
    pen(leaf, 8, 7, 3, 2);
    pen(light, 5, 8);
    pen(light, 10, 7);
    return;
  }
  const ripe = stage === 3;
  switch (look.form) {
    case "tall":
      pen(dark, 7, ripe ? 0 : 4, 2, ripe ? 14 : 10);
      for (let y = ripe ? 3 : 6; y < 12; y += 3) {
        pen(leaf, 3, y + 1, 4, 1);
        pen(leaf, 2, y + 2, 2, 1);
        pen(leaf, 9, y, 4, 1);
        pen(leaf, 12, y + 1, 2, 1);
      }
      pen(light, 7, ripe ? 0 : 4, 1, 3);
      if (ripe) {
        pen(look.fruit, 5, 5, 2, 4);
        pen(look.fruit, 9, 8, 2, 4);
        pen(shade(look.fruit, 1.5), 5, 5);
        pen(shade(look.fruit, 1.5), 9, 8);
        pen("#e9d9a0", 7, 0, 2, 1);
      }
      break;
    case "stalk":
      for (const [x, top] of [[4, 6], [7, 4], [10, 6]] as const) {
        pen(ripe ? look.fruit : leaf, x, top + 4, 2, 9 - top + 1);
        pen(leaf, x, top, 2, 4);
        pen(light, x, top, 1, 2);
        pen(dark, x - 1, top - 1);
        pen(dark, x + 2, top - 1);
      }
      break;
    case "gourd":
      blob(pen, dark, 6, 9, 5, 3.5);
      blob(pen, leaf, 6, 8.5, 4, 2.8);
      pen(light, 4, 7, 2, 1);
      pen(dark, 10, 8, 3, 1);
      if (ripe) {
        blob(pen, shade(look.fruit, 0.75), 10, 10.5, 4.6, 4.2);
        blob(pen, look.fruit, 9.8, 10.2, 4, 3.6);
        pen(shade(look.fruit, 0.82), 8, 8, 1, 5);
        pen(shade(look.fruit, 0.82), 11, 8, 1, 5);
        pen(shade(look.fruit, 1.4), 7, 8, 1, 2);
        pen(dark, 9, 5, 2, 2);
      } else {
        blob(pen, leaf, 10.5, 10, 3, 2.4);
        pen(light, 10, 9, 2, 1);
      }
      break;
    case "leaf":
      blob(pen, dark, 8, 9, 6.2, 5);
      blob(pen, ripe ? look.fruit : leaf, 8, 8.5, 5.2, 4);
      pen(dark, 8, 6, 1, 6);
      pen(dark, 5, 8, 2, 1);
      pen(dark, 10, 9, 2, 1);
      pen(light, 5, 6, 2, 1);
      pen(light, 10, 6, 2, 1);
      if (ripe) for (let x = 3; x < 14; x += 2) pen(light, x, 4 + (x % 4 === 3 ? 1 : 0));
      break;
    case "root":
      blob(pen, dark, 8, 7.5, 5.5, 4);
      blob(pen, leaf, 8, 7, 4.5, 3.2);
      pen(light, 5, 5, 2, 1);
      pen(light, 9, 6, 2, 1);
      pen(dark, 8, 6, 1, 4);
      if (ripe) {
        blob(pen, shade(look.fruit, 0.75), 8, 12.5, 3.2, 2);
        blob(pen, look.fruit, 8, 12, 2.6, 1.6);
        pen(shade(look.fruit, 1.5), 7, 11);
      }
      break;
    case "bush":
      blob(pen, dark, 8, 8.5, 6.2, 5.5);
      blob(pen, leaf, 8, 8, 5.2, 4.5);
      pen(light, 5, 5, 2, 1);
      pen(light, 9, 4, 2, 1);
      pen(dark, 7, 9, 2, 1);
      if (ripe) {
        drawFruit(pen, look.fruit, 3, 8);
        drawFruit(pen, look.fruit, 8, 5);
        drawFruit(pen, look.fruit, 10, 10);
        drawFruit(pen, look.fruit, 6, 11);
      }
      break;
  }
}

const kept = new Map<string, Sprite>();
function keep(key: string, w: number, h: number, draw: (pen: Pen) => void): Sprite {
  let made = kept.get(key);
  if (!made) {
    made = sprite(w, h, draw);
    kept.set(key, made);
  }
  return made;
}

/** A crop standing in the ground, by its stage from 0 (just sown) to 3 (ripe). */
export function cropArt(id: string, stage: number): Sprite {
  return keep(`crop:${id}:${stage}`, 16, 16, (pen) => drawCrop(pen, LOOKS[id] ?? PLAIN, stage));
}

// ---------------------------------------------------------------- items and tools

function drawProduce(pen: Pen, id: string, look: Look): void {
  const [rx, ry] = look.size;
  const fruit = look.fruit;
  const dark = shade(fruit, 0.72);
  const light = shade(fruit, 1.5);
  switch (look.form) {
    case "root":
      if (id === "potato") {
        blob(pen, dark, 8, 9.5, rx + 0.6, ry + 0.6);
        blob(pen, fruit, 8, 9, rx, ry);
        pen(dark, 5, 9);
        pen(dark, 10, 7);
        pen(dark, 9, 11);
        pen(light, 5, 6, 2, 1);
        break;
      }
      pen(look.leaf, 6, 1, 1, 5);
      pen(look.leaf, 8, 0, 1, 6);
      pen(look.leaf, 10, 2, 1, 4);
      pen(shade(look.leaf, 1.35), 5, 1);
      pen(shade(look.leaf, 1.35), 11, 2);
      blob(pen, dark, 8, 10, rx + 0.6, ry + 0.6);
      blob(pen, fruit, 8, 9.6, rx, ry);
      pen(dark, 8, 15);
      pen(light, 6, 7, 2, 1);
      if (id === "turnip") blob(pen, "#f4eef8", 8, 11.5, rx - 0.6, 2.4);
      break;
    case "bush":
      blob(pen, dark, 8, 9.6, rx + 0.6, ry + 0.6);
      blob(pen, fruit, 8, 9.2, rx, ry);
      if (id === "strawberry") {
        pen(fruit, 7, 14, 2, 1);
        pen(dark, 8, 15);
        for (const [x, y] of [[6, 8], [9, 7], [8, 10], [5, 11], [10, 11], [7, 12]] as const) pen("#f9e3a0", x, y);
      }
      pen(light, 6, 6, 2, 1);
      pen(look.leaf, 5, 3, 6, 2);
      pen(look.leaf, 4, 4);
      pen(look.leaf, 11, 4);
      pen(shade(look.leaf, 0.72), 8, 1, 1, 2);
      break;
    case "tall":
      blob(pen, dark, 8, 7.5, rx + 0.6, ry + 0.6);
      blob(pen, fruit, 8, 7, rx, ry);
      for (let y = 2; y < 12; y += 2) for (let x = 6; x < 11; x += 2) pen(dark, x + ((y / 2) % 2), y);
      pen(look.leaf, 4, 9, 2, 5);
      pen(look.leaf, 10, 9, 2, 5);
      pen(look.leaf, 5, 12, 6, 3);
      pen(shade(look.leaf, 0.72), 7, 13, 2, 3);
      pen(shade(look.leaf, 1.35), 4, 9, 1, 3);
      break;
    case "gourd":
      blob(pen, dark, 8, 10, rx + 0.6, ry + 0.6);
      blob(pen, fruit, 8, 9.6, rx, ry);
      blob(pen, shade(fruit, 0.85), 5, 9.6, 0.8, ry - 1);
      blob(pen, shade(fruit, 0.85), 8, 9.6, 0.8, ry - 0.4);
      blob(pen, shade(fruit, 0.85), 11, 9.6, 0.8, ry - 1);
      pen(light, 4, 7, 2, 1);
      pen("#5f7f3a", 7, 2, 2, 3);
      pen("#5f7f3a", 9, 2, 2, 1);
      break;
    case "leaf":
      blob(pen, shade(look.leaf, 0.72), 8, 8.4, rx + 0.8, ry + 0.8);
      blob(pen, fruit, 8, 8, rx, ry);
      for (let x = 2; x < 14; x += 2) pen(shade(fruit, 1.35), x, 3 + (x % 4 === 2 ? 1 : 0));
      pen(shade(look.leaf, 0.72), 8, 5, 1, 8);
      pen(shade(look.leaf, 0.72), 5, 7, 2, 1);
      pen(shade(look.leaf, 0.72), 10, 9, 2, 1);
      pen("#cfe3c0", 7, 13, 3, 3);
      break;
    case "stalk":
      for (let i = 0; i < 10; i++) {
        const colour = i < 4 ? look.leaf : fruit;
        pen(shade(colour, 0.78), 12 - i, 2 + i, 3, 2);
        pen(colour, 12 - i, 2 + i, 2, 2);
      }
      pen(look.leaf, 13, 1, 2, 2);
      pen(look.leaf, 10, 1, 2, 2);
      pen(shade(look.leaf, 1.35), 14, 3, 1, 2);
      pen("#c9b48a", 2, 13, 2, 2);
      break;
  }
}

// ---------------------------------------------------------------- fish and meals

interface Scales {
  body: string;
  belly: string;
  fin: string;
  /** Half its length and half its depth, in pixels. */
  rx: number;
  ry: number;
  stripes?: string;
  spots?: string;
  whiskers?: boolean;
}

/** A fish seen from the side, nose to the left. */
function drawFish(pen: Pen, s: Scales): void {
  const cx = 7;
  const cy = 8.5;
  const tail = Math.round(cx + s.rx) - 1;
  // tail and fins first, so the body lies over their roots
  for (let i = 0; i < 4 && tail + i < 16; i++) pen(s.fin, tail + i, Math.round(cy) - 1 - i, 1, 2 + i * 2);
  pen(shade(s.fin, 0.8), Math.min(15, tail + 3), Math.round(cy) - 1, 1, 2);
  pen(s.fin, cx - 1, Math.floor(cy - s.ry) - 1, Math.max(2, Math.round(s.rx * 0.7)), 2);
  pen(s.fin, cx - 1, Math.ceil(cy + s.ry) - 1, 2, 2);
  blob(pen, shade(s.body, 0.68), cx, cy + 0.3, s.rx + 0.5, s.ry + 0.5);
  blob(pen, s.body, cx, cy, s.rx, s.ry);
  blob(pen, s.belly, cx - 0.3, cy + s.ry * 0.55, s.rx * 0.78, s.ry * 0.45);
  blob(pen, shade(s.body, 1.3), cx - 0.5, cy - s.ry * 0.5, s.rx * 0.6, Math.max(0.6, s.ry * 0.25));
  if (s.stripes) for (let x = cx - 1; x <= cx + s.rx - 2; x += 2) pen(s.stripes, x, Math.round(cy - s.ry + 1), 1, Math.max(1, Math.round(s.ry)));
  if (s.spots) {
    pen(s.spots, cx, cy - 1);
    pen(s.spots, cx + 2, cy);
    pen(s.spots, cx + 3, cy - 1);
    pen(s.spots, cx + 1, cy - 2);
  }
  const nose = Math.round(cx - s.rx);
  pen("#ffffff", nose + 2, Math.round(cy) - 2);
  pen("#1c1c22", nose + 2, Math.round(cy) - 1);
  if (s.whiskers) {
    pen("#2b2119", nose - 1, Math.round(cy) + 1, 2, 1);
    pen("#2b2119", nose - 1, Math.round(cy) + 2);
    pen("#2b2119", nose, Math.round(cy) - 1);
    pen("#2b2119", nose - 1, Math.round(cy) - 2);
  }
}

function drawEel(pen: Pen): void {
  const top = (x: number): number => 8 + Math.round(Math.sin(x * 0.75) * 2.4);
  for (let x = 2; x <= 14; x++) pen("#27402f", x, top(x) - 1, 1, 4);
  for (let x = 2; x <= 14; x++) {
    pen("#4f7a56", x, top(x), 1, 2);
    pen("#d9d48a", x, top(x) + 1);
  }
  blob(pen, "#27402f", 2.5, top(2) + 1, 2.2, 2.2);
  blob(pen, "#4f7a56", 2.5, top(2) + 0.8, 1.6, 1.6);
  pen("#ffffff", 2, top(2));
  pen("#1c1c22", 2, top(2) + 1);
  pen("#4f7a56", 15, top(14), 1, 2);
}

const FISH_ART: Readonly<Record<string, (pen: Pen) => void>> = {
  minnow: (pen) => drawFish(pen, { body: "#9fb4c4", belly: "#e8eef2", fin: "#7d93a4", rx: 4, ry: 1.9 }),
  perch: (pen) => drawFish(pen, { body: "#8aa348", belly: "#e9e3b4", fin: "#e0672a", rx: 5, ry: 3, stripes: "#4d6427" }),
  carp: (pen) => drawFish(pen, { body: "#b98a3a", belly: "#ecd9a0", fin: "#8a5f25", rx: 5.2, ry: 3.6 }),
  trout: (pen) => drawFish(pen, { body: "#7f9a8a", belly: "#f0c9b8", fin: "#5f7a6a", rx: 5.4, ry: 2.6, spots: "#3c2f2f" }),
  char: (pen) => drawFish(pen, { body: "#5f86a8", belly: "#f2a08a", fin: "#e88a70", rx: 5.2, ry: 2.7, spots: "#dfeaf4" }),
  pike: (pen) => drawFish(pen, { body: "#5d7f4a", belly: "#dfe6c0", fin: "#8a6a3a", rx: 6, ry: 2.1, spots: "#c9d68a" }),
  catfish: (pen) => drawFish(pen, { body: "#5a5560", belly: "#c9c2c8", fin: "#3f3b45", rx: 5.2, ry: 3.1, whiskers: true }),
  eel: drawEel,
  tench: (pen) => {
    drawFish(pen, { body: "#f2b632", belly: "#fde9a0", fin: "#e0842a", rx: 5, ry: 3.3 });
    pen("#ffffff", 9, 5);
    pen("#ffffff", 8, 6, 3, 1);
    pen("#ffffff", 9, 7);
  },
};

/** A bowl with something in it, and what floats on top. */
function drawBowl(pen: Pen, bowl: string, food: string, bits: readonly (readonly [string, number, number, number?, number?])[]): void {
  blob(pen, shade(bowl, 0.7), 8, 8.5, 7, 3.2);
  for (let i = 0; i < 5; i++) pen(i === 4 ? shade(bowl, 0.7) : bowl, 2 + i, 9 + i, 12 - i * 2, 1);
  pen(shade(bowl, 0.7), 6, 14, 4, 1);
  for (let i = 0; i < 4; i++) pen(shade(bowl, 1.35), 3 + i, 10 + i, 1, 1);
  blob(pen, shade(bowl, 1.25), 8, 8, 6.4, 2.6);
  blob(pen, shade(food, 0.82), 8, 8.2, 5.4, 2);
  blob(pen, food, 8, 7.8, 5, 1.7);
  for (const [colour, x, y, w = 1, h = 1] of bits) pen(colour, x, y, w, h);
}

/** A plate, for something to lie on. */
function drawPlate(pen: Pen): void {
  blob(pen, "#8d939c", 8, 10.8, 7.4, 4);
  blob(pen, "#dfe5ec", 8, 10.2, 7, 3.7);
  blob(pen, "#f7f9fb", 8, 10, 5.4, 2.6);
}

function steam(pen: Pen, x: number): void {
  pen("rgba(255,255,255,0.75)", x, 1, 1, 2);
  pen("rgba(255,255,255,0.75)", x + 1, 3, 1, 2);
  pen("rgba(255,255,255,0.55)", x + 4, 2, 1, 2);
}

const DISH_ART: Readonly<Record<string, (pen: Pen) => void>> = {
  fried_egg: (pen) => {
    drawPlate(pen);
    blob(pen, "#e6e0d2", 8, 10.3, 4.6, 2.6);
    blob(pen, "#ffffff", 7.8, 9.9, 4.2, 2.2);
    blob(pen, "#d9931f", 8.6, 9.9, 1.9, 1.5);
    blob(pen, "#f6c23a", 8.5, 9.6, 1.5, 1.1);
    pen("#fff3c0", 8, 9);
  },
  grilled_fish: (pen) => {
    drawPlate(pen);
    blob(pen, "#8a5230", 7.5, 10.2, 4.6, 2);
    blob(pen, "#c9853c", 7.5, 9.9, 4.2, 1.6);
    for (let i = 0; i < 3; i++) pen("#c9853c", 11 + i, 9 - i, 1, 2 + i * 2);
    for (let x = 5; x <= 10; x += 2) pen("#5a3219", x, 9, 1, 2);
    pen("#2b2119", 4, 9);
    pen("#6fa83c", 3, 12, 2, 1);
    pen("#f2d04a", 11, 12, 2, 1);
  },
  omelette: (pen) => {
    drawPlate(pen);
    blob(pen, "#c9972a", 8, 10.4, 5, 2.5);
    blob(pen, "#f3d04e", 8, 10, 4.6, 2.1);
    pen("#f7f9fb", 3, 11, 10, 2);
    pen("#dfe5ec", 3, 13, 10, 1);
    pen("#c9972a", 4, 11, 8, 1);
    pen("#fbe68a", 6, 9, 3, 1);
    pen("#5f9a3a", 7, 10);
    pen("#5f9a3a", 10, 9);
  },
  mash: (pen) =>
    drawBowl(pen, "#6f8fb8", "#f3e6b8", [
      ["#fbf3d6", 6, 6, 4, 1],
      ["#fbf3d6", 7, 5, 2, 1],
      ["#f2c832", 8, 6, 2, 2],
      ["#fbe68a", 8, 6],
    ]),
  strawberry_cream: (pen) =>
    drawBowl(pen, "#9ac4dc", "#ffffff", [
      ["#e5484d", 5, 7, 2, 2],
      ["#e5484d", 9, 6, 2, 2],
      ["#c8323a", 7, 8, 2, 1],
      ["#e5484d", 11, 8],
      ["#4f9a3a", 6, 6],
      ["#4f9a3a", 10, 5],
    ]),
  fish_stew: (pen) => {
    drawBowl(pen, "#b9763f", "#c9853c", [
      ["#f4ede0", 5, 7, 3, 1],
      ["#f4ede0", 9, 8, 2, 1],
      ["#e9d27a", 8, 6, 2, 2],
      ["#5f9a3a", 11, 7],
      ["#5f9a3a", 6, 9],
    ]);
    steam(pen, 6);
  },
  tomato_soup: (pen) => {
    drawBowl(pen, "#e6ebf0", "#d8432e", [
      ["#f6c9b8", 6, 7, 3, 1],
      ["#f6c9b8", 8, 8, 3, 1],
      ["#4f9a3a", 9, 6, 2, 1],
    ]);
    steam(pen, 7);
  },
  chowder: (pen) => {
    drawBowl(pen, "#7a9a5a", "#f1e3a8", [
      ["#f2c832", 5, 7, 2, 1],
      ["#f2c832", 9, 6, 2, 1],
      ["#f2c832", 10, 8],
      ["#f4ede0", 7, 8, 2, 1],
      ["#5f9a3a", 8, 7],
    ]);
    steam(pen, 6);
  },
  roast_roots: (pen) => {
    drawPlate(pen);
    blob(pen, "#7a2448", 5.5, 10, 2.2, 1.9);
    blob(pen, "#a03060", 5.4, 9.7, 1.8, 1.5);
    blob(pen, "#d9cdb4", 9.5, 9.3, 2.4, 1.9);
    blob(pen, "#f6eedd", 9.4, 9, 2, 1.5);
    pen("#b06aa0", 9, 8, 2, 1);
    blob(pen, "#8a5a32", 8, 12, 1.5, 1.1);
    pen("#b98a4a", 7, 11);
    pen("#5f9a3a", 12, 11, 2, 1);
  },
  pumpkin_pie: (pen) => {
    drawPlate(pen);
    blob(pen, "#a8733f", 8, 10, 5.6, 3);
    blob(pen, "#d9a45a", 8, 9.6, 5.2, 2.6);
    blob(pen, "#c96a1f", 8, 9.6, 4, 1.9);
    blob(pen, "#e98a2a", 8, 9.3, 3.6, 1.5);
    blob(pen, "#ffffff", 8, 9, 1.3, 0.9);
    pen("#f4ede0", 8, 8);
  },
  leek_soup: (pen) => {
    drawBowl(pen, "#e6ebf0", "#b9d98a", [
      ["#e9f2c8", 5, 7, 2, 1],
      ["#6fa83c", 8, 6, 2, 1],
      ["#6fa83c", 10, 8, 2, 1],
      ["#e9f2c8", 7, 8, 2, 1],
    ]);
    steam(pen, 7);
  },
  rosehip_tea: (pen) => {
    pen("#8d939c", 3, 6, 9, 9);
    pen("#f1f4f7", 4, 6, 7, 8);
    pen("#c9d2dc", 9, 7, 2, 7);
    pen("#8d939c", 12, 8, 2, 1);
    pen("#8d939c", 14, 9, 1, 3);
    pen("#8d939c", 12, 12, 2, 1);
    pen("#b8323a", 4, 6, 7, 2);
    pen("#e0574a", 5, 6, 5, 1);
    pen("#e5484d", 6, 10, 2, 2);
    pen("#4f9a3a", 7, 9);
    steam(pen, 5);
  },
  blackberry_fool: (pen) => {
    drawBowl(pen, "#dfe5ec", "#c9a0dc", [
      ["#f4e9ff", 6, 7, 3, 1],
      ["#f4e9ff", 9, 8, 2, 1],
      ["#3a2350", 5, 8, 2, 1],
      ["#3a2350", 10, 6, 2, 2],
      ["#5a3a8a", 10, 6],
      ["#4f9a3a", 8, 6],
    ]);
  },
  mushroom_omelette: (pen) => {
    drawPlate(pen);
    blob(pen, "#c9972a", 8, 10.4, 5, 2.5);
    blob(pen, "#f3d04e", 8, 10, 4.6, 2.1);
    pen("#8a5a32", 5, 10, 2, 1);
    pen("#c98a5a", 5, 9, 2, 1);
    pen("#8a5a32", 9, 11, 2, 1);
    pen("#c98a5a", 9, 10, 2, 1);
    pen("#8a5a32", 8, 8, 1, 1);
    pen("#6fa83c", 11, 9);
    pen("#6fa83c", 4, 11);
  },
  stuffed_pepper: (pen) => {
    drawPlate(pen);
    for (const [x, dark, light] of [[5.5, "#a3231f", "#e0433a"], [10.5, "#b3801a", "#f2b33a"]] as const) {
      blob(pen, dark, x, 9.8, 2.7, 3);
      blob(pen, light, x - 0.2, 9.5, 2.2, 2.5);
      pen("#f6e3a0", x - 2, 7, 4, 1);
      pen("#c9853c", x - 1, 7, 1, 1);
      pen("#4f9a3a", x, 5, 1, 2);
    }
  },
  melon_ice: (pen) => {
    drawBowl(pen, "#dfe5ec", "#f6a56a", []);
    blob(pen, "#e0844a", 6, 6.4, 2.6, 2.4);
    blob(pen, "#f6a56a", 5.8, 6, 2.2, 2);
    blob(pen, "#e9a074", 10, 5.8, 2.6, 2.4);
    blob(pen, "#fbc59a", 9.8, 5.4, 2.2, 2);
    pen("#fde4cc", 5, 5);
    pen("#fde4cc", 9, 4);
    pen("#4f9a3a", 8, 3, 2, 1);
    pen("#6cc05a", 7, 2, 2, 1);
  },
  beet_soup: (pen) => {
    drawBowl(pen, "#e6ebf0", "#9c2a55", [
      ["#f7e9f0", 6, 7, 3, 1],
      ["#f7e9f0", 8, 8, 2, 1],
      ["#c2507a", 10, 7, 2, 1],
      ["#6fa83c", 5, 8],
    ]);
    steam(pen, 7);
  },
  kale_pie: (pen) => {
    drawPlate(pen);
    blob(pen, "#9c6424", 8, 10.2, 6, 3);
    blob(pen, "#e2a95a", 8, 9.6, 5.5, 2.5);
    blob(pen, "#2f7a34", 8, 9.4, 3.8, 1.5);
    blob(pen, "#4ba646", 7.6, 9.2, 3, 1.1);
    for (let x = 3; x < 14; x += 2) pen("#f0c98a", x, 8 + (x % 4 === 3 ? 0 : 3), 1, 1);
    pen("#e2a95a", 6, 9, 5, 1);
    steam(pen, 6);
  },
  fish_pie: (pen) => {
    drawBowl(pen, "#6f8fb3", "#f1dfa8", [
      ["#c98a3c", 5, 7, 2, 1],
      ["#c98a3c", 9, 8, 2, 1],
      ["#c98a3c", 8, 6, 2, 1],
      ["#fff6d8", 6, 6, 2, 1],
      ["#9aa1ab", 11, 5, 2, 2],
      ["#c9d2dc", 12, 4, 2, 1],
    ]);
    steam(pen, 4);
  },
  harvest_supper: (pen) => {
    drawPlate(pen);
    // pumpkin, an ear of corn, a fried egg and a piece of fish
    blob(pen, "#b3561f", 4.5, 10.5, 2.6, 2.2);
    blob(pen, "#f08a24", 4.4, 10.2, 2.2, 1.8);
    pen("#f6d24a", 7, 7, 5, 2);
    pen("#c9a23c", 8, 8, 1, 1);
    pen("#c9a23c", 10, 8, 1, 1);
    pen("#4f9a3a", 12, 7, 2, 2);
    blob(pen, "#ffffff", 9, 11.4, 2.4, 1.5);
    pen("#f6c23a", 9, 11, 1, 1);
    blob(pen, "#c9853c", 12.5, 10.4, 1.8, 1.2);
    pen("#6fa83c", 6, 12, 2, 1);
    steam(pen, 6);
  },
};

// ---------------------------------------------------------------- the dog and the cat

const DOG = { body: "#b9763f", dark: "#8a5230", white: "#f6eedd" };
const CAT = { body: "#8d939c", dark: "#5e646d", white: "#f4f4f4" };

function drawDogHead(pen: Pen, x: number, y: number, asleep = false): void {
  pen(DOG.body, x, y, 5, 5);
  pen(DOG.dark, x, y, 2, 4);
  pen(DOG.white, x + 3, y + 3, 3, 2);
  pen("#2a2233", x + 5, y + 3);
  if (asleep) pen(DOG.dark, x + 2, y + 2, 2, 1);
  else pen("#2a2233", x + 3, y + 1);
}

/** A puppy facing right. Frame 0 stands, 1 is a step, 2 sits, 3 is curled up asleep. */
function drawDog(pen: Pen, frame: number): void {
  if (frame === 3) {
    blob(pen, DOG.dark, 7.5, 12.8, 6, 3);
    blob(pen, DOG.body, 7.5, 12.3, 5.5, 2.5);
    pen(DOG.white, 4, 11, 3, 2);
    pen(DOG.dark, 1, 13, 3, 1);
    drawDogHead(pen, 9, 9, true);
    return;
  }
  if (frame === 2) {
    pen(DOG.dark, 2, 14, 3, 1);
    pen(DOG.dark, 4, 9, 6, 6);
    pen(DOG.body, 5, 8, 5, 7);
    pen(DOG.white, 8, 10, 2, 4);
    pen(DOG.dark, 4, 14, 4, 2);
    pen(DOG.body, 9, 12, 2, 3);
    pen(DOG.white, 9, 15, 3, 1);
    drawDogHead(pen, 7, 3);
    return;
  }
  const step = frame === 1;
  // the tail wags with the step
  pen(DOG.dark, step ? 1 : 2, step ? 5 : 6, 1, 3);
  pen(DOG.dark, 2, 8, 1, 2);
  pen(DOG.dark, step ? 2 : 3, 12, 2, step ? 3 : 4);
  pen(DOG.dark, step ? 10 : 9, 12, 2, step ? 3 : 4);
  pen(DOG.white, step ? 2 : 3, step ? 14 : 15, 2, 1);
  pen(DOG.white, step ? 10 : 9, step ? 14 : 15, 2, 1);
  pen(DOG.body, 6, 12, 2, 4);
  pen(DOG.dark, 3, 8, 8, 5);
  pen(DOG.body, 3, 8, 8, 4);
  pen(DOG.white, 5, 8, 3, 2);
  pen(DOG.white, 9, 10, 2, 2);
  drawDogHead(pen, 9, 3);
}

function drawCatHead(pen: Pen, x: number, y: number, asleep = false): void {
  pen(CAT.body, x, y + 1, 5, 4);
  pen(CAT.dark, x, y, 1, 2);
  pen(CAT.dark, x + 4, y, 1, 2);
  pen(CAT.dark, x + 2, y + 1, 1, 1);
  pen(CAT.white, x + 3, y + 3, 2, 2);
  pen("#e9a0a8", x + 4, y + 3);
  if (asleep) pen(CAT.dark, x + 2, y + 3, 2, 1);
  else pen("#2f6b35", x + 3, y + 2);
}

/** A kitten facing right, with the same four frames as the puppy. */
function drawCat(pen: Pen, frame: number): void {
  if (frame === 3) {
    blob(pen, CAT.dark, 7.5, 13.2, 5.6, 2.6);
    blob(pen, CAT.body, 7.5, 12.8, 5.1, 2.2);
    pen(CAT.dark, 5, 12, 1, 2);
    pen(CAT.dark, 7, 12, 1, 2);
    pen(CAT.dark, 2, 15, 7, 1);
    drawCatHead(pen, 9, 9, true);
    return;
  }
  if (frame === 2) {
    pen(CAT.dark, 3, 15, 5, 1);
    pen(CAT.dark, 2, 13, 1, 2);
    pen(CAT.dark, 5, 9, 5, 7);
    pen(CAT.body, 6, 8, 4, 8);
    pen(CAT.dark, 6, 10, 2, 1);
    pen(CAT.dark, 6, 12, 2, 1);
    pen(CAT.white, 8, 10, 2, 4);
    pen(CAT.white, 8, 15, 3, 1);
    drawCatHead(pen, 7, 3);
    return;
  }
  const step = frame === 1;
  // the tail held up
  pen(CAT.dark, 2, 5, 1, 5);
  pen(CAT.dark, step ? 1 : 3, 4, 1, 2);
  pen(CAT.dark, step ? 2 : 3, 12, 1, step ? 3 : 4);
  pen(CAT.dark, step ? 11 : 10, 12, 1, step ? 3 : 4);
  pen(CAT.body, 5, 12, 1, 4);
  pen(CAT.body, 8, 12, 1, 4);
  pen(CAT.white, 5, 15);
  pen(CAT.white, 8, 15);
  pen(CAT.dark, 3, 9, 8, 4);
  pen(CAT.body, 3, 9, 8, 3);
  pen(CAT.dark, 5, 9, 1, 2);
  pen(CAT.dark, 7, 9, 1, 2);
  pen(CAT.white, 9, 11, 2, 1);
  drawCatHead(pen, 9, 4);
}

function drawHandle(pen: Pen): void {
  for (let i = 0; i < 9; i++) {
    pen("#6e4a26", 3 + i, 13 - i, 2, 1);
    pen("#a8733f", 3 + i, 12 - i);
  }
}

const DRAWN: Readonly<Record<string, (pen: Pen) => void>> = {
  ...FISH_ART,
  ...DISH_ART,
  // the rod as it is held, with its line out in the water
  pole: (pen) => {
    for (let i = 0; i < 12; i++) pen(i < 3 ? "#5a3a1e" : "#a8733f", 1 + i, 14 - i, i < 3 ? 2 : 1, 1);
    pen("#7d8794", 4, 12, 2, 2);
    pen("#c9d2dc", 4, 12);
  },
  rod: (pen) => {
    for (let i = 0; i < 12; i++) pen(i < 3 ? "#5a3a1e" : "#a8733f", 1 + i, 14 - i, i < 3 ? 2 : 1, 1);
    pen("#7d8794", 4, 12, 2, 2);
    pen("#c9d2dc", 4, 12);
    pen("#dfe6ee", 13, 3, 1, 7);
    pen("#e5484d", 12, 10, 3, 2);
    pen("#ffffff", 12, 12, 3, 1);
  },
  hen: (pen) => drawHen(pen, HEN_COATS[0]!, 0),
  cow: (pen) => {
    pen("#3a2e2a", 2, 4, 3, 3);
    pen("#3a2e2a", 11, 4, 3, 3);
    pen("#e9dcc0", 4, 2, 1, 3);
    pen("#e9dcc0", 11, 2, 1, 3);
    blob(pen, "#d9cdb4", 8, 8, 5.2, 5.2);
    blob(pen, "#f4ecd9", 8, 7.6, 4.5, 4.6);
    pen("#3a2e2a", 9, 3, 3, 4);
    pen("#2a2233", 6, 7);
    pen("#2a2233", 10, 7);
    blob(pen, "#d99a94", 8, 12.2, 3.6, 2.4);
    blob(pen, "#f0b8b0", 8, 12, 3, 1.9);
    pen("#8f5f5a", 7, 12);
    pen("#8f5f5a", 9, 12);
  },
  coop: (pen) => {
    pen("#a8791f", 1, 4, 14, 5);
    pen("#d9b24a", 2, 3, 12, 5);
    pen("#f0cf6a", 3, 3, 10, 1);
    pen("#8a5a32", 2, 9, 12, 6);
    pen("#c7955a", 3, 9, 10, 5);
    pen("#2b2119", 6, 10, 4, 5);
    pen("#6e4a26", 5, 15, 6, 1);
  },
  barn: (pen) => {
    pen("#5f3a2e", 1, 3, 14, 5);
    pen("#7a4a3a", 2, 2, 12, 5);
    pen("#8f2f28", 2, 8, 12, 7);
    pen("#b5483c", 3, 8, 10, 6);
    pen("#f1e4d0", 5, 9, 6, 6);
    pen("#8f2f28", 6, 10, 4, 5);
    pen("#f1e4d0", 8, 10, 1, 5);
    pen("#2b2119", 7, 4, 3, 2);
  },
  egg: (pen) => {
    blob(pen, "#c9b99a", 8, 9.4, 4.4, 5.4);
    blob(pen, "#f6eedd", 8, 9, 3.8, 4.8);
    blob(pen, "#ffffff", 6.8, 7, 1.4, 1.8);
  },
  milk: (pen) => {
    pen("#8d939c", 4, 6, 8, 10);
    pen("#8d939c", 6, 2, 4, 5);
    pen("#e6ebf0", 5, 7, 6, 8);
    pen("#ffffff", 5, 9, 6, 6);
    pen("#e6ebf0", 7, 3, 2, 4);
    pen("#3d6f9f", 6, 1, 4, 2);
    pen("#c9d2dc", 10, 9, 1, 6);
    pen("#5d8fbf", 6, 11, 4, 2);
  },
  dog: (pen) => drawDog(pen, 2),
  cat: (pen) => drawCat(pen, 2),
  copper: (pen) => {
    blob(pen, "#5e646d", 8, 10, 6, 4.6);
    blob(pen, "#8d939c", 8, 9.4, 5.3, 3.9);
    for (const [x, y, w] of [[4, 8, 3], [9, 7, 3], [6, 11, 3], [11, 10, 2]] as const) {
      pen("#b8642a", x, y, w, 2);
      pen("#f2a65a", x, y, w, 1);
    }
    pen("#ffd9a8", 9, 7);
  },
  iron: (pen) => {
    blob(pen, "#3b3f4a", 8, 10, 6, 4.6);
    blob(pen, "#6b717a", 8, 9.4, 5.3, 3.9);
    for (const [x, y, w] of [[4, 8, 3], [9, 7, 3], [6, 11, 3], [11, 10, 2]] as const) {
      pen("#7a3b2a", x, y, w, 2);
      pen("#b8664a", x, y, w, 1);
    }
    pen("#c9d2dc", 5, 6, 2, 1);
  },
  quartz: (pen) => {
    blob(pen, "#8d939c", 8, 13, 5, 2);
    drawQuartz(pen);
  },
  // what the carpenter builds on to the farmhouse: a kitchen range, and a bed upstairs
  kitchen: (pen) => {
    pen("#3b4250", 11, 0, 3, 6);
    pen("#2a2f3a", 2, 5, 12, 10);
    pen("#3b4250", 3, 6, 10, 9);
    pen("#5e646d", 2, 5, 12, 2);
    pen("#1c2029", 4, 9, 8, 5);
    pen("#f08a24", 5, 11, 6, 2);
    pen("#f6d24a", 6, 12, 3, 1);
    pen("#c9d2dc", 5, 9, 6, 1);
    pen("#2b2119", 4, 3, 6, 2);
    pen("#2b2119", 10, 3, 3, 1);
    pen("#2a2f3a", 3, 15, 2, 1);
    pen("#2a2f3a", 11, 15, 2, 1);
  },
  upstairs: (pen) => {
    pen("#6e4326", 1, 4, 2, 11);
    pen("#8a5a32", 1, 4, 2, 1);
    pen("#6e4326", 13, 8, 2, 7);
    pen("#6e4326", 3, 11, 10, 2);
    pen("#f4ecd9", 3, 9, 10, 2);
    pen("#ffffff", 3, 7, 4, 2);
    pen("#d9dfe6", 3, 9, 4, 1);
    pen("#3f7fd0", 7, 8, 6, 4);
    pen("#5d9be0", 7, 8, 6, 1);
    pen("#2f62a8", 7, 10, 6, 1);
    pen("#6e4326", 2, 13, 1, 2);
    pen("#6e4326", 13, 13, 1, 2);
  },
  hay: (pen) => {
    pen("#a8791f", 1, 5, 14, 10);
    pen("#e2c14a", 2, 5, 12, 9);
    for (let y = 6; y < 14; y += 2) pen("#c9a23c", 2 + (y % 4), y, 9, 1);
    pen("#f3dc7a", 3, 5, 9, 1);
    pen("#8a5a32", 5, 5, 1, 9);
    pen("#8a5a32", 10, 5, 1, 9);
    pen("#e2c14a", 3, 3, 2, 2);
    pen("#e2c14a", 12, 4, 2, 1);
  },
  hoe: (pen) => {
    drawHandle(pen);
    pen("#7d8794", 9, 2, 5, 3);
    pen("#c9d2dc", 9, 2, 4, 2);
    pen("#7d8794", 12, 4, 2, 4);
    pen("#c9d2dc", 12, 4, 1, 3);
  },
  can: (pen) => {
    pen("#3d6f9f", 3, 6, 8, 8);
    pen("#5d8fbf", 4, 6, 6, 7);
    pen("#8fbbe2", 4, 7, 1, 5);
    pen("#3d6f9f", 3, 5, 8, 1);
    for (let i = 0; i < 4; i++) pen("#3d6f9f", 11 + i, 8 - i, 2, 1);
    pen("#8fbbe2", 13, 2, 3, 3);
    pen("#3d6f9f", 13, 2, 1, 3);
    pen("#3d6f9f", 1, 7, 1, 5);
    pen("#3d6f9f", 2, 6);
    pen("#3d6f9f", 2, 12);
    pen("#86c4ee", 15, 6);
    pen("#86c4ee", 14, 8);
  },
  axe: (pen) => {
    drawHandle(pen);
    pen("#7d8794", 8, 2, 5, 6);
    pen("#aab4c0", 9, 2, 3, 5);
    pen("#e6ebf0", 12, 1, 2, 8);
    pen("#7d8794", 14, 2, 1, 6);
  },
  pick: (pen) => {
    drawHandle(pen);
    pen("#7d8794", 5, 2, 9, 2);
    pen("#c9d2dc", 6, 2, 7, 1);
    pen("#7d8794", 3, 3, 2, 2);
    pen("#7d8794", 2, 5, 1, 2);
    pen("#7d8794", 14, 3, 1, 3);
    pen("#7d8794", 15, 6, 1, 2);
  },
  scythe: (pen) => {
    drawHandle(pen);
    pen("#7d8794", 5, 1, 8, 2);
    pen("#e6ebf0", 5, 1, 7, 1);
    pen("#7d8794", 3, 2, 2, 2);
    pen("#7d8794", 2, 4, 1, 3);
    pen("#e6ebf0", 3, 2);
  },
  coin: (pen) => {
    blob(pen, "#a8791f", 8, 8, 6.5, 6.5);
    blob(pen, "#f2c53a", 8, 8, 5.5, 5.5);
    blob(pen, "#f9e07a", 7, 7, 3.4, 3.4);
    pen("#a8791f", 7, 5, 2, 6);
  },
  wood: (pen) => {
    pen("#5f3f24", 1, 8, 13, 6);
    pen("#8a5a32", 1, 8, 12, 5);
    pen("#a8733f", 2, 9, 9, 1);
    blob(pen, "#d9b47a", 12.5, 11, 2, 3);
    pen("#a8793f", 12, 10, 1, 2);
    pen("#5f3f24", 3, 3, 11, 5);
    pen("#7a5230", 3, 3, 10, 4);
    pen("#a8733f", 4, 4, 7, 1);
    blob(pen, "#d9b47a", 12.5, 5.5, 1.6, 2.4);
  },
  stone: (pen) => {
    blob(pen, "#5e646d", 7, 10.5, 6, 4.5);
    blob(pen, "#8d939c", 7, 9.8, 5.3, 3.8);
    blob(pen, "#b4bac2", 5.5, 8, 2.6, 1.5);
    blob(pen, "#5e646d", 11.5, 6, 3.4, 3);
    blob(pen, "#9aa1ab", 11.5, 5.6, 2.8, 2.4);
    pen("#c9d2dc", 10, 4, 2, 1);
  },
  fibre: (pen) => {
    for (let i = 0; i < 5; i++) {
      pen(i % 2 ? "#6cc05a" : "#4ba646", 4 + i * 2, 1 + (i % 3), 2, 13 - (i % 3));
      pen("#35843b", 5 + i * 2, 2 + (i % 3), 1, 12 - (i % 3));
    }
    pen("#c9a36a", 3, 8, 11, 2);
    pen("#a8793f", 3, 10, 11, 1);
  },
  sprinkler: (pen) => {
    pen("#5e646d", 5, 11, 6, 4);
    pen("#8d939c", 6, 11, 4, 3);
    pen("#5e646d", 7, 7, 2, 4);
    pen("#3d6f9f", 4, 5, 8, 3);
    pen("#5d8fbf", 5, 5, 6, 2);
    for (const [x, y] of [[2, 4], [13, 4], [1, 7], [14, 7], [3, 2], [12, 2]] as const) pen("#86c4ee", x, y);
  },
  sprinkler2: (pen) => {
    pen("#5e646d", 5, 12, 6, 3);
    pen("#8d939c", 6, 12, 4, 2);
    pen("#5e646d", 7, 5, 2, 7);
    pen("#aab4c0", 7, 5, 1, 7);
    pen("#a8791f", 3, 2, 10, 4);
    pen("#f2c53a", 4, 2, 8, 3);
    for (const [x, y] of [[1, 2], [14, 2], [0, 5], [15, 5], [2, 0], [13, 0], [1, 8], [14, 8]] as const) pen("#86c4ee", x, y);
  },
  bigcan: (pen) => {
    pen("#8f6a1f", 2, 5, 10, 10);
    pen("#d9a93a", 3, 5, 8, 9);
    pen("#f2d16b", 3, 6, 1, 7);
    pen("#8f6a1f", 2, 4, 10, 1);
    for (let i = 0; i < 4; i++) pen("#8f6a1f", 12 + i, 8 - i, 2, 1);
    pen("#f2d16b", 13, 1, 3, 4);
    pen("#8f6a1f", 13, 1, 1, 4);
    pen("#8f6a1f", 0, 7, 1, 5);
    pen("#8f6a1f", 1, 6);
    pen("#8f6a1f", 1, 12);
  },
  wild_onion: (pen) => {
    pen("#4ba646", 7, 1, 1, 8);
    pen("#6cc05a", 9, 2, 1, 7);
    pen("#4ba646", 5, 3, 1, 6);
    blob(pen, "#cdbfd6", 8, 11.5, 3.6, 3.4);
    blob(pen, "#f6f1ea", 7.6, 11, 2.8, 2.6);
    pen("#b79ac9", 6, 13, 4, 1);
    pen("#8a7a5a", 7, 15, 2, 1);
  },
  bluebell: (pen) => {
    pen("#4ba646", 8, 3, 1, 12);
    pen("#4ba646", 6, 2, 2, 1);
    pen("#6cc05a", 9, 11, 3, 1);
    pen("#6cc05a", 11, 9, 1, 2);
    for (const [x, y] of [[4, 2], [5, 6], [10, 5]] as const) {
      pen("#4a5ad0", x, y, 3, 3);
      pen("#7f8ff0", x, y, 2, 2);
      pen("#4a5ad0", x - 1 + (x > 8 ? 3 : 0), y + 3);
      pen("#4a5ad0", x + 1, y + 3);
    }
  },
  blackberry: (pen) => {
    pen("#4ba646", 7, 1, 4, 2);
    pen("#35843b", 8, 0, 1, 2);
    for (const [x, y] of [[5, 4], [8, 3], [11, 5], [4, 7], [7, 6], [10, 8], [6, 9], [9, 11], [7, 12]] as const) {
      pen("#2f1a4a", x, y, 3, 3);
      pen("#5a3a8a", x, y, 2, 2);
      pen("#9a7fd0", x, y);
    }
  },
  chamomile: (pen) => {
    pen("#4ba646", 8, 9, 1, 7);
    pen("#6cc05a", 5, 12, 3, 1);
    pen("#6cc05a", 9, 13, 3, 1);
    blob(pen, "#d9dfe6", 8, 5.5, 5.4, 5.4);
    blob(pen, "#ffffff", 8, 5.2, 4.6, 4.6);
    pen("#d9dfe6", 8, 1, 1, 9);
    pen("#d9dfe6", 4, 5, 9, 1);
    blob(pen, "#c9952a", 8.5, 5.5, 2.2, 2.2);
    blob(pen, "#f6d24a", 8.3, 5.2, 1.6, 1.6);
  },
  mushroom: (pen) => {
    pen("#d9cdb4", 6, 8, 5, 7);
    pen("#f4ecd9", 7, 8, 3, 6);
    blob(pen, "#8a5a32", 8.5, 7, 6.6, 4.4);
    blob(pen, "#c98a5a", 8.5, 6.4, 5.8, 3.6);
    pen("#f4ecd9", 2, 9, 13, 1);
    pen("#e6b98a", 5, 4, 2, 1);
    pen("#e6b98a", 10, 5, 2, 1);
    pen("#74c053", 3, 15, 10, 1);
  },
  hazelnut: (pen) => {
    blob(pen, "#6e4a26", 8, 10, 5, 5);
    blob(pen, "#a86a32", 8, 9.6, 4.2, 4.2);
    pen("#d49a5a", 6, 8, 2, 2);
    pen("#5f7f3a", 3, 3, 10, 4);
    pen("#7fa34a", 4, 3, 8, 2);
    for (let x = 3; x < 13; x += 2) pen("#5f7f3a", x, 7);
    pen("#6e4a26", 8, 15);
  },
  rosehip: (pen) => {
    pen("#35843b", 8, 0, 1, 4);
    pen("#4ba646", 9, 1, 3, 1);
    blob(pen, "#8f1f24", 8, 9.5, 4.2, 5.2);
    blob(pen, "#d8342f", 7.8, 9, 3.4, 4.4);
    pen("#f58a7a", 6, 6, 1, 3);
    pen("#3a2a1a", 6, 14, 5, 1);
    pen("#3a2a1a", 7, 15);
    pen("#3a2a1a", 9, 15);
  },
  pinecone: (pen) => {
    blob(pen, "#5f3f24", 8, 8.5, 4.6, 6.6);
    blob(pen, "#8a5a32", 8, 8.2, 3.8, 5.8);
    for (let y = 3; y < 14; y += 2) for (let x = 5; x < 12; x += 2) pen("#5f3f24", x + ((y - 3) / 2) % 2, y);
    for (let y = 4; y < 13; y += 4) pen("#b98549", 6, y, 2, 1);
    pen("#4ba646", 7, 0, 3, 2);
  },
};

/** The picture of an item, a tool ("hoe", "can", "axe", "pick", "scythe") or a coin. */
export function iconArt(id: string): Sprite {
  return keep(`icon:${id}`, 16, 16, (pen) => {
    const drawn = DRAWN[id];
    if (drawn) return drawn(pen);
    const seedOf = id.endsWith("_seed") ? id.slice(0, -5) : "";
    const look = LOOKS[seedOf || id];
    if (!look) return blob(pen, "#8d939c", 8, 8, 5, 5);
    if (!seedOf) return drawProduce(pen, id, look);
    // a packet of seeds, with the crop's colour on it
    pen("#8a6a3a", 3, 1, 10, 14);
    pen("#f1e4bf", 4, 2, 8, 12);
    pen("#dccb9c", 4, 2, 8, 2);
    pen("#8a6a3a", 4, 4, 8, 1);
    blob(pen, shade(look.fruit, 0.75), 8, 9.4, 2.8, 2.8);
    blob(pen, look.fruit, 8, 9, 2.2, 2.2);
    pen(look.leaf, 7, 5, 2, 2);
  });
}

/** A copy of a picture to put in the page, where one canvas can only be in one place. */
export function iconCopy(id: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  canvas.className = "icon";
  canvas.getContext("2d")?.drawImage(iconArt(id), 0, 0);
  return canvas;
}

// ---------------------------------------------------------------- animals

interface Coat {
  body: string;
  patch: string;
}
const HEN_COATS: readonly Coat[] = [
  { body: "#f6eedd", patch: "#d9cdb4" },
  { body: "#b9763f", patch: "#8a5230" },
  { body: "#9aa1ab", patch: "#5e646d" },
  { body: "#3a2e2a", patch: "#6b5a4a" },
];
const COW_COATS: readonly Coat[] = [
  { body: "#f4ecd9", patch: "#3a2e2a" },
  { body: "#b9763f", patch: "#f4ecd9" },
  { body: "#5a4a40", patch: "#f4ecd9" },
];

/** A hen facing right. Frame 1 is a step. */
function drawHen(pen: Pen, coat: Coat, frame: number): void {
  const up = frame === 1 ? -1 : 0;
  pen("#f0a52a", frame === 1 ? 6 : 7, 14, 1, 2);
  pen("#f0a52a", frame === 1 ? 10 : 9, 14, 1, 2);
  pen(coat.patch, 2, 6 + up, 2, 5);
  pen(coat.patch, 3, 5 + up, 2, 2);
  blob(pen, coat.patch, 7.5, 10.6 + up, 4.8, 3.8);
  blob(pen, coat.body, 7.5, 10 + up, 4.4, 3.4);
  pen(coat.patch, 5, 10 + up, 4, 2);
  blob(pen, coat.body, 11.5, 6.5 + up, 2.3, 2.5);
  pen("#d8342f", 11, 3 + up, 2, 1);
  pen("#d8342f", 10, 4 + up, 3, 1);
  pen("#f0a52a", 14, 6 + up, 1, 2);
  pen("#2a2233", 12, 6 + up);
  pen("#d8342f", 13, 8 + up, 1, 2);
}

/** A cow facing right, 24 wide and 18 tall. Frame 1 is a step. */
function drawCow(pen: Pen, coat: Coat, frame: number): void {
  const legs: readonly [number, number][] = [[4, frame === 1 ? 1 : 0], [7, 0], [13, 0], [16, frame === 1 ? 1 : 0]];
  for (const [x, lift] of legs) {
    pen(shade(coat.body, 0.8), x, 12, 2, 5 - lift);
    pen("#3a2e2a", x, 16 - lift, 2, 2 - lift);
  }
  pen(shade(coat.body, 0.8), 2, 5, 1, 6);
  pen("#3a2e2a", 2, 10, 1, 2);
  pen(shade(coat.body, 0.8), 3, 4, 16, 10);
  pen(coat.body, 3, 4, 16, 9);
  pen(coat.patch, 5, 5, 4, 4);
  pen(coat.patch, 6, 4, 2, 1);
  pen(coat.patch, 11, 8, 5, 5);
  pen(coat.patch, 12, 7, 3, 1);
  pen("#f0b8b0", 9, 13, 4, 2);
  pen("#d99a94", 10, 15, 1, 1);
  pen("#d99a94", 12, 15, 1, 1);
  // the head
  pen(shade(coat.body, 0.8), 17, 2, 6, 8);
  pen(coat.body, 17, 2, 6, 7);
  pen(coat.patch, 17, 2, 2, 3);
  pen("#e9dcc0", 19, 0, 1, 2);
  pen("#e9dcc0", 22, 0, 1, 2);
  pen(coat.patch, 16, 3, 1, 2);
  pen("#2a2233", 21, 4);
  pen("#f0b8b0", 20, 7, 4, 3);
  pen("#8f5f5a", 22, 8);
}

/** A farm animal. Which is its place among its kind, so each keeps its own coat. */
export function animalArt(kind: "hen" | "cow", which: number, left: boolean, frame: number): Sprite {
  const w = kind === "hen" ? 16 : 24;
  const hgt = kind === "hen" ? 16 : 18;
  return keep(`animal:${kind}:${which}:${left}:${frame}`, w, hgt, (pen) => {
    const turned: Pen = left ? (colour, x, y, pw = 1, ph = 1) => pen(colour, w - x - pw, y, pw, ph) : pen;
    if (kind === "hen") drawHen(turned, HEN_COATS[which % HEN_COATS.length]!, frame);
    else drawCow(turned, COW_COATS[which % COW_COATS.length]!, frame);
  });
}

/** The dog or the cat. Frame 0 stands, 1 is a step, 2 sits, 3 is asleep. */
export function petArt(kind: "dog" | "cat", left: boolean, frame: number): Sprite {
  return keep(`pet:${kind}:${left}:${frame}`, 16, 16, (pen) => {
    const turned: Pen = left ? (colour, x, y, pw = 1, ph = 1) => pen(colour, 16 - x - pw, y, pw, ph) : pen;
    if (kind === "dog") drawDog(turned, frame);
    else drawCat(turned, frame);
  });
}

// ---------------------------------------------------------------- people

export interface Dress {
  hair: string;
  shirt: string;
  pants: string;
  skin: string;
  hat?: string;
  /** A child stands a little shorter. */
  small?: boolean;
}

export const DOWN = 0;
export const LEFT = 1;
export const RIGHT = 2;
export const UP = 3;

/** A person 16 wide and 20 tall. Frame 0 stands; 1 and 2 are the two steps of a walk. */
export function personArt(key: string, dress: Dress, dir: number, frame: number): Sprite {
  return keep(`person:${key}:${dir}:${frame}`, 16, 20, (pen) => {
    const top = dress.small ? 3 : 0;
    const dark = "#2a2233";
    // legs: one lifts on each step
    const legs: [number, number][] = [[5, frame === 1 ? 1 : 0], [8, frame === 2 ? 1 : 0]];
    for (const [x, lift] of legs) {
      pen(dress.pants, x, 14, 3, 4 - lift);
      pen("#3a2a22", x, 18 - lift, 3, 2 - lift);
    }
    pen(shade(dress.shirt, 0.8), 4, 8 + top, 8, 6 - top);
    pen(dress.shirt, 5, 8 + top, 6, 6 - top);
    // arms swing a little with the step
    const swing = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    if (dir === DOWN || dir === UP) {
      pen(dress.shirt, 3, 8 + top, 1, 4 + swing * (dir === UP ? -1 : 1));
      pen(dress.shirt, 12, 8 + top, 1, 4 - swing * (dir === UP ? -1 : 1));
      pen(dress.skin, 3, 12 + top + swing, 1, 1);
      pen(dress.skin, 12, 12 + top - swing, 1, 1);
    } else {
      const x = dir === LEFT ? 6 - swing : 9 + swing;
      pen(shade(dress.shirt, 0.8), x, 9 + top, 2, 4);
      pen(dress.skin, x, 13 + top, 2, 1);
    }
    pen(dress.skin, 4, 2 + top, 8, 6);
    pen(dress.hair, 4, 1 + top, 8, 2);
    if (dir === DOWN) {
      pen(dress.hair, 4, 3 + top, 1, 2);
      pen(dress.hair, 11, 3 + top, 1, 2);
      pen(dark, 6, 5 + top);
      pen(dark, 9, 5 + top);
      pen(shade(dress.skin, 0.85), 7, 7 + top, 2, 1);
    } else if (dir === UP) {
      pen(dress.hair, 4, 1 + top, 8, 6);
    } else if (dir === LEFT) {
      pen(dress.hair, 8, 3 + top, 4, 4);
      pen(dark, 5, 5 + top);
    } else {
      pen(dress.hair, 4, 3 + top, 4, 4);
      pen(dark, 10, 5 + top);
    }
    if (dress.hat) {
      pen(shade(dress.hat, 0.8), 2, 2 + top, 12, 1);
      pen(dress.hat, 4, top, 8, 2);
      pen(shade(dress.hat, 1.3), 5, top, 4, 1);
      pen("#b5533c", 4, 1 + top, 8, 1);
    }
  });
}
