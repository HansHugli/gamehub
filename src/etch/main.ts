// Features: **Etch**: a picture logic puzzle on 5 × 5, 10 × 10 or 15 × 15; fill squares and mark them empty until every row and column matches its clue, with done lines, undo and a hint that explains itself.
// Hub card: Ink the squares the numbers ask for and a picture appears.

import { lockPage, stored } from "../shell.ts";
import {
  EMPTY,
  FILLED,
  SIZES,
  UNKNOWN,
  clues,
  complete,
  hint,
  hintText,
  isSize,
  lineDone,
  makePuzzle,
  newGame,
  puzzles,
  restore,
  set,
  undo,
  type Cell,
  type Clues,
  type Game,
} from "./game.ts";
import { CLUE_FONT, CLUE_GAP, CLUE_LINE, GUTTER_PAD, SIDE, layout } from "./layout.ts";
import { axisOf, strokeCells, strokeChanges, target, type Axis, type Mode } from "./stroke.ts";

const SAVE_KEY = "gamehub.etch.game.v1";
const RECORDS_KEY = "gamehub.etch.records.v1";

/** A game under way, how many hints it took, and whether its finish is already in the records. */
interface Play {
  game: Game;
  hints: number;
  counted: boolean;
}
/** Per size: pictures finished, and finished without a hint. */
interface SizeRecord {
  solved: number;
  unaided: number;
}
interface Records {
  sizes: { [size: number]: SizeRecord };
  /** The built-in pictures already dealt, so the next game of a size is a new one. */
  drawn: string[];
}

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const bodyEl = document.body;
const fieldEl = el("field");
const boardEl = el("board");
const statusEl = el("status");
const toolsEl = el("tools");
const fillButton = el<HTMLButtonElement>("mode-fill");
const markButton = el<HTMLButtonElement>("mode-mark");
const undoButton = el<HTMLButtonElement>("undo");
const hintButton = el<HTMLButtonElement>("hint");
const newButton = el<HTMLButtonElement>("new");
const chooserEl = el("chooser");
const chooserText = el("chooser-text");
const restartButton = el<HTMLButtonElement>("restart");

lockPage();

// The drawing takes its clue measures from the same constants as the sums in layout.ts
bodyEl.style.setProperty("--clue-font", `${CLUE_FONT}px`);
bodyEl.style.setProperty("--clue-gap", `${CLUE_GAP}px`);
bodyEl.style.setProperty("--clue-line", `${CLUE_LINE}px`);
bodyEl.style.setProperty("--gutter-pad", `${GUTTER_PAD}px`);
bodyEl.style.setProperty("--side", `${SIDE}px`);

// ---- saving ----

function read(key: string): unknown {
  try {
    return JSON.parse(stored.get(key) ?? "null");
  } catch {
    return null;
  }
}
function whole(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0;
}
function readPlay(): Play | null {
  const p = read(SAVE_KEY);
  if (typeof p !== "object" || p === null || Array.isArray(p)) return null;
  const s = p as { game?: unknown; hints?: unknown; counted?: unknown };
  if (!whole(s.hints) || typeof s.counted !== "boolean") return null;
  const game = restore(s.game);
  if (!game) return null;
  return { game, hints: s.hints, counted: s.counted };
}
function readRecords(): Records {
  const r = read(RECORDS_KEY);
  const o = typeof r === "object" && r !== null && !Array.isArray(r) ? (r as { [k: string]: unknown }) : {};
  const given = typeof o.sizes === "object" && o.sizes !== null ? (o.sizes as { [k: string]: unknown }) : {};
  const sizes: { [size: number]: SizeRecord } = {};
  for (const size of SIZES) {
    const e = given[String(size)];
    const x = typeof e === "object" && e !== null ? (e as { [k: string]: unknown }) : null;
    sizes[size] =
      x && whole(x.solved) && whole(x.unaided) && x.unaided <= x.solved ? { solved: x.solved, unaided: x.unaided } : { solved: 0, unaided: 0 };
  }
  const names = new Set(puzzles().map((p) => p.name));
  const drawn = Array.isArray(o.drawn) ? o.drawn.filter((n): n is string => typeof n === "string" && names.has(n)) : [];
  return { sizes, drawn: [...new Set(drawn)] };
}

