// Charge Pass — central tuning: field, match, ball, players, charge, stamina.
// Every number the rest of the game reads lives here, so balance tweaks are one file.
export const VIEW = { width: 1280, height: 720 };
export const HUD_H = 64;

// The pitch: goals sit on the left and right ends. The home team attacks right.
export const PITCH = { x: 60, y: 84, w: 1160, h: 576 };
export const GOAL = { mouth: 150, depth: 26 };
export const BALL_R = 7;
export const PLAYER_R = 13;

// A match is two halves of 75 real seconds; the clock runs 0:00 -> 90:00.
export const MATCH = {
  halfSeconds: 75,
  halves: 2,
  clockMinutes: 90,
  kickoffPause: 1.6,
  goalPause: 2.2,
  playersPerSide: 7, // 6 outfield + 1 goalkeeper
  benchPerSide: 1,
};

// The ball: friction per second, top pass speed, shot power curve.
export const BALL = {
  friction: 0.55,
  maxSpeed: 640,
  passSpeed: 430,
  shotBase: 520,
  shotPerCharge: 95,
  maxShotSpeed: 980,
  stopSpeed: 12,
};

// Players: base speed, sprint multiplier, stamina costs.
export const PLAYER = {
  baseSpeed: 168,
  sprintMult: 1.5,
  accel: 900,
  tackleRange: 30,
  tackleCooldown: 1.2,
  controlRadius: 26,
  interceptRadius: 14,
};

// Charge: one completed pass = +1, up to 5. Losing the ball wipes it to 0.
// Shot power and accuracy both scale with charge.
export const CHARGE = {
  max: 5,
  shotPowerPer: 0.16,
  shotErrorPer: -0.09,
  minShotError: 0.06,
};

// Stamina 0..100. Sprinting and tackling spend it; tired legs run slower
// and pass worse. Standing still or jogging gets it back, slowly.
export const STAMINA = {
  max: 100,
  sprintDrain: 15,
  tackleCost: 9,
  jogDrain: 0.9,
  regen: 3.2,
  tiredBelow: 30,
  tiredSpeedMult: 0.72,
  tiredPassErrorMult: 1.6,
};

// Passing: base angular error shrinks with the passer's rating and grows
// when tired; rain adds a little more.
export const PASS = {
  baseError: 0.045,
  errorPerRating: -0.00045,
  leadSeconds: 0.45,
};

// How far the AI looks ahead when it decides where its team should stand.
export const AI = {
  pressRadius: 190,
  supportDistance: 150,
  keeperLine: 26,
};

// Screenshot staging: canvas size the staged shots render at.
export const SHOT = { width: 1280, height: 720 };
