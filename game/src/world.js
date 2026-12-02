// The whole game, as pure logic: no DOM, no canvas, no sound here, so Node can import it and
// replay a world exactly. The renderer draws `state`; main.js turns the returned events into
// sounds and screen changes. Every random draw comes from the seeded source, so one seed always
// plays the same game.

import { COMBO, ENEMY, FIELD, LIVES, MAX_LIVES, PARCEL, PLAYER, POWERUP, STEP, WAVE } from './config.js';
import { createRandom } from './random.js';

export const EVENT_SHOT = 1;
export const EVENT_KILL = 2;
export const EVENT_PARCEL = 4;
export const EVENT_POWER = 8;
export const EVENT_HIT = 16;
export const EVENT_OVER = 32;
export const EVENT_WAVE = 64;

export const KIND_ROCK = 'rock';
export const KIND_SPINNER = 'spinner';
export const KIND_COMET = 'comet';
export const KIND_MINE = 'mine';

const TAU = Math.PI * 2;

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function makeStarfield(rng) {
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: rng.range(0, FIELD.width),
      y: rng.range(0, FIELD.height),
      size: rng.range(0.6, 2.2),
      phase: rng.angle(),
      speed: rng.range(0.4, 1.6),
      depth: rng.range(0.25, 1),
    });
  }
  const nebulae = [];
  const colours = ['#ff2e88', '#00e5c7', '#7b2fff', '#ff9f1c'];
  for (let i = 0; i < 4; i += 1) {
    nebulae.push({
      x: rng.range(0, FIELD.width),
      y: rng.range(0, FIELD.height),
      r: rng.range(180, 320),
      colour: colours[i % colours.length],
      alpha: rng.range(0.08, 0.16),
    });
  }
  return { stars, nebulae };
}

