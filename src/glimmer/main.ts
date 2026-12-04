import { lockPage, stored } from "../shell.ts";
import {
  CELLS,
  PRISM,
  SIZE,
  adjacent,
  cageChanceAt,
  colOf,
  coloursAt,
  enter,
  hint,
  levelStart,
  newGame,
  play,
  restore,
  restoreList,
  rowOf,
  shufflesEarned,
  type Blast,
  type BlastKind,
  type Entry,
  type Game,
  type Piece,
  type Step,
  type Turn,
} from "./game.ts";

const SAVE_KEY = "gamehub.glimmer.game.v1";
const SCORES_KEY = "gamehub.glimmer.scores.v1";

/** The game under way, the time played, and whether it has gone into the list yet. */
interface Saved {
  game: Game;
  seconds: number;
  entered: boolean;
}

const COLOURS = ["#ef4b5a", "#f5902a", "#f7d046", "#33b36b", "#3f7ff0", "#9a5cf0", "#e3e9f3", "#f06fb9"];
/** One shape per colour, so pieces can be told apart without colour too. */
const SHAPES = [
  "M50 5 L93 50 L50 95 L7 50Z",
  "M50 5 L89 27.5 L89 72.5 L50 95 L11 72.5 L11 27.5Z",
  "M50 7 Q54 7 56 11 L93 84 Q95 90 89 91 L11 91 Q5 90 7 84 L44 11 Q46 7 50 7Z",
  "M20 9 H80 L91 20 V80 L80 91 H20 L9 80 V20Z",
  "M50 7 A43 43 0 1 1 49.9 7Z",
  "M50 5 L93 37 L77 91 L23 91 L7 37Z",
  "M50 5 C58 18 85 45 85 63 A35 35 0 0 1 15 63 C15 45 42 18 50 5Z",
  "M50 91 C22 70 6 54 6 34 A22 22 0 0 1 50 22 A22 22 0 0 1 94 34 C94 54 78 70 50 91Z",
];
const SHINE = "M27 30 Q36 15 54 17 Q41 25 33 40 Q27 38 27 30Z";

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const climbEl = el("climb");
const frameEl = el("frame");
const wellEl = el("well");
const fxEl = el("fx");
const statusEl = el("status");
const levelEl = el("level");
const scoreEl = el("score");
const bestEl = el("best");
const timeEl = el("time");
const meterEl = el("meter");
const toNextEl = el("to-next");
const newButton = el<HTMLButtonElement>("new");
const hintButton = el<HTMLButtonElement>("hint");
const confirmEl = el("confirm");
const scoresEl = el("scores");
const rulesEl = el("rules");

lockPage();

