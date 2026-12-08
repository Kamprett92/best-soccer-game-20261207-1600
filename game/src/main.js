// Kampung Derby — boot and the one loop. The match is built once from a
// seed, then advanced in fixed 1/60 s steps while the renderer paints
// what is there. Screens: title, play, goal, paused, full-time.
//
// ?seed=N fixes the crowd and the shot jitter. ?shot=start|play|goal|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady so a screenshot can be taken.
import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { makeRng } from './random.js';
import { createAudio } from './audio.js';
import { createBall } from './ball.js';
import { ACTION_PAUSE, ACTION_RESTART, ACTION_START, createInput } from './input.js';
import { createPitch } from './pitch.js';
import { createTeams } from './players.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
/** A stall longer than this (a hidden tab) is dropped, never replayed. */
const MAX_FRAME = 0.25;

const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
const seedValue = Number.parseInt(query.get('seed') ?? '', 10);
const seed = Number.isInteger(seedValue) ? seedValue : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');

/** Build one match: pitch, both teams, the ball and the match state. */
function buildMatch(seedNumber) {
  const rng = makeRng(seedNumber);
  const pitch = createPitch(rng);
  const teams = createTeams(rng);
  const ball = createBall(rng);
  const audio = createAudio();

  const match = {
    pitch,
    teams,
    ball,
    rng,
    audio,
    score: { red: 0, blue: 0 },
    timeLeft: MATCH.lengthSeconds,
    halfLabel: '1st half',
    excitement: 0,
    lastScorer: null,
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseTimer: MATCH.kickoffPauseSeconds,
    kickoffTeam: 'red',
    time: 0,
    goalsScored: 0,
  };

  function kickoff(forTeam) {
    match.kickoffTeam = forTeam;
    teams.resetPositions(forTeam);
    const taker = forTeam === 'red' ? teams.red[4] : teams.blue[4];
    ball.reset(PITCH.width / 2, PITCH.height / 2);
    taker.hasBall = true;
    ball.state.lastTouch = forTeam;
    match.phase = 'kickoff';
    match.phaseTimer = MATCH.kickoffPauseSeconds;
  }

  function shoot(player, aimX, aimY) {
    const dx = aimX - player.x;
    const dy = aimY - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    // A long shot climbs; a short one stays low and hard.
    const lift = distance > 260 ? BALL.shotRise : 60;
    ball.kick(Math.atan2(dy, dx), BALL.shootPower, lift, player.team);
    player.hasBall = false;
    player.kickCooldown = 0.5;
    audio.kick(1);
  }

  function pass(player) {
    const target = teams.bestPassTarget(player);
    if (!target) return false;
    // Lead the runner a little so the ball arrives at their feet.
    const aimX = target.x + target.vx * 0.25;
    const aimY = target.y + target.vy * 0.25;
    const dx = aimX - player.x;
    const dy = aimY - player.y;
    ball.kick(Math.atan2(dy, dx), BALL.passPower, 0, player.team);
    player.hasBall = false;
    player.kickCooldown = 0.4;
    audio.pass();
    return true;
  }

  function goal(team) {
    match.score[team] += 1;
    match.goalsScored += 1;
    match.lastScorer = team;
    match.phase = 'goal';
    match.phaseTimer = MATCH.goalPauseSeconds;
    match.excitement = 1;
    audio.cheer();
    audio.whistle(1);
    statusLine.textContent = `Goal! ${TEAMS[team].fullName} scores. ${match.score.red} - ${match.score.blue}.`;
  }

  function fullTime() {
    match.phase = 'fulltime';
    match.timeLeft = 0;
    match.halfLabel = 'Full time';
    audio.whistle(3);
    const winner = match.score.red === match.score.blue
      ? 'It is a draw'
      : `${TEAMS[match.score.red > match.score.blue ? 'red' : 'blue'].fullName} win`;
    statusLine.textContent = `Full time. Merah ${match.score.red}, Biru ${match.score.blue}. ${winner}.`;
  }

  // One fixed step. `input` is the live input, or a fake one with the same
  // shape for the screenshot autopilot; null means nobody is steering.
  function step(dt, input) {
    match.time += dt;
    match.excitement = Math.max(0, match.excitement - dt * 0.35);
    if (match.phase === 'fulltime') return;

    if (match.phase === 'kickoff' || match.phase === 'goal') {
      match.phaseTimer -= dt;
      if (match.phaseTimer <= 0) {
        if (match.phase === 'goal') kickoff(match.lastScorer === 'red' ? 'blue' : 'red');
        else match.phase = 'play';
      }
    }

    if (match.phase === 'play') {
      match.timeLeft -= dt;
      match.halfLabel = match.timeLeft > MATCH.lengthSeconds / 2 ? '1st half' : '2nd half';
      if (match.timeLeft <= 0) {
        fullTime();
        return;
      }
    }

    const controlled = teams.controlled;
    const move = input ? input.moveVector() : { x: 0, y: 0 };
    teams.step(dt, ball.state, move, input ? input.sprinting() : false);

    // The carrier drags the ball; a loose ball rolls and can be claimed.
    // During a celebration the ball stays in the net.
    const carrier = teams.all.find((p) => p.hasBall);
    if (carrier) {
      ball.state.x = carrier.x + carrier.faceX * 20;
      ball.state.y = carrier.y + carrier.faceY * 20;
      ball.state.z = 0;
      ball.state.vx = carrier.vx;
      ball.state.vy = carrier.vy;
      ball.state.lastTouch = carrier.team;
    } else if (match.phase !== 'goal') {
      ball.step(dt);
      teams.claimBall(ball.state);
    }

    // A defender glued to the carrier pokes the ball loose, sideways.
    if (carrier) {
      for (const p of teams.all) {
        if (p.team === carrier.team || p.kickCooldown > 0) continue;
        const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
        if (d < PLAYER.tackleRange) {
          carrier.hasBall = false;
          carrier.kickCooldown = 0.7;
          p.kickCooldown = 0.5;
          const side = rng.next() < 0.5 ? 1 : -1;
          const poke = Math.atan2(p.y - carrier.y, p.x - carrier.x) + (side * Math.PI) / 2;
          ball.kick(poke, 150, 0, p.team);
          audio.kick(0.4);
          break;
        }
      }
    }

    // Kicks and passes: the human's, then the AI's own decisions.
    for (const p of teams.all) {
      if (!p.hasBall || p.kickCooldown > 0) continue;
      if (p === controlled && input) {
        if (input.passing()) {
          pass(p);
        } else if (input.shooting()) {
          const aim = input.aim();
          if (aim) shoot(p, aim.x, aim.y);
          else {
            const goalX = TEAMS[p.team].attacksRight ? PITCH.width - PITCH.margin : PITCH.margin;
            shoot(p, goalX, PITCH.height / 2 + (p.y - PITCH.height / 2) * 0.3);
          }
        }
      } else if (p !== controlled) {
        if (p.wantShoot) {
          const goalX = TEAMS[p.team].attacksRight ? PITCH.width - PITCH.margin : PITCH.margin;
          const jitter = (rng.next() - 0.5) * 72;
          shoot(p, goalX, PITCH.height / 2 + jitter);
        } else if (p.wantPass) {
          pass(p);
        }
      }
    }

    // A goal only counts while the match is live: once the celebration
    // starts, the ball sitting in the net must not score again.
    const scored = match.phase === 'play' ? ball.crossedLine() : null;
    if (scored) goal(scored);
  }

  match.resetKickoff = kickoff;
  match.step = step;
  match.shoot = shoot;
  match.pass = pass;
  match.scoreGoal = goal;
  match.endMatch = fullTime;
  kickoff('red');
  return match;
}

