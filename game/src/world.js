// Charge Pass — the match itself: state, physics, passing, shooting,
// tackling, stamina, charge, goals and the clock. Pure logic, no browser
// APIs, so it runs identically in the browser and in the headless tests.
import { BALL, CHARGE, GOAL, MATCH, PASS, PITCH, PLAYER, STAMINA } from './config.js';
import { FORMATIONS } from './data.js';
import { aiAction, aiMoveTarget, autopilotControl, choosePassTarget } from './ai.js';

export function createMatch(opts) {
  const { homeTeam, awayTeam, squads, seed, stadium, weather, formationId, pressingId } = opts;
  const rng = opts.rng;
  const state = {
    seed,
    rng,
    formations: FORMATIONS,
    stadium,
    weather,
    home: makeSide('home', homeTeam, squads[homeTeam.id], formationId, pressingId),
    away: makeSide('away', awayTeam, squads[awayTeam.id], formationId, pressingId),
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vz: 0, vx: 0, vy: 0, owner: null, lastTouch: 'home', pass: null },
    half: 1,
    clockSeconds: 0,
    phase: 'kickoff',
    phaseT: 0,
    kickingTeam: 'home',
    controlled: null,
    events: [],
    goalFlash: null,
    feed: [],
    over: false,
    winner: null,
    pens: null,
  };
  resetKickoff(state, 'home');
  return state;
}

function makeSide(side, team, squad, formationId, pressingId) {
  return {
    side,
    team,
    squad,
    formationId,
    pressingId,
    players: [],
    score: 0,
    charge: 0,
    bestChain: 0,
    stats: { passes: 0, completed: 0, shots: 0, goals: 0, tackles: 0, steals: 0 },
  };
}

// Place both teams on their formation spots and give the kicking team the ball.
export function resetKickoff(state, kickingTeam) {
  const { home, away } = state;
  placeSide(state, home, false);
  placeSide(state, away, true);
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = PITCH.y + PITCH.h / 2;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.pass = null;
  const kicker = (kickingTeam === 'home' ? home : away).players[3];
  state.ball.owner = kicker;
  state.ball.lastTouch = kickingTeam;
  state.kickingTeam = kickingTeam;
  state.phase = 'kickoff';
  state.phaseT = 0;
  state.controlled = pickControlled(state);
}

function placeSide(state, side, mirrored) {
  const { formationId } = side;
  const spots = formationSpots(state, side, formationId);
  // After a goal or at half-time the players walk back to their spots, but
  // they keep their legs: stamina and substitutions persist for the match.
  const existing = side.players.length === MATCH.playersPerSide ? side.players : null;
  side.players = [];
  for (let i = 0; i < MATCH.playersPerSide; i += 1) {
    const def = side.squad[i];
    const spot = spots[i];
    const x = mirrored ? 1 - spot[0] : spot[0];
    const y = mirrored ? 1 - spot[1] : spot[1];
    const px = PITCH.x + x * PITCH.w;
    const py = PITCH.y + y * PITCH.h;
    if (existing) {
      const p = existing[i];
      p.x = px; p.y = py; p.homeX = px; p.homeY = py;
      p.vx = 0; p.vy = 0; p.fx = mirrored ? -1 : 1; p.fy = 0;
      p.tackleCd = 0; p.stumbleT = 0; p.actionCd = 0; p.sprinting = false; p.diveTarget = null;
      side.players.push(p);
      continue;
    }
    side.players.push({
      id: `${side.side}-${i}`,
      side: side.side,
      squadIndex: i,
      name: def.name,
      number: def.number,
      role: def.role,
      pace: def.pace,
      passing: def.passing,
      shooting: def.shooting,
      staminaMax: def.stamina,
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      fx: mirrored ? -1 : 1,
      fy: 0,
      stamina: def.stamina,
      tackleCd: 0,
      stumbleT: 0,
      actionCd: 0,
      diveTarget: null,
      sprinting: false,
      homeX: px,
      homeY: py,
    });
  }
}

// Formation spots: index 0 is the goalkeeper, the rest are the six outfield
// spots of the formation, in team-local coords (0 = own goal, 1 = their goal).
export function formationSpots(state, side, formationId) {
  const formation = state.formations.find((f) => f.id === formationId) || state.formations[0];
  return [[0.04, 0.5], ...formation.spots];
}

