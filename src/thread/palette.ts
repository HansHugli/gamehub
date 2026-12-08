// Thread's pair colours. No DOM here, so the palette can be tested on its own (palette.test.ts).

export interface Floss {
  fill: string;
  ink: string;
  name: string;
}

export const DARK = "#160f22";
export const LIGHT = "#ffffff";

/** The board square colour. Must match `--cloth` in thread.css; palette.test.ts checks that. */
export const CLOTH = "#211a31";

/** One colour per pair, the first six (used at 5 × 5) the furthest apart. */
export const PALETTE: readonly Floss[] = [
  { fill: "#ff4d5e", ink: DARK, name: "red" },
  { fill: "#ffd83d", ink: DARK, name: "yellow" },
  { fill: "#38c6ff", ink: DARK, name: "sky" },
  { fill: "#8ee04a", ink: DARK, name: "lime" },
  { fill: "#ff5fd2", ink: DARK, name: "magenta" },
  { fill: "#ff9636", ink: DARK, name: "orange" },
  { fill: "#f5f1e8", ink: DARK, name: "white" },
  { fill: "#1fd6b0", ink: DARK, name: "teal" },
  { fill: "#a77bff", ink: DARK, name: "violet" },
  { fill: "#4a73ff", ink: LIGHT, name: "blue" },
  { fill: "#ffa8c8", ink: DARK, name: "pink" },
  { fill: "#d2a06a", ink: DARK, name: "tan" },
  { fill: "#2fae55", ink: LIGHT, name: "green" },
  { fill: "#c2185b", ink: LIGHT, name: "crimson" },
  { fill: "#a9b3bd", ink: DARK, name: "silver" },
  { fill: "#b8a62a", ink: DARK, name: "gold" },
];
