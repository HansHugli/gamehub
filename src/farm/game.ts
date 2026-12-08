// Mossbank Farm: the rules, with no screen code.
//
// A small farm beside a village, on one map of square tiles. The farmer digs grass into soil,
// plants seeds, waters them and picks the crop when it is ripe; trees, rocks and weeds are
// cleared for wood, stone and fibre. A day runs from 6 in the morning to 2 at night. Tools
// cost energy; food and sleep give it back. Sleeping ends the day: what is in the shipping
// bin is paid for, watered crops grow a day, and the weather for the new day is drawn. A year
// has four seasons of fourteen days, and each crop grows only in its seasons. Three villagers
// keep their own hours and warm to the farmer through talk and gifts. South of the meadow a
// lane goes on to an old quarry, for stone and ore; the village carpenter builds the farmhouse
// bigger for coins and what the land gives; and a dog or a cat comes to live at the door.

export const W = 48;
export const H = 46;
export const SEASON_DAYS = 14;
export const YEAR_DAYS = SEASON_DAYS * 4;
export const SEASONS = ["Spring", "Summer", "Fall", "Winter"] as const;
/** Minutes after midnight: the farmer wakes at 6:00 and drops at 2:00 the next night. */
export const WAKE = 6 * 60;
export const LATE = 26 * 60;
export const SHOP_OPENS = 9 * 60;
export const SHOP_CLOSES = 18 * 60;
export const MAX_ENERGY = 100;
/** What a night in the upstairs bedroom gives. */
export const BIG_ENERGY = 150;
export const CAN_SIZE = 20;
export const BIG_CAN_SIZE = 40;
/** Nights a sapling takes to become a tree. */
export const TREE_AGE = 5;
export const TREE_HP = 4;
export const ROCK_HP = 2;
export const MAX_POINTS = 500;
export const POINTS_PER_HEART = 100;

export const GRASS = 0;
export const PATH = 1;
export const WATER = 2;
/** Thick trees round the edge of the map and between farm and village. Nothing passes. */
export const WOODS = 3;
/** Under a building, the bin, the bench or the well. */
export const BUILT = 4;
/** The floor of the old quarry: bare rock to walk on, where nothing grows. */
export const STONE = 5;

export type PlaceId = "house" | "bin" | "bench" | "shop" | "well" | "cottage1" | "cottage2" | "coop" | "barn";

export interface Place {
  id: PlaceId;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where the farmer stands to use it; none for a place that is only scenery. */
  at: readonly (readonly [number, number])[];
}

export const PLACES: readonly Place[] = [
  { id: "house", x: 4, y: 3, w: 5, h: 4, at: [[6, 7]] },
  { id: "bin", x: 10, y: 6, w: 1, h: 1, at: [[10, 7], [9, 6], [11, 6]] },
  { id: "bench", x: 12, y: 6, w: 1, h: 1, at: [[12, 7], [11, 6], [13, 6]] },
  { id: "shop", x: 35, y: 3, w: 6, h: 4, at: [[37, 7], [38, 7]] },
  { id: "well", x: 38, y: 10, w: 1, h: 1, at: [] },
  { id: "cottage1", x: 31, y: 15, w: 4, h: 4, at: [] },
  { id: "cottage2", x: 41, y: 15, w: 4, h: 4, at: [] },
  { id: "coop", x: 15, y: 3, w: 3, h: 3, at: [[16, 6]] },
  { id: "barn", x: 21, y: 3, w: 4, h: 3, at: [[22, 6], [23, 6]] },
];

/** Where the farmer stands each morning: in front of the farmhouse door. */
export const HOME: readonly [number, number] = [6, 7];

export interface World {
  ground: Uint8Array;
  /** 1 where the farmer may dig: the grass of the farm. */
  farm: Uint8Array;
  /** 1 on the meadow south of the village, where wild things come up. */
  wild: Uint8Array;
  /** 1 on the grass of the yard by the sheds, where the animals go about. */
  yard: Uint8Array;
  /** The index in PLACES of what stands on a tile, or -1. */
  place: Int8Array;
}

export function cellOf(x: number, y: number): number {
  return y * W + x;
}
export function xOf(cell: number): number {
  return cell % W;
}
export function yOf(cell: number): number {
  return Math.floor(cell / W);
}
function inside(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < W && y < H;
}

function buildWorld(): World {
  const ground = new Uint8Array(W * H);
  const farm = new Uint8Array(W * H);
  const wild = new Uint8Array(W * H);
  const yard = new Uint8Array(W * H);
  const place = new Int8Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = cellOf(x, y);
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) ground[c] = WOODS;
      // the trees between farm and village, with a gap where the road goes through
      else if ((x === 28 || x === 29) && (y < 7 || y > 9)) ground[c] = WOODS;
      // woods south of the farm and the meadow, and the old quarry dug out of them
      else if (y >= 34) ground[c] = ((x - 37.5) / 8.4) ** 2 + ((y - 39.5) / 4.4) ** 2 <= 1 ? STONE : WOODS;
      // the farm pond
      else if (((x - 8.5) / 4.5) ** 2 + ((y - 30) / 2.6) ** 2 <= 1) ground[c] = WATER;
    }
  }
  const pave = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ground[cellOf(x, y)] = PATH;
  };
  pave(6, 7, 6, 7); // from the farmhouse door
  pave(6, 8, 44, 8); // the road
  pave(33, 7, 42, 12); // the village square
  pave(37, 13, 38, 20); // the lane to the meadow
  pave(37, 21, 38, 35); // and on through it to the quarry
  pave(32, 19, 43, 19); // past the cottage doors
  PLACES.forEach((p, index) => {
    for (let y = p.y; y < p.y + p.h; y++) {
      for (let x = p.x; x < p.x + p.w; x++) {
        ground[cellOf(x, y)] = BUILT;
        place[cellOf(x, y)] = index;
      }
    }
  });
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = cellOf(x, y);
      if (ground[c] !== GRASS) continue;
      if (x <= 27 && y >= 10) farm[c] = 1;
      if (x >= 30 && y >= 21) wild[c] = 1;
      if (x >= 14 && x <= 27 && y <= 7) yard[c] = 1;
    }
  }
  return { ground, farm, wild, yard, place };
}

export const WORLD: World = buildWorld();
const FARM_CELLS: readonly number[] = Array.from(WORLD.farm.keys()).filter((c) => WORLD.farm[c] === 1);
const WILD_CELLS: readonly number[] = Array.from(WORLD.wild.keys()).filter((c) => WORLD.wild[c] === 1);
export const YARD_CELLS: readonly number[] = Array.from(WORLD.yard.keys()).filter((c) => WORLD.yard[c] === 1);
export const QUARRY_CELLS: readonly number[] = Array.from(WORLD.ground.keys()).filter((c) => WORLD.ground[c] === STONE);
/** Where a rock may come to lie in the quarry: anywhere but just inside the way in. */
const QUARRY_SPOTS: readonly number[] = QUARRY_CELLS.filter((c) => !((xOf(c) === 37 || xOf(c) === 38) && yOf(c) <= 37));

export function placeAt(x: number, y: number): Place | null {
  if (!inside(x, y)) return null;
  const index = WORLD.place[cellOf(x, y)] ?? -1;
  return index < 0 ? null : (PLACES[index] ?? null);
}

// ---------------------------------------------------------------- crops and items

export interface Crop {
  id: string;
  name: string;
  /** 0 spring, 1 summer, 2 fall, 3 winter. */
  seasons: readonly number[];
  /** Watered nights from seed to ripe. */
  days: number;
  /** Watered nights to ripen again after a picking; 0 for a crop that is picked once. */
  regrow: number;
  /** What a seed costs. */
  seed: number;
  sell: number;
  energy: number;
}

export const CROP_LIST: readonly Crop[] = [
  { id: "radish", name: "Radish", seasons: [0], days: 3, regrow: 0, seed: 15, sell: 35, energy: 8 },
  { id: "potato", name: "Potato", seasons: [0], days: 5, regrow: 0, seed: 30, sell: 75, energy: 12 },
  { id: "strawberry", name: "Strawberry", seasons: [0], days: 6, regrow: 3, seed: 60, sell: 55, energy: 10 },
  { id: "pepper", name: "Pepper", seasons: [1], days: 4, regrow: 0, seed: 25, sell: 58, energy: 8 },
  { id: "tomato", name: "Tomato", seasons: [1], days: 6, regrow: 3, seed: 50, sell: 45, energy: 10 },
  { id: "melon", name: "Melon", seasons: [1], days: 9, regrow: 0, seed: 80, sell: 230, energy: 25 },
  { id: "corn", name: "Corn", seasons: [1, 2], days: 8, regrow: 4, seed: 70, sell: 70, energy: 12 },
  { id: "turnip", name: "Turnip", seasons: [2], days: 3, regrow: 0, seed: 18, sell: 40, energy: 8 },
  { id: "beet", name: "Beet", seasons: [2], days: 5, regrow: 0, seed: 35, sell: 85, energy: 10 },
  { id: "pumpkin", name: "Pumpkin", seasons: [2], days: 9, regrow: 0, seed: 90, sell: 260, energy: 25 },
  { id: "leek", name: "Leek", seasons: [3], days: 4, regrow: 0, seed: 25, sell: 58, energy: 8 },
  { id: "kale", name: "Kale", seasons: [3], days: 6, regrow: 0, seed: 40, sell: 100, energy: 12 },
];

export type ItemKind = "seed" | "gear" | "crop" | "produce" | "fish" | "meal" | "forage" | "material" | "upgrade";

export interface Item {
  id: string;
  name: string;
  kind: ItemKind;
  sell: number;
  /** Energy from eating one; 0 for what cannot be eaten. */
  energy: number;
  /** For a seed, the crop it grows. */
  crop?: string;
}

/** What comes up wild, by season. */
export const FORAGE: readonly (readonly string[])[] = [
  ["wild_onion", "bluebell"],
  ["blackberry", "chamomile"],
  ["mushroom", "hazelnut"],
  ["rosehip", "pinecone"],
];