// The player the human drives: the ball owner when we have it, otherwise
// the closest outfield player to the ball.
export function pickControlled(state) {
  const home = state.home;
  if (state.ball.owner && state.ball.owner.side === 'home') return state.ball.owner;
  let best = null;
  let bestD = Infinity;
  for (const p of home.players) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best || home.players[1];
}

// One fixed step of the match. `control` drives the human's player:
// { mx, my, sprint, pass, shoot, tackle, clickX, clickY, clickPass }.
export function stepWorld(state, control, dt) {
  if (state.over) return;
  state.phaseT += dt;
  if (state.phase === 'kickoff' && state.phaseT >= MATCH.kickoffPause) {
    state.phase = 'play';
  } else if (state.phase === 'goal' && state.phaseT >= MATCH.goalPause) {
    resetKickoff(state, state.goalFlash.conceded);
    return;
  } else if (state.phase === 'out' && state.phaseT >= 1.0) {
    state.phase = 'play';
  }
  if (state.phase !== 'play') return;

  state.clockSeconds += dt;
  const totalSeconds = MATCH.halfSeconds * MATCH.halves;
  if (state.clockSeconds >= MATCH.halfSeconds * state.half) {
    if (state.half === 1) {
      state.half = 2;
      state.clockSeconds = MATCH.halfSeconds;
      state.phase = 'halftime';
      return;
    }
    endMatch(state);
    return;
  }

  stepPlayers(state, control, dt);
  stepBall(state, dt);
  stepPossession(state);
  checkGoal(state);
  checkOutOfBounds(state);
  state.controlled = pickControlled(state);
}

function stepPlayers(state, control, dt) {
  for (const side of [state.home, state.away]) {
    for (const p of side.players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.stumbleT = Math.max(0, p.stumbleT - dt);
      p.actionCd = Math.max(0, (p.actionCd || 0) - dt);
      let move;
      let act = null;
      if (p === state.controlled && p.side === 'home') {
        move = { x: control.mx || 0, y: control.my || 0, sprint: !!control.sprint };
        act = control;
      } else {
        move = aiMoveTarget(state, p);
        act = aiAction(state, p);
      }
      applyMove(state, p, move, dt);
      if (act) {
        if (act.pass && state.ball.owner === p) doPass(state, p, act.clickX, act.clickY);
        if (act.shoot && state.ball.owner === p) doShoot(state, p);
        if (act.tackle && p.tackleCd <= 0) doTackle(state, p);
      }
    }
  }
}

function applyMove(state, p, move, dt) {
  const tired = p.stamina < STAMINA.tiredBelow;
  const paceMult = 0.85 + (p.pace / 100) * 0.3;
  let speed = PLAYER.baseSpeed * paceMult * (tired ? STAMINA.tiredSpeedMult : 1);
  p.sprinting = !!move.sprint && p.stamina > 1 && (move.x !== 0 || move.y !== 0);
  if (p.sprinting) speed *= PLAYER.sprintMult;
  if (p.stumbleT > 0) speed *= 0.35;
  const len = Math.hypot(move.x, move.y) || 1;
  const tx = (move.x / len) * speed;
  const ty = (move.y / len) * speed;
  p.vx += (tx - p.vx) * Math.min(1, PLAYER.accel * dt / speed + 0.25);
  p.vy += (ty - p.vy) * Math.min(1, PLAYER.accel * dt / speed + 0.25);
  if (move.x === 0 && move.y === 0) { p.vx *= 0.8; p.vy *= 0.8; }
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 30, PITCH.x + PITCH.w + 30);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 30, PITCH.y + PITCH.h + 30);
  if (Math.abs(p.vx) + Math.abs(p.vy) > 4) {
    p.fx = p.vx / (Math.hypot(p.vx, p.vy) || 1);
    p.fy = p.vy / (Math.hypot(p.vx, p.vy) || 1);
  }
  // Stamina: sprinting spends it fast, jogging spends a little, idling earns it back.
  if (p.sprinting) p.stamina -= STAMINA.sprintDrain * dt;
  else if (Math.abs(p.vx) + Math.abs(p.vy) > 60) p.stamina -= STAMINA.jogDrain * dt;
  else p.stamina += STAMINA.regen * dt;
  p.stamina = clamp(p.stamina, 0, STAMINA.max);
}

