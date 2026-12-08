// Charge Pass — the brains: where every player who is not the human runs,
// when the AI passes and shoots, how the goalkeeper reads a shot, and the
// autopilot that plays the human's team in staged screenshots and tests.
import { AI, GOAL, PITCH, PLAYER } from './config.js';
import { dist } from './world.js';

// Where this player wants to be right now, and whether to sprint.
export function aiMoveTarget(state, p) {
  const ball = state.ball;
  const ownGoalX = p.side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const attackX = p.side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  if (p.role === 'GK') return keeperMove(state, p, ownGoalX);
  const hasBall = ball.owner && ball.owner.side === p.side;
  const carrier = ball.owner;
  const pressing = state[p.side].pressingId === 'high' ? 1.35 : state[p.side].pressingId === 'low' ? 0.7 : 1.0;

  if (!hasBall) {
    // Defence: the closest outfielders press the carrier, the rest hold shape.
    const dCarrier = carrier ? dist(p.x, p.y, carrier.x, carrier.y) : Infinity;
    const rank = pressRank(state, p);
    if (carrier && dCarrier < AI.pressRadius * pressing && rank <= 2) {
      return { x: carrier.x - p.x, y: carrier.y - p.y, sprint: dCarrier > 60 };
    }
    // Loose ball: the nearest player of each side chases it.
    if (!carrier && rank === 1) {
      return { x: ball.x - p.x, y: ball.y - p.y, sprint: true };
    }
    return { x: shapeX(state, p) - p.x, y: shapeY(state, p) - p.y, sprint: false };
  }

  // Attack: teammates hold a shape shifted toward the ball and make runs.
  if (carrier === p) {
    // The AI ball carrier dribbles at goal, veering away from the nearest defender.
    const goalY = PITCH.y + PITCH.h / 2;
    let tx = attackX - p.x;
    let ty = goalY - p.y;
    const nearest = nearestOpponent(state, p);
    if (nearest && dist(p.x, p.y, nearest.x, nearest.y) < 70) {
      tx += (p.x - nearest.x) * 0.6;
      ty += (p.y - nearest.y) * 0.6;
    }
    return { x: tx, y: ty, sprint: dist(p.x, p.y, attackX, goalY) > 320 };
  }
  return { x: runX(state, p) - p.x, y: runY(state, p) - p.y, sprint: false };
}

function keeperMove(state, p, ownGoalX) {
  const ball = state.ball;
  const cy = PITCH.y + PITCH.h / 2;
  const lineX = ownGoalX + (p.side === 'home' ? AI.keeperLine : -AI.keeperLine);
  // The keeper shades toward the ball's height, so a well-placed shot to
  // the corner still beats him — but he is close enough that most shots
  // are a genuine contest, not a free goal.
  let ty = clamp(cy + (ball.y - cy) * 0.8, cy - GOAL.mouth / 2 + 10, cy + GOAL.mouth / 2 - 10);
  let tx = lineX;
  // A shot flying at the goal: dive at where it will cross the line, but
  // only once it is close enough to react to — a long-range rocket beats
  // the keeper, a close one does not. The dive is a commitment: the keeper
  // guesses the crossing point once (with error) and cannot re-aim, so a
  // well-placed shot to the corner beats him.
  if (!ball.owner && ball.vx !== 0) {
    const flyingAtUs = (p.side === 'home' && ball.vx < -300) || (p.side === 'away' && ball.vx > 300);
    const closeEnough = Math.abs(ball.x - ownGoalX) < 420;
    if (flyingAtUs && closeEnough) {
      if (!p.diveTarget) {
        const t = Math.abs((ownGoalX - ball.x) / ball.vx);
        const crossY = ball.y + ball.vy * t + state.rng.range(-18, 18);
        p.diveTarget = {
          x: ownGoalX + (p.side === 'home' ? 8 : -8),
          y: clamp(crossY, cy - GOAL.mouth / 2, cy + GOAL.mouth / 2),
        };
      }
      return { x: p.diveTarget.x - p.x, y: p.diveTarget.y - p.y, sprint: false };
    }
  }
  p.diveTarget = null;
  return { x: tx - p.x, y: ty - p.y, sprint: false };
}

// The team's shape: formation spot, shifted toward the ball and squeezed
// toward its own half when defending.
function shapeX(state, p) {
  const ball = state.ball;
  const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22;
  const hasBall = ball.owner && ball.owner.side === p.side;
  const base = p.homeX + shift * (hasBall ? 1 : 0.6);
  return clamp(base, PITCH.x + 24, PITCH.x + PITCH.w - 24);
}

function shapeY(state, p) {
  const ball = state.ball;
  const shift = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.18;
  return clamp(p.homeY + shift, PITCH.y + 24, PITCH.y + PITCH.h - 24);
}

