// Charge Pass — the tactics board: change formation and pressing at
// half-time, and bring on the one bench player. Changes move the team's
// shape on the pitch; nothing teleports.
import { FORMATIONS } from './data.js';
import { PITCH } from './config.js';

export function applyFormation(state, side, formationId) {
  side.formationId = formationId;
  const formation = FORMATIONS.find((f) => f.id === formationId) || FORMATIONS[0];
  const mirrored = side.side === 'away';
  for (let i = 1; i < side.players.length; i += 1) {
    const spot = formation.spots[i - 1];
    const x = mirrored ? 1 - spot[0] : spot[0];
    const y = mirrored ? 1 - spot[1] : spot[1];
    side.players[i].homeX = PITCH.x + x * PITCH.w;
    side.players[i].homeY = PITCH.y + y * PITCH.h;
  }
}

export function applyPressing(state, side, pressingId) {
  side.pressingId = pressingId;
}

// Bring the bench player on for an outfield starter (index 1..6).
// The substitute arrives fresh; the change is marked so it can happen once.
export function makeSubstitution(state, side, outIndex) {
  if (side.subUsed) return false;
  if (outIndex < 1 || outIndex > 6) return false;
  const bench = side.squad[7];
  const out = side.players[outIndex];
  out.name = bench.name;
  out.number = bench.number;
  out.pace = bench.pace;
  out.passing = bench.passing;
  out.shooting = bench.shooting;
  out.staminaMax = bench.stamina;
  out.stamina = bench.stamina;
  side.subUsed = true;
  return true;
}
