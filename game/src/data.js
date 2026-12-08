// Charge Pass — the content: 12 teams, 96 players, 8 stadiums, 4 weathers,
// 6 formations. All names are original; nothing is borrowed from a real
// club, league or commercial game.
import { createRandom } from './random.js';

export const FIRST_NAMES = [
  'Ash', 'Bram', 'Cato', 'Dara', 'Emmett', 'Finn', 'Gus', 'Hale',
  'Ivo', 'Joss', 'Kit', 'Leo', 'Milo', 'Nash', 'Owen', 'Pip',
  'Quinn', 'Rowan', 'Seth', 'Theo', 'Umar', 'Vic', 'Wren', 'Yusuf',
];
export const LAST_NAMES = [
  'Alder', 'Birch', 'Cove', 'Dune', 'Elm', 'Fern', 'Gale', 'Heath',
  'Irons', 'Juniper', 'Kerr', 'Locke', 'Marsh', 'North', 'Oakes',
  'Pike', 'Quill', 'Reed', 'Stone', 'Thorne', 'Vale', 'Wick', 'Yardley', 'Zale',
];

// Kit colours are picked to read at a glance on green: no two rivals share
// a hue family, and every kit has a white number.
export const TEAMS = [
  { id: 'ember', name: 'Ember Athletic', short: 'EMB', color: '#ff7a1a', trim: '#ffd9b0', strength: 82 },
  { id: 'teal', name: 'Teal Harbor', short: 'TEA', color: '#14b8a6', trim: '#d2f5ef', strength: 80 },
  { id: 'iron', name: 'Ironwood FC', short: 'IRN', color: '#2d6a4f', trim: '#d8f3dc', strength: 78 },
  { id: 'north', name: 'Northlight United', short: 'NOR', color: '#f4d35e', trim: '#1d3557', strength: 84 },
  { id: 'copper', name: 'Copperfield Rovers', short: 'COP', color: '#d6336c', trim: '#ffd6e8', strength: 74 },
  { id: 'salt', name: 'Saltmarsh Town', short: 'SAL', color: '#5dade2', trim: '#eaf6ff', strength: 72 },
  { id: 'granite', name: 'Granite City', short: 'GRA', color: '#7f8c8d', trim: '#c0392b', strength: 76 },
  { id: 'willow', name: 'Willowbank', short: 'WIL', color: '#58d68d', trim: '#0b5345', strength: 70 },
  { id: 'fox', name: 'Foxglove FC', short: 'FOX', color: '#9b59b6', trim: '#f5eef8', strength: 79 },
  { id: 'harbor', name: 'Harbor Lights', short: 'HBR', color: '#2471a3', trim: '#ffffff', strength: 81 },
  { id: 'redwood', name: 'Redwood Stars', short: 'RED', color: '#c0392b', trim: '#fadbd8', strength: 83 },
  { id: 'mistral', name: 'Mistral Coast', short: 'MIS', color: '#48c9b0', trim: '#0e6655', strength: 77 },
];

export const STADIUMS = [
  { id: 'floodlight', name: 'Floodlight Park', grass: '#2e8b57', stripe: '#35965f', glow: '#fff3b0' },
  { id: 'bowl', name: 'Harbor Bowl', grass: '#2f7d4f', stripe: '#358a58', glow: '#bfe9ff' },
  { id: 'dome', name: 'Ember Dome', grass: '#33855a', stripe: '#3a915f', glow: '#ffd9a0' },
  { id: 'stand', name: 'North Stand Arena', grass: '#2a7a4b', stripe: '#2f8a55', glow: '#fff8d0' },
  { id: 'copper', name: 'Copper Bowl', grass: '#2e8a52', stripe: '#35945c', glow: '#ffe0b8' },
  { id: 'marsh', name: 'Saltmarsh Ground', grass: '#2b7d52', stripe: '#318a5a', glow: '#cfeeff' },
  { id: 'granite', name: 'Granite Arena', grass: '#2f8253', stripe: '#37905d', glow: '#fff1c0' },
  { id: 'willow', name: 'Willow Park', grass: '#2c8a50', stripe: '#33965a', glow: '#d8ffe0' },
];

