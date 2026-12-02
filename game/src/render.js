// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Canvas gradients, glow (shadowBlur) and shapes give
// the neon-tide look; canvas text draws the HUD and the panels.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_EMBER, KIND_HUNTER, KIND_MINE, KIND_ORB, KIND_POWERUP, POWER_DOUBLE, POWER_MAGNET, POWER_SHIELD, POWER_SLOW } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 640, line: 32, bottom: 72 };
const HEART = 22;

function heartPath(context, x, y, size) {
  context.beginPath();
  context.moveTo(x, y + size * 0.32);
  context.bezierCurveTo(x, y, x - size * 0.5, y - size * 0.1, x - size * 0.5, y + size * 0.18);
  context.bezierCurveTo(x - size * 0.5, y + size * 0.55, x - size * 0.2, y + size * 0.75, x, y + size);
  context.bezierCurveTo(x + size * 0.2, y + size * 0.75, x + size * 0.5, y + size * 0.55, x + size * 0.5, y + size * 0.18);
  context.bezierCurveTo(x + size * 0.5, y - size * 0.1, x, y, x, y + size * 0.32);
  context.closePath();
}

function starPath(context, x, y, radius, points) {
  context.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let background = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    background = null;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || 400}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 400} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function makeBackground() {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.deep);
    g.addColorStop(0.55, '#0d1440');
    g.addColorStop(1, '#0a0f33');
    background = g;
  }

  function drawBackdrop(state) {
    if (!background) makeBackground();
    context.fillStyle = background;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars: fixed positions from a tiny deterministic pattern.
    context.fillStyle = PALETTE.star;
    for (let i = 0; i < 70; i += 1) {
      const x = (i * 173 + 41) % FIELD.width;
      const y = (i * 97 + 23) % 640 + 60;
      const tw = 0.35 + 0.3 * Math.sin(state.elapsed * 1.7 + i);
      context.globalAlpha = Math.max(0.1, tw);
      context.fillRect(x, y, 2, 2);
    }
    context.globalAlpha = 1;
    // Flowing tide bands, low in the arena.
    for (let band = 0; band < 3; band += 1) {
      context.beginPath();
      const baseY = 470 + band * 78;
      context.moveTo(0, baseY);
      for (let x = 0; x <= FIELD.width; x += 32) {
        const y = baseY + Math.sin(x * 0.011 + state.elapsed * (0.9 + band * 0.35) + band * 2.1) * 16;
        context.lineTo(x, y);
      }
      context.lineTo(FIELD.width, FIELD.height);
      context.lineTo(0, FIELD.height);
      context.closePath();
      context.fillStyle = band === 0 ? PALETTE.tideA : PALETTE.tideB;
      context.globalAlpha = 0.16 + band * 0.05;
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawGlow(x, y, radius, color) {
    const g = context.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = g;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawEmber(item, t) {
    const pulse = 1 + 0.18 * Math.sin(t * 3 + item.seed);
    context.globalAlpha = 0.55;
    drawGlow(item.x, item.y, item.radius * 2.6 * pulse, PALETTE.emberGlow);
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.ember;
    context.beginPath();
    context.arc(item.x, item.y, item.radius * pulse, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fffbe0';
    context.beginPath();
    context.arc(item.x - 3, item.y - 3, item.radius * 0.38, 0, Math.PI * 2);
    context.fill();
  }

  function drawOrb(item, t) {
    const pulse = 1 + 0.1 * Math.sin(t * 2.2 + item.seed);
    context.globalAlpha = 0.7;
    drawGlow(item.x, item.y, item.radius * 2.4, PALETTE.orbRim);
    context.globalAlpha = 1;
    context.fillStyle = '#6b2fb0';
    context.beginPath();
    context.arc(item.x, item.y, item.radius * pulse, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#e0aaff';
    context.lineWidth = 3;
    context.stroke();
    // Swirl: two arcs rotating opposite ways.
    context.strokeStyle = '#d9a7ff';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(item.x, item.y, item.radius * 0.55, t * 1.4, t * 1.4 + Math.PI * 1.1);
    context.stroke();
    context.beginPath();
    context.arc(item.x, item.y, item.radius * 0.55, -t * 1.1, -t * 1.1 + Math.PI * 1.1);
    context.stroke();
    context.fillStyle = '#e9d5ff';
    context.beginPath();
    context.arc(item.x, item.y, 4, 0, Math.PI * 2);
    context.fill();
  }

  function drawHunter(item, t) {
    const angle = Math.atan2(item.vy, item.vx);
    context.save();
    context.translate(item.x, item.y);
    context.rotate(angle);
    context.globalAlpha = 0.45;
    drawGlow(0, 0, item.radius * 2, PALETTE.hunter);
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.hunter;
    context.beginPath();
    context.moveTo(item.radius + 6, 0);
    context.lineTo(-item.radius * 0.8, -item.radius * 0.85);
    context.lineTo(-item.radius * 0.35, 0);
    context.lineTo(-item.radius * 0.8, item.radius * 0.85);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hunterEye;
    context.beginPath();
    context.arc(item.radius * 0.25, 0, 4.5 + Math.sin(t * 6) * 1.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawMine(item, t) {
    const arming = item.arm > 0;
    const pulse = arming ? 1 + item.arm * 0.7 : 1 + 0.12 * Math.sin(t * 3 + item.seed);
    const color = arming ? PALETTE.mineHot : PALETTE.mine;
    if (arming) {
      context.globalAlpha = 0.35;
      drawGlow(item.x, item.y, MINE_BURST * (0.4 + item.arm * 0.6), PALETTE.mineHot);
      context.globalAlpha = 1;
      context.strokeStyle = PALETTE.mineHot;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(item.x, item.y, MINE_BURST, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = '#241b4d';
    context.beginPath();
    context.arc(item.x, item.y, item.radius * pulse, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 2.5;
    // Spikes around the shell.
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 + item.seed;
      context.beginPath();
      context.moveTo(item.x + Math.cos(a) * item.radius * 0.9, item.y + Math.sin(a) * item.radius * 0.9);
      context.lineTo(item.x + Math.cos(a) * item.radius * 1.55, item.y + Math.sin(a) * item.radius * 1.55);
      context.stroke();
    }
    context.stroke();
    context.fillStyle = arming ? '#ffffff' : color;
    context.beginPath();
    context.arc(item.x, item.y, 5, 0, Math.PI * 2);
    context.fill();
  }

  function drawPowerup(item, t) {
    const blink = item.age > 8 ? (Math.floor(t * 6) % 2 === 0 ? 1 : 0.25) : 1;
    context.globalAlpha = blink;
    const colors = [PALETTE.shield, PALETTE.magnet, PALETTE.slow, PALETTE.double];
    const color = colors[item.power];
    context.globalAlpha = 0.5 * blink;
    drawGlow(item.x, item.y, item.radius * 2.4, color);
    context.globalAlpha = blink;
    context.fillStyle = '#0b1030';
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(item.x, item.y, item.radius + 3, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = color;
    if (item.power === POWER_SHIELD) {
      context.beginPath();
      context.arc(item.x, item.y, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#0b1030';
      context.beginPath();
      context.arc(item.x, item.y, 4, 0, Math.PI * 2);
      context.fill();
    } else if (item.power === POWER_MAGNET) {
      context.lineWidth = 4;
      context.beginPath();
      context.arc(item.x, item.y, 8, Math.PI, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(item.x - 8, item.y);
      context.lineTo(item.x - 8, item.y + 6);
      context.moveTo(item.x + 8, item.y);
      context.lineTo(item.x + 8, item.y + 6);
      context.stroke();
    } else if (item.power === POWER_SLOW) {
      context.lineWidth = 3;
      context.beginPath();
      context.arc(item.x, item.y, 8, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(item.x, item.y);
      context.lineTo(item.x, item.y - 5);
      context.moveTo(item.x, item.y);
      context.lineTo(item.x + 4, item.y + 2);
      context.stroke();
    } else {
      starPath(context, item.x, item.y, 11, 5);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlayer(state, t) {
    const p = state.player;
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0;
    context.save();
    context.translate(p.x, p.y);
    if (state.shake > 0) {
      context.translate((Math.sin(t * 90) * state.shake * 14), (Math.cos(t * 77) * state.shake * 14));
    }
    context.globalAlpha = 0.6;
    drawGlow(0, 0, 52, PALETTE.player);
    context.globalAlpha = 1;
    // Wings flap with the wing phase.
    const flap = Math.sin(p.wing) * 0.55;
    context.fillStyle = PALETTE.playerWing;
    for (const side of [-1, 1]) {
      context.save();
      context.rotate(side * (0.5 + flap * 0.5));
      context.beginPath();
      context.ellipse(side * 16, -4, 15, 8, side * 0.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    if (!blink) {
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.arc(0, 0, p.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.playerCore;
      context.beginPath();
      context.arc(0, -2, p.radius * 0.55, 0, Math.PI * 2);
      context.fill();
      // Lantern-moth eyes.
      context.fillStyle = '#241505';
      context.beginPath();
      context.arc(-5, -4, 2.4, 0, Math.PI * 2);
      context.arc(5, -4, 2.4, 0, Math.PI * 2);
      context.fill();
      // Antennae.
      context.strokeStyle = PALETTE.player;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-4, -p.radius + 2);
      context.quadraticCurveTo(-10, -p.radius - 12, -14, -p.radius - 14);
      context.moveTo(4, -p.radius + 2);
      context.quadraticCurveTo(10, -p.radius - 12, 14, -p.radius - 14);
      context.stroke();
    }
    if (p.shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, 0, p.radius + 9 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size * (p.life / p.max + 0.4), 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, best, muted) {
    // Top bar.
    context.fillStyle = 'rgba(7, 10, 30, 0.82)';
    context.fillRect(0, 0, FIELD.width, 56);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 56, FIELD.width, 2);
    // Score, top-left, big and amber.
    text('SCORE', 24, 22, 13, PALETTE.muted, 'left', 700);
    text(String(state.score), 24, 50, 30, PALETTE.gold, 'left', 800);
    text(`BEST ${Math.max(best, state.score)}`, 170, 46, 15, PALETTE.muted, 'left', 600);
    // Wave, top-centre.
    text(`WAVE ${state.wave}`, FIELD.width / 2, 30, 24, PALETTE.text, 'center', 800);
    const quota = state.waveQuota;
    text(`EMBERS ${state.embersThisWave}/${quota}`, FIELD.width / 2, 50, 14, PALETTE.muted, 'center', 600);
    // Lives, top-right, as hearts.
    text('LIVES', FIELD.width - 24 - LIVES * (HEART + 8), 22, 13, PALETTE.muted, 'right', 700);
    for (let i = 0; i < LIVES; i += 1) {
      const x = FIELD.width - 24 - i * (HEART + 8) - HEART / 2;
      context.fillStyle = i < state.lives ? PALETTE.danger : '#2a3358';
      heartPath(context, x, 28, HEART);
      context.fill();
    }
    // Combo + active power-ups, under the bar on the left.
    if (state.combo > 1) {
      text(`COMBO x${state.combo}`, 24, 82, 18, PALETTE.ember, 'left', 800);
    }
    const active = [];
    if (state.player.shield) active.push('SHIELD');
    if (state.player.magnet > 0) active.push(`MAGNET ${Math.ceil(state.player.magnet)}s`);
    if (state.player.slow > 0) active.push(`SLOW ${Math.ceil(state.player.slow)}s`);
    if (state.player.double > 0) active.push(`DOUBLE x2 ${Math.ceil(state.player.double)}s`);
    if (active.length > 0) {
      text(active.join('   •   '), 24, 106, 15, PALETTE.shield, 'left', 700);
    }
    if (muted) text('MUTED — M to unmute', FIELD.width - 24, 82, 14, PALETTE.muted, 'right', 600);
  }

  function drawBanner(state) {
    if (state.banner <= 0) return;
    const alpha = Math.min(1, state.banner);
    context.globalAlpha = alpha;
    text(state.bannerText, FIELD.width / 2, 150, 34, PALETTE.gold, 'center', 800);
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 150 + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4, 6, 20, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 74, 46, PALETTE.text, 'center', 800);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * PANEL.line, 20, PALETTE.muted, 'center', 500);
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center', 700);
  }

  function drawField(state) {
    drawBackdrop(state);
    const t = state.elapsed;
    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_EMBER) drawEmber(item, t);
      else if (item.kind === KIND_ORB) drawOrb(item, t);
      else if (item.kind === KIND_HUNTER) drawHunter(item, t);
      else if (item.kind === KIND_MINE) drawMine(item, t);
      else if (item.kind === KIND_POWERUP) drawPowerup(item, t);
    }
    drawParticles(state);
    drawPlayer(state, t);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'EMBER TIDE',
        [
          'Pilot the lantern-moth. Gather embers, dodge the void.',
          'Arrows / WASD or mouse / touch to fly — P pauses, M mutes.',
          'Void orbs drift, hunters chase, mines burst. Grab the glow:',
          'Shield • Magnet • Slow Tide • Double Score. Fill the ember',
          `quota to raise the tide. Best ${Math.max(best, 0)}`,
        ],
        'Press SPACE or click to start',
        PALETTE.gold,
      );
      return;
    }
    drawHud(state, best, muted);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The tide waits for you.'], 'Press P or SPACE to resume', PALETTE.shield);
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `FINAL SCORE  ${state.score}`,
        `BEST  ${Math.max(best, state.score)}`,
        `WAVE REACHED  ${state.wave}   •   EMBERS GATHERED  ${state.embersGot}`,
        '',
        state.score >= Math.max(best, state.score) && state.score > 0 ? 'A new best — the moth outshone the dark.' : 'The void keeps the embers this time.',
      ];
      drawPanel('THE TIDE TOOK YOU', lines, 'Press SPACE / ENTER or click to fly again', PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view: () => view };
}

// Mine burst radius, shared with the draw code above (kept in one place here).
const MINE_BURST = 96;
