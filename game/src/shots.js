// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays
// the real match forward from kickoff with a simple autopilot driving the
// red shirt (chase the ball, shoot when close, pass when crowded), so the
// frame is what a real game looks like and the same seed always gives the
// same frame. The score and clock are then staged to the moment the shot
// is meant to show: the cover is kickoff, play is a live 1-0 attack, goal
// is the celebration, end is the full-time whistle.
import { PITCH } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;

const PLAY_SECONDS = 14;
const GOAL_SECONDS = 22;

/** The autopilot's fake input: chase the ball, shoot in range, pass when pressed. */
function autopilotInput(match) {
  const controlled = match.teams.controlled;
  const ball = match.ball.state;
  const goalX = PITCH.width - 46;
  const goalD = Math.hypot(goalX - controlled.x, PITCH.height / 2 - controlled.y);
  const foe = match.teams.nearestTo('blue', controlled.x, controlled.y, false);
  const foeD = foe ? Math.hypot(foe.x - controlled.x, foe.y - controlled.y) : 999;
  return {
    moveVector() {
      let tx = ball.x;
      let ty = ball.y;
      if (controlled.hasBall) {
        tx = goalX;
        ty = PITCH.height / 2;
      }
      const dx = tx - controlled.x;
      const dy = ty - controlled.y;
      const d = Math.hypot(dx, dy) || 1;
      return { x: dx / d, y: dy / d };
    },
    shooting() {
      return controlled.hasBall && goalD < 240;
    },
    passing() {
      return controlled.hasBall && foeD < 48 && goalD >= 240;
    },
    sprinting() {
      return controlled.hasBall && goalD > 300;
    },
    aim() {
      return { x: goalX, y: PITCH.height / 2 + (controlled.y - PITCH.height / 2) * 0.2 };
    },
  };
}

function simulate(match, seconds) {
  const input = autopilotInput(match);
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    match.step(STEP, input);
    if (match.phase === 'fulltime') break;
  }
}

/**
 * Set `match` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, match) {
  match.score = { red: 0, blue: 0 };
  match.timeLeft = 180;
  match.goalsScored = 0;
  match.resetKickoff('red');

  if (name === 'play') {
    simulate(match, PLAY_SECONDS);
    // Keep the action readable in midfield: if the autopilot carried the
    // ball into a goalmouth pile-up, re-stage a clean dribble instead.
    const ball = match.ball.state;
    if (ball.x > 780 || ball.x < 180) {
      match.resetKickoff('red');
      const carrier = match.teams.red[4];
      carrier.x = 600;
      carrier.y = 290;
      carrier.hasBall = true;
      match.ball.reset(622, 290);
      match.ball.state.lastTouch = 'red';
      match.teams.red[3].x = 520;
      match.teams.red[3].y = 380;
      match.teams.blue[3].x = 690;
      match.teams.blue[3].y = 250;
      match.teams.blue[4].x = 700;
      match.teams.blue[4].y = 330;
    }
    match.score = { red: 1, blue: 0 };
    match.timeLeft = 96; // 01:36 left, second half of the derby
    match.phase = 'play';
    return { screen: SCREEN_PLAY };
  }

  if (name === 'goal') {
    simulate(match, GOAL_SECONDS);
    // Stage the celebration: the ball is in the right-hand net, the red
    // shirts are piled by the goal, the banner is up.
    match.score = { red: 2, blue: 1 };
    match.lastScorer = 'red';
    match.ball.reset(PITCH.width - 46 + 12, PITCH.height / 2 + 10);
    match.phase = 'goal';
    match.phaseTimer = 2.6;
    match.excitement = 1;
    return { screen: SCREEN_GOAL };
  }

  if (name === 'end') {
    match.score = { red: 2, blue: 1 };
    match.timeLeft = 0;
    match.halfLabel = 'Full time';
    match.phase = 'fulltime';
    return { screen: SCREEN_FULLTIME };
  }

  // start: the kickoff scene, untouched, under the title panel.
  match.phase = 'kickoff';
  match.phaseTimer = 99;
  return { screen: SCREEN_TITLE };
}