const match = buildMatch(seed);
const renderer = createRenderer(canvas);

/** The ?shot= path: stage a scene, paint it twice, flag it ready. */
function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen, match.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** The real game: read input, step the match, paint, repeat. */
function runGame() {
  const input = createInput(canvas, (px, py) => renderer.toPitch(px, py));
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    statusLine.textContent = message;
  }

  function startMatch() {
    match.score = { red: 0, blue: 0 };
    match.timeLeft = MATCH.lengthSeconds;
    match.goalsScored = 0;
    match.resetKickoff('red');
    match.audio.unlock();
    match.audio.startMurmur();
    screen = SCREEN_PLAY;
    announce('Playing. Kampung Merah versus Kampung Biru. Three minutes.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_START) {
      match.audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME) startMatch();
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startMatch();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_GOAL)) {
        if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) match.step(STEP, screen === SCREEN_PLAY ? input : null);
        else match.time += STEP; // title: only the lanterns and crowd move
        accumulator -= STEP;
      }
      if (match.phase === 'fulltime' && screen === SCREEN_PLAY) screen = SCREEN_FULLTIME;
    } else {
      accumulator = 0;
    }
    if (match.phase === 'goal' && screen === SCREEN_PLAY) screen = SCREEN_GOAL;
    else if (match.phase !== 'goal' && screen === SCREEN_GOAL) screen = SCREEN_PLAY;
    renderer.draw(match, screen, match.time);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for automated playtests: start, score, inspect and end.
  window.__game = {
    match,
    get screen() {
      return screen;
    },
    scoreGoal(team) {
      match.scoreGoal(team);
    },
    endMatch() {
      match.endMatch();
    },
    startMatch,
  };

  announce('Kampung Derby. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shotName) runShot(shotName);
else runGame();
