// Drawing the stadium: the striped pitch with its markings, the two goals
// with nets, and the crowd in the stands around it. The crowd bounces
// harder as excitement rises (a goal sends it to full).

import { GOAL_DEPTH, GOAL_HALF_HEIGHT, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, CROWD_COLOURS } from './config.js';
import { clamp, mulberry32, pick } from './util.js';

const STRIPES = 10;

/** Build the crowd once: dots in the stands with a colour and a phase. */
export function createCrowd(seed) {
  const random = mulberry32(seed);
  const dots = [];
  const band = (x0, x1, y0, y1, count) => {
    for (let i = 0; i < count; i++) {
      dots.push({
        x: x0 + random() * (x1 - x0),
        y: y0 + random() * (y1 - y0),
        colour: pick(random, CROWD_COLOURS),
        phase: random() * Math.PI * 2,
        size: 2.2 + random() * 1.6,
      });
    }
  };
  band(6, 954, 6, PITCH.y - 14, 170); // top stand
  band(6, 954, PITCH.y + PITCH.h + 14, 594, 170); // bottom stand
  band(6, PITCH.x - 10, PITCH.y, PITCH.y + PITCH.h, 46); // left stand
  band(PITCH.x + PITCH.w + 10, 954, PITCH.y, PITCH.y + PITCH.h, 46); // right stand
  return dots;
}

/** Draw the pitch: stripes, boundary, halfway line, centre circle, boxes. */
export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.save();
  // Grass stripes.
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b9340';
    ctx.fillRect(x + (w / STRIPES) * i, y, w / STRIPES + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;
  // Boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, y);
  ctx.lineTo(PITCH_CENTER_X, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 118), PITCH_CENTER_Y - 108, 118, 216);
    ctx.strokeRect(Math.min(bx, bx + dir * 48), PITCH_CENTER_Y - 62, 48, 124);
    ctx.beginPath();
    ctx.arc(bx + dir * 82, PITCH_CENTER_Y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? x : x + w;
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Draw one goal: white posts and a net that sags slightly. */
function drawGoal(ctx, left) {
  const gx = left ? PITCH.x : PITCH.x + PITCH.w;
  const dir = left ? -1 : 1;
  const top = PITCH_CENTER_Y - GOAL_HALF_HEIGHT;
  const bottom = PITCH_CENTER_Y + GOAL_HALF_HEIGHT;
  ctx.save();
  // Net box.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(Math.min(gx, gx + dir * GOAL_DEPTH), top, GOAL_DEPTH, bottom - top);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const ny = top + ((bottom - top) / 5) * i;
    ctx.beginPath();
    ctx.moveTo(gx, ny);
    ctx.lineTo(gx + dir * GOAL_DEPTH, ny);
    ctx.stroke();
  }
  for (let i = 1; i < 3; i++) {
    const nx = gx + dir * (GOAL_DEPTH / 3) * i;
    ctx.beginPath();
    ctx.moveTo(nx, top);
    ctx.lineTo(nx, bottom);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx, top);
  ctx.lineTo(gx + dir * GOAL_DEPTH, top);
  ctx.lineTo(gx + dir * GOAL_DEPTH, bottom);
  ctx.lineTo(gx, bottom);
  ctx.stroke();
  ctx.restore();
}

export function drawGoals(ctx) {
  drawGoal(ctx, true);
  drawGoal(ctx, false);
}

/** Draw the crowd. Excitement 0..1 controls how high the dots jump. */
export function drawCrowd(ctx, crowd, time, excitement) {
  const exc = clamp(excitement, 0, 1);
  ctx.save();
  for (const dot of crowd) {
    const wave = Math.sin(time * 2.2 + dot.x * 0.02) * 0.5 + 0.5;
    const jump = exc * Math.abs(Math.sin(time * 9 + dot.phase)) * 7 + exc * wave * 2;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
