import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BACKUP_MARK,
  BIG_CAN_SIZE,
  BIG_ENERGY,
  BREEDS,
  CAN_SIZE,
  CROP_LIST,
  DISHES,
  ENERGY_COST,
  FISH_LIST,
  GOALS,
  GRASS,
  H,
  HOME,
  HOUSE_PLANS,
  LATE,
  MAX_ENERGY,
  NPCS,
  ORES,
  PATH,
  PET_DAY,
  PET_NAMES,
  PLACES,
  QUARRY_CELLS,
  RECIPES,
  SEASON_DAYS,
  STONE,
  TREE_HP,
  W,
  WAKE,
  WORLD,
  YARD_CELLS,
  addHay,
  adoptPet,
  advance,
  animalHearts,
  animalsOf,
  animalsOut,
  buy,
  canBuild,
  canCook,
  catchFish,
  cellOf,
  claimGoals,
  clockText,
  cook,
  dateText,
  dishesFor,
  eat,
  findPath,
  fishNow,
  fromBin,
  give,
  has,
  heartsOf,
  intentAt,
  isItem,
  itemOf,
  make,
  maxEnergy,
  milk,
  newGame,
  nextPlan,
  npcSpot,
  orderHouse,
  packBackup,
  perform,
  pet,
  petDue,
  petHearts,
  readBackup,
  recipesFor,
  restore,
  seasonOf,
  sell,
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
  type Game,
  type Soil,
} from "./game.ts";

/** A bare farm cell with bare farm cells round it, well away from the pond. */
function field(g: Game, x0 = 16, y0 = 12, size = 5): [number, number] {
  for (let y = y0 - 1; y <= y0 + size; y++) for (let x = x0 - 1; x <= x0 + size; x++) delete g.tiles[cellOf(x, y)];
  return [x0, y0];
}
function soilAt(g: Game, x: number, y: number): Soil {
  const thing = thingAt(g, x, y);
  assert.equal(thing?.k, "soil");
  return thing as Soil;
}
/** Digs, plants and waters one tile. */
function sow(g: Game, seed: string, x: number, y: number): void {
  g.bag[seed] = has(g.bag, seed) + 1;
  assert.ok(perform(g, "till", "hoe", x, y).ok);
  assert.ok(perform(g, "plant", seed, x, y).ok);
  if (!soilAt(g, x, y).wet) assert.ok(perform(g, "water", "can", x, y).ok);
}
/** Sleeps through nights, watering every crop each morning. */
function nights(g: Game, n: number): void {
  for (let i = 0; i < n; i++) {
    sleep(g, false);
    for (const thing of Object.values(g.tiles)) if (thing.k === "soil") thing.wet = true;
  }
}

test("the same seed makes the same farm, and a new farm is as the rules say", () => {
  const g = newGame(7);
  assert.deepEqual(g, newGame(7));
  assert.notDeepEqual(g.tiles, newGame(8).tiles);
  assert.equal(g.coins, 200);
  assert.equal(g.energy, MAX_ENERGY);
  assert.equal(g.water, CAN_SIZE);
  assert.equal(g.minutes, WAKE);
  assert.equal(dateText(g.day), "Spring 1");
  assert.deepEqual([g.px, g.py], [...HOME]);
  assert.ok(has(g.bag, "radish_seed") > 0);
  for (const [key, thing] of Object.entries(g.tiles)) {
    const ground = WORLD.ground[Number(key)];
    assert.ok(ground === GRASS || (ground === STONE && thing.k === "rock"), "things stand on grass, and rocks on the quarry floor too");
  }
});

test("every place that can be used, and every villager's spot, can be walked to from the door", () => {
  for (const seed of [1, 2, 3, 99]) {
    const g = newGame(seed);
    assert.ok(walkable(g, HOME[0], HOME[1]));
    for (const place of PLACES) {
      for (const [x, y] of place.at) assert.ok(findPath(g, HOME[0], HOME[1], [cellOf(x, y)]), `${place.id} at ${x},${y}`);
    }
    for (const npc of NPCS) {
      const spots = [npc.home, npc.porch, ...npc.plan.map(([, x, y]) => [x, y] as const)];
      for (const [x, y] of spots) assert.ok(findPath(g, HOME[0], HOME[1], [cellOf(x, y)]), `${npc.name} at ${x},${y}`);
    }
  }
});

test("a path goes round trees and rocks, through weeds, and steps one tile at a time", () => {
  const g = newGame(1);
  const [x, y] = field(g);
  g.tiles[cellOf(x + 1, y)] = { k: "tree", hp: TREE_HP, age: 9 };
  g.tiles[cellOf(x + 1, y + 1)] = { k: "weed" };
  assert.equal(walkable(g, x + 1, y), false);
  assert.equal(walkable(g, x + 1, y + 1), true);
  const path = findPath(g, x, y, [cellOf(x + 2, y)]);
  assert.ok(path);
  assert.equal(path.length, 4);
  let [cx, cy] = [x, y];
  for (const c of path) {
    assert.equal(Math.abs(xOf(c) - cx) + Math.abs(yOf(c) - cy), 1);
    assert.ok(walkable(g, xOf(c), yOf(c)));
    [cx, cy] = [xOf(c), yOf(c)];
  }
  assert.deepEqual(findPath(g, x, y, [cellOf(x, y)]), []);
  assert.equal(findPath(g, x, y, [cellOf(0, 0)]), null);
});

test("what a tap means depends on the tile and on what is held", () => {
  const g = newGame(1);
  const [x, y] = field(g);
  assert.equal(intentAt(g, "", x, y), "walk");
  assert.equal(intentAt(g, "hoe", x, y), "till");
  assert.equal(intentAt(g, "hoe", 36, 14), "walk", "only the farm can be dug");
  assert.equal(intentAt(g, "hoe", 20, 8), "walk", "not the road");
  assert.equal(intentAt(g, "", 6, 4), "bed");
  assert.equal(intentAt(g, "", 10, 6), "bin");
  assert.equal(intentAt(g, "", 12, 6), "bench");
  assert.equal(intentAt(g, "can", 37, 5), "shop");
  assert.equal(intentAt(g, "", 38, 10), "none");
  assert.equal(intentAt(g, "", 0, 0), "none");
  assert.equal(intentAt(g, "", -1, 5), "none");
  assert.equal(intentAt(g, "", 8, 30), "none");
  assert.equal(intentAt(g, "can", 8, 30), "refill");
  g.tiles[cellOf(x, y)] = { k: "tree", hp: TREE_HP, age: 9 };
  g.tiles[cellOf(x + 1, y)] = { k: "rock", hp: 2 };
  g.tiles[cellOf(x + 2, y)] = { k: "weed" };
  g.tiles[cellOf(x + 3, y)] = { k: "forage", item: "bluebell" };
  assert.deepEqual(
    [0, 1, 2, 3].map((d) => intentAt(g, "radish_seed", x + d, y)),
    ["chop", "mine", "cut", "gather"],
  );
  g.tiles[cellOf(x, y + 1)] = { k: "soil", wet: false, crop: null };
  assert.equal(intentAt(g, "", x, y + 1), "walk");
  assert.equal(intentAt(g, "can", x, y + 1), "water");
  assert.equal(intentAt(g, "radish_seed", x, y + 1), "plant");
  assert.equal(intentAt(g, "sprinkler", x, y + 1), "place");
  g.tiles[cellOf(x, y + 1)] = { k: "soil", wet: true, crop: { id: "radish", grown: 3 } };
  assert.equal(intentAt(g, "can", x, y + 1), "harvest");
});