// The colours' gradients, shared by every piece
document.body.insertAdjacentHTML(
  "beforeend",
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${COLOURS.map(
    (c, i) => `<linearGradient id="g${i}" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="${mix(c, "#ffffff", 0.45)}"/><stop offset="0.55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, "#000000", 0.3)}"/></linearGradient><clipPath id="k${i}"><path d="${SHAPES[i]}"/></clipPath>`,
  ).join("")}</defs></svg>`,
);

function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

// ---------- what is kept between visits ----------

function read(key: string): unknown {
  try {
    return JSON.parse(stored.get(key) ?? "null");
  } catch {
    return null;
  }
}
function readSaved(): Saved | null {
  const s = read(SAVE_KEY) as Partial<Saved> | null;
  if (!s) return null;
  const game = restore(s.game);
  if (!game) return null;
  const seconds = typeof s.seconds === "number" && s.seconds >= 0 && s.seconds < 1e7 ? Math.floor(s.seconds) : 0;
  return { game, seconds, entered: s.entered === true };
}

let scores: Entry[] = restoreList(read(SCORES_KEY));
const first = readSaved();
let game: Game = first?.game ?? newGame(Math.random);
let entered = first?.entered ?? false;
/** Time played, in ms, not counting the stretch since `since`. */
let played = (first?.seconds ?? 0) * 1000;
/** When the clock was last started, or 0 while it is stopped. */
let since = 0;
/** The clock has been started: the first move has been made. */
let started = (first?.game.moves ?? 0) > 0;
/** Where the last entry landed in the list, to mark it. */
let lastPlace = -1;

function seconds(): number {
  return Math.floor((played + (since ? performance.now() - since : 0)) / 1000);
}
function save(): void {
  stored.set(SAVE_KEY, JSON.stringify({ game, seconds: seconds(), entered }));
}
function saveScores(): void {
  stored.set(SCORES_KEY, JSON.stringify(scores));
}

// ---------- the clock ----------

function dialogOpen(): boolean {
  return !confirmEl.hidden || !scoresEl.hidden || !rulesEl.hidden;
}
/** The clock runs from the first move, while the page is in sight and no question is asked. */
function clock(): void {
  const now = performance.now();
  if (since) played += now - since;
  since = started && !game.over && !document.hidden && !dialogOpen() ? now : 0;
  timeEl.textContent = clockText(seconds());
}
function clockText(total: number): string {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

// ---------- pieces on the screen ----------

let cellPx = 40;
const gems = new Map<number, HTMLElement>();
const cursor = document.createElement("div");
cursor.className = "cursor";
cursor.hidden = true;
fxEl.append(cursor);

function pieceClass(piece: Piece): string {
  return `gem c${Math.max(0, piece.colour)} p${piece.power}${piece.caged ? " caged" : ""}`;
}
function makeGem(piece: Piece): HTMLElement {
  const gem = document.createElement("div");
  gem.className = pieceClass(piece);
  const face =
    piece.power === PRISM
      ? `<i class="orb"></i>`
      : `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="face" d="${SHAPES[piece.colour]}" fill="url(#g${piece.colour})"/><path class="shine" d="${SHINE}" clip-path="url(#k${piece.colour})"/></svg>`;
  gem.innerHTML = `<div class="body"><i class="aura"></i>${face}<i class="cage"></i></div>`;
  gems.set(piece.id, gem);
  wellEl.append(gem);
  return gem;
}
function place(gem: HTMLElement, x: number, y: number, ms?: number, easing?: string): void {
  gem.style.transitionDuration = ms === undefined ? "" : `${ms}ms`;
  gem.style.transitionTimingFunction = easing ?? "";
  gem.style.transform = `translate3d(${x * cellPx}px, ${y * cellPx}px, 0)`;
}
function placeAt(gem: HTMLElement, cell: number, ms?: number, easing?: string): void {
  place(gem, colOf(cell), rowOf(cell), ms, easing);
}
/** Makes the screen match the board: every piece in its place, nothing else. */
function sync(board: readonly Piece[]): void {
  const keep = new Set<number>();
  board.forEach((piece, cell) => {
    keep.add(piece.id);
    const gem = gems.get(piece.id) ?? makeGem(piece);
    gem.className = pieceClass(piece);
    placeAt(gem, cell, 0);
  });
  for (const [id, gem] of gems) {
    if (!keep.has(id)) {
      gem.remove();
      gems.delete(id);
    }
  }
}
function centre(cell: number): { x: number; y: number } {
  return { x: (colOf(cell) + 0.5) * cellPx, y: (rowOf(cell) + 0.5) * cellPx };
}
function refit(): void {
  const room = Math.min(climbEl.clientWidth, climbEl.clientHeight);
  const next = Math.max(28, Math.floor(room / SIZE));
  if (next === cellPx && gems.size > 0) return;
  cellPx = next;
  frameEl.style.setProperty("--cell", `${cellPx}px`);
  sync(game.board);
  showCursor();
}

// ---------- effects ----------

const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");
const canAnimate = typeof Element.prototype.animate === "function";

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, stillness.matches ? Math.min(ms, 120) : ms));
}
function fx<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ms: number): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  fxEl.append(node);
  setTimeout(() => node.remove(), ms);
  return node;
}
function sparks(cell: number, colour: string, count: number): void {
  if (!canAnimate || stillness.matches) return;
  const { x, y } = centre(cell);
  for (let i = 0; i < count; i++) {
    const spark = fx("i", "spark", 900);
    spark.style.background = colour;
    spark.style.boxShadow = `0 0 6px ${colour}`;
    const angle = Math.random() * Math.PI * 2;
    const reach = cellPx * (0.5 + Math.random() * 0.9);
    const size = 0.6 + Math.random() * 0.8;
    spark.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${size})`, opacity: 1 },
        { transform: `translate(${x + Math.cos(angle) * reach}px, ${y + Math.sin(angle) * reach}px) scale(0)`, opacity: 0 },
      ],
      { duration: 420 + Math.random() * 260, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" },
    );
  }
}
function ring(cell: number, cells: number): void {
  const { x, y } = centre(cell);
  const r = fx("i", "ring", 700);
  const size = cellPx;
  r.style.width = r.style.height = `${size}px`;
  r.style.left = `${x - size / 2}px`;
  r.style.top = `${y - size / 2}px`;
  if (!canAnimate) return;
  r.animate([{ transform: "scale(0.3)", opacity: 1 }, { transform: `scale(${cells})`, opacity: 0 }], { duration: 520, easing: "cubic-bezier(.15,.7,.3,1)", fill: "forwards" });
}
function beams(rows: number[], cols: number[]): void {
  for (const row of rows) {
    if (row < 0 || row >= SIZE) continue;
    const beam = fx("i", "beam h", 520);
    beam.style.top = `${(row + 0.5) * cellPx}px`;
  }
  for (const col of cols) {
    if (col < 0 || col >= SIZE) continue;
    const beam = fx("i", "beam v", 520);
    beam.style.left = `${(col + 0.5) * cellPx}px`;
  }
}
function bolts(from: number, to: number[], colour: string): void {
  const a = centre(from);
  to.forEach((cell, i) => {
    if (cell === from) return;
    const b = centre(cell);
    const bolt = fx("i", "bolt", 700);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    bolt.style.width = `${length}px`;
    bolt.style.background = `linear-gradient(90deg, #fff, ${colour})`;
    bolt.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad)`;
    if (!canAnimate) return;
    bolt.animate(
      [
        { transform: `translate(${a.x}px, ${a.y}px) rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad) scaleX(0)`, opacity: 1 },
        { transform: `translate(${a.x}px, ${a.y}px) rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad) scaleX(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${a.x}px, ${a.y}px) rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad) scaleX(1)`, opacity: 0 },
      ],
      { duration: 480, delay: i * 18, easing: "ease-out", fill: "both" },
    );
  });
}
function flash(): void {
  fx("i", "flash", 450);
}
function shake(strength: 1 | 2): void {
  frameEl.classList.remove("shake1", "shake2");
  void frameEl.offsetWidth;
  frameEl.classList.add(`shake${strength}`);
  setTimeout(() => frameEl.classList.remove(`shake${strength}`), strength === 2 ? 540 : 340);
}
let calloutAt = 0;
function callout(text: string, kind: "" | "big" | "level", small = ""): void {
  // Two callouts close together are stacked, not drawn over each other
  const now = performance.now();
  const stacked = now - calloutAt < 500;
  calloutAt = now;
  const node = fx("div", `callout ${kind}`, 1200);
  node.innerHTML = `${escapeText(text)}${small ? `<small>${escapeText(small)}</small>` : ""}`;
  if (stacked) node.style.top = "62%";
}
function points(amount: number, cells: number[]): void {
  if (cells.length === 0 || amount <= 0) return;
  let x = 0;
  let y = 0;
  for (const cell of cells) {
    const c = centre(cell);
    x += c.x;
    y += c.y;
  }
  const node = fx("div", "points", 900);
  node.textContent = `+${amount.toLocaleString("en-US")}`;
  node.style.left = `${x / cells.length}px`;
  node.style.top = `${y / cells.length}px`;
}
function escapeText(text: string): string {
  return text.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]!);
}

const BLAST_WORDS: Partial<Record<BlastKind, string>> = {
  inferno: "Inferno!",
  crossfire: "Crossfire!",
  starburst: "Starburst!",
  nova: "Prismatic!",
  eclipse: "Eclipse!",
};
const CHAIN_WORDS = ["", "", "Double!", "Triple!", "Quadruple!"];

function playBlast(blast: Blast): void {
  const colour = blast.colour !== undefined && blast.colour >= 0 ? COLOURS[blast.colour]! : "#fff4c8";
  switch (blast.kind) {
    case "flare":
      ring(blast.at, 3.2);
      sparks(blast.at, "#ffd27a", 10);
      break;
    case "star":
      beams([rowOf(blast.at)], [colOf(blast.at)]);
      sparks(blast.at, "#ffffff", 8);
      break;
    case "prism":
      bolts(blast.at, blast.cells, colour);
      break;
    case "inferno":
      ring(blast.at, 5.5);
      setTimeout(() => ring(blast.at, 3.5), 120);
      sparks(blast.at, "#ffb347", 24);
      flash();
      break;
    case "crossfire":
      beams([rowOf(blast.at) - 1, rowOf(blast.at), rowOf(blast.at) + 1], [colOf(blast.at) - 1, colOf(blast.at), colOf(blast.at) + 1]);
      ring(blast.at, 3);
      flash();
      break;
    case "starburst": {
      const rows = new Set<number>();
      const cols = new Set<number>();
      // A starburst reaches two crossing pairs of lines; the cells tell which
      for (const cell of blast.cells) {
        const r = rowOf(cell);
        const c = colOf(cell);
        if (blast.cells.filter((x) => rowOf(x) === r).length === SIZE) rows.add(r);
        if (blast.cells.filter((x) => colOf(x) === c).length === SIZE) cols.add(c);
      }
      beams([...rows], [...cols]);
      flash();
      break;
    }
    case "nova":
      bolts(blast.at, blast.cells, colour);
      flash();
      break;
    case "eclipse":
      flash();
      ring(blast.at, 9);
      setTimeout(() => ring(blast.at, 6), 150);
      setTimeout(flash, 200);
      break;
  }
}

// ---------- the page around the board ----------

let shownLevel = game.level;
let shownScore = game.score;

function best(): number {
  return Math.max(scores[0]?.score ?? 0, entered ? 0 : game.score);
}
function bump(node: HTMLElement): void {
  node.classList.remove("bump");
  void node.offsetWidth;
  node.classList.add("bump");
}
function showNumbers(score: number, level: number): void {
  if (score !== shownScore) bump(scoreEl);
  if (level !== shownLevel) bump(levelEl);
  shownScore = score;
  shownLevel = level;
  scoreEl.textContent = score.toLocaleString("en-US");
  levelEl.textContent = String(level);
  bestEl.textContent = Math.max(best(), score).toLocaleString("en-US");
  const from = levelStart(level);
  const to = levelStart(level + 1);
  meterEl.style.width = `${Math.min(100, ((score - from) / (to - from)) * 100)}%`;
  toNextEl.textContent = `${(to - score).toLocaleString("en-US")} to level ${level + 1}`;
}
function say(text: string, good = false): void {
  statusEl.textContent = text;
  statusEl.classList.toggle("good", good);
}
function restingText(): string {
  if (game.over) return overText();
  if (game.moves === 0) return "Swap two pieces side by side to line up three or more: across, down or on a diagonal.";
  const shuffles = game.shuffles === 1 ? "1 shuffle in hand" : `${game.shuffles} shuffles in hand`;
  return `${game.moves} ${game.moves === 1 ? "move" : "moves"} · ${shuffles} · best chain ${game.bestChain}`;
}
function ordinal(n: number): string {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${tail}`;
}
function overText(): string {
  const where = lastPlace === 0 ? " Your best game yet!" : lastPlace > 0 ? ` That is ${ordinal(lastPlace + 1)} in your list.` : "";
  return `No moves left. Final score ${game.score.toLocaleString("en-US")} at level ${game.level} in ${clockText(seconds())}.${where}`;
}
function refreshPage(): void {
  showNumbers(game.score, game.level);
  hintButton.disabled = game.over;
  newButton.classList.toggle("ready", game.over);
  clock();
}

