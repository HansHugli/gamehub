// Features line: **Plumb**: turn the pipe pieces until water from the centre reaches every one with no open ends and no loops; 5×5, 7×7 or 9×9, with undo and a hint that sets one pipe right and locks it.
// Hub-card blurb: Turn the pipes so the water reaches every one.

import { lockPage, stored } from "../shell.ts";
import {
  E,
  N,
  S,
  SIZES,
  W,
  answerMasks,
  hint,
  isSolved,
  joinedOf,
  newGame,
  restore,
  sides,
  turn,
  undo,
  type Game,
  type Kind,
  type Move,
} from "./game.ts";

const SAVE_KEY = "gamehub.plumb.game.v1";
const RECORDS_KEY = "gamehub.plumb.records.v1";
const HISTORY_MAX = 500;

interface Record_ {
  solved: number;
  /** Solved with no pipe shown. */
  unaided: number;
  /** Fewest turns for an unaided solve. */
  best: number | null;
}
type Records = Record<string, Record_>;

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const yardEl = el("yard");
const boardEl = el("board");
const statusEl = el("status");
const undoButton = el<HTMLButtonElement>("undo");
const hintButton = el<HTMLButtonElement>("hint");
const newButton = el<HTMLButtonElement>("new");
const chooserEl = el("chooser");
const chooserText = el("chooser-text");

lockPage();

// ---- saved data ----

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

function readRecords(): Records {
  const raw = read(RECORDS_KEY);
  const out: Records = {};
  for (const size of SIZES) {
    const r = typeof raw === "object" && raw !== null ? ((raw as Record<string, unknown>)[String(size)] as Partial<Record_> | undefined) : undefined;
    const ok = r && whole(r.solved) && whole(r.unaided) && (r.best === null || whole(r.best));
    out[String(size)] = ok ? { solved: r.solved!, unaided: r.unaided!, best: r.best ?? null } : { solved: 0, unaided: 0, best: null };
  }
  return out;
}

/**
 * Check a saved undo list against the game it led to, newest first, undoing as it goes. Each
 * entry must be a turn or a hint that could have made the game as it stands. Any doubt drops
 * the whole list.
 */
function checkHistory(game: Game, raw: unknown): Move[] {
  if (!Array.isArray(raw)) return [];
  const list = raw.slice(-HISTORY_MAX);
  const n = game.turns.length;
  const { kinds } = game.puzzle;
  const want = answerMasks(game.puzzle);
  let g = game;
  const out: Move[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i] as Partial<Move> | null;
    if (typeof m !== "object" || m === null) return [];
    const { cell, before, wasLocked } = m;
    if (!whole(cell) || cell >= n || !whole(before) || before > 3 || typeof wasLocked !== "boolean") return [];
    const kind = kinds[cell]!;
    const now = g.turns[cell]!;
    const lockedNow = g.locked[cell]!;
    const atAnswer = sides(kind, now) === want[cell];
    const isTurn = !lockedNow && !wasLocked && now === (before + 1) % 4;
    const isHint = lockedNow && atAnswer && (!wasLocked || sides(kind, before) === want[cell]);
    if (!isTurn && !isHint) return [];
    out.unshift({ cell, before, wasLocked });
    g = undo(g, { cell, before, wasLocked });
  }
  return out;
}

function readSaved(): { game: Game; history: Move[]; counted: boolean } | null {
  const raw = read(SAVE_KEY);
  if (typeof raw !== "object" || raw === null) return null;
  const s = raw as Record<string, unknown>;
  const game = restore(s.game);
  if (!game) return null;
  return { game, history: checkHistory(game, s.history), counted: s.counted === true };
}

const records = readRecords();
const saved = readSaved();
let game: Game = saved?.game ?? newGame(SIZES[0]);
let history: Move[] = saved?.history ?? [];
let counted = saved?.counted ?? false;
/** Each pipe's drawn angle in degrees; grows or shrinks so a turn always goes the short way. */
let angle: number[] = [];
let cells: HTMLButtonElement[] = [];
let pipes: HTMLSpanElement[] = [];
let note = "";
let busy = false;
let fitted = "";

function save(): void {
  stored.set(SAVE_KEY, JSON.stringify({ game, history, counted }));
  stored.set(RECORDS_KEY, JSON.stringify(records));
}

function count(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}

// ---- drawing ----

