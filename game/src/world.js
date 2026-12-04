// HELIO DRIFT — the world of Vireo Reach. One job: build the star map.
// Planets, anomalies, the home station and the background stars are all placed
// here from the fixed seed, so every player flies the same map. Names are
// original to this game. The outer sector (x past 3000) is richer than the
// inner one: going further pays, which is the map's whole bet.

import { CONFIG } from './config.js';
import { makeRng, range, pick } from './random.js';

// Bodies worth reaching. kind drives what a scan finds there.
const BODY_DEFS = [
  // Inner sector: close to home, modest hauls, safe to learn on.
  { id: 'tarsis', name: 'TARSIS', kind: 'rocky', x: 950, y: 1250, radius: 64, crystal: 2, color: '#c98a4b', detail: 'Rust dunes, old riverbeds' },
  { id: 'lumen', name: 'LUMEN REEF', kind: 'ice', x: 1450, y: 2450, radius: 58, crystal: 2, color: '#7fd4e8', detail: 'Frozen brine seas' },
  // Mid sector: the first real decision — far enough to cost fuel.
  { id: 'kestrel', name: 'KESTREL DEEP', kind: 'gas', x: 2750, y: 850, radius: 96, crystal: 3, color: '#d8a24a', detail: 'Storm bands, helium rain' },
  { id: 'signal', name: 'SIGNAL ANOMALY', kind: 'anomaly', x: 2350, y: 3050, radius: 34, crystal: 1, color: '#b78cff', detail: 'A repeating pulse, no source' },
  // Outer sector: rich, far, and where the artefacts live.
  { id: 'nyx', name: 'NYX HOLLOW', kind: 'dark', x: 3650, y: 2650, radius: 72, crystal: 0, color: '#5a5f8a', detail: 'An artefact sleeps here' },
  { id: 'aurel', name: 'AUREL GATE', kind: 'artifact', x: 4550, y: 1450, radius: 80, crystal: 3, color: '#e8c85a', detail: 'A ring older than the Reach' },
  { id: 'field', name: 'CRYSTAL FIELD', kind: 'field', x: 3300, y: 1750, radius: 40, crystal: 2, color: '#8cf2c8', detail: 'Raw xenocrystal, exposed' },
  { id: 'cache', name: 'DERELICT CACHE', kind: 'cache', x: 4300, y: 2900, radius: 36, crystal: 0, color: '#e8e8e8', detail: 'A dead freighter, tanks intact' },
];

export function buildWorld() {
  const rng = makeRng(CONFIG.seed);

  // Background stars: three parallax layers, each star a fixed point in the world.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 260 - layer * 60;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: range(rng, 0, CONFIG.worldWidth),
        y: range(rng, 0, CONFIG.worldHeight),
        size: range(rng, 0.6, 1.6 + layer * 0.7),
        brightness: range(rng, 0.35, 1),
        layer,
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
  }

  // Nebula blobs: big soft colour washes so the void reads as places, not black.
  const nebulae = [];
  const nebulaColors = ['#1d2f5e', '#3a1d4e', '#0f3a3a', '#4e2a1d'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: range(rng, 0, CONFIG.worldWidth),
      y: range(rng, 0, CONFIG.worldHeight),
      radius: range(rng, 320, 640),
      color: pick(rng, nebulaColors),
    });
  }

  // Bodies: hand-placed design, with a seeded jitter so no two reads differ
  // and a seeded crater pattern each body keeps.
  const bodies = BODY_DEFS.map((def) => {
    const craters = [];
    const craterCount = def.kind === 'gas' ? 0 : 5 + Math.floor(rng() * 4);
    for (let i = 0; i < craterCount; i++) {
      craters.push({
        angle: range(rng, 0, Math.PI * 2),
        dist: range(rng, 0.15, 0.75),
        size: range(rng, 0.08, 0.22),
      });
    }
    return {
      ...def,
      x: def.x + range(rng, -24, 24),
      y: def.y + range(rng, -24, 24),
      scanned: false,
      craters,
    };
  });

  // The home station, where the survey starts and where a haul is banked.
  const station = {
    id: 'anchorage',
    name: 'HELIO ANCHORAGE',
    x: 420,
    y: 1800,
    radius: 46,
  };

  return { stars, nebulae, bodies, station, rng };
}

// Bodies close enough to scan from a position.
export function bodiesInScanRange(world, x, y) {
  return world.bodies.filter((body) => {
    const dx = body.x - x;
    const dy = body.y - y;
    return Math.hypot(dx, dy) <= CONFIG.scanRange + body.radius;
  });
}

// Distance from a point to the station, for the dock check.
export function distanceToStation(world, x, y) {
  return Math.hypot(world.station.x - x, world.station.y - y);
}

// Survey progress: the share of scannable bodies already scanned.
export function surveyPercent(world) {
  const scanned = world.bodies.filter((body) => body.scanned).length;
  return Math.round((scanned / world.bodies.length) * 100);
}