const OTHER_ITEMS: readonly Item[] = [
  { id: "wild_onion", name: "Wild onion", kind: "forage", sell: 22, energy: 10 },
  { id: "bluebell", name: "Bluebell", kind: "forage", sell: 28, energy: 0 },
  { id: "blackberry", name: "Blackberry", kind: "forage", sell: 25, energy: 12 },
  { id: "chamomile", name: "Chamomile", kind: "forage", sell: 30, energy: 0 },
  { id: "mushroom", name: "Field mushroom", kind: "forage", sell: 35, energy: 14 },
  { id: "hazelnut", name: "Hazelnut", kind: "forage", sell: 30, energy: 10 },
  { id: "rosehip", name: "Rosehip", kind: "forage", sell: 30, energy: 8 },
  { id: "pinecone", name: "Pine cone", kind: "forage", sell: 20, energy: 0 },
  { id: "wood", name: "Wood", kind: "material", sell: 4, energy: 0 },
  { id: "stone", name: "Stone", kind: "material", sell: 4, energy: 0 },
  { id: "fibre", name: "Fibre", kind: "material", sell: 2, energy: 0 },
  { id: "hay", name: "Hay", kind: "material", sell: 3, energy: 0 },
  { id: "copper", name: "Copper ore", kind: "material", sell: 30, energy: 0 },
  { id: "iron", name: "Iron ore", kind: "material", sell: 50, energy: 0 },
  { id: "quartz", name: "Quartz", kind: "material", sell: 160, energy: 0 },
  { id: "egg", name: "Egg", kind: "produce", sell: 30, energy: 10 },
  { id: "milk", name: "Milk", kind: "produce", sell: 90, energy: 20 },
  { id: "sprinkler", name: "Sprinkler", kind: "gear", sell: 60, energy: 0 },
  { id: "sprinkler2", name: "Tall sprinkler", kind: "gear", sell: 200, energy: 0 },
  { id: "bigcan", name: "Big watering can", kind: "upgrade", sell: 0, energy: 0 },
  // never carried: a hen and a cow are bought, a shed is mended
  { id: "hen", name: "Hen", kind: "upgrade", sell: 0, energy: 0 },
  { id: "cow", name: "Cow", kind: "upgrade", sell: 0, energy: 0 },
  { id: "coop", name: "Hen house", kind: "upgrade", sell: 0, energy: 0 },
  { id: "barn", name: "Byre", kind: "upgrade", sell: 0, energy: 0 },
];

/** A fish of the pond: when it bites, how often, and how long the float stays under for it. */
export interface Fish {
  id: string;
  name: string;
  seasons: readonly number[];
  /** The weather it bites in, or "any". */
  weather: "any" | Weather;
  /** The minutes of the day it bites between. */
  from: number;
  to: number;
  /** How often it is the one that bites, set against the others about. */
  weight: number;
  /** Seconds the float stays under: the time there is to pull. */
  window: number;
  sell: number;
}

const ALL_YEAR: readonly number[] = [0, 1, 2, 3];
const ALL_DAY = { from: 0, to: 26 * 60 } as const;

export const FISH_LIST: readonly Fish[] = [
  { id: "minnow", name: "Minnow", seasons: ALL_YEAR, weather: "any", ...ALL_DAY, weight: 10, window: 1.3, sell: 12 },
  { id: "perch", name: "Perch", seasons: [0, 1, 2], weather: "any", ...ALL_DAY, weight: 7, window: 1.1, sell: 35 },
  { id: "carp", name: "Carp", seasons: [1, 2], weather: "any", ...ALL_DAY, weight: 5, window: 0.95, sell: 55 },
  { id: "trout", name: "Trout", seasons: [0, 2], weather: "any", from: 0, to: 13 * 60, weight: 5, window: 0.85, sell: 75 },
  { id: "char", name: "Char", seasons: [3], weather: "any", ...ALL_DAY, weight: 6, window: 0.95, sell: 60 },
  { id: "pike", name: "Pike", seasons: [2, 3], weather: "any", ...ALL_DAY, weight: 3, window: 0.7, sell: 120 },
  { id: "catfish", name: "Catfish", seasons: [0, 1], weather: "rain", ...ALL_DAY, weight: 5, window: 0.7, sell: 130 },
  { id: "eel", name: "Eel", seasons: [1, 2], weather: "any", from: 19 * 60, to: 26 * 60, weight: 5, window: 0.65, sell: 150 },
  { id: "tench", name: "Golden tench", seasons: ALL_YEAR, weather: "sun", from: 0, to: 9 * 60, weight: 1.2, window: 0.55, sell: 320 },
];

/** A meal from the farmhouse kitchen. */
export interface Dish {
  id: string;
  name: string;
  needs: Readonly<Record<string, number>>;
  /** Fish of any kind it takes besides; the cheapest carried go in the pot. */
  anyFish?: number;
  energy: number;
  sell: number;
  /** It wants the range of the bigger kitchen. */
  range?: boolean;
}

export const DISHES: readonly Dish[] = [
  { id: "fried_egg", name: "Fried egg", needs: { egg: 1 }, energy: 25, sell: 45 },
  { id: "grilled_fish", name: "Grilled fish", needs: {}, anyFish: 1, energy: 22, sell: 40 },
  { id: "omelette", name: "Omelette", needs: { egg: 2, milk: 1 }, energy: 50, sell: 195 },
  { id: "mash", name: "Buttered mash", needs: { potato: 1, milk: 1 }, energy: 55, sell: 215 },
  { id: "strawberry_cream", name: "Strawberries and cream", needs: { strawberry: 2, milk: 1 }, energy: 50, sell: 260 },
  { id: "fish_stew", name: "Fish stew", needs: { potato: 1, wild_onion: 1 }, anyFish: 1, energy: 60, sell: 160 },
  { id: "tomato_soup", name: "Tomato soup", needs: { tomato: 2, pepper: 1 }, energy: 45, sell: 195 },
  { id: "chowder", name: "Corn chowder", needs: { corn: 1, milk: 1 }, anyFish: 1, energy: 65, sell: 240 },
  { id: "roast_roots", name: "Roast roots", needs: { turnip: 1, beet: 1, hazelnut: 1 }, energy: 50, sell: 205 },
  { id: "pumpkin_pie", name: "Pumpkin pie", needs: { pumpkin: 1, egg: 1, milk: 1 }, energy: 80, sell: 480 },
  { id: "leek_soup", name: "Leek soup", needs: { leek: 2, milk: 1 }, energy: 55, sell: 270 },
  { id: "rosehip_tea", name: "Rosehip tea", needs: { rosehip: 2 }, energy: 30, sell: 85 },
  { id: "blackberry_fool", name: "Blackberry fool", needs: { blackberry: 2, milk: 1 }, energy: 55, sell: 185, range: true },
  { id: "mushroom_omelette", name: "Mushroom omelette", needs: { mushroom: 1, egg: 2, milk: 1 }, energy: 70, sell: 245, range: true },
  { id: "stuffed_pepper", name: "Stuffed peppers", needs: { pepper: 2, tomato: 1, egg: 1 }, energy: 65, sell: 250, range: true },
  { id: "melon_ice", name: "Melon ice", needs: { melon: 1, milk: 1 }, energy: 70, sell: 420, range: true },
  { id: "beet_soup", name: "Beet soup", needs: { beet: 2, wild_onion: 1 }, energy: 60, sell: 250, range: true },
  { id: "kale_pie", name: "Kale pie", needs: { kale: 2, egg: 1, milk: 1 }, energy: 85, sell: 420, range: true },
  { id: "fish_pie", name: "Fisherman's pie", needs: { potato: 2, milk: 1 }, anyFish: 2, energy: 100, sell: 340, range: true },
  { id: "harvest_supper", name: "Harvest supper", needs: { corn: 1, pumpkin: 1, egg: 1, milk: 1 }, anyFish: 1, energy: 150, sell: 620, range: true },
];

const CROPS = new Map<string, Crop>(CROP_LIST.map((crop) => [crop.id, crop]));
const FISH = new Map<string, Fish>(FISH_LIST.map((fish) => [fish.id, fish]));
const ITEMS = new Map<string, Item>();
for (const crop of CROP_LIST) {
  ITEMS.set(`${crop.id}_seed`, { id: `${crop.id}_seed`, name: `${crop.name} seeds`, kind: "seed", sell: Math.floor(crop.seed / 2), energy: 0, crop: crop.id });
  ITEMS.set(crop.id, { id: crop.id, name: crop.name, kind: "crop", sell: crop.sell, energy: crop.energy });
}
for (const item of OTHER_ITEMS) ITEMS.set(item.id, item);
// a fish is cooked before it is eaten
for (const fish of FISH_LIST) ITEMS.set(fish.id, { id: fish.id, name: fish.name, kind: "fish", sell: fish.sell, energy: 0 });
for (const dish of DISHES) ITEMS.set(dish.id, { id: dish.id, name: dish.name, kind: "meal", sell: dish.sell, energy: dish.energy });

export function isItem(id: string): boolean {
  return ITEMS.has(id);
}
export function itemOf(id: string): Item {
  const item = ITEMS.get(id);
  if (!item) throw new Error(`No such item: ${id}`);
  return item;
}
export function fishOf(id: string): Fish {
  const fish = FISH.get(id);
  if (!fish) throw new Error(`No such fish: ${id}`);
  return fish;
}
export function cropOf(id: string): Crop {
  const crop = CROPS.get(id);
  if (!crop) throw new Error(`No such crop: ${id}`);
  return crop;
}
export function sellPrice(id: string): number {
  return itemOf(id).sell;
}

/** What the workbench makes, and from what. */
export interface Recipe {
  /** An item, or a shed ("coop", "barn") to mend. */
  makes: string;
  /** How many it makes at a time; one when left out. */
  count?: number;
  needs: Readonly<Record<string, number>>;
}
export const RECIPES: readonly Recipe[] = [
  { makes: "sprinkler", needs: { stone: 8, wood: 4 } },
  { makes: "sprinkler2", needs: { stone: 20, wood: 12, fibre: 10 } },
  { makes: "hay", count: 2, needs: { fibre: 3 } },
  { makes: "coop", needs: { wood: 30, stone: 10 } },
  { makes: "barn", needs: { wood: 60, stone: 30 } },
];
/** How far a sprinkler waters: the tiles round it, or two tiles out for a tall one. */
export function reachOf(item: string): number {
  return item === "sprinkler2" ? 2 : 1;
}

// ---------------------------------------------------------------- the game

export interface Tree {
  k: "tree";
  hp: number;
  /** Nights grown; a sapling until TREE_AGE. */
  age: number;
}
export interface Rock {
  k: "rock";
  hp: number;
  /** What a rock of the quarry holds besides stone: "copper", "iron" or "quartz". */
  ore?: string;
}
/** What the quarry's rocks may hold. */
export const ORES: readonly string[] = ["copper", "iron", "quartz"];
export interface Weed {
  k: "weed";
}
export interface Growing {
  id: string;
  /** Watered nights so far. */
  grown: number;
}
export interface Soil {
  k: "soil";
  wet: boolean;
  crop: Growing | null;
}
export interface Sprinkler {
  k: "sprinkler";
  /** The item it was placed from, and comes back as. */
  item: string;
}
export interface Wild {
  k: "forage";
  item: string;
}
export type Thing = Tree | Rock | Weed | Soil | Sprinkler | Wild;