const SVG = "http://www.w3.org/2000/svg";
const ARM: Record<number, string> = { [N]: "M50 50V0", [E]: "M50 50H100", [S]: "M50 50V100", [W]: "M50 50H0" };
const NAMES: Record<Kind, string> = { end: "end", straight: "straight", corner: "corner", tee: "tee" };

/** A piece as drawn at turn 0; the span around it is what turns. */
function pieceSvg(kind: Kind, source: boolean): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  const mask = sides(kind, 0);
  const d = [N, E, S, W].filter((dir) => mask & dir).map((dir) => ARM[dir]).join("");
  function add(tag: string, attrs: Record<string, string>): void {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.append(node);
  }
  add("path", { class: "p-body", d });
  add("circle", { class: "p-joint", cx: "50", cy: "50", r: kind === "end" ? "19" : "13" });
  add("path", { class: "p-core", d });
  add("circle", { class: "p-core-joint", cx: "50", cy: "50", r: "4" });
  if (source) {
    add("circle", { class: "p-valve", cx: "50", cy: "50", r: "24" });
    add("circle", { class: "p-valve-hub", cx: "50", cy: "50", r: "8" });
  } else if (kind === "end") {
    add("circle", { class: "p-cap", cx: "50", cy: "50", r: "9" });
  }
  return svg;
}

/** Make the board for the puzzle: once per puzzle. */
function build(): void {
  const { size, kinds, source } = game.puzzle;
  boardEl.textContent = "";
  boardEl.style.setProperty("--n", String(size));
  boardEl.classList.remove("done");
  cells = [];
  pipes = [];
  angle = game.turns.map((t) => t * 90);
  kinds.forEach((kind, i) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cell" + (i === source ? " source" : "");
    cell.dataset.i = String(i);
    cell.setAttribute("role", "gridcell");
    const pipe = document.createElement("span");
    pipe.className = "pipe";
    pipe.style.transform = `rotate(${angle[i]}deg)`;
    pipe.append(pieceSvg(kind, i === source));
    cell.append(pipe);
    cell.addEventListener("animationend", () => cell.classList.remove("no", "shown"));
    boardEl.append(cell);
    cells.push(cell);
    pipes.push(pipe);
  });
  fitted = "";
  fit();
}

function setAngle(i: number, deg: number): void {
  angle[i] = deg;
  const pipe = pipes[i];
  if (pipe) pipe.style.transform = `rotate(${deg}deg)`;
}

function draw(): void {
  const { size, kinds, source } = game.puzzle;
  const wet = joinedOf(game);
  const finished = isSolved(game);
  cells.forEach((cell, i) => {
    const on = wet.has(i);
    const locked = game.locked[i] === true;
    cell.classList.toggle("on", on);
    cell.classList.toggle("locked", locked);
    const kind = kinds[i]!;
    const r = Math.floor(i / size) + 1;
    const c = (i % size) + 1;
    cell.setAttribute("aria-label", `Row ${r}, column ${c}: ${i === source ? "valve, " : ""}${NAMES[kind]}${on ? ", has water" : ""}${locked ? ", set" : ""}`);
  });
  boardEl.classList.toggle("done", finished);
  undoButton.disabled = busy || finished || history.length === 0;
  hintButton.disabled = busy || finished;
  newButton.classList.toggle("ready", finished);
  const n = size * size;
  if (busy) {
    statusEl.className = "status";
    statusEl.textContent = "Laying pipes…";
  } else if (finished) {
    const r = records[String(size)]!;
    const label = `${size} × ${size}`;
    let text = `Water reaches every pipe in ${count(game.moves, "turn")}`;
    text += game.hints ? `, with ${count(game.hints, "pipe")} shown.` : ".";
    if (r.best !== null) text += ` Best for ${label}: ${count(r.best, "turn")}.`;
    statusEl.className = "status good";
    statusEl.textContent = text;
  } else if (note) {
    statusEl.className = "status note";
    statusEl.textContent = note;
  } else if (game.moves === 0 && game.hints === 0) {
    statusEl.className = "status";
    statusEl.textContent = "Tap a pipe to turn it. Bring water from the brass valve to every pipe, with no open ends.";
  } else {
    statusEl.className = "status";
    statusEl.textContent = `${count(game.moves, "turn")} so far. ${wet.size} of ${n} pipes have water.`;
  }
}

