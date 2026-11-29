# scrapworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/metano0206/scrapworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/metano0206/scrapworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Scrapworks is a junkyard physics sandbox: build rickety vehicles from scrap wood, wheels, rockets, springs and propellers, then fire them across a course of ramps, a junk pit and a hill to reach the checkered flag. Wood beams snap when you push them too far, so every collapse is a lesson in building stronger.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is plain static files under `game/`.

## How to play

- **Build** with the mouse: drag wood beams between points, click a point to bolt on a wheel, rocket, spring or propeller, or pin a point to the world. Keys 1–7 switch tools.
- **Play / pause** with the ▶ Play button or `P`. **Hold SPACE** to power the machine: wheels drive, rockets fire, propellers spin.
- **🚀 DEMO: ignite!** (`D`) fires everything for four seconds — the sample cart launches off the ramp and usually breaks apart on landing.
- **Goal:** get any part of your vehicle past the checkered flag at 1180m. Falling into the junk pit ends the run — press `R` to rebuild the sample cart, `C` to clear everything.
- **Sound** is synthesised with WebAudio (snaps, thuds, rocket hiss, a fanfare). `M` mutes.

## Files

- `game/index.html` — the page: canvas, toolbar and action buttons
- `game/style.css` — page chrome around the canvas
- `game/src/config.js` — tuning constants, part definitions (colour = function), course data
- `game/src/physics.js` — verlet points, breakable beams, springs, wheels, rockets, propellers, ground collision
- `game/src/world.js` — the course ground profile, the flag, the sample "Scrap Cart" and the demo tower
- `game/src/input.js` — mouse and keyboard: build tools, play / power / reset / demo
- `game/src/render.js` — the workshop scene, parts, particles, HUD, title and result banners
- `game/src/audio.js` — WebAudio sound effects, synthesised, no audio files
- `game/src/shots.js` — deterministic `?shot=` scenes for the screenshots
- `game/src/main.js` — game state, the fixed-step loop and the challenge (distance, best, flag, pit)
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — a tiny static server for local play-testing
- `screenshots/` — four real renders of the game's own code

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
