// The ball: position, velocity and a little height (z) so a driven shot
// visibly rises off the grass and lands again. It rolls with friction,
// bounces off the pitch walls except inside the goal mouths, and reports
// when it crosses a goal line.
import { BALL, PITCH } from './config.js';

export function createBall(rng) {
  const ball = {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    lastTouch: null, // 'red' | 'blue' | null
    rolling: 0,
  };

  return {
    state: ball,
    reset(x, y) {
      ball.x = x;
      ball.y = y;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.lastTouch = null;
      ball.rolling = 0;
    },
    /** A kick from a player: direction, power and an optional lift. */
    kick(angle, power, lift = 0, team = null) {
      const speed = Math.min(power, BALL.maxSpeed);
      ball.vx = Math.cos(angle) * speed;
      ball.vy = Math.sin(angle) * speed;
      ball.vz = lift;
      if (team) ball.lastTouch = team;
    },
    speed() {
      return Math.hypot(ball.vx, ball.vy);
    },
    step(dt) {
      const damp = Math.exp(-BALL.frictionPerSecond * dt);
      ball.vx *= damp;
      ball.vy *= damp;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.z > 0 || ball.vz > 0) {
        ball.vz -= BALL.gravity * dt;
        ball.z += ball.vz * dt;
        if (ball.z <= 0) {
          ball.z = 0;
          ball.vz = -ball.vz * BALL.bounce;
          if (Math.abs(ball.vz) < 40) ball.vz = 0;
        }
      }
      ball.rolling += this.speed() * dt;
      const left = PITCH.margin + BALL.radius;
      const right = PITCH.width - PITCH.margin - BALL.radius;
      const top = PITCH.margin + BALL.radius;
      const bottom = PITCH.height - PITCH.margin - BALL.radius;
      const inLeftMouth = Math.abs(ball.y - PITCH.height / 2) < PITCH.goalHalf;
      const inRightMouth = inLeftMouth;
      // The walls hold the ball, except inside a goal mouth where it may
      // cross the line and score — and the net behind the line stops it.
      if (ball.x < left && !(inLeftMouth && ball.z < 26)) {
        ball.x = left;
        ball.vx = Math.abs(ball.vx) * BALL.bounce;
      }
      if (ball.x > right && !(inRightMouth && ball.z < 26)) {
        ball.x = right;
        ball.vx = -Math.abs(ball.vx) * BALL.bounce;
      }
      if (inLeftMouth && ball.x < PITCH.margin - PITCH.goalDepth) {
        ball.x = PITCH.margin - PITCH.goalDepth;
        ball.vx = 0;
      }
      if (inRightMouth && ball.x > PITCH.width - PITCH.margin + PITCH.goalDepth) {
        ball.x = PITCH.width - PITCH.margin + PITCH.goalDepth;
        ball.vx = 0;
      }
      if (ball.y < top) {
        ball.y = top;
        ball.vy = Math.abs(ball.vy) * BALL.bounce;
      }
      if (ball.y > bottom) {
        ball.y = bottom;
        ball.vy = -Math.abs(ball.vy) * BALL.bounce;
      }
    },
    /** 'red' when the ball crossed the right goal line (red attacks right),
        'blue' when it crossed the left one, else null. */
    crossedLine() {
      const cy = PITCH.height / 2;
      const inMouth = Math.abs(ball.y - cy) < PITCH.goalHalf && ball.z < 26;
      if (!inMouth) return null;
      if (ball.x < PITCH.margin - 2) return 'blue';
      if (ball.x > PITCH.width - PITCH.margin + 2) return 'red';
      return null;
    },
  };
}
