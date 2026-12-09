---
title: "Game Hub"
source: "https://github.com/HansHugli/gamehub"
summary: "A set of small games (puzzles, cards and a farming game) as plain web pages, built to play well in a phone's browser, published on GitHub Pages."
updated: "2026-12-09"
version: "0.4.0"
---

# Game Hub

## What it does

Game Hub is a website of small games for a quick break. Each game is a plain web page, made to play well in Safari on a phone: nothing on a page can be selected, and a swipe is never taken by the browser. It is a static site written in TypeScript, built with Vite and published on GitHub Pages at https://hanshugli.github.io/gamehub/. A hub page links to each of its fourteen games.

## Features

- **Twofold**: slide numbered tiles on a 4 by 4 board; equal tiles join; the goal is 4096 and play goes on after it; keeps the best score.
- **Word Ladder**: change one four-letter word into another a letter at a time, every step a word; undo a step or ask for the next one; forty chosen pairs first, then made-up puzzles without end.
- **Balance**: a grid of circles and squares (6, 8 or 10 wide); no three alike in a line, equal counts per row and column, no two rows or columns the same; each puzzle has one answer; broken rules are marked and "Show me a step" explains one cell.
- **Decant**: pour colours between bottles until each holds one colour; four, seven or ten colours; every puzzle checked to be possible; undo and a hint.
- **Solitaire**: Klondike, turning one card or three; tap or drag a card; eight card backs; undo, a hint, and "Finish it" once every card is in sight.
- **Cube Paint**: a 3D puzzle drawn with three.js; roll a cube over tiles so its faces stamp the colours each tile asks for; twenty levels, then made-up levels, each with a par, undo and a hint.
- **Sudoku**: squares that hold an even number are tinted, so few numbers are given; small (6 by 6), gentle and tricky puzzles; notes, undo and a hint with its reason.
- **Glimmer**: swap pieces to line up three or more across, down or diagonally; flares, stars and prisms from bigger lines, with animated combos; levels add colours and caged pieces; the game ends when no move or shuffle is left; a clock that never ends the game; a list of the best ten games with score, level, time and day.
- **Etch**: a picture logic puzzle on 5 × 5, 10 × 10 or 15 × 15; fill squares and mark them empty until every row and column matches its clue, with done lines, undo and a hint that explains itself.
- **Plumb**: turn the pipe pieces until water from the centre reaches every one with no open ends and no loops; 5 × 5, 7 × 7 or 9 × 9, with undo and a hint that sets one pipe right and locks it.
- **Dusk**: a lights-out puzzle on 4 × 4, 5 × 5 or 6 × 6; a tap flips a light and its four neighbours; put them all out in as few taps as the par, with undo and a hint.
- **Twins**: turn two cards at a time to find matching pairs of shapes; 12, 20 or 30 cards, counting turns and keeping the fewest for each size, with no clock.
- **Thread**: link each pair of matching marks with paths that fill every square and never cross; 5 × 5, 7 × 7, 9 × 9 or 11 × 11, each puzzle made on the spot with one answer; drag from a mark to draw, and crossing a path cuts it back; undo, a hint that draws one pair's path and locks it; the number solved kept for each size; the game in progress saved in the browser; no clock.
- **Mossbank Farm**: a farming game on one map, seen from above and drawn as pixel art in code; tap to walk, dig, plant, water and pick; twelve crops over four seasons of fourteen days; trees, rocks and weeds to clear for wood, stone and fibre; a shipping bin, a village shop, a workbench that makes sprinklers; energy, food, sleep, rain and snow; three villagers with their own hours, who warm to talk and presents; a hen house and a byre to mend, hens that lay eggs and cows that give milk, fed on hay and fonder for a fuss; a rod, and nine kinds of fish in the pond that bite by season, weather and hour, caught by a tap as the float goes under; a kitchen in the farmhouse with twelve dishes; an old quarry down a lane, for stone, copper and iron ore and quartz; a farmhouse that the village carpenter builds bigger, with a kitchen that cooks eight more dishes and an upstairs to sleep better in; a dog or a cat that comes to stay and grows fond; twenty goals in a journal; a layout for a phone upright or on its side, and for a tablet; sounds made in code for every action, with rain to hear, and a switch in the menu to turn them off; a tune for each season, played in code, with its own switch; a backup of the whole farm as a file or as text, to keep safe or to carry to another phone.
- **Home screen and offline**: the hub and Mossbank Farm can be added to a phone's home screen, with their own icons, and open full screen from there; a service worker keeps every page and file in the browser, so the games open with no network, and a new build replaces them on the next visit.
- **Best results on the hub**: each card shows its game's best saved result in one line (best score, fewest turns, or puzzles solved), read from the browser; a game not yet played shows none, and Mossbank Farm, which keeps no result, has no line. The line is read-only: the hub only reads saved games and never changes them.
- **Kind of game on each card**: beside each game's name, its card shows one word for the kind of game: Logic, Puzzle, Cards, Memory, Words, Match or Building.
- **Game names are headings**: each game's name on the hub is a real heading, so a screen reader such as VoiceOver can jump from game to game.
- **Saved games**: each game keeps the game in progress and its score, record or settings in the browser, so a game can be left and picked up again.

