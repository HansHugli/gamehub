import { keepOffline, lockPage, stored } from "../shell.ts";
import { DOWN, LEFT, RIGHT, UP, animalArt, cropArt, iconArt, iconCopy, landArt, noise, personArt, petArt, type Dress, type Land, type Sprite } from "./art.ts";
import {
  BIG_ENERGY,
  BREEDS,
  BUILT,
  CROP_LIST,
  DISHES,
  FISH_LIST,
  GOALS,
  H,
  HOME,
  MAX_ENERGY,
  NPCS,
  PATH,
  PET_NAMES,
  PLACES,
  SEASONS,
  STONE,
  TREE_AGE,
  W,
  WATER,
  WOODS,
  WORLD,
  YARD_CELLS,
  addHay,
  adoptPet,
  advance,
  animalHearts,
  animalsOf,
  animalsOut,
  binValue,
  buy,
  canBuild,
  canCook,
  canMake,
  catchFish,
  cellOf,
  claimGoals,
  clockText,
  cook,
  cropOf,
  dateText,
  dishesFor,
  eat,
  findPath,
  fishCount,
  fromBin,
  give,
  has,
  heartsOf,
  intentAt,
  isItem,
  isRipe,
  itemOf,
  make,
  maxEnergy,
  milk,
  newGame,
  nextPlan,
  npcOf,
  npcSpot,
  orderHouse,
  packBackup,
  perform,
  pet,
  petDue,
  petHearts,
  placeAt,
  reachOf,
  readBackup,
  recipesFor,
  restore,
  seasonOf,
  sell,
  shopOpen,
  shopStock,
  sleep,
  standCells,
  strokePet,
  talk,
  thingAt,
  toBin,
  walkable,
  xOf,
  yOf,
  yearOf,
  type Animal,
  type AnimalKind,
  type Backup,
  type Bite,
  type Fish,
  type Game,
  type Held,
  type Intent,
  type ItemKind,
  type Morning,
  type Npc,
  type Pet,
  type PetKind,
} from "./game.ts";
import { isMusicOn, isMuted, play, restTune, setHidden, setMusicOn, setMuted, setRain, setTune, wake, type Sound } from "./sound.ts";

const SAVE_KEY = "gamehub.farm.game.v1";
const SOUND_KEY = "gamehub.farm.sound.v1";
const MUSIC_KEY = "gamehub.farm.music.v1";
/** From this minute of the day the music is played the calm way. */
const EVENING = 20 * 60;
/** Ten minutes of the farm's day pass in five seconds. */
const MINUTES_PER_SECOND = 2;
/** Tiles a second. */
const WALK_SPEED = 5.5;
const NPC_SPEED = 2.2;
/** Seconds one swing of a tool takes. */
const ACT_TIME = 0.24;
const MAX_JOBS = 40;

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}
const stageEl = el("stage");
const canvas = el<HTMLCanvasElement>("view");
const dateEl = el("date");
const clockEl = el("clock");
const skyEl = el("sky");
const gaugeEl = el("gauge");
const energyEl = el("energy");
const coinsEl = el("coins");
const toastEl = el("toast");
const bannerEl = el("banner");
const fadeEl = el("fade");
const heldEl = el("held");
const eatButton = el<HTMLButtonElement>("eat");
const beltEl = el("belt");
const sheetEl = el("sheet");
const sheetTitle = el("sheet-title");
const sheetBody = el("sheet-body");
const sheetRow = el("sheet-row");

const found = canvas.getContext("2d");
if (!found) throw new Error("No canvas to draw on");
const ctx: CanvasRenderingContext2D = found;

// ---------------------------------------------------------------- the game and who is in it

function load(): Game | null {
  const text = stored.get(SAVE_KEY);
  if (!text) return null;
  try {
    return restore(JSON.parse(text));
  } catch {
    return null;
  }
}
function save(): void {
  stored.set(SAVE_KEY, JSON.stringify(g));
  unsaved = false;
}

const saved = load();
let g: Game = saved ?? newGame(Date.now());
let unsaved = false;
let land: Land = landArt(seasonOf(g.day));
let held: Held = "";
/** A sheet is up, or the night is passing: the clock stands still. */
let sheetOpen = false;
let asleep = false;

/** Something the farmer has been asked to do, in turn. */
interface Job {
  x: number;
  y: number;
  intent: Intent | "talk" | "tend" | "stroke";
  held: Held;
  npc?: string;
  /** The animal to make a fuss of. */
  animal?: number;
}
let jobs: Job[] = [];

/** A line in the water: where the float is, what is coming, and how long it has been out. */
interface Fishing {
  x: number;
  y: number;
  bite: Bite;
  /** Seconds since the cast. */
  t: number;
  /** Nibbles there have been, and how long the float still twitches from the last. */
  nibbled: number;
  twitch: number;
  /** The float is under: now is the time to pull. */
  under: boolean;
}
let fishing: Fishing | null = null;

/** Jobs a drag carries on with from tile to tile. */
const PAINT: ReadonlySet<string> = new Set(["till", "water", "plant", "harvest", "gather", "chop", "mine", "cut"]);
/** Jobs that queue up one after another; anything else replaces what was asked before. */
const WORK: ReadonlySet<string> = new Set([...PAINT, "refill", "place", "lift"]);
const SOUND_FOR: Readonly<Partial<Record<Intent, Sound>>> = { till: "till", water: "water", refill: "refill", plant: "plant", harvest: "harvest", gather: "gather", cut: "cut", place: "place", lift: "lift", fish: "cast" };
const TOOL_FOR: Readonly<Partial<Record<Intent, string>>> = { till: "hoe", water: "can", refill: "can", chop: "axe", mine: "pick", cut: "scythe", fish: "pole" };

const FARMER: Dress = { hair: "#6b4423", shirt: "#3f7fd0", pants: "#4a4f6a", skin: "#f0c8a0", hat: "#e8c95a" };
const DRESS: Readonly<Record<string, Dress>> = {
  tobin: { hair: "#d9d9d9", shirt: "#8a5a32", pants: "#4a4a4a", skin: "#e8b890" },
  ilse: { hair: "#b5533c", shirt: "#5fae7a", pants: "#6a4f7a", skin: "#f4d0b0" },
  bram: { hair: "#e8c95a", shirt: "#e5484d", pants: "#3d6f9f", skin: "#f0c8a0", small: true },
};

/** Where the farmer is drawn. The game's px and py are the tile being stepped onto. */
const hero = { fx: g.px, fy: g.py, path: [] as number[], dir: DOWN, phase: 0, acting: 0, tool: "" };

interface Walker {
  npc: Npc;
  fx: number;
  fy: number;
  /** The tile they are on, or are stepping onto. */
  cx: number;
  cy: number;
  path: number[];
  dir: number;
  phase: number;
  /** Indoors. */
  hidden: boolean;
}
const walkers: Walker[] = NPCS.map((npc) => ({ npc, fx: 0, fy: 0, cx: 0, cy: 0, path: [], dir: DOWN, phase: 0, hidden: true }));

/** A hen or a cow as it is drawn. In its shed it is not drawn at all. */
interface Critter {
  id: number;
  kind: AnimalKind;
  /** Which of its kind it is, for the colour of its coat. */
  which: number;
  fx: number;
  fy: number;
  /** The tile it is on, or is stepping onto. */
  cx: number;
  cy: number;
  left: boolean;
  phase: number;
  /** Seconds it stands before it wanders on. */
  rest: number;
  hidden: boolean;
}
let critters: Critter[] = [];
/** Tiles a second. */
const CRITTER_SPEED: Readonly<Record<AnimalKind, number>> = { hen: 1.7, cow: 0.9 };

/** The tile in front of a shed's door, where its animals come out and go in. */
function doorOf(kind: AnimalKind, id: number): readonly [number, number] {
  const doors = PLACES.find((place) => place.id === BREEDS[kind].shed)?.at ?? [];
  return doors[id % Math.max(1, doors.length)] ?? [g.px, g.py];
}

/** Whether an animal may stand on a tile: open grass of the yard that nobody else is on. */
function yardFree(x: number, y: number, self: Critter | null): boolean {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const c = cellOf(x, y);
  if (WORLD.yard[c] !== 1 || g.tiles[c] || !walkable(g, x, y)) return false;
  if (x === g.px && y === g.py) return false;
  return !critters.some((other) => other !== self && !other.hidden && other.cx === x && other.cy === y);
}

/**
 * Makes the animals on the screen the animals of the game. Ones already there stay where they are,
 * unless everyone is being put in place; new ones start in the yard by day, and indoors otherwise.
 */
function syncCritters(everyone = false): void {
  const out = animalsOut(g);
  const before = everyone ? [] : critters;
  critters = [];
  const count: Record<AnimalKind, number> = { hen: 0, cow: 0 };
  for (const animal of g.animals) {
    const which = count[animal.kind]++;
    const old = before.find((critter) => critter.id === animal.id && critter.kind === animal.kind);
    if (old) {
      old.which = which;
      critters.push(old);
      continue;
    }
    const free = out ? YARD_CELLS.filter((c) => yardFree(xOf(c), yOf(c), null)) : [];
    const cell = free[Math.floor(Math.random() * free.length)];
    const [x, y] = cell === undefined ? doorOf(animal.kind, animal.id) : [xOf(cell), yOf(cell)];
    critters.push({ id: animal.id, kind: animal.kind, which, fx: x, fy: y, cx: x, cy: y, left: Math.random() < 0.5, phase: 0, rest: Math.random() * 3, hidden: cell === undefined });
  }
}

/** The dog or the cat as it is drawn. The game keeps who it is; where it has got to is the screen's affair. */
interface Mate {
  fx: number;
  fy: number;
  /** The tile it is on, or is stepping onto. */
  cx: number;
  cy: number;
  left: boolean;
  phase: number;
  /** Seconds it has stayed where it is: after a moment it sits, and a cat left long enough sleeps. */
  still: number;
  /** Seconds before it next thinks of nosing about. */
  rest: number;
}
let mate: Mate | null = null;
/** Beside the farmhouse door, where the pet sleeps. */
const DOORSTEP: readonly [number, number] = [HOME[0] + 1, HOME[1]];
const PET_BEDTIME = 21 * 60;

/** The tiles beside a tile that can be stood on. */
function besideCells(x: number, y: number): number[] {
  return (
    [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ] as const
  )
    .filter(([dx, dy]) => walkable(g, x + dx, y + dy))
    .map(([dx, dy]) => cellOf(x + dx, y + dy));
}

/** Puts the pet where it would be: at the door in the morning and at night, a dog otherwise at the farmer's heel. */
function placeMate(): void {
  if (!g.pet) {
    mate = null;
    return;
  }
  let [x, y] = DOORSTEP;
  if (g.pet.kind === "dog" && g.minutes < PET_BEDTIME && (g.px !== HOME[0] || g.py !== HOME[1])) {
    const near = besideCells(g.px, g.py)[0];
    if (near !== undefined) [x, y] = [xOf(near), yOf(near)];
  }
  mate = { fx: x, fy: y, cx: x, cy: y, left: false, phase: 0, still: 0, rest: 2 };
}

/** Puts everyone where the hour says they should be, with no walking. */
function settle(): void {
  syncCritters(true);
  placeMate();
  hero.fx = g.px;
  hero.fy = g.py;
  hero.path = [];
  hero.dir = DOWN;
  hero.acting = 0;
  jobs = [];
  fishing = null;
  for (const w of walkers) {
    const spot = npcSpot(w.npc, g.minutes, g.weather);
    w.hidden = !spot;
    [w.cx, w.cy] = spot ?? w.npc.home;
    w.fx = w.cx;
    w.fy = w.cy;
    w.path = [];
    w.dir = DOWN;
  }
}

// ---------------------------------------------------------------- words on the screen

let toastTimer = 0;
function say(text: string): void {
  if (!text) return;
  toastEl.textContent = text;
  toastEl.classList.add("on");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("on"), 2600);
}
let bannerTimer = 0;
function announce(text: string): void {
  bannerEl.textContent = text;
  bannerEl.classList.add("on");
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => bannerEl.classList.remove("on"), 4200);
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
function seasonsOf(id: string): string {
  return cropOf(id)
    .seasons.map((s) => SEASONS[s] ?? "")
    .join(" and ");
}

