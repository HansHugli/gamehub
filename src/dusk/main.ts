// Features: **Dusk**: a lights-out puzzle on 4 × 4, 5 × 5 or 6 × 6; a tap flips a light and its four neighbours, put them all out in as few taps as the par, with undo and a hint.
// Hub card: Put every light out. Each tap flips a light and its neighbours; can you match the par?

import { lockPage, stored } from "../shell.ts";
import { SIZES, done, hint, isSize, makePuzzle, restore, tap, undo, type Game } from "./game.ts";
import { cellSize } from "./fit.ts";

const SAVE_KEY = "gamehub.dusk.game.v1";
const RECORDS_KEY = "gamehub.dusk.records.v1";

/** A game under way, how many lights were shown, and whether its solve is already in the records. */
interface Play {
  game: Game;
  shown: number;
  counted: boolean;
}
/** Per size: games solved, solved at par without a hint, and the fewest taps over par (null: none yet). */
interface SizeRecord {
  solved: number;
  atPar: number;
  fewest: number | null;
}
type Records = { [size: number]: SizeRecord };

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const fieldEl = el("field");
const lightsEl = el("lights");
const tallyEl = el("tally");
const statusEl = el("status");
const toolsEl = el("tools");
const undoButton = el<HTMLButtonElement>("undo");
const hintButton = el<HTMLButtonElement>("hint");
const newButton = el<HTMLButtonElement>("new");
const chooserEl = el("chooser");
const chooserText = el("chooser-text");
const restartButton = el<HTMLButtonElement>("restart");

lockPage();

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
  if (typeof p !== "object" || p === null) return null;
  const s = p as { game?: unknown; shown?: unknown; counted?: unknown };
  const game = restore(s.game);
  if (!game || !whole(s.shown) || typeof s.counted !== "boolean") return null;
  return { game, shown: s.shown, counted: s.counted };
}
function readRecords(): Records {
  const r = read(RECORDS_KEY);
  const out: Records = {};
  for (const size of SIZES) {
    const e = typeof r === "object" && r !== null ? (r as { [k: string]: unknown })[String(size)] : null;
    const x = typeof e === "object" && e !== null ? (e as { [k: string]: unknown }) : null;
    out[size] =
      x && whole(x.solved) && whole(x.atPar) && x.atPar <= x.solved && (x.fewest === null || whole(x.fewest))
        ? { solved: x.solved, atPar: x.atPar, fewest: x.fewest as number | null }
        : { solved: 0, atPar: 0, fewest: null };
  }
  return out;
}
function fresh(size: number): Play {
  return { game: makePuzzle(size), shown: 0, counted: false };
}

const records = readRecords();
let play: Play = readPlay() ?? fresh(5);
/** The light the hint points at, until the next tap or undo. */
let marked = -1;
/** Where a press began, so a finger that slides off a light does not tap it. */
let pressed: { cell: number; pointer: number } | null = null;
/** The cells as built for the game's size. */
let cells: HTMLButtonElement[] = [];

function save(): void {
  stored.set(SAVE_KEY, JSON.stringify(play));
  stored.set(RECORDS_KEY, JSON.stringify(records));
}
function count(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}
function place(i: number): string {
  const size = play.game.size;
  return `row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`;
}

// ---- drawing ----

/** Make one button per light; done once for each new game. */
function build(): void {
  const size = play.game.size;
  lightsEl.textContent = "";
  lightsEl.style.setProperty("--size", String(size));
  cells = [];
  for (let i = 0; i < size * size; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "light";
    b.dataset.i = String(i);
    lightsEl.append(b);
    cells.push(b);
  }
}