test("the farmer stands beside what they work on, or at a place's own spot", () => {
  const g = newGame(1);
  const [x, y] = field(g);
  assert.deepEqual(standCells(g, "bed", 5, 4), [cellOf(6, 7)]);
  assert.equal(standCells(g, "till", x, y).length, 5);
  assert.equal(standCells(g, "place", x, y).length, 4, "not on the tile a sprinkler goes on");
  g.tiles[cellOf(x, y)] = { k: "rock", hp: 2 };
  assert.equal(standCells(g, "mine", x, y).length, 4);
  assert.deepEqual(standCells(g, "none", x, y), []);
  const shore = standCells(g, "refill", 8, 30);
  assert.ok(shore.length > 8, "a tap in the middle of the pond means anywhere on its bank");
  for (const c of shore) assert.ok(walkable(g, xOf(c), yOf(c)));
  assert.ok(findPath(g, HOME[0], HOME[1], shore), "the pond can be reached from the door");
});

test("a watered seed ripens in its days; a dry one waits", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  sow(g, "radish_seed", x, y);
  sow(g, "radish_seed", x + 1, y);
  assert.equal(g.stats.tilled, 2);
  assert.equal(g.stats.planted, 2);
  for (let night = 0; night < 3; night++) {
    sleep(g, false);
    soilAt(g, x, y).wet = true;
    if (g.weather === "sun") assert.equal(soilAt(g, x + 1, y).wet, false);
    soilAt(g, x + 1, y).wet = false;
  }
  assert.equal(intentAt(g, "", x, y), "harvest");
  assert.equal(soilAt(g, x + 1, y).crop?.grown, 1, "watered on the first day only");
  const picked = perform(g, "harvest", "", x, y);
  assert.ok(picked.ok);
  assert.ok(has(g.bag, "radish") >= 1);
  assert.equal(soilAt(g, x, y).crop, null);
  assert.equal(g.stats.harvested, 1);
});

test("a crop that bears again keeps its plant", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  sow(g, "strawberry_seed", x, y);
  nights(g, 6);
  assert.ok(perform(g, "harvest", "", x, y).ok);
  assert.equal(soilAt(g, x, y).crop?.id, "strawberry");
  assert.equal(intentAt(g, "", x, y), "walk");
  nights(g, 3);
  assert.equal(intentAt(g, "", x, y), "harvest");
});

test("seeds go in only in their season, and a new season takes what does not belong to it", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  g.bag.melon_seed = 1;
  assert.ok(perform(g, "till", "hoe", x, y).ok);
  const refused = perform(g, "plant", "melon_seed", x, y);
  assert.equal(refused.ok, false);
  assert.match(refused.msg ?? "", /summer/);
  assert.equal(has(g.bag, "melon_seed"), 1);
  sow(g, "potato_seed", x + 1, y);
  g.day = SEASON_DAYS - 1;
  const morning = sleep(g, false);
  assert.equal(seasonOf(g.day), 1);
  assert.equal(morning.newSeason, true);
  assert.equal(morning.withered, 1);
  assert.equal(soilAt(g, x + 1, y).crop, null);
  g.bag.corn_seed = 1;
  assert.ok(perform(g, "plant", "corn_seed", x + 1, y).ok);
  g.day = SEASON_DAYS * 2 - 1;
  assert.equal(sleep(g, false).withered, 0, "corn lasts into fall");
});

test("tools cost energy and stop when it is gone; food gives it back", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  assert.ok(perform(g, "till", "hoe", x, y).ok);
  assert.equal(g.energy, MAX_ENERGY - 2);
  assert.equal(eat(g, "radish_seed").ok, false);
  g.energy = 1;
  const tired = perform(g, "till", "hoe", x + 1, y);
  assert.equal(tired.ok, false);
  assert.equal(thingAt(g, x + 1, y), null);
  g.bag.potato = 1;
  assert.ok(eat(g, "potato").ok);
  assert.equal(g.energy, 13);
  assert.equal(has(g.bag, "potato"), 0);
  g.energy = MAX_ENERGY;
  g.bag.potato = 1;
  assert.equal(eat(g, "potato").ok, false, "not when full");
});

test("the can empties and fills at the pond", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  g.weather = "sun";
  assert.ok(perform(g, "till", "hoe", x, y).ok);
  g.water = 1;
  assert.ok(perform(g, "water", "can", x, y).ok);
  assert.equal(soilAt(g, x, y).wet, true);
  assert.ok(perform(g, "till", "hoe", x + 1, y).ok);
  assert.match(perform(g, "water", "can", x + 1, y).msg ?? "", /empty/);
  assert.ok(perform(g, "refill", "can", 8, 30).ok);
  assert.equal(g.water, CAN_SIZE);
  assert.equal(perform(g, "refill", "can", 8, 30).ok, false);
});

test("rain waters every tile and soil dug in it", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  sow(g, "radish_seed", x, y);
  let rained = 0;
  for (let night = 0; night < 40 && rained === 0; night++) {
    sleep(g, false);
    if (g.weather === "rain") rained++;
  }
  assert.equal(rained, 1, "it rains some time in forty days");
  assert.equal(soilAt(g, x, y).wet, true);
  assert.ok(perform(g, "till", "hoe", x + 2, y).ok);
  assert.equal(soilAt(g, x + 2, y).wet, true);
});

test("trees and rocks take several blows and give wood and stone; weeds give fibre", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  g.tiles[cellOf(x, y)] = { k: "tree", hp: TREE_HP, age: 9 };
  g.tiles[cellOf(x + 1, y)] = { k: "rock", hp: 2 };
  g.tiles[cellOf(x + 2, y)] = { k: "weed" };
  g.tiles[cellOf(x + 3, y)] = { k: "tree", hp: 1, age: 0 };
  for (let blow = 1; blow < TREE_HP; blow++) assert.equal(perform(g, "chop", "", x, y).gain, undefined);
  const felled = perform(g, "chop", "", x, y);
  assert.equal(felled.gain?.[0]?.[0], "wood");
  assert.ok(has(g.bag, "wood") >= 3);
  assert.equal(thingAt(g, x, y), null);
  perform(g, "mine", "", x + 1, y);
  assert.ok(perform(g, "mine", "", x + 1, y).ok);
  assert.ok(has(g.bag, "stone") >= 1);
  assert.ok(perform(g, "cut", "", x + 2, y).ok);
  assert.ok(has(g.bag, "fibre") >= 1);
  const wood = has(g.bag, "wood");
  assert.ok(perform(g, "chop", "", x + 3, y).ok);
  assert.equal(has(g.bag, "wood"), wood, "a sapling gives no wood");
  assert.equal(g.stats.chopped, 2);
  assert.equal(g.stats.mined, 1);
  assert.equal(g.energy, MAX_ENERGY - 2 * (TREE_HP + 2 + 1) - 1);
});

