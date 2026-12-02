// VOID BLOOM rules and state, with no drawing and no browser in it: the seed-ship, five thorn
// kinds and the Thornmother boss, bullets and orbs, light-seeds and power-ups, waves, combo
// scoring, lives and particles. step() advances one fixed step from a plain input record
// ({moveX, moveY, aimX, aimY, firing, dash}) and returns event flags, so the same code serves the
// keyboard, the title-screen demo and the deterministic screenshot autopilot. All randomness comes
// from the injected seeded source: the same seed always plays the same game.

import { COMBO, ENEMIES, FIELD, PICKUPS, PLAYER, WAVE } from './config.js';
import { intRange, pick, range } from './random.js';

export const EVENT_SHOOT = 1;
export const EVENT_HIT_ENEMY = 2;
export const EVENT_KILL = 4;
export const EVENT_BIG_KILL = 8;
export const EVENT_SEED = 16;
export const EVENT_POWERUP = 32;
export const EVENT_DASH = 64;
export const EVENT_HURT = 128;
export const EVENT_GRAZE = 256;
export const EVENT_WAVE = 512;
export const EVENT_BOSS = 1024;
export const EVENT_OVER = 2048;
export const EVENT_ORB = 4096;
export const EVENT_BOMB = 8192;
export const EVENT_MILESTONE = 16384;

export const PHASE_BANNER = 'banner';
export const PHASE_FIGHT = 'fight';
export const PHASE_CLEAR = 'clear';

