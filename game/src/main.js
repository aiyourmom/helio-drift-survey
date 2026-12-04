// HELIO DRIFT — boot and the game loop. One job: own the game state and run it.
// This file wires the pieces together: world, ship, scan, input, render and
// audio. It owns the phases (title, playing, paused, won, lost), the mission
// clock, the win and lose checks, and the staged screenshot scenes (?shot=).
// Nothing in here draws or flies; it only decides when those things happen.

import { CONFIG } from './config.js';
import { buildWorld, distanceToStation, surveyPercent } from './world.js';
import { makeShip, stepShip, pushTrail, shipSpeed, isStranded } from './ship.js';
import { makeLog, addLog, runScan, resolveDiscovery, currentSurvey } from './scan.js';
import { makeInput, attachInput, thrustFromKeys, consumePresses } from './input.js';
import { makeAudio, playScan, playDiscovery, playThrust, playWin, playLose } from './audio.js';
import { renderGame, screenToWorld } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGame() {
  const world = buildWorld();
  const ship = makeShip(world.station.x + 120, world.station.y);
  const game = {
    world,
    ship,
    log: makeLog(),
    phase: 'title',
    clock: CONFIG.missionSeconds,
    xenocrystal: 0,
    survey: 0,
    outerUnlocked: false,
    banner: null,
    scanPulse: null,
    navTarget: null,
    zoom: CONFIG.cameraZoom,
    camera: { x: ship.x, y: ship.y },
    timeMs: 0,
    lostReason: '',
    muted: false,
    audio: makeAudio(),
  };
  addLog(game.log, game.clock, 'Survey launched from HELIO ANCHORAGE. Good hunting, surveyor.', 'info');
  return game;
}

let game = newGame();
const input = makeInput();
attachInput(input, canvas, (sx, sy) => screenToWorld(game, sx, sy));

// A staged screenshot scene (?shot=cover etc.) freezes the game in a fixed
// state and stops the clock, so the frame is identical on every capture.
const shotName = new URLSearchParams(window.location.search).get('shot');
const staged = shotName ? applyShot(game, shotName) : false;
if (staged) {
  game.frozen = true;
}

// Show a discovery banner for a few seconds.
function showBanner(game, title, sub) {
  game.banner = { title, sub, start: game.timeMs, duration: 3600 };
}

function doScan() {
  if (game.phase !== 'playing') return;
  const result = runScan(game.world, game.ship, game.log, game.clock);
  game.scanPulse = { x: game.ship.x, y: game.ship.y, start: game.timeMs };
  if (result.empty) {
    playScan(game.audio);
    return;
  }
  let gained = 0;
  for (const body of result.found) {
    const haul = resolveDiscovery(body, game.ship, game.log, game.clock, game);
    gained += haul.crystal;
    if (body.kind === 'artifact' || body.kind === 'dark' || body.kind === 'cache') {
      showBanner(game, 'DISCOVERY — ' + body.name, body.detail + ' · +' + haul.fuelBonus + ' He-3');
    }
  }
  game.xenocrystal += gained;
  game.survey = currentSurvey(game.world);
  if (gained > 0) {
    showBanner(game, 'DISCOVERY — XENOCRYSTAL +' + gained, result.found.map((b) => b.name).join(', ') + ' surveyed · haul ' + game.xenocrystal + ' of ' + CONFIG.xenocrystalTarget);
    playDiscovery(game.audio);
  } else {
    playScan(game.audio);
  }
}

function checkEnd() {
  // Win by survey: every body scanned.
  if (game.survey >= 100) {
    game.phase = 'won';
    playWin(game.audio);
    return;
  }
  // Win by haul: target Xenocrystal, docked gently at the Anchorage.
  if (game.xenocrystal >= CONFIG.xenocrystalTarget) {
    const docked = distanceToStation(game.world, game.ship.x, game.ship.y) <= CONFIG.dockRange + game.world.station.radius;
    if (docked && shipSpeed(game.ship) <= CONFIG.dockMaxSpeed) {
      game.phase = 'won';
      playWin(game.audio);
      return;
    }
  }
  // Lose: stranded with empty tanks, or the clock runs out.
  if (isStranded(game.ship)) {
    game.phase = 'lost';
    game.lostReason = 'Tanks dry — the HELIO DRIFT drifts dark, out of Helium-3.';
    playLose(game.audio);
    return;
  }
  if (game.clock <= 0) {
    game.phase = 'lost';
    game.lostReason = 'The mission window closed — the survey was never finished.';
    playLose(game.audio);
  }
}

function update(dt) {
  if (game.phase !== 'playing') return;

  const thrust = thrustFromKeys(input);
  stepShip(game.ship, thrust, dt);
  pushTrail(game.ship, dt);

  // The clock only runs while playing.
  game.clock = Math.max(0, game.clock - dt);

  // Thrust hum, quiet and occasional so it never nags.
  if ((thrust.up || thrust.down || thrust.left || thrust.right) && game.ship.fuel > 0) {
    if (Math.floor(game.timeMs / 240) !== Math.floor((game.timeMs - dt * 1000) / 240)) {
      playThrust(game.audio);
    }
  }

  if (input.scanPressed) doScan();

  // Clicking plots a route; flying onto the target clears it.
  if (game.navTarget) {
    const dx = game.navTarget.x - game.ship.x;
    const dy = game.navTarget.y - game.ship.y;
    if (Math.hypot(dx, dy) < 60) game.navTarget = null;
  }

  // Camera follows the ship, clamped to the map.
  game.camera.x = Math.max(0, Math.min(CONFIG.worldWidth, game.ship.x));
  game.camera.y = Math.max(0, Math.min(CONFIG.worldHeight, game.ship.y));

  checkEnd();
}

function handlePresses() {
  if (input.mutePressed) {
    game.muted = !game.muted;
    game.audio.muted = game.muted;
  }
  if (input.restartPressed) {
    const keepMuted = game.muted;
    game = newGame();
    game.muted = keepMuted;
    game.audio.muted = keepMuted;
    if (staged) {
      applyShot(game, shotName);
      game.frozen = true;
    }
    return;
  }
  if (input.confirmPressed && game.phase === 'title') {
    game.phase = 'playing';
    addLog(game.log, game.clock, 'Engines lit. Plot a course — TARSIS is closest.', 'info');
  }
  if (input.pausePressed && (game.phase === 'playing' || game.phase === 'paused')) {
    game.phase = game.phase === 'playing' ? 'paused' : 'playing';
  }
  if (input.clickTarget && game.phase === 'playing') {
    game.navTarget = input.clickTarget;
  }
  // One-frame presses are consumed by the frame loop after update() has read
  // them, so a scan pressed this frame still reaches doScan below.
  input.clickTarget = null;
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!game.frozen) {
    game.timeMs = now;
    handlePresses();
    update(dt);
    consumePresses(input);
  }
  renderGame(ctx, game);
  requestAnimationFrame(frame);
}

// Fit the 1280x720 canvas into the browser window, keeping its aspect.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.viewWidth, window.innerHeight / CONFIG.viewHeight);
  canvas.style.width = Math.floor(CONFIG.viewWidth * scale) + 'px';
  canvas.style.height = Math.floor(CONFIG.viewHeight * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// A handle for automated play-testing: the live game state, read-only from
// outside. The game never reads it back; it only lets a test ask what happened.
window.__helio = { get game() { return game; } };

requestAnimationFrame(frame);