test("the bin pays overnight, and what is in it can be taken back before then", () => {
  const g = newGame(3);
  g.bag.radish = 5;
  assert.ok(toBin(g, "radish", 5).ok);
  assert.equal(toBin(g, "radish", 1).ok, false);
  assert.ok(fromBin(g, "radish", 2).ok);
  assert.equal(has(g.bag, "radish"), 2);
  const morning = sleep(g, false);
  assert.equal(morning.earned, 105);
  assert.deepEqual(morning.sold, [["radish", 3]]);
  assert.equal(g.coins, 305);
  assert.deepEqual(g.bin, {});
  assert.equal(g.stats.shipped.radish, 3);
  assert.equal(g.stats.earned, 105);
});

test("the shop keeps hours, sells the season's seeds and buys anything", () => {
  const g = newGame(3);
  assert.equal(buy(g, "radish_seed", 1).ok, false, "shut at six in the morning");
  g.minutes = 10 * 60;
  const stock = shopStock(g).map((offer) => offer.id);
  assert.ok(stock.includes("radish_seed") && stock.includes("sprinkler") && stock.includes("bigcan"));
  assert.ok(!stock.includes("melon_seed"));
  assert.ok(buy(g, "potato_seed", 2).ok);
  assert.equal(g.coins, 140);
  assert.equal(has(g.bag, "potato_seed"), 5);
  assert.equal(buy(g, "sprinkler", 1).ok, false, "not enough coins");
  assert.equal(buy(g, "melon_seed", 1).ok, false, "out of season");
  g.bag.wood = 10;
  assert.ok(sell(g, "wood", 10).ok);
  assert.equal(g.coins, 180);
  assert.equal(sell(g, "wood", 1).ok, false);
  g.coins = 600;
  assert.ok(buy(g, "bigcan", 3).ok);
  assert.equal(g.coins, 0);
  assert.equal(g.canSize, BIG_CAN_SIZE);
  assert.equal(g.water, BIG_CAN_SIZE);
  assert.ok(!shopStock(g).some((offer) => offer.id === "bigcan"));
  for (const offer of shopStock(g)) assert.ok(isItem(offer.id));
});

test("a sprinkler is made at the bench, set down, and waters the tiles round it each morning", () => {
  const g = newGame(3);
  const [x, y] = field(g);
  const recipe = RECIPES[0];
  assert.ok(recipe);
  assert.equal(make(g, "sprinkler").ok, false);
  g.bag.stone = 8;
  g.bag.wood = 4;
  assert.ok(make(g, "sprinkler").ok);
  assert.equal(has(g.bag, "stone"), 0);
  assert.ok(perform(g, "till", "hoe", x, y).ok);
  assert.ok(perform(g, "till", "hoe", x + 2, y + 2).ok);
  assert.ok(perform(g, "till", "hoe", x + 3, y + 1).ok);
  assert.ok(perform(g, "place", "sprinkler", x + 1, y + 1).ok);
  assert.equal(has(g.bag, "sprinkler"), 0);
  assert.equal(walkable(g, x + 1, y + 1), false);
  g.bag.radish_seed = 3;
  for (const [sx, sy] of [[x, y], [x + 2, y + 2], [x + 3, y + 1]] as const) assert.ok(perform(g, "plant", "radish_seed", sx, sy).ok);
  do sleep(g, false);
  while (g.weather === "rain");
  assert.equal(soilAt(g, x, y).wet, true);
  assert.equal(soilAt(g, x + 2, y + 2).wet, true);
  assert.equal(soilAt(g, x + 3, y + 1).wet, false, "two tiles away");
  assert.equal(intentAt(g, "hoe", x + 1, y + 1), "none");
  assert.ok(perform(g, "lift", "", x + 1, y + 1).ok);
  assert.equal(has(g.bag, "sprinkler"), 1);
  assert.equal(thingAt(g, x + 1, y + 1), null);
});

test("a villager warms to talk once a day and to a present once a day, and gives one at each heart", () => {
  const g = newGame(3);
  const tobin = g.friends.tobin;
  assert.ok(tobin);
  assert.ok(talk(g, "tobin").line.length > 0);
  assert.equal(tobin.points, 12);
  talk(g, "tobin");
  assert.equal(tobin.points, 12);
  g.bag.pumpkin = 2;
  const loved = give(g, "tobin", "pumpkin");
  assert.equal(loved.taste, "love");
  assert.equal(tobin.points, 72);
  assert.equal(give(g, "tobin", "pumpkin").ok, false, "one a day");
  assert.equal(has(g.bag, "pumpkin"), 1);
  sleep(g, false);
  g.bag.fibre = 1;
  assert.equal(give(g, "tobin", "fibre").taste, "dislike");
  assert.equal(tobin.points, 52);
  assert.equal(give(g, "tobin", "nothing").ok, false);
  tobin.points = 100;
  assert.equal(heartsOf(tobin.points), 1);
  const wood = has(g.bag, "wood");
  assert.deepEqual(talk(g, "tobin").gift, ["wood", 15]);
  assert.equal(has(g.bag, "wood"), wood + 15);
  assert.equal(talk(g, "tobin").gift, null);
  const ilse = g.friends.ilse;
  assert.ok(ilse);
  ilse.points = 500;
  ilse.talked = true;
  const gift = talk(g, "ilse").gift;
  assert.ok(gift && gift[0].endsWith("_seed") && isItem(gift[0]));
  ilse.points = 9999;
  talk(g, "ilse");
  assert.equal(heartsOf(ilse.points), 5);
});

test("villagers keep hours, and keep to the porch in the rain", () => {
  for (const npc of NPCS) {
    assert.equal(npcSpot(npc, WAKE, "sun"), null);
    assert.equal(npcSpot(npc, npc.until, "sun"), null);
    const first = npc.plan[0];
    assert.ok(first);
    assert.deepEqual(npcSpot(npc, first[0], "sun"), [first[1], first[2]]);
    const last = npc.plan[npc.plan.length - 1];
    assert.ok(last);
    assert.deepEqual(npcSpot(npc, npc.until - 1, "sun"), [last[1], last[2]]);
    assert.deepEqual(npcSpot(npc, 12 * 60, "rain"), npc.porch);
  }
});

test("a goal pays once when it is reached", () => {
  const g = newGame(3);
  assert.deepEqual(claimGoals(g), []);
  const [x, y] = field(g);
  perform(g, "till", "hoe", x, y);
  const fresh = claimGoals(g);
  assert.deepEqual(fresh.map((goal) => goal.id), ["till"]);
  assert.equal(g.coins, 220);
  assert.deepEqual(claimGoals(g), []);
  assert.equal(g.coins, 220);
  assert.equal(new Set(GOALS.map((goal) => goal.id)).size, GOALS.length);
});

test("the day ends at two at night, and a farmer who drops wakes tired", () => {
  const g = newGame(3);
  assert.equal(advance(g, 60), false);
  assert.equal(clockText(g.minutes), "7:00 am");
  assert.equal(clockText(13 * 60 + 47), "1:40 pm");
  assert.equal(clockText(24 * 60 + 5), "12:00 am");
  assert.equal(advance(g, 30 * 60), true);
  assert.equal(g.minutes, LATE);
  g.px = 20;
  g.py = 8;
  const morning = sleep(g, true);
  assert.equal(morning.passedOut, true);
  assert.equal(g.energy, MAX_ENERGY / 2);
  assert.equal(g.minutes, WAKE);
  assert.deepEqual([g.px, g.py], [...HOME]);
  assert.equal(g.day, 1);
});

