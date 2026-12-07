# Benchmark review — Ember Foxes vs Tide Sharks

Compared 2026-12-07 (before submission) against our own prior best-X-game
entries' screenshots, judged as the AI judge would: first glance, highlights
visible, UI clean. The judge's criteria in order: a complete soccer game in
the screenshots, fun/depth, feel/polish, look/originality, code structure.

## What I compared against
- `best-cooking-game-20261125-0137/screenshots/1-play.jpg` — the strongest
  prior at first glance: bright, dense, every station labelled, warm palette,
  immediately reads as a playable game. The bar for first-glance density.
- `best-point-and-click-game-20261206-2000/screenshots/1-cover.jpg` — warm,
  story-dense cottage scene with a clear focal triangle (lamp → chart →
  fireplace/Bram), dialogue line and inventory; darker by design, and its
  own review notes the upper corners are still plain planks.
- The starter's `1-start.jpg` (Block Dodger): flat, sparse, one paddle and
  falling blocks — the floor, not the bar.

## Gaps found in the first screenshots (and what I changed)
1. **Play shot duplicated the goal shot** — the autopilot scored ~3 s after
   kick-off, so `2-play.jpg` was byte-identical to the GOAL! frame. Fixed:
   the play scene's autopilot now dribbles and passes but never shoots (and
   passes before dribbling into a goalmouth scrum), so 2-play is open
   midfield play and 3-goal keeps the celebration.
2. **The diving keeper flew out of the goal** — a 0.55 s dive at 470 px/s
   carried him ~260 px, leaving him as a blue blob outside the box in the
   goal/full-time frames. Fixed: dive shortened to 0.35 s at 340 px/s,
   clamped to the mouth, and the shape logic no longer fights the dive.
3. **Scoreboard team names clipped by the coloured blocks** — "Ember Foxes"
   / "Tide Sharks" ended right at the FOX/SHK blocks and the last letter
   touched them. Fixed: names moved 28 px clear of the board, 16 px type.
4. **Kick-off strikers overlapped** — both Fox strikers stood on the ball,
   hiding it. Fixed: only #4 stands on the spot; #5 takes his formation
   place.
5. **Crowd read as scattered blobs** — uniform-random dots clumped in the
   stands. Fixed: the crowd now sits in rows (three up top, two below),
   so the stands read as stands.
6. **Wrong-context hint line** — "Chase the loose ball!" showed under the
   GOAL! banner and the FULL TIME panel. Fixed: the hint is suppressed
   during celebrations and on the full-time screen.
7. **"Best 1" on the full-time panel** — the third line mixed a best-goals
   number into the shots tally and read as a typo. Fixed: the line is now
   just the shots tally.

## Second comparison (after fixes)
- Cover vs cooking: cooking is still denser wall-to-wall, but the cover now
  shows every item of criterion 1 in one frame — striped marked pitch with
  both boxes and arcs, two goals with nets, two 5-a-side teams in readable
  red/blue kits with numbers, the ball on the spot, a big scoreboard with
  the 2:00 clock, crowd in rows and ad boards — which the cooking shot
  does not have to do. At screenshot scale the pitch reads instantly as
  soccer; the open green is the game, not empty space.
- Cover vs point-and-click: brighter and more immediately readable as a
  game (scoreboard + clock + ball + both teams in one glance); the keeper
  cover is moodier and more detailed per object, but its story needs
  reading while soccer needs none.
- Goal shot vs priors: the GOAL! banner + confetti + jumping crowd is the
  strongest single payoff frame of the three entries — the criterion-3
  "crowd reacts" moment is visible, not just claimed.
- Full-time shot: the panel shows the result, the scoreline and the shots
  tally over the finished match with the 0:00 clock — the match-can-end
  proof is in the frame.
- Verdict: at or above mid-field look for this bounty. Remaining known
  weakness: the players are flat circles with numbers (readable, not
  detailed sprites) and the pitch's left/right thirds are open green by
  design — acceptable at screenshot scale, not worth another rebuild pass
  before the 22:00 UTC round-1 cutoff.