const records = readRecords();

/** A new game of a size: the next built-in picture not yet dealt, then made ones. */
function fresh(size: number): Play {
  const s = isSize(size) ? size : 5;
  const next = puzzles().find((p) => p.size === s && !records.drawn.includes(p.name));
  if (next) records.drawn.push(next.name);
  return { game: newGame(next ?? makePuzzle(s)), hints: 0, counted: false };
}

let play: Play = readPlay() ?? fresh(5);
/** The clues of the game, worked out once per game. */
let shownClues: Clues = clues(play.game.solution, play.game.size);
/** What a tap puts down. */
let mode: Mode = "fill";
/** The square the hint points at, until the next action. */
let marked = -1;
/** A stroke under way: where it began, what it sets, the line it keeps to and what it would change. */
let stroke: { pointer: number; start: number; state: Cell; axis: Axis | null; changes: number[] } | null = null;
/** The squares and clues as built for the game. */
let squares: HTMLButtonElement[] = [];
let rowClues: HTMLElement[] = [];
let colClues: HTMLElement[] = [];

function save(): void {
  stored.set(SAVE_KEY, JSON.stringify(play));
  stored.set(RECORDS_KEY, JSON.stringify(records));
}
function count(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}
function place(i: number): string {
  const size = play.game.size;
  return `Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`;
}
function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// ---- drawing ----

function clueCell(kind: "row" | "col", numbers: readonly number[], k: number): HTMLElement {
  const box = document.createElement("div");
  box.className = `clue ${kind}${k % 2 === 1 ? " band" : ""}`;
  const shown = numbers.length === 0 ? [0] : numbers;
  for (const n of shown) {
    const span = document.createElement("span");
    span.textContent = String(n);
    box.append(span);
  }
  box.setAttribute("aria-label", `${kind === "row" ? "Row" : "Column"} ${k + 1} clue: ${shown.join(", ")}`);
  if (kind === "row") {
    box.style.gridRow = String(k + 2);
    box.style.gridColumn = "1";
  } else {
    box.style.gridRow = "1";
    box.style.gridColumn = String(k + 2);
  }
  return box;
}

/** Make the clues and one button per square; done once for each game. */
function build(): void {
  const size = play.game.size;
  shownClues = clues(play.game.solution, size);
  boardEl.textContent = "";
  boardEl.style.setProperty("--size", String(size));
  const corner = document.createElement("div");
  corner.className = "corner";
  boardEl.append(corner);
  colClues = shownClues.cols.map((c, k) => clueCell("col", c, k));
  rowClues = shownClues.rows.map((c, k) => clueCell("row", c, k));
  boardEl.append(...colClues, ...rowClues);
  squares = [];
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size);
    const c = i % size;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sq";
    if (r === 0) b.classList.add("top");
    if (c === 0) b.classList.add("left");
    if (c === size - 1) b.classList.add("last-r");
    else if (size > 5 && c % 5 === 4) b.classList.add("five-r");
    if (r === size - 1) b.classList.add("last-b");
    else if (size > 5 && r % 5 === 4) b.classList.add("five-b");
    b.dataset.i = String(i);
    b.style.gridRow = String(r + 2);
    b.style.gridColumn = String(c + 2);
    boardEl.append(b);
    squares.push(b);
  }
  lastFit = "";
}

const STATE_WORD = ["unknown", "filled", "marked empty"];

/** Show the squares, with a stroke under way drawn as if it were done. */
function paint(): void {
  const game = play.game;
  const preview = new Map<number, Cell>();
  if (stroke) for (const i of stroke.changes) preview.set(i, stroke.state);
  squares.forEach((b, i) => {
    const v = preview.get(i) ?? game.cells[i] ?? UNKNOWN;
    b.classList.toggle("filled", v === FILLED);
    b.classList.toggle("empty", v === EMPTY);
    b.classList.toggle("hint", i === marked);
    const label = `${place(i)}, ${STATE_WORD[v]}`;
    b.setAttribute("aria-label", i === marked ? `${label}, the hint points here` : label);
  });
}