test("a year of nights keeps the farm in order", () => {
  const g = newGame(11);
  for (let night = 0; night < SEASON_DAYS * 4; night++) {
    sleep(g, false);
    let forage = 0;
    for (const [key, thing] of Object.entries(g.tiles)) {
      const ground = WORLD.ground[Number(key)];
      assert.ok(ground === GRASS || (ground === STONE && thing.k === "rock"));
      if (thing.k === "forage") forage++;
    }
    assert.ok(forage <= 8);
    assert.ok(QUARRY_CELLS.filter((c) => g.tiles[c]).length <= 22, "the quarry does not fill up");
    assert.ok(findPath(g, HOME[0], HOME[1], [cellOf(37, 36)]), "the quarry can still be reached");
    assert.ok(findPath(g, HOME[0], HOME[1], [cellOf(37, 7)]), "the shop can still be reached");
  }
  assert.equal(dateText(g.day), "Spring 1");
  assert.ok(claimGoals(g).some((goal) => goal.id === "year"));
});

test("every crop can ripen within a season it grows in, and pays for its seed", () => {
  for (const crop of CROP_LIST) {
    assert.ok(crop.days < SEASON_DAYS * crop.seasons.length, crop.name);
    assert.ok(crop.sell > crop.seed || crop.regrow > 0, crop.name);
    assert.ok(isItem(crop.id) && isItem(`${crop.id}_seed`));
  }
  for (const npc of NPCS) {
    for (const id of [...npc.loves, ...npc.likes, ...npc.dislikes]) assert.ok(isItem(id), `${npc.name}: ${id}`);
    for (const [id] of npc.rewards) assert.ok(id === "@seeds" || isItem(id), `${npc.name}: ${id}`);
    assert.equal(npc.rewards.length, 5);
  }
});

test("a saved game comes back as it was, and anything else is turned away", () => {
  const g = newGame(5);
  const [x, y] = field(g);
  sow(g, "radish_seed", x, y);
  g.bag.stone = 8;
  g.bag.wood = 4;
  make(g, "sprinkler");
  perform(g, "place", "sprinkler", x + 2, y);
  toBin(g, "radish_seed", 2);
  talk(g, "bram");
  claimGoals(g);
  sleep(g, false);
  advance(g, 95);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(g))), g);
  assert.equal(restore(null), null);
  assert.equal(restore("farm"), null);
  assert.equal(restore({ ...g, v: 2 }), null);
  assert.equal(restore({ ...g, px: W + 3 }), null);
  assert.equal(restore({ ...g, tiles: { [cellOf(0, 0)]: { k: "weed" } } }), null);
  assert.equal(restore({ ...g, tiles: { [cellOf(x, y)]: { k: "dragon" } } }), null);
  const odd = restore({ ...g, bag: { radish: 2, sword: 9 }, px: 4, py: 4 });
  assert.deepEqual(odd?.bag, { radish: 2 });
  assert.deepEqual([odd?.px, odd?.py], [...HOME], "saved inside the house, the farmer starts at the door");
  assert.ok(H > 0);
});

/** A farm with both sheds mended, coins to spend and the shop open. */
function stockFarm(seed = 3): Game {
  const g = newGame(seed);
  g.bag.wood = 90;
  g.bag.stone = 40;
  assert.ok(make(g, "coop").ok);
  assert.ok(make(g, "barn").ok);
  g.coins = 5000;
  g.minutes = 10 * 60;
  return g;
}
function eggsLying(g: Game): number {
  return YARD_CELLS.filter((c) => g.tiles[c]?.k === "forage").length;
}

test("the sheds stand in the yard, can be reached, and are mended at the workbench", () => {
  const g = newGame(3);
  assert.equal(intentAt(g, "", 16, 4), "coop");
  assert.equal(intentAt(g, "hoe", 22, 5), "barn");
  assert.deepEqual(standCells(g, "coop", 16, 4), [cellOf(16, 6)]);
  assert.ok(findPath(g, HOME[0], HOME[1], standCells(g, "barn", 22, 4)));
  assert.ok(YARD_CELLS.length > 30);
  for (const c of YARD_CELLS) assert.ok(walkable(g, xOf(c), yOf(c)) && WORLD.farm[c] === 0);
  g.minutes = 10 * 60;
  g.coins = 5000;
  assert.ok(!shopStock(g).some((offer) => offer.id === "hen" || offer.id === "cow"));
  assert.equal(buy(g, "hen", 1).ok, false, "nowhere to keep her");
  assert.equal(make(g, "coop").ok, false, "no wood");
  g.bag.wood = 30;
  g.bag.stone = 10;
  assert.ok(make(g, "coop").ok);
  assert.equal(g.sheds.hen.built, true);
  assert.equal(has(g.bag, "wood"), 0);
  assert.equal(has(g.bag, "coop"), 0, "a shed is not carried");
  assert.ok(!recipesFor(g).some((recipe) => recipe.makes === "coop"));
  assert.equal(make(g, "coop").ok, false, "mended once");
  assert.ok(shopStock(g).some((offer) => offer.id === "hen"));
  assert.ok(!shopStock(g).some((offer) => offer.id === "cow"));
});

test("animals are bought one at a time until the shed is full", () => {
  const g = stockFarm();
  assert.ok(buy(g, "hen", 3).ok);
  assert.equal(g.animals.length, 1, "one at a time");
  assert.equal(g.coins, 5000 - BREEDS.hen.price);
  assert.equal(has(g.bag, "hen"), 0);
  for (let n = 1; n < BREEDS.hen.room; n++) assert.ok(buy(g, "hen", 1).ok);
  assert.equal(buy(g, "hen", 1).ok, false, "no more room");
  assert.ok(buy(g, "cow", 1).ok);
  assert.equal(animalsOf(g, "hen").length, BREEDS.hen.room);
  assert.equal(animalsOf(g, "cow").length, 1);
  assert.equal(new Set(g.animals.map((animal) => animal.name)).size, g.animals.length, "each has its own name");
  assert.equal(new Set(g.animals.map((animal) => animal.id)).size, g.animals.length);
});

test("a hen that ate lays an egg in the yard; a hungry one does not, and likes the farmer less", () => {
  const g = stockFarm();
  buy(g, "hen", 1);
  buy(g, "hen", 1);
  const [first, second] = g.animals;
  assert.ok(first && second);
  assert.equal(addHay(g, "hen", 1).ok, false, "no hay in the bag");
  assert.ok(buy(g, "hay", 5).ok);
  assert.ok(addHay(g, "hen", 1).ok);
  assert.equal(has(g.bag, "hay"), 4);
  const morning = sleep(g, false);
  assert.equal(morning.eggs, 1);
  assert.equal(morning.hungry, 1);
  assert.equal(g.sheds.hen.hay, 0);
  assert.equal(first.fed, true);
  assert.equal(second.fed, false);
  assert.equal(first.love, 11);
  assert.equal(second.love, 2);
  assert.equal(eggsLying(g), 1);
  const cell = YARD_CELLS.find((c) => g.tiles[c]?.k === "forage");
  assert.ok(cell !== undefined);
  assert.equal(intentAt(g, "hoe", xOf(cell), yOf(cell)), "gather");
  const got = perform(g, "gather", "", xOf(cell), yOf(cell));
  assert.deepEqual(got.gain, [["egg", 1]]);
  assert.equal(g.stats.eggs, 1);
  assert.ok(claimGoals(g).some((goal) => goal.id === "eggs"));
});

