# Game Hub

Small browser games for a quick break. They are plain web pages, built to play well in Safari on a phone: nothing on a page can be selected, and a swipe is never taken by the browser.

Play: https://hanshugli.github.io/gamehub/

See [tool.md](tool.md) for what the app does, where its data lives and its limits.

## Games

- **Twofold**: slide numbered tiles on a 4 by 4 board. Two equal tiles that meet join into one of twice the value. The goal is the 4096 tile, and play goes on after it. The game in progress and the best score are kept in the browser. New game sits in the top bar, away from the board, and asks before it ends a game under way.
- **Word Ladder**: turn one four-letter word into another by changing one letter at a time, where every step is a word. There is no clock. Tap a letter of the word, then the letter to change it to. "Back a step" undoes, "Give me a step" adds the next word of a shortest way on. Forty hand-picked pairs come first in a mixed order, then puzzles are made up without end.
- **Balance**: a logic grid of circles and squares, 6 by 6, 8 by 8 or 10 by 10. Never three alike in a line, as many circles as squares in every row and column, and no two rows or columns the same. Every puzzle is made on the spot, has one answer and can be finished by reasoning alone. A broken rule is marked as you go, and "Show me a step" fills one cell and says why.
- **Decant**: bottles of mixed colours and two empty ones. Tap a bottle, then the bottle to pour into; colour goes onto the same colour or into an empty bottle. Done when every bottle holds one colour. Four, seven or ten colours, every puzzle checked to be possible, with undo and "Show me a pour".
- **Solitaire**: the classic patience game (Klondike), turning one card or three. Tap a card to send it where it goes, or drag it. Cards slide, turn over and are dealt out one by one; a won game ends with every card hopping in turn. Eight card backs to choose from, undo, "Show me a move", and "Finish it" once every card is in sight.
- **Cube Paint**: a 3D puzzle. Swipe to roll a cube over a floor of tiles; the face that lands underneath stamps its colour on the tile, over whatever was there. Tiles with a coloured rim ask for that colour, and the level is done when each has it. The way the cube came decides how it sits, so the route is the puzzle. Twenty levels that grow (three colours, then six, then holes in the floor) and more made without end after them, each with a par, undo and "Show me a roll". Drawn with three.js.
- **Sudoku**: with a twist. Every square that holds an even number is tinted, and that is part of the puzzle, so only about fourteen numbers are given on a 9 by 9 grid. Small (6 by 6), gentle (never needs a guess) and tricky. Notes, undo, and "Show me a step" with the reason for it.
- **Glimmer**: swap two pieces side by side to line up three or more of a kind, across, down or on either diagonal. Four in a line makes a flare (blasts the pieces around it), two crossing lines make a star (clears its row and column), five make a prism (clears every piece of the colour it is swapped with); swapping two of these together sets off a bigger blast, and every combo has its own animation. Each level needs more points; level 3 brings caged pieces that cannot be moved and level 4 an eighth colour. A shuffle is used by itself when no move is left (one at the start, one more at levels 3, 5, 7 and so on, up to two in hand); with none left the game ends. A clock counts the time played but never ends a game. Finished games go into a list of the best ten, with score, level, time and day.
- **Mossbank Farm**: a farming game. The farm and the village beside it are one map of square tiles, seen from above and drawn as pixel art by code, with no picture files. Tap a tile to walk there; the farmer finds the way. Tap a tree, a rock or weeds to clear them, and a ripe crop or something wild to pick it. The belt at the bottom holds the hoe, the watering can and what is carried: with the hoe, a tap digs grass into soil; with seeds, it plants; with the can, it waters. Taps queue up and a drag works a whole row. A day runs from 6 in the morning to 2 at night, ten minutes of it in five seconds, and the clock stands still while a sheet is open. Tools cost energy; food and sleep give it back. Sleeping (tap the farmhouse) ends the day: the shipping bin is paid for, watered crops grow, and the weather is drawn; rain and snow water the soil. There are twelve crops over four seasons of fourteen days, a shop that sells the season's seeds and buys anything (open 9 to 6), a workbench that makes sprinklers from stone and wood, three villagers who keep their own hours and warm to talk and presents, and sixteen goals in a journal. In the yard east of the farmhouse stand an old hen house and a byre: mended at the workbench, they keep four hens and three cows, bought at the shop. Each animal eats one hay a night from its shed's trough (hay is sold at the shop or made from fibre); a hen that was fed leaves an egg in the yard, and a cow that was fed has milk. Tapping an animal makes a fuss of it, and milks a cow; the fonder it is, the more it gives. The animals wander the yard by day and go in at 6 and when it rains. With the rod, a tap on the pond casts a line: the float may twitch as a fish tries the bait, and when it goes right under, a tap lands the fish, if it comes in time. There are nine kinds of fish; which bite depends on the season, the weather and the hour, and the better ones give less time. The farmhouse has a kitchen that makes twelve dishes from crops, eggs, milk, wild things and fish; a meal gives more energy than what went into it and sells for more, and a fish has to be cooked before it is eaten. The farm is saved in the browser as it is played. Menu, Backup gives the whole farm as a file or as text and takes one back, to keep it safe or to carry it to another phone; a backup is checked before it replaces a farm, and the game asks first. Every action has a sound, made in code from tones and hiss, and rain can be heard; Menu turns sound off, and a phone set to silent stays silent. A phone can leave a page's sound dead after the page was away, so the sound is made anew on the first touch after the page comes back. There is a tune for each season, written out note by note and played with plain tones: sixteen bars, then four of chords alone, and round again. It is played more quietly, with less under it, at night and in the rain, it stops for the night, and Menu turns it off apart from the sounds. The rules are in `src/farm/game.ts`, the pictures in `src/farm/art.ts`, the sounds in `src/farm/sound.ts`, the tunes in `src/farm/music.ts`.

