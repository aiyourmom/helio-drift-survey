// HELIO DRIFT — everything the player sees. One job: draw the game.
// Canvas 2D only, all art procedural: seeded stars and nebulae, gradient
// planets with craters, a ship with a visible engine flame and drift trail,
// and a HUD built for the screenshots — big resource figures, a survey log,
// a star-chart minimap. Text is drawn at fixed screen size even when the
// camera zooms out, so labels stay readable when the shot is shrunk.

import { CONFIG, HUD } from './config.js';
import { shipSpeed } from './ship.js';
import { objectiveText } from './scan.js';

const FONT = 'system-ui, -apple-system, sans-serif';

// Wrap text to fit a pixel width; returns the lines.
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : line + ' ' + word;
    if (ctx.measureText(trial).width <= maxWidth || line === '') {
      line = trial;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

// Format the mission clock as T-MM:SS.
export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return 'T-' + String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
}

// World coordinates to screen pixels, through the camera.
export function worldToScreen(game, wx, wy) {
  const cx = HUD.logPanelX / 2 + 40;
  const cy = 380;
  return {
    x: (wx - game.camera.x) * game.zoom + cx,
    y: (wy - game.camera.y) * game.zoom + cy,
  };
}

export function screenToWorld(game, sx, sy) {
  const cx = HUD.logPanelX / 2 + 40;
  const cy = 380;
  return {
    x: (sx - cx) / game.zoom + game.camera.x,
    y: (sy - cy) / game.zoom + game.camera.y,
  };
}