// ---------- playing ----------

let busy = false;
/** Raised by a new game, so a turn still being shown stops. */
let generation = 0;
let picked = -1;
let hinted: number[] = [];

function showCursor(): void {
  if (picked < 0) {
    cursor.hidden = true;
    return;
  }
  cursor.hidden = false;
  cursor.style.transform = `translate3d(${colOf(picked) * cellPx}px, ${rowOf(picked) * cellPx}px, 0)`;
}
function pick(cell: number): void {
  if (picked >= 0) gems.get(game.board[picked]!.id)?.classList.remove("sel");
  picked = cell;
  if (cell >= 0) gems.get(game.board[cell]!.id)?.classList.add("sel");
  showCursor();
}
function clearHint(): void {
  for (const id of hinted) gems.get(id)?.classList.remove("hinted");
  hinted = [];
}
function refuse(cell: number): void {
  const gem = gems.get(game.board[cell]!.id);
  if (!gem) return;
  gem.classList.remove("no");
  void gem.offsetWidth;
  gem.classList.add("no");
  setTimeout(() => gem.classList.remove("no"), 300);
}

async function attempt(a: number, b: number): Promise<void> {
  if (busy || game.over || dialogOpen()) return;
  pick(-1);
  clearHint();
  if (!adjacent(a, b)) return;
  if (game.board[a]!.caged || game.board[b]!.caged) {
    refuse(game.board[a]!.caged ? a : b);
    say("That piece is caged and cannot be moved. Line it up with others to break the cage.");
    return;
  }
  const turn = play(game, a, b, Math.random);
  const ga = gems.get(game.board[a]!.id)!;
  const gb = gems.get(game.board[b]!.id)!;
  busy = true;
  const mine = generation;
  placeAt(ga, b, 150);
  placeAt(gb, a, 150);
  await sleep(160);
  if (mine !== generation) return;
  if (!turn) {
    placeAt(ga, a, 150);
    placeAt(gb, b, 150);
    await sleep(160);
    if (mine !== generation) return;
    busy = false;
    say("Those two make no line.");
    return;
  }
  if (!started) {
    // The clock starts with the first move
    started = true;
    clock();
  }
  await showTurn(turn, mine);
}

