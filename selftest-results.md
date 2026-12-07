# Self-test results — Ember Foxes vs Tide Sharks

Run: `node serve.ts --port 8080` + `node selftest.mjs` (headless Chromium
over CDP, 1280x720, real keyboard input). Last run 2026-12-07 16:53 UTC:
**SELFTEST PASSED** — every check below passed, zero console errors.

## Staged screenshots (real renders of the game's own code)
- `1-cover.jpg` staged, 70.0 KiB (<= 256 KiB) — kick-off: both teams in
  formation, ball on the spot, scoreboard 0–0, clock 2:00.
- `2-play.jpg` staged, 70.7 KiB — open midfield play, 0–0, clock 1:48.
- `3-goal.jpg` staged, 83.8 KiB — GOAL! banner, confetti, crowd up, 1–0.
- `4-fulltime.jpg` staged, 88.0 KiB — FULL TIME panel, Foxes win 1–0, 0:00.

## Playthrough (real keyboard input, 45-second match, seed 7)
- Game handle `window.__game` exists; title screen shows on load.
- Space starts the match (title → kick-off → play).
- Controlled player took possession (dribbled with the ball).
- Took a shot on goal (Space, aimed at the far corner from the keeper).
- **Scored a goal with real input: 1–0** (Foxes).
- Match reached full time: final score **1–1** (Sharks equalised), shots 1.
- Full-time screen shows the result (FULL TIME panel, scoreline, shots).
- Space restarts after full time (full-time → play).
- Zero console errors and zero uncaught exceptions across all scenes and
  the whole playthrough.

## What was played, step by step
1. Loaded `/?duration=45&seed=7`, saw the title panel, pressed Space.
2. Steered the controlled Fox to the ball with the arrow keys, tackled
   (C) when the Sharks had it, dribbled upfield, shot from inside 300 px
   and scored; the GOAL! banner, confetti and crowd celebration fired.
3. Kept playing (chase/tackle/shoot loop) until the clock hit 0:00 and the
   FULL TIME panel appeared, then pressed Space and a new match kicked off.

## Notes
- The self-test drives the game through CDP `Input.dispatchKeyEvent`
  (real keydown/keyup the game's own input handler reads) and reads state
  only through the `window.__game` handle the game exposes; no game state
  is ever set directly by the test.
- Match length is a real feature: `?duration=S` sets the clock (default
  120 s); the test uses 45 s so full time arrives inside the run.