function heldText(): string {
  if (held === "") return "Empty hands. Tap to walk. Tap a tree, a rock or weeds to clear them.";
  if (held === "hoe") return "Hoe. Tap grass on your farm to dig it, or drag to dig a row.";
  if (held === "can") return `Watering can, ${g.water} of ${g.canSize}. Tap dug soil to water it. Tap the pond to fill up.`;
  if (held === "rod") return "Fishing rod. Tap the pond to cast. Wait for the float to go right under, then tap to pull.";
  if (held === "hay") return "Hay. Each animal eats one a night. Tap the hen house or the byre to put it in the trough.";
  const item = itemOf(held);
  if (item.kind === "seed" && item.crop) {
    const crop = cropOf(item.crop);
    return `${item.name}. ${seasonsOf(crop.id)}. Ripe in ${crop.days} days${crop.regrow ? `, then every ${crop.regrow}` : ""}. Tap dug soil to plant.`;
  }
  if (item.kind === "gear") return `${item.name}. Tap your farm to set it down. Each morning it waters the tiles ${reachOf(held) > 1 ? "two deep " : ""}round it.`;
  if (item.kind === "fish") return `${item.name}. Sells for ${item.sell}. Cook it in the farmhouse kitchen.`;
  return `${item.name}. Sells for ${item.sell}.${item.energy > 0 ? ` Eating one gives ${item.energy} energy.` : ""}`;
}

let hudKey = "";
function paintHud(): void {
  const key = `${g.day}|${Math.floor(g.minutes / 10)}|${g.weather}|${g.energy}|${g.coins}|${g.house}`;
  if (key === hudKey) return;
  hudKey = key;
  dateEl.textContent = dateText(g.day);
  clockEl.textContent = clockText(g.minutes);
  skyEl.textContent = g.weather === "sun" ? "Clear" : seasonOf(g.day) === 3 ? "Snow" : "Rain";
  energyEl.style.width = `${(g.energy / maxEnergy(g)) * 100}%`;
  gaugeEl.classList.toggle("low", g.energy < 30 && g.energy >= 12);
  gaugeEl.classList.toggle("out", g.energy < 12);
  gaugeEl.classList.toggle("big", maxEnergy(g) > MAX_ENERGY);
  gaugeEl.setAttribute("aria-label", `Energy ${Math.round(g.energy)} of ${maxEnergy(g)}`);
  coinsEl.textContent = g.coins.toLocaleString("en");
}

const KIND_ORDER: readonly ItemKind[] = ["seed", "gear", "meal", "crop", "produce", "fish", "forage", "material"];
/** What is carried, in the order the belt and the sheets show it. */
function carried(): string[] {
  return Object.keys(g.bag)
    .filter(isItem)
    .sort((a, b) => KIND_ORDER.indexOf(itemOf(a).kind) - KIND_ORDER.indexOf(itemOf(b).kind));
}

let beltKey = "";
function paintBelt(): void {
  if (held !== "" && held !== "hoe" && held !== "can" && held !== "rod" && has(g.bag, held) < 1) held = "";
  const key = `${held}|${g.water}|${g.canSize}|${JSON.stringify(g.bag)}`;
  if (key === beltKey) return;
  beltKey = key;
  const slot = (id: string, name: string, count: string, gap: boolean): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `slot${held === id ? " on" : ""}${gap ? " gap" : ""}`;
    button.setAttribute("aria-label", count ? `${name}, ${count}` : name);
    button.setAttribute("aria-pressed", String(held === id));
    button.append(iconCopy(id === "can" && g.canSize > 20 ? "bigcan" : id));
    if (count) {
      const b = document.createElement("b");
      b.textContent = count;
      button.append(b);
    }
    button.addEventListener("click", () => {
      held = held === id ? "" : id;
      fishing = null;
      play("tap");
      paintBelt();
    });
    return button;
  };
  const slots = [slot("hoe", "Hoe", "", false), slot("can", "Watering can", String(g.water), false), slot("rod", "Fishing rod", "", false)];
  carried().forEach((id, index) => slots.push(slot(id, itemOf(id).name, String(has(g.bag, id)), index === 0)));
  beltEl.replaceChildren(...slots);
  heldEl.textContent = heldText();
  eatButton.hidden = !(isItem(held) && itemOf(held).energy > 0);
}

/** After anything that changes the game: redraw the numbers, and see if a goal was reached. */
function changed(): void {
  unsaved = true;
  const fresh = claimGoals(g);
  if (fresh.length) play("goal");
  if (fresh.length) announce(fresh.map((goal) => `${goal.title}: +${goal.reward} coins`).join("  ·  "));
  paintHud();
  paintBelt();
}

eatButton.addEventListener("click", () => {
  const item = isItem(held) ? itemOf(held) : null;
  const result = eat(g, held);
  if (result.ok && item) floats.push({ x: hero.fx, y: hero.fy - 0.6, text: `+${item.energy} energy`, icon: "", age: 0 });
  else say(result.msg ?? "");
  play(result.ok ? "eat" : "no");
  changed();
});

// ---------------------------------------------------------------- sheets

