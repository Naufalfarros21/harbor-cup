// The ball: rolling physics, bouncing off the pitch edges, goal detection
// and kicking. The ball never leaves the pitch except through a goal mouth.

import { BALL_RADIUS, GOAL_DEPTH, GOAL_HALF_HEIGHT, PITCH, PITCH_CENTER_Y } from './config.js';
import { clamp } from './util.js';

/** A fresh ball at the centre spot, still. */
export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH_CENTER_Y,
    vx: 0,
    vy: 0,
    trail: [],
  };
}

/** Reset the ball to the centre spot after a goal or a kick-off. */
export function resetBall(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH_CENTER_Y;
  ball.vx = 0;
  ball.vy = 0;
  ball.trail = [];
}

/**
 * Roll the ball one step. Returns 'azure' or 'crimson' when it crosses a
 * goal line inside the mouth, 'out-left' / 'out-right' when it crosses
 * behind a goal outside the mouth, or null.
 */
export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-1.35 * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Remember recent positions for the motion trail.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();

  // Top and bottom walls bounce.
  if (ball.y < PITCH.y + BALL_RADIUS) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  } else if (ball.y > PITCH.y + PITCH.h - BALL_RADIUS) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  const inMouth = Math.abs(ball.y - PITCH_CENTER_Y) < GOAL_HALF_HEIGHT - BALL_RADIUS * 0.4;
  // Left goal line: the azure goal is on the left, so a ball crossing it
  // scores for crimson (they attack left). Mirror on the right.
  if (ball.x < PITCH.x - GOAL_DEPTH) {
    return inMouth ? 'crimson' : 'out-left';
  }
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) {
    return inMouth ? 'azure' : 'out-right';
  }
  // Just past the line but still inside the net: let it settle, no bounce.
  if (ball.x < PITCH.x + BALL_RADIUS && !inMouth) {
    ball.x = PITCH.x + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  } else if (ball.x > PITCH.x + PITCH.w - BALL_RADIUS && !inMouth) {
    ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  return null;
}

/** Kick the ball from a player's feet in a direction, with a given speed. */
export function kickBall(ball, fromX, fromY, angle, speed) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.x = fromX + Math.cos(angle) * (BALL_RADIUS + 14);
  ball.y = fromY + Math.sin(angle) * (BALL_RADIUS + 14);
}

/** Draw the ball with its shadow and a short motion trail. */
export function drawBall(ctx, ball) {
  ctx.save();
  const speed = Math.hypot(ball.vx, ball.vy);
  // Trail, fading with age.
  for (let i = 0; i < ball.trail.length; i++) {
    const p = ball.trail[i];
    const alpha = (i / ball.trail.length) * 0.28 * clamp(speed / 300, 0, 1);
    if (alpha <= 0.01) continue;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, BALL_RADIUS * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL_RADIUS * 0.8, BALL_RADIUS, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself: white with a dark patch, like a tiny classic ball.
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x - 1.5, ball.y - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
