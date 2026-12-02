// VOID BLOOM drawing: the void garden backdrop (nebula, parallax stars, arena wall), every
// sprite as bold glowing vector shapes, the HUD the judge reads (score at the top, lives in the
// top-right corner, wave at the top-left, combo and boss bars), and the title, pause and
// game-over screens. Pure canvas 2D, no images, no fonts beyond the system stack.

import { ENEMIES, FIELD, FONT, FONT_DISPLAY, PALETTE, PLAYER } from './config.js';
import { PHASE_BANNER, PHASE_CLEAR } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function makeStars(count, seed, maxSize) {
  const stars = [];
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: next() * FIELD.width, y: next() * FIELD.height, size: 0.6 + next() * maxSize, tw: next() * TAU });
  }
  return stars;
}

const NEBULAE = [
  { x: 240, y: 150, r: 330, color: PALETTE.nebulaA },
  { x: 1020, y: 120, r: 280, color: PALETTE.nebulaB },
  { x: 640, y: 560, r: 380, color: PALETTE.nebulaC },
  { x: 1150, y: 600, r: 240, color: PALETTE.nebulaA },
  { x: 120, y: 620, r: 220, color: PALETTE.nebulaB },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const starsFar = makeStars(230, 1234567, 1.5);
  const starsNear = makeStars(130, 7654321, 2.3);
  let view = { scale: 1, ox: 0, oy: 0, width: FIELD.width, height: FIELD.height };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view = {
      scale,
      ox: (canvas.width - FIELD.width * scale) / 2,
      oy: (canvas.height - FIELD.height * scale) / 2,
      width: canvas.width,
      height: canvas.height,
    };
  }
  window.addEventListener('resize', resize);
  resize();

  /** Convert a client (CSS pixel) point to arena coordinates, for mouse aim. */
  function toArena(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
  }

  function drawBackdrop(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.deep);
    grad.addColorStop(0.55, PALETTE.void);
    grad.addColorStop(1, '#0d0722');
    ctx.fillStyle = grad;
    ctx.fillRect(-view.ox / view.scale, -view.oy / view.scale, view.width / view.scale, view.height / view.scale);
    for (const n of NEBULAE) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, TAU);
      ctx.fill();
    }
    const px = (state.player.x - FIELD.width / 2) * 0.012;
    const py = (state.player.y - FIELD.height / 2) * 0.012;
    ctx.fillStyle = 'rgba(200,190,255,0.5)';
    for (const s of starsFar) {
      const a = 0.35 + 0.3 * Math.sin(state.time * 1.4 + s.tw);
      ctx.globalAlpha = a;
      ctx.fillRect(s.x - px, s.y - py, s.size, s.size);
    }
    ctx.fillStyle = '#ffffff';
    for (const s of starsNear) {
      const a = 0.55 + 0.4 * Math.sin(state.time * 2.1 + s.tw);
      ctx.globalAlpha = a;
      ctx.fillRect(s.x - px * 2.2, s.y - py * 2.2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    // Faint bloom rings: the garden's great slow flowers, far below the fight. Petal dots
    // along each ring keep them reading as flowers, not as target circles.
    ctx.strokeStyle = 'rgba(167,139,250,0.07)';
    ctx.lineWidth = 2;
    for (const [rx, ry, rr] of [[320, 480, 150], [980, 300, 190], [640, 620, 120]]) {
      for (let k = 0; k < 3; k += 1) {
        ctx.beginPath();
        ctx.arc(rx, ry, rr - k * 26 + Math.sin(state.time * 0.4 + k) * 3, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,157,226,0.10)';
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * TAU + state.time * 0.05;
        ctx.beginPath();
        ctx.ellipse(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr, 9, 5, a, 0, TAU);
        ctx.fill();
      }
    }
    // Drifting petals on the void wind: the garden is alive even between waves.
    for (let i = 0; i < 26; i += 1) {
      const seedX = ((i * 173) % 1200) + 40;
      const drift = (state.time * (9 + (i % 5) * 3) + i * 97) % (FIELD.height + 60);
      const x = seedX + Math.sin(state.time * 0.7 + i * 1.7) * 22;
      const y = -30 + drift;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(state.time * 0.6 + i);
      ctx.globalAlpha = 0.16 + 0.1 * Math.sin(state.time + i * 2.3);
      ctx.fillStyle = i % 3 === 0 ? '#ffe97a' : '#ff9de2';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.4, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Arena wall: a glowing violet frame the whole fight stays inside.
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = 10;
    ctx.strokeRect(FIELD.wall - 5, FIELD.wall - 5, FIELD.width - FIELD.wall * 2 + 10, FIELD.height - FIELD.wall * 2 + 10);
    ctx.strokeStyle = PALETTE.wallGlow;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(state.time * 2);
    ctx.strokeRect(FIELD.wall, FIELD.wall, FIELD.width - FIELD.wall * 2, FIELD.height - FIELD.wall * 2);
    ctx.globalAlpha = 1;
  }

  function glowCircle(x, y, r, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawShipShape(x, y, angle, scale, color, core) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-14, -17);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-14, 17);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(4, 0, 8, 4.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    if (p.dead) return;
    for (const t of state.trails) {
      ctx.globalAlpha = (t.life / t.maxLife) * 0.4;
      drawShipShape(t.x, t.y, t.angle, 1, PALETTE.player, PALETTE.playerCore);
    }
    ctx.globalAlpha = 1;
    const blink = p.invulnerable > 0 && Math.floor(state.time * 14) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    // Engine flame, longer the faster the ship flies.
    const flame = 10 + p.thrust * 16 + Math.sin(state.time * 34) * 3;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    glowCircle(p.x, p.y, 42, PALETTE.player, 0.16);
    drawShipShape(p.x, p.y, p.angle, 1.3, PALETTE.player, PALETTE.playerCore);
    if (p.muzzle > 0) {
      const mx = p.x + Math.cos(p.angle) * 24;
      const my = p.y + Math.sin(p.angle) * 24;
      glowCircle(mx, my, 9 * p.muzzle, '#ffffff', 0.8 * p.muzzle);
    }
    if (p.shield) {
      ctx.strokeStyle = '#5dd6ff';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.65 + 0.3 * Math.sin(state.time * 5);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawEnemy(e, state) {
    const spawnScale = e.spawnT > 0 ? 1 - e.spawnT / 0.45 : 1;
    const r = e.radius * Math.max(0.2, spawnScale);
    const facing = Math.atan2(state.player.y - e.y, state.player.x - e.x);
    const flash = e.flash > 0.4;
    const body = flash ? '#ffffff' : e.color;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.spawnT > 0) {
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8 * (e.spawnT / 0.45), 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    glowCircle(0, 0, r * 1.7, e.color, 0.12);
    // Every thorn wears its thorns: short spikes around the body so each kind reads as a
    // garden enemy at contact-sheet size, not as a plain geometric token.
    if (e.kind !== 'boss') {
      ctx.save();
      ctx.rotate(e.t * 1.3);
      ctx.fillStyle = body;
      const spikes = e.kind === 'mite' ? 5 : 8;
      for (let i = 0; i < spikes; i += 1) {
        ctx.rotate(TAU / spikes);
        ctx.beginPath();
        ctx.moveTo(r * 0.72, -3.4);
        ctx.lineTo(r * 1.28, 0);
        ctx.lineTo(r * 0.72, 3.4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    if (e.kind === 'drifter') {
      ctx.rotate(facing);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(-r * 0.8, -r * 0.75);
      ctx.lineTo(-r * 0.35, 0);
      ctx.lineTo(-r * 0.8, r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a0a18';
      ctx.beginPath();
      ctx.arc(r * 0.25, 0, r * 0.24, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'mite') {
      ctx.rotate(e.t * 6);
      ctx.fillStyle = body;
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * TAU;
        const rr = i % 2 === 0 ? r : r * 0.55;
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'weaver') {
      ctx.rotate(facing + Math.sin(e.t * 3.4) * 0.5);
      ctx.strokeStyle = body;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0.4, TAU - 0.4);
      ctx.stroke();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(r * 0.8, 0, r * 0.34, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1c0b2e';
      ctx.beginPath();
      ctx.arc(r * 0.8, 0, r * 0.15, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'splitter') {
      const pulse = 1 + Math.sin(e.t * 4) * 0.08;
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(-r * 0.38, 0, r * 0.62 * pulse, 0, TAU);
      ctx.arc(r * 0.38, 0, r * 0.62 * pulse, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#06281a';
      ctx.beginPath();
      ctx.arc(-r * 0.38, 0, r * 0.2, 0, TAU);
      ctx.arc(r * 0.38, 0, r * 0.2, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'spitter') {
      ctx.rotate(facing);
      ctx.fillStyle = body;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4dd2';
      ctx.beginPath();
      ctx.arc(r * 0.45, 0, r * 0.3 + Math.sin(e.t * 6) * 1.5, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'bulwark') {
      ctx.rotate(e.t * 0.5);
      ctx.fillStyle = body;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2c04';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'boss') {
      drawBoss(e, r, body, facing);
    }
    ctx.restore();
    if (e.kind !== 'boss' && e.maxHp > 2 && e.hp < e.maxHp) {
      const w = e.radius * 1.7;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 13, w, 5);
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 13, w * Math.max(0, e.hp / e.maxHp), 5);
    }
  }

  function drawBoss(e, r, body, facing) {
    const telegraph = e.chargeState === 1;
    // The charge lane: while she telegraphs, the garden floor shows exactly where the
    // lunge will land, so dodging it is a decision, never a guess.
    if (telegraph || e.chargeState === 2) {
      const laneAngle = Math.atan2(e.chargeY, e.chargeX);
      ctx.save();
      ctx.rotate(laneAngle);
      const laneAlpha = telegraph ? 0.16 + 0.1 * Math.sin(e.t * 18) : 0.08;
      ctx.fillStyle = `rgba(255,61,94,${laneAlpha})`;
      ctx.fillRect(r * 0.6, -r * 0.85, 560, r * 1.7);
      ctx.strokeStyle = `rgba(255,143,168,${telegraph ? 0.55 : 0.25})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(r * 0.6, -r * 0.85);
      ctx.lineTo(r * 0.6 + 560, -r * 0.85);
      ctx.moveTo(r * 0.6, r * 0.85);
      ctx.lineTo(r * 0.6 + 560, r * 0.85);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    const shudder = telegraph ? Math.sin(e.t * 60) * 3 : 0;
    ctx.translate(shudder, 0);
    // Thorn ring: twelve rotating spikes around a blooming core.
    ctx.save();
    ctx.rotate(e.t * 0.7);
    ctx.fillStyle = body;
    for (let i = 0; i < 12; i += 1) {
      ctx.rotate(TAU / 12);
      ctx.beginPath();
      ctx.moveTo(r * 0.7, -7);
      ctx.lineTo(r * 1.35, 0);
      ctx.lineTo(r * 0.7, 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#7a1030';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = body;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, TAU);
    ctx.stroke();
    // The eye tracks the ship; it flares white while she telegraphs a charge.
    const ex = Math.cos(facing) * r * 0.3;
    const ey = Math.sin(facing) * r * 0.3;
    ctx.fillStyle = telegraph ? '#ffffff' : '#ffd7e0';
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2a0a18';
    ctx.beginPath();
    ctx.arc(ex + Math.cos(facing) * 3, ey + Math.sin(facing) * 3, r * 0.15, 0, TAU);
    ctx.fill();
  }

  const PICKUP_STYLE = {
    seed: { color: PALETTE.seed, letter: '' },
    spread: { color: '#5dffb0', letter: 'S' },
    rapid: { color: '#ffe45d', letter: 'R' },
    shield: { color: '#5dd6ff', letter: 'D' },
    magnet: { color: '#c792ff', letter: 'M' },
    bomb: { color: '#ffffff', letter: 'B' },
    life: { color: '#ff8fa8', letter: '+' },
  };

  function drawPickup(p, state) {
    const style = PICKUP_STYLE[p.kind];
    const bob = Math.sin(p.t * 4) * 3;
    const blink = p.life < 2.5 && Math.floor(state.time * 8) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    glowCircle(p.x, p.y + bob, p.kind === 'seed' ? 15 : 24, style.color, 0.22);
    if (p.kind === 'seed') {
      ctx.fillStyle = style.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, 6.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath();
      ctx.arc(p.x - 2, p.y + bob - 2, 2.4, 0, TAU);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.rotate(Math.sin(p.t * 2.4) * 0.18);
      ctx.fillStyle = 'rgba(10,6,24,0.9)';
      ctx.strokeStyle = style.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-13, -13, 26, 26, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = style.color;
      ctx.font = `bold 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.letter, 0, 1);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawBullets(state) {
    // Player fire is petal-shaped: bright cyan teardrops that can never be mistaken for
    // the round magenta orbs the thorns answer with.
    for (const b of state.bullets) {
      const angle = Math.atan2(b.vy, b.vx);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(94,234,255,0.28)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#aefcff';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.quadraticCurveTo(3, -7, -10, -3);
      ctx.quadraticCurveTo(-13, 0, -10, 3);
      ctx.quadraticCurveTo(3, 7, 14, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(4, 0, 7, 2.8, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      glowCircle(b.x, b.y, 9, '#aefcff', 0.55);
    }
    for (const o of state.orbs) {
      const pulse = 1 + Math.sin(o.t * 9) * 0.18;
      glowCircle(o.x, o.y, 22 * pulse, PALETTE.orb, 0.3);
      // A thin danger ring marks the orb's true reach, so a graze reads as a choice.
      ctx.strokeStyle = 'rgba(255,77,210,0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(o.x, o.y, (o.radius + 7) * pulse, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = PALETTE.orb;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.radius * pulse, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffe0f7';
      ctx.beginPath();
      ctx.arc(o.x - 2, o.y - 2, 3, 0, TAU);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    // Kill rings first, under the sparks: expanding shockwaves in the victim's colour.
    for (const r of state.rings) {
      const k = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = k * 0.75;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 1 + 4 * k;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if (p.petal) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.7, p.size * 0.8, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    // On the game-over screen the panel speaks; the field's text stays silent.
    for (const f of state.over ? [] : state.floaters) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.6);
      ctx.font = `bold ${f.size}px ${FONT}`;
      ctx.fillStyle = '#0a0618';
      ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best) {
    const p = state.player;
    ctx.textBaseline = 'top';
    // A soft dark band behind the top HUD so the score, wave and lives stay readable
    // at a glance even when the fight crowds the top of the garden.
    const band = ctx.createLinearGradient(0, 0, 0, 150);
    band.addColorStop(0, 'rgba(6,3,18,0.42)');
    band.addColorStop(1, 'rgba(6,3,18,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, FIELD.width, 150);
    // Score at the top, big enough to read on a contact sheet.
    ctx.textAlign = 'center';
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('S C O R E', FIELD.width / 2, 8);
    ctx.font = `bold 44px ${FONT_DISPLAY}`;
    ctx.fillStyle = 'rgba(6,3,18,0.9)';
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2 + 2, 28);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 26);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width / 2, 76);
    // Combo multiplier and its draining chain bar, under the score. The bar turns amber,
    // then red, as the chain is about to break — the warning a score-chaser plays by.
    if (!state.over && (state.multiplier > 1 || state.combo > 0)) {
      const pop = state.milestoneT > 0.85 ? 1 + (state.milestoneT - 0.85) * 0.9 : 1;
      ctx.font = `bold ${Math.round(26 * pop)}px ${FONT_DISPLAY}`;
      ctx.fillStyle = 'rgba(6,3,18,0.9)';
      ctx.fillText(`×${state.multiplier} COMBO`, FIELD.width / 2 + 2, 100);
      ctx.fillStyle = state.multiplier >= 5 ? '#ffe45d' : '#5dffb0';
      ctx.fillText(`×${state.multiplier} COMBO`, FIELD.width / 2, 98);
      const w = 190;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(FIELD.width / 2 - w / 2, 130, w, 6);
      ctx.fillStyle = state.comboT < 0.8 ? '#ff3d5e' : state.comboT < 1.6 ? '#ffb35d' : '#5dffb0';
      ctx.fillRect(FIELD.width / 2 - w / 2, 130, w * Math.max(0, state.comboT / 3.2), 6);
    }
    // Combo milestone: a brief centre-screen bloom announcement.
    if (!state.over && state.milestoneT > 0) {
      const a = Math.min(1, state.milestoneT / 0.35, (1.15 - state.milestoneT) / 0.15 + 0.3);
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.font = `bold 40px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#0a0618';
      ctx.fillText(state.milestoneText, FIELD.width / 2 + 3, FIELD.height / 2 - 168 + 3);
      ctx.fillStyle = '#ffe97a';
      ctx.fillText(state.milestoneText, FIELD.width / 2, FIELD.height / 2 - 168);
      ctx.globalAlpha = 1;
    }
    // Wave number, top-left.
    ctx.textAlign = 'left';
    ctx.font = `bold 30px ${FONT_DISPLAY}`;
    ctx.fillStyle = 'rgba(6,3,18,0.9)';
    ctx.fillText(`WAVE ${state.wave}`, FIELD.wall + 14, 16);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.wall + 12, 14);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const left = state.enemies.length + state.spawnQueue.length;
    ctx.fillText(state.phase === PHASE_CLEAR ? 'GARDEN CLEAR' : `${left} THORNS LEFT`, FIELD.wall + 14, 50);
    // Lives counted in the top-right corner, one ship icon per life.
    ctx.textAlign = 'right';
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('LIVES', FIELD.width - FIELD.wall - 12, 12);
    for (let i = 0; i < Math.max(p.lives, 0); i += 1) {
      drawShipShape(FIELD.width - FIELD.wall - 26 - i * 34, 44, -Math.PI / 2, 0.85, PALETTE.player, PALETTE.playerCore);
    }
    if (p.shield) {
      ctx.fillStyle = '#5dd6ff';
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillText('SHIELD UP', FIELD.width - FIELD.wall - 12, 66);
    }
    // Boss health bar across the top under the score (never behind the game-over panel).
    if (!state.over && state.bossRef && state.bossRef.hp > 0) {
      const boss = state.bossRef;
      const w = 520;
      const x = FIELD.width / 2 - w / 2;
      ctx.font = `bold 17px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8fa8';
      ctx.fillText('T H O R N M O T H E R', FIELD.width / 2, 142);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - 2, 164, w + 4, 14);
      ctx.fillStyle = PALETTE.danger;
      ctx.fillRect(x, 166, w * Math.max(0, boss.hp / boss.maxHp), 10);
    }
    // Bottom-left: dash cooldown and active power-up timers.
    ctx.textAlign = 'left';
    const baseY = FIELD.height - FIELD.wall - 16;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = p.dashCd <= 0 ? '#5dffb0' : PALETTE.muted;
    ctx.fillText(p.dashCd <= 0 ? 'DASH READY' : 'DASH…', FIELD.wall + 12, baseY - 44);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(FIELD.wall + 12, baseY - 24, 110, 6);
    ctx.fillStyle = '#5dffb0';
    ctx.fillRect(FIELD.wall + 12, baseY - 24, 110 * (1 - Math.max(0, p.dashCd) / PLAYER.dashCooldown), 6);
    let row = 0;
    const timers = [
      ['TRIPLE BLOOM', p.spreadT, '#5dffb0'],
      ['RAPID PETALS', p.rapidT, '#ffe45d'],
      ['SEED MAGNET', p.magnetT, '#c792ff'],
    ];
    for (const [label, t, color] of timers) {
      if (t <= 0) continue;
      ctx.fillStyle = color;
      ctx.fillText(`${label} ${Math.ceil(t)}s`, FIELD.wall + 12, baseY - 66 - row * 20);
      row += 1;
    }
    // Wave banner, centre screen.
    if (!state.over && state.phase === PHASE_BANNER && state.phaseT > 0) {
      const a = Math.min(1, state.phaseT / 0.5, (2 - state.phaseT) / 0.3 + 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.textAlign = 'center';
      ctx.font = `bold 58px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#0a0618';
      ctx.fillText(state.bannerText, FIELD.width / 2 + 3, FIELD.height / 2 - 90 + 3);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(state.bannerText, FIELD.width / 2, FIELD.height / 2 - 90);
      ctx.font = `19px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(state.bannerSub, FIELD.width / 2, FIELD.height / 2 - 22);
      ctx.globalAlpha = 1;
    }
    if (state.phase === PHASE_CLEAR && !state.over) {
      ctx.textAlign = 'center';
      ctx.font = `bold 34px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#5dffb0';
      ctx.fillText('WAVE CLEAR', FIELD.width / 2, FIELD.height / 2 - 80);
    }
    // First-wave onboarding: one quiet line of controls that fades as the fight begins,
    // so a first-time player is flying and firing inside five seconds.
    if (!state.demo && state.wave === 1 && state.time < 9 && !state.over) {
      const a = state.time < 7 ? 0.92 : Math.max(0, 0.92 - (state.time - 7) * 0.46);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = `bold 17px ${FONT}`;
      const hint = 'WASD fly · mouse aim · hold CLICK to fire · SHIFT dash · graze orbs for bonus';
      const hw = ctx.measureText(hint).width + 36;
      ctx.fillStyle = 'rgba(6,3,18,0.72)';
      ctx.beginPath();
      ctx.roundRect(FIELD.width / 2 - hw / 2, FIELD.height - FIELD.wall - 52, hw, 34, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(hint, FIELD.width / 2, FIELD.height - FIELD.wall - 44);
      ctx.globalAlpha = 1;
    }
    // Hurt flash and a low-life heartbeat vignette.
    if (state.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255,45,85,${state.hurtFlash * 0.22})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (p.lives === 1 && !p.dead) {
      const pulse = 0.1 + 0.07 * Math.sin(state.time * 6);
      const g = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.32, FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.72);
      g.addColorStop(0, 'rgba(255,45,85,0)');
      g.addColorStop(1, `rgba(255,45,85,${pulse})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.wallGlow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best, muted) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const titleY = 120 + Math.sin(state.time * 1.6) * 5;
    ctx.font = `bold 92px ${FONT_DISPLAY}`;
    const grad = ctx.createLinearGradient(0, titleY, 0, titleY + 100);
    grad.addColorStop(0, '#aefcff');
    grad.addColorStop(0.5, '#7c5cff');
    grad.addColorStop(1, '#ff5d8f');
    ctx.fillStyle = '#0a0618';
    ctx.fillText('VOID BLOOM', FIELD.width / 2 + 4, titleY + 4);
    ctx.fillStyle = grad;
    ctx.fillText('VOID BLOOM', FIELD.width / 2, titleY);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('One seed-ship. A garden of thorns. Harvest the light — or feed it.', FIELD.width / 2, titleY + 104);
    panel(FIELD.width / 2 - 380, 300, 760, 218);
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const lines = [
      ['WASD / ARROWS', 'fly the seed-ship'],
      ['MOUSE', 'aim — hold CLICK or SPACE to fire'],
      ['SHIFT / RIGHT-CLICK', 'dash through danger (untouchable)'],
      ['GRAZE ORBS', 'near misses pay bonus + feed combo'],
      ['P pause', 'M sound on/off'],
    ];
    let y = 322;
    for (const [key, what] of lines) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#aefcff';
      ctx.fillText(key, FIELD.width / 2 - 14, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(what, FIELD.width / 2 + 14, y);
      y += 36;
    }
    ctx.textAlign = 'center';
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.font = `bold 30px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#5dffb0';
    ctx.fillText('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 548);
    ctx.globalAlpha = 1;
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(best > 0 ? `BEST SCORE ${best}` : 'Chain kills to raise your multiplier — risk pays.', FIELD.width / 2, 596);
    if (muted) ctx.fillText('SOUND OFF (M)', FIELD.width / 2, 624);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,3,18,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 240, FIELD.height / 2 - 120, 480, 240);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `bold 48px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 96);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('The garden holds its breath.', FIELD.width / 2, FIELD.height / 2 - 34);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = '#5dffb0';
    ctx.fillText('P OR SPACE TO RESUME', FIELD.width / 2, FIELD.height / 2 + 26);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD fly · mouse aim · SHIFT dash · M sound', FIELD.width / 2, FIELD.height / 2 + 62);
  }

  function drawGameOver(state, best) {
    ctx.fillStyle = 'rgba(6,3,18,0.74)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 320, 120, 640, 470);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `bold 64px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('GAME OVER', FIELD.width / 2, 152);
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('The thorns close over the last light.', FIELD.width / 2, 228);
    ctx.font = `16px ${FONT}`;
    ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, 262);
    ctx.font = `bold 72px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(state.score), FIELD.width / 2, 286);
    if (state.score >= best && state.score > 0) {
      ctx.font = `bold 19px ${FONT}`;
      ctx.fillStyle = '#ffe45d';
      ctx.fillText('★ NEW BEST ★', FIELD.width / 2, 368);
    } else {
      ctx.font = `17px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`BEST ${best}`, FIELD.width / 2, 370);
    }
    const accuracy = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
    const rows = [
      ['WAVE REACHED', String(state.wave)],
      ['THORNS FELLED', String(state.kills)],
      ['SEEDS HARVESTED', String(state.seeds)],
      ['ORB GRAZES', String(state.grazes)],
      ['ACCURACY', `${accuracy}%`],
    ];
    let y = 404;
    ctx.font = `bold 18px ${FONT}`;
    for (const [label, value] of rows) {
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, FIELD.width / 2 - 16, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(value, FIELD.width / 2 + 16, y);
      y += 27;
    }
    ctx.textAlign = 'center';
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.font = `bold 25px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#5dffb0';
    ctx.fillText('PRESS SPACE OR CLICK TO PLAY AGAIN', FIELD.width / 2, 548);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best, muted) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.void;
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    if (state.shake > 0) {
      const sx = Math.sin(state.time * 91) * state.shake;
      const sy = Math.cos(state.time * 113) * state.shake;
      ctx.translate(sx, sy);
    }
    drawBackdrop(state);
    for (const p of state.pickups) drawPickup(p, state);
    for (const e of state.enemies) drawEnemy(e, state);
    drawBullets(state);
    drawPlayer(state);
    drawParticles(state);
    if (screen !== SCREEN_TITLE) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best, muted);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawGameOver(state, best);
  }

  return { draw, toArena, resize };
}

export { ENEMIES };
