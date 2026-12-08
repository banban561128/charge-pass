// Charge Pass — the game loop and the screen flow: title, pre-match,
// match, half-time chalkboard, result, league table, penalties, season end.
// Also the staged-screenshot mode: ?shot=start|attack|goal|table&seed=1
// renders one real frame and sets window.__shotReady for the screenshotter.
import { VIEW } from './config.js';
import { FORMATIONS, PRESSING, STADIUMS, TEAMS, WEATHERS } from './data.js';
import { createLeague, createPens, finalPair, nextFixture, playerRank, recordFinalResult, recordPlayerResult, startFinal, startPlayerMatch, stepPens } from './league.js';
import { applyFormation, applyPressing, makeSubstitution } from './tactics.js';
import { createInput, pollControl, pollMenu } from './input.js';
import { playCheer, playHorn, playKick, playWhistle, unlockAudio } from './audio.js';
import { render, selectorRects } from './render.js';
import { resetKickoff, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || '1');

// ---- staged screenshot mode: one real frame, then stop ----
if (shotName) {
  const view = stageShot(shotName, shotSeed);
  // Worlds staged by shots.js step through stepWorld via _step; bind it here.
  render(ctx, view);
  window.__shotReady = true;
} else {
  startGame();
}

function startGame() {
  const game = {
    screen: 'title',
    league: null,
    world: null,
    fixture: null,
    pens: null,
    sel: { teamIndex: 0 },
    finalFixture: false,
    prevPhase: null,
    prevFeed: 0,
  };
  // A league exists on the title screen so the squad panel can render.
  game.league = createLeague(TEAMS[0].id, 1);

  unlockAudio();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
    last = now;
    tick(game, dt);
    render(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function tick(game, dt) {
  // On the match screen the mouse click belongs to pollControl (click to
  // pass), so pollMenu must not eat it first.
  const menu = game.screen === 'match'
    ? { left: false, right: false, confirm: false, click: null }
    : pollMenu(input);
  if (menu.confirm) unlockAudio();
  if (game.screen === 'title') return tickTitle(game, menu);
  if (game.screen === 'prematch') return tickPrematch(game, menu);
  if (game.screen === 'match') return tickMatch(game, dt, menu);
  if (game.screen === 'tactics') return tickTactics(game, menu);
  if (game.screen === 'result') return tickResult(game, menu);
  if (game.screen === 'table') return tickTable(game, menu);
  if (game.screen === 'pens') return tickPens(game, dt, menu);
  if (game.screen === 'end') return tickEnd(game, menu);
}

function tickTitle(game, menu) {
  if (menu.left) game.sel.teamIndex = (game.sel.teamIndex + TEAMS.length - 1) % TEAMS.length;
  if (menu.right) game.sel.teamIndex = (game.sel.teamIndex + 1) % TEAMS.length;
  if (menu.click) {
    const idx = teamIndexAtClick(menu.click);
    if (idx >= 0) game.sel.teamIndex = idx;
  }
  if (menu.confirm) {
    game.league = createLeague(TEAMS[game.sel.teamIndex].id, (Date.now() % 100000) + 1);
    game.fixture = nextFixture(game.league);
    game.finalFixture = false;
    game.screen = 'prematch';
  }
}

function teamIndexAtClick(click) {
  for (let i = 0; i < 12; i += 1) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 180 + col * 240;
    const y = 210 + row * 52;
    if (click.x >= x && click.x <= x + 220 && click.y >= y && click.y <= y + 42) return i;
  }
  return -1;
}

function tickPrematch(game, menu) {
  const league = game.league;
  if (menu.left) cyclePressing(league, -1);
  if (menu.right) cyclePressing(league, 1);
  handleSelectorClick(game, menu);
  if (menu.confirm) {
    game.world = game.finalFixture ? startFinal(league) : startPlayerMatch(league);
    if (!game.world) { game.screen = 'end'; return; }
    game.screen = 'match';
    game.prevPhase = null;
    game.prevFeed = 0;
    playWhistle(1);
  }
}

function cyclePressing(league, dir) {
  const idx = PRESSING.findIndex((p) => p.id === league.pressingId);
  league.pressingId = PRESSING[(idx + dir + PRESSING.length) % PRESSING.length].id;
}

function handleSelectorClick(game, menu) {
  if (!menu.click) return;
  const rects = selectorRects(230);
  for (const r of rects.formations) {
    if (menu.click.x >= r.x && menu.click.x <= r.x + r.w && menu.click.y >= r.y && menu.click.y <= r.y + r.h) {
      game.league.formationId = r.id;
    }
  }
  for (const r of rects.pressing) {
    if (menu.click.x >= r.x && menu.click.x <= r.x + r.w && menu.click.y >= r.y && menu.click.y <= r.y + r.h) {
      game.league.pressingId = r.id;
    }
  }
}

function tickMatch(game, dt, menu) {
  const world = game.world;
  const control = pollControl(input);
  if (control.pass || control.shoot) playKick();
  stepWorld(world, control, dt);
  // Sounds on transitions.
  if (game.prevPhase !== world.phase) {
    if (world.phase === 'goal') { playCheer(1); playHorn(); }
    if (world.phase === 'halftime') playWhistle(2);
    if (world.phase === 'fulltime') playWhistle(3);
    game.prevPhase = world.phase;
  }
  if (world.phase === 'halftime') {
    game.screen = 'tactics';
    return;
  }
  if (world.phase === 'fulltime' && !world._recorded) {
    world._recorded = true;
    if (game.finalFixture && world.winner === 'draw') {
      recordFinalResult(game.league, world);
      game.pens = createPens(game.league, world);
      game.screen = 'pens';
      return;
    }
    if (game.finalFixture) recordFinalResult(game.league, world);
    else recordPlayerResult(game.league, world);
    game.screen = 'result';
  }
}

function tickTactics(game, menu) {
  const league = game.league;
  const world = game.world;
  const playerSide = world.home.team.id === league.playerTeam.id ? world.home : world.away;
  const rects = selectorRects(140);
  if (menu.click) {
    for (const r of rects.formations) {
      if (menu.click.x >= r.x && menu.click.x <= r.x + r.w && menu.click.y >= r.y && menu.click.y <= r.y + r.h) {
        league.formationId = r.id;
        applyFormation(world, playerSide, r.id);
      }
    }
    for (const r of rects.pressing) {
      if (menu.click.x >= r.x && menu.click.x <= r.x + r.w && menu.click.y >= r.y && menu.click.y <= r.y + r.h) {
        league.pressingId = r.id;
        applyPressing(world, playerSide, r.id);
      }
    }
    if (menu.click.x >= rects.sub.x && menu.click.x <= rects.sub.x + rects.sub.w && menu.click.y >= rects.sub.y && menu.click.y <= rects.sub.y + rects.sub.h) {
      subMostTired(game, world, playerSide);
    }
  }
  // Keys 1-6 pick formations.
  for (let i = 0; i < FORMATIONS.length; i += 1) {
    if (input.keys.has(String(i + 1))) {
      league.formationId = FORMATIONS[i].id;
      applyFormation(world, playerSide, FORMATIONS[i].id);
    }
  }
  if (menu.left) cyclePressing(league, -1);
  if (menu.right) cyclePressing(league, 1);
  if (input.keys.has('s')) subMostTired(game, world, playerSide);
  if (menu.confirm) {
    applyFormation(world, playerSide, league.formationId);
    applyPressing(world, playerSide, league.pressingId);
    resetKickoff(world, 'away');
    game.screen = 'match';
    game.prevPhase = null;
    playWhistle(1);
  }
}

function subMostTired(game, world, playerSide) {
  if (playerSide.subUsed) return;
  let worst = null;
  let worstStamina = Infinity;
  for (let i = 1; i < playerSide.players.length; i += 1) {
    const p = playerSide.players[i];
    if (p.stamina < worstStamina) { worstStamina = p.stamina; worst = i; }
  }
  if (worst !== null) makeSubstitution(world, playerSide, worst);
}

function tickResult(game, menu) {
  if (menu.confirm) game.screen = 'table';
}

function tickTable(game, menu) {
  if (!menu.confirm) return;
  const league = game.league;
  if (league.round < 3) {
    game.fixture = nextFixture(league);
    game.finalFixture = false;
    game.screen = 'prematch';
    return;
  }
  if (!league.finalist && playerRank(league) <= 2) {
    const pair = finalPair(league);
    game.fixture = {
      home: pair[0].team,
      away: pair[1].team,
      roundLabel: 'THE FINAL',
      stadium: STADIUMS[0],
      weather: WEATHERS[3],
    };
    game.finalFixture = true;
    game.screen = 'prematch';
    return;
  }
  game.screen = 'end';
}

function tickPens(game, dt, menu) {
  const pens = game.pens;
  const inputState = {
    left: menu.left,
    right: menu.right,
    shoot: pollControl(input).shoot || menu.confirm,
  };
  stepPens(pens, inputState, dt);
  if (pens.winner) {
    game.league.champion = pens.winner === 'player';
    game.screen = 'end';
  }
}

function tickEnd(game, menu) {
  if (input.keys.has('r')) {
    game.league = createLeague(TEAMS[0].id, (Date.now() % 100000) + 1);
    game.sel.teamIndex = 0;
    game.screen = 'title';
  }
}

void VIEW;