async function showTurn(turn: Turn, mine: number): Promise<void> {
  let level = game.level;
  for (const step of turn.steps) {
    await showStep(step, level);
    if (mine !== generation) return;
    level = step.level;
  }
  if (turn.shuffled) {
    callout("Shuffle", "level", turn.game.shuffles === 1 ? "1 left" : `${turn.game.shuffles} left`);
    await sleep(350);
    turn.shuffled.forEach((piece, cell) => {
      const gem = gems.get(piece.id);
      if (gem) placeAt(gem, cell, 520, "cubic-bezier(.5,0,.3,1)");
    });
    await sleep(560);
    if (mine !== generation) return;
  }
  game = turn.game;
  sync(game.board);
  if (game.over && !entered) finish();
  save();
  refreshPage();
  if (turn.shuffled && !game.over) say(`No move was left, so the board was shuffled. ${game.shuffles === 1 ? "1 shuffle" : `${game.shuffles} shuffles`} left in hand.`);
  else say(restingText(), game.over);
  busy = false;
}

async function showStep(step: Step, levelBefore: number): Promise<void> {
  const big = step.blasts.find((b) => BLAST_WORDS[b.kind]);
  for (const blast of step.blasts) playBlast(blast);
  if (big) shake(2);
  else if (step.blasts.length > 0) shake(1);
  if (step.blasts.length > 0) await sleep(140);

  for (const cell of step.freed) {
    const piece = step.board.find((p) => p.id === pieceIdAt(step, cell));
    const gem = piece ? gems.get(piece.id) : undefined;
    if (gem) {
      gem.classList.remove("caged");
      gem.classList.add("unlock");
      setTimeout(() => gem.classList.remove("unlock"), 340);
    }
    sparks(cell, "#d9e2f0", 5);
  }
  const perCell = step.cleared.length > 24 ? 2 : step.cleared.length > 10 ? 3 : 5;
  for (const { cell, piece } of step.cleared) {
    const gem = gems.get(piece.id);
    if (gem) {
      gem.classList.add("pop");
      gems.delete(piece.id);
      setTimeout(() => gem.remove(), 280);
    }
    sparks(cell, piece.colour >= 0 ? COLOURS[piece.colour]! : "#ffffff", perCell);
  }
  for (const { cell, piece } of step.made) {
    const gem = makeGem(piece);
    placeAt(gem, cell, 0);
    gem.classList.add("forge");
    setTimeout(() => gem.classList.remove("forge"), 480);
    sparks(cell, "#ffffff", 8);
  }
  points(step.points, step.cleared.map((c) => c.cell));

  // At most one set of words a step: the big blast, else a big clear, else the chain
  const count = step.cleared.length;
  if (big) callout(BLAST_WORDS[big.kind]!, "big");
  else if (count >= 30) callout("Supernova!", "big");
  else if (count >= 20) callout("Radiant!", "big");
  else if (count >= 12) callout("Dazzling!", "");
  else if (step.chain >= 2) callout(CHAIN_WORDS[step.chain] ?? `Chain ×${step.chain}!`, step.chain >= 4 ? "big" : "");
  if (step.made.some((m) => m.piece.power === PRISM)) setTimeout(() => callout("Prism!", ""), 180);

  showNumbers(shownScore + step.points, step.level);
  await sleep(step.blasts.length > 0 ? 300 : 230);

  // Falls and new pieces
  let longest = 0;
  for (const fall of step.falls) {
    const gem = gems.get(fall.id);
    if (!gem) continue;
    const rows = rowOf(fall.to) - rowOf(fall.from);
    const ms = 110 + rows * 55;
    longest = Math.max(longest, ms);
    placeAt(gem, fall.to, ms, "cubic-bezier(.45,.05,.55,1.12)");
  }
  for (const drop of step.drops) {
    const gem = makeGem(drop.piece);
    place(gem, colOf(drop.to), rowOf(drop.to) - drop.above, 0);
    void gem.offsetWidth;
    const ms = 110 + drop.above * 55;
    longest = Math.max(longest, ms);
    placeAt(gem, drop.to, ms, "cubic-bezier(.45,.05,.55,1.12)");
  }
  await sleep(longest + 30);

  if (step.level > levelBefore) levelUp(levelBefore, step.level);
}
function pieceIdAt(step: Step, cell: number): number {
  // A freed piece may have fallen in the same step; find it by where it was before the fall
  const fell = step.falls.find((f) => f.from === cell);
  return fell ? fell.id : step.board[cell]!.id;
}

