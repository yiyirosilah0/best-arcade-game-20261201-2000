// Everything the player sees: the starfield, the ships and rocks, the HUD and the screens.
// Drawing is a pure function of `state` and `screen` (plus `time` inside the state), so the
// same state always paints the same frame — screenshots stage identically every run.

import { COMBO, FIELD, FONT, PALETTE, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

/** A deterministic wobble in [0, 1) from two integers: rock outlines and flame flicker. */
function pseudo(a, b) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth * dpr;
    const h = canvas.clientHeight * dpr;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (w - FIELD.width * scale) / 2, (h - FIELD.height * scale) / 2);
  }

  function drawBackground(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.backdropTop);
    grad.addColorStop(1, PALETTE.backdropBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const neb of state.nebulae) {
      const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      g.addColorStop(0, neb.colour + Math.round(neb.alpha * 255).toString(16).padStart(2, '0'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
    }
    for (const star of state.stars) {
      const y = (star.y + state.time * 14 * star.depth) % FIELD.height;
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * star.speed + star.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(star.x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShipIcon(x, y, size, colour) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 32, size / 32);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 10);
    ctx.lineTo(4, 6);
    ctx.lineTo(0, 12);
    ctx.lineTo(-4, 6);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    if (p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return;
    const flame = 10 + pseudo(Math.floor(state.time * 24), 7) * 14;
    ctx.save();
    ctx.translate(p.x, p.y);
    // Engine flame.
    const fg = ctx.createLinearGradient(0, 12, 0, 12 + flame + 10);
    fg.addColorStop(0, '#ffe45e');
    fg.addColorStop(0.5, '#ff9f1c');
    fg.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame + 10);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
    // Hull.
    ctx.shadowColor = PALETTE.playerGlow;
    ctx.shadowBlur = 16;
    const hull = ctx.createLinearGradient(0, -16, 0, 12);
    hull.addColorStop(0, '#bdf6ff');
    hull.addColorStop(0.5, PALETTE.player);
    hull.addColorStop(1, '#0e7ea6');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(7, -4);
    ctx.lineTo(15, 10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 12);
    ctx.lineTo(-7, 8);
    ctx.lineTo(-15, 10);
    ctx.lineTo(-7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // Cockpit.
    ctx.fillStyle = '#0b2b4a';
    ctx.beginPath();
    ctx.ellipse(0, -6, 4, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath();
    ctx.ellipse(0, -8, 2, 3.5, 0, 0, TAU);
    ctx.fill();
    // Shield ring.
    if (p.shield) {
      ctx.strokeStyle = PALETTE.shield;
      ctx.globalAlpha = 0.65 + 0.3 * Math.sin(state.time * 5);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawRock(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.rot);
    ctx.shadowColor = '#7a5230';
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      const r = enemy.radius * (0.72 + pseudo(i, enemy.seed) * 0.42);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.arc(-enemy.radius * 0.25, -enemy.radius * 0.2, enemy.radius * 0.22, 0, TAU);
    ctx.arc(enemy.radius * 0.3, enemy.radius * 0.25, enemy.radius * 0.16, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSpinner(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.rot);
    ctx.shadowColor = PALETTE.spinner;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.spinner;
    const r = enemy.radius;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(r * 0.32, 0);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.32, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawComet(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    const tx = -enemy.vx * 0.09;
    const ty = -enemy.vy * 0.09;
    const trail = ctx.createLinearGradient(0, 0, tx, ty);
    trail.addColorStop(0, 'rgba(255,159,28,0.7)');
    trail.addColorStop(1, 'rgba(255,159,28,0)');
    ctx.strokeStyle = trail;
    ctx.lineWidth = enemy.radius * 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.shadowColor = PALETTE.comet;
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.62, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(-enemy.radius * 0.18, -enemy.radius * 0.18, enemy.radius * 0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawMine(enemy) {
    const pulse = 1 + 0.12 * Math.sin(enemy.phase * 4);
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.scale(pulse, pulse);
    ctx.rotate(enemy.rot * 0.4);
    ctx.shadowColor = PALETTE.mine;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#5c1111';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * enemy.radius * 0.7, Math.sin(a) * enemy.radius * 0.7);
      ctx.lineTo(Math.cos(a + 0.18) * enemy.radius * 0.7, Math.sin(a + 0.18) * enemy.radius * 0.7);
      ctx.lineTo(Math.cos(a + 0.09) * enemy.radius * 1.35, Math.sin(a + 0.09) * enemy.radius * 1.35);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.mine;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.72, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd7d7';
    const blink = 0.5 + 0.5 * Math.sin(enemy.phase * 4);
    ctx.globalAlpha = 0.5 + 0.5 * blink;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.28, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawParcel(parcel) {
    ctx.save();
    ctx.translate(parcel.x, parcel.y);
    ctx.rotate(Math.sin(parcel.phase) * 0.2);
    ctx.shadowColor = PALETTE.parcelGlow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.parcel;
    roundRect(ctx, -11, -11, 22, 22, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8a5a00';
    ctx.lineWidth = 2;
    roundRect(ctx, -11, -11, 22, 22, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.stroke();
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPowerup(power) {
    ctx.save();
    ctx.translate(power.x, power.y);
    const bob = Math.sin(power.phase * 2) * 2;
    ctx.translate(0, bob);
    ctx.shadowBlur = 12;
    if (power.kind === 'shield') {
      ctx.shadowColor = PALETTE.shield;
      ctx.strokeStyle = PALETTE.shield;
      ctx.fillStyle = '#0b2b22';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.shield;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, 1);
    } else if (power.kind === 'double') {
      ctx.shadowColor = PALETTE.bullet;
      ctx.strokeStyle = PALETTE.bullet;
      ctx.fillStyle = '#2b230b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.bullet;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2', 0, 1);
    } else {
      ctx.shadowColor = PALETTE.life;
      ctx.fillStyle = PALETTE.life;
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.bezierCurveTo(-13, -2, -8, -12, 0, -5);
      ctx.bezierCurveTo(8, -12, 13, -2, 0, 9);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(state, best) {
    // Top bar.
    ctx.fillStyle = 'rgba(8, 12, 28, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, 54);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 54, FIELD.width, 2);

    // Lives, top-left, as little ships.
    ctx.textBaseline = 'middle';
    for (let i = 0; i < state.lives; i += 1) drawShipIcon(34 + i * 26, 27, 20, PALETTE.player);
    if (state.player.shield) {
      ctx.strokeStyle = PALETTE.shield;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(34 + state.lives * 26 + 14, 27, 10, 0, TAU);
      ctx.stroke();
    }
    if (state.player.doubleTimer > 0) {
      ctx.fillStyle = PALETTE.bullet;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('×2', 34 + state.lives * 26 + 32, 27);
    }

    // Score, top-centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('S C O R E', FIELD.width / 2, 14);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 36);

    // Wave and combo, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 24, 24);
    if (state.multiplier > 1) {
      ctx.fillStyle = PALETTE.parcel;
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`COMBO ×${state.multiplier}`, FIELD.width - 24, 45);
    } else if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText(`BEST ${String(best).padStart(6, '0')}`, FIELD.width - 24, 45);
    }
  }

  function drawBanner(state) {
    if (state.phase !== 'banner') return;
    const alpha = Math.min(1, state.bannerTimer > 2 ? (2.5 - state.bannerTimer) / 0.5 : state.bannerTimer / 0.5);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.shadowColor = PALETTE.nebulaViolet;
    ctx.shadowBlur = 30;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 72px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.parcel;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(`BONUS +${state.lastBonus ?? 0}`, FIELD.width / 2, FIELD.height / 2 + 34);
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.shadowColor = PALETTE.playerGlow;
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#aef4ff';
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('COMET', FIELD.width / 2, 218);
    ctx.fillStyle = PALETTE.parcel;
    ctx.shadowColor = PALETTE.parcelGlow;
    ctx.fillText('COURIER', FIELD.width / 2, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('Deliver the stars. Dodge the rocks.', FIELD.width / 2, 348);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 19px ${FONT}`;
    ctx.fillText('Arrows / WASD — fly    ·    Space — fire    ·    P — pause    ·    M — mute', FIELD.width / 2, 420);
    ctx.fillText('Collect star-parcels, chain combos, clear the waves.', FIELD.width / 2, 452);
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('PRESS SPACE TO LAUNCH', FIELD.width / 2, 528);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = PALETTE.parcel;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(`BEST SCORE  ${String(best).padStart(6, '0')}`, FIELD.width / 2, 572);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 36);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const panelW = 560;
    const panelH = 380;
    const px = (FIELD.width - panelW) / 2;
    const py = (FIELD.height - panelH) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, px, py, panelW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, px, py, panelW, panelH, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `900 52px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, py + 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, py + 108);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 56px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, py + 168);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText(`Wave reached  ${state.wave}      Parcels delivered  ${state.stats.parcels}`, FIELD.width / 2, py + 224);
    ctx.fillText(`Best combo  ×${state.stats.bestCombo}      Best score  ${String(Math.max(best, state.score)).padStart(6, '0')}`, FIELD.width / 2, py + 256);
    const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('PRESS SPACE TO FLY AGAIN', FIELD.width / 2, py + 318);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    fit();
    ctx.save();
    // Screen shake: a deterministic wobble from the state's own clock.
    if (state.shake > 0) {
      const s = state.shake * 7;
      ctx.translate(Math.sin(state.time * 47) * s, Math.cos(state.time * 39) * s);
    }
    drawBackground(state);
    for (const parcel of state.parcels) drawParcel(parcel);
    for (const power of state.powerups) drawPowerup(power);
    for (const enemy of state.enemies) {
      if (enemy.kind === 'rock') drawRock(enemy);
      else if (enemy.kind === 'spinner') drawSpinner(enemy);
      else if (enemy.kind === 'comet') drawComet(enemy);
      else drawMine(enemy);
    }
    ctx.fillStyle = PALETTE.orb;
    for (const orb of state.orbs) {
      ctx.shadowColor = PALETTE.orb;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, TAU);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.bullet;
    for (const bullet of state.bullets) {
      ctx.shadowColor = PALETTE.bullet;
      ctx.shadowBlur = 8;
      roundRect(ctx, bullet.x - 3, bullet.y - 12, 6, 16, 3);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    // On the game-over screen the ship is gone: it was destroyed.
    if (screen !== SCREEN_OVER) drawPlayer(state);
    drawHud(state, best);
    drawBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    // First-seconds hint, while playing.
    if (screen === SCREEN_PLAY && state.time < 7 && state.phase === 'play') {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(242,245,255,0.75)';
      ctx.font = `600 16px ${FONT}`;
      ctx.fillText('Arrows / WASD to fly · Space to fire · grab the gold parcels', FIELD.width / 2, FIELD.height - 24);
    }
    ctx.restore();
  }

  return { draw };
}