function drawStars(ctx, game) {
  const time = game.timeMs / 1000;
  for (const star of game.world.stars) {
    const p = worldToScreen(game, star.x, star.y);
    if (p.x < -4 || p.x > CONFIG.viewWidth + 4 || p.y < -4 || p.y > CONFIG.viewHeight + 4) continue;
    const twinkle = 0.75 + 0.25 * Math.sin(time * 1.4 + star.twinkle);
    ctx.globalAlpha = star.brightness * twinkle;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, game) {
  for (const nebula of game.world.nebulae) {
    const p = worldToScreen(game, nebula.x, nebula.y);
    const radius = nebula.radius * game.zoom;
    if (p.x < -radius || p.x > CONFIG.viewWidth + radius || p.y < -radius || p.y > CONFIG.viewHeight + radius) continue;
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    gradient.addColorStop(0, nebula.color + '55');
    gradient.addColorStop(1, nebula.color + '00');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStation(ctx, game) {
  const station = game.world.station;
  const p = worldToScreen(game, station.x, station.y);
  const r = station.radius * game.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Docking ring.
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // Hub and arms.
  ctx.fillStyle = '#cfe8ff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-r * 0.9, -r * 0.08, r * 1.8, r * 0.16);
  ctx.fillRect(-r * 0.08, -r * 0.9, r * 0.16, r * 1.8);
  // Beacon blink.
  const blink = 0.5 + 0.5 * Math.sin(game.timeMs / 300);
  ctx.globalAlpha = 0.4 + 0.6 * blink;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawBodyLabel(ctx, game, p, station.name, 'HOME — dock here to bank a haul', '#9fd8ff', r);
}

function drawBodyLabel(ctx, game, p, name, sub, color, radius) {
  // No labels under an overlay screen (title / win / lose / pause): the
  // overlay text owns the middle of the screen, and a dimmed label under it
  // reads as a smudge — and a planet label can land on the minimap.
  if (game.phase !== 'playing') return;
  // A body whose centre is off the play area gets no label at all:
  // clamping its label into view would park text over the top bar or
  // another body's label instead of next to the body it names.
  if (p.x < 0 || p.x > HUD.logPanelX || p.y < HUD.topBarHeight || p.y > CONFIG.viewHeight) return;
  // Measure both lines first, so the label can be clamped as a whole box.
  ctx.font = 'bold 14px ' + FONT;
  const nameW = ctx.measureText(name).width;
  ctx.font = '12px ' + FONT;
  const subW = ctx.measureText(sub).width;
  const halfW = Math.max(nameW, subW) / 2;
  // Keep the whole label inside the play area: on screen at the left, and
  // clear of the SURVEY LOG panel on the right.
  const cx = Math.min(Math.max(p.x, halfW + 8), HUD.logPanelX - halfW - 8);
  let nameY = p.y - radius - 22;
  let subY = p.y - radius - 7;
  // Keep the label clear of the STAR CHART minimap at bottom-left: if the
  // box would overlap it, lift the label above the minimap's top edge.
  const top = nameY - 13;
  const bottom = subY + 4;
  const hitsMinimap =
    cx - halfW < HUD.minimapX + HUD.minimapWidth + 4 &&
    cx + halfW > HUD.minimapX - 4 &&
    bottom > HUD.minimapY && top < HUD.minimapY + HUD.minimapHeight;
  if (hitsMinimap) {
    subY = HUD.minimapY - 12;
    nameY = subY - 15;
  }
  // Keep the label below the top bar; if it would sit under the bar, hang
  // it below the body instead of above it.
  if (nameY - 13 < HUD.topBarHeight + 6) {
    nameY = p.y + radius + 18;
    subY = p.y + radius + 33;
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px ' + FONT;
  ctx.fillStyle = color;
  ctx.fillText(name, cx, nameY);
  ctx.font = '12px ' + FONT;
  ctx.fillStyle = 'rgba(220, 230, 255, 0.75)';
  ctx.fillText(sub, cx, subY);
}

function drawBody(ctx, game, body) {
  const p = worldToScreen(game, body.x, body.y);
  const r = Math.max(6, body.radius * game.zoom);
  if (p.x < -r - 80 || p.x > CONFIG.viewWidth + r + 80 || p.y < -r - 80 || p.y > CONFIG.viewHeight + r + 80) return;

  // Atmosphere glow for scanned bodies, faint for the rest.
  ctx.save();
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.7);
  glow.addColorStop(0, body.color + (body.scanned ? '44' : '22'));
  glow.addColorStop(1, body.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // The sphere itself.
  const shade = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  shade.addColorStop(0, body.color);
  shade.addColorStop(1, '#0a0a18');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Craters.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (const crater of body.craters) {
    const cx = p.x + Math.cos(crater.angle) * crater.dist * r;
    const cy = p.y + Math.sin(crater.angle) * crater.dist * r;
    ctx.beginPath();
    ctx.arc(cx, cy, crater.size * r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gas giant bands.
  if (body.kind === 'gas') {
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + i * r * 0.35, r * 0.98, r * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Ring.
    ctx.strokeStyle = 'rgba(230, 200, 120, 0.55)';
    ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.55, r * 0.42, -0.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crystal field sparkle.
  if (body.kind === 'field' || body.kind === 'artifact') {
    ctx.fillStyle = '#b8ffe0';
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + game.timeMs / 2400;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(angle) * r * 0.6, p.y + Math.sin(angle) * r * 0.6, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Scan ring on unscanned bodies: the invitation to come closer.
  if (!body.scanned) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CONFIG.scanRange * game.zoom * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  const sub = body.scanned
    ? 'SURVEYED · +' + body.crystal + ' Xenocrystal'
    : 'UNSCANNED — fly close, press SPACE';
  drawBodyLabel(ctx, game, p, body.name, sub, body.scanned ? '#8cf2c8' : '#ffffff', r);
}

function drawShip(ctx, game) {
  const ship = game.ship;
  const p = worldToScreen(game, ship.x, ship.y);
  const thrusting = ship.thrusting.up || ship.thrusting.down || ship.thrusting.left || ship.thrusting.right;

  // Drift trail: the visible line of where the ship has been.
  if (ship.trail.length > 1) {
    ctx.save();
    ctx.lineWidth = 2;
    for (let i = 1; i < ship.trail.length; i++) {
      const a = ship.trail[i - 1];
      const b = ship.trail[i];
      const pa = worldToScreen(game, a.x, a.y);
      const pb = worldToScreen(game, b.x, b.y);
      ctx.strokeStyle = 'rgba(120, 200, 255, ' + (a.life * 0.5).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle + Math.PI / 2);

  // Engine flame, flickering while thrusting.
  if (thrusting && ship.fuel > 0) {
    const flicker = 14 + 6 * Math.sin(game.timeMs / 40);
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flicker + 14);
    flame.addColorStop(0, '#ffd76a');
    flame.addColorStop(0.5, '#ff8a3d');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flicker + 12);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a dart the eye knows at a glance.
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#5a7ea8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#59c2ff';
  ctx.beginPath();
  ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Survey dish.
  ctx.strokeStyle = '#cfe8ff';
  ctx.beginPath();
  ctx.arc(0, 6, 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Scan pulse: an expanding ring that answers the scan.
  if (game.scanPulse) {
    const age = (game.timeMs - game.scanPulse.start) / 900;
    if (age >= 0 && age <= 1) {
      const pp = worldToScreen(game, game.scanPulse.x, game.scanPulse.y);
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = '#8cf2c8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 20 + age * CONFIG.scanPulseRadius * game.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Plotted route: a dashed line to the clicked point.
  if (game.navTarget) {
    const target = worldToScreen(game, game.navTarget.x, game.navTarget.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 242, 200, 0.8)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8cf2c8';
    ctx.beginPath();
    ctx.arc(target.x, target.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawTopBar(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 24, 0.88)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, HUD.topBarHeight);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, HUD.topBarHeight);
  ctx.lineTo(CONFIG.viewWidth, HUD.topBarHeight);
  ctx.stroke();

  // Title.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px ' + FONT;
  ctx.fillText('HELIO DRIFT', 16, 27);
  ctx.font = '11px ' + FONT;
  ctx.fillStyle = 'rgba(200, 220, 255, 0.8)';
  ctx.fillText('VIREO REACH SURVEY', 16, 45);

  // Fuel gauge.
  const fuelX = 250;
  const fuelW = 210;
  ctx.font = 'bold 12px ' + FONT;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('He-3 FUEL', fuelX, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(fuelX, 26, fuelW, 14);
  const fuelFrac = Math.max(0, game.ship.fuel / CONFIG.fuelMax);
  ctx.fillStyle = fuelFrac > 0.3 ? '#ffb13d' : '#ff5a3d';
  ctx.fillRect(fuelX, 26, fuelW * fuelFrac, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText(Math.round(game.ship.fuel) + '', fuelX + fuelW + 10, 40);

  // Xenocrystal: the resource figure, big.
  ctx.fillStyle = '#8cf2c8';
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillText('XENOCRYSTAL', 540, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText(game.xenocrystal + ' / ' + CONFIG.xenocrystalTarget, 540, 48);

  // Mission clock.
  ctx.fillStyle = '#9fd8ff';
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillText('MISSION CLOCK', 700, 20);
  ctx.fillStyle = game.clock < 120 ? '#ff8a7a' : '#ffffff';
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText(formatClock(game.clock), 700, 48);

  // Survey progress.
  ctx.fillStyle = '#c9b8ff';
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillText('SURVEY', 850, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText(game.survey + '%', 850, 48);

  // Speed, small, for the feel of drift.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(200, 220, 255, 0.8)';
  ctx.font = '12px ' + FONT;
  ctx.fillText('VEL ' + Math.round(shipSpeed(game.ship)) + ' m/s', CONFIG.viewWidth - 16, 27);
  ctx.fillText(game.muted ? 'MUTED (M)' : 'SOUND ON (M)', CONFIG.viewWidth - 16, 45);
  ctx.restore();
}

function drawObjective(ctx, game) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px ' + FONT;
  ctx.fillStyle = 'rgba(6, 10, 24, 0.75)';
  const text = objectiveText(game);
  const width = ctx.measureText(text).width + 28;
  const x = (HUD.logPanelX - width) / 2;
  ctx.fillRect(x, HUD.topBarHeight + 8, width, 26);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(text, HUD.logPanelX / 2, HUD.topBarHeight + 26);
  ctx.restore();
}

function drawLogPanel(ctx, game) {
  const x = HUD.logPanelX;
  const y = HUD.logPanelTop;
  const w = HUD.logPanelWidth;
  const h = CONFIG.viewHeight - y - 12;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 24, 0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText('SURVEY LOG', x + 14, y + 24);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 34);
  ctx.lineTo(x + w - 14, y + 34);
  ctx.stroke();

  let lineY = y + 56;
  ctx.font = '13px ' + FONT;
  if (game.log.length === 0) {
    ctx.fillStyle = 'rgba(200, 220, 255, 0.7)';
    ctx.fillText('No discoveries yet.', x + 14, lineY);
    ctx.fillText('Fly to a planet and', x + 14, lineY + 18);
    ctx.fillText('press SPACE to scan.', x + 14, lineY + 36);
  }
  for (const entry of game.log) {
    const color = entry.kind === 'good' ? '#8cf2c8' : entry.kind === 'bad' ? '#ff8a7a' : '#dbe7ff';
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 11px ' + FONT;
    ctx.fillText(entry.stamp, x + 14, lineY);
    ctx.fillStyle = color;
    ctx.font = '13px ' + FONT;
    const lines = wrapText(ctx, entry.text, w - 28);
    for (const line of lines) {
      lineY += 17;
      ctx.fillText(line, x + 14, lineY);
    }
    lineY += 12;
    if (lineY > y + h - 40) break;
  }

  // Controls, pinned to the panel bottom.
  const bottom = y + h - 12;
  ctx.fillStyle = 'rgba(200, 220, 255, 0.75)';
  ctx.font = '12px ' + FONT;
  ctx.fillText('WASD / arrows — thrust', x + 14, bottom - 52);
  ctx.fillText('SPACE — scan   ·   click — plot route', x + 14, bottom - 34);
  ctx.fillText('P — pause   ·   R — restart', x + 14, bottom - 16);
  ctx.restore();
}

function drawMinimap(ctx, game) {
  const { minimapX: x, minimapY: y, minimapWidth: w, minimapHeight: h } = HUD;
  const innerX = x + 4;
  const innerY = y + 20;
  const innerW = w - 8;
  const innerH = h - 24;
  const toMap = (wx, wy) => ({ x: innerX + (wx / CONFIG.worldWidth) * innerW, y: innerY + (wy / CONFIG.worldHeight) * innerH });
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 24, 0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.5)';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('STAR CHART — VIREO REACH', x + 8, y + 14);

  // Bodies: green once surveyed, their own colour before.
  for (const body of game.world.bodies) {
    const p = toMap(body.x, body.y);
    ctx.fillStyle = body.scanned ? '#8cf2c8' : body.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Station.
  const station = toMap(game.world.station.x, game.world.station.y);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(station.x - 3, station.y - 3, 6, 6);
  // Viewport rectangle.
  const viewTopLeft = toMap(
    game.camera.x - CONFIG.viewWidth / 2 / game.zoom,
    game.camera.y - CONFIG.viewHeight / 2 / game.zoom,
  );
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.strokeRect(viewTopLeft.x, viewTopLeft.y, (CONFIG.viewWidth / game.zoom / CONFIG.worldWidth) * innerW, (CONFIG.viewHeight / game.zoom / CONFIG.worldHeight) * innerH);
  // Ship.
  const ship = toMap(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y - 5);
  ctx.lineTo(ship.x + 4, ship.y + 4);
  ctx.lineTo(ship.x - 4, ship.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBanner(ctx, game) {
  if (!game.banner) return;
  const age = (game.timeMs - game.banner.start) / game.banner.duration;
  if (age < 0 || age > 1) return;
  const alpha = age < 0.1 ? age / 0.1 : age > 0.8 ? (1 - age) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  const cx = HUD.logPanelX / 2;
  const y = 150;
  ctx.fillStyle = 'rgba(6, 10, 24, 0.8)';
  ctx.font = 'bold 34px ' + FONT;
  const tw = ctx.measureText(game.banner.title).width;
  ctx.fillRect(cx - tw / 2 - 24, y - 40, tw + 48, 84);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(game.banner.title, cx, y);
  ctx.font = '16px ' + FONT;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(game.banner.sub, cx, y + 28);
  ctx.restore();
}

function drawOverlay(ctx, game, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 16, 0.78)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 54px ' + FONT;
  ctx.fillText(title, CONFIG.viewWidth / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px ' + FONT;
  let y = 300;
  for (const line of lines) {
    ctx.fillText(line, CONFIG.viewWidth / 2, y);
    y += 30;
  }
  ctx.restore();
}

function drawTitle(ctx, game) {
  drawOverlay(ctx, game, 'HELIO DRIFT', [
    'A survey ship, one tank of Helium-3, and the whole Vireo Reach.',
    'Fly to a planet, press SPACE to scan it, and bring the Xenocrystal home.',
    '',
    'WASD / arrows — thrust    ·    SPACE — scan    ·    click — plot a route',
    'Survey 100% or bank 10 Xenocrystal at HELIO ANCHORAGE to win.',
    'Strand with empty tanks, or let the mission clock run out, and the survey ends.',
    '',
    'Press ENTER to launch',
  ], '#8cf2c8');
}

function drawEnd(ctx, game) {
  if (game.phase === 'won') {
    drawOverlay(ctx, game, 'SURVEY COMPLETE', [
      'Xenocrystal banked: ' + game.xenocrystal + '   ·   Survey: ' + game.survey + '%   ·   Fuel left: ' + Math.round(game.ship.fuel),
      'The Vireo Reach is charted. The Anchorage crew raises a glass to you.',
      '',
      'Press R to fly again',
    ], '#8cf2c8');
  } else if (game.phase === 'lost') {
    drawOverlay(ctx, game, 'SURVEY LOST', [
      game.lostReason || 'The mission clock ran out.',
      'Xenocrystal found: ' + game.xenocrystal + '   ·   Survey: ' + game.survey + '%',
      '',
      'Press R to try another route',
    ], '#ff8a7a');
  } else if (game.phase === 'paused') {
    drawOverlay(ctx, game, 'PAUSED', [
      'Press P to keep flying.',
    ], '#9fd8ff');
  }
}

// The whole frame: space, then ship, then HUD, then overlays.
export function renderGame(ctx, game) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  drawNebulae(ctx, game);
  drawStars(ctx, game);
  drawStation(ctx, game);
  for (const body of game.world.bodies) drawBody(ctx, game, body);
  drawShip(ctx, game);
  drawMinimap(ctx, game);
  drawTopBar(ctx, game);
  drawObjective(ctx, game);
  drawLogPanel(ctx, game);
  drawBanner(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  else if (game.phase === 'won' || game.phase === 'lost' || game.phase === 'paused') drawEnd(ctx, game);
}
