// HELIO DRIFT — scanning and the discovery log. One job: what a scan finds,
// and the record of it. A scan is the game's verb: approach a body, scan it,
// and the find changes the next move — crystal toward the win, an artefact
// that opens the outer sector, a cache that buys more flying time.

import { CONFIG } from './config.js';
import { bodiesInScanRange, surveyPercent } from './world.js';

export function makeLog() {
  return [];
}

// A log line. time is the mission clock reading when it happened, so the log
// reads like a survey record, not a chat.
export function addLog(log, clockSeconds, text, kind) {
  const minutes = Math.floor(clockSeconds / 60);
  const seconds = Math.floor(clockSeconds % 60);
  const stamp = 'T-' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
  log.push({ stamp, text, kind: kind || 'info' });
  if (log.length > 9) log.shift();
  return log[log.length - 1];
}

// Scan from the ship's position. Costs fuel; finds every unscanned body in
// range and returns what was found, so the caller can banner it and play sound.
export function runScan(world, ship, log, clockSeconds) {
  if (ship.fuel < CONFIG.scanFuelCost) {
    addLog(log, clockSeconds, 'SCAN FAILED — fuel too low to run the array.', 'bad');
    return { found: [], fuelSpent: 0, empty: true };
  }
  ship.fuel = Math.max(0, ship.fuel - CONFIG.scanFuelCost);
  const inRange = bodiesInScanRange(world, ship.x, ship.y);
  const found = [];
  for (const body of inRange) {
    if (body.scanned) continue;
    body.scanned = true;
    found.push(body);
  }
  if (found.length === 0) {
    addLog(log, clockSeconds, 'Scan complete — nothing new in range.', 'info');
    return { found, fuelSpent: CONFIG.scanFuelCost, empty: true };
  }
  return { found, fuelSpent: CONFIG.scanFuelCost, empty: false };
}

// Turn a scanned body into its haul and its log lines. Returns the crystal
// gained and any fuel bonus, and writes the discovery into the log.
export function resolveDiscovery(body, ship, log, clockSeconds, state) {
  let crystal = 0;
  let fuelBonus = 0;
  if (body.kind === 'artifact' || body.kind === 'dark') {
    addLog(log, clockSeconds, 'ARTEFACT at ' + body.name + ' — outer charts unlocked, +25 He-3.', 'good');
    fuelBonus = CONFIG.artifactFuelBonus;
    state.outerUnlocked = true;
  } else if (body.kind === 'cache') {
    addLog(log, clockSeconds, 'DERELICT CACHE cracked — salvaged +30 He-3.', 'good');
    fuelBonus = CONFIG.cacheFuelBonus;
  } else if (body.kind === 'anomaly') {
    addLog(log, clockSeconds, 'SIGNAL ANOMALY logged — the pulse points outward. +1 Xenocrystal.', 'good');
    crystal = body.crystal;
  } else if (body.kind === 'field') {
    addLog(log, clockSeconds, 'CRYSTAL FIELD surveyed — exposed veins, +' + body.crystal + ' Xenocrystal.', 'good');
    crystal = body.crystal;
  } else {
    addLog(log, clockSeconds, body.name + ' surveyed — ' + body.detail + '. +' + body.crystal + ' Xenocrystal.', 'good');
    crystal = body.crystal;
  }
  if (fuelBonus > 0) {
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + fuelBonus);
  }
  return { crystal, fuelBonus };
}

// One-line objective text for the HUD, from the live state.
export function objectiveText(state) {
  if (state.xenocrystal >= CONFIG.xenocrystalTarget) {
    return 'HAUL READY — dock at HELIO ANCHORAGE to bank it';
  }
  return 'Survey ' + state.survey + '%  ·  Xenocrystal ' + state.xenocrystal + '/' + CONFIG.xenocrystalTarget + '  ·  or survey 100%';
}

// Survey percent, recomputed from the world for the HUD.
export function currentSurvey(world) {
  return surveyPercent(world);
}
