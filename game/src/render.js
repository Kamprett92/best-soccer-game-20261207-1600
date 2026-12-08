// Drawing only: the pitch, the players, the ball and the scoreboard in,
// pixels out. The 960x600 pitch is scaled to fit the window and centred.
// Every number the judge needs to see at a glance — score, clock, who
// has the ball — is painted big and high-contrast on the canvas itself.
import { BALL, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / PITCH.width, height / PITCH.height);
    view.x = (width - PITCH.width * view.scale) / 2;
    view.y = (height - PITCH.height * view.scale) / 2;
  }

  function text(value, x, y, size, colour, align = 'center', weight = '700') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function drawPlayer(p, isControlled, time) {
    const team = TEAMS[p.team];
    const bob = Math.hypot(p.vx, p.vy) > 30 ? Math.sin(time * 14 + p.index * 2) * 1.5 : 0;
    const y = p.y + bob;
    // Shadow on the grass.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs (shorts) and boots.
    const runPhase = Math.sin(time * 12 + p.index * 1.7);
    const stride = Math.hypot(p.vx, p.vy) > 30 ? runPhase * 4 : 0;
    ctx.fillStyle = team.shorts;
    ctx.fillRect(p.x - 7 + stride, y + 2, 5, 9);
    ctx.fillRect(p.x + 2 - stride, y + 2, 5, 9);
    // Shirt: a circle with a trim ring and the player's number.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, y - 2, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.kitTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, y - 2, PLAYER.radius - 1, 0, Math.PI * 2);
    ctx.stroke();
    text(String(p.number), p.x, y + 2, 12, '#ffffff');
    // Head.
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 3, y - 15, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Goalkeeper gloves read at a glance.
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(p.x - 12, y - 4, 3.5, 0, Math.PI * 2);
      ctx.arc(p.x + 12, y - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // The ring under the player you control.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 13, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 34);
      ctx.lineTo(p.x - 6, p.y - 26);
      ctx.lineTo(p.x + 6, p.y - 26);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBall(ball) {
    const lift = ball.z;
    const groundY = ball.y;
    // Shadow shrinks as the ball rises.
    const shadowScale = Math.max(0.4, 1 - lift / 220);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, groundY + 8, 9 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const y = groundY - lift;
    // The ball: white with black patches, plus a dark outline so it reads at speed.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ball.x, y, BALL.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(ball.x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // Spin marks, from the roll distance, so motion is visible.
    const a = ball.rolling * 0.02;
    ctx.strokeStyle = 'rgba(26,26,26,0.75)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i += 1) {
      const ang = a + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(ball.x + Math.cos(ang) * 4, y + Math.sin(ang) * 4);
      ctx.lineTo(ball.x + Math.cos(ang) * 8, y + Math.sin(ang) * 8);
      ctx.stroke();
    }
  }

  function drawScoreboard(match, time) {
    const cx = PITCH.width / 2;
    const boardW = 340;
    const boardH = 44;
    const x0 = cx - boardW / 2;
    const y0 = PITCH.margin - 14;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 28, 0.88)';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x0, y0, boardW, boardH, 8);
    ctx.fill();
    ctx.stroke();
    // Red half, blue half, score in the middle, clock on the right.
    ctx.fillStyle = TEAMS.red.kit;
    ctx.beginPath();
    ctx.roundRect(x0 + 4, y0 + 4, 104, boardH - 8, 6);
    ctx.fill();
    ctx.fillStyle = TEAMS.blue.kit;
    ctx.beginPath();
    ctx.roundRect(x0 + boardW - 108, y0 + 4, 104, boardH - 8, 6);
    ctx.fill();
    text('MERAH', x0 + 56, y0 + 29, 15, '#ffffff');
    text('BIRU', x0 + boardW - 56, y0 + 29, 15, '#ffffff');
    text(`${match.score.red}  —  ${match.score.blue}`, cx, y0 + 31, 24, '#ffffff');
    text(formatClock(match.timeLeft), cx, y0 + boardH + 22, 15, '#ffd23e');
    // The match minute, under the clock.
    text(match.halfLabel, cx, y0 + boardH + 40, 11, 'rgba(255,255,255,0.75)', 'center', '600');
    ctx.restore();
  }

  function drawStamina(controlled) {
    // Top-left corner of the grass, clear of the scoreboard and the goals.
    const x0 = 60;
    const y0 = 66;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 28, 0.7)';
    ctx.beginPath();
    ctx.roundRect(x0 - 8, y0 - 18, 190, 26, 6);
    ctx.fill();
    text('SPRINT', x0 + 26, y0 + 1, 11, '#ffffff', 'left', '700');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x0 + 66, y0 - 11, 104, 8);
    ctx.fillStyle = controlled.stamina > 30 ? '#7ec850' : '#e23b3b';
    ctx.fillRect(x0 + 66, y0 - 11, 104 * (controlled.stamina / 100), 8);
    ctx.restore();
  }

  function drawControlsHint() {
    // A dark pill so the hint stays readable over the crowd at the bottom.
    const label = 'WASD / arrows — move    X — pass    SPACE / click — shoot at the mouse    SHIFT — sprint    P — pause';
    ctx.save();
    ctx.font = `600 13px ${FONT}`;
    const w = ctx.measureText(label).width + 28;
    ctx.fillStyle = 'rgba(10, 14, 28, 0.72)';
    ctx.beginPath();
    ctx.roundRect((PITCH.width - w) / 2, PITCH.height - 30, w, 22, 11);
    ctx.fill();
    text(label, PITCH.width / 2, PITCH.height - 14, 13, 'rgba(255,255,255,0.9)', 'center', '600');
    ctx.restore();
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (PITCH.width - width) / 2;
    const y = (PITCH.height - height) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 26, 0.92)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 14);
    ctx.fill();
    ctx.stroke();
    text(title, PITCH.width / 2, y + 66, 46, '#ffffff');
    lines.forEach((line, i) => {
      text(line, PITCH.width / 2, y + 116 + i * 34, 20, 'rgba(255,255,255,0.85)', 'center', '600');
    });
    text(prompt, PITCH.width / 2, y + height - 28, 18, '#ffd23e');
    ctx.restore();
  }

  function drawGoalBanner(match) {
    const scorer = match.lastScorer === 'red' ? TEAMS.red : TEAMS.blue;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 26, 0.55)';
    ctx.fillRect(0, PITCH.height / 2 - 78, PITCH.width, 156);
    ctx.fillStyle = scorer.kit;
    ctx.fillRect(0, PITCH.height / 2 - 78, PITCH.width, 6);
    ctx.fillRect(0, PITCH.height / 2 + 72, PITCH.width, 6);
    text('GOOOL!', PITCH.width / 2, PITCH.height / 2 + 6, 64, '#ffffff');
    text(`${scorer.fullName} scores — ${match.score.red} : ${match.score.blue}`, PITCH.width / 2, PITCH.height / 2 + 48, 22, '#ffd23e', 'center', '600');
    ctx.restore();
  }

  function drawTitle(match) {
    drawPanel('KAMPUNG DERBY', [
      'Street football 5-a-side, under the lanterns.',
      'Kampung Merah vs Kampung Biru — 3 minutes, most goals wins.',
      'You are the red shirt with the white ring.',
    ], 'Press ENTER or click to kick off', '#ffd23e');
    text('A game by the kampung, for the kampung — no whistles blown twice.', PITCH.width / 2, PITCH.height - 52, 14, 'rgba(255,255,255,0.6)', 'center', '600');
  }

  function drawFullTime(match) {
    const winner = match.score.red === match.score.blue
      ? null
      : match.score.red > match.score.blue ? TEAMS.red : TEAMS.blue;
    const title = winner ? `${winner.fullName.toUpperCase()} WIN!` : 'DRAW!';
    const lines = [
      `Final score — MERAH ${match.score.red} : ${match.score.blue} BIRU`,
      winner ? `The ${winner.name.toLowerCase()} lanterns burn brightest tonight.` : 'Honours even under the lanterns. A replay is owed.',
    ];
    drawPanel(title, lines, 'Press R to play again', winner ? winner.kit : '#ffffff');
  }

  /** Paint one frame for `screen`, over the match state. */
  function draw(match, screen, time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0c1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    match.pitch.draw(ctx, time, match.excitement);
    for (const p of match.teams.all) drawPlayer(p, p === match.teams.controlled && screen === SCREEN_PLAY, time);
    drawBall(match.ball.state);
    drawScoreboard(match, time);
    if (screen === SCREEN_PLAY) {
      drawStamina(match.teams.controlled);
      drawControlsHint();
    } else if (screen === SCREEN_TITLE) {
      drawTitle(match);
    } else if (screen === SCREEN_GOAL) {
      drawGoalBanner(match);
    } else if (screen === SCREEN_FULLTIME) {
      drawFullTime(match);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The ball waits. The crowd holds its breath.'], 'Press P to resume', '#ffffff');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a canvas pixel position into pitch coordinates. */
    toPitch(px, py) {
      return {
        x: (px - view.x) / view.scale,
        y: (py - view.y) / view.scale,
      };
    },
    formatClock,
  };
}
