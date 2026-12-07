// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 pitch is scaled to fit the window and centred. Flat shapes
// and canvas text: mown stripes, marked areas, two goals with nets, a crowd
// that jumps when a goal goes in, a big scoreboard with the clock, players
// in readable kits with numbers, and a ball that reads at speed (white with
// dark panels, a shadow on the grass, and it grows as a shot lifts it).

import { FIELD, FONT, GOAL, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MID_Y = PITCH.y + PITCH.height / 2;
const MID_X = PITCH.x + PITCH.width / 2;
const CROWD_COLOURS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Logical pitch coords -> screen pixels (for the mouse-aim mapping). */
  function toLogical(sx, sy) {
    return { x: (sx - view.x) / view.scale, y: (sy - view.y) / view.scale };
  }

  function drawStands(state) {
    // Top and bottom stands, packed with a seeded crowd; they jump on goals.
    context.fillStyle = PALETTE.standTop;
    context.fillRect(0, 0, FIELD.width, PITCH.y - 14);
    context.fillStyle = PALETTE.standBottom;
    context.fillRect(0, PITCH.y + PITCH.height + 14, FIELD.width, FIELD.height - PITCH.y - PITCH.height - 14);
    context.fillStyle = 'rgba(255,255,255,0.14)';
    context.fillRect(0, PITCH.y - 14, FIELD.width, 4);
    context.fillRect(0, PITCH.y + PITCH.height + 10, FIELD.width, 4);
    for (const fan of state.crowd) {
      const top = fan.top ?? fan.y < 0.5;
      const x = 24 + fan.x * (FIELD.width - 48);
      const baseY = top ? 14 + fan.y * (PITCH.y - 34) : PITCH.y + PITCH.height + 26 + fan.y * 34;
      const jump = fan.jump > 0 ? Math.sin(fan.jump * 9) * 5 * fan.jump : 0;
      context.fillStyle = CROWD_COLOURS[fan.hue];
      context.beginPath();
      context.arc(x, baseY - jump, 4.2, 0, Math.PI * 2);
      context.fill();
    }
    // Advertising boards along the touchlines.
    const boards = ['EMBER COLA', 'TIDE ENERGY', 'FOX SPORTS', 'SHARK BOOTS', 'MAKE.FUN CUP'];
    context.textBaseline = 'middle';
    for (let i = 0; i < boards.length; i += 1) {
      const bx = PITCH.x + 30 + i * ((PITCH.width - 60) / boards.length);
      context.fillStyle = i % 2 === 0 ? '#0b3d1e' : '#123f6b';
      context.fillRect(bx, PITCH.y + PITCH.height + 2, (PITCH.width - 60) / boards.length - 8, 10);
      text(boards[i], bx + ((PITCH.width - 60) / boards.length - 8) / 2, PITCH.y + PITCH.height + 7, 8, '#ffffff', 'center');
    }
  }

  function drawPitch() {
    // Mown stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      context.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle + spot.
    context.beginPath();
    context.moveTo(MID_X, PITCH.y);
    context.lineTo(MID_X, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(MID_X, MID_Y, 74, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(MID_X, MID_Y, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const bx = left ? PITCH.x : PITCH.x + PITCH.width - 150;
      context.strokeRect(bx, MID_Y - 132, 150, 264);
      const sx = left ? PITCH.x : PITCH.x + PITCH.width - 62;
      context.strokeRect(sx, MID_Y - 72, 62, 144);
      context.beginPath();
      context.arc(left ? PITCH.x + 104 : PITCH.x + PITCH.width - 104, MID_Y, 3.5, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      const arcX = left ? PITCH.x + 150 : PITCH.x + PITCH.width - 150;
      context.arc(arcX, MID_Y, 58, left ? -Math.PI / 3 : Math.PI * 2 / 3, left ? Math.PI / 3 : Math.PI * 4 / 3);
      context.stroke();
    }
    // Corner arcs.
    context.lineWidth = 2;
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, Math.PI * 1.5],
      [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5, Math.PI * 2],
    ]) {
      context.beginPath();
      context.arc(cx, cy, 14, a0, a1);
      context.stroke();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      // Net: pale mesh behind the mouth.
      context.fillStyle = 'rgba(255,255,255,0.16)';
      context.fillRect(gx, MID_Y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        context.beginPath();
        context.moveTo(gx + (i * GOAL.depth) / 5, MID_Y - GOAL.halfHeight);
        context.lineTo(gx + (i * GOAL.depth) / 5, MID_Y + GOAL.halfHeight);
        context.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        context.beginPath();
        context.moveTo(gx, MID_Y - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 6);
        context.lineTo(gx + GOAL.depth, MID_Y - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 6);
        context.stroke();
      }
      // Posts and crossbar.
      context.fillStyle = '#ffffff';
      context.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.width, MID_Y - GOAL.halfHeight - 3, 4, 6);
      context.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.width, MID_Y + GOAL.halfHeight - 3, 4, 6);
      context.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.width, MID_Y - GOAL.halfHeight - 3, 4, GOAL.halfHeight * 2 + 6);
    }
  }

  function drawPlayer(p, controlled) {
    const isHome = p.team === 0;
    const kit = isHome ? PALETTE.home : PALETTE.away;
    const dark = isHome ? PALETTE.homeDark : PALETTE.awayDark;
    const trim = isHome ? PALETTE.homeTrim : PALETTE.awayTrim;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(p.x + 2, p.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Diving keeper stretches sideways.
    if (p.diveTimer > 0) {
      context.save();
      context.translate(p.x, p.y);
      context.rotate(p.diveY >= 0 ? 0.5 : -0.5);
      context.fillStyle = kit;
      context.beginPath();
      context.ellipse(0, 0, PLAYER.radius + 8, PLAYER.radius - 3, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = dark;
      context.fillRect(-PLAYER.radius - 8, -3, (PLAYER.radius + 8) * 2, 6);
      context.restore();
    } else {
      // Kit: circle with trim ring, number, and a little head.
      context.fillStyle = kit;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = trim;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius - 1.5, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#ffd9b0';
      context.beginPath();
      context.arc(p.x, p.y - 4, 6, 0, Math.PI * 2);
      context.fill();
      text(String(p.number), p.x, p.y + 11, 13, '#ffffff', 'center', '700');
    }
    // Controlled player: bright ring + stamina bar.
    if (controlled) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
      context.stroke();
      text('YOU', Math.max(30, Math.min(FIELD.width - 30, p.x)), p.y - PLAYER.radius - 14, 12, '#ffffff', 'center', '800');
      // Stamina bar under the player.
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(p.x - 20, p.y + PLAYER.radius + 8, 40, 6);
      context.fillStyle = p.stamina > 30 ? PALETTE.gold : '#ff5c5c';
      context.fillRect(p.x - 19, p.y + PLAYER.radius + 9, 38 * (p.stamina / 100), 4);
    }
  }

  function drawBall(state) {
    const b = state.ball;
    // Shadow stays on the grass; the ball rises above it on shots.
    const lift = b.z * 0.35;
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(b.x, b.y + 4, 9, 3.5, 0, 0, Math.PI * 2);
    context.fill();
    const r = 9 + b.z * 0.02;
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(b.x, b.y - lift, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#22242a';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(b.x, b.y - lift, r, 0, Math.PI * 2);
    context.stroke();
    // Pentagon panels so the ball reads while it moves.
    context.fillStyle = PALETTE.ballPanel;
    context.beginPath();
    context.arc(b.x, b.y - lift, 3.2, 0, Math.PI * 2);
    context.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + (state.elapsed * 2);
      context.beginPath();
      context.arc(b.x + Math.cos(a) * 6.4, b.y - lift + Math.sin(a) * 6.4, 1.8, 0, Math.PI * 2);
      context.fill();
    }
    // Speed streak on a hard shot.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 420) {
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(b.x - (b.vx / speed) * 26, b.y - lift - (b.vy / speed) * 26);
      context.lineTo(b.x - (b.vx / speed) * 8, b.y - lift - (b.vy / speed) * 8);
      context.stroke();
    }
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      if (!c.active) continue;
      context.save();
      context.translate(c.x, c.y);
      context.rotate(c.rot);
      context.fillStyle = PALETTE.confetti[c.colour];
      context.fillRect(-4, -2, 8, 4);
      context.restore();
    }
  }

  function drawScoreboard(state) {
    const bw = 560;
    const bx = (FIELD.width - bw) / 2;
    const by = 10;
    const bh = 52;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(bx, by, bw, bh, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    // Home block.
    context.fillStyle = PALETTE.home;
    context.beginPath();
    context.roundRect(bx + 6, by + 6, 150, bh - 12, 6);
    context.fill();
    text(TEAMS.home.short, bx + 81, by + 34, 20, '#ffffff', 'center', '800');
    // Away block.
    context.fillStyle = PALETTE.away;
    context.beginPath();
    context.roundRect(bx + bw - 156, by + 6, 150, bh - 12, 6);
    context.fill();
    text(TEAMS.away.short, bx + bw - 81, by + 34, 20, '#ffffff', 'center', '800');
    // Score, big.
    text(`${state.homeScore}  –  ${state.awayScore}`, FIELD.width / 2, by + 36, 30, '#ffffff', 'center', '800');
    // Clock under the score.
    text(fmtClock(state.clock), FIELD.width / 2, by + bh - 4, 13, PALETTE.gold, 'center', '700');
    // Full team names at the board's sides, clear of the coloured blocks.
    text(TEAMS.home.name, bx - 28, by + 34, 16, '#ffffff', 'right', '700');
    text(TEAMS.away.name, bx + bw + 28, by + 34, 16, '#ffffff', 'left', '700');
    // Shots tally, small, under the board's left.
    text(`Shots  ${state.shotsHome} : ${state.shotsAway}`, bx + 4, by + bh + 16, 13, PALETTE.muted, 'left');
  }

  function drawHint(state) {
    if (state.phase === 'celebrate') return; // the GOAL banner speaks instead
    const carrier = state.players.find((p) => p.hasBall);
    let hint = '';
    if (state.phase === 'kickoff') hint = 'KICK-OFF…';
    else if (carrier && carrier.team === 0) hint = 'SPACE shoot  •  X pass  •  SHIFT sprint  •  click pitch to aim a shot';
    else if (carrier) hint = 'They have the ball — get close and press C to tackle!';
    else hint = 'Chase the loose ball!';
    text(hint, FIELD.width / 2, FIELD.height - 12, 16, PALETTE.muted, 'center');
  }

  function drawGoalBanner(state) {
    const team = state.celebrateTeam === 0 ? TEAMS.home : TEAMS.away;
    context.fillStyle = 'rgba(8,26,14,0.55)';
    context.fillRect(0, 210, FIELD.width, 150);
    text('GOAL!', FIELD.width / 2, 300, 96, PALETTE.gold, 'center', '900');
    text(`${team.name}  ${state.homeScore} – ${state.awayScore}`, FIELD.width / 2, 342, 30, '#ffffff', 'center', '800');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 34 + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 52, accent || '#ffffff', 'center', '900');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 34, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center', '700');
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(state);
    drawPitch();
    drawGoals();
    for (const p of state.players) drawPlayer(p, screen === SCREEN_PLAY && state.players.indexOf(p) === state.controlled);
    drawBall(state);
    drawConfetti(state);
    drawScoreboard(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBER FOXES  vs  TIDE SHARKS', [
        'Five-a-side arcade soccer — 2-minute match, most goals wins.',
        'Move with WASD or arrows • SPACE shoot • X pass • C tackle • SHIFT sprint',
        'Click the pitch to aim a shot at the corner you click. Stamina drains on sprint.',
        best > 0 ? `Best result so far: ${best}` : 'First to the ball wins it. The crowd loves a goal.',
      ], 'Press SPACE or click to kick off', PALETTE.gold);
      return;
    }
    if (screen === SCREEN_PLAY) drawHint(state);
    if (state.phase === 'celebrate') drawGoalBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The clock is stopped. The crowd is waiting.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const result = state.homeScore > state.awayScore ? 'FOXES WIN!' : state.homeScore < state.awayScore ? 'SHARKS WIN!' : 'IT\'S A DRAW!';
      const accent = state.homeScore > state.awayScore ? PALETTE.gold : state.homeScore < state.awayScore ? '#7fd4ff' : '#ffffff';
      drawPanel('FULL TIME', [
        result,
        `${TEAMS.home.name} ${state.homeScore} – ${state.awayScore} ${TEAMS.away.name}`,
        `Shots ${state.shotsHome} : ${state.shotsAway}`,
      ], 'Press SPACE or click for a rematch', accent);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, fmtClock };
}