// Attacking runs: forwards push up when the charge is high, midfielders
// spread into the lanes beside the carrier.
function runX(state, p) {
  const charge = state[p.side].charge;
  const push = p.role === 'FW' ? 60 + charge * 18 : p.role === 'MF' ? 30 + charge * 8 : 0;
  const dir = p.side === 'home' ? 1 : -1;
  return clamp(shapeX(state, p) + push * dir, PITCH.x + 24, PITCH.x + PITCH.w - 24);
}

function runY(state, p) {
  const carrier = state.ball.owner;
  if (!carrier) return shapeY(state, p);
  // Spread away from the carrier's lane so a pass always has somewhere to go.
  const lane = carrier.y < PITCH.y + PITCH.h / 2 ? 1 : -1;
  const away = p.homeY + lane * 70;
  return clamp(p.homeY * 0.4 + away * 0.6 + (state.ball.y - (PITCH.y + PITCH.h / 2)) * 0.1, PITCH.y + 24, PITCH.y + PITCH.h - 24);
}

function pressRank(state, p) {
  const carrier = state.ball.owner;
  if (!carrier) {
    let rank = 1;
    for (const q of state[p.side].players) {
      if (q === p || q.role === 'GK') continue;
      if (dist(q.x, q.y, state.ball.x, state.ball.y) < dist(p.x, p.y, state.ball.x, state.ball.y)) rank += 1;
    }
    return rank;
  }
  let rank = 1;
  for (const q of state[p.side].players) {
    if (q === p || q.role === 'GK') continue;
    if (dist(q.x, q.y, carrier.x, carrier.y) < dist(p.x, p.y, carrier.x, carrier.y)) rank += 1;
  }
  return rank;
}

function nearestOpponent(state, p) {
  const foes = p.side === 'home' ? state.away.players : state.home.players;
  let best = null;
  let bestD = Infinity;
  for (const q of foes) {
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

// Pass / shoot / tackle decisions for AI-controlled players.
export function aiAction(state, p) {
  const ball = state.ball;
  const act = { pass: false, shoot: false, tackle: false };
  if (ball.owner === p) {
    if (p.actionCd > 0) return act;
    const goalX = p.side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    const dGoal = dist(p.x, p.y, goalX, PITCH.y + PITCH.h / 2);
    const nearest = nearestOpponent(state, p);
    const pressured = nearest && dist(p.x, p.y, nearest.x, nearest.y) < 46;
    const charge = state[p.side].charge;
    if (dGoal < 280 && (charge >= 3 || state.rng.next() < 0.15)) {
      act.shoot = true;
    } else if (pressured) {
      act.pass = state.rng.next() < 0.85;
    } else if (dGoal > 420) {
      act.pass = state.rng.next() < 0.3;
    }
    return act;
  }
  if (ball.owner && ball.owner.side !== p.side && p.role !== 'GK') {
    if (dist(p.x, p.y, ball.owner.x, ball.owner.y) < PLAYER.tackleRange + 8 && p.tackleCd <= 0) {
      act.tackle = state.rng.next() < 0.5;
    }
  }
  return act;
}

// Best pass target: forward progress first, then openness, then alignment
// with where the passer is already facing.
export function choosePassTarget(state, passer) {
  const side = passer.side === 'home' ? state.home : state.away;
  const foes = passer.side === 'home' ? state.away.players : state.home.players;
  const attackDir = passer.side === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const t of side.players) {
    if (t === passer) continue;
    const d = dist(passer.x, passer.y, t.x, t.y);
    if (d < 40 || d > 620) continue;
    const forward = (t.x - passer.x) * attackDir;
    let nearestFoe = Infinity;
    for (const f of foes) nearestFoe = Math.min(nearestFoe, dist(t.x, t.y, f.x, f.y));
    const facing = (t.x - passer.x) * passer.fx + (t.y - passer.y) * passer.fy;
    const score = forward * 1.1 + nearestFoe * 0.9 + facing * 0.25 + t.passing * 0.4 - d * 0.12;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

// The autopilot: drives the human's player the way a decent player would,
// so staged screenshots and headless tests play real football.
export function autopilotControl(state, p) {
  const ball = state.ball;
  const control = { mx: 0, my: 0, sprint: false, pass: false, shoot: false, tackle: false };
  const move = aiMoveTarget(state, p);
  const len = Math.hypot(move.x, move.y) || 1;
  control.mx = move.x / len;
  control.my = move.y / len;
  control.sprint = !!move.sprint;
  const act = aiAction(state, p);
  control.pass = act.pass;
  control.shoot = act.shoot;
  control.tackle = act.tackle;
  // When defending, the autopilot chases the carrier instead of holding shape.
  if (!ball.owner || ball.owner.side !== 'home') {
    const target = ball.owner || ball;
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dl = Math.hypot(dx, dy) || 1;
    if (pressRank(state, p) <= 2) {
      control.mx = dx / dl;
      control.my = dy / dl;
      control.sprint = dl > 80;
    }
  }
  return control;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