## On the home screen, and with no network

The hub and Mossbank Farm can each be put on a phone's home screen (in Safari: Share, then Add to Home Screen). From there they open full screen, without the browser's bars. Each has a web app manifest (`public/manifest.webmanifest`, `public/farm/manifest.webmanifest`) and icons in `public/icons/`. The icons are the only picture files: they were made once, the hub's from its tab icon and the farm's from the game's own pixel art.

A service worker keeps every page and file of the site in the browser the first time any page is opened, so every game then opens with no network. The build writes it out as `sw.js` from `scripts/sw.template.js` with the list of files it made (see `vite.config.ts`). A page is fetched fresh when the network answers within a few seconds, and a new build replaces the kept files on the next visit. It is left out of `npm run dev`.

An iPhone keeps a home screen app's saved games apart from Safari's. A farm begun in Safari is carried over with Menu, Backup: copy it as text there, and paste it into the farm on the home screen.

## Working on it

```
npm install
npm run dev        # local server
npm run check      # typecheck and tests
npm run build      # the site, in dist/
```

Each game has its own folder with an `index.html` (for example `twofold/`) and its code under `src/<game>/`, with the rules in a file of their own that has tests and no screen code. To add a game, add its page to `vite.config.ts` and a card to `index.html`. Files in `public/` are copied into the site as they are.

## Publishing

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/pages.yml`). `npm run ship` checks, cuts a release with a changelog entry and a tag, builds, and pushes.

## Word list

Word Ladder's words come from SCOWL (Spell Checker Oriented Word Lists) by Kevin Atkinson, by way of the npm package `wordlist-english`. The copyright and permission notices are in `src/ladder/WORDS-COPYRIGHT.txt`. `scripts/make-words.ts` makes `src/ladder/words.ts` from those lists: everyday words (sizes 10 to 35) for puzzles and given steps, and rarer ones (up to size 70) that are also accepted as a step.
