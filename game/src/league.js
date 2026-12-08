// Charge Pass — the season: a 12-team league, three rounds and a final.
// The player faces a gentle opener, a mid-table test and a title rival;
// the other ten teams play seeded fixtures of their own, so the table the
// screenshots show is a real table, not a backdrop.
import { createMatch } from './world.js';
import { createRandom } from './random.js';
import { STADIUMS, TEAMS, WEATHERS, buildSquads } from './data.js';

export function createLeague(playerTeamId, seed) {
  const rng = createRandom(seed);
  const squads = buildSquads(seed + 7);
  const playerTeam = TEAMS.find((t) => t.id === playerTeamId) || TEAMS[0];
  const others = TEAMS.filter((t) => t.id !== playerTeam.id);
  const byStrength = others.slice().sort((a, b) => a.strength - b.strength);
  const opponents = [byStrength[2], byStrength[6], byStrength[byStrength.length - 1]];
  const table = {};
  for (const t of TEAMS) table[t.id] = { team: t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  const league = {
    seed,
    rng,
    squads,
    playerTeam,
    opponents,
    table,
    round: 0,
    results: [],
    totals: { gf: 0, ga: 0, passes: 0, completed: 0, shots: 0, bestChain: 0, cleanSheets: 0 },
    formationId: 'f231',
    pressingId: 'balanced',
    subUsed: false,
    currentMatch: null,
    finalist: false,
    champion: false,
    pens: null,
  };
  return league;
}

// The player's next fixture, or null when the league is over.
export function nextFixture(league) {
  if (league.round >= 3) return null;
  const opponent = league.opponents[league.round];
  const home = league.round === 1 ? opponent : league.playerTeam;
  const away = league.round === 1 ? league.playerTeam : opponent;
  return {
    home,
    away,
    roundLabel: ['Round 1', 'Round 2', 'Round 3'][league.round],
    stadium: league.rng.pick(STADIUMS),
    weather: league.rng.pick(WEATHERS),
  };
}

export function startPlayerMatch(league) {
  const fixture = nextFixture(league);
  if (!fixture) return null;
  const rng = createRandom(league.seed * 31 + league.round * 13 + 5);
  const match = createMatch({
    homeTeam: fixture.home,
    awayTeam: fixture.away,
    squads: league.squads,
    seed: league.seed + league.round,
    stadium: fixture.stadium,
    weather: fixture.weather,
    formationId: league.formationId,
    pressingId: league.pressingId,
    rng,
  });
  league.currentMatch = match;
  return match;
}

export function startFinal(league) {
  const pair = finalPair(league);
  if (!pair) return null;
  const rng = createRandom(league.seed * 17 + 99);
  const match = createMatch({
    homeTeam: pair[0].team,
    awayTeam: pair[1].team,
    squads: league.squads,
    seed: league.seed + 40,
    stadium: STADIUMS[0],
    weather: WEATHERS[3],
    formationId: league.formationId,
    pressingId: league.pressingId,
    rng,
  });
  league.currentMatch = match;
  league.finalist = true;
  return match;
}

// Record the player's match, then simulate the other five fixtures of the round.
export function recordPlayerResult(league, world) {
  const home = world.home;
  const away = world.away;
  addResult(league, home.team, away.team, home.score, away.score);
  const playerSide = home.team.id === league.playerTeam.id ? home : away;
  league.totals.gf += playerSide.score;
  league.totals.ga += (playerSide === home ? away.score : home.score);
  league.totals.passes += playerSide.stats.passes;
  league.totals.completed += playerSide.stats.completed;
  league.totals.shots += playerSide.stats.shots;
  league.totals.bestChain = Math.max(league.totals.bestChain, playerSide.bestChain);
  if ((playerSide === home ? away.score : home.score) === 0) league.totals.cleanSheets += 1;
  league.results.push({
    round: league.round,
    home: home.team.name,
    away: away.team.name,
    score: `${home.score}-${away.score}`,
  });
  if (league.round < 3) simulateOtherMatches(league);
  league.round += 1;
}

// The final is a knockout, not a league fixture: it counts for the season
// totals and the results list, but never touches the table.
export function recordFinalResult(league, world) {
  const home = world.home;
  const away = world.away;
  const playerSide = home.team.id === league.playerTeam.id ? home : away;
  league.totals.gf += playerSide.score;
  league.totals.ga += (playerSide === home ? away.score : home.score);
  league.totals.passes += playerSide.stats.passes;
  league.totals.completed += playerSide.stats.completed;
  league.totals.shots += playerSide.stats.shots;
  league.totals.bestChain = Math.max(league.totals.bestChain, playerSide.bestChain);
  if ((playerSide === home ? away.score : home.score) === 0) league.totals.cleanSheets += 1;
  league.results.push({
    round: 'F',
    home: home.team.name,
    away: away.team.name,
    score: `${home.score}-${away.score}`,
  });
}

function simulateOtherMatches(league) {
  const round = league.round;
  const played = new Set([league.playerTeam.id, league.opponents[round].id]);
  const rest = TEAMS.filter((t) => !played.has(t.id));
  const shuffled = league.rng.shuffle(rest);
  for (let i = 0; i < shuffled.length; i += 2) {
    const a = shuffled[i];
    const b = shuffled[i + 1];
    const goalsA = simGoals(a, b, league.rng);
    const goalsB = simGoals(b, a, league.rng);
    addResult(league, a, b, goalsA, goalsB);
    league.results.push({ round, home: a.name, away: b.name, score: `${goalsA}-${goalsB}` });
  }
}

function simGoals(attacker, defender, rng) {
  const lambda = 1.25 + (attacker.strength - defender.strength) * 0.045 + rng.range(-0.7, 0.9);
  return Math.max(0, Math.min(5, Math.round(lambda)));
}

function addResult(league, teamA, teamB, goalsA, goalsB) {
  const a = league.table[teamA.id];
  const b = league.table[teamB.id];
  a.p += 1; b.p += 1;
  a.gf += goalsA; a.ga += goalsB;
  b.gf += goalsB; b.ga += goalsA;
  if (goalsA > goalsB) { a.w += 1; b.l += 1; a.pts += 3; }
  else if (goalsA < goalsB) { b.w += 1; a.l += 1; b.pts += 3; }
  else { a.d += 1; b.d += 1; a.pts += 1; b.pts += 1; }
}

export function standings(league) {
  return Object.values(league.table).sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.team.name.localeCompare(b.team.name));
}

