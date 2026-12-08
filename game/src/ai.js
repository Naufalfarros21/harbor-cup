// Decisions: what every player who is not under the user's control does.
// Azure teammates hold their shape and offer support; the crimson side
// presses, dribbles and shoots; both goalkeepers guard their line.

import { AI_SPEED, GOALKEEPER_SPEED, GOAL_HALF_HEIGHT, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, SHOOT_RANGE, SHOT_SPEED, TEAMS } from './config.js';
import { angleTo, clamp, dist } from './util.js';
import { homeSpot, movePlayerToward, nearestOutfield } from './players.js';
import { kickBall } from './ball.js';

/** The x of the goal a team defends, and the x it attacks. */
function goalX(teamKey, attacking) {
  const team = TEAMS[teamKey];
  if (attacking) return team.attacksRight ? PITCH.x + PITCH.w : PITCH.x;
  return team.attacksRight ? PITCH.x : PITCH.x + PITCH.w;
}

/** Goalkeeper: shuffle along the line tracking the ball, rush out when it comes close. */
export function updateGoalkeeper(gk, ball, dt) {
  const lineX = goalX(gk.team, false);
  const inX = TEAMS[gk.team].attacksRight ? lineX + 18 : lineX - 18;
  const ballNear = dist(gk.x, gk.y, ball.x, ball.y) < 130;
  const ballThreat = ballNear && Math.hypot(ball.vx, ball.vy) < 420;
  if (ballThreat) {
    // Rush the ball and clear it upfield.
    movePlayerToward(gk, ball.x, ball.y, GOALKEEPER_SPEED * 1.15, dt, true);
    if (dist(gk.x, gk.y, ball.x, ball.y) < 26 && gk.kickCooldown <= 0) {
      const upfield = TEAMS[gk.team].attacksRight ? 0 : Math.PI;
      const spread = (gk.y < PITCH_CENTER_Y ? -1 : 1) * 0.35;
      kickBall(ball, gk.x, gk.y, upfield + spread, 540);
      gk.kickCooldown = 1.2;
    }
    return;
  }
  const targetY = clamp(ball.y, PITCH_CENTER_Y - GOAL_HALF_HEIGHT + 12, PITCH_CENTER_Y + GOAL_HALF_HEIGHT - 12);
  movePlayerToward(gk, inX, targetY, GOALKEEPER_SPEED, dt, false);
}

/** Azure teammates: hold shape around the ball and offer a passing option. */
export function updateAzureSupport(azure, ball, controlled, dt) {
  for (const player of azure) {
    if (player === controlled || player.role === 'goalkeeper') continue;
    const spot = homeSpot(player, ball.x);
    // Drift the support spot toward the ball so a pass is always on.
    const towardGoal = TEAMS.azure.attacksRight ? 1 : -1;
    const supportX = clamp(spot.x + towardGoal * 60, PITCH.x + 24, PITCH.x + PITCH.w - 24);
    const supportY = clamp(spot.y + (ball.y - PITCH_CENTER_Y) * 0.18, PITCH.y + 24, PITCH.y + PITCH.h - 24);
    movePlayerToward(player, supportX, supportY, AI_SPEED * 0.85, dt, false);
  }
}

/**
 * The crimson side: the nearest player presses the ball, the next cuts the
 * passing lane, the carrier dribbles and shoots, the rest hold shape.
 */
export function updateCrimson(crimson, ball, dt) {
  const attackX = goalX('crimson', true);
  const carrier = crimson.find((p) => p.role !== 'goalkeeper' && dist(p.x, p.y, ball.x, ball.y) < 26 && Math.hypot(ball.vx, ball.vy) < 200);
  const chaser = nearestOutfield(crimson, ball);
  for (const player of crimson) {
    if (player.role === 'goalkeeper') continue; // main.js moves both goalkeepers.
    if (player === carrier) {
      // Dribble at the goal; shoot once in range.
      const goalDist = dist(player.x, player.y, attackX, PITCH_CENTER_Y);
      const aimY = clamp(ball.y + (PITCH_CENTER_Y - ball.y) * 0.2, PITCH_CENTER_Y - 40, PITCH_CENTER_Y + 40);
      if (goalDist < SHOOT_RANGE && player.kickCooldown <= 0) {
        kickBall(ball, player.x, player.y, angleTo(player.x, player.y, attackX, aimY), SHOT_SPEED);
        player.kickCooldown = 1.4;
        continue;
      }
      movePlayerToward(player, attackX, aimY, AI_SPEED, dt, goalDist > 200);
      continue;
    }
    if (player === chaser) {
      // Press the ball; sprint when it is far away.
      movePlayerToward(player, ball.x, ball.y, AI_SPEED * 1.05, dt, dist(player.x, player.y, ball.x, ball.y) > 180);
      continue;
    }
    // Cut the lane between the ball and our goal, or hold shape.
    const spot = homeSpot(player, ball.x);
    const laneX = (ball.x + attackX) / 2;
    const laneY = (ball.y + PITCH_CENTER_Y) / 2;
    const tx = (spot.x + laneX) / 2;
    const ty = clamp((spot.y + laneY) / 2, PITCH.y + 24, PITCH.y + PITCH.h - 24);
    movePlayerToward(player, tx, ty, AI_SPEED * 0.8, dt, false);
  }
}

/** Keep the ball glued to a slow ball's nearest player: dribbling. */
export function dribbleBall(ball, allPlayers) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 140) return;
  let best = null;
  let bestDist = Infinity;
  for (const p of allPlayers) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best && bestDist < 22) {
    const tx = best.x + Math.cos(best.facing) * 17;
    const ty = best.y + Math.sin(best.facing) * 17;
    ball.x += (tx - ball.x) * 0.35;
    ball.y += (ty - ball.y) * 0.35;
    ball.vx *= 0.5;
    ball.vy *= 0.5;
  }
}
