[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/clockwork-foundry-makefun-v4/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/clockwork-foundry-makefun-v4/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Clockwork Foundry

Stoke the boiler and escape 6 seeded foundry floors. Fit every brass cog
to power the glowing EXIT door — but the floors fight back: steam vents
fire on a cycle and shove you in their arrow direction, and gear-gates
only let you through while their teeth align.

## How to play

- The maze is fully visible. The glowing door marked EXIT is the way out,
  locked until every cog on the floor is fitted.
- The live map in the right-hand panel starts dark and fills in only
  where you have walked (fog of war). The exit glows on the map once glimpsed.
- Your run is timed and counted from your first step: time, moves, cogs,
  map percentage and boiler pressure are always visible in the top bar.
- Steam vents fire on a fixed cycle: stand on one while it fires (or step
  onto a firing one) and you are pushed one tile in its arrow direction.
  A push can help — or shove you past your turning.
- Gear-gates rotate constantly and open only while their teeth align
  (OPEN). Bumping a shut gate costs extra pressure.
- Boiler pressure falls when you bump a wall or a shut gate, and rises
  when you fit a cog. At 0% the boiler stalls and the level restarts.
- A wrong turn costs time and pressure: dead ends are announced, and the
  Hint button shows the route for +5 seconds.
- Levels get harder for a reason: bigger mazes, more cogs, more vents
  and more gear-gates on the later floors.

## Controls

- Arrow keys or WASD: move one cell (smooth slide).
- Click any reachable square: the rivet-bot walks the shortest route there,
  waiting at shut gear-gates.
- R: restart the level. N: new maze (new seed). H: hint. P: pause.
- Buttons: New Foundry, Hint, Restart, Pause, Sound on/off, Level +/−.

## Features

- 6 levels, seeded recursive-backtracker mazes with braided loops.
- Steam vents with shown push directions and firing cycles, rotating
  gear-gates with open/shut timing, collectible cogs powering the exit.
- Fog-of-war minimap, HUD timer / move / cog / map / pressure counters.
- Click-to-walk pathfinding, dead-end feedback, bump feedback, pause.
- WebAudio oscillator sounds only — no audio files, no network requests.
- Deterministic screenshot scenes via `?shot=start|steam|map|win`.

## How to run

Serve `game/` with any static server and open `index.html` in desktop
Chrome, for example:

```
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080/ in the browser. No build step.

## How the screenshots were taken

Each screenshot is a real render of this game's own code in headless
Chrome at 1280×720, driven over the Chrome DevTools Protocol by a capture
script that loads `game/index.html?shot=...` for each scene, waits for the
game to draw, and saves the viewport as a JPEG. The scenes stage a fresh
seeded world and play the real rules forward (scripted moves through the
same step function real play uses, re-planning after every steam push),
so each frame is what real play looks like. No screenshot was edited or
composited.

## How to run main.ts locally

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` there with the kit's `buildDossier` library.

## Structure

- `game/index.html` — page, layout, HUD, panels and buttons.
- `game/src/config.js` — levels, palette and tuning.
- `game/src/rng.js` — seeded random numbers.
- `game/src/maze.js` — maze generation (recursive backtracker + braid).
- `game/src/world.js` — rules: cogs, vents, gear-gates, pressure, win/stall, hints.
- `game/src/input.js` — keyboard, click-to-walk and buttons.
- `game/src/render.js` — main maze canvas drawing.
- `game/src/minimap.js` — fog-of-war map drawing.
- `game/src/audio.js` — WebAudio oscillator sounds.
- `game/src/shots.js` — deterministic `?shot=` scenes.
- `game/src/main.js` — boot, game loop and screen wiring.
- `main.ts` — hand-in program: copies the game and screenshots, writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
