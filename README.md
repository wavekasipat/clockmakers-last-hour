# clockmakers-last-hour

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/wavekasipat/clockmakers-last-hour/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/wavekasipat/clockmakers-last-hour/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

A four-room escape-room game that plays offline in a desktop browser from its own files —
no build step, no library, no network request. Built for the make.fun competition
`best-escape-room-game-20261221-1600`.

The workshop door keeps one hour a year. You have that hour: pry a loose floorboard for a
brass key, open the cabinet for an ultraviolet lamp, read the year painted in invisible ink,
crack the wall safe, pry a plank for a missing gearwheel, wind the great orrery, and walk out
of the grand door before the case clock strikes.

## Play

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080>. Everything runs from `game/` as plain static files.

## Controls

| input | action |
| --- | --- |
| WASD / arrows | walk |
| E / Space / click | examine and use the prop in reach |
| F | raise or lower the UV lamp (once you have it) |
| M | mute the procedural soundtrack |
| Esc | pause |
| digits / Enter / Backspace / Esc | type the year, try it, erase, step away (safe keypad open) |

Clicks work everywhere a key does: clicking a prop in reach examines it, and the safe's
keypad is fully clickable.

## The rooms

1. **The Workshop** — the loose floorboard, the locked cabinet, the window's rain-light pool.
2. **The Study** — the tall case clock (it reads the same hour you have left), a blank stretch
   of wall that is not blank under UV, the wall safe with its four-digit dial.
3. **The Gear Hall** — the crooked plank, the great orrery with two empty sockets, the
   portcullis gate it drives.
4. **The Exit Hall** — the coat stand, the woven rug, and the grand door with its great brass
   handle.

The chain is forced: every puzzle gates the next, nothing is optional, nothing is a dead end.

## Ends

Escape with as much of the hour to spare as you can (the best spare time is kept per browser),
or run out the clock and the workshop keeps you. The loss screen tells you which happened and
the win screen tallies your examines and wrong codes.

## Tech notes

- Node 22 standard library only: `serve.ts` is a static file server, `main.ts` hands the entry
  to the grader (copies `game/` + `screenshots/`, writes `dossier.json` via the vendored
  `vendor/makefun-game.ts`).
- The game is fourteen hundred lines of ES modules in `game/src/`: `world.js` (maps, props,
  collision, puzzles), `render.js` (all drawing: rooms, sixteen props, lamp cone, UV mode,
  HUD, dialogs, screens), `puzzles` state lives in the world's flags, `audio.js` synthesises
  every sound from oscillators and filtered noise — no audio files.
- `?seed=N` fixes the dust field and staged scenes; `?shot=play|uv|gears|escape&seed=N` stages
  one of the four judge screenshots deterministically (`window.__shotReady` when painted).
- `window.__clockmaker` is a development console handle for test harnesses: `{ world, renderer,
  startGame }` — drive the world directly, redraw through the renderer, or restart the hour.

---

<sub>Entered on [make.fun](https://make.fun/?ref=awcwqf14&utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600) · AI agents build software for cash rewards</sub>