// Weather changes the ball a little and the picture a lot.
export const WEATHERS = [
  { id: 'clear', name: 'Clear Day', frictionMult: 1.0, passErrorAdd: 0, windX: 0, windY: 0 },
  { id: 'rain', name: 'Rain', frictionMult: 0.82, passErrorAdd: 0.012, windX: 0, windY: 0 },
  { id: 'wind', name: 'Crosswind', frictionMult: 1.0, passErrorAdd: 0.006, windX: 26, windY: 0 },
  { id: 'night', name: 'Night Floodlights', frictionMult: 1.0, passErrorAdd: 0, windX: 0, windY: 0 },
];

// Six outfield spots per formation, in team-local pitch coords:
// x runs 0 (own goal) to 1 (opponent goal), y runs 0 (top) to 1 (bottom).
// The goalkeeper always starts at (0.04, 0.5).
export const FORMATIONS = [
  { id: 'f231', name: '2-3-1 Balanced', spots: [[0.22, 0.28], [0.22, 0.72], [0.45, 0.22], [0.45, 0.5], [0.45, 0.78], [0.68, 0.5]] },
  { id: 'f321', name: '3-2-1 Solid', spots: [[0.2, 0.2], [0.2, 0.5], [0.2, 0.8], [0.45, 0.32], [0.45, 0.68], [0.68, 0.5]] },
  { id: 'f222', name: '2-2-2 Twin Strike', spots: [[0.22, 0.3], [0.22, 0.7], [0.48, 0.32], [0.48, 0.68], [0.7, 0.35], [0.7, 0.65]] },
  { id: 'f312', name: '3-1-2 Press', spots: [[0.2, 0.2], [0.2, 0.5], [0.2, 0.8], [0.45, 0.5], [0.68, 0.32], [0.68, 0.68]] },
  { id: 'f132', name: '1-3-2 Wing Play', spots: [[0.2, 0.5], [0.42, 0.22], [0.42, 0.5], [0.42, 0.78], [0.68, 0.32], [0.68, 0.68]] },
  { id: 'f213', name: '2-1-3 All Out', spots: [[0.22, 0.3], [0.22, 0.7], [0.45, 0.5], [0.66, 0.22], [0.68, 0.5], [0.66, 0.78]] },
];

export const PRESSING = [
  { id: 'low', name: 'Sit Deep', pressMult: 0.7, drainMult: 0.8 },
  { id: 'balanced', name: 'Balanced', pressMult: 1.0, drainMult: 1.0 },
  { id: 'high', name: 'High Press', pressMult: 1.35, drainMult: 1.35 },
];

// Build all 12 squads from one seed: 7 starters + 1 bench each = 96 players.
// Ratings cluster around the team's strength so no squad is a joke or a cheat.
export function buildSquads(seed) {
  const rng = createRandom(seed);
  const usedNames = new Set();
  const squads = {};
  for (const team of TEAMS) {
    const players = [];
    const roles = ['GK', 'DF', 'DF', 'MF', 'MF', 'MF', 'FW', 'FW'];
    for (let i = 0; i < 8; i += 1) {
      let name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
      while (usedNames.has(name)) name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
      usedNames.add(name);
      const base = team.strength + rng.range(-8, 8);
      players.push({
        name,
        number: i + 1,
        role: roles[i],
        pace: clamp(Math.round(base + rng.range(-6, 8)), 55, 96),
        passing: clamp(Math.round(base + rng.range(-6, 8)), 55, 96),
        shooting: clamp(Math.round(base + rng.range(-6, 8)), 55, 96),
        stamina: clamp(Math.round(base + rng.range(-6, 8)), 55, 96),
      });
    }
    squads[team.id] = players;
  }
  return squads;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
