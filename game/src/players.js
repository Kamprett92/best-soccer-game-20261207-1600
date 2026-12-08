// The ten footballers: their bodies, their stamina, and the brains that
// move them. One of the red outfield players is yours — the game hands
// you the red shirt nearest the ball, so you are always in the play.
// Everyone else is AI: teammates hold their shape and offer for a pass,
// opponents press the ball carrier and shoot when they smell a goal,
// and both goalkeepers guard their line and rush a close ball.
import { BALL, FORMATION, MATCH, PITCH, PLAYER, TEAMS } from './config.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, index, formation, rng) {
  const t = TEAMS[team];
  const home = {
    x: PITCH.margin + formation.x * (PITCH.width - PITCH.margin * 2),
    y: PITCH.margin + formation.y * (PITCH.height - PITCH.margin * 2),
  };
  // The blue side mirrors its formation so it defends its own left goal.
  if (!t.attacksRight) home.x = PITCH.width - home.x;
  return {
    team,
    index,
    role: formation.role,
    number: index + 1,
    x: home.x,
    y: home.y,
    homeX: home.x,
    homeY: home.y,
    vx: 0,
    vy: 0,
    faceX: t.attacksRight ? 1 : -1,
    faceY: 0,
    stamina: MATCH.staminaMax,
    skin: t.skinTones[index % t.skinTones.length],
    hasBall: false,
    kickCooldown: 0,
    dive: 0, // goalkeeper dive timer, 0 when standing
    diveX: 0,
    diveY: 0,
  };
}

