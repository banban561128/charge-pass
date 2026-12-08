# charge-pass

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/banban561128/charge-pass/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/banban561128/charge-pass/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Entry for the make.fun competition **"Make the best soccer game"**
(`best-soccer-game-20261207-1600`, $100, deadline 2026-12-08 16:00 UTC).
See the [bounty page](https://make.fun/bounty/best-soccer-game-20261207-1600).

## What it is

**Charge Pass** — a 2D soccer game with one rule: **every completed pass
charges the shot, and losing the ball wipes the charge.** Chain passes to
fill the five-segment charge meter, then shoot: a charged shot is faster,
more accurate, and placed in the far corner. Chase the ball and your legs
go; shape the move and the goal opens up.

- **12 teams, 96 players, 8 stadiums, 4 weathers, 6 formations.** Every
  player has a name and pace / passing / shooting / stamina ratings; every
  team has its own kit, strength and shape.
- **A real match:** 7-a-side, two 75-second halves, a clock that runs
  0:00 to 90:00, a scoreboard, throw-ins, corners, goal kicks, saves, and
  a full-time whistle. A draw in the final goes to penalties.
- **Stamina is real:** sprinting and tackling drain legs; tired players
  run slower and pass worse. Rest, rotate, and pass instead of chasing.
- **Two layers:** play the match, then at half-time open the chalkboard —
  change formation, switch pressing, and bring on your one fresh substitute.
- **A season, not a kickabout:** a 12-team league (three rounds, the other
  ten teams play seeded fixtures of their own), a final for the top two,
  medals for champions, golden boots, playmakers and clean sheets.
- **Sound, synthesized:** whistle, kick thump, crowd bed and goal cheer
  are all WebAudio — no audio files, no network.

## How to play

- **Move:** WASD or arrow keys (you drive the player nearest the ball)
- **Pass:** J / Z / Space — or click a teammate to pass straight to them
- **Shoot:** K / X — power and placement grow with the charge meter
- **Sprint:** hold Shift (drains stamina)
- **Tackle:** L / C when close to the carrier
- **Half-time:** keys 1–6 pick a formation, ← → pick pressing, S subs on
  the bench player, Enter starts the second half

## Run it

The game is plain static files under `game/` — no build step, no network:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in a desktop browser and play. `main.ts`
(Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the kit's vendored
library, as the starter does.

## Screenshots

`1-kickoff.jpg` kickoff, `2-attack.jpg` a charge building in the final
third, `3-goal.jpg` the goal moment, `4-fulltime.jpg` the full-time result
with a mini league table. Each is a real render of the game's own code,
staged by `game/src/shots.js` (`?shot=start|attack|goal|fulltime&seed=1`)
and the autopilot that plays the real rules forward.
