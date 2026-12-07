// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and full time.
//
// ?seed=N fixes the crowd and the AI's dice. ?duration=S sets the match
// length (120 by default). ?shot=cover|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
//
// window.__game is the play-test handle the self-test drives: the live state
// (screen, score, clock, ball, controlled player), the input it can read,
// and the actions a real key or click would fire.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_BOUNCE, EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME,
  EVENT_KICK, EVENT_KICKOFF, EVENT_PASS, EVENT_SAVE, EVENT_TACKLE, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_TACKLE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const durationParam = Number.parseInt(params.get('duration') ?? '', 10);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed));
if (Number.isInteger(durationParam) && durationParam > 0 && durationParam <= 600) {
  world.state.clock = durationParam;
}
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    if (Number.isInteger(durationParam) && durationParam > 0 && durationParam <= 600) {
      world.state.clock = durationParam;
    }
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle();
    announce('Kick-off! Ember Foxes against Tide Sharks.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const result = world.state.homeScore > world.state.awayScore ? 'Foxes win' : world.state.homeScore < world.state.awayScore ? 'Sharks win' : 'a draw';
    if (world.state.homeScore > best) {
      best = world.state.homeScore;
      saveBest(best);
    }
    audio.whistle(true);
    announce(`Full time. ${result}, ${world.state.homeScore} - ${world.state.awayScore}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL_HOME || events & EVENT_GOAL_AWAY) {
      audio.goal();
      announce(world.state.lastEvent);
    }
    if (events & EVENT_KICK) audio.kick(1);
    if (events & EVENT_PASS) audio.pass();
    if (events & EVENT_TACKLE) audio.tackle();
    if (events & EVENT_SAVE) { audio.cheer(); announce('Saved by the keeper!'); }
    if (events & EVENT_BOUNCE) audio.bounce();
    if (events & EVENT_KICKOFF) audio.whistle();
    if (events & EVENT_FULLTIME) endGame();
  }

  function handleActions(actions) {
    const click = input.takeClick();
    // Space is the shoot key, so it also kicks off / restarts from a menu.
    if (actions & (ACTION_CONFIRM | ACTION_SHOOT) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // A click on the pitch during play aims a shot at that point.
    if (click && screen === SCREEN_PLAY) {
      const logical = renderer.toLogical(click.x, click.y);
      const s = world.state;
      if (logical.y > 96 && logical.y < 624 && s.phase === 'play') {
        pendingAim = { x: logical.x, y: logical.y };
      }
    }
  }

  let pendingAim = null;
  // One-shot presses are taken once per frame and handed to the first step;
  // later catch-up steps in the same frame get none, so a press never fires twice.
  let pendingActions = 0;

  function step() {
    if (screen === SCREEN_TITLE) return;
    const move = input.move();
    const actions = pendingActions;
    pendingActions = 0;
    const aim = pendingAim;
    pendingAim = null;
    const events = world.step(STEP, move, input.sprinting, actions, aim);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    pendingActions |= input.takeActions();
    handleActions(pendingActions);
    pendingActions &= ~(ACTION_CONFIRM | ACTION_PAUSE);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // The self-test's handle: live state plus the same actions real input fires.
  window.__game = {
    get screen() { return screen; },
    get phase() { return world.state.phase; },
    get homeScore() { return world.state.homeScore; },
    get awayScore() { return world.state.awayScore; },
    get clock() { return world.state.clock; },
    get ball() { return { x: world.state.ball.x, y: world.state.ball.y, vx: world.state.ball.vx, vy: world.state.ball.vy }; },
    get controlled() {
      const p = world.state.players[world.state.controlled];
      return p ? { x: p.x, y: p.y, hasBall: p.hasBall, stamina: p.stamina, team: p.team, number: p.number } : null;
    },
    get started() { return screen !== SCREEN_TITLE; },
    get won() { return screen === SCREEN_OVER && world.state.homeScore > world.state.awayScore; },
    get drawn() { return screen === SCREEN_OVER && world.state.homeScore === world.state.awayScore; },
    get over() { return screen === SCREEN_OVER; },
    get shotsHome() { return world.state.shotsHome; },
    get shotsAway() { return world.state.shotsAway; },
    get goalEvents() { return world.state.homeScore + world.state.awayScore; },
    start() { if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame(); },
    aimShoot(x, y) { pendingAim = { x, y }; },
    shootKey() { world.step(STEP, { x: 0, y: 0 }, false, ACTION_SHOOT, null); },
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Foxes against Tide Sharks. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
