// The match itself, with no drawing and no browser in it: two 5-a-side teams
// on a marked pitch, a ball with friction and lift on shots, dribbling,
// passing, shooting, tackling, sprint stamina, pressing AI, a goalkeeper who
// tracks the ball and dives, kick-offs after goals, a 2-minute clock and a
// full-time result. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (sounds, banners) without the world
// knowing about screens.
//
// Shape of the game (attack direction): home attacks the right-hand goal,
// away attacks the left-hand goal. After a goal the conceding team kicks off
// from the centre spot.

import { AI, BALL, CELEBRATION_SECONDS, FIELD, GOAL, KICKOFF_PAUSE, MATCH_SECONDS, PITCH, PLAYER, TEAM_SIZE } from './config.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_KICK = 4;
export const EVENT_PASS = 8;
export const EVENT_TACKLE = 16;
export const EVENT_SAVE = 32;
export const EVENT_FULLTIME = 64;
export const EVENT_KICKOFF = 128;
export const EVENT_BOUNCE = 256;

const MID_Y = PITCH.y + PITCH.height / 2;
const HOME_GOAL_X = PITCH.x; // away attacks this goal (left)
const AWAY_GOAL_X = PITCH.x + PITCH.width; // home attacks this goal (right)
const TEAM_HOME = 0;
const TEAM_AWAY = 1;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

/** Formation spots (fractions of the pitch, from the team's own goal). */
const FORMATION = [
  { x: 0.06, y: 0.5 }, // goalkeeper
  { x: 0.28, y: 0.22 },
  { x: 0.28, y: 0.78 },
  { x: 0.55, y: 0.38 },
  { x: 0.55, y: 0.62 },
];