test("eggs wait in the yard to be gathered, and the hens stop laying when it is full of them", () => {
  const g = stockFarm();
  for (let n = 0; n < 4; n++) buy(g, "hen", 1);
  g.bag.hay = 200;
  addHay(g, "hen", 200);
  sleep(g, false);
  assert.equal(eggsLying(g), 4);
  for (let night = 0; night < 10; night++) sleep(g, false);
  assert.equal(eggsLying(g), 8);
  assert.equal(g.sheds.hen.hay, 200 - 4 * 11);
});

test("a cow that ate gives milk once that day; a stroke a day makes any animal fonder", () => {
  const g = stockFarm();
  buy(g, "cow", 1);
  const cow = g.animals[0];
  assert.ok(cow);
  assert.match(milk(g, cow.id).msg ?? "", /hungry/);
  g.bag.hay = 3;
  assert.ok(addHay(g, "cow", 3).ok);
  assert.equal(addHay(g, "cow", 1).ok, false);
  sleep(g, false);
  assert.equal(cow.ready, true);
  const got = milk(g, cow.id);
  assert.deepEqual(got.gain, [["milk", 1]]);
  assert.equal(has(g.bag, "milk"), 1);
  assert.match(milk(g, cow.id).msg ?? "", /milked today/);
  assert.equal(g.stats.milked, 1);
  const before = cow.love;
  assert.ok(pet(g, cow.id).ok);
  assert.equal(cow.love, before + 8);
  assert.equal(pet(g, cow.id).ok, false, "once a day");
  assert.equal(pet(g, 99).ok, false);
  sleep(g, false);
  assert.ok(pet(g, cow.id).ok);
  assert.equal(animalHearts(cow), Math.floor(cow.love / 20));
  cow.love = 100;
  let doubles = 0;
  for (let day = 0; day < 40; day++) {
    cow.ready = true;
    if (milk(g, cow.id).gain?.[0]?.[1] === 2) doubles++;
  }
  assert.ok(doubles > 5 && doubles < 35, "a fond cow gives double about half the time");
  assert.ok(claimGoals(g).some((goal) => goal.id === "milk"));
});

test("the animals are out by day and in at night and in the rain", () => {
  const g = newGame(3);
  assert.equal(animalsOut(g), false, "not at six");
  g.minutes = 12 * 60;
  assert.equal(animalsOut(g), true);
  g.weather = "rain";
  assert.equal(animalsOut(g), false);
  g.weather = "sun";
  g.minutes = 19 * 60;
  assert.equal(animalsOut(g), false);
});

test("hay is made from fibre, two at a time", () => {
  const g = newGame(3);
  g.bag.fibre = 3;
  assert.deepEqual(make(g, "hay").gain, [["hay", 2]]);
  assert.equal(has(g.bag, "hay"), 2);
  assert.equal(has(g.bag, "fibre"), 0);
});

test("a farm with animals is saved and comes back; one saved before there were animals gets empty sheds", () => {
  const g = stockFarm();
  buy(g, "hen", 1);
  buy(g, "cow", 1);
  g.bag.hay = 6;
  addHay(g, "hen", 3);
  addHay(g, "cow", 3);
  sleep(g, false);
  pet(g, 1);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(g))), g);
  const old = JSON.parse(JSON.stringify(newGame(4))) as Record<string, unknown>;
  delete old.animals;
  delete old.sheds;
  const stats = old.stats as Record<string, unknown>;
  delete stats.eggs;
  delete stats.milked;
  assert.deepEqual(restore(old), newGame(4));
  const odd = restore({ ...JSON.parse(JSON.stringify(g)), animals: [{ kind: "dragon", name: "Smoke" }, { kind: "hen", name: "Pip", love: 999 }, 7] });
  assert.equal(odd?.animals.length, 1);
  assert.equal(odd?.animals[0]?.love, 100);
  const stray = restore({ ...JSON.parse(JSON.stringify(newGame(4))), animals: [{ kind: "hen", name: "Pip", love: 5 }] });
  assert.equal(stray?.animals.length, 0, "no hen without a hen house");
});

/** The middle of the pond, and a farmer on its bank with a full day ahead. */
const POND: readonly [number, number] = [7, 30];
function atPond(seed = 5): Game {
  const g = newGame(seed);
  const [bank] = standCells(g, "fish", POND[0], POND[1]);
  assert.ok(bank !== undefined, "the pond has a bank to stand on");
  g.px = xOf(bank);
  g.py = yOf(bank);
  g.minutes = 10 * 60;
  return g;
}

test("with the rod, water is for fishing: a cast costs energy and says what is coming", () => {
  const g = atPond();
  assert.equal(intentAt(g, "rod", POND[0], POND[1]), "fish");
  assert.equal(intentAt(g, "can", POND[0], POND[1]), "refill");
  assert.equal(intentAt(g, "", POND[0], POND[1]), "none");
  assert.equal(intentAt(g, "rod", 16, 12), "walk", "the rod does nothing on land");
  assert.ok(standCells(g, "fish", POND[0], POND[1]).length > 8, "anywhere on the bank will do");
  const about = fishNow(g).map((fish) => fish.id);
  for (let i = 0; i < 20; i++) {
    const before = g.energy;
    const cast = perform(g, "fish", "rod", POND[0], POND[1]);
    assert.equal(cast.ok, true);
    assert.equal(g.energy, before - (ENERGY_COST.fish ?? 0));
    const bite = cast.bite;
    assert.ok(bite, "a cast always ends in a bite");
    assert.ok(about.includes(bite.fish), `${bite.fish} bites at this hour`);
    assert.ok(bite.wait >= 2 && bite.wait <= 8, "the wait is a few seconds");
    for (const at of bite.nibbles) assert.ok(at > 0.5 && at < bite.wait - 0.5, "a nibble comes well before the bite");
    assert.ok(bite.window >= 0.5, "there is time to pull");
  }
  assert.equal(has(g.bag, "minnow"), 0, "a cast alone catches nothing");
  g.energy = 2;
  assert.equal(perform(g, "fish", "rod", POND[0], POND[1]).ok, false, "too tired to cast");
});

