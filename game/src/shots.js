// HELIO DRIFT — staged scenes for screenshots. One job: put the game into a
// fixed, readable state for each screenshot, with no randomness and no clock
// running. The screenshots are real renders of the game's own code — this file
// only chooses where the ship is, what the log holds and what the banner says,
// then freezes time so the frame is identical every time it is taken.

import { CONFIG } from './config.js';
import { addLog, currentSurvey } from './scan.js';

// A log line stamped at a fixed mission time, so staged logs never move.
function stagedLog(game, entries) {
  game.log.length = 0;
  for (const entry of entries) {
    addLog(game.log, entry.at, entry.text, entry.kind);
  }
}

// Mark bodies scanned by id, so the map and the survey figure agree.
function markScanned(game, ids) {
  for (const body of game.world.bodies) {
    body.scanned = ids.includes(body.id);
  }
  game.survey = currentSurvey(game.world);
}

// Freeze the frame: the clock stops and the banner holds mid-display.
// The scan pulse and nav target are staged by the caller after this runs.
function freezeFrame(game, bannerTitle, bannerSub) {
  game.timeMs = 4200;
  game.banner = { title: bannerTitle, sub: bannerSub, start: 1200, duration: 9000 };
  game.navTarget = null;
}

// Cover: the whole game in one frame — ship mid-flight with its trail, three
// labelled planets in view, the resource figures, and a log with finds in it.
function stageCover(game) {
  game.zoom = CONFIG.coverZoom;
  game.ship.x = 1300;
  game.ship.y = 1720;
  game.ship.vx = 120;
  game.ship.vy = -40;
  game.ship.angle = -0.4;
  game.ship.fuel = 78;
  game.ship.thrusting = { up: false, down: false, left: false, right: true };
  game.ship.trail = [];
  for (let i = 0; i < 40; i++) {
    game.ship.trail.push({ x: 1300 - i * 9, y: 1720 + i * 3, life: 1 - i / 45 });
  }
  game.xenocrystal = 5;
  game.clock = 462;
  markScanned(game, ['tarsis', 'lumen', 'signal']);
  stagedLog(game, [
    { at: 540, text: 'TARSIS surveyed — Rust dunes, old riverbeds. +2 Xenocrystal.', kind: 'good' },
    { at: 510, text: 'LUMEN REEF surveyed — Frozen brine seas. +2 Xenocrystal.', kind: 'good' },
    { at: 480, text: 'SIGNAL ANOMALY logged — the pulse points outward. +1 Xenocrystal.', kind: 'good' },
    { at: 462, text: 'KESTREL DEEP ahead — storm bands, helium rain. Rich ground.', kind: 'info' },
  ]);
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  freezeFrame(game, 'HELIO DRIFT', 'Survey the Vireo Reach — bank 10 Xenocrystal at HELIO ANCHORAGE');
  game.banner = null;
  game.navTarget = { x: 2750, y: 850 };
}

// Mid-flight: thrust burning, a scan pulse answering, route plotted.
function stageFlight(game) {
  game.zoom = CONFIG.cameraZoom;
  game.ship.x = 2400;
  game.ship.y = 1000;
  game.ship.vx = 210;
  game.ship.vy = -90;
  game.ship.angle = -0.45;
  game.ship.fuel = 64;
  game.ship.thrusting = { up: false, down: false, left: false, right: true };
  game.ship.trail = [];
  for (let i = 0; i < 40; i++) {
    game.ship.trail.push({ x: 2400 - i * 11, y: 1000 + i * 5, life: 1 - i / 45 });
  }
  game.xenocrystal = 5;
  game.clock = 370;
  markScanned(game, ['tarsis', 'lumen', 'signal']);
  stagedLog(game, [
    { at: 540, text: 'TARSIS surveyed — Rust dunes, old riverbeds. +2 Xenocrystal.', kind: 'good' },
    { at: 510, text: 'LUMEN REEF surveyed — Frozen brine seas. +2 Xenocrystal.', kind: 'good' },
    { at: 480, text: 'SIGNAL ANOMALY logged — the pulse points outward. +1 Xenocrystal.', kind: 'good' },
    { at: 370, text: 'KESTREL DEEP dead ahead — closing in.', kind: 'info' },
  ]);
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  freezeFrame(game, '', '');
  game.banner = null;
  game.scanPulse = { x: game.ship.x, y: game.ship.y, start: 3800 };
  game.navTarget = { x: 2750, y: 850 };
}