export function createTeams(rng) {
  const red = FORMATION.map((f, i) => makePlayer('red', i, f, rng));
  const blue = FORMATION.map((f, i) => makePlayer('blue', i, f, rng));
  const all = [...red, ...blue];
  let controlled = red[4]; // the red forward starts with the ball at kickoff

  function nearestTo(team, x, y, excludeGk = true) {
    let best = null;
    let bestD = Infinity;
    for (const p of all) {
      if (p.team !== team) continue;
      if (excludeGk && p.role === 'GK') continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function resetPositions(kickoffTeam) {
    for (const p of all) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
      p.kickCooldown = 0;
      p.dive = 0;
    }
    // The kickoff side's forward and midfielder stand over the ball.
    const takers = kickoffTeam === 'red' ? red : blue;
    takers[4].x = PITCH.width / 2 - 16;
    takers[4].y = PITCH.height / 2;
    takers[3].x = PITCH.width / 2 + 22;
    takers[3].y = PITCH.height / 2 + 26;
    controlled = takers[4];
  }

  function moveToward(p, tx, ty, dt, speedScale = 1) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    const speed = PLAYER.walkSpeed * speedScale;
    const wantX = (dx / d) * speed;
    const wantY = (dy / d) * speed;
    p.vx += clamp(wantX - p.vx, -PLAYER.acceleration * dt, PLAYER.acceleration * dt);
    p.vy += clamp(wantY - p.vy, -PLAYER.acceleration * dt, PLAYER.acceleration * dt);
    if (Math.hypot(p.vx, p.vy) > 8) {
      p.faceX = p.vx / Math.hypot(p.vx, p.vy);
      p.faceY = p.vy / Math.hypot(p.vx, p.vy);
    }
  }

  function keepInBounds(p) {
    const left = PITCH.margin + PLAYER.radius;
    const right = PITCH.width - PITCH.margin - PLAYER.radius;
    const top = PITCH.margin + PLAYER.radius;
    const bottom = PITCH.height - PITCH.margin - PLAYER.radius;
    if (p.x < left) { p.x = left; p.vx = Math.abs(p.vx) * 0.3; }
    if (p.x > right) { p.x = right; p.vx = -Math.abs(p.vx) * 0.3; }
    if (p.y < top) { p.y = top; p.vy = Math.abs(p.vy) * 0.3; }
    if (p.y > bottom) { p.y = bottom; p.vy = -Math.abs(p.vy) * 0.3; }
  }

  function separatePlayers() {
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        const a = all[i];
        const b = all[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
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

  // --- the AI brain, one decision per player per step -------------------
  function think(p, ball, dt) {
    const team = TEAMS[p.team];
    const goalX = team.attacksRight ? PITCH.width - PITCH.margin : PITCH.margin;
    const ownGoalX = team.attacksRight ? PITCH.margin : PITCH.width - PITCH.margin;
    const ballD = dist(p.x, p.y, ball.x, ball.y);
    const myTeamHasBall = ball.lastTouch === p.team;
    const iHaveBall = p.hasBall;

    if (p.role === 'GK') {
      // A goalkeeper who has caught the ball holds it a beat, then
      // distributes it upfield instead of standing on it forever.
      if (p.hasBall) {
        if (p.ballHoldTime > 0.8) p.wantPass = true;
        return;
      }
      // Shuffle along the line with the ball; rush out when it is close.
      const guardX = ownGoalX + (team.attacksRight ? 16 : -16);
      const guardY = clamp(ball.y, PITCH.height / 2 - 62, PITCH.height / 2 + 62);
      if (ballD < 80 && ball.lastTouch !== p.team && p.dive <= 0) {
        moveToward(p, ball.x, ball.y, dt, 1.25);
        if (ballD < 44) {
          p.dive = 0.45;
          p.diveX = (ball.x - p.x) / Math.max(ballD, 1);
          p.diveY = (ball.y - p.y) / Math.max(ballD, 1);
        }
      } else {
        moveToward(p, guardX, guardY, dt, 1.05);
      }
      return;
    }

    if (iHaveBall) {
      // Carry it up the pitch; shoot from close range, pass when crowded.
      const goalD = dist(p.x, p.y, goalX, PITCH.height / 2);
      const nearestFoe = nearestTo(p.team === 'red' ? 'blue' : 'red', p.x, p.y, false);
      const foeD = nearestFoe ? dist(p.x, p.y, nearestFoe.x, nearestFoe.y) : 999;
      if (goalD < 180) {
        p.wantShoot = true;
      } else if (foeD < 46) {
        p.wantPass = true;
      } else {
        const pushX = goalX + (p.team === 'red' ? -40 : 40);
        moveToward(p, pushX, clamp(p.y + (PITCH.height / 2 - p.y) * 0.2, PITCH.margin + 30, PITCH.height - PITCH.margin - 30), dt, 0.92);
      }
      return;
    }

    if (myTeamHasBall) {
      // Offer for a pass: drift into space ahead of the ball, keep shape.
      const ahead = team.attacksRight ? 90 : -90;
      const tx = clamp(p.homeX + ahead * 0.6 + (ball.x - PITCH.width / 2) * 0.25, PITCH.margin + 30, PITCH.width - PITCH.margin - 30);
      const ty = clamp(p.homeY + (ball.y - PITCH.height / 2) * 0.3, PITCH.margin + 30, PITCH.height - PITCH.margin - 30);
      moveToward(p, tx, ty, dt, 0.75);
      return;
    }

    // Defending: the two nearest outfield players press, the rest drop back.
    const pressers = all
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const pressing = pressers[0] === p || pressers[1] === p;
    if (pressing) {
      moveToward(p, ball.x, ball.y, dt, 1.0);
    } else {
      const tx = clamp(p.homeX + (ball.x - PITCH.width / 2) * 0.35, PITCH.margin + 30, PITCH.width - PITCH.margin - 30);
      const ty = clamp(p.homeY + (ball.y - PITCH.height / 2) * 0.35, PITCH.margin + 30, PITCH.height - PITCH.margin - 30);
      moveToward(p, tx, ty, dt, 0.8);
    }
  }

  return {
    red,
    blue,
    all,
    get controlled() {
      return controlled;
    },
    setControlled(p) {
      controlled = p;
    },
    resetPositions,
    nearestTo,
    /** Step every player: AI for all but the controlled one, then integrate. */
    step(dt, ball, controlledMove, sprinting) {
      for (const p of all) {
        p.kickCooldown = Math.max(0, p.kickCooldown - dt);
        p.wantShoot = false;
        p.wantPass = false;
        p.ballHoldTime = p.hasBall ? (p.ballHoldTime || 0) + dt : 0;
        if (p === controlled) {
          // Human: steer, with sprint draining stamina.
          const sprint = sprinting && p.stamina > 1 && (controlledMove.x !== 0 || controlledMove.y !== 0);
          const speed = sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
          if (sprint) p.stamina = Math.max(0, p.stamina - MATCH.sprintDrainPerSecond * dt);
          else p.stamina = Math.min(MATCH.staminaMax, p.stamina + MATCH.staminaRegenPerSecond * dt);
          const wantX = controlledMove.x * speed;
          const wantY = controlledMove.y * speed;
          p.vx += clamp(wantX - p.vx, -PLAYER.acceleration * dt, PLAYER.acceleration * dt);
          p.vy += clamp(wantY - p.vy, -PLAYER.acceleration * dt, PLAYER.acceleration * dt);
          if (Math.hypot(p.vx, p.vy) > 8) {
            p.faceX = p.vx / Math.hypot(p.vx, p.vy);
            p.faceY = p.vy / Math.hypot(p.vx, p.vy);
          }
        } else {
          think(p, ball, dt);
          p.stamina = Math.min(MATCH.staminaMax, p.stamina + MATCH.staminaRegenPerSecond * dt);
        }
        if (p.dive > 0) {
          p.dive -= dt;
          p.vx = p.diveX * 480;
          p.vy = p.diveY * 480;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        keepInBounds(p);
      }
      separatePlayers();
      // Hand control to the red shirt nearest the ball when the ball is loose.
      if (ball.lastTouch !== 'red' && !controlled.hasBall) {
        const next = nearestTo('red', ball.x, ball.y);
        if (next && next !== controlled && dist(next.x, next.y, ball.x, ball.y) < dist(controlled.x, controlled.y, ball.x, ball.y) - 40) {
          controlled = next;
        }
      }
    },
    /** Whoever is closest to a loose ball takes it; returns the taker. */
    claimBall(ball) {
      if (ball.z > 26) return null;
      let best = null;
      let bestD = Infinity;
      for (const p of all) {
        if (p.kickCooldown > 0) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best && bestD < (best.role === 'GK' ? 40 : PLAYER.kickRange)) {
        for (const p of all) p.hasBall = false;
        best.hasBall = true;
        ball.lastTouch = best.team;
        return best;
      }
      return null;
    },
    /** Best passing target for `from`: a teammate ahead, in the open. */
    bestPassTarget(from) {
      let best = null;
      let bestScore = -Infinity;
      for (const p of all) {
        if (p.team !== from.team || p === from || p.role === 'GK') continue;
        const dx = p.x - from.x;
        const dy = p.y - from.y;
        const d = Math.hypot(dx, dy);
        if (d < 30 || d > 420) continue;
        const forward = TEAMS[from.team].attacksRight ? dx : -dx;
        const foe = nearestTo(from.team === 'red' ? 'blue' : 'red', p.x, p.y, false);
        const space = foe ? dist(p.x, p.y, foe.x, foe.y) : 200;
        const score = forward * 0.9 + space * 1.4 - d * 0.4;
        if (score > bestScore) {
          bestScore = score;
          best = p;
        }
      }
      return best;
    },
  };
}