/** Size the squares to the room left for the board. */
function fit(): void {
  const room = yardEl.getBoundingClientRect();
  const size = game.puzzle.size;
  const key = `${Math.round(room.width)}x${Math.round(room.height)}x${size}`;
  if (key === fitted) return;
  fitted = key;
  // The board's padding (2 × 4 px) and the 1 px grout between squares
  const free = Math.min(room.width, room.height) - 8 - (size - 1);
  const cell = Math.floor(Math.max(26, Math.min(64, free / size)));
  boardEl.style.setProperty("--cell", `${cell}px`);
}

function restartAnimation(cell: HTMLElement, cls: string): void {
  cell.classList.remove(cls);
  void cell.offsetWidth;
  cell.classList.add(cls);
}

// ---- playing ----

function settle(): void {
  if (counted || !isSolved(game)) return;
  counted = true;
  const r = records[String(game.puzzle.size)]!;
  r.solved++;
  if (game.hints === 0) {
    r.unaided++;
    r.best = r.best === null ? game.moves : Math.min(r.best, game.moves);
  }
}

function remember(move: Move): void {
  history.push(move);
  if (history.length > HISTORY_MAX) history.shift();
}

function blocked(): boolean {
  return busy || !chooserEl.hidden || isSolved(game);
}

function tap(i: number): void {
  if (blocked()) return;
  const cell = cells[i];
  if (!cell) return;
  if (game.locked[i]) {
    note = "That pipe is set; Undo frees it.";
    restartAnimation(cell, "no");
    draw();
    return;
  }
  const done = turn(game, i);
  if (!done) return;
  game = done.game;
  remember(done.move);
  note = "";
  setAngle(i, (angle[i] ?? 0) + 90);
  settle();
  save();
  draw();
}

function takeBack(): void {
  if (blocked()) return;
  const move = history.pop();
  if (!move) return;
  const now = game.turns[move.cell]!;
  game = undo(game, move);
  // Turn back the other way, by as many quarters as it went
  setAngle(move.cell, (angle[move.cell] ?? 0) - ((now - move.before + 4) % 4) * 90);
  note = "";
  save();
  draw();
}

function showPipe(): void {
  if (blocked()) return;
  const done = hint(game);
  if (!done) {
    note = "Every pipe that can turn is already right.";
    draw();
    return;
  }
  const i = done.move.cell;
  const before = game.turns[i]!;
  game = done.game;
  remember(done.move);
  setAngle(i, (angle[i] ?? 0) + ((game.turns[i]! - before + 4) % 4) * 90);
  note = "That pipe is set now.";
  const cell = cells[i];
  if (cell) restartAnimation(cell, "shown");
  settle();
  save();
  draw();
}

function start(size: number): void {
  busy = true;
  note = "";
  draw();
  // Let the dialog close and the line show before the pipes are laid
  window.setTimeout(() => {
    game = newGame(size);
    history = [];
    counted = false;
    busy = false;
    build();
    save();
    draw();
  }, 0);
}

// ---- input ----

let pressed = -1;
let pressedId = -1;

function cellAt(target: EventTarget | null): number {
  if (!(target instanceof Element)) return -1;
  const cell = target.closest<HTMLElement>(".cell");
  if (!cell || !boardEl.contains(cell)) return -1;
  return Number(cell.dataset.i);
}

boardEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 && e.pointerType === "mouse") return;
  pressed = cellAt(e.target);
  pressedId = e.pointerId;
});
boardEl.addEventListener("pointerup", (e) => {
  if (e.pointerId !== pressedId) return;
  const at = cellAt(document.elementFromPoint(e.clientX, e.clientY));
  const was = pressed;
  pressed = -1;
  pressedId = -1;
  if (was >= 0 && at === was) tap(was);
});
boardEl.addEventListener("pointercancel", () => {
  pressed = -1;
  pressedId = -1;
});
// Enter or Space on a focused square
boardEl.addEventListener("click", (e) => {
  if (e.detail !== 0) return;
  const i = cellAt(e.target);
  if (i >= 0) tap(i);
});

undoButton.addEventListener("click", takeBack);
hintButton.addEventListener("click", showPipe);

// The only way to drop a puzzle is the button in the top bar, and it always asks first
newButton.addEventListener("click", () => {
  if (busy) return;
  const under = (game.moves > 0 || game.hints > 0) && !isSolved(game);
  chooserText.textContent = under ? "Choosing a size leaves the puzzle you are on. It will not come back." : "Choose a size.";
  chooserEl.hidden = false;
});
el<HTMLButtonElement>("chooser-no").addEventListener("click", () => {
  chooserEl.hidden = true;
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
if ("ResizeObserver" in window) new ResizeObserver(fit).observe(yardEl);

build();
settle();
save();
draw();