function stepBall(state, dt) {
  const ball = state.ball;
  const weather = state.weather;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.fx * 16;
    ball.y = o.y + o.fy * 16;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  const friction = Math.pow(1 - BALL.friction * weather.frictionMult * dt, 1);
  ball.vx *= Math.max(0, 1 - BALL.friction * weather.frictionMult * dt);
  ball.vy *= Math.max(0, 1 - BALL.friction * weather.frictionMult * dt);
  ball.vx += weather.windX * dt;
  ball.vy += weather.windY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 520 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }
  // Side walls bounce, unless the ball is flying over a goal mouth.
  if (ball.y < PITCH.y + 4 && ball.vy < 0) { ball.y = PITCH.y + 4; ball.vy *= -0.55; }
  if (ball.y > PITCH.y + PITCH.h - 4 && ball.vy > 0) { ball.y = PITCH.y + PITCH.h - 4; ball.vy *= -0.55; }
}

// Loose ball: passes complete, interceptions happen, anyone close claims it.
function stepPossession(state) {
  const ball = state.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.pass) {
    const t = ball.pass.target;
    if (dist(ball.x, ball.y, t.x, t.y) < 26 || speed < 60) {
      completePass(state, t);
      return;
    }
    // Interception: an opponent close to the ball's path, ball low enough.
    if (ball.z < 14) {
      const defending = ball.pass.team === 'home' ? state.away : state.home;
      for (const p of defending.players) {
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.interceptRadius) {
          interceptPass(state, p);
          return;
        }
      }
    }
  }
  // A loose ball is claimed by the nearest player who can reach it. While
  // a pass is in flight the ball belongs to the pass: only its target or an
  // interception resolves it, so passes are not picked off by proximity.
  if (speed < 240 && !ball.pass) {
    let best = null;
    let bestD = PLAYER.controlRadius + 6;
    for (const side of [state.home, state.away]) {
      for (const p of side.players) {
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) { bestD = d; best = p; }
      }
    }
    if (best) claimBall(state, best);
  }
}

function completePass(state, target) {
  const ball = state.ball;
  const team = ball.pass.team === 'home' ? state.home : state.away;
  team.stats.completed += 1;
  team.charge = Math.min(CHARGE.max, team.charge + 1);
  team.bestChain = Math.max(team.bestChain, team.charge);
  ball.pass = null;
  claimBall(state, target);
}

function interceptPass(state, defender) {
  const ball = state.ball;
  const lostTeam = ball.pass.team === 'home' ? state.home : state.away;
  lostTeam.charge = 0;
  ball.pass = null;
  claimBall(state, defender);
  pushFeed(state, `${defender.name} cuts out the pass`);
}

function claimBall(state, player) {
  const ball = state.ball;
  ball.owner = player;
  ball.lastTouch = player.side;
  ball.pass = null;
  ball.vx = 0;
  ball.vy = 0;
}

export function doPass(state, passer, clickX, clickY) {
  if (passer.actionCd > 0) return;
  const ball = state.ball;
  const side = passer.side === 'home' ? state.home : state.away;
  side.stats.passes += 1;
  let target = null;
  if (typeof clickX === 'number' && typeof clickY === 'number') {
    target = nearestTeammate(state, passer, clickX, clickY);
  }
  if (!target) target = choosePassTarget(state, passer);
  if (!target) return;
  const tired = passer.stamina < STAMINA.tiredBelow;
  let error = PASS.baseError + PASS.errorPerRating * passer.passing + state.weather.passErrorAdd;
  if (tired) error *= STAMINA.tiredPassErrorMult;
  const angle = Math.atan2(target.y - passer.y, target.x - passer.x) + state.rng.range(-error, error);
  const leadX = target.x + target.vx * PASS.leadSeconds;
  const leadY = target.y + target.vy * PASS.leadSeconds;
  const d = Math.max(60, dist(passer.x, passer.y, leadX, leadY));
  const speed = Math.min(BALL.maxSpeed, BALL.passSpeed + d * 0.35);
  passer.actionCd = 0.7;
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.pass = { team: passer.side, target, from: passer };
  ball.lastTouch = passer.side;
  pushFeed(state, `${passer.name} passes to ${target.name}`);
}

