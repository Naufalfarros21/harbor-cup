// Everything drawn on top of the game: the scoreboard and clock, the GOAL
// banner, the menu, the full-time screen and the controls hint.

import { TEAMS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

/** "2:00" style clock text from seconds remaining. */
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Top-centre scoreboard: shorts, score, clock and competition name. */
export function drawScoreboard(ctx, match) {
  const w = 340;
  const h = 52;
  const x = (VIEW_WIDTH - w) / 2;
  const y = 8;
  ctx.save();
  ctx.fillStyle = 'rgba(10,15,30,0.88)';
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(`${TEAMS.azure.short}  ${match.score.azure} — ${match.score.crimson}  ${TEAMS.crimson.short}`, VIEW_WIDTH / 2, y + 17);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(formatClock(match.clock), VIEW_WIDTH / 2, y + 39);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR CUP', x + 12, y + 39);
  ctx.textAlign = 'right';
  const stateLabel = { menu: 'MENU', kickoff: 'KICK-OFF', play: 'LIVE', goal: 'GOAL', fulltime: 'FULL TIME', paused: 'PAUSED' }[match.state] ?? match.state.toUpperCase();
  ctx.fillText(stateLabel, x + w - 12, y + 39);
  ctx.restore();
}

/** Big animated GOAL banner across the middle of the pitch. */
export function drawGoalBanner(ctx, teamKey, t) {
  const team = TEAMS[teamKey];
  const scale = t < 0.18 ? 0.6 + (t / 0.18) * 0.4 : 1;
  const alpha = t > 1.7 ? Math.max(0, 1 - (t - 1.7) / 0.5) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VIEW_WIDTH / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = team.colour;
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${team.name} score`, 0, 58);
  ctx.restore();
}

/** Small centred note, used for the kick-off countdown. */
export function drawCenterNote(ctx, text, subtext) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,15,30,0.72)';
  roundedRect(ctx, VIEW_WIDTH / 2 - 170, 258, 340, 84, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(text, VIEW_WIDTH / 2, 286);
  if (subtext) {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(subtext, VIEW_WIDTH / 2, 318);
  }
  ctx.restore();
}

/** Title screen over a dimmed pitch. */
export function drawMenu(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,28,0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px sans-serif';
  ctx.fillText('HARBOR CUP', VIEW_WIDTH / 2, 190);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('5-a-side arcade soccer', VIEW_WIDTH / 2, 232);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`${TEAMS.azure.name}  vs  ${TEAMS.crimson.name}`, VIEW_WIDTH / 2, 282);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Move: WASD or arrow keys  •  Kick / shoot: SPACE', VIEW_WIDTH / 2, 330);
  ctx.fillText('Pass to click: mouse click  •  Sprint: SHIFT  •  Pause: P', VIEW_WIDTH / 2, 356);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 22px sans-serif';
  const blink = Math.sin(Date.now() / 350) > -0.2;
  if (blink) ctx.fillText('Press ENTER or click to kick off', VIEW_WIDTH / 2, 420);
  ctx.restore();
}

/** Full-time screen: the result and how to play again. */
export function drawFullTime(ctx, match) {
  const { azure, crimson } = match.score;
  let result;
  if (azure > crimson) result = `${TEAMS.azure.name} win ${azure}–${crimson}!`;
  else if (crimson > azure) result = `${TEAMS.crimson.name} win ${crimson}–${azure}!`;
  else result = `Draw ${azure}–${crimson} — honours even`;
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,28,0.68)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = '900 52px sans-serif';
  ctx.fillText('FULL TIME', VIEW_WIDTH / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(result, VIEW_WIDTH / 2, 282);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`${TEAMS.azure.short} ${azure} — ${crimson} ${TEAMS.crimson.short}`, VIEW_WIDTH / 2, 326);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R or click to play again', VIEW_WIDTH / 2, 380);
  ctx.restore();
}

/** Controls hint along the bottom edge, outside the pitch. */
export function drawHints(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.fillText('WASD / arrows move  •  SPACE kick  •  Click to pass  •  SHIFT sprint  •  P pause  •  M mute', VIEW_WIDTH / 2, 588);
  ctx.restore();
}