test("which fish bite depends on the season, the weather and the hour", () => {
  const g = newGame(1);
  const ids = (): string[] => fishNow(g).map((fish) => fish.id);
  g.minutes = 15 * 60;
  assert.deepEqual(ids(), ["minnow", "perch"], "a spring afternoon");
  g.minutes = 7 * 60;
  assert.deepEqual(ids(), ["minnow", "perch", "trout", "tench"], "a clear spring morning");
  g.weather = "rain";
  assert.deepEqual(ids(), ["minnow", "perch", "trout", "catfish"], "rain brings the catfish and hides the tench");
  g.weather = "sun";
  g.day = SEASON_DAYS;
  g.minutes = 21 * 60;
  assert.deepEqual(ids(), ["minnow", "perch", "carp", "eel"], "a summer night");
  g.day = SEASON_DAYS * 3;
  g.minutes = 12 * 60;
  assert.deepEqual(ids(), ["minnow", "char", "pike"], "winter");
  // every fish can be caught at some time, and something bites at every time
  const seen = new Set<string>();
  for (let season = 0; season < 4; season++) {
    for (const weather of ["sun", "rain"] as const) {
      for (let minutes = WAKE; minutes < LATE; minutes += 30) {
        g.day = season * SEASON_DAYS;
        g.weather = weather;
        g.minutes = minutes;
        assert.ok(fishNow(g).length >= 2, "never just the minnow");
        for (const fish of fishNow(g)) seen.add(fish.id);
      }
    }
  }
  assert.equal(seen.size, FISH_LIST.length);
});

test("over many casts the common fish come more often than the rare", () => {
  const g = atPond(11);
  g.minutes = 7 * 60;
  const count: Record<string, number> = {};
  for (let i = 0; i < 600; i++) {
    g.energy = MAX_ENERGY;
    const fish = perform(g, "fish", "rod", POND[0], POND[1]).bite?.fish ?? "";
    count[fish] = (count[fish] ?? 0) + 1;
  }
  assert.ok((count.minnow ?? 0) > (count.trout ?? 0), "minnows outnumber trout");
  assert.ok((count.trout ?? 0) > (count.tench ?? 0), "trout outnumber golden tench");
  assert.ok((count.tench ?? 0) > 0, "but a golden tench does turn up");
});

test("a landed fish goes into the bag and the record", () => {
  const g = newGame(2);
  const first = catchFish(g, "perch");
  assert.equal(first.ok, true);
  assert.equal(first.first, true);
  assert.deepEqual(first.gain, [["perch", 1]]);
  assert.equal(catchFish(g, "perch").first, false);
  catchFish(g, "minnow");
  assert.equal(has(g.bag, "perch"), 2);
  assert.equal(g.stats.fish, 3);
  assert.deepEqual(g.stats.caught, { perch: 2, minnow: 1 });
  assert.equal(catchFish(g, "radish").ok, false, "a radish is not a fish");
  assert.equal(eat(g, "perch").ok, false, "a fish is cooked before it is eaten");
  assert.deepEqual(claimGoals(g).map((goal) => goal.id), ["fish"]);
  for (const id of ["carp", "trout", "pike", "eel"]) catchFish(g, id);
  assert.deepEqual(claimGoals(g).map((goal) => goal.id), ["angler"]);
});

test("the kitchen turns what is carried into a meal", () => {
  const g = newGame(2);
  const dish = (id: string) => DISHES.find((d) => d.id === id)!;
  assert.equal(canCook(g, dish("omelette")), false);
  assert.equal(cook(g, "omelette").ok, false);
  Object.assign(g.bag, { egg: 3, milk: 1 });
  assert.deepEqual(cook(g, "omelette").gain, [["omelette", 1]]);
  assert.equal(has(g.bag, "egg"), 1);
  assert.equal(has(g.bag, "milk"), 0);
  assert.equal(has(g.bag, "omelette"), 1);
  assert.equal(cook(g, "omelette").ok, false, "nothing left to make another");
  assert.equal(cook(g, "soup of stones").ok, false);
  g.energy = 20;
  assert.equal(eat(g, "omelette").ok, true);
  assert.equal(g.energy, 20 + dish("omelette").energy);
  assert.equal(g.stats.cooked, 1);
  assert.deepEqual(claimGoals(g).map((goal) => goal.id), ["cook"]);
});

test("a dish that takes any fish takes the cheapest carried", () => {
  const g = newGame(2);
  Object.assign(g.bag, { pike: 1, minnow: 1, perch: 1, potato: 1, wild_onion: 1 });
  assert.equal(cook(g, "grilled_fish").ok, true);
  assert.equal(has(g.bag, "minnow"), 0);
  assert.equal(cook(g, "fish_stew").ok, true);
  assert.equal(has(g.bag, "perch"), 0);
  assert.equal(has(g.bag, "pike"), 1, "the pike is kept for last");
  assert.equal(cook(g, "fish_stew").ok, false, "no potato left");
  assert.equal(cook(g, "grilled_fish").ok, true);
  assert.equal(has(g.bag, "pike"), 0);
  assert.equal(cook(g, "grilled_fish").ok, false, "no fish left");
});

test("every dish is made of real things, feeds better than they do, and sells for more than they would", () => {
  const cheapest = Math.min(...FISH_LIST.map((fish) => fish.sell));
  for (const dish of DISHES) {
    assert.equal(itemOf(dish.id).kind, "meal");
    let worth = (dish.anyFish ?? 0) * cheapest;
    let energy = 0;
    for (const [id, n] of Object.entries(dish.needs)) {
      assert.ok(isItem(id), `${dish.name}: ${id}`);
      worth += itemOf(id).sell * n;
      energy += itemOf(id).energy * n;
    }
    assert.ok(Object.keys(dish.needs).length + (dish.anyFish ?? 0) > 0, `${dish.name} takes something`);
    assert.ok(dish.sell > worth, `${dish.name} sells for ${dish.sell}, its makings for ${worth}`);
    assert.ok(dish.energy > energy, `${dish.name} gives ${dish.energy}, its makings ${energy}`);
  }
  for (const fish of FISH_LIST) assert.equal(itemOf(fish.id).kind, "fish");
});

test("fish and meals are saved, and a farm saved before there were any has none", () => {
  const g = newGame(6);
  catchFish(g, "trout");
  catchFish(g, "minnow");
  cook(g, "grilled_fish");
  toBin(g, "trout", 1);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(g))), g);
  const old = JSON.parse(JSON.stringify(newGame(4))) as Record<string, unknown>;
  const stats = old.stats as Record<string, unknown>;
  delete stats.fish;
  delete stats.cooked;
  delete stats.caught;
  assert.deepEqual(restore(old), newGame(4));
  const odd = restore({ ...JSON.parse(JSON.stringify(g)), stats: { ...g.stats, caught: { trout: 2, kraken: 5, perch: -1 } } });
  assert.deepEqual(odd?.stats.caught, { trout: 2 });
});

test("a backup is the whole farm as text, and comes back the same", () => {
  const g = stockFarm();
  buy(g, "hen", 1);
  catchFish(g, "trout");
  g.bag.egg = 2;
  g.bag.milk = 1;
  cook(g, "omelette");
  sleep(g, false);
  const text = packBackup(g, "2026-12-04T21:30:00.000Z");
  assert.ok(text.startsWith(BACKUP_MARK));
  assert.match(text.slice(BACKUP_MARK.length), /^[A-Za-z0-9+/=]+$/, "nothing in it that a notes app would change");
  const back = readBackup(text);
  assert.deepEqual(back?.game, g);
  assert.equal(back?.saved, "2026-12-04T21:30:00.000Z");
  // pasted from a message: broken into lines, with space round it
  const broken = `\n  ${text.replace(/(.{60})/g, "$1\n")}  \n`;
  assert.deepEqual(readBackup(broken)?.game, g);
  // the saved game as the browser keeps it will do too
  assert.deepEqual(readBackup(JSON.stringify(g)), { game: g, saved: null });
});

