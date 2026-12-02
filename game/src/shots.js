// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by a simple autopilot (look ahead each
// way the ship could move, keep clear of rocks and orbs, chase the nearest parcel when that is
// safe), so the frame is what a short game really looks like and the same seed always gives
// the same frame.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_COMET } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 32;
const WAVE_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move: the play and wave
 * scenes' pilot looks well ahead and keeps its lives; the end scene's looks only a moment
 * ahead and never fires, so it is caught out once the field fills up, as a hurried player is.
 */
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;
/** The nine ways the ship can move: stay, and the eight compass directions. */
const MOVES = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-0.7071, -0.7071],
  [0.7071, -0.7071],
  [-0.7071, 0.7071],
  [0.7071, 0.7071],
];

/** Seconds until moving `move` runs the ship into an enemy or orb; Infinity when it never does. */
function timeToHit(state, move, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.max(24, Math.min(FIELD.width - 24, player.x + move[0] * PLAYER.speed * t));
    const y = Math.max(140, Math.min(FIELD.height - 32, player.y + move[1] * PLAYER.speed * t));
    for (const enemy of state.enemies) {
      const ex = enemy.x + (enemy.kind === KIND_COMET ? enemy.vx * t : 0);
      const ey = enemy.y + enemy.vy * t;
      const rr = enemy.radius * 0.85 + PLAYER.radius * 0.85;
      const dx = ex - x;
      const dy = ey - y;
      if (dx * dx + dy * dy < rr * rr) return t;
    }
    for (const orb of state.orbs) {
      const ox = orb.x + orb.vx * t;
      const oy = orb.y + orb.vy * t;
      const rr = orb.r + PLAYER.radius * 0.85;
      const dx = ox - x;
      const dy = oy - y;
      if (dx * dx + dy * dy < rr * rr) return t;
    }
  }
  return Infinity;
}

/** The nearest parcel, or null when none is on the field. */
function nearestParcel(state) {
  let best = null;
  let bestD = Infinity;
  for (const parcel of state.parcels) {
    const d = (parcel.x - state.player.x) ** 2 + (parcel.y - state.player.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = parcel;
    }
  }
  return { parcel: best, dist: Math.sqrt(bestD) };
}

/** The nearest enemy above the ship, to line up a shot under. */
function nearestTarget(state) {
  let best = null;
  let bestD = Infinity;
  for (const enemy of state.enemies) {
    if (enemy.y > state.player.y - 40) continue;
    const d = Math.abs(enemy.x - state.player.x) + (state.player.y - enemy.y) * 0.2;
    if (d < bestD) {
      bestD = d;
      best = enemy;
    }
  }
  return best;
}

/**
 * Of the safe ways to move, the one toward the nearest close parcel, else toward lining up
 * under the nearest enemy above (so its bolts land), else toward the centre; when nothing is
 * safe, the move that is hit last.
 */
function autopilot(state, horizon) {
  const player = state.player;
  const { parcel, dist } = nearestParcel(state);
  let targetX = FIELD.width / 2;
  let targetY = FIELD.height - 200;
  const target = nearestTarget(state);
  if (parcel !== null && dist < 320) {
    targetX = parcel.x;
    targetY = parcel.y;
  } else if (target !== null) {
    targetX = target.x;
    targetY = player.y;
  }
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const len = Math.hypot(dx, dy) || 1;
  const wanted = [dx / len, dy / len];
  let bestMove = wanted;
  let bestScore = -Infinity;
  for (const move of MOVES) {
    const hit = timeToHit(state, move, horizon);
    if (hit < 0.12) continue;
    // Prefer the wanted direction, but a longer safe horizon beats a shorter one.
    const toward = move[0] * wanted[0] + move[1] * wanted[1];
    const score = Math.min(hit, horizon) * 2 + toward;
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  if (bestScore === -Infinity) return { move: [0, 0], fire: false };
  return { move: bestMove, fire: true };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, 0, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'wave') {
    for (let i = 0; i < WAVE_LIMIT_SECONDS / STEP; i += 1) {
      const pilot = autopilot(state, HORIZON_PLAY);
      const events = world.step(STEP, pilot.move[0], pilot.move[1], pilot.fire, false);
      if (events & EVENT_OVER) break;
      if (state.phase === 'banner' && state.wave >= 3) {
        // Hold the banner on screen a moment so it reads in the frame.
        for (let j = 0; j < 0.7 / STEP; j += 1) world.step(STEP, 0, 0, false, false);
        break;
      }
    }
    const over = state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  const firing = name !== 'end';
  for (let i = 0; i < limit / STEP; i += 1) {
    const pilot = autopilot(state, horizon);
    const events = world.step(STEP, pilot.move[0], pilot.move[1], firing && pilot.fire, false);
    if (events & EVENT_OVER) break;
  }
  const over = state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
