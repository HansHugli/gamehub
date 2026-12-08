// Features line: **Thread**: join each pair of lettered marks with a thread that fills every square; 5×5, 7×7, 9×9 or 11×11.
// Hub-card blurb: Join the pairs. Fill every square.

import { lockPage } from "../shell.ts";
import { isSolved, makePuzzle, newGame, SIZES, type Game, type Size } from "./game.ts";

interface Floss {
  fill: string;
  ink: string;
  name: string;
}

const DARK = "#160f22";
const LIGHT = "#ffffff";

/** One colour per pair, the first six (used at 5 × 5) the furthest apart. */
const PALETTE: readonly Floss[] = [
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
const LETTERS = "ABCDEFGHIJKLMNOP";

const SVG = "http://www.w3.org/2000/svg";

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const loomEl = el("loom");
const boardEl = el("board");
const statusEl = el("status");
const newButton = el<HTMLButtonElement>("new");
const chooserEl = el("chooser");
const chooserText = el("chooser-text");

lockPage();

/** A link may ask for a size, for example `?size=11`; otherwise the smallest. */
function askedSize(): Size {
  try {
    return sizeOf(new URLSearchParams(window.location.search).get("size") ?? undefined);
  } catch {
    return SIZES[0];
  }
}

let game: Game = newGame(makePuzzle(askedSize()));
let busy = false;
let fitted = "";
let svg: SVGSVGElement | null = null;
let threads: SVGPathElement[] = [];
let sheens: SVGPathElement[] = [];

function node<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>, parent?: Element): SVGElementTagNameMap[K] {
  const made = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) made.setAttribute(k, v);
  if (parent) parent.append(made);
  return made;
}

function centre(cell: number): [number, number] {
  const n = game.puzzle.size;
  return [(cell % n) + 0.5, Math.floor(cell / n) + 0.5];
}

function floss(pair: number): Floss {
  return PALETTE[pair % PALETTE.length]!;
}

/** Make the board for the puzzle: once per puzzle. */
function build(): void {
  const { size, pairs } = game.puzzle;
  boardEl.textContent = "";
  boardEl.classList.remove("done");
  const root = node("svg", { viewBox: `0 0 ${size} ${size}`, "aria-hidden": "true" });
  const squares = node("g", { class: "squares" }, root);
  for (let i = 0; i < size * size; i++) {
    const [x, y] = centre(i);
    node("rect", { class: "square", x: String(x - 0.46), y: String(y - 0.46), width: "0.92", height: "0.92", rx: "0.12" }, squares);
  }
  const lines = node("g", { class: "threads" }, root);
  threads = [];
  sheens = [];
  pairs.forEach((_, p) => {
    threads.push(node("path", { d: "", stroke: floss(p).fill }, lines));
  });
  pairs.forEach(() => {
    sheens.push(node("path", { d: "", class: "sheen" }, lines));
  });
  const marks = node("g", { class: "marks" }, root);
  pairs.forEach(([a, b], p) => {
    const { fill, ink } = floss(p);
    for (const cell of [a, b]) {
      const [x, y] = centre(cell);
      node("circle", { class: "knot", cx: String(x), cy: String(y), r: "0.40", fill }, marks);
      const letter = node("text", { x: String(x), y: String(y), dy: "0.205", "font-size": "0.58", fill: ink }, marks);
      letter.textContent = LETTERS[p] ?? "?";
    }
  });
  boardEl.append(root);
  svg = root;
  boardEl.setAttribute("aria-label", `${size} by ${size} board with ${pairs.length} pairs: ${pairs.map((_, p) => `${LETTERS[p]} ${floss(p).name}`).join(", ")}`);
  fitted = "";
  fit();
}

function pathData(cells: readonly number[]): string {
  if (cells.length === 0) return "";
  return cells
    .map((c, i) => {
      const [x, y] = centre(c);
      return `${i === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join("");
}

function count(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}

function draw(): void {
  game.paths.forEach((path, p) => {
    const d = path.length > 1 ? pathData(path) : "";
    threads[p]?.setAttribute("d", d);
    sheens[p]?.setAttribute("d", d);
  });
  const finished = !busy && isSolved(game);
  boardEl.classList.toggle("done", finished);
  const { size, pairs } = game.puzzle;
  if (busy) {
    statusEl.className = "status";
    statusEl.textContent = "Spinning a new puzzle…";
  } else if (finished) {
    statusEl.className = "status good";
    statusEl.textContent = "Every pair is joined and every square is filled.";
  } else {
    statusEl.className = "status";
    statusEl.textContent = `Join each pair of letters. Fill every square. ${count(pairs.length, "pair")} on ${size} × ${size}.`;
  }
}

/** Size the squares to the room left for the board. */
function fit(): void {
  if (!svg) return;
  const room = loomEl.getBoundingClientRect();
  const size = game.puzzle.size;
  const key = `${Math.round(room.width)}x${Math.round(room.height)}x${size}`;
  if (key === fitted) return;
  fitted = key;
  // The board's padding is 2 × 4 px
  const free = Math.min(room.width, room.height) - 8;
  const square = Math.floor(Math.max(24, Math.min(64, free / size)));
  svg.setAttribute("width", String(square * size));
  svg.setAttribute("height", String(square * size));
}

function start(size: Size): void {
  busy = true;
  draw();
  // Let the dialog close and the line show before the puzzle is made
  window.setTimeout(() => {
    game = newGame(makePuzzle(size));
    busy = false;
    build();
    draw();
  }, 0);
}

function sizeOf(value: string | undefined): Size {
  const n = Number(value);
  return SIZES.find((s) => s === n) ?? SIZES[0];
}

// The only way to drop a puzzle is the button in the top bar, and it asks first
newButton.addEventListener("click", () => {
  if (busy) return;
  const under = (game.moves > 0 || game.hints > 0) && !isSolved(game);
  chooserText.textContent = under ? "Choosing a size leaves the puzzle you are on." : "Choose a size.";
  chooserEl.hidden = false;
});
el<HTMLButtonElement>("chooser-no").addEventListener("click", () => {
  chooserEl.hidden = true;
});
for (const button of chooserEl.querySelectorAll<HTMLButtonElement>("[data-size]")) {
  button.addEventListener("click", () => {
    chooserEl.hidden = true;
    start(sizeOf(button.dataset.size));
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") chooserEl.hidden = true;
});
window.addEventListener("resize", fit);
window.addEventListener("orientationchange", fit);
if ("ResizeObserver" in window) new ResizeObserver(fit).observe(loomEl);

build();
draw();