interface Choice {
  label: string;
  primary?: boolean;
  /** Shown, but not to be pressed yet. */
  disabled?: boolean;
  act?: () => void;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(label: string, act: () => void, primary = false, disabled = false): HTMLButtonElement {
  const node = h("button", primary ? "btn btn-primary" : "btn", label);
  node.type = "button";
  node.disabled = disabled;
  node.addEventListener("click", act);
  return node;
}
/** A line of a list: a picture, a name, a word about it, and what can be done with it. */
function line(icon: string, title: string, sub: string, actions: HTMLButtonElement[] = []): HTMLElement {
  const row = h("div", "item");
  const what = h("div", "what");
  what.append(h("b", "", title));
  if (sub) what.append(h("span", "", sub));
  row.append(iconCopy(icon), what, ...actions);
  return row;
}
function rows(lines: HTMLElement[]): HTMLElement {
  const list = h("div", "rows");
  list.append(...lines);
  return list;
}

function openSheet(title: string, parts: Node[], choices: Choice[]): void {
  const scroll = sheetOpen && sheetTitle.textContent === title ? sheetBody.scrollTop : 0;
  sheetTitle.textContent = title;
  sheetBody.replaceChildren(...parts);
  sheetRow.replaceChildren(
    ...choices.map((choice) =>
      button(
        choice.label,
        () => {
          play("tap");
          closeSheet();
          choice.act?.();
        },
        choice.primary,
        choice.disabled,
      ),
    ),
  );
  if (!sheetOpen) play("open");
  sheetEl.hidden = false;
  sheetOpen = true;
  sheetBody.scrollTop = scroll;
  jobs = [];
  fishing = null;
  hero.path = [];
}
function closeSheet(): void {
  sheetEl.hidden = true;
  sheetOpen = false;
  changed();
}

function openShop(tab: "buy" | "sell"): void {
  if (!shopOpen(g)) {
    say("The shop is open from 9 in the morning to 6 in the evening.");
    return;
  }
  const tabs = h("div", "sizes");
  const buyTab = button("Buy", () => openShop("buy"));
  const sellTab = button("Sell", () => openShop("sell"));
  (tab === "buy" ? buyTab : sellTab).classList.add("on");
  tabs.append(buyTab, sellTab);
  const lines: HTMLElement[] = [];
  if (tab === "buy") {
    for (const offer of shopStock(g)) {
      const item = itemOf(offer.id);
      const one = item.kind === "upgrade";
      const crop = item.crop ? cropOf(item.crop) : null;
      const breed = offer.id === "hen" || offer.id === "cow" ? BREEDS[offer.id] : null;
      const about = crop
        ? `${offer.price} coins. Ripe in ${crop.days} days${crop.regrow ? `, then every ${crop.regrow}` : ""}; sells for ${crop.sell}.`
        : breed
          ? `${offer.price} coins. ${breed.kind === "hen" ? "Lays an egg on a morning after it was fed" : "Has milk on a day after it was fed"}. You have ${animalsOf(g, breed.kind).length} of ${breed.room}.`
          : offer.id === "hay"
            ? `${offer.price} coins. Each animal eats one a night.`
            : offer.id === "bigcan"
              ? `${offer.price} coins. Holds twice the water.`
              : `${offer.price} coins. Waters the tiles round it each morning.`;
      const trade = (n: number): void => {
        const result = buy(g, offer.id, n);
        if (!result.ok) say(result.msg ?? "");
        play(result.ok ? "coin" : "no");
        if (result.ok && breed) {
          syncCritters();
          play(breed.kind === "hen" ? "cluck" : "moo");
          say(`${g.animals[g.animals.length - 1]?.name ?? breed.name} has gone up to the farm. Keep hay in the trough.`);
        }
        paintHud();
        openShop("buy");
      };
      const actions = [button(one ? "Buy" : "Buy 1", () => trade(1), false, g.coins < offer.price)];
      if (!one) actions.push(button("5", () => trade(5), false, g.coins < offer.price * 5));
      lines.push(line(offer.id, has(g.bag, offer.id) ? `${item.name} (${has(g.bag, offer.id)})` : item.name, about, actions));
    }
  } else {
    for (const id of carried()) {
      const item = itemOf(id);
      const n = has(g.bag, id);
      const trade = (count: number): void => {
        if (sell(g, id, count).ok) play("coin");
        paintHud();
        openShop("sell");
      };
      const actions = [button("Sell 1", () => trade(1))];
      if (n > 1) actions.push(button("All", () => trade(n)));
      lines.push(line(id, `${item.name} × ${n}`, `${item.sell} coins each`, actions));
    }
    if (!lines.length) lines.push(h("p", "note", "You have nothing to sell."));
  }
  if (tab === "buy" && !g.sheds.hen.built) lines.push(h("p", "note", "Mend the old hen house at your workbench and Maren will sell you hens."));
  else if (tab === "buy" && !g.sheds.cow.built) lines.push(h("p", "note", "Mend the old byre at your workbench and Maren will sell you cows."));
  openSheet("Village shop", [h("p", "", `Maren keeps the shop. You have ${g.coins.toLocaleString("en")} coins.`), tabs, rows(lines)], [{ label: "Done", primary: true }]);
}

function openBin(): void {
  const mine = carried().map((id) => {
    const n = has(g.bag, id);
    const put = (count: number): void => {
      if (toBin(g, id, count).ok) play("drop");
      openBin();
    };
    const actions = [button("Put 1", () => put(1))];
    if (n > 1) actions.push(button("All", () => put(n)));
    return line(id, `${itemOf(id).name} × ${n}`, `${itemOf(id).sell} coins each`, actions);
  });
  const inBin = Object.entries(g.bin).map(([id, n]) =>
    line(id, `${itemOf(id).name} × ${n}`, `${itemOf(id).sell * n} coins`, [
      button("Take back", () => {
        if (fromBin(g, id, n).ok) play("lift");
        openBin();
      }),
    ]),
  );
  const parts: Node[] = [h("p", "", "What you put in is collected overnight and paid for in the morning.")];
  if (inBin.length) parts.push(h("p", "sub", `In the bin, worth ${binValue(g)} coins`), rows(inBin));
  parts.push(h("p", "sub", "In your bag"), mine.length ? rows(mine) : h("p", "note", "Nothing to put in."));
  openSheet("Shipping bin", parts, [{ label: "Done", primary: true }]);
}

/** What a thing from the workbench is for. */
function benchText(makes: string): string {
  if (makes === "hay") return "Feed for the animals: each eats one a night. Makes 2.";
  if (makes === "coop") return `Mends the old hen house in the yard. It keeps ${BREEDS.hen.room} hens, and the shop then sells them.`;
  if (makes === "barn") return `Mends the old byre in the yard. It keeps ${BREEDS.cow.room} cows, and the shop then sells them.`;
  return `Waters the tiles ${reachOf(makes) > 1 ? "two tiles deep round it" : "round it"} each morning.`;
}
/** "2 eggs", "1 potato", "8 stone": what is grown, picked or laid is counted; wood, stone and milk are measured. */
function amount(id: string, n: number): string {
  const item = itemOf(id);
  const name = item.name.toLowerCase();
  if (n === 1 || !(item.kind === "crop" || item.kind === "forage" || id === "egg")) return `${n} ${name}`;
  return `${n} ${name.endsWith("y") ? `${name.slice(0, -1)}ies` : /(o|sh|ch)$/.test(name) ? `${name}es` : `${name}s`}`;
}
function needsText(needs: Readonly<Record<string, number>>): string {
  return Object.entries(needs)
    .map(([id, n]) => `${amount(id, n)} (you have ${has(g.bag, id)})`)
    .join(", ");
}

function openBench(): void {
  const lines = recipesFor(g).map((recipe) => {
    const shed = recipe.makes === "coop" || recipe.makes === "barn";
    const carried = has(g.bag, recipe.makes);
    return line(recipe.makes, carried ? `${itemOf(recipe.makes).name} (${carried})` : itemOf(recipe.makes).name, `${benchText(recipe.makes)} Takes ${needsText(recipe.needs)}.`, [
      button(
        shed ? "Mend" : "Make",
        () => {
          const result = make(g, recipe.makes);
          if (!result.ok) say(result.msg ?? "");
          else if (shed) say(`The ${itemOf(recipe.makes).name.toLowerCase()} is mended. Maren sells ${recipe.makes === "coop" ? "hens" : "cows"} at the shop.`);
          play(result.ok ? "make" : "no");
          openBench();
        },
        false,
        !canMake(g, recipe),
      ),
    ]);
  });
  openSheet("Workbench", [h("p", "", "Wood, stone and fibre from clearing the land become things for the farm."), rows(lines)], [{ label: "Done", primary: true }]);
}

function fondText(animal: Animal): string {
  const hearts = animalHearts(animal);
  return "♥".repeat(hearts) + "♡".repeat(5 - hearts);
}
function voiceOf(kind: AnimalKind): Sound {
  return kind === "hen" ? "cluck" : "moo";
}

/** The hen house or the byre: its trough, and who lives in it. */
function openShed(kind: AnimalKind): void {
  const breed = BREEDS[kind];
  const shed = g.sheds[kind];
  const title = itemOf(breed.shed).name;
  const many = kind === "hen" ? "hens" : "cows";
  if (!shed.built) {
    const needs = recipesFor(g).find((recipe) => recipe.makes === breed.shed)?.needs ?? {};
    openSheet(
      title,
      [
        h("p", "", kind === "hen" ? `The old hen house has half fallen in. Mended, it keeps ${breed.room} hens, and a hen that is fed leaves an egg in the yard.` : `The old byre has lost half its roof. Mended, it keeps ${breed.room} cows, and a cow that is fed has milk every day.`),
        h("p", "note", `Mending it at the workbench by the farmhouse takes ${needsText(needs)}.`),
      ],
      [{ label: "Close", primary: true }],
    );
    return;
  }
  const animals = animalsOf(g, kind);
  const mine = has(g.bag, "hay");
  const fill = (n: number): void => {
    const result = addHay(g, kind, n);
    if (!result.ok) say(result.msg ?? "");
    play(result.ok ? "drop" : "no");
    openShed(kind);
  };
  const enough = !animals.length ? "Nobody to eat it yet." : shed.hay < animals.length ? `Not enough for tonight: the ${many} need ${animals.length}.` : `Enough for ${plural(Math.floor(shed.hay / animals.length), "night")}.`;
  const trough = [button("Add 1", () => fill(1), false, mine < 1)];
  if (mine > 1) trough.push(button("All", () => fill(mine)));
  const parts: Node[] = [h("p", "", `${animals.length} of ${breed.room} ${many} live here. Each eats one hay a night.`), rows([line("hay", `Hay in the trough: ${shed.hay}`, `${enough} You carry ${mine}.`, trough)])];
  if (mine < 1) parts.push(h("p", "note", "Maren sells hay at the shop, and the workbench makes it from fibre."));
  if (animals.length) {
    parts.push(h("p", "sub", animalsOut(g) ? "Out in the yard" : "Indoors"));
    parts.push(
      rows(
        animals.map((animal) => {
          const state = animal.kind === "cow" ? (animal.ready ? "Has milk to give." : animal.fed ? "Milked today." : "Was not fed last night: no milk today.") : animal.fed ? "Fed and well." : "Was not fed last night: no egg today.";
          const actions = [
            button(
              "Pet",
              () => {
                if (pet(g, animal.id).ok) play(voiceOf(kind));
                openShed(kind);
              },
              false,
              animal.petted,
            ),
          ];
          if (kind === "cow") {
            actions.push(
              button(
                "Milk",
                () => {
                  const result = milk(g, animal.id);
                  if (result.ok) say(`${animal.name} gives ${plural(result.gain?.[0]?.[1] ?? 1, "pail")} of milk.`);
                  play(result.ok ? "refill" : "no");
                  openShed(kind);
                },
                false,
                !animal.ready,
              ),
            );
          }
          return line(kind, `${animal.name} ${fondText(animal)}`, state, actions);
        }),
      ),
    );
  }
  parts.push(h("p", "note", animals.length < breed.room ? `Maren sells ${many} at the village shop for ${breed.price} coins.` : `The ${title.toLowerCase()} is full.`));
  openSheet(title, parts, [{ label: "Done", primary: true }]);
}

function heartsText(points: number): string {
  const hearts = heartsOf(points);
  return "♥".repeat(hearts) + "♡".repeat(5 - hearts);
}

function openTalk(id: string): void {
  const npc = npcOf(id);
  const chat = talk(g, id);
  const friend = g.friends[id];
  const parts: Node[] = [h("p", "hearts", heartsText(friend?.points ?? 0)), h("p", "quote", `“${chat.line}”`)];
  if (chat.gift) parts.push(rows([line(chat.gift[0], `${itemOf(chat.gift[0]).name} × ${chat.gift[1]}`, `A present from ${npc.name}.`)]));
  const choices: Choice[] = [];
  const present = held;
  if (isItem(present) && has(g.bag, present) > 0 && friend && !friend.gifted) {
    choices.push({
      label: `Give ${itemOf(present).name.toLowerCase()}`,
      act: () => {
        const result = give(g, id, present);
        play(result.taste === "love" || result.taste === "like" ? "chime" : result.taste === "dislike" ? "sour" : "talk");
        openSheet(npc.name, [h("p", "hearts", heartsText(g.friends[id]?.points ?? 0)), h("p", "quote", `“${result.msg ?? ""}”`)], [{ label: "Bye", primary: true }]);
      },
    });
  } else if (friend && !friend.gifted) parts.push(h("p", "note", "To give a present, pick it on your belt before you say hello. One a day."));
  choices.push({ label: "Bye", primary: true });
  openSheet(npc.name, parts, choices);
  play(chat.gift ? "chime" : "talk");
}

/** The farmhouse kitchen: what is carried becomes a meal. */
function openKitchen(): void {
  const fish = fishCount(g);
  const dishes = dishesFor(g);
  const lines = dishes.map((dish) => {
    const needs = Object.keys(dish.needs).length ? [needsText(dish.needs)] : [];
    if (dish.anyFish) needs.push(`${dish.anyFish} fish of any kind (you have ${fish})`);
    const carried = has(g.bag, dish.id);
    return line(dish.id, carried ? `${dish.name} (${carried})` : dish.name, `Gives ${dish.energy} energy; sells for ${dish.sell}. Takes ${needs.join(", ")}.`, [
      button(
        "Cook",
        () => {
          const result = cook(g, dish.id);
          if (!result.ok) say(result.msg ?? "");
          play(result.ok ? "cook" : "no");
          openKitchen();
        },
        false,
        !canCook(g, dish),
      ),
    ]);
  });
  const parts: Node[] = [h("p", "", "A meal gives more energy than what went into it, and sells for more. A dish that takes any fish uses the cheapest you carry."), rows(lines)];
  if (dishes.length < DISHES.length) parts.push(h("p", "note", `A bigger kitchen would cook ${DISHES.length - dishes.length} more dishes. Tap the farmhouse and choose Build on.`));
  openSheet("Kitchen", parts, [{ label: "Done", primary: true }]);
}

/** What the carpenter would add to the farmhouse next, and what it takes. */
function openBuild(): void {
  const plan = nextPlan(g);
  if (!plan || g.building) return;
  const kitchen = plan.level === 1;
  const about = kitchen
    ? `A kitchen with a range, built on to the house. It cooks ${DISHES.length - dishesFor(g).length} more dishes, and bigger ones.`
    : `An upstairs, with a proper bedroom. A night in it gives ${BIG_ENERGY} energy in place of ${MAX_ENERGY}.`;
  const ore = kitchen ? "Copper" : "Iron";
  openSheet(
    "Build on",
    [
      h("p", "", "Tobin, the village carpenter, builds on to the farmhouse. Pay him and find him the makings, and it is done by morning."),
      rows([line(kitchen ? "kitchen" : "upstairs", plan.name, `${about} Takes ${plan.coins.toLocaleString("en")} coins (you have ${g.coins.toLocaleString("en")}), ${needsText(plan.needs)}.`)]),
      h("p", "note", `${ore} ore comes out of the old quarry, down the lane that runs south from the village through the meadow.`),
    ],
    [
      { label: "Not now", act: askSleep },
      {
        label: "Have it built",
        primary: true,
        disabled: !canBuild(g, plan),
        act: () => {
          const result = orderHouse(g);
          play(result.ok ? "make" : "no");
          say(result.ok ? "Tobin will be over with his tools. It will be done by morning." : (result.msg ?? ""));
          changed();
        },
      },
    ],
  );
}

function askSleep(): void {
  const parts: Node[] = [h("p", "", `It is ${clockText(g.minutes)}. Sleep until morning?`)];
  const worth = binValue(g);
  parts.push(h("p", "note", worth ? `The bin holds ${worth} coins' worth. It will be paid for in the morning.` : "The shipping bin is empty."));
  const dry = Object.values(g.tiles).filter((thing) => thing.k === "soil" && thing.crop && !thing.wet && !isRipe(thing)).length;
  if (dry) parts.push(h("p", "note", `${plural(dry, "crop is", "crops are")} dry and will not grow tonight.`));
  for (const breed of Object.values(BREEDS)) {
    const n = animalsOf(g, breed.kind).length;
    const hay = g.sheds[breed.kind].hay;
    if (hay < n) parts.push(h("p", "note", `The ${itemOf(breed.shed).name.toLowerCase()} has ${hay} hay for ${plural(n, breed.name.toLowerCase())}. One without hay gives nothing tomorrow.`));
  }
  const plan = nextPlan(g);
  if (g.building && plan) parts.push(h("p", "note", `Tobin has what he needs for the ${plan.name.toLowerCase()}. He builds tonight.`));
  const build: Choice[] = plan && !g.building ? [{ label: "Build on", act: openBuild }] : [];
  openSheet("Farmhouse", parts, [{ label: "Not yet" }, ...build, { label: "Cook", act: openKitchen }, { label: "Sleep", primary: true, act: () => endDay(false) }]);
}

/** A puppy and a kitten at the door, one of which stays. */
function offerPet(): void {
  openSheet(
    "Someone at the door",
    [
      h("p", "", "Bram is on the step with a basket, out of breath."),
      h("p", "quote", "“The shop cat had kittens and Ilse's dog had puppies and Grandpa says a farm wants company. You can have one. I couldn't choose, so I brought both.”"),
      rows([line("dog", "The puppy", "Goes wherever you go, at a trot."), line("cat", "The kitten", "Keeps to the farm, and to its own hours.")]),
      h("p", "note", "Whichever stays asks for nothing. A fuss a day makes it fonder, and a fond one sometimes brings you something in the morning."),
    ],
    [
      { label: "The puppy", act: () => namePet("dog") },
      { label: "The kitten", act: () => namePet("cat") },
    ],
  );
  play("talk");
}
function namePet(kind: PetKind): void {
  openSheet(
    kind === "dog" ? "The puppy" : "The kitten",
    [h("p", "quote", "“What are you going to call it?”")],
    PET_NAMES[kind].map((name) => ({
      label: name,
      act: () => {
        if (!adoptPet(g, kind, name).ok) return;
        placeMate();
        play(voiceOfPet(kind));
        say(`${name} has moved in. Tap ${name} to make a fuss.`);
        changed();
      },
    })),
  );
}
function voiceOfPet(kind: PetKind): Sound {
  return kind === "dog" ? "bark" : "mew";
}
function petFond(pet: Pet): string {
  const hearts = petHearts(pet);
  return "♥".repeat(hearts) + "♡".repeat(5 - hearts);
}

function showMorning(m: Morning): void {
  const season = seasonOf(m.day);
  const parts: Node[] = [];
  if (m.passedOut) parts.push(h("p", "", "You stayed up past 2 and dropped where you stood. You wake up tired."));
  if (m.newSeason) parts.push(h("p", "quote", `${SEASONS[season]} has come. The shop has new seeds.`));
  parts.push(h("p", "", m.weather === "sun" ? "A clear morning." : season === 3 ? "Snow is falling. It waters the soil for you." : "It is raining. The soil is watered for you."));
  if (m.withered) parts.push(h("p", "", `${plural(m.withered, "crop")} of last season did not last the night.`));
  const ripe = Object.values(g.tiles).filter((thing) => thing.k === "soil" && isRipe(thing)).length;
  if (m.grew || ripe) parts.push(h("p", "", `${plural(m.grew, "crop")} grew in the night${ripe ? `; ${ripe} ${ripe === 1 ? "is" : "are"} ready to pick` : ""}.`));
  if (m.eggs) parts.push(h("p", "", `The hens laid ${plural(m.eggs, "egg")} in the yard.`));
  const milky = g.animals.filter((animal) => animal.ready).length;
  if (milky) parts.push(h("p", "", `${plural(milky, "cow has", "cows have")} milk to give.`));
  if (m.hungry) parts.push(h("p", "", `${plural(m.hungry, "animal")} had no hay last night and went hungry.`));
  if (m.built === 1) parts.push(h("p", "quote", "Tobin and Bram were at it all night: the farmhouse has a kitchen now, with a range. There are new dishes to cook."));
  if (m.built === 2) parts.push(h("p", "quote", "The hammering stopped before dawn: the farmhouse has an upstairs. You slept in a proper bed, and it shows."));
  if (m.found && g.pet) parts.push(h("p", "", `${g.pet.name} ${g.pet.kind === "dog" ? "has dug something up for you" : "has left you something on the step"}: ${amount(m.found[0], m.found[1])}.`));
  if (m.sold.length) {
    parts.push(h("p", "sub", `The bin paid ${m.earned} coins`));
    parts.push(rows(m.sold.map(([id, n]) => line(id, `${itemOf(id).name} × ${n}`, `${itemOf(id).sell * n} coins`))));
  }
  openSheet(`${dateText(m.day)}, year ${yearOf(m.day)}`, parts, [
    {
      label: "Up and out",
      primary: true,
      act: () => {
        if (petDue(g)) offerPet();
      },
    },
  ]);
}

/** Rain can be heard; snow falls without a sound. */
function weatherSound(): void {
  setRain(g.weather === "rain" && seasonOf(g.day) !== 3);
  tuneNow();
}

/** The season's tune, played the calm way at night and when it rains or snows. */
function tuneNow(): void {
  setTune(seasonOf(g.day), g.weather === "rain" || g.minutes >= EVENING);
}

/** The night: a fade, then the morning's news. */
function endDay(passedOut: boolean): void {
  if (asleep) return;
  asleep = true;
  jobs = [];
  fishing = null;
  hero.path = [];
  play("sleep");
  // the tune stops for the night and starts again once the morning has been rung in
  restTune(3);
  fadeEl.classList.add("on");
  window.setTimeout(() => {
    const before = seasonOf(g.day);
    const morning = sleep(g, passedOut);
    if (seasonOf(g.day) !== before) land = landArt(seasonOf(g.day));
    settle();
    changed();
    save();
    weatherSound();
    fadeEl.classList.remove("on");
    asleep = false;
    showMorning(morning);
    play("morning");
  }, 550);
}

const HELP: readonly string[] = [
  "Tap anywhere to walk there. Tap a tree, a rock or weeds and you clear them; tap a ripe crop or something wild and you pick it. Several taps queue up, and a drag does a whole row.",
  "To grow a crop: pick the hoe and tap grass on your farm, pick seeds and tap the dug soil, then pick the can and water it. Water each crop every day until it is ripe; rain does it for you. Fill the can at the pond.",
  "Tools use energy, the bar at the top. Pick food on your belt and press Eat, or sleep. Tap the farmhouse to go to bed. At 2 at night you drop where you stand, and wake up tired.",
  "Put what you grow in the bin by the house to be paid in the morning, or sell it at the village shop to the east, open 9 to 6. The shop sells the seeds of the season. A season lasts 14 days, and a crop of the wrong season does not survive it.",
  "The workbench by the bin makes sprinklers from stone and wood. With empty hands, tap a sprinkler to pick it up again.",
  "East of the farmhouse stand an old hen house and a byre. Mend them at the workbench and the shop sells hens and cows. Tap a shed to put hay in its trough: each animal eats one a night. A hen that was fed leaves an egg in the yard, and a cow that was fed has milk. Tap an animal to make a fuss of it, and to milk a cow; the fonder they are, the more they give. They stay in when it rains and after 6.",
  "Pick the rod and tap the pond to cast. The float may twitch as a fish tries the bait: wait. When it goes right under, tap to pull, and be quick with the better fish. Which fish bite depends on the season, the weather and the hour; rain brings them on.",
  "Tap the farmhouse and choose Cook to make a meal from what you carry. A fish has to be cooked before it is eaten. A meal gives far more energy than its makings and sells for more.",
  "Three people live in the village. Say hello each day, and pick something on your belt first to give it as a present. As they warm to you they put things aside for you.",
  "A lane runs south from the village square, through the meadow, to an old quarry. Its rocks give more stone than the stones of your fields; some hold copper or iron ore, and a few hold quartz. More rock comes down each night.",
  "Tobin, the carpenter, builds on to the farmhouse: tap the farmhouse and choose Build on. First a kitchen, which cooks more dishes; then an upstairs, where a night's sleep gives more energy. Each takes coins, wood, stone and ore from the quarry, and is built in the night.",
  "Early on, a puppy and a kitten are brought to your door, and one stays. A dog goes where you go; a cat keeps to the farm. Tap yours to make a fuss of it. A fond one sometimes brings you something in the morning.",
  "Menu, Backup saves the whole farm as a file or as text, and restores one. The farm is kept by the browser, so clearing the browser's data loses it: keep a backup.",
  "To have the farm on your home screen: in Safari, tap Share, then Add to Home Screen. It then opens full screen and plays with no network. A farm on the home screen is kept apart from the one in Safari: make a backup in Safari first, and restore it there.",
  "There is a tune for each season, played more quietly at night and in the rain. Sound and music can each be turned off in Menu. A phone set to silent stays silent.",
  "The farm plays with the phone upright or on its side. A tablet shows more of the land.",
];

function openHelp(): void {
  openSheet(
    "How to play",
    HELP.map((text) => h("p", "", text)),
    [{ label: "Close", primary: true }],
  );
}

/** When a fish bites, in words. */
function whenText(fish: Fish): string {
  const names = fish.seasons.map((s, index) => (index ? (SEASONS[s] ?? "").toLowerCase() : (SEASONS[s] ?? "")));
  const seasons = fish.seasons.length === 4 ? "All year" : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
  const sky = fish.weather === "rain" ? ", only in the rain" : fish.weather === "sun" ? ", only under a clear sky" : "";
  const hours = fish.from > 0 ? `, after ${clockText(fish.from)}` : fish.to < 24 * 60 ? `, before ${clockText(fish.to)}` : "";
  return `${seasons}${sky}${hours}.`;
}

function openJournal(): void {
  const goals = GOALS.map((goal) => {
    const done = g.goals.includes(goal.id);
    const row = h("p", done ? "goal done" : "goal");
    const text = h("span");
    text.append(h("b", "", goal.title), ` ${goal.how} ${done ? "Done." : `Pays ${goal.reward} coins.`}`);
    row.append(h("i", "", done ? "✓" : "·"), text);
    return row;
  });
  const people = NPCS.map((npc) => {
    const friend = g.friends[npc.id];
    const today = friend?.gifted ? "Had a present today." : friend?.talked ? "You have said hello today." : "Not seen today.";
    const row = h("p", "goal");
    const text = h("span");
    text.append(h("b", "", npc.name), ` ${npc.about} ${today}`);
    row.append(h("i", "hearts", "♥"), text);
    const hearts = h("p", "hearts", heartsText(friend?.points ?? 0));
    const block = h("div");
    block.append(row, hearts);
    return block;
  });
  const beasts = g.animals.map((animal) => {
    const row = h("p", "goal");
    const text = h("span");
    const today = animal.kind === "cow" && animal.ready ? "Has milk to give." : animal.fed ? "Fed and well." : "Was not fed last night.";
    text.append(h("b", "", animal.name), ` A ${BREEDS[animal.kind].name.toLowerCase()}. ${today}${animal.petted ? " Had a fuss today." : ""}`);
    row.append(h("i", "hearts", "♥"), text);
    const block = h("div");
    block.append(row, h("p", "hearts", fondText(animal)));
    return block;
  });
  if (g.pet) {
    const row = h("p", "goal");
    const text = h("span");
    text.append(h("b", "", g.pet.name), ` Your ${g.pet.kind}. ${g.pet.petted ? "Had a fuss today." : "Would like a fuss."}`);
    row.append(h("i", "hearts", "♥"), text);
    const block = h("div");
    block.append(row, h("p", "hearts", petFond(g.pet)));
    beasts.unshift(block);
  }
  const landed = FISH_LIST.filter((fish) => has(g.stats.caught, fish.id) > 0);
  const fishes: Node[] = landed.map((fish) => {
    const row = h("p", "goal");
    const text = h("span");
    text.append(h("b", "", fish.name), ` × ${has(g.stats.caught, fish.id)}. ${whenText(fish)}`);
    row.append(h("i", "", "·"), text);
    return row;
  });
  if (landed.length < FISH_LIST.length) fishes.push(h("p", "note", `${plural(FISH_LIST.length - landed.length, "kind")} not yet caught. They differ by season, weather and hour.`));
  const kinds = CROP_LIST.filter((crop) => has(g.stats.shipped, crop.id) > 0).length;
  const sums = `Year ${yearOf(g.day)}. ${g.stats.earned.toLocaleString("en")} coins earned, ${plural(g.stats.harvested, "crop")} picked, ${kinds} of ${CROP_LIST.length} kinds sold, ${g.stats.fish} fish landed, ${plural(g.stats.cooked, "meal")} cooked, ${plural(g.stats.quarried, "quarry rock")} broken. The farmhouse ${g.house >= 2 ? "has a kitchen and an upstairs" : g.house === 1 ? "has a kitchen" : "is as you found it"}.`;
  openSheet("Journal", [h("p", "", sums), h("p", "sub", "Goals"), ...goals, h("p", "sub", "The village"), ...people, ...(beasts.length ? [h("p", "sub", "The animals"), ...beasts] : []), h("p", "sub", "Fish"), ...fishes], [{ label: "Close", primary: true }]);
}

function openMenu(): void {
  openSheet(
    "Mossbank Farm",
    [h("p", "", `${dateText(g.day)}, year ${yearOf(g.day)}. The farm is saved as you play.`)],
    [
      { label: "Journal", act: openJournal },
      { label: "How to play", act: openHelp },
      {
        label: isMuted() ? "Sound: off" : "Sound: on",
        act: () => {
          setMuted(!isMuted());
          stored.set(SOUND_KEY, isMuted() ? "off" : "on");
          play("chime");
          openMenu();
        },
      },
      {
        label: isMusicOn() ? "Music: on" : "Music: off",
        act: () => {
          setMusicOn(!isMusicOn());
          stored.set(MUSIC_KEY, isMusicOn() ? "on" : "off");
          openMenu();
        },
      },
      { label: "Backup", act: openBackup },
      {
        label: "Start over",
        act: () =>
          openSheet("Start over", [h("p", "", "This ends the farm you have and begins a new one on the first day of spring. It cannot be undone.")], [
            { label: "Keep my farm", primary: true },
            { label: "End it and start over", act: startOver },
          ]),
      },
      { label: "Close", primary: true },
    ],
  );
}

/** A farm in a few words, to tell one from another. */
function farmText(farm: Game): string {
  const animals = farm.animals.length ? `, ${plural(farm.animals.length, "animal")}` : "";
  return `${dateText(farm.day)}, year ${yearOf(farm.day)}, with ${farm.coins.toLocaleString("en")} coins${animals}`;
}

/** Makes another farm the one that is played, in place of this one. */
function takeFarm(farm: Game): void {
  g = farm;
  held = "";
  land = landArt(seasonOf(g.day));
  floats.length = 0;
  weatherSound();
  settle();
  changed();
  save();
  restTune(0.5);
}

function askRestore(backup: Backup): void {
  const when = backup.saved ? new Date(backup.saved) : null;
  const made = when && !Number.isNaN(when.getTime()) ? ` It was made on ${when.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}.` : "";
  openSheet(
    "Restore this farm?",
    [h("p", "quote", `${farmText(backup.game)}.`), h("p", "", `${made} It takes the place of the farm you have now: ${farmText(g)}. That cannot be undone.`.trim())],
    [
      { label: "Keep my farm", primary: true, act: openBackup },
      {
        label: "Restore it",
        act: () => {
          takeFarm(backup.game);
          say("The farm is restored.");
        },
      },
    ],
  );
}

/** The farm as a file or as text, out and in: to keep it safe, or to carry it to another phone or to the home screen. */
function openBackup(): void {
  const note = h("p", "note", "");
  const tell = (text: string): void => {
    note.textContent = text;
  };
  const text = (): string => packBackup(g, new Date().toISOString());
  const box = h("textarea", "paste");
  box.rows = 3;
  box.placeholder = "Or paste the text of a backup here";
  box.spellcheck = false;
  box.autocapitalize = "off";
  box.setAttribute("autocorrect", "off");
  box.setAttribute("aria-label", "The text of a backup");
  const read = (raw: string): void => {
    const backup = readBackup(raw);
    if (backup) askRestore(backup);
    else tell(raw.trim() ? "That is not a Mossbank Farm backup, or part of it is missing." : "There is nothing to restore yet: paste a backup into the box first.");
  };

  const saveFile = async (): Promise<void> => {
    const file = new File([text()], `mossbank-farm-${dateText(g.day).toLowerCase().replace(" ", "-")}-year-${yearOf(g.day)}.txt`, { type: "text/plain" });
    // a phone hands the file to its share sheet, where Save to Files is; elsewhere it is downloaded
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Mossbank Farm backup" });
        tell("Shared. Save to Files keeps it on the phone.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    tell(`Saved as ${file.name}, where your downloads go.`);
  };
  const copy = async (): Promise<void> => {
    const packed = text();
    try {
      await navigator.clipboard.writeText(packed);
      tell("Copied. Paste it into a note or a message to yourself to keep it.");
    } catch {
      // no clipboard to write to: put it where it can be copied by hand
      box.value = packed;
      box.focus();
      box.select();
      tell("The backup is in the box. Copy all of it.");
    }
  };
  const paste = async (): Promise<void> => {
    try {
      box.value = await navigator.clipboard.readText();
      read(box.value);
    } catch {
      box.focus();
      tell("Tap in the box, hold, and choose Paste.");
    }
  };
  const picker = h("input");
  picker.type = "file";
  picker.accept = ".txt,.json,text/plain,application/json";
  picker.hidden = true;
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (!file) return;
    if (file.size > 2_000_000) return tell("That file is far too big to be a backup.");
    file.text().then(read, () => tell("That file could not be read."));
  });