function draw(note = ""): void {
  const game = play.game;
  const finished = done(game);
  if (marked >= 0 && game.lights[marked] === undefined) marked = -1;
  cells.forEach((b, i) => {
    const on = game.lights[i] === 1;
    b.classList.toggle("on", on);
    b.classList.toggle("hint", i === marked);
    const label = `Row ${Math.floor(i / game.size) + 1}, column ${(i % game.size) + 1}, ${on ? "on" : "off"}`;
    b.setAttribute("aria-label", i === marked ? `${label}, try this one` : label);
  });
  lightsEl.classList.toggle("dark", finished);
  tallyEl.innerHTML = "";
  const taps = document.createElement("span");
  taps.textContent = `Taps ${game.taps.length}`;
  const sep = document.createElement("span");
  sep.className = "sep";
  sep.textContent = "·";
  const par = document.createElement("span");
  par.textContent = `Par ${game.par}`;
  tallyEl.append(taps, sep, par);

  toolsEl.hidden = finished;
  undoButton.disabled = game.taps.length === 0;
  newButton.classList.toggle("ready", finished);

  if (finished) {
    const n = game.taps.length;
    const over = n - game.par;
    const rec = records[game.size]!;
    const how = over <= 0 ? ": on par!" : `, ${over} over par`;
    const helped = play.shown ? `, ${count(play.shown, "light")} shown` : "";
    statusEl.className = "status good";
    statusEl.textContent = `All dark in ${count(n, "tap")}${how}${helped}. ${game.size} × ${game.size}: ${rec.atPar} of ${rec.solved} at par. New game is in the top bar.`;
  } else if (note) {
    statusEl.className = "status";
    statusEl.textContent = note;
  } else {
    statusEl.className = "status";
    statusEl.textContent =
      game.taps.length === 0 ? "Tap a light to flip it and the lights beside it. Put them all out." : `${count(game.taps.length, "tap")} so far.`;
  }
}

let lastFit = "";
/** Size the lights to the room; a report of the same room changes nothing. */
function fit(): void {
  const room = fieldEl.getBoundingClientRect();
  const key = `${Math.round(room.width)}x${Math.round(room.height)}x${play.game.size}`;
  if (key === lastFit) return;
  lastFit = key;
  lightsEl.style.setProperty("--cell", `${cellSize(room.width, room.height, play.game.size)}px`);
}

// ---- playing ----

function busy(): boolean {
  return !chooserEl.hidden || done(play.game);
}

function tapLight(i: number): void {
  if (busy()) return;
  play.game = tap(play.game, i);
  marked = -1;
  if (done(play.game) && !play.counted) {
    play.counted = true;
    const rec = records[play.game.size]!;
    const over = play.game.taps.length - play.game.par;
    rec.solved++;
    if (over <= 0 && play.shown === 0) rec.atPar++;
    if (play.shown === 0) rec.fewest = rec.fewest === null ? Math.max(0, over) : Math.min(rec.fewest, Math.max(0, over));
  }
  save();
  draw();
}

function takeBack(): void {
  if (busy() || play.game.taps.length === 0) return;
  play.game = undo(play.game);
  marked = -1;
  save();
  draw();
}

/** Point at one light of a shortest way out from here; the player taps it. */
function showLight(): void {
  if (busy()) return;
  const i = hint(play.game);
  if (i === null) return draw();
  if (marked !== i) play.shown++;
  marked = i;
  save();
  draw(`Try ${place(i)}.`);
}

function start(size: number): void {
  play = fresh(isSize(size) ? size : 5);
  marked = -1;
  build();
  save();
  fit();
  draw();
}

function cellAt(target: EventTarget | null): number {
  if (!(target instanceof Element)) return -1;
  const light = target.closest(".light");
  if (!(light instanceof HTMLElement) || !lightsEl.contains(light)) return -1;
  const i = Number(light.dataset.i);
  return Number.isInteger(i) ? i : -1;
}

// A tap is a press and a lift on the same light, by finger, pen or mouse
lightsEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const i = cellAt(e.target);
  pressed = i >= 0 ? { cell: i, pointer: e.pointerId } : null;
});
lightsEl.addEventListener("pointerup", (e) => {
  const was = pressed;
  pressed = null;
  if (!was || was.pointer !== e.pointerId) return;
  // On touch the lift is reported to the light the press began on, so look at what is under it
  if (cellAt(document.elementFromPoint(e.clientX, e.clientY)) === was.cell) tapLight(was.cell);
});
lightsEl.addEventListener("pointercancel", () => {
  pressed = null;
});
lightsEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const i = cellAt(e.target);
  if (i < 0) return;
  e.preventDefault();
  if (!e.repeat) tapLight(i);
});

undoButton.addEventListener("click", takeBack);
hintButton.addEventListener("click", showLight);

// The only way to leave a game is the button in the top bar, and it always asks what you want
newButton.addEventListener("click", () => {
  const under = play.game.taps.length > 0 && !done(play.game);
  chooserText.textContent = under ? "Choosing a size leaves this game; it will not come back." : "Choose a size.";
  restartButton.hidden = !under;
  chooserEl.hidden = false;
});
el<HTMLButtonElement>("chooser-no").addEventListener("click", () => {
  chooserEl.hidden = true;
});
restartButton.addEventListener("click", () => {
  chooserEl.hidden = true;
  play = { game: { ...play.game, lights: play.game.start.slice(), taps: [] }, shown: 0, counted: false };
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