export function playerRank(league) {
  return standings(league).findIndex((row) => row.team.id === league.playerTeam.id) + 1;
}

export function finalPair(league) {
  const top = standings(league).slice(0, 2);
  return top;
}

export function medals(league) {
  return [
    { id: 'champion', name: 'League Champions', desc: 'Won the final', earned: league.champion },
    { id: 'boot', name: 'Golden Boot', desc: 'Scored 8+ goals in the league', earned: league.totals.gf >= 8 },
    { id: 'playmaker', name: 'Playmaker', desc: 'Built a 5-pass charge chain', earned: league.totals.bestChain >= 5 },
    { id: 'wall', name: 'Clean Sheet', desc: 'Kept the opposition out', earned: league.totals.cleanSheets >= 1 },
  ];
}

// ---- Penalties: only needed when the final ends level after 90 minutes. ----
export function createPens(league, world) {
  const playerIsHome = world.home.team.id === league.playerTeam.id;
  return {
    rng: createRandom(league.seed + 777),
    playerIsHome,
    scorePlayer: 0,
    scoreOpp: 0,
    round: 1,
    turn: 'player',
    phase: 'aim',
    aim: 1,
    power: 0,
    powerDir: 1,
    result: null,
    resultT: 0,
    winner: null,
    log: [],
  };
}

// input: { left, right, shoot } as one-step edge flags.
export function stepPens(pens, input, dt) {
  if (pens.winner) return;
  if (pens.phase === 'aim') {
    if (input.left) pens.aim = (pens.aim + 2) % 3;
    if (input.right) pens.aim = (pens.aim + 1) % 3;
    if (input.shoot) pens.phase = 'power';
  } else if (pens.phase === 'power') {
    pens.power += pens.powerDir * 190 * dt;
    if (pens.power >= 100) { pens.power = 100; pens.powerDir = -1; }
    if (pens.power <= 0) { pens.power = 0; pens.powerDir = 1; }
    if (input.shoot) resolveKick(pens);
  } else if (pens.phase === 'result') {
    pens.resultT += dt;
    if (pens.resultT > 1.3) nextTurn(pens);
  }
}

function resolveKick(pens) {
  const isPlayerKick = pens.turn === 'player';
  const dive = isPlayerKick ? pens.rng.int(0, 2) : pens.aim;
  const aim = isPlayerKick ? pens.aim : pens.rng.int(0, 2);
  const power = isPlayerKick ? pens.power : pens.rng.range(55, 92);
  let goal = false;
  let text = '';
  if (power < 25) { goal = false; text = 'Too weak — saved!'; }
  else if (power > 96 && pens.rng.next() < 0.35) { goal = false; text = 'Blazed over the bar!'; }
  else if (aim !== dive) { goal = true; text = 'Sent the keeper the wrong way!'; }
  else if (power > 80 && pens.rng.next() < 0.6) { goal = true; text = 'Too powerful to hold!'; }
  else { goal = false; text = 'Saved!'; }
  if (goal) {
    if (isPlayerKick) pens.scorePlayer += 1;
    else pens.scoreOpp += 1;
  }
  pens.result = { goal, text, aim, dive, who: isPlayerKick ? 'player' : 'opponent' };
  pens.phase = 'result';
  pens.resultT = 0;
  pens.log.push(`${isPlayerKick ? 'You' : 'Opponent'}: ${goal ? 'GOAL' : 'MISS'} (${pens.scorePlayer}-${pens.scoreOpp})`);
}

function nextTurn(pens) {
  pens.result = null;
  if (pens.turn === 'player') {
    pens.turn = 'opponent';
    pens.phase = 'aim';
    pens.aim = 1;
    pens.power = 0;
    pens.powerDir = 1;
    return;
  }
  pens.turn = 'player';
  pens.round += 1;
  pens.phase = 'aim';
  pens.aim = 1;
  pens.power = 0;
  pens.powerDir = 1;
  // After five rounds each, the first lead wins; before that, an
  // uncatchable lead ends it early.
  const played = pens.round - 1;
  if (played >= 5) {
    if (pens.scorePlayer !== pens.scoreOpp) pens.winner = pens.scorePlayer > pens.scoreOpp ? 'player' : 'opponent';
  } else if (pens.scorePlayer > pens.scoreOpp + (5 - played) || pens.scoreOpp > pens.scorePlayer + (5 - played)) {
    pens.winner = pens.scorePlayer > pens.scoreOpp ? 'player' : 'opponent';
  }
}