test("what is not a backup is refused, and what is in one is checked", () => {
  const g = newGame(8);
  assert.equal(readBackup(""), null);
  assert.equal(readBackup("hello"), null);
  assert.equal(readBackup(BACKUP_MARK), null);
  assert.equal(readBackup(`${BACKUP_MARK}not base64 at all!`), null);
  assert.equal(readBackup(BACKUP_MARK + btoa("{}")), null);
  assert.equal(readBackup(BACKUP_MARK + btoa(JSON.stringify({ saved: "x", game: { v: 2 } }))), null);
  assert.equal(readBackup(packBackup(g, "now").slice(0, -30)), null, "a backup cut short");
  // a backup that was meddled with is put right the way a saved game is
  const rich = readBackup(BACKUP_MARK + btoa(JSON.stringify({ saved: 7, game: { ...g, energy: 5000, bag: { radish: 3, crown: 1 } } })));
  assert.equal(rich?.game.energy, MAX_ENERGY);
  assert.deepEqual(rich?.game.bag, { radish: 3 });
  assert.equal(rich?.saved, null);
});

/** The cells of the quarry that hold a rock. */
function quarryRocks(g: Game): number[] {
  return QUARRY_CELLS.filter((c) => g.tiles[c]?.k === "rock");
}
/** Swings the pick at a rock until it breaks, and says what it gave. */
function breakRock(g: Game, c: number): Record<string, number> {
  const got: Record<string, number> = {};
  for (let swings = 0; g.tiles[c] && swings < 9; swings++) {
    g.energy = MAX_ENERGY;
    const result = perform(g, "mine", "", xOf(c), yOf(c));
    assert.ok(result.ok);
    for (const [id, n] of result.gain ?? []) got[id] = (got[id] ?? 0) + n;
  }
  assert.equal(g.tiles[c], undefined, "a rock breaks in the end");
  return got;
}

test("a lane runs south through the meadow to an old quarry, where rock lies and nothing can be dug", () => {
  assert.ok(QUARRY_CELLS.length > 90);
  for (let y = 9; y <= 35; y++) assert.equal(WORLD.ground[cellOf(37, y)], PATH, `the lane at row ${y}`);
  for (const seed of [1, 2, 3, 99]) {
    const g = newGame(seed);
    const rocks = quarryRocks(g);
    assert.ok(rocks.length >= 12 && rocks.length <= 18, `${rocks.length} rocks`);
    assert.ok(findPath(g, HOME[0], HOME[1], [cellOf(37, 36)]), "the way in is open");
    assert.equal(g.tiles[cellOf(37, 36)], undefined);
    assert.equal(g.tiles[cellOf(38, 37)], undefined);
    const bare = QUARRY_CELLS.find((c) => !g.tiles[c]) ?? 0;
    assert.equal(intentAt(g, "hoe", xOf(bare), yOf(bare)), "walk");
    assert.equal(intentAt(g, "sprinkler", xOf(bare), yOf(bare)), "walk");
    assert.equal(intentAt(g, "", xOf(rocks[0] ?? 0), yOf(rocks[0] ?? 0)), "mine");
  }
  for (const ore of ORES) assert.equal(itemOf(ore).kind, "material");
});

test("a quarry rock gives more stone than a field stone, or ore, or quartz, and more rock comes down each night", () => {
  const g = newGame(3);
  const c = QUARRY_CELLS.find((cell) => !g.tiles[cell]) ?? 0;
  g.tiles[c] = { k: "rock", hp: 2 };
  const plain = breakRock(g, c);
  assert.ok((plain.stone ?? 0) >= 2 && (plain.stone ?? 0) <= 4);
  assert.equal(g.stats.quarried, 1);
  g.tiles[c] = { k: "rock", hp: 3, ore: "copper" };
  const copper = breakRock(g, c);
  assert.ok((copper.copper ?? 0) >= 1 && (copper.copper ?? 0) <= 2);
  assert.equal(copper.stone, 1);
  g.tiles[c] = { k: "rock", hp: 5, ore: "quartz" };
  assert.deepEqual(breakRock(g, c), { quartz: 1 });
  assert.equal(g.stats.quarried, 3);
  assert.equal(g.stats.mined, 3);
  // a stone in the field is still a field stone
  const [x, y] = field(g);
  g.tiles[cellOf(x, y)] = { k: "rock", hp: 2 };
  const stone = breakRock(g, cellOf(x, y));
  assert.ok((stone.stone ?? 0) >= 1 && (stone.stone ?? 0) <= 3);
  assert.equal(g.stats.quarried, 3);
  assert.equal(g.stats.mined, 4);
  assert.equal(claimGoals(g).some((goal) => goal.id === "quarry"), false);
  g.stats.quarried = 10;
  assert.ok(claimGoals(g).some((goal) => goal.id === "quarry"));

  for (const cell of quarryRocks(g)) delete g.tiles[cell];
  const kinds = new Set<string>();
  let before = 0;
  for (let night = 0; night < 30; night++) {
    sleep(g, false);
    const rocks = quarryRocks(g);
    assert.ok(rocks.length <= 22);
    if (before < 22) assert.ok(rocks.length > before, "more rock each night until it is full");
    before = rocks.length;
    for (const cell of rocks) {
      const thing = g.tiles[cell];
      if (thing?.k === "rock") kinds.add(thing.ore ?? "stone");
    }
    if (night % 6 === 5) {
      for (const cell of rocks) delete g.tiles[cell];
      before = 0;
    }
  }
  assert.ok(kinds.has("stone") && kinds.has("copper") && kinds.has("iron"), [...kinds].join(" "));
});

test("the quarry and the pet leave the run of luck alone: the same farm has the same weather with them", () => {
  const plain = newGame(21);
  const busy = newGame(21);
  adoptPet(busy, "dog", "Moss");
  if (busy.pet) busy.pet.love = 100;
  for (const cell of quarryRocks(busy)) delete busy.tiles[cell];
  for (let night = 0; night < 40; night++) {
    assert.equal(sleep(plain, false).weather, sleep(busy, false).weather, `night ${night}`);
    assert.equal(plain.rng, busy.rng);
  }
});