function levelUp(from: number, to: number): void {
  const news: string[] = [];
  if (coloursAt(to) > coloursAt(from)) news.push(`${coloursAt(to)} colours now`);
  if (cageChanceAt(to) > 0 && cageChanceAt(from) === 0) news.push("caged pieces arrive");
  else if (cageChanceAt(to) > cageChanceAt(from)) news.push("more cages");
  if (shufflesEarned(from, to) > 0) news.push("a shuffle earned");
  callout(`Level ${to}`, "level", news.join(", "));
  sparksAll();
}
function sparksAll(): void {
  for (let i = 0; i < 10; i++) sparks(Math.floor(Math.random() * CELLS), COLOURS[i % COLOURS.length]!, 3);
}

/** The game has ended: it goes into the list of scores. */
function finish(): void {
  clock();
  const day = new Date();
  const entry: Entry = {
    score: game.score,
    level: game.level,
    seconds: seconds(),
    moves: game.moves,
    day: `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`,
  };
  const result = enter(scores, entry);
  scores = result.list;
  lastPlace = result.place;
  entered = true;
  saveScores();
  if (lastPlace === 0 && scores.length > 1) callout("New best!", "big");
}

function startNew(): void {
  generation++;
  busy = false;
  fxEl.querySelectorAll(":scope > :not(.cursor)").forEach((node) => node.remove());
  for (const gem of gems.values()) gem.remove();
  gems.clear();
  pick(-1);
  hinted = [];
  game = newGame(Math.random);
  entered = false;
  lastPlace = -1;
  played = 0;
  since = 0;
  started = false;
  shownScore = 0;
  shownLevel = 1;
  sync(game.board);
  save();
  refreshPage();
  say(restingText());
}