  const out = h("div", "sizes");
  out.append(
    button("Save a file", () => void saveFile()),
    button("Copy as text", () => void copy()),
  );
  const back = h("div", "sizes");
  back.append(
    button("Choose a file", () => picker.click()),
    button("Paste", () => void paste()),
    button("Restore", () => read(box.value)),
  );
  openSheet(
    "Backup",
    [
      h("p", "", "A backup is your whole farm as a file or as text. Keep one somewhere safe, or use it to carry the farm to another phone, or to the farm on your home screen."),
      h("p", "sub", `Back up this farm: ${farmText(g)}`),
      out,
      h("p", "sub", "Restore a farm from a backup"),
      back,
      box,
      picker,
      note,
    ],
    [{ label: "Close", primary: true }],
  );
}

function welcome(): void {
  openSheet(
    "Mossbank Farm",
    [
      h("p", "quote", "The old farm at Mossbank is yours. It has gone a little wild."),
      h("p", "", "Tap to walk. Pick the hoe on your belt and tap the grass to dig, plant your radish seeds, then water them with the can. Tap the farmhouse to sleep, and the crops grow overnight."),
      h("p", "", "The village is along the road to the east. Menu has the rest."),
    ],
    [{ label: "How to play", act: openHelp }, { label: "Begin", primary: true }],
  );
}

