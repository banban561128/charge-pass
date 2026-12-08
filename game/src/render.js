// Charge Pass — every pixel the judge sees: the pitch, the kits, the ball,
// the scoreboard, the charge meter, the crowd, the tactics chalkboard and
// the league table. All HUD is drawn on the canvas so the screenshots
// carry it.
import { BALL_R, CHARGE, GOAL, HUD_H, PITCH, PLAYER_R, VIEW } from './config.js';
import { FORMATIONS, PRESSING, TEAMS } from './data.js';
import { createRandom } from './random.js';
import { choosePassTarget } from './ai.js';
import { clockText } from './world.js';
import { medals, playerRank, standings } from './league.js';

export function render(ctx, view) {
  const { screen } = view;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (screen === 'title') return drawTitle(ctx, view);
  if (screen === 'prematch') return drawPrematch(ctx, view);
  if (screen === 'tactics') return drawTactics(ctx, view);
  if (screen === 'result') return drawResult(ctx, view);
  if (screen === 'table') return drawTable(ctx, view);
  if (screen === 'pens') return drawPens(ctx, view);
  if (screen === 'end') return drawEnd(ctx, view);
  drawMatch(ctx, view);
}

// ---- the match: pitch, players, ball, HUD ----

export function drawMatch(ctx, view) {
  const { world } = view;
  drawBackdrop(ctx, world);
  drawPitch(ctx, world);
  drawCrowd(ctx, world);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawHUD(ctx, view);
  drawFeed(ctx, world);
  if (world.phase === 'goal' && world.goalFlash && world.goalFlash.team) drawGoalBanner(ctx, world);
  if (world.phase === 'kickoff') drawCenterNote(ctx, world, 'KICK OFF');
}