test("the carpenter builds on to the farmhouse overnight: a kitchen that cooks more, then an upstairs to sleep better in", () => {
  const g = newGame(2);
  assert.equal(g.house, 0);
  assert.equal(maxEnergy(g), MAX_ENERGY);
  const kitchen = nextPlan(g);
  assert.equal(kitchen, HOUSE_PLANS[0]);
  assert.ok(kitchen);
  assert.equal(canBuild(g, kitchen), false);
  assert.equal(orderHouse(g).ok, false);
  const plain = dishesFor(g).length;
  assert.ok(plain < DISHES.length);
  g.bag.blackberry = 2;
  g.bag.milk = 1;
  assert.equal(cook(g, "blackberry_fool").ok, false, "a dish for the range wants the kitchen");
  assert.equal(has(g.bag, "milk"), 1);

  g.coins = kitchen.coins + 10;
  Object.assign(g.bag, kitchen.needs);
  assert.ok(canBuild(g, kitchen));
  assert.ok(orderHouse(g).ok);
  assert.equal(g.coins, 10);
  for (const id of Object.keys(kitchen.needs)) assert.equal(has(g.bag, id), 0);
  assert.equal(g.house, 0, "it is not built until the night is over");
  assert.equal(g.building, true);
  assert.equal(orderHouse(g).ok, false, "one thing at a time");
  assert.deepEqual(restore(JSON.parse(JSON.stringify(g))), g);
  const morning = sleep(g, false);
  assert.equal(morning.built, 1);
  assert.equal(g.house, 1);
  assert.equal(g.building, false);
  assert.equal(dishesFor(g).length, DISHES.length);
  assert.ok(cook(g, "blackberry_fool").ok);
  assert.ok(claimGoals(g).some((goal) => goal.id === "kitchen"));
  assert.equal(sleep(g, false).built, 0);
  assert.equal(maxEnergy(g), MAX_ENERGY, "the kitchen does not change the bed");

  const upstairs = nextPlan(g);
  assert.equal(upstairs, HOUSE_PLANS[1]);
  assert.ok(upstairs);
  g.coins = upstairs.coins;
  Object.assign(g.bag, upstairs.needs);
  assert.ok(orderHouse(g).ok);
  assert.equal(sleep(g, false).built, 2);
  assert.equal(maxEnergy(g), BIG_ENERGY);
  assert.equal(g.energy, BIG_ENERGY);
  assert.ok(claimGoals(g).some((goal) => goal.id === "upstairs"));
  assert.equal(nextPlan(g), null);
  assert.equal(orderHouse(g).ok, false);
  g.energy = BIG_ENERGY - 5;
  g.bag.radish = 1;
  assert.ok(eat(g, "radish").ok);
  assert.equal(g.energy, BIG_ENERGY);
  advance(g, LATE);
  sleep(g, true);
  assert.equal(g.energy, BIG_ENERGY / 2);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(g))), g);
  assert.equal(restore({ ...JSON.parse(JSON.stringify(g)), house: 9, building: true })?.house, HOUSE_PLANS.length);
  assert.equal(restore({ ...JSON.parse(JSON.stringify(g)), house: 9, building: true })?.building, false);
  for (const plan of HOUSE_PLANS) for (const id of Object.keys(plan.needs)) assert.ok(isItem(id), id);
});

test("a puppy or a kitten comes to stay, grows fond with a fuss a day, and brings things in the morning", () => {
  const g = newGame(8);
  assert.equal(petDue(g), false, "not on the first morning");
  for (let day = 0; day < PET_DAY; day++) sleep(g, false);
  assert.equal(petDue(g), true);
  assert.equal(strokePet(g).ok, false);
  assert.equal(adoptPet(g, "dog", "Rex").ok, false, "a name from the list");
  assert.ok(adoptPet(g, "dog", PET_NAMES.dog[0] ?? "").ok);
  assert.equal(petDue(g), false);
  assert.equal(adoptPet(g, "cat", PET_NAMES.cat[0] ?? "").ok, false, "one is company enough");
  const dog = g.pet;
  assert.ok(dog);
  assert.equal(dog.kind, "dog");
  const fond = dog.love;
  assert.ok(strokePet(g).ok);
  assert.ok(dog.love > fond);
  assert.equal(strokePet(g).ok, false, "one fuss a day counts");
  assert.deepEqual(restore(JSON.parse(JSON.stringify(g))), g);
  sleep(g, false);
  assert.equal(dog.petted, false);
  assert.ok(strokePet(g).ok);
  assert.equal(claimGoals(g).some((goal) => goal.id === "pet"), false);
  dog.love = 80;
  assert.equal(petHearts(dog), 4);
  assert.ok(claimGoals(g).some((goal) => goal.id === "pet"));

  const brings = (kind: "dog" | "cat", love: number): Record<string, number> => {
    const farm = newGame(31);
    adoptPet(farm, kind, PET_NAMES[kind][1] ?? "");
    const brought: Record<string, number> = {};
    for (let night = 0; night < 120; night++) {
      if (farm.pet) farm.pet.love = love;
      const before = { ...farm.bag };
      const found = sleep(farm, false).found;
      if (!found) continue;
      brought[found[0]] = (brought[found[0]] ?? 0) + 1;
      assert.equal(has(farm.bag, found[0]), has(before, found[0]) + found[1], "what it brings is in the bag");
    }
    return brought;
  };
  const total = (brought: Record<string, number>): number => Object.values(brought).reduce((sum, n) => sum + n, 0);
  const cat = brings("cat", 100);
  assert.deepEqual(Object.keys(cat).sort(), ["minnow", "perch"]);
  const fondDog = brings("dog", 100);
  for (const id of Object.keys(fondDog)) assert.ok(itemOf(id).kind === "forage" || id === "wood" || id === "stone", id);
  assert.ok(total(fondDog) > 35 && total(fondDog) < 85, `a fond dog brings something about half the time: ${total(fondDog)}`);
  assert.ok(total(brings("dog", 0)) < 25, "one that hardly knows the farmer seldom does");
  assert.equal(sleep(newGame(31), false).found, null);
});

test("a farm saved before the quarry, the bigger house and the pet comes back with a full quarry, the old house and no pet", () => {
  const g = newGame(4);
  const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
  delete old.house;
  delete old.building;
  delete old.pet;
  delete (old.stats as Record<string, unknown>).quarried;
  const tiles = old.tiles as Record<string, unknown>;
  for (const c of QUARRY_CELLS) delete tiles[c];
  // a tree where the lane now runs, and one beside it
  tiles[cellOf(37, 25)] = { k: "tree", hp: 4, age: 5 };
  tiles[cellOf(40, 25)] = { k: "tree", hp: 4, age: 5 };
  const back = restore(old);
  assert.ok(back);
  assert.equal(back.house, 0);
  assert.equal(back.building, false);
  assert.equal(back.pet, null);
  assert.equal(back.stats.quarried, 0);
  assert.equal(back.rng, g.rng);
  assert.equal(back.tiles[cellOf(37, 25)], undefined, "what stood on the lane is gone");
  assert.equal(back.tiles[cellOf(40, 25)]?.k, "tree");
  assert.ok(quarryRocks(back).length >= 12);
  assert.ok(findPath(back, HOME[0], HOME[1], [cellOf(37, 36)]));
  // a quarry that was worked bare is not filled again by loading the farm
  const worked = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
  for (const c of QUARRY_CELLS) delete (worked.tiles as Record<string, unknown>)[c];
  assert.equal(quarryRocks(restore(worked) ?? g).length, 0);
  const odd = restore({ ...JSON.parse(JSON.stringify(g)), pet: { kind: "dragon", name: "Smoke" }, tiles: { [QUARRY_CELLS[5] ?? 0]: { k: "rock", hp: 2, ore: "gold" } } });
  assert.equal(odd, null, "a rock with an ore there is not");
  const pets = restore({ ...JSON.parse(JSON.stringify(g)), pet: { kind: "cat", name: "A very long name for a small cat", love: 999, petted: true } });
  assert.deepEqual(pets?.pet, { kind: "cat", name: "A very long name for", love: 100, petted: true });
  assert.equal(restore({ ...JSON.parse(JSON.stringify(g)), pet: { kind: "dragon", name: "Smoke" } })?.pet, null);
});
