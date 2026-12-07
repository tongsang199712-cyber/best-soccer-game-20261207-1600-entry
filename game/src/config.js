// Every tuning number and colour in one place. The match is played on a
// fixed 1280x720 logical pitch; the renderer scales it to the window, so no
// rule below depends on the screen size.
//
// Teams (all original names, kits and colours):
//   home: Ember Foxes (red/orange) — attacks the right-hand goal.
//   away: Tide Sharks (blue/teal) — attacks the left-hand goal.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the crowd stands. */
export const PITCH = { x: 64, y: 96, width: 1152, height: 528 };
/** Goal mouths, centred on the pitch's middle line. */
export const GOAL = { halfHeight: 62, depth: 26 };

export const STEP = 1 / 60;

/** A full match lasts 2 minutes of clock; ?duration= overrides it (self-test). */
export const MATCH_SECONDS = 120;

/** 5-a-side: one goalkeeper and four outfield players per team. */
export const TEAM_SIZE = 5;

export const PLAYER = {
  radius: 15,
  walkSpeed: 205,
  sprintSpeed: 285,
  /** Sprinting drains stamina; it refills while walking or standing. */
  staminaDrain: 34,
  staminaRegen: 22,
  /** A tired player (stamina under this) moves a little slower. */
  tiredBelow: 25,
  tiredFactor: 0.88,
  /** Ball control radius: inside this the player owns the ball. */
  controlRadius: 22,
  /** How fast the ball carrier can dribble, relative to walking. */
  dribbleFactor: 0.86,
  tackleRadius: 30,
  tackleCooldown: 0.9,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  stopSpeed: 12,
  maxSpeed: 980,
  passSpeed: 430,
  shootSpeed: 760,
  /** A shot lifts the ball: it rises, then falls back to the grass. */
  shootRise: 150,
  gravity: 420,
};

export const AI = {
  /** Opponents press the carrier inside this range; teammates hold shape outside it. */
  pressRadius: 190,
  chaseSpeed: 0.97,
  /** Goalkeeper: how far along the goal line he tracks the ball, and dive speed. */
  keeperTrack: 0.55,
  keeperDiveSpeed: 340,
  keeperReach: 34,
  /** AI shoots when this close to the goal it attacks. */
  shootRange: 330,
  /** AI passes instead of dribbling when a marker is this close. */
  passUnderPressure: 55,
};

/** Seconds the GOAL banner and crowd celebration last before kick-off. */
export const CELEBRATION_SECONDS = 2.6;
/** Seconds between the whistle and the ball going live at kick-off. */
export const KICKOFF_PAUSE = 1.0;

export const PALETTE = {
  backdrop: '#0d2b16',
  standTop: '#123a20',
  standBottom: '#0f331c',
  pitchA: '#2fae4e',
  pitchB: '#2aa147',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  home: '#e8442e',
  homeDark: '#a92a1b',
  homeTrim: '#ffd23f',
  away: '#1f7fe0',
  awayDark: '#14559c',
  awayTrim: '#7fe3ff',
  ball: '#ffffff',
  ballPanel: '#22242a',
  text: '#ffffff',
  muted: '#cfe8d4',
  panel: 'rgba(8, 26, 14, 0.92)',
  panelEdge: '#ffd23f',
  gold: '#ffd23f',
  crowdA: '#ffcf5c',
  crowdB: '#ff8a5c',
  crowdC: '#7fd4ff',
  crowdD: '#ff7fb0',
  confetti: ['#ffd23f', '#ff5c5c', '#7fd4ff', '#8dff6e', '#ff9ff3'],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'ember-foxes-soccer.best';
export const TEAMS = {
  home: { name: 'Ember Foxes', short: 'FOX', colour: PALETTE.home },
  away: { name: 'Tide Sharks', short: 'SHK', colour: PALETTE.away },
};