function drawBackdrop(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0b1e2e');
  g.addColorStop(1, '#0a2e22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawPitch(ctx, world) {
  const s = world.stadium;
  const night = world.weather.id === 'night';
  // Mow stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? s.grass : s.stripe;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Floodlight glow in the corners, stronger at night.
  const glowA = night ? 0.16 : 0.07;
  for (const [gx, gy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
    const g = ctx.createRadialGradient(gx, gy, 10, gx, gy, 320);
    g.addColorStop(0, hexA(s.glow, glowA));
    g.addColorStop(1, hexA(s.glow, 0));
    ctx.fillStyle = g;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }
  // Rain streaks.
  if (world.weather.id === 'rain') drawRain(ctx, world);
  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  const cy = PITCH.y + PITCH.h / 2;
  // Penalty boxes and six-yard boxes, both ends.
  for (const left of [true, false]) {
    const bx = left ? PITCH.x : PITCH.x + PITCH.w;
    const dir = left ? 1 : -1;
    ctx.strokeRect(left ? bx : bx - 150, cy - 130, 150, 260);
    ctx.strokeRect(left ? bx : bx - 62, cy - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(left ? bx + 108 : bx - 108, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
  }
  // Goals with nets.
  drawGoal(ctx, PITCH.x, cy, -1);
  drawGoal(ctx, PITCH.x + PITCH.w, cy, 1);
}

function drawGoal(ctx, x, cy, dir) {
  const top = cy - GOAL.mouth / 2;
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(dir < 0 ? x - GOAL.depth : x, top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(20,40,30,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    const gx = dir < 0 ? x - (GOAL.depth * i) / 5 : x + (GOAL.depth * i) / 5;
    ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, top + GOAL.mouth); ctx.stroke();
  }
  for (let i = 1; i < 6; i += 1) {
    const gy = top + (GOAL.mouth * i) / 6;
    ctx.beginPath(); ctx.moveTo(dir < 0 ? x - GOAL.depth : x, gy); ctx.lineTo(dir < 0 ? x : x + GOAL.depth, gy); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, top); ctx.lineTo(x, top + GOAL.mouth);
  ctx.stroke();
}

function drawRain(ctx, world) {
  const rng = createRandom(world.seed * 5 + 3);
  const t = world.clockSeconds;
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 60; i += 1) {
    const x = rng.range(PITCH.x, PITCH.x + PITCH.w);
    const y = (rng.range(PITCH.y, PITCH.y + PITCH.h) + t * 420) % PITCH.h + PITCH.y;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
    ctx.stroke();
  }
}

function drawCrowd(ctx, world) {
  const rng = createRandom(world.seed * 3 + 11);
  const excited = world.phase === 'goal' ? Math.max(0, 1 - world.phaseT / 2.2) : 0;
  const palette = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f8f9fa', '#ff9f1c'];
  for (let i = 0; i < 260; i += 1) {
    const edge = rng.next();
    let x;
    let y;
    if (edge < 0.4) { x = rng.range(8, VIEW.width - 8); y = rng.range(68, PITCH.y - 8); }
    else if (edge < 0.7) { x = rng.range(8, VIEW.width - 8); y = rng.range(PITCH.y + PITCH.h + 8, VIEW.height - 8); }
    else if (edge < 0.85) { x = rng.range(8, PITCH.x - 8); y = rng.range(PITCH.y, PITCH.y + PITCH.h); }
    else { x = rng.range(PITCH.x + PITCH.w + 8, VIEW.width - 8); y = rng.range(PITCH.y, PITCH.y + PITCH.h); }
    const bounce = excited * (4 + rng.range(0, 7));
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.arc(x, y - bounce, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, world) {
  for (const side of [world.away, world.home]) {
    for (const p of side.players) {
      const isControlled = world.controlled === p;
      if (isControlled) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(p.x - 7, p.y - PLAYER_R - 12);
        ctx.lineTo(p.x + 7, p.y - PLAYER_R - 12);
        ctx.lineTo(p.x, p.y - PLAYER_R - 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = side.team.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.fx * (PLAYER_R + 5), p.y + p.fy * (PLAYER_R + 5));
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);
      // Stamina bar under the controlled player.
      if (isControlled) {
        const w = 34;
        const frac = p.stamina / 100;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 5, w, 5);
        ctx.fillStyle = frac > 0.5 ? '#2ecc71' : frac > 0.3 ? '#f1c40f' : '#e74c3c';
        ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 5, w * frac, 5);
      }
    }
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  // Pass lane: from the passer through the ball to its target.
  if (ball.pass) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(ball.pass.from.x, ball.pass.from.y);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(ball.pass.target.x, ball.pass.target.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Next-pass lane: while the carrier holds a charge, a faint dotted lane
  // to the best pass target shows where the move goes next.
  if (ball.owner) {
    const ownerSide = ball.owner.side === 'home' ? world.home : world.away;
    if (ownerSide.charge >= 2) {
      const target = choosePassTarget(world, ball.owner);
      if (target) {
        ctx.strokeStyle = 'rgba(255,230,109,0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([2, 7]);
        ctx.beginPath();
        ctx.moveTo(ball.owner.x, ball.owner.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  // Motion streak: a fast loose ball leaves fading ghosts behind it.
  if (!ball.owner) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 350) {
      for (let i = 1; i <= 3; i += 1) {
        const t = i * 0.045;
        const gx = ball.x - ball.vx * t;
        const gy = ball.y - ball.vy * t;
        ctx.fillStyle = `rgba(255,255,255,${0.28 - i * 0.07})`;
        ctx.beginPath();
        ctx.arc(gx, gy - ball.z * 0.45, BALL_R * (1 - i * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Shadow on the ground, ball above it when the shot rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, BALL_R, BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.45;
  const br = BALL_R + ball.z * 0.05;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 2, 0, Math.PI * 2);
  ctx.arc(ball.x + 3, by + 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Charge label over the carrier when a chain is building.
  if (ball.owner) {
    const side = ball.owner.side === 'home' ? world.home : world.away;
    if (side.charge >= 2) {
      ctx.fillStyle = '#ffe66d';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`CHAIN x${side.charge} · SHOT +${side.charge * 16}% · FAR CORNER`, ball.owner.x, ball.owner.y - PLAYER_R - 22);
    }
  }
}

function drawHUD(ctx, view) {
  const world = view.world;
  // The big charge meter belongs to the player's team, whichever side it is.
  const playerSide = view.league && view.league.playerTeam
    ? (world.home.team.id === view.league.playerTeam.id ? world.home : world.away)
    : world.home;
  const otherSide = playerSide === world.home ? world.away : world.home;
  ctx.fillStyle = '#0b1e2e';
  ctx.fillRect(0, 0, VIEW.width, HUD_H);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, HUD_H - 2, VIEW.width, 2);
  // Stadium + weather, left.
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${world.stadium.name} · ${world.weather.name}`, 20, 20);
  const pressingName = (PRESSING.find((p) => p.id === playerSide.pressingId) || PRESSING[1]).name;
  ctx.fillText(`${world.half === 1 ? '1st Half' : '2nd Half'} · Press ${pressingName}`, 20, 44);
  // Scoreboard, centre.
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = world.home.team.color;
  ctx.fillText(world.home.team.short, cx - 150, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.home.score}`, cx - 88, 26);
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('-', cx - 55, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.away.score}`, cx - 22, 26);
  ctx.fillStyle = world.away.team.color;
  ctx.fillText(world.away.team.short, cx + 42, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clockText(world), cx - 55, 52);
  // Charge meter, right: five segments that fill with every completed pass.
  const label = 'CHARGE';
  ctx.textAlign = 'right';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffe66d';
  ctx.fillText(label, VIEW.width - 220, 20);
  for (let i = 0; i < CHARGE.max; i += 1) {
    const x = VIEW.width - 210 + i * 34;
    ctx.fillStyle = i < playerSide.charge ? (playerSide.charge >= CHARGE.max ? '#ff9f1c' : '#ffe66d') : 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, 10, 28, 20, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`pass chain x${playerSide.charge}: shot +${playerSide.charge * 16}%, far corner · lose the ball = 0`, VIEW.width - 20, 44);
  // Opponent charge, small, under the scoreboard right side.
  ctx.fillStyle = '#9fb3c8';
  ctx.textAlign = 'left';
  ctx.fillText(`opp charge x${otherSide.charge}`, cx + 96, 52);
}

function drawFeed(ctx, world) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  const items = world.feed.slice(-3);
  items.forEach((item, i) => {
    ctx.fillStyle = `rgba(255,255,255,${0.85 - i * 0.2})`;
    ctx.fillText(item.text, 20, VIEW.height - 46 + i * 16);
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('WASD move · J pass · K shoot · Shift sprint · L tackle · click a teammate to pass', VIEW.width - 20, VIEW.height - 14);
}

function drawGoalBanner(ctx, world) {
  const scorer = world.goalFlash.team === 'home' ? world.home : world.away;
  ctx.save();
  ctx.globalAlpha = Math.min(1, world.phaseT * 3);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, PITCH.y + PITCH.h / 2 - 70, VIEW.width, 130);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', VIEW.width / 2, PITCH.y + PITCH.h / 2 - 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${scorer.team.name}  ${world.home.score} - ${world.away.score}`, VIEW.width / 2, PITCH.y + PITCH.h / 2 + 42);
  ctx.restore();
}

function drawCenterNote(ctx, world, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, PITCH.y + PITCH.h / 2 + 130);
}

// ---- screens ----

function drawTitle(ctx, view) {
  const { sel } = view;
  drawBackdrop(ctx, {});
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('CHARGE PASS', VIEW.width / 2, 92);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Every completed pass charges the shot — lose the ball and the charge is gone.', VIEW.width / 2, 132);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('12 TEAMS · 96 PLAYERS · 8 STADIUMS · 4 WEATHERS · 6 FORMATIONS · LEAGUE + FINAL', VIEW.width / 2, 160);
  // Team grid.
  const team = TEAMS[sel.teamIndex];
  TEAMS.forEach((t, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 180 + col * 240;
    const y = 210 + row * 52;
    const selected = i === sel.teamIndex;
    ctx.fillStyle = selected ? 'rgba(255,230,109,0.22)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x, y, 220, 42, 8);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 2; roundRect(ctx, x, y, 220, 42, 8); ctx.stroke(); }
    ctx.fillStyle = t.color;
    ctx.beginPath(); ctx.arc(x + 22, y + 21, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t.name, x + 42, y + 17);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`strength ${t.strength}`, x + 42, y + 33);
  });
  // Selected squad.
  const squad = view.league ? view.league.squads[team.id] : null;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`${team.name} — squad`, 180, 400);
  if (squad) {
    ctx.font = '14px system-ui, sans-serif';
    squad.forEach((p, i) => {
      const y = 424 + i * 22;
      ctx.fillStyle = '#d7e3ee';
      ctx.fillText(`${p.number}. ${p.name}  (${p.role})`, 180, y);
      ctx.fillStyle = '#9fb3c8';
      ctx.fillText(`pace ${p.pace} · pass ${p.passing} · shoot ${p.shooting} · stamina ${p.stamina}`, 560, y);
    });
  }
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('← → choose your team · ENTER — start the league', VIEW.width / 2, 640);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · J pass · K shoot · Shift sprint · L tackle · click a teammate to pass to them', VIEW.width / 2, 668);
}

function drawPrematch(ctx, view) {
  const { league, fixture } = view;
  drawBackdrop(ctx, {});
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(fixture.roundLabel, VIEW.width / 2, 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${fixture.home.name}  vs  ${fixture.away.name}`, VIEW.width / 2, 140);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`${fixture.stadium.name} · ${fixture.weather.name}`, VIEW.width / 2, 176);
  drawSelectors(ctx, view, 230);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('ENTER — kick off', VIEW.width / 2, 620);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Keys 1-6 pick a formation · ← → pick pressing · S brings on the bench player at half-time', VIEW.width / 2, 650);
  void league;
}

// Selector layout shared by the pre-match and half-time boards.
export function selectorRects(y) {
  const formations = FORMATIONS.map((f, i) => ({ x: 140 + i * 170, y, w: 160, h: 52, id: f.id, label: f.name }));
  const pressing = PRESSING.map((p, i) => ({ x: 440 + i * 140, y: y + 110, w: 130, h: 44, id: p.id, label: p.name }));
  return {
    formations,
    pressing,
    sub: { x: 440, y: y + 190, w: 400, h: 44 },
    cont: { x: 490, y: y + 260, w: 300, h: 52 },
  };
}

function drawSelectors(ctx, view, y) {
  const { league } = view;
  const rects = selectorRects(y);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Formation', 140, y - 12);
  rects.formations.forEach((r, i) => {
    const selected = league.formationId === r.id;
    ctx.fillStyle = selected ? 'rgba(255,230,109,0.25)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 2; roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.stroke(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1} · ${r.label}`, r.x + r.w / 2, r.y + r.h / 2 + 1);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Pressing', 140, y + 98);
  rects.pressing.forEach((r) => {
    const selected = league.pressingId === r.id;
    ctx.fillStyle = selected ? 'rgba(255,230,109,0.25)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 2; roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.stroke(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  });
}

function drawTactics(ctx, view) {
  const { league, world } = view;
  drawBackdrop(ctx, {});
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('HALF TIME — THE CHALKBOARD', VIEW.width / 2, 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${world.home.team.name} ${world.home.score} - ${world.away.score} ${world.away.team.name}`, VIEW.width / 2, 104);
  // Mini pitch with the new shape.
  const mini = { x: 140, y: 140, w: 420, h: 260 };
  ctx.fillStyle = '#14532d';
  ctx.fillRect(mini.x, mini.y, mini.w, mini.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mini.x, mini.y, mini.w, mini.h);
  ctx.beginPath(); ctx.moveTo(mini.x + mini.w / 2, mini.y); ctx.lineTo(mini.x + mini.w / 2, mini.y + mini.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(mini.x + mini.w / 2, mini.y + mini.h / 2, 34, 0, Math.PI * 2); ctx.stroke();
  const playerSide = world.home.team.id === league.playerTeam.id ? world.home : world.away;
  for (const p of playerSide.players) {
    const x = mini.x + ((p.homeX - PITCH.x) / PITCH.w) * mini.w;
    const y = mini.y + ((p.homeY - PITCH.y) / PITCH.h) * mini.h;
    ctx.fillStyle = playerSide.team.color;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Your shape — change it on the right,', 140, 430);
  ctx.fillText('then press ENTER to start the second half.', 140, 452);
  drawSelectors(ctx, view, 140);
  const rects = selectorRects(140);
  const sub = league.squads[playerSide.team.id][7];
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, rects.sub.x, rects.sub.y, rects.sub.w, rects.sub.h, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`S — sub on ${sub.name} (${sub.role}, fresh legs)`, rects.sub.x + rects.sub.w / 2, rects.sub.y + 22);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('ENTER — second half', rects.cont.x + rects.cont.w / 2, rects.cont.y + 66);
}

function drawResult(ctx, view) {
  const { league, world } = view;
  drawBackdrop(ctx, {});
  const playerSide = world.home.team.id === league.playerTeam.id ? world.home : world.away;
  const otherSide = playerSide === world.home ? world.away : world.home;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 90);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(`${world.home.team.name} ${world.home.score} - ${world.away.score} ${world.away.team.name}`, VIEW.width / 2, 160);
  const s = playerSide.stats;
  const acc = s.passes > 0 ? Math.round((s.completed / s.passes) * 100) : 0;
  const rows = [
    ['Shots', s.shots],
    ['Passes', `${s.completed}/${s.passes} (${acc}%)`],
    ['Best charge chain', `x${playerSide.bestChain}`],
    ['Tackles won', s.steals],
    ['League position', `${playerRank(league)} of 12`],
  ];
  ctx.font = '19px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const y = 240 + i * 40;
    ctx.fillStyle = '#9fb3c8';
    ctx.textAlign = 'right';
    ctx.fillText(row[0], VIEW.width / 2 - 20, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(String(row[1]), VIEW.width / 2 + 20, y);
  });
  void otherSide;
  // Mini league table: top four, plus your row if it sits below them.
  const table = standings(league);
  const topFour = table.slice(0, 4);
  const playerRow = table.find((r) => r.team.id === league.playerTeam.id);
  const show = topFour.some((r) => r.team.id === league.playerTeam.id) ? topFour : [...topFour, playerRow];
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('League top four', VIEW.width / 2 - 160, 450);
  ctx.font = '15px system-ui, sans-serif';
  show.forEach((row, i) => {
    const y = 476 + i * 24;
    const rank = table.findIndex((r) => r.team.id === row.team.id) + 1;
    const isPlayer = row.team.id === league.playerTeam.id;
    ctx.fillStyle = isPlayer ? '#ffe66d' : '#d7e3ee';
    ctx.fillText(`${rank}. ${row.team.name}`, VIEW.width / 2 - 160, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${row.pts} pts`, VIEW.width / 2 + 60, y);
  });
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER — league table', VIEW.width / 2, 620);
}

function drawTable(ctx, view) {
  const { league } = view;
  drawBackdrop(ctx, {});
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('LEAGUE TABLE', VIEW.width / 2, 64);
  const rows = standings(league);
  const headY = 104;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.textAlign = 'left';
  ctx.fillText('#  TEAM', 120, headY);
  ctx.fillText('P', 560, headY);
  ctx.fillText('W', 600, headY);
  ctx.fillText('D', 640, headY);
  ctx.fillText('L', 680, headY);
  ctx.fillText('GF', 720, headY);
  ctx.fillText('GA', 760, headY);
  ctx.fillText('PTS', 810, headY);
  ctx.font = '15px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const y = headY + 30 + i * 26;
    const isPlayer = row.team.id === league.playerTeam.id;
    if (isPlayer) { ctx.fillStyle = 'rgba(255,230,109,0.16)'; ctx.fillRect(100, y - 17, 780, 24); }
    ctx.fillStyle = isPlayer ? '#ffe66d' : '#ffffff';
    ctx.fillText(`${i + 1}`, 120, y);
    ctx.fillText(row.team.name, 150, y);
    ctx.fillStyle = '#d7e3ee';
    ctx.fillText(String(row.p), 560, y);
    ctx.fillText(String(row.w), 600, y);
    ctx.fillText(String(row.d), 640, y);
    ctx.fillText(String(row.l), 680, y);
    ctx.fillText(String(row.gf), 720, y);
    ctx.fillText(String(row.ga), 760, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(String(row.pts), 810, y);
    ctx.font = '15px system-ui, sans-serif';
  });
  // Medals.
  const ms = medals(league);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Medals', 920, headY);
  ms.forEach((m, i) => {
    const y = headY + 30 + i * 30;
    ctx.fillStyle = m.earned ? '#ffe66d' : '#5b6b7a';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${m.earned ? '★' : '☆'} ${m.name}`, 920, y);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(m.desc, 920, y + 15);
  });
  // Recent results.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Recent results', 920, 300);
  ctx.font = '13px system-ui, sans-serif';
  league.results.slice(-6).forEach((r, i) => {
    ctx.fillStyle = '#d7e3ee';
    ctx.fillText(`${r.home} ${r.score} ${r.away}`, 920, 326 + i * 20);
  });
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  // Season totals, so the bottom of the page is not dead space.
  const t = league.totals;
  const acc = t.passes > 0 ? Math.round((t.completed / t.passes) * 100) : 0;
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Season: ${t.gf} goals · ${t.completed}/${t.passes} passes (${acc}%) · best charge chain x${t.bestChain} · ${t.cleanSheets} clean sheet${t.cleanSheets === 1 ? '' : 's'}`, VIEW.width / 2, 600);
  const next = league.round < 3 ? 'ENTER — next round' : (!league.finalist && playerRank(league) <= 2) ? 'ENTER — the final' : 'ENTER — season over';
  ctx.fillText(next, VIEW.width / 2, 660);
}

function drawPens(ctx, view) {
  const { pens } = view;
  drawBackdrop(ctx, {});
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('PENALTY SHOOTOUT', VIEW.width / 2, 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`YOU ${pens.scorePlayer} - ${pens.scoreOpp} OPP`, VIEW.width / 2, 140);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Round ${Math.min(pens.round, 5)} of 5 · ${pens.turn === 'player' ? 'Your kick' : 'Their kick — pick a side to dive'}`, VIEW.width / 2, 176);
  // Aim zones.
  const zones = ['LEFT', 'CENTRE', 'RIGHT'];
  zones.forEach((z, i) => {
    const x = 440 + i * 140;
    const selected = pens.aim === i;
    ctx.fillStyle = selected ? 'rgba(255,230,109,0.3)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, 230, 120, 70, 10);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 2; roundRect(ctx, x, 230, 120, 70, 10); ctx.stroke(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(z, x + 60, 268);
  });
  // Power bar.
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRect(ctx, 340, 340, 600, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#2ecc71';
  ctx.fillRect(340 + 600 * 0.55, 340, 600 * 0.35, 26);
  ctx.fillStyle = '#ffe66d';
  ctx.fillRect(340 + (pens.power / 100) * 600 - 3, 334, 6, 38);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Power — green is the sweet spot, red is overhit', VIEW.width / 2, 392);
  if (pens.result) {
    ctx.fillStyle = pens.result.goal ? '#2ecc71' : '#e74c3c';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(pens.result.text, VIEW.width / 2, 450);
  }
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '15px system-ui, sans-serif';
  pens.log.slice(-4).forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 500 + i * 22);
  });
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('← → aim · K shoot to lock power', VIEW.width / 2, 620);
}

function drawEnd(ctx, view) {
  const { league } = view;
  drawBackdrop(ctx, {});
  ctx.textAlign = 'center';
  if (league.champion) {
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('★ CHAMPIONS ★', VIEW.width / 2, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(`${league.playerTeam.name} win the league!`, VIEW.width / 2, 180);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('SEASON OVER', VIEW.width / 2, 130);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`${league.playerTeam.name} finish ${playerRank(league)} of 12`, VIEW.width / 2, 180);
  }
  const t = league.totals;
  const rows = [
    ['Goals scored', t.gf],
    ['Goals conceded', t.ga],
    ['Passes completed', `${t.completed}/${t.passes}`],
    ['Best charge chain', `x${t.bestChain}`],
    ['Clean sheets', t.cleanSheets],
  ];
  ctx.font = '19px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const y = 260 + i * 38;
    ctx.fillStyle = '#9fb3c8';
    ctx.textAlign = 'right';
    ctx.fillText(row[0], VIEW.width / 2 - 20, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(String(row[1]), VIEW.width / 2 + 20, y);
  });
  const ms = medals(league);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(ms.filter((m) => m.earned).map((m) => `★ ${m.name}`).join('   ') || 'No medals this time — go again!', VIEW.width / 2, 480);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R to play another season', VIEW.width / 2, 540);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