function nearestTeammate(state, passer, x, y) {
  const side = passer.side === 'home' ? state.home : state.away;
  let best = null;
  let bestD = Infinity;
  for (const p of side.players) {
    if (p === passer) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return bestD < 160 ? best : null;
}

export function doShoot(state, shooter) {
  if (shooter.actionCd > 0) return;
  const ball = state.ball;
  const side = shooter.side === 'home' ? state.home : state.away;
  const attackingRight = shooter.side === 'home';
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  side.stats.shots += 1;
  const d = dist(shooter.x, shooter.y, goalX, goalY);
  const tired = shooter.stamina < STAMINA.tiredBelow;
  let error = 0.16 - shooter.shooting * 0.001 + side.charge * CHARGE.shotErrorPer;
  error = Math.max(CHARGE.minShotError, error * (tired ? 1.4 : 1));
  let aimY;
  if (side.charge >= 3) {
    // A charged shot is placed, not blasted: pick the corner further from
    // the keeper, where a save is hardest.
    const keeper = attackingRight ? state.away.players[0] : state.home.players[0];
    const farSide = keeper.y > goalY ? -1 : 1;
    aimY = goalY + farSide * GOAL.mouth * 0.38 + state.rng.range(-8, 8);
  } else {
    aimY = goalY + state.rng.range(-error, error) * GOAL.mouth * 1.4;
  }
  const angle = Math.atan2(aimY - shooter.y, goalX - shooter.x);
  const power = Math.min(BALL.maxShotSpeed, BALL.shotBase + side.charge * BALL.shotPerCharge + shooter.shooting * 1.2);
  shooter.actionCd = 1.0;
  ball.owner = null;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = 50 + power * 0.1;
  ball.pass = null;
  ball.lastTouch = shooter.side;
  pushFeed(state, `${shooter.name} shoots! Charge x${side.charge}`);
}

export function doTackle(state, tackler) {
  const ball = state.ball;
  const carrier = ball.owner;
  tackler.tackleCd = PLAYER.tackleCooldown;
  tackler.stamina = Math.max(0, tackler.stamina - STAMINA.tackleCost);
  const side = tackler.side === 'home' ? state.home : state.away;
  side.stats.tackles += 1;
  if (!carrier || carrier.side === tackler.side) return;
  if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > PLAYER.tackleRange + 14) return;
  const chance = 0.55 + (tackler.stamina / 100) * 0.15 - (carrier.pace / 100) * 0.2;
  if (state.rng.next() < chance) {
    const lostTeam = carrier.side === 'home' ? state.home : state.away;
    lostTeam.charge = 0;
    ball.owner = null;
    ball.vx = (tackler.x - carrier.x) * 4 + state.rng.range(-40, 40);
    ball.vy = (tackler.y - carrier.y) * 4 + state.rng.range(-40, 40);
    side.stats.steals += 1;
    claimBall(state, tackler);
    pushFeed(state, `${tackler.name} wins it back`);
  } else {
    tackler.stumbleT = 0.6;
    pushFeed(state, `${tackler.name} mistimes the tackle`);
  }
}

function checkGoal(state) {
  const ball = state.ball;
  if (ball.owner || ball.pass) return;
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) <= GOAL.mouth / 2;
  if (ball.x < PITCH.x - 2 && inMouth && ball.z < 34) {
    if (trySave(state, state.home.players[0])) return;
    scoreGoal(state, 'away', 'home');
  } else if (ball.x > PITCH.x + PITCH.w + 2 && inMouth && ball.z < 34) {
    if (trySave(state, state.away.players[0])) return;
    scoreGoal(state, 'home', 'away');
  }
}

// A save is a judgement call, not a coin flip on one pixel: the keeper's
// chance depends on how well placed the shot is, how close he got to it,
// and how hard it was hit. Central shots are his; corners beat him.
function trySave(state, keeper) {
  const ball = state.ball;
  const cy = PITCH.y + PITCH.h / 2;
  const d = dist(keeper.x, keeper.y, ball.x, ball.y);
  if (ball.z >= 26 || d > 60) return false;
  const placement = Math.abs(ball.y - cy) / (GOAL.mouth / 2);
  const speed = Math.hypot(ball.vx, ball.vy);
  let chance = 0.98 - placement * 0.35 - Math.max(0, d - 10) * 0.012 + (speed > 800 ? -0.05 : 0);
  chance = Math.max(0.1, Math.min(0.97, chance));
  if (state.rng.next() < chance) {
    saveShot(state, keeper, keeper.side);
    return true;
  }
  return false;
}