## Set up instructions

- To play, only a browser is needed; there is nothing to install.
- For development: Node 24 or newer (the tests run TypeScript directly in Node), then `npm ci` once in the repo to install the pinned packages.

## How to run it

- Play: open https://hanshugli.github.io/gamehub/ in any browser.
- Run locally: `npm run dev` (a local Vite server); `npm run preview` serves a finished build.
- Check: `npm run check` runs the TypeScript typecheck and the tests (`npm test`, Node's test runner over the `*.test.ts` file of each game's rules).
- Build: `npm run build` writes the site to `dist/`.
- Publish: every push to `main` checks, builds and publishes the site with GitHub Actions (`.github/workflows/pages.yml`). `npm run ship` checks, cuts a release (version, changelog, tag), builds and pushes.
- Add a game: a folder with its `index.html`, its code under `src/<game>/`, its page in `vite.config.ts` and a card in the hub's `index.html`.
- Word Ladder's word list is made by `scripts/make-words.ts` from the SCOWL lists (package `wordlist-english`); notices are in `src/ladder/WORDS-COPYRIGHT.txt`.

## Where its data lives

- Each player's games are saved in that browser's local storage, under keys that start with `gamehub.`. Nothing is kept on a server.
- Clearing site data, or a private window, loses saved games and scores; the games still play without saving. Mossbank Farm asks the browser to keep its data, which a browser may refuse.
- The five newest games use `gamehub.etch.game.v1` and `gamehub.etch.records.v1`, `gamehub.plumb.game.v1` and `gamehub.plumb.records.v1`, `gamehub.dusk.game.v1` and `gamehub.dusk.records.v1`, `gamehub.twins.game.v1` and `gamehub.twins.best.v1`, and `gamehub.thread.game.v1` and `gamehub.thread.tally.v1` (plain JSON with a count of puzzles solved for each size: "5", "7", "9", "11").
- A Mossbank Farm backup is a file or text the player keeps wherever they choose: the saved farm, encoded, behind the mark `MOSSBANK1:`. It goes nowhere unless the player sends it.
- The site's own pages and files are also kept in the browser's cache storage by the service worker, under a name that starts with `gamehub-`.
- In git: the pages, the code under `src/`, the word list, the tests, the manifests and icons under `public/`, the service worker's template in `scripts/`, and the publish workflow. Not in git: `dist/` and `node_modules/`.

## Limits and privacy

- The pages ask the network for nothing but this site's own files: no accounts, no tracking, no ads, no fonts or scripts from other sites.
- Saved games stay on one device and one browser; there is no sync. An iPhone keeps a home screen app's saved games apart from Safari's. Only Mossbank Farm has a backup to move a game with.
- Built for Safari on a phone; which other browsers have been tried is not checked.
- The tests cover the rules of each game, not the screens; the screens are checked by hand.
- Mossbank Farm has one pond to fish and no fish that fight on the line, and its only buildings to add are the two sheds and the two parts of the farmhouse; animals are not sold on, do not breed and do not grow old. The quarry is open ground on the same map, not a cave with levels. Only one pet stays, its name is chosen from four, and it cannot be given away. Its layouts for a phone on its side and for a tablet were checked in Edge at those sizes, not on the devices. Its screens were checked in Edge at a phone's size, not yet on an iPhone. Its sounds and its music were measured, not heard: each was rendered and its loudness checked, and the tunes' notes were checked against their chords. A phone set to silent plays none of them. Its backup, the service worker and loading with no network were checked in Edge, not on an iPhone: adding to the home screen there, and saving a backup through the phone's share sheet, have not been tried.
- The repo and the site are public.

## Notes & Troubleshooting

- The hub address with `?sample` fills every card's best line from built-in sample records, for pictures; it neither reads nor writes saved games.
- Only Chromium, with phone-sized touch emulation, has been tried. Real Safari on a phone, including WebGL for Cube Paint, is the open test.
