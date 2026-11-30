# Emberfall Isle — a survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/brianwang1226/emberfall-isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/brianwang1226/emberfall-isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node 22](https://img.shields.io/badge/Node-22-green.svg)](https://nodejs.org)

Shipwrecked on Emberfall Isle. Alone. Five nights to survive.

## Play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrow keys** — move
- **Mouse click** — swing the axe (chop trees, mine rocks, pick berries, fight wolves)
- **E** — eat a berry (+30 hunger, +6 health)
- **1 / 2 / 3** — pick a building, then click the ground to place it
- **P** — pause, **M** — mute

## The loop

Days last 150 seconds: dawn, day, dusk, then night. Hunger drains all the
time; an empty belly eats your health. Eat berries to stay alive.

- **Gather**: chop trees for wood, mine rocks for stone, pick berry bushes,
  pull fibre from grass tufts.
- **Build**: a **campfire** (5 wood, 3 stone) lights the night, heals you
  beside it and keeps wolves at bay; a **shelter** (8 wood, 4 fibre) heals
  you inside it; **spike traps** (3 wood, 2 stone) wound wolves that step
  on them.
- **Survive the night**: wolves spawn after dark and hunt you. Three axe
  hits kill one; its pelt is worth 25 points.
- **Win**: live to see dawn on day 6.

## Screenshots

The four screenshots under `screenshots/` are real renders of this game's
own code, staged with `?shot=night|day|build|win&seed=1` — each scene plays
the real rules forward from a fresh island.

## Entry

Made for the make.fun bounty [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).
`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library. No network, no libraries, no assets — plain canvas and WebAudio.
