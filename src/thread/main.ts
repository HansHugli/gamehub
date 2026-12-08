// Features line: **Thread**: join each pair of lettered marks with a thread that fills every square; 5×5, 7×7, 9×9 or 11×11.
// Hub-card blurb: Join the pairs. Fill every square.

import { lockPage, stored } from "../shell.ts";
import {
  answerOf,
  countSolved,
  extend,
  finish,
  hint,
  isLinked,
  isSolved,
  makePuzzle,
  markAt,
  newGame,
  newTally,
  owners,
  restore,
  restoreTally,
  saveGame,
  saveTally,
  SIZES,
  snapshot,
  start,
  stepToward,
  undo,
  type Game,
  type Move,
  type Size,
  type Tally,
} from "./game.ts";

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
const GAME_KEY = "gamehub.thread.game.v1";
const TALLY_KEY = "gamehub.thread.tally.v1";
const MAX_UNDO = 200;

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const loomEl = el("loom");
const boardEl = el("board");
const statusEl = el("status");
const newButton = el<HTMLButtonElement>("new");
const undoButton = el<HTMLButtonElement>("undo");
const hintButton = el<HTMLButtonElement>("hint");
const chooserEl = el("chooser");
const chooserText = el("chooser-text");
const chooserTitle = el("chooser-title");
const chooserNo = el<HTMLButtonElement>("chooser-no");

lockPage();

interface Drag {
  id: number;
  pair: number;
  before: Move;
}

let game: Game = newGame({ size: SIZES[0], pairs: [] });
let tally: Tally = newTally();
/** Undo records, newest last. Kept in memory only: a reload starts with none. */
let history: Move[] = [];
/** True once this puzzle's solve has gone into the tally. */
let counted = false;
/** The answer of this puzzle, worked out at the first hint and kept. */
let answer: number[][] | null | undefined;
let note = "";
let drag: Drag | null = null;
let busy = false;
let fitted = "";
let svg: SVGSVGElement | null = null;
let tints: SVGRectElement[] = [];
let threads: SVGPathElement[] = [];
let sheens: SVGPathElement[] = [];
let stitches: SVGPathElement[] = [];
let seals: SVGCircleElement[][] = [];
let tip: SVGCircleElement | null = null;

/** A link may ask for a size, for example `?size=11`, which starts a fresh puzzle of it. */
function askedSize(): Size | null {
  try {
    const asked = new URLSearchParams(window.location.search).get("size");
    if (asked === null) return null;
    return sizeOf(asked);
  } catch {
    return null;
  }
}

