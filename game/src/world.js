// EMBER TIDE — the game's rules and state, with no drawing and no browser in
// it: the lantern-moth, the embers it gathers, the three hazards that hunt it,
// the four power-ups, waves, combo score, lives and particles. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. All randomness comes from
// the seeded generator passed in; nothing here reads the wall clock.
import { COMBO, EMBER, FIELD, HUNTER, LIVES, MINE, ORB, PARTICLE_MAX, PLAYER, POWERUP, SLOW_FACTOR, WAVE } from './config.js';
import { pick, range } from './random.js';

export const KIND_EMBER = 0;
export const KIND_ORB = 1;
export const KIND_HUNTER = 2;
export const KIND_MINE = 3;
export const KIND_POWERUP = 4;

export const POWER_SHIELD = 0;
export const POWER_MAGNET = 1;
export const POWER_SLOW = 2;
export const POWER_DOUBLE = 3;
export const POWER_NAMES = ['Shield', 'Magnet', 'Slow Tide', 'Double Score'];

export const EVENT_EMBER = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_POWERUP = 8;
export const EVENT_WAVE = 16;

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    radius: PLAYER.radius,
    invulnerable: 0,
    shield: false,
    magnet: 0,
    slow: 0,
    double: 0,
    wing: 0,
    trail: 0,
  };
  // One pool for everything that floats in the arena; allocated once, at boot.
  const items = [];
  for (let i = 0; i < 160; i += 1) {
    items.push({ active: false, kind: KIND_EMBER, x: 0, y: 0, vx: 0, vy: 0, radius: 0, seed: 0, arm: 0, power: 0, age: 0 });
  }
  const particles = [];
  for (let i = 0; i < PARTICLE_MAX; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, size: 0, color: '' });
  }
  const state = {
    player,
    items,
    particles,
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 1,
    streak: 0,
    combo: 1,
    embersGot: 0,
    embersThisWave: 0,
    waveQuota: WAVE.baseQuota,
    waveTime: 0,
    elapsed: 0,
    emberTimer: 0,
    orbTimer: 0,
    hunterTimer: 0,
    mineTimer: 0,
    powerTimer: 0,
    banner: 0,
    bannerText: '',
    shake: 0,
    over: false,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.invulnerable = 0;
    player.shield = false;
    player.magnet = 0;
    player.slow = 0;
    player.double = 0;
    player.wing = 0;
    player.trail = 0;
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.streak = 0;
    state.combo = 1;
    state.embersGot = 0;
    state.embersThisWave = 0;
    state.waveQuota = WAVE.baseQuota;
    state.waveTime = 0;
    state.elapsed = 0;
    state.emberTimer = 0.4;
    state.orbTimer = 1.6;
    state.hunterTimer = HUNTER.spawnInterval;
    state.mineTimer = MINE.spawnInterval;
    state.powerTimer = POWERUP.spawnInterval;
    state.banner = 0;
    state.bannerText = '';
    state.shake = 0;
    state.over = false;
  }

  function freeItem() {
    for (let i = 0; i < items.length; i += 1) if (!items[i].active) return items[i];
    return null;
  }

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.max = 0.45 + random() * 0.4;
      p.life = p.max;
      p.size = 2 + random() * 4;
      p.color = color;
    }
  }

  function spawnEmber() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = KIND_EMBER;
    item.radius = EMBER.radius;
    item.x = 70 + random() * (FIELD.width - 140);
    item.y = 90 + random() * (FIELD.height - 180);
    item.vx = range(random, -EMBER.drift, EMBER.drift);
    item.vy = range(random, -EMBER.drift, EMBER.drift);
    item.seed = random() * Math.PI * 2;
    item.age = 0;
  }

  function spawnOrb() {
    const item = freeItem();
    if (!item) return;
    const edge = Math.floor(random() * 4);
    const speed = ORB.speed + ORB.speedPerWave * (state.wave - 1);
    const angle = range(random, 0, Math.PI * 2);
    item.active = true;
    item.kind = KIND_ORB;
    item.radius = ORB.radius;
    item.x = edge === 0 ? -30 : edge === 1 ? FIELD.width + 30 : range(random, 60, FIELD.width - 60);
    item.y = edge === 2 ? -30 : edge === 3 ? FIELD.height + 30 : range(random, 90, FIELD.height - 60);
    item.vx = Math.cos(angle) * speed;
    item.vy = Math.sin(angle) * speed;
    // Spawned just outside the edge, so the drift must point inward.
    if (edge === 0 && item.vx < 0) item.vx = -item.vx;
    if (edge === 1 && item.vx > 0) item.vx = -item.vx;
    if (edge === 2 && item.vy < 0) item.vy = -item.vy;
    if (edge === 3 && item.vy > 0) item.vy = -item.vy;
    item.seed = random() * Math.PI * 2;
    item.age = 0;
  }

  function spawnHunter() {
    const item = freeItem();
    if (!item) return;
    const edge = Math.floor(random() * 4);
    item.active = true;
    item.kind = KIND_HUNTER;
    item.radius = HUNTER.radius;
    item.x = edge === 0 ? -30 : edge === 1 ? FIELD.width + 30 : range(random, 60, FIELD.width - 60);
    item.y = edge === 2 ? -30 : edge === 3 ? FIELD.height + 30 : range(random, 90, FIELD.height - 60);
    item.vx = 0;
    item.vy = 0;
    item.seed = random() * Math.PI * 2;
    item.age = 0;
  }

  function spawnMine() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = KIND_MINE;
    item.radius = MINE.radius;
    item.x = 80 + random() * (FIELD.width - 160);
    item.y = 110 + random() * (FIELD.height - 200);
    item.vx = 0;
    item.vy = 0;
    item.arm = 0;
    item.seed = random() * Math.PI * 2;
    item.age = 0;
  }

  function spawnPowerup() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = KIND_POWERUP;
    item.radius = POWERUP.radius;
    item.power = Math.floor(random() * 4);
    item.x = 80 + random() * (FIELD.width - 160);
    item.y = 110 + random() * (FIELD.height - 200);
    item.vx = range(random, -14, 14);
    item.vy = range(random, -14, 14);
    item.seed = random() * Math.PI * 2;
    item.age = 0;
  }

  function countKind(kind) {
    let n = 0;
    for (const item of items) if (item.active && item.kind === kind) n += 1;
    return n;
  }

  /** Raise the tide: next wave, fresh quota, banner and clear bonus. */
  function advanceWave() {
    state.wave = Math.min(WAVE.max, state.wave + 1);
    state.embersThisWave = 0;
    state.waveQuota = WAVE.baseQuota + WAVE.quotaPerWave * (state.wave - 1);
    state.waveTime = 0;
    state.score += WAVE.clearBonus * state.wave;
    state.banner = 2.2;
    state.bannerText = `WAVE ${state.wave} — THE TIDE RISES`;
  }

  function applyPowerup(power) {
    if (power === POWER_SHIELD) player.shield = true;
    else if (power === POWER_MAGNET) player.magnet = POWERUP.magnetSeconds;
    else if (power === POWER_SLOW) player.slow = POWERUP.slowSeconds;
    else player.double = POWERUP.doubleSeconds;
  }

  function hurt(events) {
    if (player.shield) {
      player.shield = false;
      player.invulnerable = PLAYER.invulnerable;
      burst(player.x, player.y, '#4de8ff', 22, 260);
      return events;
    }
    state.lives -= 1;
    state.streak = 0;
    state.combo = 1;
    player.invulnerable = PLAYER.invulnerable;
    state.shake = 0.35;
    burst(player.x, player.y, '#ff5c7a', 30, 320);
    burst(player.x, player.y, '#ffb347', 16, 220);
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  /**
   * One fixed step. `steer` is {x, y} in [-1, 1]. With `harmless` set (the
   * title screen's backdrop) things drift but nothing touches the player and
   * nothing scores. Returns EVENT_* bit flags.
   */
  function step(dt, steer, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (!harmless) {
      state.waveTime += dt;
      if (state.waveTime >= WAVE.seconds && state.wave < WAVE.max) {
        advanceWave();
        events |= EVENT_WAVE;
      }
    }
    if (state.banner > 0) state.banner = Math.max(0, state.banner - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Power-up timers tick down in real play only.
    if (!harmless) {
      if (player.magnet > 0) player.magnet = Math.max(0, player.magnet - dt);
      if (player.slow > 0) player.slow = Math.max(0, player.slow - dt);
      if (player.double > 0) player.double = Math.max(0, player.double - dt);
    }
    const slowFactor = player.slow > 0 ? SLOW_FACTOR : 1;

    // --- player ---
    player.wing += dt * 14;
    player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x + steer.x * PLAYER.speed * dt));
    player.y = Math.min(FIELD.height - player.radius, Math.max(player.radius + 56, player.y + steer.y * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.trail -= dt;
    if (player.trail <= 0 && !harmless) {
      player.trail = PLAYER.trailEvery;
      const p = freeParticle();
      if (p) {
        p.active = true;
        p.x = player.x;
        p.y = player.y;
        p.vx = -steer.x * 40;
        p.vy = -steer.y * 40;
        p.max = 0.4;
        p.life = p.max;
        p.size = 3;
        p.color = '#ffb347';
      }
    }

    // --- spawners ---
    if (!harmless) {
      state.emberTimer -= dt;
      if (state.emberTimer <= 0 && countKind(KIND_EMBER) < EMBER.maxOnField) {
        spawnEmber();
        state.emberTimer = EMBER.spawnInterval;
      }
      state.orbTimer -= dt;
      if (state.orbTimer <= 0 && countKind(KIND_ORB) < ORB.maxOnField + ORB.maxPerWave * (state.wave - 1)) {
        spawnOrb();
        const interval = Math.max(ORB.minInterval, ORB.spawnInterval * ORB.intervalScale ** (state.wave - 1));
        state.orbTimer = interval;
      }
      if (state.wave >= HUNTER.firstWave) {
        state.hunterTimer -= dt;
        if (state.hunterTimer <= 0) {
          spawnHunter();
          const interval = Math.max(HUNTER.minInterval, HUNTER.spawnInterval * HUNTER.intervalScale ** (state.wave - 2));
          state.hunterTimer = interval;
        }
      }
      if (state.wave >= MINE.firstWave) {
        state.mineTimer -= dt;
        if (state.mineTimer <= 0) {
          spawnMine();
          const interval = Math.max(MINE.minInterval, MINE.spawnInterval * MINE.intervalScale ** (state.wave - 3));
          state.mineTimer = interval;
        }
      }
      state.powerTimer -= dt;
      if (state.powerTimer <= 0) {
        spawnPowerup();
        state.powerTimer = POWERUP.spawnInterval + random() * 4;
      }
    } else if (countKind(KIND_EMBER) < 5) {
      spawnEmber();
    }

    // --- items ---
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      item.age += dt;
      if (item.kind === KIND_EMBER) {
        // Magnet pulls nearby embers toward the moth.
        if (player.magnet > 0 && !harmless) {
          const dx = player.x - item.x;
          const dy = player.y - item.y;
          const d = Math.hypot(dx, dy);
          if (d > 1 && d < 260) {
            item.x += (dx / d) * 320 * dt;
            item.y += (dy / d) * 320 * dt;
          }
        } else {
          item.x += item.vx * dt;
          item.y += item.vy * dt;
          // Bounce only while moving into a wall: flipping on position alone
          // would pin an ember that spawns outside the edge in place.
          if ((item.x < 40 && item.vx < 0) || (item.x > FIELD.width - 40 && item.vx > 0)) item.vx = -item.vx;
          if ((item.y < 90 && item.vy < 0) || (item.y > FIELD.height - 40 && item.vy > 0)) item.vy = -item.vy;
        }
        if (harmless) continue;
        const rr = EMBER.collectRadius + item.radius;
        if (dist2(item, player) < rr * rr) {
          item.active = false;
          const mult = state.combo * (player.double > 0 ? 2 : 1);
          state.score += EMBER.points * mult;
          state.streak += 1;
          state.combo = Math.min(COMBO.max, 1 + Math.floor(state.streak / COMBO.perStreak));
          state.embersGot += 1;
          state.embersThisWave += 1;
          burst(item.x, item.y, '#ffd23f', 12, 200);
          events |= EVENT_EMBER;
          if (state.embersThisWave >= state.waveQuota) {
            advanceWave();
            events |= EVENT_WAVE;
          }
        }
      } else if (item.kind === KIND_ORB) {
        item.x += item.vx * slowFactor * dt;
        item.y += item.vy * slowFactor * dt;
        // Bounce only while moving into a wall: orbs spawn just outside the
        // edge, and flipping on position alone would pin them there forever.
        if ((item.x < item.radius && item.vx < 0) || (item.x > FIELD.width - item.radius && item.vx > 0)) item.vx = -item.vx;
        if ((item.y < 56 + item.radius && item.vy < 0) || (item.y > FIELD.height - item.radius && item.vy > 0)) item.vy = -item.vy;
        if (harmless || player.invulnerable > 0) continue;
        const rr = item.radius + player.radius - 4;
        if (dist2(item, player) < rr * rr) {
          item.active = false;
          events = hurt(events);
          if (state.over) return events;
        }
      } else if (item.kind === KIND_HUNTER) {
        const speed = (HUNTER.speed + HUNTER.speedPerWave * (state.wave - 2)) * slowFactor;
        const dx = player.x - item.x;
        const dy = player.y - item.y;
        const d = Math.hypot(dx, dy) || 1;
        item.vx = (dx / d) * speed;
        item.vy = (dy / d) * speed;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        if (harmless || player.invulnerable > 0) continue;
        const rr = item.radius + player.radius - 4;
        if (dist2(item, player) < rr * rr) {
          item.active = false;
          events = hurt(events);
          if (state.over) return events;
        }
      } else if (item.kind === KIND_MINE) {
        if (harmless) continue;
        const d = Math.hypot(player.x - item.x, player.y - item.y);
        if (d < MINE.armRadius && player.invulnerable === 0) {
          item.arm += dt;
          if (item.arm >= MINE.armTime) {
            item.active = false;
            burst(item.x, item.y, '#ff4d6d', 34, 380);
            burst(item.x, item.y, '#8f7bff', 18, 260);
            state.shake = 0.3;
            if (d < MINE.burstRadius) {
              events = hurt(events);
              if (state.over) return events;
            }
          }
        } else {
          item.arm = Math.max(0, item.arm - dt * 2);
        }
      } else if (item.kind === KIND_POWERUP) {
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        if ((item.x < 40 && item.vx < 0) || (item.x > FIELD.width - 40 && item.vx > 0)) item.vx = -item.vx;
        if ((item.y < 90 && item.vy < 0) || (item.y > FIELD.height - 40 && item.vy > 0)) item.vy = -item.vy;
        if (item.age > POWERUP.lifetime) {
          item.active = false;
          continue;
        }
        if (harmless) continue;
        const rr = item.radius + player.radius + 6;
        if (dist2(item, player) < rr * rr) {
          item.active = false;
          applyPowerup(item.power);
          burst(item.x, item.y, '#4de8ff', 16, 240);
          events |= EVENT_POWERUP;
        }
      }
    }

    // --- particles ---
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    return events;
  }

  reset();
  return { state, reset, step, countKind };
}