function showHint(): void {
  if (busy || game.over) return;
  clearHint();
  const move = hint(game.board);
  if (!move) return;
  hinted = [game.board[move.a]!.id, game.board[move.b]!.id];
  for (const id of hinted) gems.get(id)?.classList.add("hinted");
  setTimeout(clearHint, 2600);
  say("Swap the two pieces that are bobbing.");
}

// ---------- dialogs ----------

function openDialog(node: HTMLElement): void {
  node.hidden = false;
  clock();
}
function closeDialog(node: HTMLElement): void {
  node.hidden = true;
  clock();
}
newButton.addEventListener("click", () => {
  if (game.moves === 0 || game.over) {
    startNew();
    return;
  }
  el("confirm-text").textContent = `This game ends here and its score of ${game.score.toLocaleString("en-US")} at level ${game.level} goes into your list.`;
  openDialog(confirmEl);
});
el("confirm-no").addEventListener("click", () => closeDialog(confirmEl));
el("confirm-yes").addEventListener("click", () => {
  closeDialog(confirmEl);
  if (!entered && game.score > 0) finish();
  startNew();
});
el("scores-open").addEventListener("click", () => {
  showScores();
  openDialog(scoresEl);
});
el("scores-close").addEventListener("click", () => closeDialog(scoresEl));
el("rules-open").addEventListener("click", () => openDialog(rulesEl));
el("rules-close").addEventListener("click", () => closeDialog(rulesEl));
hintButton.addEventListener("click", showHint);