// Discovery: the moment a find lands — big banner, fresh log line on top.
function stageDiscovery(game) {
  game.zoom = CONFIG.cameraZoom;
  game.ship.x = 2560;
  game.ship.y = 750;
  game.ship.vx = 30;
  game.ship.vy = -10;
  game.ship.angle = -0.3;
  game.ship.fuel = 58;
  game.ship.thrusting = { up: false, down: false, left: false, right: false };
  game.ship.trail = [];
  for (let i = 0; i < 24; i++) {
    game.ship.trail.push({ x: 2560 - i * 6, y: 750 + i * 2, life: 1 - i / 30 });
  }
  game.xenocrystal = 8;
  game.clock = 312;
  markScanned(game, ['tarsis', 'lumen', 'signal', 'kestrel']);
  stagedLog(game, [
    { at: 540, text: 'TARSIS surveyed — Rust dunes, old riverbeds. +2 Xenocrystal.', kind: 'good' },
    { at: 510, text: 'LUMEN REEF surveyed — Frozen brine seas. +2 Xenocrystal.', kind: 'good' },
    { at: 480, text: 'SIGNAL ANOMALY logged — the pulse points outward. +1 Xenocrystal.', kind: 'good' },
    { at: 312, text: 'KESTREL DEEP surveyed — Storm bands, helium rain. +3 Xenocrystal.', kind: 'good' },
  ]);
  game.scanPulse = { x: game.ship.x, y: game.ship.y, start: 3800 };
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  freezeFrame(game, 'DISCOVERY — XENOCRYSTAL VEIN +3', 'KESTREL DEEP surveyed · haul now 8 of 10 · AUREL GATE glints further out');
}

// Late game: the outer sector, a full log, the survey nearly done.
function stageSurvey(game) {
  game.zoom = CONFIG.surveyZoom;
  game.ship.x = 3950;
  game.ship.y = 2150;
  game.ship.vx = 90;
  game.ship.vy = 60;
  game.ship.angle = 0.6;
  game.ship.fuel = 31;
  game.ship.thrusting = { up: true, down: false, left: false, right: false };
  game.ship.trail = [];
  for (let i = 0; i < 40; i++) {
    game.ship.trail.push({ x: 3950 - i * 7, y: 2150 - i * 5, life: 1 - i / 45 });
  }
  game.xenocrystal = 10;
  game.clock = 135;
  markScanned(game, ['tarsis', 'lumen', 'signal', 'kestrel', 'nyx', 'field']);
  stagedLog(game, [
    { at: 540, text: 'TARSIS surveyed — Rust dunes, old riverbeds. +2 Xenocrystal.', kind: 'good' },
    { at: 510, text: 'LUMEN REEF surveyed — Frozen brine seas. +2 Xenocrystal.', kind: 'good' },
    { at: 480, text: 'SIGNAL ANOMALY logged — the pulse points outward. +1 Xenocrystal.', kind: 'good' },
    { at: 312, text: 'KESTREL DEEP surveyed — Storm bands, helium rain. +3 Xenocrystal.', kind: 'good' },
    { at: 260, text: 'ARTEFACT at NYX HOLLOW — outer charts unlocked, +25 He-3.', kind: 'good' },
    { at: 210, text: 'CRYSTAL FIELD surveyed — exposed veins, +2 Xenocrystal.', kind: 'good' },
    { at: 135, text: 'Haul complete — 10 of 10. AUREL GATE ahead, then home.', kind: 'info' },
  ]);
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  freezeFrame(game, '', '');
  game.banner = null;
  game.navTarget = { x: 4550, y: 1450 };
}

// The scenes shots.json names. Unknown names leave the live game alone.
export const SHOT_STAGES = {
  cover: stageCover,
  flight: stageFlight,
  discovery: stageDiscovery,
  survey: stageSurvey,
};

export function applyShot(game, name) {
  const stage = SHOT_STAGES[name];
  if (!stage) return false;
  game.phase = 'playing';
  stage(game);
  return true;
}
