# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/xiaobao107641273-art/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/xiaobao107641273-art/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starfall Expedition** — a space exploration game. Fly one ship across five star systems, survey eleven worlds and five anomalies, mine asteroids for fuel and titanium, outrun pirate drones, upgrade your ship at Meridian Station, and come home.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: `game/` is plain static files.

## How to play

- **WASD / arrows** — fly (thrust, turn, brake)
- **Space** — fire lasers (mine asteroids, fight pirates)
- **E** — scan a nearby world or anomaly, dock at Meridian Station
- **M** — galaxy map (click a system to set course)
- **Click** — set a navigation target; the autopilot flies there
- **P / Esc** — pause

Fuel burns when you thrust. Refuel at the station, scoop gas from the giant Zephyrus, or mine fuel crystals from asteroids. Titanium sells at the station; relic shards are worth big points. Survey all 16 sites, then dock at Meridian Station to complete the expedition — before your hull or your fuel runs out.

## Layout

- `game/` — the game itself: `index.html` plus ES modules under `src/` (one clear job each: `config`, `galaxy`, `world`, `render`, `input`, `audio`, `shots`, `main`)
- `screenshots/` — 4 screenshots taken in desktop Chrome (`?shot=title|explore|map|victory&seed=7`)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — a tiny static server for local play
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit

---

<sub>Entered on [make.fun](https://make.fun/?ref=mka704mv&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
