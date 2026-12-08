// The players: creation from a formation, movement with stamina, and
// drawing. One module owns everything about a player except its decisions,
// which live in ai.js.

import { FORMATION, GOAL_HALF_HEIGHT, PITCH, PITCH_CENTER_Y, PLAYER_RADIUS, PLAYER_SPEED, TEAMS } from './config.js';
import { clamp, dist } from './util.js';

/** Build a team's five players at their formation spots. */
export function createTeam(teamKey) {
  const team = TEAMS[teamKey];
  return FORMATION.map((spot, i) => {
    const fx = team.attacksRight ? spot.fx : 1 - spot.fx;
    return {
      id: `${teamKey}-${i}`,
      team: teamKey,
      role: spot.role,
      number: i + 1,
      x: PITCH.x + PITCH.w * fx,
      y: PITCH.y + PITCH.h * spot.fy,
      homeX: PITCH.x + PITCH.w * fx,
      homeY: PITCH.y + PITCH.h * spot.fy,
      vx: 0,
      vy: 0,
      facing: team.attacksRight ? 0 : Math.PI,
      stamina: 100,
      sprinting: false,
      controlled: false,
      kickCooldown: 0,
    };
  });
}

/** Where a player wants to stand when the play is elsewhere. */
export function homeSpot(player, ballX) {
  const shift = (ballX - (PITCH.x + PITCH.w / 2)) * 0.22;
  const team = TEAMS[player.team];
  const dir = team.attacksRight ? 1 : -1;
  return { x: clamp(player.homeX + shift * dir, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: player.homeY };
}

/** Steer a player toward a target point, with acceleration and stamina. */
export function movePlayerToward(player, tx, ty, speed, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const wantSprint = sprint && player.stamina > 12;
  player.sprinting = wantSprint;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - 22 * dt);
  else player.stamina = Math.min(100, player.stamina + 11 * dt);
  const staminaFactor = 0.62 + 0.38 * (player.stamina / 100);
  const sprintFactor = wantSprint ? 1.28 : 1;
  const target = speed * staminaFactor * sprintFactor;
  const nx = dx / d;
  const ny = dy / d;
  const blend = Math.min(1, 10 * dt);
  player.vx += (nx * target - player.vx) * blend;
  player.vy += (ny * target - player.vy) * blend;
  player.facing = Math.atan2(player.vy, player.vx);
}

/** Integrate velocity, keep the player on the pitch. */
export function integratePlayer(player, dt) {
  player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.w - PLAYER_RADIUS);
  player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.h - PLAYER_RADIUS);
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
}

/** Push overlapping players apart so they never stack. */
export function separatePlayers(allPlayers) {
  for (let i = 0; i < allPlayers.length; i++) {
    for (let j = i + 1; j < allPlayers.length; j++) {
      const a = allPlayers[i];
      const b = allPlayers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** The outfield player of a team nearest the ball (goalkeepers excluded). */
export function nearestOutfield(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.role === 'goalkeeper') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Draw one player: kit-coloured disc, number, facing tick, stamina ring. */
export function drawPlayer(ctx, player, time) {
  const team = TEAMS[player.team];
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + PLAYER_RADIUS * 0.75, PLAYER_RADIUS * 0.9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (player.controlled) {
    const pulse = 2 + Math.sin(time * 6) * 1.2;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 5 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = team.colour;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Shirt stripe.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x - PLAYER_RADIUS + 3, player.y);
  ctx.lineTo(player.x + PLAYER_RADIUS - 3, player.y);
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER_RADIUS + 4), player.y + Math.sin(player.facing) * (PLAYER_RADIUS + 4));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y - 0.5);
  // Stamina arc under the controlled player.
  if (player.controlled) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 9, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 9, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
    ctx.stroke();
  }
  ctx.restore();
}