function draw(note = ""): void {
  const game = play.game;
  const finished = complete(game);
  if (marked >= 0 && game.cells[marked] === undefined) marked = -1;
  paint();
  const size = game.size;
  rowClues.forEach((c, k) => c.classList.toggle("done", lineDone(game, k)));
  colClues.forEach((c, k) => c.classList.toggle("done", lineDone(game, size + k)));
  fillButton.setAttribute("aria-pressed", String(mode === "fill"));
  markButton.setAttribute("aria-pressed", String(mode === "mark"));
  toolsEl.hidden = finished;
  undoButton.disabled = game.history.length === 0;
  newButton.classList.toggle("ready", finished);

  if (finished) {
    const rec = play.game.size in records.sizes ? records.sizes[play.game.size]! : { solved: 0, unaided: 0 };
    const what = game.name ? `Picture complete: ${game.name}!` : "Picture complete!";
    const helped = play.hints ? `${count(play.hints, "hint")} used.` : "No hints.";
    statusEl.className = "status good";
    statusEl.textContent = `${what} ${helped} ${size} × ${size}: ${rec.solved} done, ${rec.unaided} without a hint. New game is in the top bar.`;
  } else if (note) {
    statusEl.className = "status";
    statusEl.textContent = note;
  } else {
    statusEl.className = "status";
    statusEl.textContent =
      game.history.length === 0
        ? "Fill squares so every row and column matches its numbers."
        : mode === "fill"
          ? "Filling. Drag to fill a line of squares."
          : "Marking empty. Drag to mark a line of squares.";
  }
}

let lastFit = "";
/** Size the board to the room; a report of the same room changes nothing. */
function fit(): void {
  const w = fieldEl.clientWidth;
  const h = fieldEl.clientHeight;
  const key = `${w}x${h}x${play.game.size}`;
  if (key === lastFit) return;
  lastFit = key;
  const l = layout(shownClues, play.game.size, w, h);
  boardEl.style.setProperty("--cell", `${l.cell}px`);
  boardEl.style.setProperty("--row-gutter", `${l.rowGutter}px`);
  boardEl.style.setProperty("--col-gutter", `${l.colGutter}px`);
  fieldEl.classList.toggle("tall", !l.fits || !l.fitsHeight);
}

// ---- playing ----

function busy(): boolean {
  return !chooserEl.hidden || complete(play.game);
}

/** Put an action into the game and count a finish the first time. */
function commit(indexes: readonly number[], state: Cell): void {
  if (indexes.length === 0) return draw();
  play.game = set(play.game, indexes, state);
  marked = -1;
  if (complete(play.game) && !play.counted) {
    play.counted = true;
    const rec = records.sizes[play.game.size];
    if (rec) {
      rec.solved++;
      if (play.hints === 0) rec.unaided++;
    }
    if (play.game.name && !records.drawn.includes(play.game.name)) records.drawn.push(play.game.name);
  }
  save();
  draw();
}

function tapSquare(i: number): void {
  if (busy()) return;
  const now = play.game.cells[i];
  if (now === undefined) return;
  commit(strokeChanges(play.game.cells, [i], mode, target(mode, now)), target(mode, now));
}

function takeBack(): void {
  if (busy() || play.game.history.length === 0) return;
  play.game = undo(play.game);
  marked = -1;
  save();
  draw();
}

/** Point at one square and say why; the player sets it. */
function showSquare(): void {
  if (busy()) return;
  const h = hint(play.game);
  if (!h) return draw();
  if (marked !== h.index) play.hints++;
  marked = h.index;
  save();
  draw(`${place(h.index)}: ${lowerFirst(hintText(h))}`);
}