function sizeOf(value: string | undefined): Size {
  const n = Number(value);
  return SIZES.find((s) => s === n) ?? SIZES[0];
}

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
  const wash = node("g", { class: "tints" }, root);
  tints = [];
  for (let i = 0; i < size * size; i++) {
    const [x, y] = centre(i);
    const box = { x: String(x - 0.46), y: String(y - 0.46), width: "0.92", height: "0.92", rx: "0.12" };
    node("rect", { class: "square", ...box }, squares);
    tints.push(node("rect", { class: "tint", ...box, fill: "none" }, wash));
  }
  const lines = node("g", { class: "threads" }, root);
  threads = pairs.map((_, p) => node("path", { d: "", stroke: floss(p).fill }, lines));
  sheens = pairs.map(() => node("path", { d: "", class: "sheen" }, lines));
  stitches = pairs.map((_, p) => node("path", { d: "", class: "stitch", stroke: floss(p).ink }, lines));
  const marks = node("g", { class: "marks" }, root);
  seals = [];
  pairs.forEach(([a, b], p) => {
    const { fill, ink } = floss(p);
    const rings: SVGCircleElement[] = [];
    for (const cell of [a, b]) {
      const [x, y] = centre(cell);
      node("circle", { class: "knot", cx: String(x), cy: String(y), r: "0.40", fill }, marks);
      const letter = node("text", { x: String(x), y: String(y), dy: "0.205", "font-size": "0.58", fill: ink }, marks);
      letter.textContent = LETTERS[p] ?? "?";
      rings.push(node("circle", { class: "seal", cx: String(x), cy: String(y), r: "0.47", visibility: "hidden" }, marks));
    }
    seals.push(rings);
  });
  tip = node("circle", { class: "tip", cx: "0", cy: "0", r: "0.22", visibility: "hidden" }, root);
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
  const { size, pairs } = game.puzzle;
  game.paths.forEach((path, p) => {
    const d = path.length > 1 ? pathData(path) : "";
    threads[p]?.setAttribute("d", d);
    sheens[p]?.setAttribute("d", d);
    stitches[p]?.setAttribute("d", game.locked[p] ? d : "");
    for (const ring of seals[p] ?? []) ring.setAttribute("visibility", game.locked[p] ? "visible" : "hidden");
  });
  const own = owners(game);
  own.forEach((p, i) => tints[i]?.setAttribute("fill", p === -1 ? "none" : floss(p).fill));

  const path = drag ? game.paths[drag.pair] : undefined;
  if (tip && path && path.length > 0) {
    const [x, y] = centre(path[path.length - 1] as number);
    tip.setAttribute("cx", String(x));
    tip.setAttribute("cy", String(y));
    tip.setAttribute("visibility", "visible");
  } else tip?.setAttribute("visibility", "hidden");
  boardEl.classList.toggle("drawing", drag !== null);

  const finished = !busy && isSolved(game);
  boardEl.classList.toggle("done", finished);
  boardEl.classList.toggle("live", !busy && !finished);
  undoButton.disabled = busy || finished || history.length === 0;
  hintButton.disabled = busy || finished;

  if (busy) {
    statusEl.className = "status";
    statusEl.textContent = "Spinning a new puzzle…";
  } else if (finished) {
    statusEl.className = "status good";
    const done = tally[String(size) as keyof Tally];
    const shown = game.hints > 0 ? `Solved, with ${count(game.hints, "thread")} shown.` : "Solved!";
    statusEl.textContent = `${shown} ${count(done, "puzzle")} solved at ${size} × ${size}.`;
  } else if (note) {
    statusEl.className = "status";
    statusEl.textContent = note;
  } else if (game.moves === 0 && game.hints === 0) {
    statusEl.className = "status";
    statusEl.textContent = `Join each pair of letters. Fill every square. ${count(pairs.length, "pair")} on ${size} × ${size}.`;
  } else {
    const joined = game.paths.filter((p, i) => isLinked(game.puzzle, i, p)).length;
    const empty = own.filter((p) => p === -1).length;
    statusEl.className = "status";
    statusEl.textContent =
      joined === pairs.length
        ? `Every pair is joined, but ${count(empty, "square")} ${empty === 1 ? "is" : "are"} still empty.`
        : `${joined} of ${pairs.length} pairs joined, ${count(empty, "square")} empty.`;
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

function save(): void {
  if (busy || game.puzzle.pairs.length === 0) return;
  stored.set(GAME_KEY, saveGame(game));
  stored.set(TALLY_KEY, saveTally(tally));
}

/** After every change to the paths: count a solve once, then save. */
function settle(): void {
  if (!counted && isSolved(game)) {
    tally = countSolved(tally, game.puzzle.size as Size);
    counted = true;
  }
  save();
  draw();
}

function begin(next: Game): void {
  game = next;
  history = [];
  answer = undefined;
  note = "";
  drag = null;
  counted = isSolved(game);
  build();
}

function startNew(size: Size): void {
  busy = true;
  drag = null;
  draw();
  // Let the dialog close and the line show before the puzzle is made
  window.setTimeout(() => {
    busy = false;
    begin(newGame(makePuzzle(size)));
    settle();
  }, 0);
}

function remember(move: Move): void {
  history.push(move);
  if (history.length > MAX_UNDO) history.splice(0, history.length - MAX_UNDO);
}

// ---- Drawing by finger or mouse ----

/** The square under a point on the screen, or -1 off the board. */
function cellAt(clientX: number, clientY: number): number {
  if (!svg) return -1;
  const box = svg.getBoundingClientRect();
  const n = game.puzzle.size;
  if (box.width <= 0 || box.height <= 0) return -1;
  const c = Math.floor(((clientX - box.left) / box.width) * n);
  const r = Math.floor(((clientY - box.top) / box.height) * n);
  if (c < 0 || r < 0 || c >= n || r >= n) return -1;
  return r * n + c;
}

boardEl.addEventListener("pointerdown", (e) => {
  if (drag || busy || !e.isPrimary || !chooserEl.hidden) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  e.preventDefault();
  if (isSolved(game)) return;
  const cell = cellAt(e.clientX, e.clientY);
  if (cell === -1) return;
  const before = snapshot(game);
  const began = start(game, cell);
  if (!began) {
    const mark = markAt(game.puzzle, cell);
    if (mark !== -1 && game.locked[mark]) {
      const freed = history.some((m) => !m.locked[mark]);
      note = `Thread ${LETTERS[mark] ?? ""} was set by a hint.${freed ? " Undo frees it." : ""}`;
      draw();
    }
    return;
  }
  note = "";
  game = began.game;
  drag = { id: e.pointerId, pair: began.pair, before };
  draw();
});

window.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  e.preventDefault();
  const target = cellAt(e.clientX, e.clientY);
  if (target === -1) return;
  const size = game.puzzle.size;
  let moved = false;
  // Walk one square at a time towards the finger, stopping at the first step not allowed
  for (let guard = 0; guard < size * 2; guard++) {
    const path = game.paths[drag.pair] ?? [];
    const end = path[path.length - 1];
    if (end === undefined || end === target) break;
    const next = extend(game, drag.pair, stepToward(size, end, target));
    if (!next) break;
    game = next;
    moved = true;
  }
  if (moved) draw();
});