function startOver(): void {
  takeFarm(newGame(Date.now()));
  welcome();
}

el("menu").addEventListener("click", openMenu);

// ---------------------------------------------------------------- the farmer at work

interface Float {
  x: number;
  y: number;
  text: string;
  icon: string;
  age: number;
}
const floats: Float[] = [];
/** Trees and rocks that have just been struck, and how long they still shake. */
const struck = new Map<number, number>();

function face(x: number, y: number): void {
  if (x < g.px) hero.dir = LEFT;
  else if (x > g.px) hero.dir = RIGHT;
  else if (y < g.py) hero.dir = UP;
  else hero.dir = DOWN;
}

function talkJob(job: Job): boolean {
  const w = walkers.find((walker) => walker.npc.id === job.npc);
  if (!w || w.hidden) {
    jobs.shift();
    if (w) say(`${w.npc.name} has gone in.`);
    return true;
  }
  const beside = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ]
    .filter(([dx, dy]) => walkable(g, w.cx + (dx ?? 0), w.cy + (dy ?? 0)))
    .map(([dx, dy]) => cellOf(w.cx + (dx ?? 0), w.cy + (dy ?? 0)));
  const path = findPath(g, g.px, g.py, beside);
  if (!path) {
    jobs.shift();
    say("You can't get there.");
    return true;
  }
  if (path.length) {
    hero.path = path;
    return true;
  }
  // wait for them to finish their step
  if (w.fx !== w.cx || w.fy !== w.cy) return false;
  jobs.shift();
  face(w.cx, w.cy);
  w.dir = [UP, RIGHT, LEFT, DOWN][hero.dir] ?? DOWN;
  openTalk(w.npc.id);
  return true;
}

/**
 * Turns the farmer to the water beside them and says where the float lands: two tiles out if the
 * water goes that far, the nearest to the tile that was tapped. Null on a bank with no water by it.
 */
function floatSpot(tx: number, ty: number): [number, number] | null {
  const wet = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && WORLD.ground[cellOf(x, y)] === WATER;
  const ways = (
    [
      [0, 1, DOWN],
      [1, 0, RIGHT],
      [-1, 0, LEFT],
      [0, -1, UP],
    ] as const
  )
    .filter(([dx, dy]) => wet(g.px + dx, g.py + dy))
    .sort((a, b) => Math.abs(g.px + a[0] - tx) + Math.abs(g.py + a[1] - ty) - (Math.abs(g.px + b[0] - tx) + Math.abs(g.py + b[1] - ty)));
  const way = ways[0];
  if (!way) return null;
  const [dx, dy, dir] = way;
  hero.dir = dir;
  return wet(g.px + dx * 2, g.py + dy * 2) ? [g.px + dx * 2, g.py + dy * 2] : [g.px + dx, g.py + dy];
}

function article(name: string): string {
  return /^[aeiou]/i.test(name) ? "an" : "a";
}

/** A tap while the line is out: the fish, if the float is under; an empty hook if not. */
function pull(): void {
  const f = fishing;
  // the tap that cast is not a pull
  if (!f || f.t < 0.4) return;
  fishing = null;
  hero.acting = ACT_TIME;
  hero.tool = "pole";
  if (!f.under) {
    say(f.nibbled ? "Too soon: that was only a nibble. Wait for the float to go right under." : "Too soon. Wait for the float to go under.");
    play("lift");
    return;
  }
  const result = catchFish(g, f.bite.fish);
  if (!result.ok) return;
  const name = itemOf(f.bite.fish).name.toLowerCase();
  floats.push({ x: hero.fx, y: hero.fy - 0.7, text: "+1", icon: f.bite.fish, age: 0 });
  say(`You land ${article(name)} ${name}.${result.first ? " A new kind for the journal." : ""}`);
  play("catch");
  changed();
}

function updateFishing(dt: number): void {
  const f = fishing;
  if (!f) return;
  f.t += dt;
  f.twitch = Math.max(0, f.twitch - dt);
  if (!f.under) {
    if (f.t >= (f.bite.nibbles[f.nibbled] ?? Infinity)) {
      f.nibbled++;
      f.twitch = 0.3;
      play("nibble");
    }
    if (f.t >= f.bite.wait) {
      f.under = true;
      play("bite");
    }
  } else if (f.t >= f.bite.wait + f.bite.window) {
    fishing = null;
    say("It got away.");
    play("no");
  }
}

/** A fuss for an animal in the yard, and the milk of a cow that has some. */
function tendJob(job: Job): boolean {
  const critter = critters.find((c) => c.id === job.animal);
  const animal = g.animals.find((a) => a.id === job.animal);
  if (!critter || !animal || critter.hidden) {
    jobs.shift();
    if (animal) say(`${animal.name} has gone in. Tap the ${itemOf(BREEDS[animal.kind].shed).name.toLowerCase()} to see them.`);
    return true;
  }
  const beside = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ]
    .filter(([dx, dy]) => walkable(g, critter.cx + (dx ?? 0), critter.cy + (dy ?? 0)))
    .map(([dx, dy]) => cellOf(critter.cx + (dx ?? 0), critter.cy + (dy ?? 0)));
  const path = findPath(g, g.px, g.py, beside);
  if (!path) {
    jobs.shift();
    say("You can't get there.");
    return true;
  }
  if (path.length) {
    hero.path = path;
    return true;
  }
  // wait for it to finish its step
  if (critter.fx !== critter.cx || critter.fy !== critter.cy) return false;
  jobs.shift();
  face(critter.cx, critter.cy);
  if (critter.cx !== g.px) critter.left = critter.cx > g.px;
  const milked = animal.kind === "cow" && animal.ready ? milk(g, animal.id) : null;
  const stroked = pet(g, animal.id);
  const got = milked?.ok ? (milked.gain ?? []) : [];
  got.forEach(([id, n], index) => floats.push({ x: critter.cx, y: critter.cy - 0.3 - index * 0.45, text: `+${n}`, icon: id, age: 0 }));
  if (stroked.ok) floats.push({ x: critter.cx, y: critter.cy - 0.3 - got.length * 0.45, text: "♥", icon: "", age: 0 });
  play(voiceOf(animal.kind));
  if (got.length) play("refill");
  hero.acting = ACT_TIME;
  hero.tool = "";
  critter.rest = Math.max(critter.rest, 1.5);
  if (got.length) say(`${animal.name} gives milk${stroked.ok ? " and likes the fuss" : ""}. ${fondText(animal)}`);
  else if (stroked.ok) say(`${animal.name} likes the fuss. ${fondText(animal)}`);
  else say(stroked.msg ?? "");
  changed();
  return true;
}

/** A fuss for the dog or the cat. */
function strokeJob(): boolean {
  const m = mate;
  const pet = g.pet;
  if (!m || !pet) {
    jobs.shift();
    return true;
  }
  const path = findPath(g, g.px, g.py, besideCells(m.cx, m.cy));
  if (!path) {
    jobs.shift();
    say("You can't get there.");
    return true;
  }
  if (path.length) {
    hero.path = path;
    return true;
  }
  // wait for it to finish its step
  if (m.fx !== m.cx || m.fy !== m.cy) return false;
  jobs.shift();
  face(m.cx, m.cy);
  if (m.cx !== g.px) m.left = m.cx > g.px;
  const stroked = strokePet(g);
  if (stroked.ok) floats.push({ x: m.cx, y: m.cy - 0.3, text: "♥", icon: "", age: 0 });
  play(voiceOfPet(pet.kind));
  hero.acting = ACT_TIME;
  hero.tool = "";
  // it sits to be made a fuss of
  m.still = 2;
  m.rest = 3;
  if (stroked.ok) say(`${pet.name} ${pet.kind === "dog" ? "wags all over" : "purrs"}. ${petFond(pet)}`);
  else say(`${pet.name} ${pet.kind === "dog" ? "rolls over for more" : "leans on your hand"}. ${petFond(pet)}`);
  changed();
  return true;
}