function setMode(m: Mode): void {
  mode = m;
  draw();
}

function start(size: number): void {
  play = fresh(size);
  marked = -1;
  stroke = null;
  build();
  save();
  fit();
  draw();
}

function squareAt(t: EventTarget | null): number {
  if (!(t instanceof Element)) return -1;
  const sq = t.closest(".sq");
  if (!(sq instanceof HTMLElement) || !boardEl.contains(sq)) return -1;
  const i = Number(sq.dataset.i);
  return Number.isInteger(i) ? i : -1;
}

// A stroke: press on a square, drag along its row or column, lift to put it down as one action
boardEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || stroke || busy()) return;
  const i = squareAt(e.target);
  const now = play.game.cells[i];
  if (i < 0 || now === undefined) return;
  e.preventDefault();
  const state = target(mode, now);
  stroke = { pointer: e.pointerId, start: i, state, axis: null, changes: strokeChanges(play.game.cells, [i], mode, state) };
  try {
    boardEl.setPointerCapture(e.pointerId);
  } catch {
    /* the moves still arrive while over the board */
  }
  paint();
});
boardEl.addEventListener("pointermove", (e) => {
  if (!stroke || stroke.pointer !== e.pointerId) return;
  const here = squareAt(document.elementFromPoint(e.clientX, e.clientY));
  if (here < 0) return;
  const size = play.game.size;
  if (!stroke.axis) stroke.axis = axisOf(stroke.start, here, size);
  const covered = strokeCells(stroke.start, here, size, stroke.axis);
  const changes = strokeChanges(play.game.cells, covered, mode, stroke.state);
  if (changes.join() === stroke.changes.join()) return;
  stroke.changes = changes;
  paint();
});
function endStroke(e: PointerEvent): void {
  if (!stroke || stroke.pointer !== e.pointerId) return;
  const s = stroke;
  stroke = null;
  commit(s.changes, s.state);
}
boardEl.addEventListener("pointerup", endStroke);
boardEl.addEventListener("pointercancel", (e) => {
  if (!stroke || stroke.pointer !== e.pointerId) return;
  stroke = null;
  paint();
});
boardEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const i = squareAt(e.target);
  if (i < 0) return;
  e.preventDefault();
  if (!e.repeat) tapSquare(i);
});
// Pointer clicks are handled as strokes; a click with no pointer behind it (a screen reader) is a tap
boardEl.addEventListener("click", (e) => {
  if (e.detail !== 0) return;
  const i = squareAt(e.target);
  if (i >= 0) tapSquare(i);
});

fillButton.addEventListener("click", () => setMode("fill"));
markButton.addEventListener("click", () => setMode("mark"));
undoButton.addEventListener("click", takeBack);
hintButton.addEventListener("click", showSquare);

// The only way to leave a game is the button in the top bar, and it asks first when one is under way
newButton.addEventListener("click", () => {
  const under = play.game.history.length > 0 && !complete(play.game);
  chooserText.textContent = under ? "Choosing a size leaves this picture; it will not come back." : "Choose a size.";
  restartButton.hidden = !under;
  stroke = null;
  chooserEl.hidden = false;
  paint();
});
el<HTMLButtonElement>("chooser-no").addEventListener("click", () => {
  chooserEl.hidden = true;
});
restartButton.addEventListener("click", () => {
  chooserEl.hidden = true;
  play = { game: newGame({ size: play.game.size, solution: play.game.solution, name: play.game.name }), hints: 0, counted: false };
  marked = -1;
  save();
  draw();
});
for (const button of chooserEl.querySelectorAll<HTMLButtonElement>("[data-size]")) {
  button.addEventListener("click", () => {
    chooserEl.hidden = true;
    start(Number(button.dataset.size));
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") chooserEl.hidden = true;
});
window.addEventListener("resize", fit);
window.addEventListener("orientationchange", fit);
if ("ResizeObserver" in window) new ResizeObserver(fit).observe(fieldEl);

build();
save();
fit();
draw();
