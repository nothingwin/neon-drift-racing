# NEON DRIFT RACING

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/nothingwin/neon-drift-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/nothingwin/neon-drift-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original top-down neon arcade racer for make.fun's best-racing-game bounty
(`best-racing-game-20261202-2000`). No borrowed names, art, music or levels —
every circuit, driver, sound and line of code is original.

## The game

Six drivers, three laps, first to the line wins. You start last (P6) on the
grid and fight forward through five AI rivals who brake for corners, make
mistakes and rubber-band just enough to keep the field close for a whole race.

- **3 original circuits** — Neon Bay Loop (fast sweepers), Harbor Serpent
  (S-curves that reward braking early) and Volcano Ridge (long straights, one
  hairpin). Each has its own shape, grip and length.
- **6 drivers, 6 cars** — distinct colours, silhouettes and stats. You drive
  the cyan VEX-9.
- **Drift boost** — steer hard at speed to slide; drifting fills the boost
  meter and scores points, Space spends it for a top-speed burst.
- **Real race rules** — lap counter, live positions, lap timer, best lap,
  checkpoints that stop shortcut laps, car-to-car collisions, off-track
  slowdown, points table and a results screen.
- **Feel** — countdown lights, synth engine hum pitched by speed, skid noise,
  a bass-and-hats groove, particles, sparks, screen shake and big event
  callouts (GO!, OVERTAKE!, DRIFT BOOST!, FINAL LAP!).
- **Meta** — best lap and best race time per circuit saved in localStorage,
  shown on the title screen's track cards.

## Controls

- **WASD / arrow keys** — drive (Up accelerate, Down brake/reverse, Left/Right steer)
- **Space** — boost (needs meter charge; drifting fills it)
- **P / Esc** — pause · **M** — mute · mouse — all menus are clickable

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files.

## Screenshots

Four staged peak moments, rendered from the game's own code in headless
Chromium at 1024×640 (`?shot=1..4`, deterministic with `?seed=`):

1. `1-start.jpg` — the start: all six cars packed on the grid, lights out.
2. `2-drift.jpg` — drift boost through the Harbor Serpent S-curves.
3. `3-overtake.jpg` — overtake on the final lap of Volcano Ridge.
4. `4-finish.jpg` — the finish: results table, player takes the win.

## Layout

```
game/
  index.html            page + canvas
  src/
    config.js           tracks, drivers, tuning numbers
    track.js            Catmull-Rom racing line, (s, d) track space
    input.js            keyboard / mouse / touch, one input state
    engine.js           race sim: physics, drift, laps, collisions
    ai.js               rival drivers: racing line, braking, rubber-band
    render.js           canvas drawing: track, cars, HUD, callouts
    audio.js            WebAudio synth: engine, skid, SFX, music loop
    ui.js               title / track select / pause / results screens
    scenes.js           staged ?shot= scenes for the screenshots
    storage.js          localStorage best laps + race times
    main.js             bootstrap + screen state machine + game loop
main.ts                 hands game/ + screenshots/ in, writes dossier.json
                        and build-info.json
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's vendored `buildDossier`, plus `build-info.json`
(module breakdown and screenshot list, computed at runtime).

## License

MIT — see LICENSE.

<sub>Entered on [make.fun](https://make.fun/?ref=pn530k17&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
<!-- entered on make.fun: best-racing-game-20261202-2000 -->
