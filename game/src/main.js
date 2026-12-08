// Harbor Cup: the match itself. Owns the game loop, the input, the state
// machine (menu, kick-off, play, goal, full time) and the deterministic
// ?shot= scenes the screenshots are taken from. The rules live in the
// other modules; this file only wires them together.

import {
  GOAL_HALF_HEIGHT, MATCH_SECONDS, PASS_SPEED, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y,
  PLAYER_RADIUS, PLAYER_SPEED, SHOOT_RANGE, SHOT_SPEED, VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';
import { angleTo, clamp, dist, mulberry32 } from './util.js';
import { SoundFX } from './audio.js';
import { createCrowd, drawCrowd, drawGoals, drawPitch } from './pitch.js';
import { createBall, drawBall, kickBall, resetBall, updateBall } from './ball.js';
import { createTeam, drawPlayer, integratePlayer, movePlayerToward, nearestOutfield, separatePlayers } from './players.js';
import { dribbleBall, updateAzureSupport, updateCrimson, updateGoalkeeper } from './ai.js';
import { drawCenterNote, drawFullTime, drawGoalBanner, drawHints, drawMenu, drawScoreboard } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = new SoundFX();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotMode = params.get('shot');
const crowd = createCrowd(20261208 + seed);

const match = {
  state: 'menu', // menu | kickoff | play | goal | fulltime | paused
  score: { azure: 0, crimson: 0 },
  clock: MATCH_SECONDS,
  time: 0,
  stateTime: 0,
  goalTeam: null,
  excitement: 0,
  azure: createTeam('azure'),
  crimson: createTeam('crimson'),
  ball: createBall(),
  controlled: null,
  pausedFrom: 'play',
};

function allPlayers() {
  return [...match.azure, ...match.crimson];
}

function opponentGoalX() {
  return PITCH.x + PITCH.w;
}

/** Put both teams on their kick-off spots and the ball on the centre spot. */
function resetPositions() {
  match.azure = createTeam('azure');
  match.crimson = createTeam('crimson');
  // Both midfielders share the centre spot: stand them either side of the
  // ball so they never stack on top of it (or each other) at kick-off.
  const azureMid = match.azure.find((p) => p.role === 'midfield');
  const crimsonMid = match.crimson.find((p) => p.role === 'midfield');
  if (azureMid) {
    azureMid.x -= 26;
    azureMid.homeX -= 26;
  }
  if (crimsonMid) {
    crimsonMid.x += 26;
    crimsonMid.homeX += 26;
  }
  resetBall(match.ball);
  match.controlled = nearestOutfield(match.azure, match.ball);
  if (match.controlled) match.controlled.controlled = true;
}

/** Start a fresh match from the menu or after full time. */
function startMatch() {
  match.score.azure = 0;
  match.score.crimson = 0;
  match.clock = MATCH_SECONDS;
  match.excitement = 0;
  match.goalTeam = null;
  resetPositions();
  match.state = 'kickoff';
  match.stateTime = 0;
  sfx.whistle(false);
}

/** Switch the controlled player, keeping the ring when it makes sense. */
function refreshControlled() {
  const candidate = nearestOutfield(match.azure, match.ball);
  if (!candidate) return;
  const current = match.controlled;
  if (current === candidate) return;
  const currentDist = current ? dist(current.x, current.y, match.ball.x, match.ball.y) : Infinity;
  const candidateDist = dist(candidate.x, candidate.y, match.ball.x, match.ball.y);
  if (!current || candidateDist < currentDist - 25) {
    if (current) current.controlled = false;
    candidate.controlled = true;
    match.controlled = candidate;
  }
}

/** The controlled player kicks: a pass to a team-mate, or a shot at goal. */
function kickWithSpace() {
  const player = match.controlled;
  if (!player || match.state !== 'play' || player.kickCooldown > 0) return;
  if (dist(player.x, player.y, match.ball.x, match.ball.y) > 32) return;
  const goalX = opponentGoalX();
  const goalDist = dist(player.x, player.y, goalX, PITCH_CENTER_Y);
  const goalAngle = angleTo(player.x, player.y, goalX, PITCH_CENTER_Y);
  const facingDiff = Math.abs(((goalAngle - player.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  if (goalDist < SHOOT_RANGE && facingDiff < 1.2) {
    const aimY = clamp(PITCH_CENTER_Y + (match.ball.y - PITCH_CENTER_Y) * 0.25, PITCH_CENTER_Y - 42, PITCH_CENTER_Y + 42);
    kickBall(match.ball, player.x, player.y, angleTo(player.x, player.y, goalX, aimY), SHOT_SPEED);
    sfx.kick(1);
    match.excitement = Math.min(1, match.excitement + 0.3);
  } else {
    // Pass: the team-mate best aligned with where the player faces.
    let best = null;
    let bestScore = -Infinity;
    for (const mate of match.azure) {
      if (mate === player) continue;
      const angle = angleTo(player.x, player.y, mate.x, mate.y);
      const diff = Math.abs(((angle - player.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff > 1.35) continue;
      const d = dist(player.x, player.y, mate.x, mate.y);
      const score = Math.cos(diff) * 100 - d * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best) {
      const leadX = best.x + best.vx * 0.22;
      const leadY = best.y + best.vy * 0.22;
      kickBall(match.ball, player.x, player.y, angleTo(player.x, player.y, leadX, leadY), PASS_SPEED);
      sfx.pass();
    } else {
      kickBall(match.ball, player.x, player.y, player.facing, PASS_SPEED);
      sfx.pass();
    }
  }
  player.kickCooldown = 0.35;
}

/** Mouse click: pass toward the click, ideally to the team-mate nearest it. */
function kickTowardClick(clientX, clientY) {
  const player = match.controlled;
  if (!player || match.state !== 'play' || player.kickCooldown > 0) return;
  if (dist(player.x, player.y, match.ball.x, match.ball.y) > 32) return;
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * VIEW_WIDTH;
  const y = ((clientY - rect.top) / rect.height) * VIEW_HEIGHT;
  let target = { x, y };
  let best = null;
  let bestDist = Infinity;
  for (const mate of match.azure) {
    if (mate === player) continue;
    const d = dist(mate.x, mate.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = mate;
    }
  }
  if (best && bestDist < 170) target = { x: best.x + best.vx * 0.22, y: best.y + best.vy * 0.22 };
  const d = dist(player.x, player.y, target.x, target.y);
  kickBall(match.ball, player.x, player.y, angleTo(player.x, player.y, target.x, target.y), clamp(d * 1.7, 340, 620));
  sfx.pass();
  player.kickCooldown = 0.35;
}

// ---------------------------------------------------------------- input

const keys = new Set();
let pausedState = 'play';

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  keys.add(event.key.toLowerCase());
  if (event.key === ' ') event.preventDefault();
  if (event.key === 'm' || event.key === 'M') sfx.muted = !sfx.muted;
  if (match.state === 'menu' && (event.key === 'Enter' || event.key === ' ')) {
    startMatch();
    return;
  }
  if (match.state === 'fulltime' && (event.key === 'r' || event.key === 'R' || event.key === 'Enter')) {
    startMatch();
    return;
  }
  if (event.key === 'p' || event.key === 'P') {
    if (match.state === 'play') {
      pausedState = 'play';
      match.state = 'paused';
    } else if (match.state === 'paused') {
      match.state = pausedState;
    }
    return;
  }
  if (event.key === ' ' && match.state === 'play') kickWithSpace();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('mousedown', (event) => {
  sfx.ensureContext();
  if (match.state === 'menu' || match.state === 'fulltime') {
    startMatch();
    return;
  }
  if (match.state === 'play') kickTowardClick(event.clientX, event.clientY);
});

// ---------------------------------------------------------------- update

function update(dt) {
  match.time += dt;
  match.stateTime += dt;
  match.excitement = Math.max(0, match.excitement - 0.22 * dt);

  if (match.state === 'kickoff') {
    if (match.stateTime > 0.9) {
      match.state = 'play';
      match.stateTime = 0;
    }
    return;
  }
  if (match.state === 'goal') {
    if (match.stateTime > 2.2) {
      resetPositions();
      match.state = 'kickoff';
      match.stateTime = 0;
    }
    return;
  }
  if (match.state !== 'play') return;

  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    match.state = 'fulltime';
    match.stateTime = 0;
    sfx.whistle(true);
    return;
  }

  // The user moves the controlled player.
  refreshControlled();
  const player = match.controlled;
  if (player) {
    let ix = 0;
    let iy = 0;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
    if (keys.has('w') || keys.has('arrowup')) iy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) iy += 1;
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      const tx = player.x + (ix / len) * 60;
      const ty = player.y + (iy / len) * 60;
      movePlayerToward(player, tx, ty, PLAYER_SPEED, dt, keys.has('shift'));
    } else {
      player.vx *= 0.86;
      player.vy *= 0.86;
      player.sprinting = false;
      player.stamina = Math.min(100, player.stamina + 11 * dt);
    }
    integratePlayer(player, dt);
  }

  updateAzureSupport(match.azure, match.ball, match.controlled, dt);
  updateCrimson(match.crimson, match.ball, dt);
  for (const gk of [...match.azure, ...match.crimson].filter((p) => p.role === 'goalkeeper')) {
    updateGoalkeeper(gk, match.ball, dt);
  }
  for (const p of allPlayers()) {
    if (p !== player) integratePlayer(p, dt);
  }
  separatePlayers(allPlayers());
  dribbleBall(match.ball, allPlayers());

  const result = updateBall(match.ball, dt);
  if (result === 'azure' || result === 'crimson') {
    match.score[result] += 1;
    match.goalTeam = result;
    match.state = 'goal';
    match.stateTime = 0;
    match.excitement = 1;
    sfx.goalCheer();
    sfx.whistle(false);
  } else if (result === 'out-left' || result === 'out-right') {
    // Behind the goal but outside the mouth: a goal kick from the box.
    const defendingLeft = result === 'out-left';
    match.ball.x = defendingLeft ? PITCH.x + 150 : PITCH.x + PITCH.w - 150;
    match.ball.y = PITCH_CENTER_Y + (match.ball.y < PITCH_CENTER_Y ? -70 : 70);
    match.ball.vx = 0;
    match.ball.vy = 0;
  }
}

// ---------------------------------------------------------------- render

function render() {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = '#0f1f16';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawCrowd(ctx, crowd, match.time, match.excitement);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBall(ctx, match.ball);
  for (const p of allPlayers()) drawPlayer(ctx, p, match.time);
  drawScoreboard(ctx, match);
  if (match.state === 'kickoff') drawCenterNote(ctx, 'KICK OFF', 'Harbor Cup');
  if (match.state === 'goal' && match.goalTeam) drawGoalBanner(ctx, match.goalTeam, match.stateTime);
  if (match.state === 'paused') drawCenterNote(ctx, 'PAUSED', 'Press P to resume');
  if (match.state === 'menu') drawMenu(ctx);
  if (match.state === 'fulltime') drawFullTime(ctx, match);
  drawHints(ctx);
}

// ---------------------------------------------------------------- screenshot scenes

/** Set the match up as a frozen scene, for real renders of the game. */
function setupShotScene(mode) {
  const random = mulberry32(seed);
  const jitter = (player) => {
    player.x = clamp(player.x + (random() - 0.5) * 90, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    player.y = clamp(player.y + (random() - 0.5) * 90, PITCH.y + 20, PITCH.y + PITCH.h - 20);
  };
  if (mode === 'kickoff') {
    resetPositions();
    match.state = 'play';
    match.clock = MATCH_SECONDS;
  } else if (mode === 'play') {
    resetPositions();
    match.score.azure = 1;
    match.score.crimson = 0;
    match.clock = 67;
    match.state = 'play';
    match.ball.x = 640;
    match.ball.y = 250;
    match.ball.vx = -190;
    match.ball.vy = 70;
    match.ball.trail = [
      { x: 700, y: 236 }, { x: 680, y: 241 }, { x: 660, y: 246 },
    ];
    for (const p of allPlayers()) jitter(p);
    match.controlled = match.azure[3];
    for (const p of match.azure) p.controlled = p === match.controlled;
    match.excitement = 0.35;
  } else if (mode === 'goal') {
    resetPositions();
    match.score.azure = 2;
    match.score.crimson = 1;
    match.clock = 41;
    match.state = 'goal';
    match.stateTime = 0.6;
    match.goalTeam = 'azure';
    match.excitement = 1;
    match.ball.x = PITCH.x + PITCH.w + 12;
    match.ball.y = PITCH_CENTER_Y + 8;
    match.ball.vx = 0;
    match.ball.vy = 0;
    for (const p of allPlayers()) jitter(p);
  } else if (mode === 'fulltime') {
    resetPositions();
    match.score.azure = 2;
    match.score.crimson = 1;
    match.clock = 0;
    match.state = 'fulltime';
    match.stateTime = 0;
  }
}

// ---------------------------------------------------------------- loop

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  if (!shotMode) {
    update(dt);
  } else {
    match.time += dt;
  }
  render();
  requestAnimationFrame(frame);
}

if (shotMode) setupShotScene(shotMode);
requestAnimationFrame(frame);
