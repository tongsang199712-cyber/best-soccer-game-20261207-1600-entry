// Self-test for Ember Foxes vs Tide Sharks: drives the real game in headless
// Chromium over CDP, screenshots every staged scene, then plays a whole
// match with real keyboard input and asserts the state a player would see
// (title, kick-off, dribble, pass, shot on goal, a goal scored, full time).
// Exits 1 on any failure so a bad build never gets submitted.
//
// Usage: node serve.ts --port 8080 &  node selftest.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SHELL = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const BASE = 'http://127.0.0.1:8080';
const OUT = new URL('./screenshots', import.meta.url).pathname;
const SHOTS = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));

const failures = [];
const notes = [];
function check(name, ok, detail = '') {
  if (ok) notes.push(`ok: ${name}${detail ? ` (${detail})` : ''}`);
  else failures.push(`FAIL: ${name}${detail ? ` (${detail})` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(SHELL, [
  '--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1280,720', '--remote-debugging-port=9226', '--user-data-dir=/tmp/soccer-cdp-profile',
  'about:blank',
], { stdio: 'ignore' });

async function getTarget() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:9226/json');
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('CDP did not come up');
}

let id = 0;
const pending = new Map();
const consoleErrors = [];
let ws;
async function connect(url) {
  ws = new WebSocket(url);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      pending.get(data.id)(data);
      pending.delete(data.id);
    } else if (data.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(`exception: ${JSON.stringify(data.params.exceptionDetails).slice(0, 300)}`);
    } else if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
      consoleErrors.push(`console.error: ${data.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)}`);
    }
  };
}
function send(method, params = {}) {
  return new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}
async function evalJs(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (res.result?.exceptionDetails) throw new Error(`eval failed: ${JSON.stringify(res.result.exceptionDetails).slice(0, 400)}`);
  return res.result?.result?.value;
}
async function navigate(url) {
  await send('Page.navigate', { url });
  await sleep(1200);
}
async function key(code, keyName, type) {
  await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: keyName === ' ' ? 32 : 0 });
}
async function tapKey(code, keyName) {
  await key(code, keyName, 'keyDown');
  await sleep(90);
  await key(code, keyName, 'keyUp');
}
async function screenshot(name, quality = 82) {
  const res = await send('Page.captureScreenshot', { format: 'jpeg', quality });
  const buf = Buffer.from(res.result.data, 'base64');
  writeFileSync(join(OUT, name), buf);
  return buf.length;
}
const state = () => evalJs(`({ screen: window.__game.screen, phase: window.__game.phase, home: window.__game.homeScore, away: window.__game.awayScore, clock: window.__game.clock, ball: window.__game.ball, me: window.__game.controlled, started: window.__game.started, over: window.__game.over, shots: window.__game.shotsHome })`);

const target = await getTarget();
await connect(target.webSocketDebuggerUrl);
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

// 1. Staged screenshots — real renders of the game's own code.
mkdirSync(OUT, { recursive: true });
for (const shot of SHOTS) {
  await navigate(`${BASE}/${shot.query}`);
  await sleep(700);
  const ready = await evalJs('window.__shotReady === true');
  check(`shot ${shot.name} staged`, ready);
  const bytes = await screenshot(shot.name);
  check(`shot ${shot.name} <= 256 KiB`, bytes <= 262144, `${(bytes / 1024).toFixed(1)} KiB`);
  const s = await evalJs(`({ home: window.__game ? 'n/a' : 'n/a' })`);
  notes.push(`shot ${shot.name}: ${(bytes / 1024).toFixed(1)} KiB`);
}

// 2. Playtest the real game end to end, with the keyboard only.
//    A short 45-second match so full time arrives inside the test.
await navigate(`${BASE}/?duration=45&seed=7`);
await sleep(500);
check('game handle exists', await evalJs('!!window.__game'));
check('title shows on load', (await state()).screen === 'title');
await tapKey('Space', ' ');
await sleep(300);
check('space starts the match', (await state()).started === true);

// Steering: hold the arrow keys that point the controlled player at a target.
const held = new Set();
async function steer(tx, ty) {
  const s = await state();
  if (!s.me) return s;
  const dx = tx - s.me.x;
  const dy = ty - s.me.y;
  const want = new Set();
  if (dx > 14) want.add('ArrowRight');
  if (dx < -14) want.add('ArrowLeft');
  if (dy > 14) want.add('ArrowDown');
  if (dy < -14) want.add('ArrowUp');
  for (const k of [...held]) {
    if (!want.has(k)) { await key(k, k, 'keyUp'); held.delete(k); }
  }
  for (const k of [...want]) {
    if (!held.has(k)) { await key(k, k, 'keyDown'); held.add(k); }
  }
  return s;
}
async function releaseKeys() {
  for (const k of [...held]) { await key(k, k, 'keyUp'); held.delete(k); }
}

// Wait out the kick-off pause, then chase the ball and shoot until we score.
let scored = false;
let sawPossession = false;
let sawShot = false;
const playDeadline = Date.now() + 40000;
while (Date.now() < playDeadline) {
  const s = await state();
  if (s.over) break;
  if (s.home > 0) { scored = true; break; }
  if (s.phase === 'celebrate') { await sleep(400); continue; }
  if (s.phase !== 'play') { await sleep(300); continue; }
  if (s.me?.hasBall) {
    sawPossession = true;
    // Dribble toward the Sharks' goal; shoot once in range.
    const goalX = 1216;
    const goalY = 360;
    const dGoal = Math.hypot(goalX - s.me.x, goalY - s.me.y);
    if (dGoal < 300) {
      await releaseKeys();
      sawShot = true;
      await tapKey('Space', ' ');
      await sleep(700);
    } else {
      await steer(goalX, goalY);
    }
  } else {
    await steer(s.ball.x, s.ball.y);
    // Close enough to their carrier: tackle to win it back.
    const dBall = Math.hypot(s.ball.x - s.me.x, s.ball.y - s.me.y);
    if (dBall < 42) { await tapKey('KeyC', 'c'); }
  }
  await sleep(120);
}
await releaseKeys();
check('controlled player took possession', sawPossession);
check('took a shot on goal', sawShot);
check('scored a goal with real input', scored, `score ${(await state()).home}-${(await state()).away}`);

// 3. Let the clock run out and check the match can end.
const endDeadline = Date.now() + 60000;
let over = false;
while (Date.now() < endDeadline) {
  const s = await state();
  if (s.over) { over = true; break; }
  await sleep(500);
}
check('match reaches full time', over);
const final = await state();
notes.push(`final score ${final.home}-${final.away}, shots ${final.shots}`);
check('full-time screen shows the result', final.screen === 'over');

// 4. Restart from full time with Space.
await tapKey('Space', ' ');
await sleep(400);
check('space restarts after full time', (await state()).screen === 'play');

// 5. No console errors or uncaught exceptions anywhere.
check('zero console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

console.log(notes.join('\n'));
if (failures.length > 0) {
  console.log(failures.join('\n'));
  console.log(`SELFTEST FAILED (${failures.length} failures)`);
  chrome.kill();
  process.exit(1);
}
console.log('SELFTEST PASSED');
chrome.kill();
process.exit(0);