export type Weather = "sun" | "rain";

export interface Friend {
  points: number;
  talked: boolean;
  gifted: boolean;
  /** How many heart presents have been handed over. */
  rewards: number;
}

export interface Stats {
  tilled: number;
  planted: number;
  harvested: number;
  chopped: number;
  mined: number;
  /** Rocks broken in the quarry; they are counted in mined as well. */
  quarried: number;
  gathered: number;
  sprinklers: number;
  gifts: number;
  /** Eggs gathered, and times a cow was milked. */
  eggs: number;
  milked: number;
  /** Fish landed, and meals cooked. */
  fish: number;
  cooked: number;
  /** Fish landed, by kind. */
  caught: Record<string, number>;
  earned: number;
  /** Sold, by the bin or at the shop, by item. */
  shipped: Record<string, number>;
}

export type AnimalKind = "hen" | "cow";

export interface Animal {
  id: number;
  kind: AnimalKind;
  name: string;
  /** How fond it is of the farmer, 0 to 100. */
  love: number;
  /** It ate last night. */
  fed: boolean;
  petted: boolean;
  /** A cow with milk to give today. */
  ready: boolean;
}

export interface Shed {
  /** Mended, and fit to keep animals in. */
  built: boolean;
  /** Hay in the trough. */
  hay: number;
}

export interface Breed {
  kind: AnimalKind;
  name: string;
  /** The place it lives in, which is also what is mended at the workbench. */
  shed: "coop" | "barn";
  price: number;
  /** How many the shed holds. */
  room: number;
  gives: string;
  names: readonly string[];
}

export const BREEDS: Readonly<Record<AnimalKind, Breed>> = {
  hen: { kind: "hen", name: "Hen", shed: "coop", price: 250, room: 4, gives: "egg", names: ["Pip", "Nettle", "Biscuit", "Clover", "Dot", "Midge"] },
  cow: { kind: "cow", name: "Cow", shed: "barn", price: 900, room: 3, gives: "milk", names: ["Bramble", "Hazel", "Dumpling", "Marigold", "Butter"] },
};
export const MAX_LOVE = 100;
export const HAY_PRICE = 10;
/** Eggs left lying in the yard before the hens stop laying. */
export const MAX_EGGS = 8;
/** The animals are out in the yard between these minutes of the day, unless it rains. */
export const ANIMALS_OUT = 7 * 60;
export const ANIMALS_IN = 18 * 60;

export type PetKind = "dog" | "cat";

/** The dog or the cat that lives at the farmhouse door. */
export interface Pet {
  kind: PetKind;
  name: string;
  /** How fond it is of the farmer, 0 to 100. */
  love: number;
  petted: boolean;
}
/** The names there are to choose from. */
export const PET_NAMES: Readonly<Record<PetKind, readonly string[]>> = {
  dog: ["Moss", "Bracken", "Scout", "Pickle"],
  cat: ["Sorrel", "Smudge", "Tansy", "Pickle"],
};
/** From the morning of this day a puppy and a kitten are offered, until one is taken. */
export const PET_DAY = 2;

/** A part the village carpenter adds to the farmhouse. */
export interface Plan {
  /** The house it makes: 1 has the kitchen, 2 the upstairs as well. */
  level: number;
  name: string;
  coins: number;
  needs: Readonly<Record<string, number>>;
}
export const HOUSE_PLANS: readonly Plan[] = [
  { level: 1, name: "Kitchen", coins: 1500, needs: { wood: 60, stone: 40, copper: 6 } },
  { level: 2, name: "Upstairs", coins: 4000, needs: { wood: 120, stone: 80, iron: 8 } },
];

export interface Game {
  v: 1;
  rng: number;
  /** Days since the start; day 0 is the first of spring, year 1. */
  day: number;
  minutes: number;
  weather: Weather;
  coins: number;
  energy: number;
  /** Water in the can. */
  water: number;
  canSize: number;
  px: number;
  py: number;
  bag: Record<string, number>;
  bin: Record<string, number>;
  /** What is on the ground, by cell. */
  tiles: Record<number, Thing>;
  friends: Record<string, Friend>;
  stats: Stats;
  /** Goals reached, by id. */
  goals: string[];
  animals: Animal[];
  sheds: Record<AnimalKind, Shed>;
  /** How much has been added to the farmhouse: 0 as it was found, 1 with the kitchen, 2 with the upstairs too. */
  house: number;
  /** The next part is paid for, and will be built in the night. */
  building: boolean;
  pet: Pet | null;
}

