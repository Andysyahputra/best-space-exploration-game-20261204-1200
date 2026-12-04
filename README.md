# Nacre Wake

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Andysyahputra/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Andysyahputra/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game built for the [make.fun "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Steer a small survey skiff through an unmapped planetary system. Launch from Latch Buoy, pick a site, and fly there managing thrust and drift. Scan sites to add findings to the log — some findings reveal new destinations or cheaper routes home. Record three findings and return before the mission clock expires. Farther sites pay more; boost saves time at a steep fuel cost.

- **7 sites, one system:** Latch Buoy, Glasslow, Eider, Needle Orchard, Reedwake, Quiet Crown — and the hidden Wisp Shelf, revealed only by scanning Eider.
- **Routes are decisions:** a forecast shows estimated fuel and travel time for every destination; gravity currents offer a slower, cheaper way out.
- **Real flight feel:** thrust, drift, braking pulses, boost, collision hazards in the debris field, and a projected course you can read at a glance.
- **Scans that answer:** scan waves, immediate log entries, and a map that changes the moment a discovery lands.
- **Synthesised sound only:** a quiet drone, thrust ticks, and scan tones made with Web Audio — no audio files, no network.

## Play

Open `game/index.html` in desktop Chrome, or serve the `game/` folder with any static server. W/A/D to thrust and rotate, S to brake, Shift+W to boost, mouse to aim and pick a destination, Space to scan, E to dock, Esc to pause, M to mute.

## Layout

- `game/index.html` — document shell
- `game/style.css` — layout, HUD panels, menus
- `game/js/main.js` — state setup and animation loop
- `game/js/controls.js` — keyboard and pointer input
- `game/js/flight.js` — thrust, drift, gravity, collisions
- `game/js/worlds.js` — site definitions and findings
- `game/js/map.js` — system drawing and route forecasts
- `game/js/expedition.js` — fuel, clock, scanning, return, scoring
- `game/js/hud.js` — resource display, prompts, and log
- `game/js/audio.js` — synthesised sound effects and music
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output` and writes `/output/dossier.json`
- `screenshots/` — 4 real renders of the game

License: MIT.
