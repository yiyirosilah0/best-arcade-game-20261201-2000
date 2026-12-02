# Comet Courier — Fly the Belt, Deliver the Stars

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yiyirosilah0/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yiyirosilah0/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Comet Courier** is a complete arcade game that runs offline in a desktop browser
from static files. You are the courier pilot of a neon asteroid belt: blast rocks,
spinners, comets and mines out of the way, collect the gold star-parcels, chain
combos for a bigger multiplier, grab shield / double-shot / extra-life power-ups,
and clear wave after wave until the belt finally gets you.

Entered on [make.fun](https://make.fun/?ref=ss8k9qwc&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) for the
[best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with
`node serve.ts` and open http://localhost:8080). No network, no build step.

| Key | Action |
| --- | --- |
| Arrows / W A S D | Fly |
| Mouse | Steer toward the pointer (move the mouse) |
| Space / Z (hold) | Fire |
| P / Esc | Pause |
| M | Mute |
| Space / Enter / R | Start, restart |

- **Score** sits at the top, your **lives** as little ships in the top-left
  corner, and the **wave number** at the top-right — with the combo multiplier
  under it whenever you are chaining.
- **Star-parcels** are worth 100 points each, times your combo multiplier.
  Kills count too: rock 50, comet 75, spinner 100, mine 150. Clearing a wave
  pays a bonus of 200 + 100 per wave.
- **Enemies:** tumbling rocks, sine-weaving spinners, fast diagonal comets,
  and spiked mines — from wave 3 the mines shoot back.
- **Power-ups** drop from destroyed enemies: shield (absorbs one hit),
  double-shot (12 seconds), extra life (up to 5).
- **Game over** shows your final score, the wave you reached, parcels
  delivered and best combo.

## What is in this repo

- `game/` — the playable game: `index.html` plus its ES modules under `src/`
  (config, random, input, audio, world, render, shots, main). Canvas 2D, no
  libraries, no network requests, all art drawn in code and all sounds
  synthesized with WebAudio.
- `main.ts` — the hand-in program (Node 22, standard library only): it copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with the vendored make.fun library.
- `screenshots/` — four real renders of the game's own code: mid-action play
  (cover), the title screen, the wave 3 banner, and game over.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

## Screenshots

![Mid-action play](screenshots/1-play.jpg)
![Title](screenshots/2-title.jpg)
![Wave 3](screenshots/3-wave.jpg)
![Game over](screenshots/4-end.jpg)

<sub>Entered on [make.fun](https://make.fun/?ref=ss8k9qwc&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