/** Takes up the first job: walks towards it, or does it. False when there is nothing to do yet. */
function nextJob(): boolean {
  const job = jobs[0];
  if (!job) return false;
  if (job.intent === "talk") return talkJob(job);
  if (job.intent === "tend") return tendJob(job);
  if (job.intent === "stroke") return strokeJob();
  const intent = intentAt(g, job.held, job.x, job.y);
  if (intent !== job.intent) {
    jobs.shift();
    return true;
  }
  const path = findPath(g, g.px, g.py, standCells(g, intent, job.x, job.y));
  if (!path) {
    jobs.shift();
    say("You can't get there.");
    return true;
  }
  if (path.length) {
    hero.path = path;
    return true;
  }
  face(job.x, job.y);
  switch (intent) {
    case "walk":
      jobs.shift();
      return true;
    case "bed":
      hero.dir = UP;
      askSleep();
      return true;
    case "bin":
      openBin();
      return true;
    case "bench":
      openBench();
      return true;
    case "shop":
      hero.dir = UP;
      jobs = [];
      openShop("buy");
      return true;
    case "coop":
    case "barn":
      hero.dir = UP;
      openShed(intent === "coop" ? "hen" : "cow");
      return true;
  }
  const float = intent === "fish" ? floatSpot(job.x, job.y) : null;
  const result = perform(g, intent, job.held, job.x, job.y);
  if (!result.ok) {
    jobs = [];
    say(result.msg ?? "");
    if (result.msg) play("no");
    return true;
  }
  // a tree or a rock sounds different on the blow that brings it down
  const down = Boolean(result.gain?.length);
  play(intent === "chop" ? (down ? "fell" : "chop") : intent === "mine" ? (down ? "crack" : "mine") : (SOUND_FOR[intent] ?? "tap"));
  if (intent !== "chop" && intent !== "mine") jobs.shift();
  hero.acting = ACT_TIME;
  hero.tool = TOOL_FOR[intent] ?? "";
  if (intent === "chop" || intent === "mine") struck.set(cellOf(job.x, job.y), 0.25);
  (result.gain ?? []).forEach(([id, n], index) => floats.push({ x: job.x, y: job.y - 0.3 - index * 0.45, text: `+${n}`, icon: id, age: 0 }));
  if (intent === "refill") say("Filled the can.");
  if (result.bite && float) {
    fishing = { x: float[0], y: float[1], bite: result.bite, t: 0, nibbled: 0, twitch: 0, under: false };
    jobs = [];
    if (g.stats.fish === 0) say("Wait for the float to go right under, then tap.");
  }
  changed();
  return true;
}

function updateHero(dt: number): void {
  if (hero.acting > 0) {
    hero.acting -= dt;
    return;
  }
  let budget = WALK_SPEED * dt;
  while (budget > 0) {
    if (hero.fx === g.px && hero.fy === g.py) {
      if (!hero.path.length && (!nextJob() || hero.acting > 0 || sheetOpen)) break;
      const next = hero.path.shift();
      if (next === undefined) break;
      if (!walkable(g, xOf(next), yOf(next))) {
        hero.path = [];
        break;
      }
      face(xOf(next), yOf(next));
      g.px = xOf(next);
      g.py = yOf(next);
      play("step");
      unsaved = true;
    }
    const dx = g.px - hero.fx;
    const dy = g.py - hero.fy;
    const left = Math.abs(dx) + Math.abs(dy);
    if (left <= budget) {
      hero.fx = g.px;
      hero.fy = g.py;
      budget -= left;
    } else {
      hero.fx += Math.sign(dx) * budget;
      hero.fy += Math.sign(dy) * budget;
      budget = 0;
    }
  }
  if (hero.fx !== g.px || hero.fy !== g.py) hero.phase += dt * 10;
  else hero.phase = 0;
}

function updateWalkers(dt: number): void {
  for (const w of walkers) {
    const spot = npcSpot(w.npc, g.minutes, g.weather);
    const [tx, ty] = spot ?? w.npc.home;
    if (w.hidden) {
      if (!spot) continue;
      // out of the door
      w.hidden = false;
      [w.cx, w.cy] = w.npc.home;
      w.fx = w.cx;
      w.fy = w.cy;
    }
    if (w.fx === w.cx && w.fy === w.cy) {
      w.phase = 0;
      // stand still for a farmer on their way over
      if (jobs[0]?.npc === w.npc.id) continue;
      if (w.cx === tx && w.cy === ty) {
        if (!spot) w.hidden = true;
        continue;
      }
      if (w.path[w.path.length - 1] !== cellOf(tx, ty)) w.path = findPath(g, w.cx, w.cy, [cellOf(tx, ty)]) ?? [];
      const next = w.path.shift();
      if (next === undefined || !walkable(g, xOf(next), yOf(next))) {
        // no way through: be there anyway
        w.path = [];
        [w.cx, w.cy, w.fx, w.fy] = [tx, ty, tx, ty];
        continue;
      }
      w.dir = xOf(next) < w.cx ? LEFT : xOf(next) > w.cx ? RIGHT : yOf(next) < w.cy ? UP : DOWN;
      w.cx = xOf(next);
      w.cy = yOf(next);
    }
    const step = NPC_SPEED * dt;
    const dx = w.cx - w.fx;
    const dy = w.cy - w.fy;
    if (Math.abs(dx) + Math.abs(dy) <= step) {
      w.fx = w.cx;
      w.fy = w.cy;
    } else {
      w.fx += Math.sign(dx) * step;
      w.fy += Math.sign(dy) * step;
    }
    w.phase += dt * 6;
  }
}

/** By day the animals wander the yard a tile at a time; at dusk and in the rain they walk to their door and go in. */
function updateCritters(dt: number): void {
  const out = animalsOut(g);
  for (const c of critters) {
    const [doorX, doorY] = doorOf(c.kind, c.id);
    if (c.hidden) {
      if (!out) continue;
      c.hidden = false;
      [c.cx, c.cy, c.fx, c.fy] = [doorX, doorY, doorX, doorY];
      c.rest = Math.random() * 1.5;
    }
    if (c.fx === c.cx && c.fy === c.cy) {
      c.phase = 0;
      // stand still for a farmer on their way over
      if (jobs[0]?.animal === c.id) continue;
      let next: number | undefined;
      if (!out) {
        if (c.cx === doorX && c.cy === doorY) {
          c.hidden = true;
          continue;
        }
        next = findPath(g, c.cx, c.cy, [cellOf(doorX, doorY)])?.[0];
        if (next === undefined) {
          c.hidden = true;
          continue;
        }
      } else {
        c.rest -= dt;
        if (c.rest > 0) continue;
        const ways = [
          [0, 1],
          [1, 0],
          [-1, 0],
          [0, -1],
        ].filter(([dx, dy]) => yardFree(c.cx + (dx ?? 0), c.cy + (dy ?? 0), c));
        const way = ways[Math.floor(Math.random() * ways.length)];
        // a hen scurries on as often as not; a cow takes its time
        c.rest = c.kind === "hen" ? (Math.random() < 0.45 ? 0 : 0.6 + Math.random() * 3.5) : 1.5 + Math.random() * 6;
        if (!way) continue;
        next = cellOf(c.cx + (way[0] ?? 0), c.cy + (way[1] ?? 0));
      }
      if (xOf(next) !== c.cx) c.left = xOf(next) < c.cx;
      c.cx = xOf(next);
      c.cy = yOf(next);
    }
    const step = CRITTER_SPEED[c.kind] * (out ? 1 : 1.6) * dt;
    const dx = c.cx - c.fx;
    const dy = c.cy - c.fy;
    if (Math.abs(dx) + Math.abs(dy) <= step) {
      c.fx = c.cx;
      c.fy = c.cy;
    } else {
      c.fx += Math.sign(dx) * step;
      c.fy += Math.sign(dy) * step;
    }
    c.phase += dt * (c.kind === "hen" ? 9 : 4);
  }
}

/** Whether the pet is where it stays put: on the doorstep at night, and a cat there out of the rain or with the farmer away. */
function mateAtRest(m: Mate, pet: Pet): boolean {
  if (m.cx !== DOORSTEP[0] || m.cy !== DOORSTEP[1]) return false;
  return g.minutes >= PET_BEDTIME || (pet.kind === "cat" && (g.weather === "rain" || g.px > 27));
}

/** Where the pet is making for, or null when it is content where it is. */
function mateGoal(m: Mate, pet: Pet): readonly [number, number] | null {
  const home = m.cx === DOORSTEP[0] && m.cy === DOORSTEP[1] ? null : DOORSTEP;
  if (g.minutes >= PET_BEDTIME || (pet.kind === "cat" && g.weather === "rain")) return home;
  const far = Math.abs(m.cx - g.px) + Math.abs(m.cy - g.py);
  // a cat keeps to the farm, and comes over in its own time; a dog stays at the farmer's heel
  if (pet.kind === "cat") return g.px > 27 ? home : far > 4 ? [g.px, g.py] : null;
  return far > 2 ? [g.px, g.py] : null;
}

function updateMate(dt: number): void {
  const m = mate;
  const pet = g.pet;
  if (!m || !pet) return;
  if (m.fx === m.cx && m.fy === m.cy) {
    m.phase = 0;
    m.still += dt;
    // stay put for a farmer on their way over
    if (jobs[0]?.intent === "stroke") return;
    const goal = mateGoal(m, pet);
    let next: number | undefined;
    if (goal) {
      const [gx, gy] = goal;
      const beside = gx === g.px && gy === g.py ? besideCells(gx, gy) : [];
      next = findPath(g, m.cx, m.cy, beside.length ? beside : [cellOf(gx, gy)])?.[0];
    } else if (!mateAtRest(m, pet)) {
      // nothing to do: now and then it noses about, never far from the farmer
      m.rest -= dt;
      if (m.rest > 0) return;
      m.rest = pet.kind === "dog" ? 2 + Math.random() * 5 : 7 + Math.random() * 12;
      const ways = besideCells(m.cx, m.cy).filter((c) => {
        const far = Math.abs(xOf(c) - g.px) + Math.abs(yOf(c) - g.py);
        return far > 0 && far <= 3;
      });
      next = ways[Math.floor(Math.random() * ways.length)];
    }
    if (next === undefined) return;
    if (xOf(next) !== m.cx) m.left = xOf(next) < m.cx;
    m.cx = xOf(next);
    m.cy = yOf(next);
    m.still = 0;
  }
  const far = Math.abs(m.cx - g.px) + Math.abs(m.cy - g.py);
  const step = (pet.kind === "dog" ? (far > 5 ? 7.5 : 4.5) : 3.2) * dt;
  const dx = m.cx - m.fx;
  const dy = m.cy - m.fy;
  if (Math.abs(dx) + Math.abs(dy) <= step) {
    m.fx = m.cx;
    m.fy = m.cy;
  } else {
    m.fx += Math.sign(dx) * step;
    m.fy += Math.sign(dy) * step;
  }
  m.phase += dt * 10;
}

let clockOwed = 0;
function update(dt: number): void {
  clockOwed += dt * MINUTES_PER_SECOND;
  if (clockOwed >= 1) {
    const whole = Math.floor(clockOwed);
    clockOwed -= whole;
    if (advance(g, whole)) {
      say("It is 2 at night. You can't keep your eyes open.");
      endDay(true);
      return;
    }
    tuneNow();
    paintHud();
  }
  updateHero(dt);
  updateFishing(dt);
  updateWalkers(dt);
  updateCritters(dt);
  updateMate(dt);
  for (const [cell, left] of struck) {
    if (left <= dt) struck.delete(cell);
    else struck.set(cell, left - dt);
  }
  for (const float of floats) float.age += dt;
  while (floats[0] && floats[0].age > 1.1) floats.shift();
}

