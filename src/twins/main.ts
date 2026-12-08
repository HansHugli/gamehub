// Features line: **Twins**: turn two cards at a time to find matching pairs of shapes; 12, 20 or 30 cards, counting turns and keeping the fewest for each size, with no clock.
// Hub-card blurb: Find the pairs, in as few turns as you can.

import { lockPage, stored } from "../shell.ts";
import { FACES } from "./faces.ts";
import {
  deal,
  isSize,
  over,
  pairsFound,
  pending,
  record,
  restore,
  restoreBest,
  tap,
  type Best,
  type Game,
  type Size,
} from "./game.ts";

const GAME_KEY = "gamehub.twins.game.v1";
const BEST_KEY = "gamehub.twins.best.v1";
const GAP = 6;
/** Card height over width. */
const TALL = 1.25;
/** Columns by rows for each size, upright. */
const GRIDS: Record<Size, [number, number]> = { 12: [3, 4], 20: [4, 5], 30: [5, 6] };

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const yardEl = el("yard");
const tableEl = el("table");
const tallyEl = el("tally");
const statusEl = el("status");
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

let game: Game = restore(read(GAME_KEY)) ?? deal(12);
let best: Best = restoreBest(read(BEST_KEY));
/** What the last tap did, for the status line; not saved. */
let last: "match" | "other" = "other";
/** This game set a new best in this visit. */
let newBest = false;
let cards: HTMLButtonElement[] = [];
let fitted = "";

function save(): void {
  stored.set(GAME_KEY, JSON.stringify(game));
  stored.set(BEST_KEY, JSON.stringify(best));
}

function count(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}

function bestFor(size: Size): number | undefined {
  return best[String(size) as keyof Best];
}

// ---- drawing ----

const SVG = "http://www.w3.org/2000/svg";

function faceSvg(face: number): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  const shape = FACES[face];
  if (shape) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", shape.path);
    path.setAttribute("fill", shape.colour);
    svg.append(path);
  }
  return svg;
}

/** Lay the cards for the deal: once per deal. */
function build(): void {
  tableEl.textContent = "";
  cards = [];
  game.faces.forEach((face, i) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.dataset.i = String(i);
    card.setAttribute("role", "gridcell");
    const flip = document.createElement("span");
    flip.className = "flip";
    const back = document.createElement("span");
    back.className = "back";
    const front = document.createElement("span");
    front.className = "front";
    front.append(faceSvg(face));
    flip.append(back, front);
    card.append(flip);
    card.addEventListener("animationend", () => card.classList.remove("pop"));
    tableEl.append(card);
    cards.push(card);
  });
  fitted = "";
  fit();
}

function draw(): void {
  const finished = over(game);
  const miss = pending(game);
  cards.forEach((card, i) => {
    const found = game.matched[i] === true;
    const open = game.open.includes(i);
    card.classList.toggle("up", found || open);
    card.classList.toggle("found", found);
    card.classList.toggle("miss", miss && open);
    const name = FACES[game.faces[i] ?? -1]?.name ?? "card";
    const what = found ? `${name}, found` : open ? name : "face down";
    card.setAttribute("aria-label", `Card ${i + 1}, ${what}`);
  });
  tableEl.classList.toggle("done", finished);
  newButton.classList.toggle("ready", finished);

  const b = bestFor(game.size);
  tallyEl.textContent = `Turns ${game.turns} · ${b === undefined ? "Best: none yet" : `Best ${b}`}`;

  const pairs = game.size / 2;
  const found = pairsFound(game);
  let text: string;
  let tone = "";
  if (finished) {
    text = `All ${pairs} pairs in ${count(game.turns, "turn")}. `;
    text += newBest ? `New best for ${game.size} cards!` : `Best for ${game.size} cards: ${b ?? game.turns}.`;
    tone = "good";
  } else if (miss) {
    text = "Not a pair. Tap any card to go on.";
    tone = "note";
  } else if (game.open.length === 1) {
    text = "Now turn a second card.";
  } else if (last === "match") {
    text = `A pair! ${found} of ${pairs} found.`;
    tone = "good";
  } else if (game.turns === 0) {
    text = "Turn two cards at a time to find the pairs.";
  } else {
    text = `${found} of ${pairs} pairs found. Turn two cards.`;
  }
  statusEl.className = tone ? `status ${tone}` : "status";
  statusEl.textContent = text;
}

