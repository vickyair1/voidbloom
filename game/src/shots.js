// The screenshot scenes behind ?shot=title|play|boss|end. Each one plays the real rules forward
// from a fresh world in fixed steps, steered by an autopilot that dodges thorns and orbs, leads
// its target, dashes out of corners and sweeps up seeds — so every frame is what a real run
// looks like, and the same seed always gives the same frame. The end scene's pilot flies badly
// on purpose (no dodging, no dash) and is caught, as a hurried player is.

import { FIELD, PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 9;
const PLAY_SECONDS = 52;
const BOSS_SECONDS = 15;
const END_LIMIT_SECONDS = 420;

function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (e.spawnT > 0.2) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/** A skilled pilot: kites at mid range, strafes orbs, dashes when crowded, leads its shots. */
export function autopilot(state, skill = 1) {
  const p = state.player;
  const target = nearestEnemy(state);
  let moveX = 0;
  let moveY = 0;
  // Repulsion from every nearby thorn and orb, weighted by closeness.
  let threat = 0;
  for (const e of state.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const danger = (e.radius + 150) / d;
    if (danger > 0.6) {
      moveX += (dx / d) * danger * danger;
      moveY += (dy / d) * danger * danger;
      threat = Math.max(threat, danger);
    }
  }
  for (const o of state.orbs) {
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const d = Math.hypot(dx, dy) || 1;
    // Only orbs actually travelling toward the ship matter: the share of the orb's
    // velocity pointing from the orb to the ship.
    const closing = (o.vx * dx + o.vy * dy) / (d * (Math.hypot(o.vx, o.vy) || 1));
    if (d < 190 && closing > 0.3) {
      moveX += (-o.vy / 240) * (190 - d) / 48;
      moveY += (o.vx / 240) * (190 - d) / 48;
      threat = Math.max(threat, (190 - d) / 90);
      // An orb about to land: dash through it, as a good player does.
      if (d < 78) threat = Math.max(threat, 2.0);
    }
  }
  // Drift toward the richest pickup when the coast is clear enough.
  let lure = null;
  let lureD = Infinity;
  for (const pk of state.pickups) {
    const d = (pk.x - p.x) ** 2 + (pk.y - p.y) ** 2;
    const want = pk.kind === 'seed' ? d * 1.6 : d * 0.5;
    if (want < lureD) { lureD = want; lure = pk; }
  }
  if (lure && threat < 1.6) {
    moveX += (lure.x - p.x) / 260;
    moveY += (lure.y - p.y) / 260;
  }
  // Keep off the walls and hold a fighting range from the target.
  const wallPush = 130;
  if (p.x < FIELD.wall + wallPush) moveX += (FIELD.wall + wallPush - p.x) / 90;
  if (p.x > FIELD.width - FIELD.wall - wallPush) moveX -= (p.x - (FIELD.width - FIELD.wall - wallPush)) / 90;
  if (p.y < FIELD.wall + wallPush) moveY += (FIELD.wall + wallPush - p.y) / 90;
  if (p.y > FIELD.height - FIELD.wall - wallPush) moveY -= (p.y - (FIELD.height - FIELD.wall - wallPush)) / 90;
  if (target) {
    const d = Math.hypot(target.x - p.x, target.y - p.y);
    if (d > 340) {
      moveX += (target.x - p.x) / 420;
      moveY += (target.y - p.y) / 420;
    }
    // Orbit the target: a constant strafe keeps the fight moving across the whole garden
    // instead of camping one corner while thorns stream in from a single edge.
    const orbitDir = Math.sin(state.time * 0.35) > 0 ? 1 : -1;
    const tx = -(target.y - p.y) / (d || 1);
    const ty = (target.x - p.x) / (d || 1);
    moveX += tx * orbitDir * 0.55;
    moveY += ty * orbitDir * 0.55;
  }
  // A gentle pull toward mid-field: the bloom is defended from the centre, not a corner.
  moveX += (FIELD.width / 2 - p.x) / 1100;
  moveY += (FIELD.height / 2 - p.y) / 1100;
  const len = Math.hypot(moveX, moveY);
  if (len > 1) { moveX /= len; moveY /= len; }
  if (skill < 1) { moveX *= skill; moveY *= skill; }
  // Aim with lead: where the target will be when the bullet arrives.
  let aimX = p.x + Math.cos(p.angle) * 200;
  let aimY = p.y + Math.sin(p.angle) * 200;
  if (target) {
    const d = Math.hypot(target.x - p.x, target.y - p.y);
    const lead = d / PLAYER.bulletSpeed;
    aimX = target.x + target.vx * lead;
    aimY = target.y + target.vy * lead;
  }
  return {
    moveX, moveY, aimX, aimY,
    firing: Boolean(target),
    dash: skill >= 1 && threat > 1.7 && p.dashCd <= 0,
  };
}

/** A careless pilot for the end scene: charges the nearest thorn and never dodges. */
function carelessPilot(state) {
  const p = state.player;
  const target = nearestEnemy(state);
  if (!target) return { moveX: 0, moveY: 0, aimX: p.x, aimY: p.y - 100, firing: false, dash: false };
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  return { moveX: dx / d, moveY: dy / d, aimX: target.x, aimY: target.y, firing: true, dash: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score to
 * show. Unknown names fall back to the title scene.
 */
/**
 * Two-pass scene staging: pass one plays the scene and scores every frame for screenshot richness
 * (thorns and orbs on screen, combo burning, ship alive); pass two replays the same seed to the
 * richest frame. Deterministic, and the frame is still one a real run passes through.
 */
function richestFrame(world, seconds, scoreFrame, prepare) {
  if (prepare) prepare(world);
  let bestStep = 0;
  let bestScore = -1;
  let fallbackStep = 0;
  let fallbackScore = -1;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilot(world.state, 1), false);
    if (world.state.over) break;
    const s = scoreFrame(world.state);
    if (s > bestScore) { bestScore = s; bestStep = i; }
    // A safety net: if no frame passes the strict tests, the busiest frame still wins
    // over the empty opening banner.
    const st = world.state;
    const near = st.enemies.filter((e) => Math.hypot(e.x - st.player.x, e.y - st.player.y) < 440).length;
    // Even the fallback keeps the score block clean: no thorn or orb behind the digits.
    const scoreCrowded = st.enemies.some((e) => e.x > 440 && e.x < 840 && e.y < 190)
      || st.orbs.some((o) => o.x > 470 && o.x < 810 && o.y < 145)
      || st.bullets.some((b) => b.x > 460 && b.x < 820 && b.y < 150);
    const fb = st.enemies.length * 3 + near * 4 + st.bullets.length
      + st.orbs.length * 2 + st.multiplier * 2 + st.particles.length * 0.2 + st.rings.length * 5
      - (scoreCrowded ? 60 : 0);
    if (world.state.wave >= 2 && st.enemies.length >= 5 && fb > fallbackScore) { fallbackScore = fb; fallbackStep = i; }
  }
  if (bestScore < 0) bestStep = fallbackStep;
  world.resetToStart();
  if (prepare) prepare(world);
  for (let i = 0; i <= bestStep; i += 1) {
    world.step(STEP, autopilot(world.state, 1), false);
    if (world.state.over) break;
  }
}

export function stageShot(name, world) {
  world.resetToStart();
  const state = world.state;
  if (name === 'play') {
    // The cover frame: a mid-wave fight at full stretch — several thorn kinds spread
    // across the garden, orbs in flight, a burning combo, seeds on the field, and the
    // ship fighting from the middle of the arena, clear of the HUD band.
    richestFrame(world, PLAY_SECONDS, (s) => {
      if (s.wave < 3 || s.wave >= 5 || s.player.lives < 3) return -1;
      if (s.bullets.length < 8 || s.enemies.length < 8 || s.multiplier < 3) return -1;
      // The cover must catch the fight mid-burst: petal sparks or a kill ring in flight,
      // a power-up letter on the field, and seeds waiting to be harvested.
      if (s.particles.length < 14 && s.rings.length < 1) return -1;
      if (s.bullets.length < 6) return -1;
      if (!s.pickups.some((pk) => pk.kind !== 'seed')) return -1;
      if (s.pickups.filter((pk) => pk.kind === 'seed').length < 2) return -1;
      const p = s.player;
      if (p.x < 220 || p.x > FIELD.width - 220 || p.y < 210 || p.y > FIELD.height - 120) return -1;
      let central = 0;
      let lower = 0;
      let action = 0;
      let wallHuggers = 0;
      let spitters = 0;
      const quadrants = new Set();
      const kinds = new Set();
      for (const e of s.enemies) {
        if (e.y > 150 && e.y < FIELD.height - 60 && e.x > 60 && e.x < FIELD.width - 60) central += 1;
        if (e.y > FIELD.height / 2) lower += 1;
        // The cover reads when the fight surrounds the ship, not when thorns hug the walls.
        if (Math.hypot(e.x - p.x, e.y - p.y) < 440) action += 1;
        if (e.x < 95 || e.x > FIELD.width - 95 || e.y < 175 || e.y > FIELD.height - 70) wallHuggers += 1;
        if (e.x > 440 && e.x < 840 && e.y < 190) return -1; // nothing crowds score or combo bar
        if (e.kind === 'spitter') spitters += 1;
        quadrants.add(`${e.x < FIELD.width / 2 ? 0 : 1}${e.y < FIELD.height / 2 ? 0 : 1}`);
        kinds.add(e.kind);
      }
      if (s.orbs.length < 1 && spitters === 0) return -1;
      if (kinds.size < 4 || quadrants.size < 3) return -1;
      // The fight must fill the garden, not camp one corner: enemies in the lower half
      // too, and the ship fighting from the middle band of the arena.
      if (central < 6 || lower < 2) return -1;
      if (p.y < 230 || p.y > 540) return -1;
      if (action < 3 || wallHuggers > 2) return -1;
      for (const b of s.bullets) {
        if (b.x > 460 && b.x < 820 && b.y < 150) return -1; // no fire across the score digits
      }
      for (const o of s.orbs) {
        if (o.x > 470 && o.x < 810 && o.y < 145) return -1; // nor an orb behind them
      }
      const centrality = 1 - Math.min(1, Math.hypot(p.x - FIELD.width / 2, p.y - FIELD.height / 2) / 520);
      const powered = (p.spreadT > 0 ? 9 : 0) + (p.magnetT > 0 ? 5 : 0) + (p.shield ? 4 : 0);
      const dashing = s.trails.length > 2 ? 8 : 0;
      const milestone = s.milestoneT > 0 ? 10 : 0;
      return central * 7 + quadrants.size * 12 + kinds.size * 6 + centrality * 14
        + action * 11 - wallHuggers * 6
        + s.orbs.length * 5 + s.bullets.length * 1.2 + s.particles.length * 0.35
        + s.rings.length * 7 + powered + dashing + milestone
        + s.multiplier * 6 + Math.min(s.pickups.length, 10) * 1.5;
    });
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'boss') {
    // A strong run arrives at the Thornmother with a combo already burning.
    const prepare = (w) => {
      for (let i = 0; i < 30 / STEP; i += 1) {
        w.step(STEP, autopilot(w.state, 1), false);
        if (w.state.over) break;
      }
      w.jumpToWave(5);
    };
    richestFrame(world, BOSS_SECONDS, (s) => {
      if (!s.bossRef || s.player.lives < 2) return -1;
      const boss = s.bossRef;
      // The whole Thornmother in frame, clear of her own health bar, with an orb ring
      // in flight and the ship at a readable fighting distance.
      if (boss.x < 200 || boss.x > FIELD.width - 200 || boss.y < 275 || boss.y > FIELD.height - 150) return -1;
      if (s.orbs.length < 10 || s.bullets.length < 3) return -1;
      const gap = Math.hypot(s.player.x - boss.x, s.player.y - boss.y);
      if (gap < 180 || gap > 470) return -1;
      if (s.player.y < 200) return -1;
      const centrality = 1 - Math.min(1, Math.hypot(boss.x - FIELD.width / 2, boss.y - FIELD.height / 2) / 560);
      // Prefer the telegraph: the charge lane on the floor is the boss fight in one image.
      const telegraph = boss.chargeState === 1 ? 44 : 0;
      const escort = s.enemies.length >= 3 ? 8 : 0;
      return s.orbs.length * 2.5 + s.enemies.length * 2 + s.multiplier * 5
        + s.bullets.length * 1.5 + s.particles.length * 0.15 + centrality * 10
        + telegraph + escort + s.rings.length * 4;
    }, prepare);
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, carelessPilot(state), false);
      if (state.over) break;
    }
    // Let the final explosion settle for a breath before the panel is judged, so the
    // frame behind the panel is a quiet garden, not a half-finished burst.
    for (let i = 0; i < 1.4 / STEP; i += 1) world.step(STEP, carelessPilot(state), false);
    return { screen: SCREEN_OVER, best: state.score };
  }
  // Title: run the attract demo until the garden behind the wordmark is clean — no ship,
  // thorn or floating score crossing the letters — then hold that frame.
  const titleClear = (s) => {
    const inWordmark = (x, y) => x > 310 && x < 970 && y > 85 && y < 245;
    if (inWordmark(s.player.x, s.player.y)) return false;
    if (s.enemies.some((e) => inWordmark(e.x, e.y))) return false;
    if (s.floaters.some((f) => inWordmark(f.x, f.y))) return false;
    return s.enemies.length >= 2;
  };
  for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
    world.step(STEP, autopilot(state, 1), true);
    if (i > 4 / STEP && titleClear(state)) break;
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