// ---------------------------------------------------------------- touch

/** Device pixels to a tile, and art pixels to device pixels. */
let tile = 48;
let unit = 3;
let camX = 0;
let camY = 0;

function tileUnder(e: PointerEvent): [number, number] {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width) + camX;
  const y = (e.clientY - rect.top) * (canvas.height / rect.height) + camY;
  return [Math.floor(x / tile), Math.floor(y / tile)];
}

/** What a finger that went down is doing as it drags: more of the same work, or leading the way. */
let stroke: { id: number; intent: Intent; x: number; y: number } | null = null;

function ask(list: Job[]): void {
  jobs = list;
  hero.path = [];
}
function queued(x: number, y: number): boolean {
  return jobs.some((job) => job.x === x && job.y === y);
}

function tap(x: number, y: number): Intent | null {
  const walker = walkers.find((w) => !w.hidden && Math.round(w.fx) === x && Math.round(w.fy) === y);
  if (walker) {
    ask([{ x, y, intent: "talk", held, npc: walker.npc.id }]);
    return null;
  }
  const critter = critters.find((c) => !c.hidden && Math.round(c.fx) === x && Math.round(c.fy) === y);
  if (critter) {
    ask([{ x, y, intent: "tend", held, animal: critter.id }]);
    return null;
  }
  let intent = intentAt(g, held, x, y);
  // a tap on the crown of a tree means the tree
  if (intent === "walk" || intent === "none") {
    const below = thingAt(g, x, y + 1);
    if (below?.k === "tree" && below.age >= TREE_AGE) {
      y += 1;
      intent = "chop";
    }
  }
  // a tap on the dog or the cat is a fuss, unless there is work to do on the tile it has chosen to sit on
  if (mate && (intent === "walk" || intent === "none") && Math.round(mate.fx) === x && Math.round(mate.fy) === y) {
    ask([{ x, y, intent: "stroke", held }]);
    return null;
  }
  if (intent === "none") {
    const thing = thingAt(g, x, y);
    if (thing?.k === "sprinkler") say("With empty hands, tap a sprinkler to pick it up.");
    else if (WORLD.ground[cellOf(x, y)] === WATER) say("Pick the watering can to fill it here.");
    return null;
  }
  const job: Job = { x, y, intent, held };
  if (WORK.has(intent) && jobs.length && jobs.every((other) => WORK.has(other.intent))) {
    if (!queued(x, y) && jobs.length < MAX_JOBS) jobs.push(job);
  } else ask([job]);
  if (intent === "walk") {
    const thing = thingAt(g, x, y);
    if (thing?.k === "soil" && thing.crop) {
      const crop = cropOf(thing.crop.id);
      const left = crop.days - thing.crop.grown;
      say(`${crop.name}: ${plural(left, "more day")}${thing.wet ? "" : ". It needs water"}.`);
    }
  }
  return intent;
}

canvas.addEventListener("pointerdown", (e) => {
  if (sheetOpen || asleep) return;
  if (fishing) {
    pull();
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = tileUnder(e);
  const intent = tap(x, y);
  stroke = intent && (PAINT.has(intent) || intent === "walk") ? { id: e.pointerId, intent, x, y } : null;
});
canvas.addEventListener("pointermove", (e) => {
  if (!stroke || stroke.id !== e.pointerId || sheetOpen || asleep) return;
  const [x, y] = tileUnder(e);
  if (x === stroke.x && y === stroke.y) return;
  stroke.x = x;
  stroke.y = y;
  if (intentAt(g, held, x, y) !== stroke.intent) return;
  if (stroke.intent === "walk") ask([{ x, y, intent: "walk", held }]);
  else if (!queued(x, y) && jobs.length < MAX_JOBS) jobs.push({ x, y, intent: stroke.intent, held });
});
const lift = (e: PointerEvent): void => {
  if (stroke?.id === e.pointerId) stroke = null;
};
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);

// ---------------------------------------------------------------- drawing

function resize(): void {
  const rect = stageEl.getBoundingClientRect();
  const ratio = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(rect.width * ratio));
  canvas.height = Math.max(1, Math.round(rect.height * ratio));
  // whole art pixels: about ten tiles across a phone held upright, and a tile never much bigger than a
  // fingertip, so that a phone on its side or a tablet shows more of the land and not the same land larger
  const fit = Math.floor(Math.min(canvas.width / (16 * 9.5), canvas.height / (16 * 8)));
  unit = Math.max(2, Math.min(fit, Math.round((50 * ratio) / 16)));
  tile = 16 * unit;
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function put(art: Sprite, x: number, y: number, w = art.width * unit, hgt = art.height * unit): void {
  ctx.drawImage(art, x, y, w, hgt);
}

function grassOf(x: number, y: number): Sprite {
  const n = noise(x, y);
  return land.grass[n < 0.32 ? 0 : n < 0.62 ? 1 : n < 0.9 ? 2 : 3] ?? iconArt("");
}

/** The rock wall round the quarry: the woods' tiles that touch its floor, where no tree stands. */
const CLIFF: ReadonlySet<number> = new Set(
  Array.from({ length: W * H }, (_, c) => c).filter((c) => {
    if (WORLD.ground[c] !== WOODS) return false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = xOf(c) + dx;
        const y = yOf(c) + dy;
        if (x >= 0 && y >= 0 && x < W && y < H && WORLD.ground[cellOf(x, y)] === STONE) return true;
      }
    }
    return false;
  }),
);

function drawGround(x0: number, y0: number, x1: number, y1: number, ripple: number): void {
  const edge = (x: number, y: number, kind: number): boolean => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const other = WORLD.ground[cellOf(x, y)];
    return kind === PATH ? other !== PATH && other !== BUILT && other !== STONE : other !== WATER;
  };
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const c = cellOf(x, y);
      const sx = x * tile - camX;
      const sy = y * tile - camY;
      const ground = WORLD.ground[c];
      if (ground === PATH || ground === WATER) {
        put(ground === PATH ? land.path : (land.water[(ripple + x + y) % 2] ?? land.path), sx, sy);
        const wide = ground === PATH ? unit : unit * 2;
        ctx.fillStyle = ground === PATH ? land.grassDark : land.bank;
        if (edge(x - 1, y, ground)) ctx.fillRect(sx, sy, wide, tile);
        if (edge(x + 1, y, ground)) ctx.fillRect(sx + tile - wide, sy, wide, tile);
        if (edge(x, y - 1, ground)) ctx.fillRect(sx, sy, tile, wide);
        if (edge(x, y + 1, ground)) ctx.fillRect(sx, sy + tile - wide, tile, wide);
      } else if (ground === WOODS) put(CLIFF.has(c) ? land.cliff : land.woods, sx, sy);
      else if (ground === STONE) {
        put(land.stone[Math.floor(noise(x, y, 9) * land.stone.length)] ?? land.path, sx, sy);
        // the wall to the north throws a little shade
        if (y > 0 && WORLD.ground[cellOf(x, y - 1)] === WOODS) {
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.fillRect(sx, sy, tile, unit * 3);
        }
      }
      // the well stands on the paving of the square
      else if (ground === BUILT && placeAt(x, y)?.id === "well") put(land.path, sx, sy);
      else put(grassOf(x, y), sx, sy);
      const thing = g.tiles[c];
      if (thing?.k === "soil") put(thing.wet ? land.soilWet : land.soil, sx, sy);
    }
  }
}

