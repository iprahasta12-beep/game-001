# Treasure Digger: test front end

Unzip the whole folder, then double-click `index.html`. It runs offline in any current browser. No install or server is needed.

## Controls

| Input | Action |
|---|---|
| Spin or Space | Start a round. Press again to speed up the current one |
| Bet − and + | Change the bet. Hold to go faster. Tap the bet amount for a list |
| Tap a symbol | Its power, prize and rules, between rounds |
| Info | Game rules |
| Menu | Sound, music, speed, space bar, intro screen |
| T | Turbo: ×1, ×1.8, ×3 |
| M | Sound on or off |
| D, or the Test tab | Test tools |
| Esc | Close the open panel |

The canvas is 1080×1920 (9:16 portrait) and scales to fit the window. Everything is drawn inside it: menus, rules, messages and win screens (`js/ui.js`). Only the test tools sit outside it, as a panel on the right.

## Test tools

- Force the next result: no win, big win, mega win, every bonus, max win and more
- Change the speed from 0.25× to 8×, add balance, and replay any recent round
- Load your own results file, or save the last round as a file
- Simulate 100,000 spins

## Using real math

The game never decides a result. It plays "books", and the format is shown in `books/sample-books.json`.

- **From a file:** Test tools, then Load books. A JSON list or one book per line both work.
- **From a server:** replace `Books.getBook()` in `js/engine.js` with your request.

Each book has `id`, `mode` (`base`, `trail`, `temple`, `tomb` or `city`), `payoutMultiplier` (in × bet) and `events`. Board positions run 0 to 17, left to right, then top to bottom. Events play in order:

| Event | Meaning |
|---|---|
| `reveal` | Gems, keys, relics and scatters on the boards |
| `power` | Total gem power |
| `boost` | Treasure boost for the round: ×1, ×2 or ×5 |
| `unlock` | A multiplier box opens. `pos` is the key, or null for an automatic box |
| `charge` | One gem charges one or more relics |
| `scatterCache` | Exactly 2 scatters pay |
| `roundWin` | `amount` = (`prizes` + `cache`) × `boost` × `box`. `total` is the raw total so far. Both are in × bet |
| `featureStart`, `featureEnd` | A bonus starts or ends |
| `maxWin` | The raw total is above the win limit |
| `finalWin` | `raw` total, `rounding` to the nearest 0.1×, `overMax` cut by the 5,000× limit, and the paid `amount` |

## Rules and odds

The game follows the official rules PDF, with Treasure Digger names. Two things differ or were filled in:

- The boards are 6 columns by 3 rows, to fit the board art. The PDF says 5 columns.
- The PDF gives the bonus frequencies and a 96.70% return, but no odds for gems, relics, keys, boxes or boost. The odds at the top of `js/math.js` are our own, tuned to a 96.70% return in every mode. **They are test odds, not certified math.**

`node tools/tune-math.js` works out the return of each mode from the odds. After changing any odds, copy its "needs rich" values into `rich` in `js/math.js`. `node tools/check-math.js` plays many rounds, checks that every book adds up, and prints the measured return.

## Changing things

- **Names, prizes, prices, bets, colours:** `js/config.js`
- **Gems, boards, background:** replace a file in `assets/`, keeping its name, then run `node tools/bake-art.js`.
- **Bonus transition:** `bg_trail`, `bg_temple`, `bg_tomb` and `bg_city` (1080×1920) are the bonus backgrounds. `gate_frame`, `gate_door_left`, `gate_door_right` and `gate_needle` make the gate. Swap them the same way. If a new `gate_frame` has a different shape, also update `GATE` and `DOOR` in `js/game.js`. `STYLE` there sets each bonus's fly-through time and shake, and `PLAY_TINT` sets how much darker the background gets during rounds.
- **Relics and scatter:** these are Spine 4.3 skeletons in `assets/spine/`. Export the new version from Spine 4.3 as JSON with a one-page atlas and WebP or PNG image, keep the file names, then run `node tools/bake-art.js`. Relics need a `charge` animation. The scatter needs `land`, `wait` and `trigger`. A `_stone` image is a grey copy of a relic's page and must match its atlas layout.
- **Bonus signs:** `sign_trail`, `sign_temple`, `sign_tomb` and `sign_city` in `assets/spine/` show when a bonus starts. Each needs the animations `in`, `loop` and `out`, and the events `hit` and `done` in `in`. `SIGN` in `js/game.js` sets their width and height.
- **Win screens:** `big_win`, `mega_win` and `bonus_win` in `assets/spine/` are Spine 4.3 skeletons. Each needs the animations `in`, `loop` and `out`, the events `hit` and `count_start` in `in`, and a bone named `amount` for the number. `bigWin` and `megaWin` in `js/config.js` set when they show. `WIN` in `js/game.js` sets their width (`.6` = 60% of the screen) and height.
- **Flat images:** `relic1` to `relic5` and `scatter` in `assets/` are only used in the menus.

## Licences

The Spine Runtime (`lib/spine-pixi-v8.min.js`, version 4.3.17) falls under the Spine Runtimes License, which requires a Spine Editor licence: https://esotericsoftware.com/spine-runtimes-license

PixiJS (MIT), Volkhov and Open Sans (SIL Open Font License). Licence files are in `lib/` and `fonts/`.