function showScores(): void {
  const list = el("list");
  list.textContent = "";
  const textEl = el("scores-text");
  if (scores.length === 0) {
    textEl.textContent = "Games go into this list when they end. The best ten are kept, in this browser only.";
    return;
  }
  textEl.textContent = "The best ten games, with the level each reached and the time it took. They are kept in this browser only.";
  const head = document.createElement("div");
  head.className = "row head";
  head.innerHTML = "<span></span><span>Score</span><span>Level</span><span>Time</span><span>Day</span>";
  list.append(head);
  scores.forEach((entry, i) => {
    const row = document.createElement("div");
    row.className = `row${i === lastPlace ? " new" : ""}`;
    row.innerHTML = `<span>${i + 1}</span><b>${entry.score.toLocaleString("en-US")}</b><span>${entry.level}</span><span>${clockText(entry.seconds)}</span><span class="day">${entry.day.slice(5).replace("-", "/")}</span>`;
    row.setAttribute("aria-label", `${ordinal(i + 1)}: ${entry.score} points, level ${entry.level}, ${clockText(entry.seconds)}, on ${entry.day}`);
    list.append(row);
  });
}

// ---------- touch ----------

let press: { id: number; cell: number; x: number; y: number; done: boolean } | null = null;

function cellAt(e: PointerEvent): number {
  const box = wellEl.getBoundingClientRect();
  const x = Math.floor(((e.clientX - box.left) / box.width) * SIZE);
  const y = Math.floor(((e.clientY - box.top) / box.height) * SIZE);
  return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x;
}
frameEl.addEventListener("pointerdown", (e) => {
  if (press || busy || dialogOpen()) return;
  const cell = cellAt(e);
  if (cell < 0) return;
  press = { id: e.pointerId, cell, x: e.clientX, y: e.clientY, done: false };
  try {
    frameEl.setPointerCapture(e.pointerId);
  } catch {
    /* the swipe still works while the finger stays on the board */
  }
});
frameEl.addEventListener("pointermove", (e) => {
  if (!press || press.id !== e.pointerId || press.done) return;
  const dx = e.clientX - press.x;
  const dy = e.clientY - press.y;
  if (Math.hypot(dx, dy) < cellPx * 0.35) return;
  press.done = true;
  const x = colOf(press.cell) + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0);
  const y = rowOf(press.cell) + (Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy));
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  void attempt(press.cell, y * SIZE + x);
});
function endPress(e: PointerEvent): void {
  if (!press || press.id !== e.pointerId) return;
  const tapped = !press.done ? press.cell : -1;
  press = null;
  if (tapped >= 0) tap(tapped);
}
frameEl.addEventListener("pointerup", endPress);
frameEl.addEventListener("pointercancel", (e) => {
  if (press && press.id === e.pointerId) press = null;
});
frameEl.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

function tap(cell: number): void {
  if (busy || game.over) return;
  if (picked < 0) {
    if (game.board[cell]!.caged) {
      refuse(cell);
      say("That piece is caged and cannot be moved. Line it up with others to break the cage.");
      return;
    }
    pick(cell);
  } else if (picked === cell) pick(-1);
  else if (adjacent(picked, cell)) void attempt(picked, cell);
  else pick(game.board[cell]!.caged ? -1 : cell);
}

// ---------- start ----------

document.addEventListener("visibilitychange", () => {
  clock();
  if (document.hidden) save();
});
window.addEventListener("pagehide", save);
setInterval(clock, 250);
setInterval(() => {
  if (since) save();
}, 5000);
new ResizeObserver(refit).observe(climbEl);

refit();
sync(game.board);
// A saved game with no move left (and no shuffle) ends as soon as it is opened
if (game.over && !entered) finish();
save();
refreshPage();
say(restingText(), game.over);