function drawMarks(now: number): void {
  if (!jobs.length) return;
  const pulse = 0.55 + 0.25 * Math.sin(now / 160);
  ctx.lineWidth = unit;
  ctx.strokeStyle = `rgba(255,255,255,${pulse})`;
  for (const job of jobs) {
    const sx = job.x * tile - camX;
    const sy = job.y * tile - camY;
    if (job.intent === "walk") {
      ctx.beginPath();
      ctx.arc(sx + tile / 2, sy + tile / 2, tile * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    } else if (job.intent !== "talk" && job.intent !== "tend" && job.intent !== "stroke") ctx.strokeRect(sx + unit * 1.5, sy + unit * 1.5, tile - unit * 3, tile - unit * 3);
  }
}

function cropStage(grown: number, days: number): number {
  if (grown >= days) return 3;
  if (grown <= 0) return 0;
  return grown / days < 0.5 ? 1 : 2;
}

function drawThing(x: number, y: number, now: number): void {
  const c = cellOf(x, y);
  const sx = x * tile - camX;
  const sy = y * tile - camY;
  if (WORLD.ground[c] === WOODS) {
    if (!CLIFF.has(c)) put(land.tree, sx + Math.round((noise(x, y, 7) - 0.5) * 4) * unit, sy - tile - Math.floor(noise(x, y, 8) * 4) * unit);
    return;
  }
  const thing = g.tiles[c];
  if (!thing) return;
  const shake = struck.has(c) ? Math.round(Math.sin(now / 22) * 1.5) * unit : 0;
  switch (thing.k) {
    case "tree":
      if (thing.age >= TREE_AGE) put(land.tree, sx + shake, sy - tile);
      else put(land.sapling, sx + shake, sy);
      break;
    case "rock":
      put((thing.ore ? land.ore[thing.ore] : null) ?? land.rock, sx + shake, sy);
      break;
    case "weed":
      put(land.weed, sx, sy);
      break;
    case "sprinkler":
      put(iconArt(thing.item), sx, sy);
      break;
    case "forage": {
      const bob = Math.round(Math.sin(now / 400 + x) * 1) * unit;
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.ellipse(sx + tile / 2, sy + tile - unit * 2, unit * 4, unit * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      put(iconArt(thing.item), sx + unit * 2, sy + unit + bob, unit * 12, unit * 12);
      break;
    }
    case "soil":
      if (thing.crop) {
        const stage = cropStage(thing.crop.grown, cropOf(thing.crop.id).days);
        put(cropArt(thing.crop.id, stage), sx, sy - unit * 2);
        if (stage === 3 && Math.floor(now / 500 + x * 3 + y) % 4 === 0) {
          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.fillRect(sx + unit * 12, sy, unit, unit * 3);
          ctx.fillRect(sx + unit * 11, sy + unit, unit * 3, unit);
        }
      }
      break;
  }
}

const PLACE_ART: Readonly<Record<string, keyof Land>> = { shop: "shop", cottage1: "cottage1", cottage2: "cottage2", bin: "bin", bench: "bench", well: "well" };

/** A shed is a ruin until it is mended, and the farmhouse grows as it is built on to. */
function placeArt(id: string): Sprite | null {
  if (id === "house") return land.house[g.house] ?? land.house[0] ?? null;
  if (id === "coop") return g.sheds.hen.built ? land.coop : land.coopOld;
  if (id === "barn") return g.sheds.cow.built ? land.barn : land.barnOld;
  const art = land[PLACE_ART[id] ?? "bin"];
  return art instanceof HTMLCanvasElement ? art : null;
}

function drawCritter(c: Critter): void {
  const sx = Math.round(c.fx * tile - camX);
  const sy = Math.round(c.fy * tile - camY);
  const moving = c.fx !== c.cx || c.fy !== c.cy;
  const art = animalArt(c.kind, c.which, c.left, moving ? Math.floor(c.phase) % 2 : 0);
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(sx + tile / 2, sy + tile - unit * 1.5, unit * (c.kind === "hen" ? 4 : 9), unit * (c.kind === "hen" ? 1.5 : 2.5), 0, 0, Math.PI * 2);
  ctx.fill();
  put(art, sx + Math.round((16 - art.width) / 2) * unit, sy + tile - (art.height + 1) * unit);
}

/** The dog or the cat: trotting, standing, sitting once it has been still a moment, or asleep. */
function drawMate(m: Mate, pet: Pet): void {
  const sx = Math.round(m.fx * tile - camX);
  const sy = Math.round(m.fy * tile - camY);
  const moving = m.fx !== m.cx || m.fy !== m.cy;
  const asleep = !moving && ((mateAtRest(m, pet) && g.minutes >= PET_BEDTIME) || (pet.kind === "cat" && m.still > 14));
  const frame = moving ? Math.floor(m.phase) % 2 : asleep ? 3 : m.still > 1.2 ? 2 : 0;
  // sitting, it looks to the farmer
  const left = !moving && !asleep && m.cx !== g.px ? g.px < m.cx : m.left;
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(sx + tile / 2, sy + tile - unit * 1.5, unit * 5, unit * 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  put(petArt(pet.kind, left, frame), sx, sy - unit);
}

function drawPerson(art: Sprite, fx: number, fy: number): void {
  const sx = Math.round(fx * tile - camX);
  const sy = Math.round(fy * tile - camY);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(sx + tile / 2, sy + tile - unit * 1.5, unit * 5, unit * 2, 0, 0, Math.PI * 2);
  ctx.fill();
  put(art, sx, sy + tile - unit * 21);
}

function stepFrame(phase: number): number {
  return [1, 0, 2, 0][Math.floor(phase) % 4] ?? 0;
}

/** Where the tip of the rod is on the screen, for the line to start from. */
let rodTip: [number, number] = [0, 0];

function drawHero(): void {
  const moving = hero.fx !== g.px || hero.fy !== g.py;
  drawPerson(personArt("farmer", FARMER, hero.dir, moving ? stepFrame(hero.phase) : 0), hero.fx, hero.fy);
  // with a line out, the rod is held still over the water
  const holding = fishing !== null && hero.acting <= 0;
  if (!holding && (hero.acting <= 0 || !hero.tool)) return;
  // the tool, swung in the way the farmer faces
  const swing = holding ? 0.56 : 1 - hero.acting / ACT_TIME;
  const cx = hero.fx * tile - camX + tile / 2;
  const cy = hero.fy * tile - camY + tile / 2;
  const side = hero.dir === LEFT ? -1 : 1;
  const [ox, oy] = hero.dir === UP ? [0.3, -0.75] : hero.dir === DOWN ? [0.35, 0.2] : [0.6 * side, -0.2];
  const turn = -0.9 + swing * 1.6;
  ctx.save();
  ctx.translate(cx + ox * tile, cy + oy * tile);
  ctx.scale(side, 1);
  ctx.rotate(turn);
  put(iconArt(holding ? "pole" : hero.tool), -unit * 6, -unit * 9, unit * 12, unit * 12);
  ctx.restore();
  // the pole's tip is 12 across and 3 down in its 16 by 16 picture
  const tx = unit * 3.4;
  const ty = -unit * 6.4;
  rodTip = [cx + ox * tile + side * (tx * Math.cos(turn) - ty * Math.sin(turn)), cy + oy * tile + tx * Math.sin(turn) + ty * Math.cos(turn)];
}

/** The float on the water, the line out to it, and a mark over the farmer's head when a fish is on. */
function drawFishing(now: number): void {
  const f = fishing;
  if (!f) return;
  const sx = f.x * tile - camX + tile / 2;
  const sy = f.y * tile - camY + tile / 2;
  // rings on the water: slow while waiting, quick and wide when the float is pulled under
  const beat = f.under ? 320 : 1400;
  ctx.lineWidth = Math.max(1, unit * 0.6);
  for (let ring = 0; ring < (f.under ? 2 : 1); ring++) {
    const grown = (now / beat + ring * 0.5) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${(f.under ? 0.8 : 0.45) * (1 - grown)})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy + unit, unit * (2 + grown * (f.under ? 7 : 4)), unit * (1 + grown * (f.under ? 3 : 1.6)), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sink = f.under ? unit * 3 : f.twitch > 0 ? unit * (1 + Math.round(Math.sin(now / 40))) : Math.round(Math.sin(now / 420)) * unit * 0.5;
  if (!f.under) {
    ctx.fillStyle = "#2b2119";
    ctx.fillRect(sx - unit / 2, sy - unit * 4 + sink, unit, unit);
    ctx.fillStyle = "#e5484d";
    ctx.fillRect(sx - unit * 1.5, sy - unit * 3 + sink, unit * 3, unit * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sx - unit * 1.5, sy - unit + sink, unit * 3, Math.max(0, unit * 2 - sink));
  } else {
    ctx.fillStyle = "#e5484d";
    ctx.fillRect(sx - unit * 1.5, sy + unit * 0.5, unit * 3, unit);
  }
  if (hero.acting <= 0) {
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = Math.max(1, unit * 0.5);
    ctx.beginPath();
    ctx.moveTo(rodTip[0], rodTip[1]);
    const endY = sy - unit * 3 + sink;
    ctx.quadraticCurveTo((rodTip[0] + sx) / 2, Math.max(rodTip[1], endY) + (f.under ? 0 : unit * 3), sx, endY);
    ctx.stroke();
  }
  if (f.under) {
    const hx = hero.fx * tile - camX + tile / 2;
    const hy = hero.fy * tile - camY - tile * 0.75 - Math.abs(Math.sin(now / 70)) * unit * 2;
    const size = Math.round(tile * 0.7);
    ctx.font = `900 ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2, size * 0.2);
    ctx.strokeStyle = "rgba(10,14,22,0.9)";
    ctx.strokeText("!", hx, hy);
    ctx.fillStyle = "#f2c53a";
    ctx.fillText("!", hx, hy);
    ctx.textAlign = "start";
  }
}

function drawSky(now: number): void {
  const hour = g.minutes / 60;
  const w = canvas.width;
  const hgt = canvas.height;
  if (g.weather === "rain") {
    const snow = seasonOf(g.day) === 3;
    ctx.fillStyle = snow ? "rgba(190,205,225,0.14)" : "rgba(50,70,105,0.2)";
    ctx.fillRect(0, 0, w, hgt);
    const t = now / 1000;
    if (snow) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (let i = 0; i < 70; i++) {
        const x = (noise(i, 1, 20) * w + Math.sin(t + i) * unit * 6 - camX * 0.5) % w;
        const y = (noise(i, 2, 20) * hgt + t * unit * (14 + noise(i, 3, 20) * 12) - camY * 0.5) % hgt;
        ctx.fillRect((x + w) % w, (y + hgt) % hgt, unit * (i % 3 ? 1 : 2), unit * (i % 3 ? 1 : 2));
      }
    } else {
      ctx.strokeStyle = "rgba(210,228,255,0.55)";
      ctx.lineWidth = Math.max(1, unit * 0.6);
      ctx.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = (((noise(i, 1, 20) * w - t * unit * 40 - camX) % w) + w) % w;
        const y = (((noise(i, 2, 20) * hgt + t * unit * (150 + noise(i, 3, 20) * 60) - camY) % hgt) + hgt) % hgt;
        ctx.moveTo(x, y);
        ctx.lineTo(x - unit * 1.5, y + unit * 6);
      }
      ctx.stroke();
    }
  }
  const dawn = clamp(1 - (hour - 6) / 1.5, 0, 1);
  const dusk = clamp((hour - 17) / 2.5, 0, 1) * (1 - clamp((hour - 20) / 2, 0, 1));
  const night = clamp((hour - 19) / 3, 0, 1);
  if (dawn > 0) {
    ctx.fillStyle = `rgba(255,190,120,${0.14 * dawn})`;
    ctx.fillRect(0, 0, w, hgt);
  }
  if (dusk > 0) {
    ctx.fillStyle = `rgba(255,140,60,${0.2 * dusk})`;
    ctx.fillRect(0, 0, w, hgt);
  }
  if (night > 0) {
    ctx.fillStyle = `rgba(14,22,66,${0.52 * night})`;
    ctx.fillRect(0, 0, w, hgt);
  }
}

function drawFloats(): void {
  const size = Math.round(tile * 0.34);
  ctx.font = `700 ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const float of floats) {
    const alpha = clamp(1.6 - float.age * 1.6, 0, 1);
    const width = ctx.measureText(float.text).width + (float.icon ? size * 1.2 : 0);
    const sx = float.x * tile - camX + tile / 2 - width / 2;
    const sy = float.y * tile - camY - float.age * tile * 0.7;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(2, size * 0.22);
    ctx.strokeStyle = "rgba(10,14,22,0.85)";
    ctx.strokeText(float.text, sx, sy);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(float.text, sx, sy);
    if (float.icon) put(iconArt(float.icon), sx + width - size * 1.05, sy - size * 0.55, size * 1.1, size * 1.1);
  }
  ctx.globalAlpha = 1;
}

function draw(now: number): void {
  const w = canvas.width;
  const hgt = canvas.height;
  ctx.imageSmoothingEnabled = false;
  const fit = (centre: number, view: number, whole: number): number => (whole <= view ? Math.round((whole - view) / 2) : clamp(Math.round(centre - view / 2), 0, whole - view));
  camX = fit((hero.fx + 0.5) * tile, w, W * tile);
  camY = fit((hero.fy + 0.5) * tile, hgt, H * tile);
  ctx.fillStyle = "#1c3a22";
  ctx.fillRect(0, 0, w, hgt);
  const x0 = clamp(Math.floor(camX / tile), 0, W - 1);
  const x1 = clamp(Math.floor((camX + w) / tile), 0, W - 1);
  const y0 = clamp(Math.floor(camY / tile), 0, H - 1);
  const y1 = clamp(Math.floor((camY + hgt) / tile), 0, H - 1);
  drawGround(x0, y0, x1, y1, Math.floor(now / 700) % 2);
  drawMarks(now);

  // Everything that stands up, from the back row to the front, so nearer things cover farther ones
  const rowOf = (fy: number): number => Math.ceil(fy - 0.001);
  const shown = walkers.filter((walker) => !walker.hidden);
  for (let y = y0; y <= Math.min(H - 1, y1 + 4); y++) {
    for (let x = Math.max(0, x0 - 1); x <= Math.min(W - 1, x1 + 1); x++) drawThing(x, y, now);
    for (const place of PLACES) {
      if (place.y + place.h - 1 !== y) continue;
      const art = placeArt(place.id);
      if (art) put(art, place.x * tile - camX, (place.y + place.h) * tile - camY - art.height * unit);
    }
    for (const critter of critters) {
      if (!critter.hidden && rowOf(critter.fy) === y) drawCritter(critter);
    }
    if (mate && g.pet && rowOf(mate.fy) === y) drawMate(mate, g.pet);
    for (const walker of shown) {
      if (rowOf(walker.fy) !== y) continue;
      const moving = walker.fx !== walker.cx || walker.fy !== walker.cy;
      drawPerson(personArt(walker.npc.id, DRESS[walker.npc.id] ?? FARMER, walker.dir, moving ? stepFrame(walker.phase) : 0), walker.fx, walker.fy);
    }
    if (rowOf(hero.fy) === y) drawHero();
  }
  // a farmer right behind the trees of the woods, or behind the upstairs of the farmhouse, shows through
  const heroX = Math.round(hero.fx);
  const heroY = Math.round(hero.fy);
  const front = cellOf(heroX, Math.min(H - 1, heroY + 1));
  const house = PLACES[0];
  const behindHouse = g.house >= 2 && house !== undefined && heroY === house.y - 1 && heroX >= house.x && heroX < house.x + house.w;
  if ((WORLD.ground[front] === WOODS && !CLIFF.has(front)) || behindHouse) {
    ctx.globalAlpha = 0.55;
    drawHero();
    ctx.globalAlpha = 1;
  }
  drawFishing(now);
  drawSky(now);
  drawFloats();
}

// ---------------------------------------------------------------- the loop

let last = 0;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!sheetOpen && !asleep) update(dt);
  draw(now);
  requestAnimationFrame(frame);
}

lockPage();
keepOffline("../");
// ask the browser not to clear the farm away when it is short of room
void navigator.storage?.persist?.().catch(() => undefined);
new ResizeObserver(resize).observe(stageEl);
resize();
el("coin").append(iconCopy("coin"));
settle();
paintHud();
paintBelt();
if (!saved) welcome();
document.addEventListener("visibilitychange", () => {
  if (document.hidden && unsaved) save();
  setHidden(document.hidden);
});
// A browser lets a page make sound only once it has been touched
setMuted(stored.get(SOUND_KEY) === "off");
setMusicOn(stored.get(MUSIC_KEY) !== "off");
weatherSound();
for (const type of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) document.addEventListener(type, wake, { capture: true, passive: true });
window.addEventListener("pagehide", () => {
  setHidden(true);
  if (unsaved) save();
});
window.setInterval(() => {
  if (unsaved && !asleep) save();
}, 10000);
requestAnimationFrame((now) => {
  last = now;
  frame(now);
});