/** Size the cards to the room left for the table, upright or turned, whichever is bigger. */
function fit(): void {
  const room = yardEl.getBoundingClientRect();
  const key = `${Math.round(room.width)}x${Math.round(room.height)}x${game.size}`;
  if (key === fitted) return;
  fitted = key;
  const [c, r] = GRIDS[game.size];
  function widthFor(cols: number, rows: number): number {
    const byWidth = (room.width - (cols - 1) * GAP) / cols;
    const byHeight = (room.height - (rows - 1) * GAP) / rows / TALL;
    return Math.min(byWidth, byHeight);
  }
  const upright = widthFor(c, r);
  const turned = widthFor(r, c);
  const cols = turned > upright ? r : c;
  const cw = Math.floor(Math.max(30, Math.min(120, Math.max(upright, turned))));
  tableEl.style.setProperty("--cols", String(cols));
  tableEl.style.setProperty("--cw", `${cw}px`);
  tableEl.style.setProperty("--ch", `${Math.floor(cw * TALL)}px`);
  tableEl.style.setProperty("--gap", `${GAP}px`);
}

// ---- playing ----

function blocked(): boolean {
  return !chooserEl.hidden || over(game);
}

function turnCard(i: number): void {
  if (blocked()) return;
  const done = tap(game, i);
  if (!done) return;
  game = done.game;
  last = done.outcome === "match" ? "match" : "other";
  if (done.outcome === "match") {
    for (const j of game.faces.keys()) {
      if (game.matched[j] && game.faces[j] === game.faces[i]) cards[j]?.classList.add("pop");
    }
  }
  if (over(game)) {
    const was = best;
    best = record(best, game);
    newBest = best !== was;
  }
  save();
  draw();
}

function start(size: Size): void {
  game = deal(size);
  last = "other";
  newBest = false;
  build();
  save();
  draw();
}

// ---- input ----

let pressed = -1;
let pressedId = -1;

function cardAt(target: EventTarget | null): number {
  if (!(target instanceof Element)) return -1;
  const card = target.closest<HTMLElement>(".card");
  if (!card || !tableEl.contains(card)) return -1;
  return Number(card.dataset.i);
}

tableEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 && e.pointerType === "mouse") return;
  pressed = cardAt(e.target);
  pressedId = e.pointerId;
});
tableEl.addEventListener("pointerup", (e) => {
  if (e.pointerId !== pressedId) return;
  const at = cardAt(document.elementFromPoint(e.clientX, e.clientY));
  const was = pressed;
  pressed = -1;
  pressedId = -1;
  if (was >= 0 && at === was) turnCard(was);
});
tableEl.addEventListener("pointercancel", () => {
  pressed = -1;
  pressedId = -1;
});
// Enter or Space on a focused card
tableEl.addEventListener("click", (e) => {
  if (e.detail !== 0) return;
  const i = cardAt(e.target);
  if (i >= 0) turnCard(i);
});

// The only way to leave a game is the button in the top bar, and it asks first
newButton.addEventListener("click", () => {
  const under = (game.turns > 0 || game.open.length > 0) && !over(game);
  chooserText.textContent = under
    ? "A new game leaves the one you are on. It will not count."
    : "Choose how many cards.";
  chooserEl.hidden = false;
});
el<HTMLButtonElement>("chooser-no").addEventListener("click", () => {
  chooserEl.hidden = true;
});
for (const button of chooserEl.querySelectorAll<HTMLButtonElement>("[data-size]")) {
  button.addEventListener("click", () => {
    const size = Number(button.dataset.size);
    if (!isSize(size)) return;
    chooserEl.hidden = true;
    start(size);
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") chooserEl.hidden = true;
});
window.addEventListener("resize", fit);
window.addEventListener("orientationchange", fit);
if ("ResizeObserver" in window) new ResizeObserver(fit).observe(yardEl);

build();
best = record(best, game);
save();
draw();