function saveShot(state, keeper, sideId) {
  const ball = state.ball;
  ball.vx = (sideId === 'home' ? 1 : -1) * 260;
  ball.vy = state.rng.range(-220, 220);
  ball.vz = 40;
  pushFeed(state, `${keeper.name} saves it!`);
  state.goalFlash = { team: null, saved: true, t: 0 };
}

function scoreGoal(state, scoringSide, concedingSide) {
  const scorer = scoringSide === 'home' ? state.home : state.away;
  const conceder = concedingSide === 'home' ? state.home : state.away;
  scorer.score += 1;
  scorer.stats.goals += 1;
  scorer.charge = 0;
  conceder.charge = 0;
  state.goalFlash = { team: scoringSide, conceded: concedingSide, t: 0 };
  state.phase = 'goal';
  state.phaseT = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  pushFeed(state, `GOAL! ${scorer.team.name} ${state.home.score}-${state.away.score}`);
}

function checkOutOfBounds(state) {
  const ball = state.ball;
  if (ball.owner || state.phase !== 'play') return;
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) <= GOAL.mouth / 2;
  if (ball.x < PITCH.x - 2 || ball.x > PITCH.x + PITCH.w + 2) {
    if (inMouth) return; // goals are handled by checkGoal
    restartBehind(state, ball.x < PITCH.x ? 'left' : 'right');
  } else if (ball.y < PITCH.y - 2 || ball.y > PITCH.y + PITCH.h + 2) {
    restartThrowIn(state, ball.y < PITCH.y ? 'top' : 'bottom');
  }
}

function restartBehind(state, side) {
  const ball = state.ball;
  const lastTouch = ball.lastTouch;
  const attackingRight = lastTouch === 'home';
  const wentLeft = side === 'left';
  // Attacker put it behind: goal kick for the defenders.
  // Defender put it behind: corner for the attackers.
  const corner = (wentLeft && !attackingRight) || (!wentLeft && attackingRight);
  if (corner) {
    const attackSide = lastTouch === 'home' ? state.home : state.away;
    const taker = attackSide.players[2];
    ball.x = wentLeft ? PITCH.x + 24 : PITCH.x + PITCH.w - 24;
    ball.y = wentLeft ? PITCH.y + 40 : PITCH.y + PITCH.h - 40;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    claimBall(state, taker);
    pushFeed(state, 'Corner!');
  } else {
    const defendSide = wentLeft ? state.home : state.away;
    const keeper = defendSide.players[0];
    ball.x = keeper.x + (wentLeft ? 30 : -30);
    ball.y = keeper.y;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    claimBall(state, keeper);
    pushFeed(state, 'Goal kick');
  }
  state.phase = 'out';
  state.phaseT = 0;
}

function restartThrowIn(state, edge) {
  const ball = state.ball;
  const throwTeam = ball.lastTouch === 'home' ? state.away : state.home;
  const taker = throwTeam.players[2];
  ball.x = clamp(ball.x, PITCH.x + 20, PITCH.x + PITCH.w - 20);
  ball.y = edge === 'top' ? PITCH.y + 16 : PITCH.y + PITCH.h - 16;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  claimBall(state, taker);
  pushFeed(state, 'Throw-in');
  state.phase = 'out';
  state.phaseT = 0;
}

function endMatch(state) {
  state.over = true;
  state.phase = 'fulltime';
  state.winner = state.home.score > state.away.score ? 'home' : state.away.score > state.home.score ? 'away' : 'draw';
  pushFeed(state, `Full time: ${state.home.team.name} ${state.home.score}-${state.away.score} ${state.away.team.name}`);
}

// The clock the scoreboard shows: 0:00 -> 90:00 across the two halves.
export function clockMinutes(state) {
  return (state.clockSeconds / (MATCH.halfSeconds * MATCH.halves)) * MATCH.clockMinutes;
}

export function clockText(state) {
  const m = Math.floor(clockMinutes(state));
  const s = Math.floor((clockMinutes(state) - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function pushFeed(state, text) {
  state.feed.push({ text, t: state.clockSeconds });
  if (state.feed.length > 5) state.feed.shift();
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
