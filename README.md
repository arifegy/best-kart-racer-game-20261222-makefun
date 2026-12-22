# ⚓ Saltwind Harbor Grand Prix

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/arifegy/best-kart-racer-game-20261222-makefun/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/arifegy/best-kart-racer-game-20261222-makefun/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Bounty page: https://make.fun/bounty/best-kart-racer-game-20261222-1600

A top-down kart racer around **Saltwind Harbor Circuit** — a neon sunset
harbor of teal water, container docks, market stalls, sailboats and two
lighthouses. You start 8th on the grid against 7 named rivals, race 3 laps,
and fight for the podium with drift mini-turbos and original items.

## Features

- **Complete race flow** — title menu with how-to-play, three difficulties
  (Cruise / Grand Prix / Tempest), 3-2-1-GO countdown, live positions,
  lap + total + best-lap timers, podium results screen, race again.
- **8-kart grid** — you plus 7 AI rivals (Marina, Captain, Pearl, Bruno,
  Sirena, Otto, Luna), each with its own colors, helmet, number and name
  plate. AI follows a racing line, apexes bends, dodges rivals, drifts,
  uses items, and rubber-bands gently so the pack stays honest.
- **Drift system** — hold Shift through corners to charge a two-stage
  mini-turbo (blue flame, then orange), with smoke and persistent skid marks.
- **Original items** from floating ? boxes: **Tide Boost**, **Bubble
  Shield** (blocks one hit), **Confetti Mine** (dropped behind you) and
  **Seagull Swoop** (a homing gull that spins the rival ahead). Item odds
  favor whoever is losing, so comebacks are always on.
- **A living circuit** — smooth spline track with red-white kerbs, direction
  chevrons, checkered start line under a harbor gantry, glowing boost pads,
  a signposted **gravel shortcut** that is shorter but slow, offroad sand
  that drags, and a soft harbor barrier.
- **Big readable HUD** — lap, position, timers, live leaderboard with held
  items, minimap with blinking player dot, speedometer, held-item slot and
  a drift-charge meter.
- **Procedural audio** — WebAudio engine hum that follows your speed, a
  breezy harbor music loop, countdown beeps, pickups, boosts, shield pops,
  seagull cries and a finish jingle. No audio files.
- **Particles everywhere** — drift smoke, boost flames, confetti bursts,
  shield bubbles, splashes and spin stars.

## Controls

| Input | Action |
| --- | --- |
| W A S D / Arrow keys | Drive |
| Shift | Drift (release for mini-turbo) |
| Space / E / double-click | Use item |
| Hold mouse on track | Gas |
| P / Esc | Pause |
| R | Restart race |
| M | Mute |
| Enter | Start from menu |

## Run it

```bash
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Showcase scenes
for screenshots: `game/index.html?shot=grid|race|item|finish&seed=1`.

Build entry (copies `game/` + `screenshots/` to the output dir and writes
`dossier.json`):

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/index.html` / `game/style.css` — page, menu and results overlays
- `game/src/config.js` — constants, racers, items, utilities
- `game/src/track.js` — spline circuit, shortcut, pickups, scenery
- `game/src/karts.js` — kart physics, drift, AI drivers, rankings
- `game/src/items.js` — item boxes, boost pads, mines, seagulls
- `game/src/render.js` — harbor, circuit, karts, particles
- `game/src/hud.js` — lap/position/timers/leaderboard/minimap/speedo
- `game/src/audio.js` — procedural WebAudio
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — state machine, input, main loop

Pure HTML/CSS/JS ES modules. No network calls, no external fonts or assets.

MIT © 2026 Arif Egy Cahyono
