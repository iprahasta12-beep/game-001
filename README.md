# Treasure Digger: test front end

Unzip the whole folder, then double-click `index.html`. It runs offline in any current browser. No install or server is needed.

## Controls

| Input | Action |
|---|---|
| Spin or Space | Start a round. Press again to speed up the current one |
| T | Turbo: ×1, ×1.8, ×3 |
| M | Sound on or off |
| D, or the Test tab | Test tools |

The canvas is 1080×1920 (9:16 portrait) and scales to fit the window.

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
| `unlock` | A multiplier box opens. `pos` is the key, or null for an automatic box |
| `charge` | One gem charges one or more relics |
| `scatterCache` | Exactly 2 scatters pay |
| `roundWin` | Round total. `amount` and `total` are in × bet |
| `featureStart`, `featureEnd` | A bonus starts or ends |
| `maxWin` | The win limit was reached |
| `finalWin` | End of the play |

**The built-in odds are mock values copied from the example. They pay far more than a real game and are not certified math.** The weights are at the top of `js/math.js`.

## Changing things

- **Names, prizes, prices, bets, colours:** `js/config.js`
- **Gems, boards, background:** replace a file in `assets/`, keeping its name, then run `node tools/bake-art.js`.
- **Relics and scatter:** these are Spine 4.3 skeletons in `assets/spine/`. Export the new version from Spine 4.3 as JSON with a one-page atlas and WebP or PNG image, keep the file names, then run `node tools/bake-art.js`. Relics need a `charge` animation. The scatter needs `land`, `wait` and `trigger`. A `_stone` image is a grey copy of a relic's page and must match its atlas layout.
- **Flat images:** `relic1` to `relic5` and `scatter` in `assets/` are only used in the menus.
- **Check the mock math:** `node tools/check-math.js`

## Licences

The Spine Runtime (`lib/spine-pixi-v8.min.js`, version 4.3.17) falls under the Spine Runtimes License, which requires a Spine Editor licence: https://esotericsoftware.com/spine-runtimes-license

PixiJS (MIT), Volkhov and Open Sans (SIL Open Font License). Licence files are in `lib/` and `fonts/`.
