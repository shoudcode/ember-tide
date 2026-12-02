// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by an
// autopilot, so the frame is what a real game looks like and the same seed
// always gives the same frame. The play pilot looks well ahead and keeps its
// lives; the end pilot chases embers almost blind, so the tide catches it.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_EMBER, KIND_HUNTER, KIND_MINE, KIND_ORB } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 240;
const SAMPLE = 1 / 30;
/** Eight directions plus staying still. */
const DIRECTIONS = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 0.7071, y: 0.7071 },
  { x: -0.7071, y: 0.7071 },
  { x: 0.7071, y: -0.7071 },
  { x: -0.7071, y: -0.7071 },
];

/** Nearest hazard distance along a candidate move, over `horizon` seconds. */
function dangerAhead(state, dir, horizon) {
  const p = state.player;
  let worst = Infinity;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - p.radius, Math.max(p.radius, p.x + dir.x * PLAYER.speed * t));
    const y = Math.min(FIELD.height - p.radius, Math.max(p.radius + 56, p.y + dir.y * PLAYER.speed * t));
    for (let i = 0; i < state.items.length; i += 1) {
      const item = state.items[i];
      if (!item.active) continue;
      let ix = item.x;
      let iy = item.y;
      if (item.kind === KIND_ORB) {
        ix = item.x + item.vx * t;
        iy = item.y + item.vy * t;
      } else if (item.kind === KIND_HUNTER) {
        // Hunters steer: approximate them as closing straight at the moth.
        const dx = x - item.x;
        const dy = y - item.y;
        const d = Math.hypot(dx, dy) || 1;
        ix = item.x + (dx / d) * 180 * t;
        iy = item.y + (dy / d) * 180 * t;
      } else if (item.kind === KIND_MINE) {
        const d = Math.hypot(x - item.x, y - item.y);
        if (d < 96) return t;
        continue;
      } else {
        continue;
      }
      const rr = item.radius + p.radius;
      const d = Math.hypot(x - ix, y - iy) - rr;
      if (d < worst) worst = d;
      if (d < 0) return t;
    }
  }
  return worst;
}

/** Steer toward the nearest ember, unless a direction is clearly safer. */
function autopilot(state, horizon, careful) {
  const p = state.player;
  let ember = null;
  let emberD = Infinity;
  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    if (!item.active || item.kind !== KIND_EMBER) continue;
    const d = Math.hypot(item.x - p.x, item.y - p.y);
    if (d < emberD) {
      emberD = d;
      ember = item;
    }
  }
  const tx = ember ? ember.x : FIELD.width / 2;
  const ty = ember ? ember.y : FIELD.height / 2;
  let best = DIRECTIONS[0];
  let bestScore = -Infinity;
  for (const dir of DIRECTIONS) {
    const nx = p.x + dir.x * 40;
    const ny = p.y + dir.y * 40;
    const toward = -(Math.hypot(tx - nx, ty - ny) - emberD);
    const danger = dangerAhead(state, dir, horizon);
    // Careful pilot: safety first, then the ember. Blind pilot: the ember first.
    const score = careful ? Math.min(danger, 400) * 2 + toward : toward * 3 + Math.min(danger, 120);
    if (score > bestScore) {
      bestScore = score;
      best = dir;
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const careful = name === 'play';
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = careful ? 0.8 : 0.2;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state, horizon, careful), false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
