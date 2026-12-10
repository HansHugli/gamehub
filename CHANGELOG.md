# Changelog

All notable changes to Game Hub are documented in this file.

## [0.4.1](https://github.com/HansHugli/gamehub/compare/v0.4.0...v0.4.1) (2026-12-10)

## [0.4.0](https://github.com/HansHugli/gamehub/compare/v0.3.0...v0.4.0) (2026-12-09)

### Features

* Game names on hub cards become h2 headings (W17-M1) ([f104276](https://github.com/HansHugli/gamehub/commit/f104276ff4105620dc3c988bb0d39998f01c4c9b))
* Kind of game beside each name on the hub cards (W16-M1) ([0932522](https://github.com/HansHugli/gamehub/commit/0932522ab36aecfdfb83dcb9abdaf1104c2f0d08))

### Bug Fixes

* Two-number lines read "Solved 12,345 (9,876 unaided)" (W15-M1) ([b61f714](https://github.com/HansHugli/gamehub/commit/b61f71448c33619cebca3c8246ff122ccf014e86))

## [0.3.0](https://github.com/HansHugli/gamehub/compare/v0.2.1...v0.3.0) (2026-12-08)

### Features

* Best lines on the hub cards (W12-M3) ([25ce8fa](https://github.com/HansHugli/gamehub/commit/25ce8fa416dc9d21aeff4093aeec9473a6c51556))
* Best-result readers for the first seven games (W12-M1) ([6db0b79](https://github.com/HansHugli/gamehub/commit/6db0b796c453aa9196d81317e3500ce296fd2024))
* Readers for the remaining games, farm and Thread (W12-M2) ([777c6e3](https://github.com/HansHugli/gamehub/commit/777c6e32f8194f708883b5ca26bffa0ae97a6b49))
* Thread card on the hub (W11-M7) ([0632e64](https://github.com/HansHugli/gamehub/commit/0632e6405557e90afeb99d4fa9182f724fe53e57))
* Thread drawing by finger and mouse, undo, hint, save (W11-M5) ([d71f55d](https://github.com/HansHugli/gamehub/commit/d71f55d31e12e48211fd4512dd003b2dbf184793))
* Thread hint, solve counts and restore (W11-M3) ([98c6582](https://github.com/HansHugli/gamehub/commit/98c658221789b218d1b595c753f5474d6801fda0))
* Thread New game dialog with four sizes (W11-M6) ([be851b7](https://github.com/HansHugli/gamehub/commit/be851b7cbf1e6ddce8fef702d4e4a558851c9653))
* Thread page shows a puzzle at every size (W11-M4) ([944e146](https://github.com/HansHugli/gamehub/commit/944e14631d867f59ae84e0feb7a4b6aafe6a78ad))
* Thread rules: board, drawing, cutting, solved (W11-M1) ([8708c15](https://github.com/HansHugli/gamehub/commit/8708c152264a72b21adc57188e24266fb4daf239))
* Thread solver, generator and uniqueness proof (W11-M2) ([e31b820](https://github.com/HansHugli/gamehub/commit/e31b8200464a981129b35020f0635f01c830e1fe))

### Bug Fixes

* Replace the crimson pair colour and test fill contrast against the cloth (W13-M2) ([cd0b7d9](https://github.com/HansHugli/gamehub/commit/cd0b7d91bd3263079c62c1e2ad7395b526f49d45))

### Refactoring

* Move Thread's palette into its own module with tests (W13-M1) ([0341cc1](https://github.com/HansHugli/gamehub/commit/0341cc18003f3702ec33d5a2d68fc8a5a1de7460))

### Documentation

* Best results in README and tool.md (W12-M5) ([c0c42b3](https://github.com/HansHugli/gamehub/commit/c0c42b3ca46ef721872f33d7275b8cb7ba8f6f20))
* Thread in README and tool.md (W11-M8) ([feb024b](https://github.com/HansHugli/gamehub/commit/feb024b9c183f7bb5e11df4ecbe211dcf8a48034))

## [0.2.1](https://github.com/HansHugli/gamehub/compare/v0.2.0...v0.2.1) (2026-12-08)

### Features

* New Twins palette, clearly apart in hue and lightness, with proving tests (W5-M2) ([0a73608](https://github.com/HansHugli/gamehub/commit/0a73608ad5fe4771752d06dbe6c72aea3608357d))

## [0.2.0](https://github.com/HansHugli/gamehub/compare/v0.1.7...v0.2.0) (2026-12-08)

### Features

* Add the four pages to the build and cards to the hub (W3-M1) ([0ca27d4](https://github.com/HansHugli/gamehub/commit/0ca27d436174cb7c71673af52540eaaf2eb088ba))
* Dusk page: play, undo, hint, saving (W1-M2) ([fecf5b3](https://github.com/HansHugli/gamehub/commit/fecf5b3388c87b0659f6eced4a98c41c683a1174))
* Dusk rules, exact par solver and tests (W1-M1) ([890c215](https://github.com/HansHugli/gamehub/commit/890c2159a33b5419202051a9519430fb2a8b8a1b))
* Etch page: fill, mark, done lines, undo, hint, saving (W1-M5) ([f1a6c7e](https://github.com/HansHugli/gamehub/commit/f1a6c7ef3ef0e130269fcd4ae066a02cc1a2e1a7))
* Etch rules, line solver, uniqueness proofs and tests (W1-M3) ([549bbfa](https://github.com/HansHugli/gamehub/commit/549bbfa9ac006f8ea8f750b6024b5debf6c79d11))
* Etch sizing helper for clues at 320 px (W1-M4) ([9ad4215](https://github.com/HansHugli/gamehub/commit/9ad42152005494530a604a7bd1f455662c82b691))
* **farm:** a backup of the farm, and a place on the home screen ([f4ae1a1](https://github.com/HansHugli/gamehub/commit/f4ae1a1d71a8d06eb2dc658daa3baf3339fd2b12))
* **farm:** a quarry, a farmhouse to build on, a dog or a cat, and a layout for a phone on its side and a tablet ([850ef6e](https://github.com/HansHugli/gamehub/commit/850ef6e96a21bff148a09cb200d7f51f5827de0b))
* **farm:** a tune for each season, with its own switch ([ff18433](https://github.com/HansHugli/gamehub/commit/ff184339ca4812f7b59036e5034e6b5c5228e80a))
* **farm:** fishing in the pond and a kitchen in the farmhouse ([eb841b7](https://github.com/HansHugli/gamehub/commit/eb841b73759ce67491781f1bd3c91af376ccb21b))
* **farm:** hens and cows to keep, a sound that comes back, and quieter steps ([0bf14fc](https://github.com/HansHugli/gamehub/commit/0bf14fcb0e96d0e59d17b1fa9b1a639b28579dcc))
* **farm:** Mossbank Farm, a farming game with seasons, a shop and a village ([9dbda59](https://github.com/HansHugli/gamehub/commit/9dbda599df4764a4aa24c21c853a3ebf3827afab))
* **farm:** sounds for every action, rain to hear, and a switch to turn them off ([624064b](https://github.com/HansHugli/gamehub/commit/624064b6340d3636fa816641dde858b720bd953f))
* Plumb page: turn, joined look, undo, hint and lock, saving (W2-M2) ([903d127](https://github.com/HansHugli/gamehub/commit/903d1272b0bd157e3f91ffd19a8c6d8a12f0f88b))
* Plumb rules, generator, uniqueness solver and tests (W2-M1) ([b8a5a0e](https://github.com/HansHugli/gamehub/commit/b8a5a0e441210fe974f7a17e2005f458551f8013))
* Twins faces table and rules with tests (W2-M3) ([8352bbc](https://github.com/HansHugli/gamehub/commit/8352bbc41751c9a82e157865325166835089fcbb))
* Twins page: cards, faces, turn count, best, saving (W2-M4) ([bee7002](https://github.com/HansHugli/gamehub/commit/bee7002b3212bc7c45db2e3fcc3c753c54e1e61b))

### Bug Fixes

* **twins:** keep the card-back pattern on the cards ([23b69fd](https://github.com/HansHugli/gamehub/commit/23b69fde2a3d6fae6e34deadc69a540375c7a7bc))

### Documentation

* tool.md to the template, README and Features for the four games (W3-M3) ([8b21475](https://github.com/HansHugli/gamehub/commit/8b214758756123626c3fd3696781c6a496733f71))

### Build System

* tool.md version updater in the release (W3-M2) ([35288f5](https://github.com/HansHugli/gamehub/commit/35288f52094236f306763a9d0ffc64243e909ae6))

## [0.1.7](https://github.com/HansHugli/gamehub/compare/v0.1.6...v0.1.7) (2026-12-04)

### Features

* **glimmer:** Glimmer, a match-three game with diagonal lines and animated combos ([22fad7c](https://github.com/HansHugli/gamehub/commit/22fad7c66fae0e932c4d445f4fd40a982685fb35))

### Documentation

* add tool.md ([a597670](https://github.com/HansHugli/gamehub/commit/a597670cc2b0de014fc417ec4b464f354981f801))
* bring the README in line with the code ([51227fd](https://github.com/HansHugli/gamehub/commit/51227fdf373822e4a847d71d43d0b74d7af43b14))

## [0.1.6](https://github.com/HansHugli/gamehub/compare/v0.1.5...v0.1.6) (2026-11-16)

### Features

* **sudoku:** Sudoku where tinted squares hold even numbers ([13b678c](https://github.com/HansHugli/gamehub/commit/13b678c604bdc129fc238b87ba510711144780de))

## [0.1.5](https://github.com/HansHugli/gamehub/compare/v0.1.4...v0.1.5) (2026-11-16)

### Features

* **cube:** Cube Paint, a 3D puzzle of rolling a cube that stamps its colours ([1385160](https://github.com/HansHugli/gamehub/commit/13851605c6c6a20c7fbe10cf0466a7743d8374f0))

## [0.1.4](https://github.com/HansHugli/gamehub/compare/v0.1.3...v0.1.4) (2026-11-15)

### Features

* **solitaire:** Solitaire with moving cards and a choice of card backs ([1d6ab3c](https://github.com/HansHugli/gamehub/commit/1d6ab3c47a5d68047574522f0cb36b9ff7ba89ec))

## [0.1.3](https://github.com/HansHugli/gamehub/compare/v0.1.2...v0.1.3) (2026-11-15)

### Features

* **decant:** Decant, a bottle sorting game ([85d06b0](https://github.com/HansHugli/gamehub/commit/85d06b0df9bf1ee5be9bc4354dbfad2ee94b4867))

## [0.1.2](https://github.com/HansHugli/gamehub/compare/v0.1.1...v0.1.2) (2026-11-15)

### Features

* **balance:** Balance, a logic grid of circles and squares ([2a3ed0d](https://github.com/HansHugli/gamehub/commit/2a3ed0da189bdaeef36382c61c257f10630af0ca))

## [0.1.1](https://github.com/HansHugli/gamehub/compare/v0.1.0...v0.1.1) (2026-11-15)

### Features

* **ladder:** Word Ladder, a second game with no clock ([e05a925](https://github.com/HansHugli/gamehub/commit/e05a925fe237ef966eb814630032e25c4b1bdd1b))

## 0.1.0 (2026-11-15)

### Features

* Game Hub with its first game, Twofold e8c4679
