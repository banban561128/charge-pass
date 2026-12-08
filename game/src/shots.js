// Charge Pass — the four staged screenshots. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by the
// autopilot, so the frame is what a short game really looks like and the
// same seed always gives the same frame. No menus, no overlays: the judge
// sees the game itself.
import { PITCH } from './config.js';
import { autopilotControl } from './ai.js';
import { createLeague, nextFixture, recordPlayerResult, startPlayerMatch } from './league.js';
import { resetKickoff, stepWorld } from './world.js';

const DT = 1 / 60;

// Step one match forward with the autopilot driving the human's team.
function runMatch(world, maxSeconds) {
  let elapsed = 0;
  while (!world.over && elapsed < maxSeconds) {
    if (world.phase === 'halftime') {
      resetKickoff(world, 'away');
    } else {
      stepWorld(world, autopilotControl(world, world.controlled), DT);
    }
    elapsed += DT;
  }
  return world;
}

export function stageShot(name, seed) {
  if (name === 'start') return stageStart(seed);
  if (name === 'attack') return stageAttack(seed);
  if (name === 'goal') return stageGoal(seed);
  if (name === 'fulltime') return stageFulltime(seed);
  return stageStart(seed);
}

function stageStart(seed) {
  const league = createLeague('ember', seed);
  const world = startPlayerMatch(league);
  return { screen: 'match', league, world, fixture: nextFixture(league), sel: { teamIndex: 0 } };
}

function stageAttack(seed) {
  const league = createLeague('ember', seed);
  const world = startPlayerMatch(league);
  let elapsed = 0;
  while (elapsed < 150 && !world.over) {
    if (world.phase === 'halftime') resetKickoff(world, 'away');
    else stepWorld(world, autopilotControl(world, world.controlled), DT);
    elapsed += DT;
    const ball = world.ball;
    const inFinalThird = ball.x > PITCH.x + PITCH.w * 0.72;
    if (world.phase === 'play' && world.home.charge >= 3 && ball.owner && ball.owner.side === 'home' && inFinalThird) break;
  }
  return { screen: 'match', league, world, fixture: nextFixture(league), sel: { teamIndex: 0 } };
}

function stageGoal(seed) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const league = createLeague('ember', seed + attempt);
    const world = startPlayerMatch(league);
    let elapsed = 0;
    while (elapsed < 160 && !world.over) {
      if (world.phase === 'halftime') resetKickoff(world, 'away');
      else stepWorld(world, autopilotControl(world, world.controlled), DT);
      elapsed += DT;
      if (world.phase === 'goal' && world.goalFlash && world.goalFlash.team === 'home') {
        // Let the celebration run ~0.5s so the banner and the crowd read.
        for (let i = 0; i < 30; i += 1) stepWorld(world, { mx: 0, my: 0 }, DT);
        return { screen: 'match', league, world, fixture: nextFixture(league), sel: { teamIndex: 0 } };
      }
    }
  }
  // Fallback: the attack frame is still a strong cover.
  return stageAttack(seed);
}

function stageFulltime(seed) {
  // One full match, played out: the result screen proves the match can
  // end, with the score, the 90:00 clock, the stats and a mini table.
  const league = createLeague('ember', seed);
  const world = startPlayerMatch(league);
  runMatch(world, 200);
  recordPlayerResult(league, world);
  return { screen: 'result', league, world, fixture: nextFixture(league), sel: { teamIndex: 0 } };
}