function burst(state, x, y, colour, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng.angle();
    const v = state.rng.range(speed * 0.3, speed);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: state.rng.range(0.3, 0.7),
      max: 0.7,
      colour,
      size: state.rng.range(2, 5),
    });
  }
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const state = {
    rng,
    seed,
    time: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    lives: LIVES,
    wave: 1,
    waveKills: 0,
    waveQuota: WAVE.killsBase + WAVE.killsPerWave,
    phase: 'play',
    bannerTimer: 0,
    lastBonus: 0,
    player: {
      x: FIELD.width / 2,
      y: FIELD.height - 96,
      invuln: 0,
      shield: false,
      doubleTimer: 0,
      fireTimer: 0,
    },
    bullets: [],
    enemies: [],
    orbs: [],
    parcels: [],
    powerups: [],
    particles: [],
    stars: [],
    nebulae: [],
    shake: 0,
    spawnTimer: 1.2,
    parcelTimer: 1.4,
    stats: { kills: 0, parcels: 0, bestCombo: 0, shotsFired: 0, hitsTaken: 0 },
  };

  function reset() {
    state.rng = createRandom(seed);
    const field = makeStarfield(state.rng);
    state.time = 0;
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.lives = LIVES;
    state.wave = 1;
    state.waveKills = 0;
    state.waveQuota = WAVE.killsBase + WAVE.killsPerWave;
    state.phase = 'play';
    state.bannerTimer = 0;
    state.lastBonus = 0;
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height - 96;
    state.player.invuln = 0;
    state.player.shield = false;
    state.player.doubleTimer = 0;
    state.player.fireTimer = 0;
    state.bullets = [];
    state.enemies = [];
    state.orbs = [];
    state.parcels = [];
    state.powerups = [];
    state.particles = [];
    state.stars = field.stars;
    state.nebulae = field.nebulae;
    state.shake = 0;
    state.spawnTimer = 1.2;
    state.parcelTimer = 1.4;
    state.stats = { kills: 0, parcels: 0, bestCombo: 0, shotsFired: 0, hitsTaken: 0 };
  }

  function addScore(points) {
    state.score += points * state.multiplier;
    state.combo += 1;
    state.comboTimer = COMBO.windowSeconds;
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perMultiplier));
    if (state.combo > state.stats.bestCombo) state.stats.bestCombo = state.combo;
  }

  function spawnEnemy(kind) {
    const tune = ENEMY[kind];
    const speed = state.rng.range(tune.speedMin, tune.speedMax) + (state.wave - 1) * WAVE.speedPerWave;
    const enemy = {
      kind,
      x: state.rng.range(40, FIELD.width - 40),
      y: -40,
      vx: 0,
      vy: speed,
      hp: tune.hp,
      radius: tune.radius,
      rot: state.rng.angle(),
      rotSpeed: state.rng.range(-1.6, 1.6),
      phase: state.rng.angle(),
      fireTimer: state.rng.range(1.5, 2.5),
      seed: state.rng.range(0, 1000),
    };
    if (kind === KIND_COMET) enemy.vx = state.rng.pick([-1, 1]) * state.rng.range(90, 150);
    if (kind === KIND_SPINNER) enemy.vx = 0;
    state.enemies.push(enemy);
  }

  function pickEnemyKind() {
    const table = [
      [KIND_ROCK, ENEMY.rock.weight],
      [KIND_SPINNER, ENEMY.spinner.weight],
      [KIND_COMET, ENEMY.comet.weight],
    ];
    if (state.wave >= 2) table.push([KIND_MINE, ENEMY.mine.weight]);
    let total = 0;
    for (const [, weight] of table) total += weight;
    let roll = state.rng.next() * total;
    for (const [kind, weight] of table) {
      roll -= weight;
      if (roll <= 0) return kind;
    }
    return KIND_ROCK;
  }

  function spawnParcel() {
    state.parcels.push({
      x: state.rng.range(50, FIELD.width - 50),
      y: -24,
      vy: PARCEL.speed,
      phase: state.rng.angle(),
      spin: state.rng.range(-1, 1),
    });
  }

  function dropPowerup(x, y) {
    const kind = state.rng.chance(POWERUP.lifeChance)
      ? 'life'
      : state.rng.pick(['shield', 'double']);
    state.powerups.push({ kind, x, y, vy: POWERUP.speed, phase: state.rng.angle() });
  }

  function explode(x, y, colour, count = 14) {
    burst(state, x, y, colour, count, 260);
    state.shake = Math.min(1, state.shake + 0.35);
  }

  /** The player takes a hit from an enemy or an orb; returns true when a life was lost. */
  function takeHit(events) {
    const player = state.player;
    if (player.invuln > 0) return events;
    if (player.shield) {
      player.shield = false;
      player.invuln = 1;
      burst(state, player.x, player.y, '#4dffc3', 16, 300);
      return events | EVENT_HIT;
    }
    state.lives -= 1;
    state.stats.hitsTaken += 1;
    state.combo = 0;
    state.multiplier = 1;
    state.comboTimer = 0;
    player.invuln = PLAYER.invulnerable;
    explode(player.x, player.y, '#ff5c5c', 22);
    state.shake = 1;
    if (state.lives <= 0) return events | EVENT_HIT | EVENT_OVER;
    return events | EVENT_HIT;
  }

  function step(dt, moveX, moveY, firing, attract) {
    let events = 0;
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.8);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }

    const player = state.player;
    if (player.invuln > 0) player.invuln -= dt;
    if (player.doubleTimer > 0) player.doubleTimer -= dt;
    if (player.fireTimer > 0) player.fireTimer -= dt;

    // The ship: keyboard direction, or eased toward the pointer when main.js says so.
    if (!attract) {
      player.x = Math.max(24, Math.min(FIELD.width - 24, player.x + moveX * PLAYER.speed * dt));
      player.y = Math.max(140, Math.min(FIELD.height - 32, player.y + moveY * PLAYER.speed * dt));
    } else {
      // Attract mode on the title screen: the ship hovers low and to the left, clear of
      // the centred title text.
      player.x = 200 + Math.sin(state.time * 0.5) * 40;
      player.y = FIELD.height - 110 + Math.sin(state.time * 0.9) * 10;
    }

    // Firing: a bolt (or two, with double-shot) every interval while the trigger is held.
    if (firing && !attract && player.fireTimer <= 0) {
      player.fireTimer = PLAYER.fireInterval;
      const offsets = player.doubleTimer > 0 ? [-12, 12] : [0];
      for (const dx of offsets) {
        state.bullets.push({ x: player.x + dx, y: player.y - 22, vy: -780, r: 4 });
      }
      state.stats.shotsFired += offsets.length;
      events |= EVENT_SHOT;
    }

    // Wave banner: the field keeps drifting, nothing new spawns.
    if (state.phase === 'banner') {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) state.phase = 'play';
    }

    // Spawns, faster and denser as the waves climb.
    if (!attract && state.phase === 'play') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const interval = Math.max(
          WAVE.spawnIntervalMin,
          WAVE.spawnIntervalStart - (state.wave - 1) * WAVE.spawnIntervalPerWave,
        );
        state.spawnTimer = interval * state.rng.range(0.7, 1.3);
        spawnEnemy(pickEnemyKind());
      }
      state.parcelTimer -= dt;
      if (state.parcelTimer <= 0) {
        state.parcelTimer = PARCEL.interval * state.rng.range(0.8, 1.25);
        spawnParcel();
      }
    }
    if (attract) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = state.rng.range(0.9, 1.6);
        spawnEnemy(state.rng.pick([KIND_ROCK, KIND_SPINNER, KIND_COMET]));
      }
      state.parcelTimer -= dt;
      if (state.parcelTimer <= 0) {
        state.parcelTimer = state.rng.range(1.6, 2.6);
        spawnParcel();
      }
    }

    // Bullets fly up and off the top.
    for (const bullet of state.bullets) bullet.y += bullet.vy * dt;
    state.bullets = state.bullets.filter((b) => b.y > -20);

    // Enemies drift down, each in its own way; mines shoot back from wave 3.
    for (const enemy of state.enemies) {
      enemy.y += enemy.vy * dt;
      enemy.rot += enemy.rotSpeed * dt;
      enemy.phase += dt;
      if (enemy.kind === KIND_SPINNER) enemy.x += Math.sin(enemy.phase * 2.2) * 130 * dt;
      if (enemy.kind === KIND_COMET) enemy.x += enemy.vx * dt;
      if (enemy.kind === KIND_MINE && !attract && state.wave >= WAVE.minesShootAtWave) {
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0) {
          enemy.fireTimer = 2.4;
          const dx = player.x - enemy.x;
          const dy = player.y - enemy.y;
          const len = Math.hypot(dx, dy) || 1;
          state.orbs.push({ x: enemy.x, y: enemy.y, vx: (dx / len) * 185, vy: (dy / len) * 185, r: 7 });
        }
      }
    }
    state.enemies = state.enemies.filter((e) => e.y < FIELD.height + 60 && e.x > -80 && e.x < FIELD.width + 80);

    // Enemy orbs drift and fade off-screen.
    for (const orb of state.orbs) {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
    }
    state.orbs = state.orbs.filter((o) => o.y > -20 && o.y < FIELD.height + 20 && o.x > -20 && o.x < FIELD.width + 20);

    // Parcels sway down; power-ups drift down.
    for (const parcel of state.parcels) {
      parcel.y += parcel.vy * dt;
      parcel.x += Math.sin(state.time * 2 + parcel.phase) * 22 * dt;
    }
    state.parcels = state.parcels.filter((p) => p.y < FIELD.height + 30);
    for (const power of state.powerups) power.y += power.vy * dt;
    state.powerups = state.powerups.filter((p) => p.y < FIELD.height + 30);

    // Particles fade.
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 2.4 * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    if (!attract) {
      // Bolts meet enemies.
      for (const bullet of state.bullets) {
        for (const enemy of state.enemies) {
          if (enemy.hp <= 0) continue;
          const rr = enemy.radius + bullet.r;
          if (dist2(bullet, enemy) < rr * rr) {
            bullet.y = -9999;
            enemy.hp -= 1;
            if (enemy.hp <= 0) {
              const tune = ENEMY[enemy.kind];
              addScore(tune.points);
              state.waveKills += 1;
              state.stats.kills += 1;
              explode(enemy.x, enemy.y, enemy.kind === KIND_ROCK ? '#d8a06a' : enemy.kind === KIND_SPINNER ? '#ff4fd8' : enemy.kind === KIND_COMET ? '#ff9f1c' : '#ff3b30', 16);
              if (state.rng.chance(POWERUP.dropChance)) dropPowerup(enemy.x, enemy.y);
              events |= EVENT_KILL;
            }
            break;
          }
        }
      }
      state.bullets = state.bullets.filter((b) => b.y > -20);
      state.enemies = state.enemies.filter((e) => e.hp > 0);

      // The courier collects parcels and power-ups.
      for (const parcel of state.parcels) {
        const rr = PARCEL.radius + PLAYER.radius;
        if (dist2(parcel, player) < rr * rr) {
          parcel.y = FIELD.height + 999;
          addScore(PARCEL.points);
          state.stats.parcels += 1;
          burst(state, parcel.x, parcel.y, '#ffd23f', 10, 200);
          events |= EVENT_PARCEL;
        }
      }
      state.parcels = state.parcels.filter((p) => p.y < FIELD.height + 30);
      for (const power of state.powerups) {
        const rr = POWERUP.radius + PLAYER.radius;
        if (dist2(power, player) < rr * rr) {
          power.y = FIELD.height + 999;
          if (power.kind === 'shield') player.shield = true;
          if (power.kind === 'double') player.doubleTimer = PLAYER.doubleShotSeconds;
          if (power.kind === 'life') state.lives = Math.min(MAX_LIVES, state.lives + 1);
          burst(state, power.x, power.y, '#4dffc3', 12, 220);
          events |= EVENT_POWER;
        }
      }
      state.powerups = state.powerups.filter((p) => p.y < FIELD.height + 30);

      // Enemies and orbs meet the ship.
      for (const enemy of state.enemies) {
        const rr = enemy.radius * 0.85 + PLAYER.radius * 0.85;
        if (dist2(enemy, player) < rr * rr) {
          enemy.hp = 0;
          explode(enemy.x, enemy.y, '#ff8a5c', 18);
          events = takeHit(events);
          if (events & EVENT_OVER) break;
        }
      }
      state.enemies = state.enemies.filter((e) => e.hp > 0);
      if (!(events & EVENT_OVER)) {
        for (const orb of state.orbs) {
          const rr = orb.r + PLAYER.radius * 0.85;
          if (dist2(orb, player) < rr * rr) {
            orb.y = FIELD.height + 999;
            events = takeHit(events);
            if (events & EVENT_OVER) break;
          }
        }
        state.orbs = state.orbs.filter((o) => o.y < FIELD.height + 20);
      }

      // A cleared wave pays a bonus and opens the next one.
      if (!(events & EVENT_OVER) && state.waveKills >= state.waveQuota) {
        const bonus = WAVE.bonusBase + WAVE.bonusPerWave * state.wave;
        state.score += bonus;
        state.lastBonus = bonus;
        state.wave += 1;
        state.waveKills = 0;
        state.waveQuota = WAVE.killsBase + WAVE.killsPerWave * state.wave;
        state.phase = 'banner';
        state.bannerTimer = WAVE.bannerSeconds;
        events |= EVENT_WAVE;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
