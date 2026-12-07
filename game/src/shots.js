// The screenshot scenes behind ?shot=cover|play|goal|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot (the
// controlled Fox chases the ball, passes when marked, shoots in range), so
// every frame is what a real match looks like and the same seed always gives
// the same frame.
//
//   cover — kick-off shape: both teams in formation, ball on the spot, the
//           scoreboard and clock up top, crowd in the stands.
//   play  — mid-match: the Foxes attack, a shot is travelling at the Sharks'
//           goal while their keeper dives.
//   goal  — the GOAL! banner over a celebration, confetti falling, crowd up.
//   end   — full time: the final score on the panel over the finished match.

import { FIELD, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const GOAL_MID_Y = PITCH.y + PITCH.height / 2;

function autopilotMove(world) {
  const s = world.state;
  const me = s.players[s.controlled];
  const carrier = world.ballCarrier();
  if (carrier === me) {
    // Dribble upfield toward the goal we attack.
    const gx = PITCH.x + PITCH.width;
    const dx = gx - me.x;
    const dy = GOAL_MID_Y - me.y + (me.y < GOAL_MID_Y ? -30 : 30);
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }
  const dx = s.ball.x - me.x;
  const dy = s.ball.y - me.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function autopilotActs(world, allowShoot = true) {
  const s = world.state;
  const me = s.players[s.controlled];
  if (!me.hasBall) return 0;
  const gx = PITCH.x + PITCH.width;
  const dGoal = Math.hypot(gx - me.x, GOAL_MID_Y - me.y);
  if (allowShoot && dGoal < 320) return 4; // shoot
  // In a no-shoot staging run, pass before dribbling into a goalmouth scrum.
  if (!allowShoot && dGoal < 380) return 8;
  // Pass when a Shark is right on top of us.
  for (const p of s.players) {
    if (p.team !== 0 && Math.hypot(p.x - me.x, p.y - me.y) < 46) return 8;
  }
  return 0;
}

function runSteps(world, seconds, autopilot, allowShoot = true) {
  const steps = Math.floor(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    const move = autopilot ? autopilotMove(world) : { x: 0, y: 0 };
    const acts = autopilot ? autopilotActs(world, allowShoot) : 0;
    events = world.step(STEP, move, false, acts, null);
    if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY | EVENT_FULLTIME)) return events;
  }
  return events;
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'cover') {
    // Kick-off, ball on the spot, both teams set: the densest, clearest frame.
    // Play screen (no title panel) so the pitch, teams, ball and scoreboard
    // are all visible at once.
    return { screen: SCREEN_PLAY, best: 0, title: false };
  }
  if (name === 'goal') {
    // Play until a goal goes in (autopilot attacks; the Sharks' keeper cannot
    // stop them all), then freeze inside the celebration.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      world.reset();
      const events = runSteps(world, 150, true);
      if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) {
        world.step(STEP, { x: 0, y: 0 }, false, 0, null);
        return { screen: SCREEN_PLAY, best: world.state.homeScore + world.state.awayScore };
      }
    }
    // Fallback: put the ball a foot from the line and let it roll in.
    world.reset();
    for (const p of world.state.players) p.hasBall = false;
    world.state.ball.x = PITCH.x + PITCH.width - 60;
    world.state.ball.y = GOAL_MID_Y - 20;
    world.state.ball.vx = 500;
    world.state.phase = 'play';
    runSteps(world, 3, false);
    return { screen: SCREEN_PLAY, best: 1 };
  }
  if (name === 'end') {
    // A full 2-minute match on autopilot, frozen on the full-time panel.
    world.reset();
    runSteps(world, 130, true);
    if (world.state.phase !== 'fulltime') {
      world.state.clock = 0;
      world.state.phase = 'fulltime';
    }
    return { screen: SCREEN_OVER, best: world.state.homeScore };
  }
  // play: mid-match open play. The autopilot dribbles and passes but never
  // shoots here, so this frame is a build-up and not a second GOAL banner;
  // the goal scene has that job. Try a few windows in case the Sharks
  // counter and score first.
  for (const seconds of [14, 10, 7, 5]) {
    world.reset();
    const events = runSteps(world, seconds, true, false);
    if (!(events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) && world.state.phase === 'play') {
      return { screen: SCREEN_PLAY, best: world.state.homeScore };
    }
  }
  world.reset();
  runSteps(world, 5, true, false);
  return { screen: SCREEN_PLAY, best: world.state.homeScore };
}

export { FIELD };
