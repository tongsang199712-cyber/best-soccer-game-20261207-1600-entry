# Ember Foxes vs Tide Sharks — Arcade Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/tongsang199712-cyber/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/tongsang199712-cyber/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original five-a-side arcade soccer game, built for the make.fun
best-soccer-game bounty. The Ember Foxes (red) meet the Tide Sharks (blue)
for a 2-minute match under the lights: dribble, pass, shoot, tackle, sprint
— most goals wins, and the crowd lets you know about it.

![Kick-off](screenshots/1-cover.jpg)

## The game

- **A real match:** 5-a-side on a marked pitch (boxes, arcs, centre circle,
  corner arcs), two goals with nets, a ball that rolls, lifts on shots and
  leaves a shadow on the grass, a scoreboard with the clock, and a match
  that ends — full-time panel, result, and a rematch.
- **You control the Foxes:** control follows the Fox nearest the ball, with
  a white ring, a YOU marker and a stamina bar. Sprinting is faster but
  drains stamina; a tired player slows down.
- **The Sharks play back:** two pressers hunt the ball carrier, the rest
  hold their shape, teammates make runs, and the goalkeeper tracks the
  ball along his line and dives at shots.
- **Feel:** passes travel to meet the receiver, shots rise and streak,
  tackles pop the ball loose, the crowd jumps and confetti falls on a goal,
  and the whistle, the kick thump and the goal horn are all synthesised
  live with WebAudio — no audio files, no network.
- **Arcade rules:** the ball stays in play off the boards (no throw-ins),
  kick-off follows every goal, and the clock runs for 2:00.

## How to play

- **WASD / arrow keys** — move
- **Space** — shoot (aimed at the corner away from the keeper)
- **X** — pass to the most open teammate upfield
- **C** — tackle when close to their carrier
- **Shift** — sprint (drains stamina)
- **Click the pitch** — shoot at the corner you click
- **P / Esc** — pause · **Space / click** — kick off, restart after full time

**Goal:** outscore the Sharks before the 2:00 clock runs out.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/index.html` plus its own files under
`game/` is the whole game. `?duration=S` sets the match length (default
120 s) and `?seed=N` fixes the crowd and the AI's dice.

## Screenshots

- `1-cover.jpg` — kick-off: both teams set, ball on the spot, 0–0, 2:00
- `2-play.jpg` — open midfield play
- `3-goal.jpg` — GOAL! banner, confetti, crowd celebration
- `4-fulltime.jpg` — full time: result, scoreline and shots tally

See `selftest-results.md` for the headless-Chromium playthrough (real
keyboard input: possession, a shot, a goal scored, full time, restart —
zero console errors) and `benchmark-review.md` for the screenshot
comparison against our prior entries.

## License

MIT — see `LICENSE`.