function rnd(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/**
 * Rolls for what was added to the game later (the quarry, the pet), made to one side: the main
 * run of luck is left where it was, so the days of a farm fall as they would have without them.
 */
function aside<T>(g: Game, roll: () => T): T {
  const kept = g.rng;
  g.rng = (g.rng ^ 0x9e3779b9) >>> 0;
  const out = roll();
  g.rng = kept;
  return out;
}

/** The most energy there is to have: more once there is a proper bedroom to sleep in. */
export function maxEnergy(g: Game): number {
  return g.house >= 2 ? BIG_ENERGY : MAX_ENERGY;
}

export function seasonOf(day: number): number {
  return Math.floor(day / SEASON_DAYS) % 4;
}
export function yearOf(day: number): number {
  return Math.floor(day / YEAR_DAYS) + 1;
}
export function dayOfSeason(day: number): number {
  return (day % SEASON_DAYS) + 1;
}
export function dateText(day: number): string {
  return `${SEASONS[seasonOf(day)]} ${dayOfSeason(day)}`;
}
export function clockText(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = Math.floor(minutes % 60);
  const shown = hour % 12 === 0 ? 12 : hour % 12;
  return `${shown}:${String(minute - (minute % 10)).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

export function has(bag: Record<string, number>, id: string): number {
  return bag[id] ?? 0;
}
function add(bag: Record<string, number>, id: string, n: number): void {
  const left = has(bag, id) + n;
  if (left > 0) bag[id] = left;
  else delete bag[id];
}

export function thingAt(g: Game, x: number, y: number): Thing | null {
  return inside(x, y) ? (g.tiles[cellOf(x, y)] ?? null) : null;
}
export function isRipe(soil: Soil): boolean {
  return soil.crop !== null && soil.crop.grown >= cropOf(soil.crop.id).days;
}

export function newGame(seed: number): Game {
  const g: Game = {
    v: 1,
    rng: seed >>> 0,
    day: 0,
    minutes: WAKE,
    weather: "sun",
    coins: 200,
    energy: MAX_ENERGY,
    water: CAN_SIZE,
    canSize: CAN_SIZE,
    px: HOME[0],
    py: HOME[1],
    bag: { radish_seed: 10, potato_seed: 3 },
    bin: {},
    tiles: {},
    friends: {},
    stats: { tilled: 0, planted: 0, harvested: 0, chopped: 0, mined: 0, quarried: 0, gathered: 0, sprinklers: 0, gifts: 0, eggs: 0, milked: 0, fish: 0, cooked: 0, caught: {}, earned: 0, shipped: {} },
    goals: [],
    animals: [],
    sheds: { hen: { built: false, hay: 0 }, cow: { built: false, hay: 0 } },
    house: 0,
    building: false,
    pet: null,
  };
  for (const npc of NPCS) g.friends[npc.id] = { points: 0, talked: false, gifted: false, rewards: 0 };
  // The farm has gone wild, but for a patch by the house that was kept clear
  for (const c of FARM_CELLS) {
    const x = xOf(c);
    const y = yOf(c);
    const r = rnd(g);
    if (x >= 3 && x <= 14 && y <= 16) {
      if (r < 0.05) g.tiles[c] = { k: "weed" };
    } else if (r < 0.05) g.tiles[c] = { k: "tree", hp: TREE_HP, age: TREE_AGE };
    else if (r < 0.11) g.tiles[c] = { k: "rock", hp: ROCK_HP };
    else if (r < 0.23) g.tiles[c] = { k: "weed" };
  }
  for (const c of WILD_CELLS) {
    const r = rnd(g);
    if (r < 0.2) g.tiles[c] = { k: "tree", hp: TREE_HP, age: TREE_AGE };
    else if (r < 0.23) g.tiles[c] = { k: "rock", hp: ROCK_HP };
    else if (r < 0.31) g.tiles[c] = { k: "weed" };
  }
  for (let n = 0; n < 4; n++) sprout(g, WILD_CELLS, 0);
  aside(g, () => stockQuarry(g));
  return g;
}

const MAX_QUARRY = 22;

/** A rock comes loose from the quarry's face: plain stone as often as not, or one with ore in it, or now and then quartz. */
function quarryRock(g: Game): boolean {
  const c = freeCell(g, QUARRY_SPOTS);
  if (c < 0) return false;
  const r = rnd(g);
  g.tiles[c] = r < 0.05 ? { k: "rock", hp: 5, ore: "quartz" } : r < 0.25 ? { k: "rock", hp: 4, ore: "iron" } : r < 0.5 ? { k: "rock", hp: 3, ore: "copper" } : { k: "rock", hp: ROCK_HP };
  return true;
}
/** The quarry as it is found: years of fallen rock. */
function stockQuarry(g: Game): void {
  for (let n = 0; n < 18; n++) quarryRock(g);
}

/** A random bare cell of a zone, or -1 when a few tries find none. */
function freeCell(g: Game, zone: readonly number[]): number {
  for (let tries = 0; tries < 30; tries++) {
    const c = zone[Math.floor(rnd(g) * zone.length)];
    if (c !== undefined && !g.tiles[c] && c !== cellOf(g.px, g.py)) return c;
  }
  return -1;
}
function sprout(g: Game, zone: readonly number[], season: number): boolean {
  const c = freeCell(g, zone);
  const kinds = FORAGE[season] ?? [];
  const item = kinds[Math.floor(rnd(g) * kinds.length)];
  if (c < 0 || item === undefined) return false;
  g.tiles[c] = { k: "forage", item };
  return true;
}

// ---------------------------------------------------------------- getting about

const DIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
];

/** Grass, paths and the quarry floor can be walked, and so can soil, crops, weeds and wild things. */
export function walkable(g: Game, x: number, y: number): boolean {
  if (!inside(x, y)) return false;
  const c = cellOf(x, y);
  const ground = WORLD.ground[c];
  if (ground !== GRASS && ground !== PATH && ground !== STONE) return false;
  const thing = g.tiles[c];
  return !thing || (thing.k !== "tree" && thing.k !== "rock" && thing.k !== "sprinkler");
}

/**
 * The shortest way from a cell to any of the goal cells, as the cells to step through;
 * empty when already there, null when there is no way.
 */
export function findPath(g: Game, fromX: number, fromY: number, goals: readonly number[]): number[] | null {
  if (!goals.length) return null;
  const goal = new Set(goals);
  const start = cellOf(fromX, fromY);
  if (goal.has(start)) return [];
  const from = new Int32Array(W * H).fill(-1);
  from[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head] ?? 0;
    for (const [dx, dy] of DIRS) {
      const nx = xOf(c) + dx;
      const ny = yOf(c) + dy;
      if (!walkable(g, nx, ny)) continue;
      const n = cellOf(nx, ny);
      if (from[n] !== -1) continue;
      from[n] = c;
      if (goal.has(n)) {
        const path: number[] = [];
        for (let at = n; at !== start; at = from[at] ?? start) path.push(at);
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

// ---------------------------------------------------------------- what a tap means

/**
 * What the farmer would do at a tile. "walk" is going there; "none" is a tile with nothing
 * to do and no way onto it. The axe, pick and scythe are always at hand, so a tree, a rock
 * or weeds are cleared whatever is held.
 */
export type Intent =
  | "none"
  | "walk"
  | "till"
  | "water"
  | "refill"
  | "plant"
  | "harvest"
  | "gather"
  | "chop"
  | "mine"
  | "cut"
  | "place"
  | "lift"
  | "bed"
  | "bin"
  | "bench"
  | "shop"
  | "coop"
  | "barn"
  | "fish";

/** What is held: "" for empty hands, "hoe", "can", "rod", or the id of an item in the bag. */
export type Held = string;

function isSeed(held: Held): boolean {
  return ITEMS.get(held)?.kind === "seed";
}
function isGear(held: Held): boolean {
  return ITEMS.get(held)?.kind === "gear";
}

export function intentAt(g: Game, held: Held, x: number, y: number): Intent {
  if (!inside(x, y)) return "none";
  const place = placeAt(x, y);
  if (place) {
    if (place.id === "house") return "bed";
    if (place.id === "bin" || place.id === "bench" || place.id === "shop" || place.id === "coop" || place.id === "barn") return place.id;
    return "none";
  }
  const c = cellOf(x, y);
  const ground = WORLD.ground[c];
  const thing = g.tiles[c];
  if (thing) {
    switch (thing.k) {
      case "forage":
        return "gather";
      case "tree":
        return "chop";
      case "rock":
        return "mine";
      case "weed":
        return "cut";
      case "sprinkler":
        return held === "" ? "lift" : "none";
      case "soil":
        if (isRipe(thing)) return "harvest";
        if (held === "can" && !thing.wet) return "water";
        if (isSeed(held) && !thing.crop) return "plant";
        if (isGear(held) && !thing.crop) return "place";
        return "walk";
    }
  }
  if (ground === WATER) return held === "can" ? "refill" : held === "rod" ? "fish" : "none";
  if (ground === GRASS) {
    if (WORLD.farm[c] === 1 && held === "hoe") return "till";
    if (WORLD.farm[c] === 1 && isGear(held)) return "place";
    return "walk";
  }
  return ground === PATH || ground === STONE ? "walk" : "none";
}

/** The cells the farmer may stand on to do something at a tile. */
export function standCells(g: Game, intent: Intent, x: number, y: number): number[] {
  if (intent === "none") return [];
  if (intent === "walk") return walkable(g, x, y) ? [cellOf(x, y)] : [];
  if (intent === "bed" || intent === "bin" || intent === "bench" || intent === "shop" || intent === "coop" || intent === "barn") {
    return (placeAt(x, y)?.at ?? []).filter(([ax, ay]) => walkable(g, ax, ay)).map(([ax, ay]) => cellOf(ax, ay));
  }
  if (intent === "refill" || intent === "fish") return shoreOf(g, x, y);
  const cells: number[] = [];
  // Standing on the tile itself will do, except where something solid is about to be put down
  if (intent !== "place" && walkable(g, x, y)) cells.push(cellOf(x, y));
  for (const [dx, dy] of DIRS) if (walkable(g, x + dx, y + dy)) cells.push(cellOf(x + dx, y + dy));
  return cells;
}

/** Every cell on the bank of the water a tile belongs to: a tap in the middle of the pond means its edge. */
function shoreOf(g: Game, x: number, y: number): number[] {
  const seen = new Set<number>([cellOf(x, y)]);
  const shore = new Set<number>();
  const water = [cellOf(x, y)];
  for (let head = 0; head < water.length; head++) {
    const c = water[head] ?? 0;
    for (const [dx, dy] of DIRS) {
      const nx = xOf(c) + dx;
      const ny = yOf(c) + dy;
      if (!inside(nx, ny) || seen.has(cellOf(nx, ny))) continue;
      seen.add(cellOf(nx, ny));
      if (WORLD.ground[cellOf(nx, ny)] === WATER) water.push(cellOf(nx, ny));
      else if (walkable(g, nx, ny)) shore.add(cellOf(nx, ny));
    }
  }
  return [...shore];
}

export const ENERGY_COST: Readonly<Partial<Record<Intent, number>>> = { till: 2, water: 1, chop: 2, mine: 2, cut: 1, fish: 4 };

export interface Result {
  ok: boolean;
  /** Why not, or a word about what happened. */
  msg?: string;
  /** What went into the bag. */
  gain?: [string, number][];
  /** After a cast: what is on its way to the hook. */
  bite?: Bite;
}

/** What a cast will bring, for the screen to play out. Times are seconds from the cast. */
export interface Bite {
  fish: string;
  /** When the float goes under. */
  wait: number;
  /** When the float twitches before that: a wary fish trying the bait. Pulling on one loses it. */
  nibbles: number[];
  /** How long the float stays under. */
  window: number;
}

/** The fish that bite at this hour, in this season and weather. There is always the minnow. */
export function fishNow(g: Game): Fish[] {
  const season = seasonOf(g.day);
  return FISH_LIST.filter((fish) => fish.seasons.includes(season) && (fish.weather === "any" || fish.weather === g.weather) && g.minutes >= fish.from && g.minutes < fish.to);
}

function castLine(g: Game): Bite {
  const about = fishNow(g);
  let roll = rnd(g) * about.reduce((sum, fish) => sum + fish.weight, 0);
  let fish = about[0] ?? FISH_LIST[0]!;
  for (const one of about) {
    fish = one;
    roll -= one.weight;
    if (roll < 0) break;
  }
  // fish feed in the rain
  const wait = (3 + rnd(g) * 5) * (g.weather === "rain" ? 0.75 : 1);
  const tries = fish.window < 0.75 ? Math.floor(rnd(g) * 3) : fish.window < 1.05 ? Math.floor(rnd(g) * 2) : 0;
  const nibbles: number[] = [];
  for (let i = 0; i < tries; i++) nibbles.push(0.8 + rnd(g) * (wait - 1.8));
  return { fish: fish.id, wait, nibbles: nibbles.sort((a, b) => a - b), window: fish.window };
}

/** The fish that was hooked goes into the bag. */
export function catchFish(g: Game, id: string): Result & { first?: boolean } {
  if (!FISH.has(id)) return fail("");
  const first = has(g.stats.caught, id) === 0;
  add(g.bag, id, 1);
  add(g.stats.caught, id, 1);
  g.stats.fish++;
  return { ok: true, gain: [[id, 1]], first };
}

/** The fish carried, cheapest first: what goes into a dish that takes any fish. */
function fishCarried(g: Game): string[] {
  return FISH_LIST.filter((fish) => has(g.bag, fish.id) > 0)
    .sort((a, b) => a.sell - b.sell)
    .flatMap((fish) => Array.from({ length: has(g.bag, fish.id) }, () => fish.id));
}
export function fishCount(g: Game): number {
  return FISH_LIST.reduce((sum, fish) => sum + has(g.bag, fish.id), 0);
}
/** What the kitchen can make: more of it once it has been built bigger. */
export function dishesFor(g: Game): Dish[] {
  return DISHES.filter((dish) => !dish.range || g.house >= 1);
}
export function canCook(g: Game, dish: Dish): boolean {
  return Object.entries(dish.needs).every(([id, n]) => has(g.bag, id) >= n) && fishCount(g) >= (dish.anyFish ?? 0);
}
/** Cooks one of a dish in the farmhouse kitchen. */
export function cook(g: Game, id: string): Result {
  const dish = DISHES.find((d) => d.id === id);
  if (!dish) return fail("No such dish.");
  if (!dishesFor(g).includes(dish)) return fail("That wants a bigger kitchen.");
  if (!canCook(g, dish)) return fail("You do not have what it takes.");
  for (const [need, n] of Object.entries(dish.needs)) add(g.bag, need, -n);
  for (const fish of fishCarried(g).slice(0, dish.anyFish ?? 0)) add(g.bag, fish, -1);
  add(g.bag, dish.id, 1);
  g.stats.cooked++;
  return { ok: true, gain: [[dish.id, 1]] };
}

function fail(msg: string): Result {
  return { ok: false, msg };
}

/** Does what intentAt named. The screen brings the farmer next to the tile first. */
export function perform(g: Game, intent: Intent, held: Held, x: number, y: number): Result {
  if (intentAt(g, held, x, y) !== intent) return fail("");
  const cost = ENERGY_COST[intent] ?? 0;
  if (g.energy < cost) return fail("Too tired. Eat something, or go to bed.");
  const c = cellOf(x, y);
  const thing = g.tiles[c];
  const gain: [string, number][] = [];
  let bite: Bite | null = null;
  const take = (id: string, n: number): void => {
    add(g.bag, id, n);
    gain.push([id, n]);
  };
  switch (intent) {
    case "till":
      g.tiles[c] = { k: "soil", wet: g.weather === "rain", crop: null };
      g.stats.tilled++;
      break;
    case "water":
      if (thing?.k !== "soil") return fail("");
      if (g.water <= 0) return fail("The can is empty. Fill it at the pond.");
      thing.wet = true;
      g.water--;
      break;
    case "refill":
      if (g.water >= g.canSize) return fail("The can is full.");
      g.water = g.canSize;
      break;
    case "plant": {
      if (thing?.k !== "soil") return fail("");
      const crop = cropOf(itemOf(held).crop ?? "");
      if (has(g.bag, held) < 1) return fail("No seeds left.");
      if (!crop.seasons.includes(seasonOf(g.day))) {
        return fail(`${crop.name} grows in ${crop.seasons.map((s) => (SEASONS[s] ?? "").toLowerCase()).join(" and ")}.`);
      }
      add(g.bag, held, -1);
      thing.crop = { id: crop.id, grown: 0 };
      g.stats.planted++;
      break;
    }
    case "harvest": {
      if (thing?.k !== "soil" || !thing.crop) return fail("");
      const crop = cropOf(thing.crop.id);
      take(crop.id, crop.sell < 150 && rnd(g) < 0.12 ? 2 : 1);
      thing.crop = crop.regrow > 0 ? { id: crop.id, grown: crop.days - crop.regrow } : null;
      g.stats.harvested++;
      break;
    }
    case "gather":
      if (thing?.k !== "forage") return fail("");
      take(thing.item, 1);
      if (thing.item === "egg") g.stats.eggs++;
      delete g.tiles[c];
      g.stats.gathered++;
      break;
    case "chop":
      if (thing?.k !== "tree") return fail("");
      if (--thing.hp <= 0) {
        if (thing.age >= TREE_AGE) take("wood", 3 + Math.floor(rnd(g) * 3));
        delete g.tiles[c];
        g.stats.chopped++;
      }
      break;
    case "mine":
      if (thing?.k !== "rock") return fail("");
      if (--thing.hp <= 0) {
        // the quarry's rock is bigger than a field stone, and some of it holds ore
        const deep = WORLD.ground[c] === STONE;
        if (!thing.ore) take("stone", (deep ? 2 : 1) + Math.floor(rnd(g) * 3));
        else if (thing.ore === "quartz") take("quartz", 1);
        else {
          take(thing.ore, 1 + Math.floor(rnd(g) * 2));
          take("stone", 1);
        }
        delete g.tiles[c];
        g.stats.mined++;
        if (deep) g.stats.quarried++;
      }
      break;
    case "cut":
      take("fibre", rnd(g) < 0.4 ? 2 : 1);
      delete g.tiles[c];
      break;
    case "place":
      if (has(g.bag, held) < 1) return fail("None left.");
      add(g.bag, held, -1);
      g.tiles[c] = { k: "sprinkler", item: held };
      g.stats.sprinklers++;
      break;
    case "lift":
      if (thing?.k !== "sprinkler") return fail("");
      take(thing.item, 1);
      delete g.tiles[c];
      break;
    case "fish":
      bite = castLine(g);
      break;
    default:
      return fail("");
  }
  g.energy -= cost;
  if (bite) return { ok: true, bite };
  return gain.length ? { ok: true, gain } : { ok: true };
}

export function eat(g: Game, id: string): Result {
  const item = ITEMS.get(id);
  if (!item || item.energy <= 0 || has(g.bag, id) < 1) return fail("That is not food.");
  if (g.energy >= maxEnergy(g)) return fail("You are not hungry.");
  add(g.bag, id, -1);
  g.energy = Math.min(maxEnergy(g), g.energy + item.energy);
  return { ok: true };
}

/** Moves the clock on. True when it is 2 at night and the farmer drops where they stand. */
export function advance(g: Game, minutes: number): boolean {
  g.minutes = Math.min(LATE, g.minutes + minutes);
  return g.minutes >= LATE;
}

// ---------------------------------------------------------------- buying, selling, making

export function shopOpen(g: Game): boolean {
  return g.minutes >= SHOP_OPENS && g.minutes < SHOP_CLOSES;
}

export interface Offer {
  id: string;
  price: number;
}

/** What the shop has today: seeds for the season, a sprinkler, hay, animals for a mended shed with room, and the big can until it is bought. */
export function shopStock(g: Game): Offer[] {
  const season = seasonOf(g.day);
  const offers: Offer[] = CROP_LIST.filter((crop) => crop.seasons.includes(season)).map((crop) => ({ id: `${crop.id}_seed`, price: crop.seed }));
  offers.push({ id: "sprinkler", price: 300 });
  offers.push({ id: "hay", price: HAY_PRICE });
  for (const breed of Object.values(BREEDS)) {
    if (g.sheds[breed.kind].built && animalsOf(g, breed.kind).length < breed.room) offers.push({ id: breed.kind, price: breed.price });
  }
  if (g.canSize < BIG_CAN_SIZE) offers.push({ id: "bigcan", price: 600 });
  return offers;
}

export function buy(g: Game, id: string, n: number): Result {
  const offer = shopStock(g).find((o) => o.id === id);
  if (!offer || n < 1) return fail("The shop does not have that.");
  if (!shopOpen(g)) return fail("The shop is shut.");
  const breed = id === "hen" || id === "cow" ? BREEDS[id] : null;
  if (id === "bigcan" || breed) n = 1;
  if (g.coins < offer.price * n) return fail("Not enough coins.");
  g.coins -= offer.price * n;
  if (id === "bigcan") {
    g.canSize = BIG_CAN_SIZE;
    g.water = BIG_CAN_SIZE;
  } else if (breed) {
    const taken = new Set(g.animals.map((animal) => animal.name));
    const name = breed.names.find((free) => !taken.has(free)) ?? breed.name;
    g.animals.push({ id: 1 + Math.max(0, ...g.animals.map((animal) => animal.id)), kind: breed.kind, name, love: 10, fed: false, petted: false, ready: false });
  } else add(g.bag, id, n);
  return { ok: true };
}

function sold(g: Game, id: string, n: number): number {
  const coins = sellPrice(id) * n;
  g.coins += coins;
  g.stats.earned += coins;
  g.stats.shipped[id] = has(g.stats.shipped, id) + n;
  return coins;
}

/** Sells over the counter, for the same price the bin pays overnight. */
export function sell(g: Game, id: string, n: number): Result {
  if (!shopOpen(g)) return fail("The shop is shut.");
  if (n < 1 || has(g.bag, id) < n) return fail("You do not have that many.");
  add(g.bag, id, -n);
  sold(g, id, n);
  return { ok: true };
}

export function toBin(g: Game, id: string, n: number): Result {
  if (n < 1 || has(g.bag, id) < n) return fail("You do not have that many.");
  add(g.bag, id, -n);
  add(g.bin, id, n);
  return { ok: true };
}
export function fromBin(g: Game, id: string, n: number): Result {
  if (n < 1 || has(g.bin, id) < n) return fail("The bin does not hold that many.");
  add(g.bin, id, -n);
  add(g.bag, id, n);
  return { ok: true };
}
export function binValue(g: Game): number {
  return Object.entries(g.bin).reduce((sum, [id, n]) => sum + sellPrice(id) * n, 0);
}

export function canMake(g: Game, recipe: Recipe): boolean {
  return Object.entries(recipe.needs).every(([id, n]) => has(g.bag, id) >= n);
}
/** The kind of animal whose shed a recipe mends, if that is what it does. */
function mends(makes: string): AnimalKind | null {
  return Object.values(BREEDS).find((breed) => breed.shed === makes)?.kind ?? null;
}
/** What the workbench offers: everything but the mending of a shed that is already mended. */
export function recipesFor(g: Game): Recipe[] {
  return RECIPES.filter((recipe) => {
    const kind = mends(recipe.makes);
    return !kind || !g.sheds[kind].built;
  });
}
export function make(g: Game, makes: string): Result {
  const recipe = recipesFor(g).find((r) => r.makes === makes);
  if (!recipe) return fail("No such thing to make.");
  if (!canMake(g, recipe)) return fail("You do not have what it takes.");
  for (const [id, n] of Object.entries(recipe.needs)) add(g.bag, id, -n);
  const kind = mends(makes);
  if (kind) {
    g.sheds[kind].built = true;
    return { ok: true };
  }
  add(g.bag, makes, recipe.count ?? 1);
  return { ok: true, gain: [[makes, recipe.count ?? 1]] };
}

// ---------------------------------------------------------------- the animals
//
// Hens live in the hen house and cows in the byre, once each is mended at the workbench.
// Each animal eats one hay a night from its shed's trough. A hen that ate lays an egg in the
// yard in the morning; a cow that ate has milk to give that day. A stroke a day makes an animal
// fonder, a hungry night less so, and a fond animal sometimes gives double.

export function animalsOf(g: Game, kind: AnimalKind): Animal[] {
  return g.animals.filter((animal) => animal.kind === kind);
}
export function animalHearts(animal: Animal): number {
  return Math.floor(animal.love / 20);
}
/** Whether the animals are out in the yard or in their sheds. */
export function animalsOut(g: Game): boolean {
  return g.weather !== "rain" && g.minutes >= ANIMALS_OUT && g.minutes < ANIMALS_IN;
}
function generous(g: Game, animal: Animal): boolean {
  return rnd(g) < Math.max(0, animal.love - 40) / 120;
}

/** One stroke a day counts. */
export function pet(g: Game, id: number): Result {
  const animal = g.animals.find((a) => a.id === id);
  if (!animal) return fail("");
  if (animal.petted) return fail(`${animal.name} has had a fuss made of them today.`);
  animal.petted = true;
  animal.love = Math.min(MAX_LOVE, animal.love + 8);
  return { ok: true };
}

export function milk(g: Game, id: number): Result {
  const animal = g.animals.find((a) => a.id === id);
  if (!animal || animal.kind !== "cow") return fail("");
  if (!animal.ready) return fail(animal.fed ? `${animal.name} has been milked today.` : `${animal.name} went hungry last night and has no milk.`);
  const n = generous(g, animal) ? 2 : 1;
  animal.ready = false;
  add(g.bag, "milk", n);
  g.stats.milked++;
  return { ok: true, gain: [["milk", n]] };
}

/** Puts hay from the bag into a shed's trough. */
export function addHay(g: Game, kind: AnimalKind, n: number): Result {
  if (!g.sheds[kind].built) return fail("It needs mending first.");
  if (n < 1 || has(g.bag, "hay") < n) return fail("You do not have that much hay.");
  add(g.bag, "hay", -n);
  g.sheds[kind].hay += n;
  return { ok: true };
}

/** The animals' night: they eat, and those that ate lay or fill with milk. */
function animalsNight(g: Game): { eggs: number; hungry: number } {
  let eggs = 0;
  let hungry = 0;
  let lying = YARD_CELLS.filter((c) => g.tiles[c]?.k === "forage").length;
  for (const animal of g.animals) {
    const shed = g.sheds[animal.kind];
    animal.petted = false;
    animal.ready = false;
    animal.fed = shed.hay > 0;
    if (!animal.fed) {
      animal.love = Math.max(0, animal.love - 8);
      hungry++;
      continue;
    }
    shed.hay--;
    animal.love = Math.min(MAX_LOVE, animal.love + 1);
    if (animal.kind === "cow") animal.ready = true;
    else {
      for (let n = generous(g, animal) ? 2 : 1; n > 0 && lying < MAX_EGGS; n--) {
        const c = freeCell(g, YARD_CELLS);
        if (c < 0) break;
        g.tiles[c] = { k: "forage", item: "egg" };
        lying++;
        eggs++;
      }
    }
  }
  return { eggs, hungry };
}

// ---------------------------------------------------------------- the dog or the cat
//
// One morning early on, a puppy and a kitten are brought to the door, and one of them stays.
// It asks for nothing. A fuss a day makes it fonder, and a fond one sometimes has something
// for the farmer in the morning: a dog what it dug up, a cat what it caught.

export function petDue(g: Game): boolean {
  return g.pet === null && g.day >= PET_DAY;
}
export function adoptPet(g: Game, kind: PetKind, name: string): Result {
  if (g.pet) return fail(`${g.pet.name} would not hear of it.`);
  if (!PET_NAMES[kind].includes(name)) return fail("That is not one of the names.");
  g.pet = { kind, name, love: 20, petted: false };
  return { ok: true };
}
export function petHearts(pet: Pet): number {
  return Math.floor(pet.love / 20);
}
/** One fuss a day counts. */
export function strokePet(g: Game): Result {
  const pet = g.pet;
  if (!pet) return fail("");
  if (pet.petted) return fail(`${pet.name} has had a fuss made of them today.`);
  pet.petted = true;
  pet.love = Math.min(MAX_LOVE, pet.love + 6);
  return { ok: true };
}
/** The pet's night. What it brings in the morning, if anything, is already in the bag. */
function petNight(g: Game, season: number): [string, number] | null {
  const pet = g.pet;
  if (!pet) return null;
  pet.petted = false;
  if (rnd(g) >= 0.08 + pet.love / 250) return null;
  const r = rnd(g);
  const wild = FORAGE[season] ?? [];
  const found: [string, number] = pet.kind === "cat" ? [r < 0.7 ? "minnow" : "perch", 1] : r < 0.6 ? [wild[Math.floor(rnd(g) * wild.length)] ?? "wood", 1] : r < 0.85 ? ["wood", 2] : ["stone", 2];
  add(g.bag, found[0], found[1]);
  return found;
}

// ---------------------------------------------------------------- the farmhouse
//
// Tobin, the village carpenter, builds on to the farmhouse: first a kitchen with a range, which
// cooks more dishes, then an upstairs with a proper bedroom, where a night's sleep gives more
// energy. Each is paid for in coins and in what the land and the quarry give, and is built
// in the night after it is asked for.

/** What would be built next, or null when the house has all there is. */
export function nextPlan(g: Game): Plan | null {
  return HOUSE_PLANS[g.house] ?? null;
}
export function canBuild(g: Game, plan: Plan): boolean {
  return g.coins >= plan.coins && Object.entries(plan.needs).every(([id, n]) => has(g.bag, id) >= n);
}
export function orderHouse(g: Game): Result {
  const plan = nextPlan(g);
  if (!plan) return fail("There is nothing more to build.");
  if (g.building) return fail("Tobin is already at work on it.");
  if (!canBuild(g, plan)) return fail("You do not have what it takes.");
  g.coins -= plan.coins;
  for (const [id, n] of Object.entries(plan.needs)) add(g.bag, id, -n);
  g.building = true;
  return { ok: true };
}

// ---------------------------------------------------------------- the night

const RAIN_CHANCE: readonly number[] = [0.25, 0.15, 0.3, 0.12];

export interface Morning {
  /** The day that begins. */
  day: number;
  weather: Weather;
  earned: number;
  sold: [string, number][];
  /** Crops that grew in the night. */
  grew: number;
  /** Crops lost to the change of season. */
  withered: number;
  newSeason: boolean;
  passedOut: boolean;
  /** Eggs laid in the yard. */
  eggs: number;
  /** Animals that had no hay. */
  hungry: number;
  /** The house as it stands this morning, when something was added to it in the night; 0 when nothing was. */
  built: number;
  /** What the dog or the cat brought, already in the bag. */
  found: [string, number] | null;
}

/** Ends the day, in bed or not, and begins the next. */
export function sleep(g: Game, passedOut: boolean): Morning {
  const shipped: [string, number][] = [];
  let earned = 0;
  for (const [id, n] of Object.entries(g.bin)) {
    earned += sold(g, id, n);
    shipped.push([id, n]);
  }
  g.bin = {};

  let grew = 0;
  for (const thing of Object.values(g.tiles)) {
    if (thing.k === "soil" && thing.crop && thing.wet && thing.crop.grown < cropOf(thing.crop.id).days) {
      thing.crop.grown++;
      grew++;
    } else if (thing.k === "tree" && thing.age < TREE_AGE) {
      thing.age++;
      if (thing.age >= TREE_AGE) thing.hp = TREE_HP;
    }
  }

  const before = seasonOf(g.day);
  g.day++;
  const season = seasonOf(g.day);
  let withered = 0;
  g.weather = rnd(g) < (RAIN_CHANCE[season] ?? 0) ? "rain" : "sun";
  for (const thing of Object.values(g.tiles)) {
    if (thing.k !== "soil") continue;
    thing.wet = g.weather === "rain";
    if (thing.crop && !cropOf(thing.crop.id).seasons.includes(season)) {
      thing.crop = null;
      withered++;
    }
  }
  for (const [key, thing] of Object.entries(g.tiles)) {
    if (thing.k !== "sprinkler") continue;
    const reach = reachOf(thing.item);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const near = thingAt(g, xOf(Number(key)) + dx, yOf(Number(key)) + dy);
        if (near?.k === "soil") near.wet = true;
      }
    }
  }
  // Bare soil left dry goes back to grass, a little each night
  for (const [key, thing] of Object.entries(g.tiles)) {
    if (thing.k === "soil" && !thing.crop && !thing.wet && rnd(g) < 0.1) delete g.tiles[Number(key)];
  }

  let built = 0;
  if (g.building) {
    g.building = false;
    g.house = Math.min(HOUSE_PLANS.length, g.house + 1);
    built = g.house;
  }
  g.energy = passedOut ? maxEnergy(g) / 2 : maxEnergy(g);
  g.minutes = WAKE;
  g.px = HOME[0];
  g.py = HOME[1];
  const { eggs, hungry } = animalsNight(g);
  nature(g, season);
  const found = aside(g, () => petNight(g, season));
  for (const friend of Object.values(g.friends)) {
    friend.talked = false;
    friend.gifted = false;
  }
  return { day: g.day, weather: g.weather, earned, sold: shipped, grew, withered, newSeason: season !== before, passedOut, eggs, hungry, built, found };
}

const MAX_FORAGE = 8;
const MAX_WILD_TREES = 45;

/** Overnight, weeds creep back onto the farm, the meadow's trees seed, and wild things come up. */
function nature(g: Game, season: number): void {
  if (season !== 3) {
    for (let n = 1 + Math.floor(rnd(g) * 2); n > 0; n--) {
      const c = freeCell(g, FARM_CELLS);
      if (c >= 0) g.tiles[c] = { k: "weed" };
    }
  }
  let trees = 0;
  let forage = 0;
  for (const [key, thing] of Object.entries(g.tiles)) {
    if (thing.k === "tree" && WORLD.wild[Number(key)] === 1) trees++;
    // eggs in the yard wait to be gathered
    if (thing.k !== "forage" || WORLD.yard[Number(key)] === 1) continue;
    if (rnd(g) < 0.35) delete g.tiles[Number(key)];
    else forage++;
  }
  if (trees < MAX_WILD_TREES && rnd(g) < 0.6) {
    const c = freeCell(g, WILD_CELLS);
    if (c >= 0) g.tiles[c] = { k: "tree", hp: 1, age: 0 };
  }
  for (let n = 2 + Math.floor(rnd(g) * 2); n > 0 && forage < MAX_FORAGE; n--) if (sprout(g, WILD_CELLS, season)) forage++;
  if (forage < MAX_FORAGE && rnd(g) < 0.3) sprout(g, FARM_CELLS, season);
  // more rock comes down in the quarry
  aside(g, () => {
    let rocks = QUARRY_CELLS.filter((c) => g.tiles[c]).length;
    for (let n = 2 + Math.floor(rnd(g) * 3); n > 0 && rocks < MAX_QUARRY; n--) if (quarryRock(g)) rocks++;
  });
}

// ---------------------------------------------------------------- the villagers

export type Taste = "love" | "like" | "fine" | "dislike";

export interface Npc {
  id: string;
  name: string;
  about: string;
  /** In front of their door: where they come out and go in. */
  home: readonly [number, number];
  /** Where they keep out of the rain. */
  porch: readonly [number, number];
  /** Where they go, from what minute of the day. The first entry is when they come out. */
  plan: readonly (readonly [number, number, number])[];
  /** When they go in for the night. */
  until: number;
  loves: readonly string[];
  likes: readonly string[];
  dislikes: readonly string[];
  /** A present at each new heart. "@seeds" stands for seeds of the season. */
  rewards: readonly (readonly [string, number])[];
  /** What they say, by how well they know the farmer: under 2 hearts, 2 or 3, 4 or 5. */
  lines: readonly [readonly string[], readonly string[], readonly string[]];
  rain: string;
  season: readonly [string, string, string, string];
  says: Readonly<Record<Taste, string>>;
}

export const NPCS: readonly Npc[] = [
  {
    id: "tobin",
    name: "Tobin",
    about: "The village carpenter, retired in name only.",
    home: [33, 19],
    porch: [34, 19],
    plan: [
      [8 * 60, 34, 10],
      [12 * 60, 36, 8],
      [15 * 60, 40, 11],
    ],
    until: 19 * 60,
    loves: ["pumpkin", "potato", "hazelnut", "fish_stew", "fish_pie"],
    likes: ["wood", "corn", "mushroom", "leek", "beet", "egg", "trout", "pike", "grilled_fish", "mash", "copper", "iron", "mushroom_omelette"],
    dislikes: ["bluebell", "chamomile", "fibre"],
    rewards: [
      ["wood", 15],
      ["stone", 15],
      ["sprinkler", 1],
      ["sprinkler", 2],
      ["sprinkler2", 1],
    ],
    lines: [
      [
        "So you're the one who took on Mossbank. That land has been asleep a long while.",
        "Mind the rocks in that field. They breed when you're not looking.",
        "I built half the roofs in this village. The other half leak.",
        "There's an old quarry down the lane, south of the meadow. Good stone in it, and ore if you look.",
      ],
      [
        "Good to see smoke from the farmhouse chimney again.",
        "That farmhouse of yours could take a proper kitchen. Bring the makings to your door and I'll build it.",
        "If you've wood to spare, I always have a use for it.",
        "My knees say rain within the week. They're right about half the time.",
      ],
      [
        "You've done that old farm proud. I mean it.",
        "Come by any time. The kettle's always on.",
        "I'm carving you a gatepost. Don't tell anyone, it's a surprise.",
      ],
    ],
    rain: "Proper rain. Saves you a morning with the can, eh?",
    season: [
      "Spring's the busy end of the year. Get your seed in early.",
      "Too hot for sawing. I'll sit here and supervise the square.",
      "Pumpkin weather. My favourite, if anyone's asking.",
      "Leeks and kale will stand the frost. Not much else will.",
    ],
    says: {
      love: "Now that is a fine thing. Thank you, truly.",
      like: "Kind of you. That'll get used.",
      fine: "Well, thank you.",
      dislike: "Hm. I'll... find somewhere for it.",
    },
  },
  {
    id: "ilse",
    name: "Ilse",
    about: "She looks after the meadow, more or less.",
    home: [42, 19],
    porch: [43, 19],
    plan: [
      [7 * 60, 38, 20],
      [11 * 60, 41, 9],
      [16 * 60, 31, 8],
    ],
    until: 20 * 60,
    loves: ["strawberry", "bluebell", "chamomile", "kale", "strawberry_cream", "rosehip_tea", "blackberry_fool"],
    likes: ["blackberry", "rosehip", "tomato", "melon", "wild_onion", "milk", "tomato_soup", "leek_soup", "tench", "quartz", "kale_pie", "melon_ice"],
    dislikes: ["stone", "wood", "pinecone", "eel", "catfish", "copper", "iron"],
    rewards: [
      ["@seeds", 4],
      ["@seeds", 6],
      ["@seeds", 8],
      ["sprinkler", 2],
      ["@seeds", 12],
    ],
    lines: [
      [
        "Oh, hello. You're the new farmer. I'm Ilse; I look after the meadow, more or less.",
        "The meadow south of here is free to all. Pick what you find.",
        "Different things come up down there each season.",
        "The lane through the meadow goes on to the old quarry. Nobody has worked it in years.",
      ],
      [
        "I dried some chamomile this week. The whole cottage smells of it.",
        "Strawberries from Mossbank used to be famous, you know.",
        "You look tired. Eat something before you fall over in a furrow.",
      ],
      [
        "I saved you the sunniest end of the bench.",
        "It's good, having you here. The village feels fuller.",
        "If I find anything rare in the meadow, you're the first I'll tell.",
      ],
    ],
    rain: "Listen to that on the roof. The meadow will be thick with green tomorrow.",
    season: [
      "Bluebells are out under the trees. Spring never gets old.",
      "Blackberries by the handful down there, if Bram leaves any.",
      "Mushrooms after rain, hazelnuts under the leaves. Fall feeds everyone.",
      "Rosehips keep through the frost. Good for tea.",
    ],
    says: {
      love: "Oh! My favourite. How did you know?",
      like: "That's lovely, thank you.",
      fine: "Thank you, that's thoughtful.",
      dislike: "Oh. Thank you. I'm sure it's useful to someone.",
    },
  },
  {
    id: "bram",
    name: "Bram",
    about: "Tobin's grandson. Nine and three quarters.",
    home: [33, 19],
    porch: [32, 19],
    plan: [
      [9 * 60, 35, 12],
      [13 * 60, 44, 8],
      [17 * 60, 39, 12],
    ],
    until: 19 * 60 + 30,
    loves: ["melon", "blackberry", "corn", "milk", "pumpkin_pie", "quartz", "melon_ice"],
    likes: ["strawberry", "radish", "pinecone", "hazelnut", "pumpkin", "fried_egg", "minnow", "chowder", "copper", "blackberry_fool"],
    dislikes: ["leek", "kale", "wild_onion", "mushroom", "leek_soup", "eel", "kale_pie", "beet_soup", "mushroom_omelette"],
    rewards: [
      ["blackberry", 3],
      ["fibre", 12],
      ["hazelnut", 5],
      ["stone", 20],
      ["melon", 2],
    ],
    lines: [
      [
        "Are you the farmer? Is it true you have a pond?",
        "I'm Bram. I'm nine and three quarters.",
        "Grandpa says I'm not to bother you. Am I bothering you?",
      ],
      [
        "I counted the stones in the square. There's a lot.",
        "Can melons get as big as a dog? I think they can.",
        "I saw a frog by the well. It's gone now. It was huge.",
        "There's shiny rocks in the quarry. Grandpa says I'm not to go. I went.",
      ],
      [
        "When I grow up I'm going to have a farm next to yours.",
        "You're my favourite grown-up. Don't tell Grandpa.",
        "I made you a drawing of your farm. I put in extra cows.",
      ],
    ],
    rain: "I'm allowed out in the rain if I stay under the porch. So. Here I am.",
    season: ["Everything smells like mud. I like it.", "It's too hot. I'm going to live in the well.", "The leaves crunch! Listen!", "My nose is cold. Is your nose cold?"],
    says: {
      love: "WOW. Best present ever!",
      like: "Cool, thanks!",
      fine: "Thanks.",
      dislike: "Um. Do I have to eat it?",
    },
  },
];

export function npcOf(id: string): Npc {
  const npc = NPCS.find((n) => n.id === id);
  if (!npc) throw new Error(`No such villager: ${id}`);
  return npc;
}

/** Where a villager is meant to be, or null when they are indoors. */
export function npcSpot(npc: Npc, minutes: number, weather: Weather): readonly [number, number] | null {
  const first = npc.plan[0];
  if (!first || minutes < first[0] || minutes >= npc.until) return null;
  if (weather === "rain") return npc.porch;
  let spot: readonly [number, number] = [first[1], first[2]];
  for (const [from, x, y] of npc.plan) if (minutes >= from) spot = [x, y];
  return spot;
}

export function heartsOf(points: number): number {
  return Math.min(MAX_POINTS / POINTS_PER_HEART, Math.floor(points / POINTS_PER_HEART));
}
export function tasteOf(npc: Npc, item: string): Taste {
  if (npc.loves.includes(item)) return "love";
  if (npc.likes.includes(item)) return "like";
  if (npc.dislikes.includes(item)) return "dislike";
  return "fine";
}
const TASTE_POINTS: Readonly<Record<Taste, number>> = { love: 60, like: 35, fine: 15, dislike: -20 };
const TALK_POINTS: number = 12;

function befriend(friend: Friend, points: number): void {
  friend.points = Math.max(0, Math.min(MAX_POINTS, friend.points + points));
}

export interface Chat {
  line: string;
  /** A present for a new heart, already in the bag. */
  gift: [string, number] | null;
}

/** A word with a villager. The first of the day warms them a little. */
export function talk(g: Game, id: string): Chat {
  const npc = npcOf(id);
  const friend = g.friends[id];
  if (!friend) return { line: "", gift: null };
  if (!friend.talked) {
    friend.talked = true;
    befriend(friend, TALK_POINTS);
  }
  const hearts = heartsOf(friend.points);
  if (friend.rewards < hearts) {
    const [what, n] = npc.rewards[friend.rewards] ?? ["wood", 5];
    friend.rewards++;
    const item = what === "@seeds" ? seasonSeeds(g) : what;
    add(g.bag, item, n);
    return { line: "I put something aside for you. Here.", gift: [item, n] };
  }
  const lines = [...(npc.lines[Math.min(2, Math.floor(hearts / 2))] ?? []), npc.season[seasonOf(g.day)] ?? ""];
  if (g.weather === "rain") lines.push(npc.rain);
  return { line: lines[(g.day * 7 + npc.name.length) % lines.length] ?? "", gift: null };
}

/** Seeds worth having today: the dearest crop of the season that still has time to ripen. */
function seasonSeeds(g: Game): string {
  const season = seasonOf(g.day);
  const left = SEASON_DAYS - dayOfSeason(g.day);
  const inSeason = CROP_LIST.filter((crop) => crop.seasons.includes(season));
  const pick = inSeason.filter((crop) => crop.days <= left).sort((a, b) => b.sell - a.sell)[0] ?? inSeason[0] ?? CROP_LIST[0];
  return `${pick?.id ?? "radish"}_seed`;
}

/** One present a day for each villager. */
export function give(g: Game, id: string, item: string): Result & { taste?: Taste } {
  const npc = npcOf(id);
  const friend = g.friends[id];
  if (!friend || !isItem(item) || has(g.bag, item) < 1) return fail("You have nothing to give.");
  if (friend.gifted) return fail(`${npc.name} has had a present today.`);
  const taste = tasteOf(npc, item);
  add(g.bag, item, -1);
  friend.gifted = true;
  befriend(friend, TASTE_POINTS[taste]);
  g.stats.gifts++;
  return { ok: true, msg: npc.says[taste], taste };
}

// ---------------------------------------------------------------- goals

export interface Goal {
  id: string;
  title: string;
  how: string;
  reward: number;
  done: (g: Game) => boolean;
}

function cropsShipped(g: Game): number {
  return CROP_LIST.reduce((sum, crop) => sum + has(g.stats.shipped, crop.id), 0);
}
function kindsShipped(g: Game): number {
  return CROP_LIST.filter((crop) => has(g.stats.shipped, crop.id) > 0).length;
}
function leastHearts(g: Game): number {
  return Math.min(...NPCS.map((npc) => heartsOf(g.friends[npc.id]?.points ?? 0)));
}
function mostHearts(g: Game): number {
  return Math.max(...NPCS.map((npc) => heartsOf(g.friends[npc.id]?.points ?? 0)));
}

export const GOALS: readonly Goal[] = [
  { id: "till", title: "Break ground", how: "Dig a patch of grass with the hoe.", reward: 20, done: (g) => g.stats.tilled >= 1 },
  { id: "plant", title: "Seeds in", how: "Plant five seeds.", reward: 30, done: (g) => g.stats.planted >= 5 },
  { id: "harvest", title: "First harvest", how: "Pick a ripe crop.", reward: 50, done: (g) => g.stats.harvested >= 1 },
  { id: "ship", title: "To market", how: "Sell ten crops, by the bin or at the shop.", reward: 100, done: (g) => cropsShipped(g) >= 10 },
  { id: "clear", title: "Clear the land", how: "Fell five trees and break five rocks.", reward: 80, done: (g) => g.stats.chopped >= 5 && g.stats.mined >= 5 },
  { id: "quarry", title: "Down the quarry", how: "Follow the lane south through the meadow and break ten rocks in the old quarry.", reward: 150, done: (g) => g.stats.quarried >= 10 },
  { id: "friend", title: "Good neighbour", how: "Reach two hearts with a villager.", reward: 150, done: (g) => mostHearts(g) >= 2 },
  { id: "sprinkler", title: "It waters itself", how: "Make a sprinkler at the workbench and set it down.", reward: 100, done: (g) => g.stats.sprinklers >= 1 },
  { id: "eggs", title: "Fresh eggs", how: "Mend the hen house at the workbench, buy a hen at the shop and gather an egg.", reward: 120, done: (g) => g.stats.eggs >= 1 },
  { id: "milk", title: "Milk run", how: "Mend the byre, buy a cow and milk her.", reward: 250, done: (g) => g.stats.milked >= 1 },
  { id: "fish", title: "First catch", how: "Pick the rod and tap the pond. When the float goes right under, tap to pull.", reward: 60, done: (g) => g.stats.fish >= 1 },
  { id: "cook", title: "Home cooking", how: "Cook a meal in the farmhouse kitchen.", reward: 80, done: (g) => g.stats.cooked >= 1 },
  { id: "pet", title: "Best of friends", how: "Reach four hearts with your dog or your cat. A fuss a day does it.", reward: 200, done: (g) => g.pet !== null && petHearts(g.pet) >= 4 },
  { id: "earn", title: "Nest egg", how: "Earn 2,500 coins in all.", reward: 250, done: (g) => g.stats.earned >= 2500 },
  { id: "kinds", title: "A bit of everything", how: "Sell eight different crops.", reward: 400, done: (g) => kindsShipped(g) >= 8 },
  { id: "angler", title: "Angler", how: "Catch six kinds of fish. They differ by season, weather and hour.", reward: 400, done: (g) => Object.keys(g.stats.caught).length >= 6 },
  { id: "kitchen", title: "Room to cook", how: "Have Tobin build a kitchen on to the farmhouse. Ask at your door.", reward: 300, done: (g) => g.house >= 1 },
  { id: "village", title: "Part of the village", how: "Reach three hearts with all three villagers.", reward: 500, done: (g) => leastHearts(g) >= 3 },
  { id: "upstairs", title: "A proper house", how: "Have the upstairs built, with a bedroom to sleep in.", reward: 600, done: (g) => g.house >= 2 },
  { id: "year", title: "A year at Mossbank", how: "See the first day of your second spring.", reward: 500, done: (g) => g.day >= YEAR_DAYS },
];

/** Marks goals newly reached, pays their rewards, and returns them. */
export function claimGoals(g: Game): Goal[] {
  const fresh = GOALS.filter((goal) => !g.goals.includes(goal.id) && goal.done(g));
  for (const goal of fresh) {
    g.goals.push(goal.id);
    g.coins += goal.reward;
  }
  return fresh;
}

// ---------------------------------------------------------------- saved games

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function counts(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null;
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(value)) if (isItem(id) && isCount(n) && n >= 1) out[id] = Math.floor(n);
  return out;
}
function thingFrom(value: unknown): Thing | null {
  if (!isRecord(value)) return null;
  switch (value.k) {
    case "tree":
      return isCount(value.hp) && isCount(value.age) ? { k: "tree", hp: value.hp, age: value.age } : null;
    case "rock":
      if (!isCount(value.hp)) return null;
      if (value.ore === undefined) return { k: "rock", hp: value.hp };
      return typeof value.ore === "string" && ORES.includes(value.ore) ? { k: "rock", hp: value.hp, ore: value.ore } : null;
    case "weed":
      return { k: "weed" };
    case "sprinkler":
      return typeof value.item === "string" && ITEMS.get(value.item)?.kind === "gear" ? { k: "sprinkler", item: value.item } : null;
    case "forage":
      return typeof value.item === "string" && isItem(value.item) ? { k: "forage", item: value.item } : null;
    case "soil": {
      const crop = value.crop;
      if (crop === null || crop === undefined) return { k: "soil", wet: value.wet === true, crop: null };
      if (!isRecord(crop) || typeof crop.id !== "string" || !CROPS.has(crop.id) || !isCount(crop.grown)) return null;
      return { k: "soil", wet: value.wet === true, crop: { id: crop.id, grown: crop.grown } };
    }
    default:
      return null;
  }
}

/** A saved game read back, or null when it is not one this version can play. */
export function restore(value: unknown): Game | null {
  if (!isRecord(value) || value.v !== 1) return null;
  const { rng, day, minutes, coins, energy, water, canSize, px, py, stats } = value;
  if (!isCount(rng) || !isCount(day) || !isCount(minutes) || !isCount(coins) || !isCount(energy) || !isCount(water) || !isCount(canSize)) return null;
  if (!isCount(px) || !isCount(py) || !inside(px, py) || !Number.isInteger(px) || !Number.isInteger(py)) return null;
  const bag = counts(value.bag);
  const bin = counts(value.bin);
  if (!bag || !bin || !isRecord(value.tiles) || !isRecord(stats)) return null;
  const tiles: Record<number, Thing> = {};
  for (const [key, raw] of Object.entries(value.tiles)) {
    const c = Number(key);
    const thing = thingFrom(raw);
    if (!thing || !Number.isInteger(c) || c < 0 || c >= W * H) return null;
    // the lane to the quarry was laid through the meadow later: what stood in its way is gone
    if (WORLD.ground[c] === PATH) continue;
    if (WORLD.ground[c] !== GRASS && WORLD.ground[c] !== STONE) return null;
    tiles[c] = thing;
  }
  const friends: Record<string, Friend> = {};
  const savedFriends = isRecord(value.friends) ? value.friends : {};
  for (const npc of NPCS) {
    const f = savedFriends[npc.id];
    friends[npc.id] =
      isRecord(f) && isCount(f.points) && isCount(f.rewards)
        ? { points: Math.min(MAX_POINTS, f.points), talked: f.talked === true, gifted: f.gifted === true, rewards: f.rewards }
        : { points: 0, talked: false, gifted: false, rewards: 0 };
  }
  const n = (v: unknown): number => (isCount(v) ? v : 0);
  // A farm saved before there were animals has none, and both sheds still to mend; one saved before there
  // was fishing or a kitchen has caught and cooked nothing
  const savedSheds = isRecord(value.sheds) ? value.sheds : {};
  const shedFrom = (raw: unknown): Shed => (isRecord(raw) ? { built: raw.built === true, hay: Math.floor(n(raw.hay)) } : { built: false, hay: 0 });
  const sheds: Record<AnimalKind, Shed> = { hen: shedFrom(savedSheds.hen), cow: shedFrom(savedSheds.cow) };
  const animals: Animal[] = [];
  for (const raw of Array.isArray(value.animals) ? value.animals : []) {
    if (!isRecord(raw) || (raw.kind !== "hen" && raw.kind !== "cow") || typeof raw.name !== "string") continue;
    if (!sheds[raw.kind].built || animals.filter((animal) => animal.kind === raw.kind).length >= BREEDS[raw.kind].room) continue;
    animals.push({ id: animals.length + 1, kind: raw.kind, name: raw.name.slice(0, 20), love: Math.min(MAX_LOVE, n(raw.love)), fed: raw.fed === true, petted: raw.petted === true, ready: raw.kind === "cow" && raw.ready === true });
  }
  // A farm saved before the farmhouse could be built on has the house as it was found, and no dog or cat yet
  const house = Math.min(HOUSE_PLANS.length, Math.floor(n(value.house)));
  const savedPet = value.pet;
  const pet: Pet | null =
    isRecord(savedPet) && (savedPet.kind === "dog" || savedPet.kind === "cat") && typeof savedPet.name === "string"
      ? { kind: savedPet.kind, name: savedPet.name.slice(0, 20), love: Math.min(MAX_LOVE, n(savedPet.love)), petted: savedPet.petted === true }
      : null;
  const g: Game = {
    v: 1,
    rng: rng >>> 0,
    day: Math.floor(day),
    minutes: Math.max(WAKE, Math.min(LATE, minutes)),
    weather: value.weather === "rain" ? "rain" : "sun",
    coins: Math.floor(coins),
    energy: Math.min(house >= 2 ? BIG_ENERGY : MAX_ENERGY, energy),
    water: Math.min(BIG_CAN_SIZE, water),
    canSize: canSize >= BIG_CAN_SIZE ? BIG_CAN_SIZE : CAN_SIZE,
    px,
    py,
    bag,
    bin,
    tiles,
    friends,
    stats: {
      tilled: n(stats.tilled),
      planted: n(stats.planted),
      harvested: n(stats.harvested),
      chopped: n(stats.chopped),
      mined: n(stats.mined),
      quarried: n(stats.quarried),
      gathered: n(stats.gathered),
      sprinklers: n(stats.sprinklers),
      gifts: n(stats.gifts),
      eggs: n(stats.eggs),
      milked: n(stats.milked),
      fish: n(stats.fish),
      cooked: n(stats.cooked),
      caught: counts(stats.caught) ?? {},
      earned: n(stats.earned),
      shipped: counts(stats.shipped) ?? {},
    },
    goals: Array.isArray(value.goals) ? value.goals.filter((id): id is string => typeof id === "string" && GOALS.some((goal) => goal.id === id)) : [],
    animals,
    sheds,
    house,
    building: value.building === true && house < HOUSE_PLANS.length,
    pet,
  };
  // A farm saved before the quarry was opened finds it as a new farm does: full of fallen rock
  if (value.house === undefined && !QUARRY_CELLS.some((c) => g.tiles[c])) aside(g, () => stockQuarry(g));
  // A farmer saved inside something solid starts the day at the door instead
  if (!walkable(g, g.px, g.py)) {
    g.px = HOME[0];
    g.py = HOME[1];
  }
  return g;
}

// ---------------------------------------------------------------- backups

/** What a backup's text begins with. The rest is the saved game in base64, which no notes app or message will "correct". */
export const BACKUP_MARK = "MOSSBANK1:";

/** A farm as a piece of text, to keep somewhere safe or carry to another phone. `saved` is when, as an ISO date. */
export function packBackup(g: Game, saved: string): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ saved, game: g }));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return BACKUP_MARK + btoa(binary);
}

export interface Backup {
  game: Game;
  /** When it was made, or null when it does not say. */
  saved: string | null;
}

/** Reads a backup back. Null for anything that is not one; what is in it is checked as any saved game is. */
export function readBackup(text: string): Backup | null {
  const packed = text.replace(/\s+/g, "");
  try {
    if (packed.startsWith(BACKUP_MARK)) {
      const binary = atob(packed.slice(BACKUP_MARK.length));
      const value: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))));
      if (!isRecord(value)) return null;
      const game = restore(value.game);
      return game ? { game, saved: typeof value.saved === "string" ? value.saved.slice(0, 40) : null } : null;
    }
    // a bare saved game, as the browser keeps it
    const game = restore(JSON.parse(text));
    return game ? { game, saved: null } : null;
  } catch {
    return null;
  }
}
