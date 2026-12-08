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
- **Etch**: a picture logic puzzle, 5 by 5, 10 by 10 or 15 by 15. Ink the squares the numbers ask for and mark the ones that stay empty, until every row and column matches its clue and a picture appears. Finished lines are shown as done, with undo and a hint that explains itself.
- **Plumb**: turn the pipe pieces until water from the centre reaches every one, with no open ends and no loops. 5 by 5, 7 by 7 or 9 by 9, with undo and a hint that sets one pipe right and locks it.
- **Dusk**: a lights-out puzzle on 4 by 4, 5 by 5 or 6 by 6. A tap flips a light and its four neighbours; put every light out in as few taps as the par. Undo and a hint.
- **Twins**: turn two cards at a time to find matching pairs of shapes, in as few turns as you can. 12, 20 or 30 cards; the fewest turns for each size are kept. There is no clock.

## Working on it

```
npm ci
npm run dev        # local server
npm run check      # typecheck and tests
npm run build      # the site, in dist/
```

Each game has its own folder with an `index.html` (for example `twofold/`) and its code under `src/<game>/`, with the rules in a file of their own that has tests and no screen code. To add a game, add its page to `vite.config.ts` and a card to `index.html`.

## Publishing

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/pages.yml`). `npm run ship` checks, cuts a release with a changelog entry and a tag, builds, and pushes.

## Word list

Word Ladder's words come from SCOWL (Spell Checker Oriented Word Lists) by Kevin Atkinson, by way of the npm package `wordlist-english`. The copyright and permission notices are in `src/ladder/WORDS-COPYRIGHT.txt`. `scripts/make-words.ts` makes `src/ladder/words.ts` from those lists: everyday words (sizes 10 to 35) for puzzles and given steps, and rarer ones (up to size 70) that are also accepted as a step.
