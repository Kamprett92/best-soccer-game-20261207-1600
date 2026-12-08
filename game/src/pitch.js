// The ground the derby is played on: mown stripes, chalk lines, the two
// goals with their nets, the lantern strings above the stands and the
// crowd that watches from the edges. Everything here is drawn fresh each
// frame from the same seeded crowd, so a screenshot always looks alive.
import { PITCH } from './config.js';

const CROWD_COLOURS = ['#f2c94c', '#e23b3b', '#2f6fe0', '#f5f0e6', '#7ec850', '#e07ab8', '#f08c3c'];

export function createPitch(rng) {
  // One crowd per stand, fixed for the match so the dots do not jitter.
  const crowd = [];
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 52; i += 1) {
      crowd.push({
        x: 30 + i * 17.5 + rng.range(-4, 4),
        top: row === 0,
        y: row * 9,
        colour: rng.pick(CROWD_COLOURS),
        phase: rng.range(0, Math.PI * 2),
      });
    }
  }
  const lanterns = [];
  for (let i = 0; i < 9; i += 1) {
    lanterns.push({ x: 70 + i * 105, sway: rng.range(0, Math.PI * 2), warm: i % 2 === 0 });
  }

  function drawCrowd(ctx, time, excitement) {
    for (const fan of crowd) {
      const bounce = excitement > 0 ? Math.abs(Math.sin(time * 9 + fan.phase)) * 7 * excitement : 0;
      const y = fan.top ? 12 + fan.y - bounce : PITCH.height - 12 - fan.y + bounce;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLanterns(ctx, time) {
    ctx.save();
    ctx.strokeStyle = 'rgba(20, 16, 10, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(30, 30);
    ctx.lineTo(PITCH.width - 30, 30);
    ctx.stroke();
    for (const lamp of lanterns) {
      const sway = Math.sin(time * 0.8 + lamp.sway) * 3;
      const x = lamp.x + sway;
      const glow = ctx.createRadialGradient(x, 44, 2, x, 44, 26);
      const colour = lamp.warm ? '255, 190, 80' : '255, 120, 90';
      glow.addColorStop(0, `rgba(${colour}, 0.85)`);
      glow.addColorStop(1, `rgba(${colour}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, 44, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lamp.warm ? '#ffd98a' : '#ff9a7a';
      ctx.beginPath();
      ctx.arc(x, 44, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7a2d12';
      ctx.fillRect(x - 7, 36, 14, 3);
    }
    ctx.restore();
  }

  function drawGoal(ctx, x, facingRight) {
    const cy = PITCH.height / 2;
    const top = cy - PITCH.goalHalf;
    const bottom = cy + PITCH.goalHalf;
    const depth = facingRight ? PITCH.goalDepth : -PITCH.goalDepth;
    // Net, drawn as a faint grid so the goal reads as a goal, not a line.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 6; i += 1) {
      const gx = x + (depth * i) / 6;
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, bottom);
    }
    for (let i = 0; i <= 8; i += 1) {
      const gy = top + ((bottom - top) * i) / 8;
      ctx.moveTo(x, gy);
      ctx.lineTo(x + depth, gy);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + depth, top);
    ctx.lineTo(x + depth, bottom);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, time, excitement) {
    const m = PITCH.margin;
    const w = PITCH.width - m * 2;
    const h = PITCH.height - m * 2;
    // Night sky above the stands.
    ctx.fillStyle = '#101a33';
    ctx.fillRect(0, 0, PITCH.width, PITCH.height);
    // Stands: dark bands at the top and bottom edges.
    ctx.fillStyle = '#1d2440';
    ctx.fillRect(0, 0, PITCH.width, 34);
    ctx.fillRect(0, PITCH.height - 34, PITCH.width, 34);
    drawCrowd(ctx, time, excitement);
    // Mown stripes.
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#378a44';
      ctx.fillRect(m + (w * i) / 8, m, w / 8, h);
    }
    // Chalk lines: boundary, halfway line, centre circle and spot.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = PITCH.lineWidth;
    ctx.strokeRect(m, m, w, h);
    ctx.beginPath();
    ctx.moveTo(PITCH.width / 2, m);
    ctx.lineTo(PITCH.width / 2, PITCH.height - m);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.width / 2, PITCH.height / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.width / 2, PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? m : PITCH.width - m;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 118), PITCH.height / 2 - 118, 118, 236);
      ctx.strokeRect(Math.min(x0, x0 + dir * 52), PITCH.height / 2 - 62, 52, 124);
      ctx.beginPath();
      ctx.arc(x0 + dir * 84, PITCH.height / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    for (const [cx, cy] of [[m, m], [PITCH.width - m, m], [m, PITCH.height - m], [PITCH.width - m, PITCH.height - m]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawGoal(ctx, m, false);
    drawGoal(ctx, PITCH.width - m, true);
    drawLanterns(ctx, time);
  }

  return { draw, crowdCount: crowd.length };
}