function endDrag(e: PointerEvent): void {
  if (!drag || e.pointerId !== drag.id) return;
  const { before } = drag;
  drag = null;
  const done = finish(before, game);
  if (done) {
    game = done.game;
    remember(done.move);
  } else {
    game = undo(game, before);
  }
  settle();
}
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);

// ---- Undo and hint ----

undoButton.addEventListener("click", () => {
  if (busy || drag || isSolved(game)) return;
  const move = history.pop();
  if (!move) return;
  game = undo(game, move);
  note = "";
  settle();
});

hintButton.addEventListener("click", () => {
  if (busy || drag || isSolved(game)) return;
  if (answer === undefined) answer = answerOf(game.puzzle);
  const given = hint(game, answer);
  if (!given) {
    note = "There is no thread left to show.";
    draw();
    return;
  }
  const pair = given.game.locked.findIndex((on, p) => on && !game.locked[p]);
  game = given.game;
  remember(given.move);
  note = `Thread ${LETTERS[pair] ?? ""} is shown and set. Undo frees it.`;
  settle();
});

// ---- New game: the only way to drop a puzzle is the button in the top bar, and it asks first ----

newButton.addEventListener("click", () => {
  if (busy) return;
  const solved = isSolved(game);
  const under = (game.moves > 0 || game.hints > 0) && !solved;
  const n = game.puzzle.size;
  chooserTitle.textContent = under ? "Leave this puzzle?" : "New game";
  chooserText.textContent = under
    ? `Your threads on this ${n} × ${n} puzzle will be lost. Choose a size to start a new one, or keep going.`
    : "Choose a size.";
  chooserNo.textContent = solved ? "Not now" : "Keep going";
  chooserEl.hidden = false;
  if (under) chooserNo.focus();
});
chooserNo.addEventListener("click", () => {
  chooserEl.hidden = true;
});
for (const button of chooserEl.querySelectorAll<HTMLButtonElement>("[data-size]")) {
  button.addEventListener("click", () => {
    chooserEl.hidden = true;
    startNew(sizeOf(button.dataset.size));
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") chooserEl.hidden = true;
});
window.addEventListener("resize", fit);
window.addEventListener("orientationchange", fit);
window.addEventListener("pagehide", save);
if ("ResizeObserver" in window) new ResizeObserver(fit).observe(loomEl);

// ---- Load: the counts and the game in progress come back; anything invalid starts afresh ----

tally = restoreTally(stored.get(TALLY_KEY)) ?? newTally();
const asked = askedSize();
const kept = asked === null ? restore(stored.get(GAME_KEY)) : null;
begin(kept ?? newGame(makePuzzle(asked ?? SIZES[0])));
settle();