function makePlayer(team, index, random) {
  return {
    team, index, number: index + 1,
    x: 0, y: 0, vx: 0, vy: 0,
    homeX: 0, homeY: 0,
    stamina: 100, tackleTimer: 0,
    hasBall: false, diveTimer: 0, diveX: 0, diveY: 0,
    flash: 0,
  };
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < TEAM_SIZE; i += 1) players.push(makePlayer(team, i, random));
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: TEAM_HOME };
  // The crowd sits in neat rows: three rows up top, two down below.
  const crowd = [];
  for (let i = 0; i < 260; i += 1) {
    const top = i % 5 < 3;
    const rows = top ? 3 : 2;
    const row = top ? i % 3 : i % 2;
    crowd.push({
      x: random(), y: (row + 0.5) / rows + (random() - 0.5) * 0.12, hue: Math.floor(random() * 4),
      phase: random() * Math.PI * 2, jump: 0, top,
    });
  }
  const confetti = [];
  for (let i = 0; i < 90; i += 1) {
    confetti.push({ x: 0, y: 0, vx: 0, vy: 0, colour: i % 5, rot: random() * Math.PI * 2, active: false });
  }

  const state = {
    players, ball, crowd, confetti,
    homeScore: 0, awayScore: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff', // kickoff | play | celebrate | fulltime
    phaseTimer: KICKOFF_PAUSE,
    celebrateTeam: TEAM_HOME,
    controlled: 1,
    kickoffTeam: TEAM_HOME,
    goalScorer: null,
    elapsed: 0,
    shotsHome: 0, shotsAway: 0,
    lastEvent: '',
  };

  function formationSpot(p, attackRight) {
    const f = FORMATION[p.index];
    const fx = attackRight ? f.x : 1 - f.x;
    return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + f.y * PITCH.height };
  }

  function placeForKickoff(team) {
    for (const p of players) {
      const attackRight = p.team === TEAM_HOME;
      const spot = formationSpot(p, attackRight);
      p.x = spot.x; p.y = spot.y; p.homeX = spot.x; p.homeY = spot.y;
      p.vx = 0; p.vy = 0; p.stamina = 100; p.tackleTimer = 0; p.hasBall = false; p.diveTimer = 0;
      // The kicking-off team's striker stands on the ball at the centre spot.
      if (p.team === TEAM_HOME && p.index === 3) { p.x = PITCH.x + PITCH.width / 2 - 26; p.y = MID_Y; }
    }
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = MID_Y;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.lastTouch = team;
    for (const p of players) p.hasBall = false;
    const striker = players.find((p) => p.team === team && p.index === 3);
    if (striker) striker.hasBall = true;
    state.controlled = players.indexOf(players.find((p) => p.team === TEAM_HOME && p.index === 3));
  }

  function reset() {
    state.homeScore = 0;
    state.awayScore = 0;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.shotsHome = 0;
    state.shotsAway = 0;
    state.kickoffTeam = TEAM_HOME;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_PAUSE;
    state.lastEvent = '';
    for (const c of confetti) c.active = false;
    placeForKickoff(TEAM_HOME);
  }

  function goalTarget(team) {
    // The goal the given team attacks: centre of the mouth, with a little spread.
    return team === TEAM_HOME
      ? { x: AWAY_GOAL_X, y: MID_Y }
      : { x: HOME_GOAL_X, y: MID_Y };
  }

  function nearestTeammate(p, excludeBallCarrier = false) {
    let best = null;
    let bestD = Infinity;
    for (const q of players) {
      if (q.team !== p.team || q === p) continue;
      if (excludeBallCarrier && q.hasBall) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best;
  }

  function nearestOpponent(p) {
    let best = null;
    let bestD = Infinity;
    for (const q of players) {
      if (q.team === p.team) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best;
  }

  function ballCarrier() {
    return players.find((p) => p.hasBall) ?? null;
  }

  function kickBall(from, tx, ty, speed, lift) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.vz = lift;
    ball.z = Math.max(ball.z, 2);
    ball.lastTouch = from.team;
    for (const p of players) p.hasBall = false;
  }

  function shoot(p, aimY) {
    const target = goalTarget(p.team);
    // Aim across the mouth: the caller's aimY picks the corner, default centre.
    const ty = clamp(aimY ?? target.y, MID_Y - GOAL.halfHeight + 8, MID_Y + GOAL.halfHeight - 8);
    kickBall(p, target.x, ty, BALL.shootSpeed, BALL.shootRise);
    if (p.team === TEAM_HOME) state.shotsHome += 1; else state.shotsAway += 1;
    return EVENT_KICK;
  }

  function pass(p) {
    // Pass to the teammate furthest upfield who is open (not tightly marked).
    let best = null;
    let bestScore = -Infinity;
    for (const q of players) {
      if (q.team !== p.team || q === p || q.index === 0) continue;
      const forward = p.team === TEAM_HOME ? q.x - p.x : p.x - q.x;
      const marker = nearestOpponent(q);
      const markD = marker ? dist(q.x, q.y, marker.x, marker.y) : 999;
      const score = forward * 0.9 + markD * 1.4 - dist(p.x, p.y, q.x, q.y) * 0.25;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) best = nearestTeammate(p);
    if (!best) return 0;
    // Lead the receiver slightly so the pass travels to meet them.
    kickBall(p, best.x + best.vx * 0.25, best.y + best.vy * 0.25, BALL.passSpeed, 0);
    return EVENT_PASS;
  }

  function tackle(p) {
    if (p.tackleTimer > 0) return 0;
    p.tackleTimer = PLAYER.tackleCooldown;
    const carrier = ballCarrier();
    if (!carrier || carrier.team === p.team) return 0;
    if (dist(p.x, p.y, carrier.x, carrier.y) > PLAYER.tackleRadius + 12) return 0;
    // A clean tackle pops the ball loose toward the tackler's own half.
    carrier.hasBall = false;
    const dir = p.team === TEAM_HOME ? 1 : -1;
    ball.vx = dir * 260 + (random() - 0.5) * 160;
    ball.vy = (random() - 0.5) * 260;
    ball.vz = 40;
    ball.lastTouch = p.team;
    return EVENT_TACKLE;
  }

  function startCelebration(team, scorer) {
    state.phase = 'celebrate';
    state.phaseTimer = CELEBRATION_SECONDS;
    state.celebrateTeam = team;
    state.goalScorer = scorer;
    for (const c of crowd) c.jump = 0.6 + random() * 0.9;
    for (const c of confetti) {
      c.active = true;
      c.x = PITCH.x + random() * PITCH.width;
      c.y = PITCH.y + random() * 120;
      c.vx = (random() - 0.5) * 60;
      c.vy = 60 + random() * 90;
    }
  }

  function goal(team, scorer) {
    if (team === TEAM_HOME) state.homeScore += 1; else state.awayScore += 1;
    state.lastEvent = team === TEAM_HOME ? 'Ember Foxes score!' : 'Tide Sharks score!';
    startCelebration(team, scorer);
    return team === TEAM_HOME ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  function fullTime() {
    state.phase = 'fulltime';
    state.phaseTimer = 0;
    for (const p of players) p.hasBall = false;
    return EVENT_FULLTIME;
  }

  function movePlayer(p, dt, mx, my, sprinting) {
    const tired = p.stamina < PLAYER.tiredBelow ? PLAYER.tiredFactor : 1;
    const speed = (sprinting && p.stamina > 0 ? PLAYER.sprintSpeed : PLAYER.walkSpeed)
      * (p.hasBall ? PLAYER.dribbleFactor : 1) * tired;
    p.vx = mx * speed;
    p.vy = my * speed;
    p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
    if (sprinting && (mx !== 0 || my !== 0)) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
    if (p.tackleTimer > 0) p.tackleTimer -= dt;
    if (p.flash > 0) p.flash -= dt;
  }

  /** Where an AI player wants to be: press the carrier, hold shape, or track the goal. */
  function aiTarget(p) {
    const carrier = ballCarrier();
    const attackRight = p.team === TEAM_HOME;
    const spot = formationSpot(p, attackRight);
    // Goalkeeper: stand on the line, tracking the ball, ready to dive.
    if (p.index === 0) {
      const gx = attackRight ? PITCH.x + 14 : PITCH.x + PITCH.width - 14;
      const ty = MID_Y + (ball.y - MID_Y) * AI.keeperTrack;
      return { x: gx, y: clamp(ty, MID_Y - GOAL.halfHeight - 26, MID_Y + GOAL.halfHeight + 26), speed: 1 };
    }
    // If my team has the ball, spread out: make a run upfield.
    if (carrier && carrier.team === p.team) {
      const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
      const push = attackRight ? 46 : -46;
      return { x: clamp(spot.x + shift + push, PITCH.x + 30, PITCH.x + PITCH.width - 30), y: spot.y, speed: 0.8 };
    }
    // Defending: the two nearest outfielders press the carrier, the rest hold shape.
    if (carrier) {
      const d = dist(p.x, p.y, carrier.x, carrier.y);
      const pressers = players
        .filter((q) => q.team === p.team && q.index !== 0)
        .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y))
        .slice(0, 2);
      if (pressers.includes(p) && d < AI.pressRadius * 1.6) {
        return { x: carrier.x, y: carrier.y, speed: AI.chaseSpeed };
      }
      const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.3;
      return { x: clamp(spot.x + shift, PITCH.x + 30, PITCH.x + PITCH.width - 30), y: spot.y, speed: 0.75 };
    }
    return { x: spot.x, y: spot.y, speed: 0.7 };
  }

  function aiAct(p, dt) {
    const carrier = ballCarrier();
    if (!carrier || carrier !== p) return 0;
    // I have the ball: shoot when in range, pass when pressed, else dribble upfield.
    const target = goalTarget(p.team);
    const dGoal = dist(p.x, p.y, target.x, target.y);
    const marker = nearestOpponent(p);
    const markD = marker ? dist(p.x, p.y, marker.x, marker.y) : 999;
    if (dGoal < AI.shootRange && Math.abs(p.y - MID_Y) < 190) {
      const aimY = MID_Y + (random() < 0.5 ? -1 : 1) * (GOAL.halfHeight - 14) * (0.5 + random() * 0.5);
      return shoot(p, aimY);
    }
    if (markD < AI.passUnderPressure && random() < 0.6) return pass(p);
    // Dribble toward the goal I attack, steering around the nearest marker.
    return 0;
  }

  function aiSteer(p, dt) {
    const carrier = ballCarrier();
    let tx;
    let ty;
    let speed = 0.8;
    if (carrier === p) {
      // Dribble upfield, curving away from the nearest marker.
      const dir = p.team === TEAM_HOME ? 1 : -1;
      const marker = nearestOpponent(p);
      let steerY = 0;
      if (marker && dist(p.x, p.y, marker.x, marker.y) < 70) {
        steerY = p.y < marker.y ? -1 : 1;
      }
      tx = p.x + dir * 60;
      ty = p.y + steerY * 50;
      speed = 0.92;
    } else {
      const t = aiTarget(p);
      tx = t.x; ty = t.y; speed = t.speed;
    }
    const dx = tx - p.x;
    const dy = ty - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 6) { movePlayer(p, dt, 0, 0, false); return; }
    movePlayer(p, dt, (dx / len) * speed, (dy / len) * speed, false);
  }

  function keeperDive(p, dt) {
    // A shot is coming at my goal: dive across to cut it off.
    if (p.diveTimer > 0) {
      p.diveTimer -= dt;
      p.x = clamp(p.x + p.diveX * dt, PITCH.x - GOAL.depth, PITCH.x + PITCH.width + GOAL.depth);
      p.y = clamp(p.y + p.diveY * dt, MID_Y - GOAL.halfHeight - 46, MID_Y + GOAL.halfHeight + 46);
      return;
    }
    const myGoalX = p.team === TEAM_HOME ? HOME_GOAL_X : AWAY_GOAL_X;
    const comingAtMe = ball.vx !== 0
      && ((p.team === TEAM_HOME && ball.vx < -260 && ball.x < PITCH.x + 320)
        || (p.team === TEAM_AWAY && ball.vx > 260 && ball.x > PITCH.x + PITCH.width - 320));
    if (comingAtMe && Math.abs(ball.y - p.y) < 130 && ball.z < 60) {
      p.diveTimer = 0.35;
      const dir = ball.y >= p.y ? 1 : -1;
      p.diveX = 0;
      p.diveY = dir * AI.keeperDiveSpeed;
      p.flash = 0.4;
    }
  }

  function updateBall(dt) {
    const carrier = ballCarrier();
    if (carrier) {
      // Dribble: the ball rides just ahead of the carrier.
      const dir = carrier.team === TEAM_HOME ? 1 : -1;
      const tx = carrier.x + dir * 20;
      const ty = carrier.y + 6;
      ball.x += (tx - ball.x) * Math.min(1, dt * 14);
      ball.y += (ty - ball.y) * Math.min(1, dt * 14);
      ball.vx = carrier.vx;
      ball.vy = carrier.vy;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Lift: a shot rises and falls; the shadow stays on the grass.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= BALL.gravity * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    }
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }
    if (speed > BALL.maxSpeed) { ball.vx *= BALL.maxSpeed / speed; ball.vy *= BALL.maxSpeed / speed; }
  }

  function updatePossession() {
    if (ballCarrier()) return;
    // A loose ball is claimed by the first player close enough to control it.
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.diveTimer > 0) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < PLAYER.controlRadius && d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      best.hasBall = true;
      ball.lastTouch = best.team;
      ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    }
  }

  function updateWalls() {
    let bounced = false;
    if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.72; bounced = true; }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) { ball.y = PITCH.y + PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.72; bounced = true; }
    // Behind the goals the ball bounces off the end boards, except through a mouth.
    const inMouth = Math.abs(ball.y - MID_Y) < GOAL.halfHeight;
    if (ball.x < PITCH.x + BALL.radius && !inMouth) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.72; bounced = true; }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius && !inMouth) { ball.x = PITCH.x + PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.72; bounced = true; }
    return bounced;
  }

  function checkGoal() {
    if (ball.z > 26) return 0; // a ball still high over the line has not crossed it
    if (ball.x < PITCH.x - GOAL.depth && Math.abs(ball.y - MID_Y) < GOAL.halfHeight) {
      return goal(TEAM_AWAY, ball.lastTouch === TEAM_AWAY ? players.find((p) => p.hasBall) : null);
    }
    if (ball.x > PITCH.x + PITCH.width + GOAL.depth && Math.abs(ball.y - MID_Y) < GOAL.halfHeight) {
      return goal(TEAM_HOME, null);
    }
    return 0;
  }

  function checkSave() {
    // The keeper smothers a shot: the ball dies at his feet and play goes on.
    for (const p of players) {
      if (p.index !== 0) continue;
      if (p.diveTimer <= 0 && Math.hypot(ball.vx, ball.vy) < 300) continue;
      if (dist(p.x, p.y, ball.x, ball.y) < AI.keeperReach && Math.hypot(ball.vx, ball.vy) > 240) {
        ball.vx *= -0.18;
        ball.vy = (random() - 0.5) * 220;
        ball.vz = 30;
        ball.lastTouch = p.team;
        return EVENT_SAVE;
      }
    }
    return 0;
  }

  function switchControl() {
    // Control follows the home player nearest the ball (the carrier when we have it).
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== TEAM_HOME || p.index === 0) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) state.controlled = players.indexOf(best);
  }

  /**
   * One fixed step. `move` is the controlled player's steering vector,
   * `sprint` the sprint key, `acts` the one-shot action flags from input,
   * `aim` a pitch click (logical coords) or null.
   */
  function step(dt, move, sprint, acts, aim) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === 'fulltime') return 0;
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'play';
      return 0;
    }
    if (state.phase === 'celebrate') {
      state.phaseTimer -= dt;
      for (const c of crowd) if (c.jump > 0) c.jump = Math.max(0, c.jump - dt);
      for (const c of confetti) {
        if (!c.active) continue;
        c.x += c.vx * dt; c.y += c.vy * dt; c.rot += dt * 3;
        if (c.y > PITCH.y + PITCH.height) c.active = false;
      }
      if (state.phaseTimer <= 0) {
        state.kickoffTeam = state.celebrateTeam === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
        placeForKickoff(state.kickoffTeam);
        state.phase = 'kickoff';
        state.phaseTimer = KICKOFF_PAUSE;
        events |= EVENT_KICKOFF;
      }
      return events;
    }

    // Play: the clock runs.
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      return fullTime();
    }

    const controlled = players[state.controlled];
    // The controlled player's one-shot actions.
    if (controlled) {
      if (acts & 4) { // shoot: aim at the corner away from the keeper
        if (controlled.hasBall) {
          const keeper = players.find((p) => p.team !== TEAM_HOME && p.index === 0);
          const awayFromKeeper = keeper && keeper.y >= MID_Y ? -1 : 1;
          events |= shoot(controlled, MID_Y + awayFromKeeper * (GOAL.halfHeight - 14));
        }
      } else if (acts & 8) { // pass
        if (controlled.hasBall) events |= pass(controlled);
      } else if (acts & 16) { // tackle
        events |= tackle(controlled);
      }
    }
    // Mouse aim: a click on the pitch shoots toward that point when we own the ball.
    if (aim && controlled && controlled.hasBall) {
      const target = goalTarget(TEAM_HOME);
      const towardGoal = (aim.x - ball.x) * (target.x - ball.x) > 0;
      if (towardGoal) events |= shoot(controlled, aim.y);
      else events |= pass(controlled);
    }

    // Move everyone: the controlled player by the human, the rest by AI.
    // A diving keeper finishes his dive before the shape logic moves him.
    for (const p of players) {
      if (p === controlled) movePlayer(p, dt, move.x, move.y, sprint);
      else if (p.index === 0) { keeperDive(p, dt); if (p.diveTimer <= 0) aiSteer(p, dt); }
      else aiSteer(p, dt);
    }
    // AI with the ball decides: shoot, pass or dribble.
    const carrier = ballCarrier();
    if (carrier && carrier.team === TEAM_AWAY) events |= aiAct(carrier, dt);
    if (carrier && carrier.team === TEAM_HOME && carrier !== controlled) events |= aiAct(carrier, dt);

    updateBall(dt);
    const save = checkSave();
    if (save) events |= save;
    const goalEvent = checkGoal();
    if (goalEvent) return events | goalEvent;
    if (updateWalls()) events |= EVENT_BOUNCE;
    updatePossession();
    switchControl();
    return events;
  }

  reset();
  return { state, reset, step, placeForKickoff, shoot, pass, tackle, goalTarget, ballCarrier };
}