const TAU = Math.PI * 2;
const POWERUP_KINDS = ['spread', 'rapid', 'shield', 'magnet', 'bomb', 'spread', 'rapid', 'magnet', 'life'];

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const startSnapshot = typeof random.snapshot === 'function' ? random.snapshot() : null;
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 120, vx: 0, vy: 0,
    angle: -Math.PI / 2, radius: PLAYER.radius, lives: PLAYER.lives,
    invulnerable: 0, dashCd: 0, dashT: 0, dashX: 0, dashY: 0,
    fireCd: 0, spreadT: 0, rapidT: 0, magnetT: 0, shield: false,
    thrust: 0, muzzle: 0, dead: false,
  };

  const state = {
    player,
    bullets: [],
    orbs: [],
    enemies: [],
    pickups: [],
    particles: [],
    rings: [],
    floaters: [],
    trails: [],
    score: 0,
    combo: 0,
    comboT: 0,
    multiplier: 1,
    wave: 0,
    phase: PHASE_BANNER,
    phaseT: 0,
    spawnQueue: [],
    spawnT: 0,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    seeds: 0,
    grazes: 0,
    time: 0,
    shake: 0,
    hurtFlash: 0,
    bannerText: '',
    bannerSub: '',
    bossRef: null,
    over: false,
    overT: 0,
    hitStop: 0,
    milestoneText: '',
    milestoneT: 0,
    demo: false,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 120;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.lives = PLAYER.lives;
    player.invulnerable = 0;
    player.dashCd = 0;
    player.dashT = 0;
    player.fireCd = 0;
    player.spreadT = 0;
    player.rapidT = 0;
    player.magnetT = 0;
    player.shield = false;
    player.dead = false;
    state.bullets.length = 0;
    state.orbs.length = 0;
    state.enemies.length = 0;
    state.pickups.length = 0;
    state.particles.length = 0;
    state.rings.length = 0;
    state.floaters.length = 0;
    state.trails.length = 0;
    state.score = 0;
    state.combo = 0;
    state.comboT = 0;
    state.multiplier = 1;
    state.wave = 0;
    state.kills = 0;
    state.shotsFired = 0;
    state.shotsHit = 0;
    state.seeds = 0;
    state.grazes = 0;
    state.time = 0;
    state.shake = 0;
    state.hurtFlash = 0;
    state.bossRef = null;
    state.over = false;
    state.overT = 0;
    state.hitStop = 0;
    state.milestoneText = '';
    state.milestoneT = 0;
    state.demo = false;
    startWave(1);
  }

  /** Build the spawn queue for a wave: a budget spent on kinds unlocked by that wave. */
  function waveQueue(wave) {
    const queue = [];
    let budget = WAVE.baseBudget + wave * WAVE.budgetPerWave;
    // On a Thornmother wave she is the fight: her escort is a trickle, not a second army.
    if (wave % WAVE.bossEvery === 0) budget = Math.round(budget * 0.45);
    const kinds = ['drifter', 'drifter', 'mite'];
    if (wave >= 2) kinds.push('weaver', 'weaver');
    if (wave >= 3) kinds.push('splitter', 'spitter');
    if (wave >= 4) kinds.push('bulwark', 'spitter');
    if (wave >= 6) kinds.push('bulwark', 'weaver', 'splitter');
    while (budget > 0) {
      const kind = pick(random, kinds);
      const cost = ENEMIES[kind].cost;
      if (cost > budget && budget < 3) {
        queue.push('drifter');
        budget -= 1;
      } else {
        queue.push(kind);
        budget -= cost;
      }
    }
    return queue;
  }

  function startWave(wave) {
    state.wave = wave;
    state.phase = PHASE_BANNER;
    state.phaseT = WAVE.bannerTime;
    state.spawnQueue = waveQueue(wave);
    state.spawnT = 0.4;
    state.bossRef = null;
    const isBoss = wave % WAVE.bossEvery === 0;
    state.bannerText = isBoss ? `WAVE ${wave} — THORNMOTHER` : `WAVE ${wave}`;
    state.bannerSub = isBoss ? 'She has come for the bloom. Break her thorns.' : waveHint(wave);
    if (isBoss) spawnEnemy('boss');
  }

  function waveHint(wave) {
    if (wave === 1) return 'Harvest the light. Do not let the thorns touch you.';
    if (wave === 2) return 'Weavers braid through your fire.';
    if (wave === 3) return 'Splitters burst into mites. Spitters keep their distance.';
    if (wave === 4) return 'A Bulwark shrugs off light fire. Focus it down.';
    return 'The garden grows hungrier.';
  }

  /** Jump straight to a wave (screenshot staging and the demo's later scenes). */
  function jumpToWave(wave) {
    state.enemies.length = 0;
    state.orbs.length = 0;
    startWave(wave);
    state.phase = PHASE_FIGHT;
    state.phaseT = 0;
  }

  function spawnPoint() {
    const side = intRange(random, 0, 3);
    const m = FIELD.wall + 30;
    if (side === 0) return { x: range(random, m, FIELD.width - m), y: m };
    if (side === 1) return { x: range(random, m, FIELD.width - m), y: FIELD.height - m };
    if (side === 2) return { x: m, y: range(random, m, FIELD.height - m) };
    return { x: FIELD.width - m, y: range(random, m, FIELD.height - m) };
  }

  function spawnEnemy(kind, at) {
    const spec = ENEMIES[kind];
    const p = at ?? spawnPoint();
    const hpScale = kind === 'boss' ? 1 + (state.wave / WAVE.bossEvery - 1) * 0.55 : 1 + Math.floor(state.wave / 6) * 0.5;
    const enemy = {
      kind, x: p.x, y: p.y, vx: 0, vy: 0,
      hp: Math.round(spec.hp * hpScale), maxHp: Math.round(spec.hp * hpScale),
      radius: spec.radius, score: spec.score, color: spec.color,
      t: range(random, 0, TAU), age: 0, fireT: range(random, 1.2, 2.4),
      flash: 0, spawnT: 0.45, burstT: 2.2, broodT: 5.5, chargeT: 7.5, chargeState: 0, chargeX: 0, chargeY: 0,
      seed: random(),
    };
    state.enemies.push(enemy);
    if (kind === 'boss') state.bossRef = enemy;
    burst(p.x, p.y, spec.color, 10, 130, 0.35, 3);
    return enemy;
  }

  function burst(x, y, color, count, speed, life, size) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TAU;
      const s = speed * (0.3 + random() * 0.9);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: life * (0.5 + random() * 0.8), maxLife: life, color, size: size * (0.5 + random()),
        petal: random() < 0.45, spin: (random() - 0.5) * 9, angle: a,
      });
    }
    if (state.particles.length > 900) state.particles.splice(0, state.particles.length - 900);
  }

  /** An expanding shockwave ring: the visible punctuation of a kill. */
  function ring(x, y, color, maxRadius, life = 0.38) {
    state.rings.push({ x, y, color, radius: 6, maxRadius, life, maxLife: life });
    if (state.rings.length > 40) state.rings.shift();
  }

  /** A slow petal confetti drift, used when a wave clears and the garden breathes. */
  function petalDrift() {
    const colors = ['#ff9de2', '#ffe97a', '#8ef7ff', '#5dffb0'];
    for (let i = 0; i < 46; i += 1) {
      state.particles.push({
        x: range(random, FIELD.wall + 40, FIELD.width - FIELD.wall - 40),
        y: range(random, FIELD.wall + 30, FIELD.height * 0.55),
        vx: range(random, -36, 36), vy: range(random, 26, 84),
        life: range(random, 1.1, 2.1), maxLife: 2.1,
        color: pick(random, colors), size: range(random, 3, 5.4),
        petal: true, spin: (random() - 0.5) * 6, angle: random() * TAU,
      });
    }
  }

  function floater(x, y, text, color, size = 17) {
    // Keep floating text out of the top HUD band, where it would sit under the score,
    // and stagger it away from any neighbour so two gains never print on top of each other.
    const fx = clamp(x, FIELD.wall + 40, FIELD.width - FIELD.wall - 40);
    let fy = clamp(y, 152, FIELD.height - FIELD.wall - 30);
    for (const other of state.floaters) {
      if (Math.abs(other.x - fx) < 100 && Math.abs(other.y - fy) < 34) {
        fy = fy - 34 >= 152 ? fy - 34 : fy + 34;
      }
    }
    fy = clamp(fy, 152, FIELD.height - FIELD.wall - 30);
    state.floaters.push({ x: fx, y: fy, text, color, size, life: 0.9, maxLife: 0.9 });
    if (state.floaters.length > 40) state.floaters.shift();
  }

  function addScore(points, x, y, label) {
    const gained = Math.round(points * state.multiplier);
    state.score += gained;
    if (x !== undefined) floater(x, y, label ?? `+${gained}`, '#ffe97a', gained >= 300 ? 22 : 16);
    return gained;
  }

  function bumpCombo(amount) {
    const before = state.multiplier;
    state.combo += amount;
    state.comboT = COMBO.window;
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perStep));
    // Crossing ×4, ×6 or ×8 is a moment: name it on screen so the chain feels earned.
    if (state.multiplier > before && (state.multiplier === 4 || state.multiplier === 6 || state.multiplier === 8)) {
      state.milestoneText = state.multiplier === 8 ? 'FULL BLOOM ×8' : `BLOOMING ×${state.multiplier}`;
      state.milestoneT = 1.15;
      state.milestonePending = true;
      ring(player.x, player.y, '#ffe97a', 86, 0.5);
    }
  }

  function dropPickup(x, y) {
    state.pickups.push({ kind: 'seed', x, y, vx: range(random, -40, 40), vy: range(random, -40, 40), life: PICKUPS.seed.life, t: random() * TAU });
    if (random() < PICKUPS.dropChance) {
      const kind = pick(random, POWERUP_KINDS);
      state.pickups.push({ kind, x: x + range(random, -16, 16), y: y + range(random, -16, 16), vx: 0, vy: 0, life: 11, t: random() * TAU });
    }
  }

  function killEnemy(enemy, index, events) {
    state.kills += 1;
    bumpCombo(1);
    addScore(enemy.score, enemy.x, enemy.y - enemy.radius);
    burst(enemy.x, enemy.y, enemy.color, enemy.kind === 'boss' ? 90 : enemy.radius > 24 ? 34 : 16, enemy.kind === 'boss' ? 380 : 240, 0.55, 3.4);
    burst(enemy.x, enemy.y, '#ffffff', 6, 150, 0.3, 2.2);
    ring(enemy.x, enemy.y, enemy.color, enemy.kind === 'boss' ? 190 : enemy.radius * 3.1);
    if (enemy.kind === 'boss') ring(enemy.x, enemy.y, '#ffffff', 260, 0.6);
    dropPickup(enemy.x, enemy.y);
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const mite = spawnEnemy('mite', { x: enemy.x + range(random, -14, 14), y: enemy.y + range(random, -14, 14) });
        mite.spawnT = 0.1;
        mite.vx = range(random, -160, 160);
        mite.vy = range(random, -160, 160);
      }
    }
    if (enemy.kind === 'boss') {
      state.bossRef = null;
      state.shake = Math.max(state.shake, 16);
      state.hitStop = Math.max(state.hitStop, 0.09);
      for (let i = 0; i < 5; i += 1) {
        state.pickups.push({ kind: 'seed', x: enemy.x + range(random, -60, 60), y: enemy.y + range(random, -60, 60), vx: range(random, -90, 90), vy: range(random, -90, 90), life: PICKUPS.seed.life, t: random() * TAU });
      }
      events.value |= EVENT_BIG_KILL;
    } else if (enemy.radius > 24) {
      events.value |= EVENT_BIG_KILL;
      state.shake = Math.max(state.shake, 5);
      state.hitStop = Math.max(state.hitStop, 0.04);
    } else {
      events.value |= EVENT_KILL;
    }
    state.enemies.splice(index, 1);
  }

  function fireBullet(angle) {
    state.bullets.push({
      x: player.x + Math.cos(angle) * 18, y: player.y + Math.sin(angle) * 18,
      vx: Math.cos(angle) * PLAYER.bulletSpeed + player.vx * 0.25,
      vy: Math.sin(angle) * PLAYER.bulletSpeed + player.vy * 0.25,
      life: 1.15, radius: PLAYER.bulletRadius,
    });
    state.shotsFired += 1;
  }

  function fireOrb(enemy, angle, speed) {
    state.orbs.push({
      x: enemy.x + Math.cos(angle) * (enemy.radius + 6), y: enemy.y + Math.sin(angle) * (enemy.radius + 6),
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 5.5, radius: 8, grazed: false, t: random() * TAU,
    });
  }

  function hurtPlayer(events) {
    if (player.invulnerable > 0 || player.dashT > 0 || player.dead) return;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = 1.2;
      burst(player.x, player.y, '#5dd6ff', 26, 300, 0.5, 3);
      floater(player.x, player.y - 30, 'SHIELD DOWN', '#5dd6ff', 18);
      state.shake = Math.max(state.shake, 7);
      events.value |= EVENT_HURT;
      return;
    }
    player.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.comboT = 0;
    state.hurtFlash = 1;
    state.shake = Math.max(state.shake, 13);
    burst(player.x, player.y, '#8ef7ff', 34, 340, 0.6, 3.4);
    // A fair death: nearby orbs vanish so the next life starts readable, not buried.
    // (In place: callers may be mid-iteration over this array.)
    for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
      if (dist2(state.orbs[i].x, state.orbs[i].y, player.x, player.y) <= 190 * 190) state.orbs.splice(i, 1);
    }
    events.value |= EVENT_HURT;
    if (player.lives <= 0) {
      player.dead = true;
      state.over = true;
      burst(player.x, player.y, '#ffffff', 70, 420, 0.9, 4);
      events.value |= EVENT_OVER | EVENT_BIG_KILL;
    } else {
      player.invulnerable = PLAYER.invulnerable;
      floater(player.x, player.y - 34, `${player.lives} ${player.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`, '#ff8fa8', 19);
    }
  }

  function applyPickup(pickup, events) {
    if (pickup.kind === 'seed') {
      state.seeds += 1;
      bumpCombo(0.34);
      addScore(PICKUPS.seed.score);
      burst(pickup.x, pickup.y, '#ffe97a', 5, 110, 0.3, 2.2);
      events.value |= EVENT_SEED;
      return;
    }
    events.value |= EVENT_POWERUP;
    burst(pickup.x, pickup.y, '#ffffff', 18, 220, 0.45, 3);
    if (pickup.kind === 'spread') { player.spreadT = PICKUPS.spread.seconds; floater(player.x, player.y - 32, 'TRIPLE BLOOM', '#5dffb0', 19); }
    if (pickup.kind === 'rapid') { player.rapidT = PICKUPS.rapid.seconds; floater(player.x, player.y - 32, 'RAPID PETALS', '#ffe45d', 19); }
    if (pickup.kind === 'shield') { player.shield = true; floater(player.x, player.y - 32, 'THORN SHIELD', '#5dd6ff', 19); }
    if (pickup.kind === 'magnet') { player.magnetT = PICKUPS.magnet.seconds; floater(player.x, player.y - 32, 'SEED MAGNET', '#c792ff', 19); }
    if (pickup.kind === 'life') {
      if (player.lives < PLAYER.maxLives) { player.lives += 1; floater(player.x, player.y - 32, 'EXTRA LIFE', '#ff8fa8', 20); }
      else addScore(500, player.x, player.y - 32, 'BLOOM +500');
    }
    if (pickup.kind === 'bomb') {
      events.value |= EVENT_BOMB;
      state.shake = Math.max(state.shake, 15);
      floater(player.x, player.y - 36, 'NOVA BOMB', '#ffffff', 24);
      // The blast fells every thorn but the Thornmother (she takes a heavy hit instead).
      // Two sweeps: mites burst from splitters killed by the first sweep die in the second.
      for (let sweep = 0; sweep < 2; sweep += 1) {
        const targets = state.enemies.filter((e) => e.kind !== 'boss');
        for (const e of targets) {
          const index = state.enemies.indexOf(e);
          if (index >= 0) killEnemy(e, index, events);
        }
      }
      if (state.bossRef) { state.bossRef.hp -= 30; state.bossRef.flash = 0.15; }
      state.orbs.length = 0;
      ring(player.x, player.y, '#ffffff', 340, 0.55);
      state.hitStop = Math.max(state.hitStop, 0.06);
    }
  }

  function stepPlayer(dt, input, events) {
    if (player.dead) return;
    player.angle = Math.atan2(input.aimY - player.y, input.aimX - player.x);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.dashCd = Math.max(0, player.dashCd - dt);
    player.spreadT = Math.max(0, player.spreadT - dt);
    player.rapidT = Math.max(0, player.rapidT - dt);
    player.magnetT = Math.max(0, player.magnetT - dt);
    player.muzzle = Math.max(0, player.muzzle - dt * 6);

    if (input.dash && player.dashCd <= 0 && player.dashT <= 0) {
      let dx = input.moveX;
      let dy = input.moveY;
      if (dx === 0 && dy === 0) { dx = Math.cos(player.angle); dy = Math.sin(player.angle); }
      const len = Math.hypot(dx, dy) || 1;
      player.dashX = dx / len;
      player.dashY = dy / len;
      player.dashT = PLAYER.dashTime;
      player.dashCd = PLAYER.dashCooldown;
      events.value |= EVENT_DASH;
    }

    if (player.dashT > 0) {
      player.dashT -= dt;
      player.vx = player.dashX * PLAYER.dashSpeed;
      player.vy = player.dashY * PLAYER.dashSpeed;
      state.trails.push({ x: player.x, y: player.y, angle: player.angle, life: 0.22, maxLife: 0.22 });
    } else {
      player.vx += input.moveX * PLAYER.accel * dt;
      player.vy += input.moveY * PLAYER.accel * dt;
      const damp = Math.pow(0.0018, dt);
      if (input.moveX === 0) player.vx *= damp;
      if (input.moveY === 0) player.vy *= damp;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > PLAYER.speed) {
        player.vx = (player.vx / speed) * PLAYER.speed;
        player.vy = (player.vy / speed) * PLAYER.speed;
      }
    }
    player.thrust = clamp(Math.hypot(player.vx, player.vy) / PLAYER.speed, 0, 1.4);
    player.x = clamp(player.x + player.vx * dt, FIELD.wall + player.radius, FIELD.width - FIELD.wall - player.radius);
    player.y = clamp(player.y + player.vy * dt, FIELD.wall + player.radius, FIELD.height - FIELD.wall - player.radius);

    player.fireCd -= dt;
    if (input.firing && player.fireCd <= 0) {
      const rate = player.rapidT > 0 ? PLAYER.rapidFireRate : PLAYER.fireRate;
      player.fireCd = 1 / rate;
      player.muzzle = 1;
      fireBullet(player.angle);
      if (player.spreadT > 0) {
        fireBullet(player.angle - 0.16);
        fireBullet(player.angle + 0.16);
      }
      events.value |= EVENT_SHOOT;
    }
  }

  function stepEnemy(enemy, dt, events) {
    enemy.age += dt;
    enemy.t += dt;
    enemy.flash = Math.max(0, enemy.flash - dt * 7);
    if (enemy.spawnT > 0) { enemy.spawnT -= dt; return; }
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const spec = ENEMIES[enemy.kind];
    const speedScale = 1 + Math.min(0.5, state.wave * 0.02);

    if (enemy.kind === 'drifter' || enemy.kind === 'mite') {
      const wobble = enemy.kind === 'mite' ? Math.sin(enemy.t * 9 + enemy.seed * TAU) * 0.35 : Math.sin(enemy.t * 2.2 + enemy.seed * TAU) * 0.12;
      enemy.vx = (ux - uy * wobble) * spec.speed * speedScale;
      enemy.vy = (uy + ux * wobble) * spec.speed * speedScale;
    } else if (enemy.kind === 'weaver') {
      const sway = Math.sin(enemy.t * 3.4 + enemy.seed * TAU) * 0.85;
      enemy.vx = (ux - uy * sway) * spec.speed * speedScale;
      enemy.vy = (uy + ux * sway) * spec.speed * speedScale;
    } else if (enemy.kind === 'splitter' || enemy.kind === 'bulwark') {
      enemy.vx = ux * spec.speed * speedScale;
      enemy.vy = uy * spec.speed * speedScale;
    } else if (enemy.kind === 'spitter') {
      const want = 300;
      const radial = d > want + 30 ? 1 : d < want - 30 ? -0.8 : 0;
      const orbit = Math.sin(enemy.seed * TAU) > 0 ? 1 : -1;
      enemy.vx = (ux * radial - uy * orbit * 0.55) * spec.speed * speedScale;
      enemy.vy = (uy * radial + ux * orbit * 0.55) * spec.speed * speedScale;
      enemy.fireT -= dt;
      if (enemy.fireT <= 0 && !player.dead) {
        enemy.fireT = range(random, 1.9, 2.7) * Math.max(0.6, 1 - state.wave * 0.015);
        fireOrb(enemy, Math.atan2(dy, dx), 235 + state.wave * 4);
        events.value |= EVENT_ORB;
      }
    } else if (enemy.kind === 'boss') {
      stepBoss(enemy, dt, events, ux, uy, d);
    }

    enemy.x = clamp(enemy.x + enemy.vx * dt, FIELD.wall + enemy.radius * 0.6, FIELD.width - FIELD.wall - enemy.radius * 0.6);
    enemy.y = clamp(enemy.y + enemy.vy * dt, FIELD.wall + enemy.radius * 0.6, FIELD.height - FIELD.wall - enemy.radius * 0.6);

    // Gentle separation so the swarm reads as individuals, not a single blob.
    for (const other of state.enemies) {
      if (other === enemy) continue;
      const sx = enemy.x - other.x;
      const sy = enemy.y - other.y;
      const min = enemy.radius + other.radius;
      const sd2 = sx * sx + sy * sy;
      if (sd2 > 0.01 && sd2 < min * min) {
        const sd = Math.sqrt(sd2);
        const push = ((min - sd) / sd) * 26 * dt;
        enemy.x += sx * push;
        enemy.y += sy * push;
      }
    }

    if (!player.dead && enemy.spawnT <= 0 && dist2(enemy.x, enemy.y, player.x, player.y) < (enemy.radius + player.radius - 3) ** 2) {
      hurtPlayer(events);
      if (enemy.kind !== 'boss' && enemy.kind !== 'bulwark') {
        enemy.hp = 0; // a thorn that lands its sting withers
      }
    }
  }

  function stepBoss(enemy, dt, events, ux, uy, d) {
    const spec = ENEMIES.boss;
    const enraged = enemy.hp < enemy.maxHp * 0.35;
    enemy.burstT -= dt;
    enemy.broodT -= dt;
    enemy.chargeT -= dt;
    if (enemy.chargeState === 1) { // telegraph: shudder in place, then lunge
      enemy.vx *= 0.8;
      enemy.vy *= 0.8;
      enemy.chargeT -= dt * 2;
      if (enemy.chargeT <= 0) {
        enemy.chargeState = 2;
        enemy.chargeT = 0.55;
        enemy.vx = enemy.chargeX * 520;
        enemy.vy = enemy.chargeY * 520;
      }
      return;
    }
    if (enemy.chargeState === 2) {
      enemy.chargeT -= dt;
      if (enemy.chargeT <= 0) { enemy.chargeState = 0; enemy.chargeT = enraged ? 6.5 : 9; }
      return;
    }
    enemy.vx = ux * spec.speed * (enraged ? 1.35 : 1);
    enemy.vy = uy * spec.speed * (enraged ? 1.35 : 1);
    if (enemy.burstT <= 0 && !player.dead) {
      enemy.burstT = enraged ? 1.9 : 2.6;
      const base = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      const count = enraged ? 16 : 12;
      for (let i = 0; i < count; i += 1) {
        fireOrb(enemy, base + (i / count) * TAU + enemy.t * 0.4, 168);
      }
      events.value |= EVENT_ORB;
    }
    if (enemy.broodT <= 0) {
      enemy.broodT = enraged ? 5 : 7;
      for (let i = 0; i < 3; i += 1) {
        const mite = spawnEnemy('mite', { x: enemy.x + range(random, -50, 50), y: enemy.y + range(random, -50, 50) });
        mite.spawnT = 0.3;
      }
    }
    if (enemy.chargeT <= 0 && d > 190 && !player.dead) {
      enemy.chargeState = 1;
      enemy.chargeT = 0.7;
      enemy.chargeX = ux;
      enemy.chargeY = uy;
    }
  }

  function step(dt, input, demo = false) {
    const events = { value: 0 };
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 30);
    state.hurtFlash = Math.max(0, state.hurtFlash - dt * 2.2);
    state.milestoneT = Math.max(0, state.milestoneT - dt);
    if (state.milestonePending) { state.milestonePending = false; events.value |= EVENT_MILESTONE; }
    if (state.over) {
      state.overT += dt;
      // Once the panel is up, the field's floating text has said its piece.
      if (state.overT > 0.55) state.floaters.length = 0;
    }
    // Hit-stop: a big kill briefly slows the fight while petals and rings keep flying,
    // so the impact lands without the simulation ever leaving its fixed step.
    let sdt = dt;
    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
      sdt = dt * 0.12;
    }

    if (state.comboT > 0) {
      state.comboT -= dt;
      if (state.comboT <= 0) { state.combo = 0; state.multiplier = 1; }
    }

    if (state.phase === PHASE_BANNER) {
      state.phaseT -= dt;
      if (state.phaseT <= 0) {
        state.phase = PHASE_FIGHT;
        events.value |= state.wave % WAVE.bossEvery === 0 ? EVENT_BOSS : EVENT_WAVE;
      }
    } else if (state.phase === PHASE_FIGHT) {
      if (state.spawnQueue.length > 0) {
        state.spawnT -= dt;
        if (state.spawnT <= 0) {
          state.spawnT = WAVE.spawnInterval * Math.max(0.45, 1 - state.wave * 0.02);
          spawnEnemy(state.spawnQueue.shift());
        }
      } else if (state.enemies.length === 0 && !state.over) {
        state.phase = PHASE_CLEAR;
        state.phaseT = WAVE.intermission;
        addScore(250 + state.wave * 50, FIELD.width / 2, FIELD.height / 2 - 60, `WAVE CLEAR +${Math.round((250 + state.wave * 50) * state.multiplier)}`);
        petalDrift();
        state.pickups.push({ kind: pick(random, ['spread', 'rapid', 'shield', 'magnet']), x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, life: 12, t: 0 });
      }
    } else if (state.phase === PHASE_CLEAR) {
      state.phaseT -= dt;
      if (state.phaseT <= 0) startWave(state.wave + 1);
    }

    stepPlayer(sdt, input, events);

    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      stepEnemy(enemy, sdt, events);
      if (enemy.hp <= 0 && state.enemies[i] === enemy) killEnemy(enemy, i, events);
    }

    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      b.life -= sdt;
      let spent = b.life <= 0 || b.x < FIELD.wall || b.x > FIELD.width - FIELD.wall || b.y < FIELD.wall || b.y > FIELD.height - FIELD.wall;
      if (!spent) {
        for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
          const e = state.enemies[j];
          if (e.spawnT > 0.25) continue;
          const rr = e.radius + b.radius;
          if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
            spent = true;
            state.shotsHit += 1;
            e.hp -= 1;
            e.flash = 1;
            e.x += b.vx * sdt * 0.6;
            e.y += b.vy * sdt * 0.6;
            burst(b.x, b.y, e.color, 3, 140, 0.2, 2);
            if (e.hp <= 0) killEnemy(e, j, events);
            else events.value |= EVENT_HIT_ENEMY;
            break;
          }
        }
      }
      if (spent) state.bullets.splice(i, 1);
    }

    let oi = state.orbs.length;
    while (oi > 0) {
      oi -= 1;
      if (oi >= state.orbs.length) oi = state.orbs.length - 1; // hurtPlayer may have cleared orbs
      if (oi < 0) break;
      const o = state.orbs[oi];
      o.t += sdt;
      o.x += o.vx * sdt;
      o.y += o.vy * sdt;
      o.life -= sdt;
      let spent = o.life <= 0 || o.x < FIELD.wall - 6 || o.x > FIELD.width - FIELD.wall + 6 || o.y < FIELD.wall - 6 || o.y > FIELD.height - FIELD.wall + 6;
      if (!spent && !player.dead) {
        const d2 = dist2(o.x, o.y, player.x, player.y);
        const hitR = o.radius + player.radius - 4;
        if (d2 < hitR * hitR) {
          spent = true;
          hurtPlayer(events);
        } else if (!o.grazed && d2 < COMBO.grazeRadius * COMBO.grazeRadius) {
          o.grazed = true;
          state.grazes += 1;
          bumpCombo(0.5);
          addScore(COMBO.grazePoints, player.x, player.y - 26, 'GRAZE');
          events.value |= EVENT_GRAZE;
        }
      }
      if (spent && state.orbs[oi] === o) state.orbs.splice(oi, 1);
    }

    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const p = state.pickups[i];
      p.t += sdt;
      p.life -= sdt;
      const d2 = dist2(p.x, p.y, player.x, player.y);
      const magnetR = player.magnetT > 0 ? PICKUPS.magnetRadius : p.kind === 'seed' ? 64 : 0;
      if (!player.dead && d2 < magnetR * magnetR && d2 > 1) {
        const d = Math.sqrt(d2);
        p.vx += ((player.x - p.x) / d) * PICKUPS.magnetSpeed * sdt * 3;
        p.vy += ((player.y - p.y) / d) * PICKUPS.magnetSpeed * sdt * 3;
      }
      p.vx *= Math.pow(0.02, sdt);
      p.vy *= Math.pow(0.02, sdt);
      p.x = clamp(p.x + p.vx * sdt, FIELD.wall + 10, FIELD.width - FIELD.wall - 10);
      p.y = clamp(p.y + p.vy * sdt, FIELD.wall + 10, FIELD.height - FIELD.wall - 10);
      if (!player.dead && d2 < (player.radius + 16) ** 2) {
        applyPickup(p, events);
        state.pickups.splice(i, 1);
      } else if (p.life <= 0) {
        state.pickups.splice(i, 1);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.01, dt);
      p.vy *= Math.pow(0.01, dt);
      if (p.petal) p.angle += p.spin * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.rings.length - 1; i >= 0; i -= 1) {
      const r = state.rings[i];
      r.life -= dt;
      const k = 1 - Math.max(0, r.life / r.maxLife);
      r.radius = 6 + (r.maxRadius - 6) * (1 - (1 - k) * (1 - k));
      if (r.life <= 0) state.rings.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 44 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    for (let i = state.trails.length - 1; i >= 0; i -= 1) {
      state.trails[i].life -= dt;
      if (state.trails[i].life <= 0) state.trails.splice(i, 1);
    }

    if (demo) {
      // The title-screen attract mode never ends: the ship is a ghost and the score stays put.
      player.lives = Math.max(player.lives, 3);
      player.dead = false;
      state.over = false;
      state.score = 0;
      state.combo = 0;
      state.multiplier = 1;
    }
    return events.value;
  }

  reset();
  /** Reset and rewind the random stream to the world's first moment: an exact replay. */
  function resetToStart() {
    if (startSnapshot !== null) random.restore(startSnapshot);
    reset();
  }
  return { state, reset, resetToStart, step, jumpToWave, startWave };
}
