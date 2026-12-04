// HELIO DRIFT — the survey ship. One job: thrust, drift and fuel.
// The ship has real inertia: thrust adds velocity, nothing stops it except a
// little drag, so every burn is a decision about where you will end up.
// Fuel is the game's clock in another form: burn carelessly and you strand.

import { CONFIG } from './config.js';

export function makeShip(startX, startY) {
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    // Facing angle, radians. The ship points where it last thrust.
    angle: -Math.PI / 2,
    fuel: CONFIG.fuelStart,
    // Which way the thrusters are firing right now, for the flame and the trail.
    thrusting: { up: false, down: false, left: false, right: false },
    trail: [],
  };
}

// One physics step. dt is seconds. thrust is {up, down, left, right} booleans.
// Returns the fuel burned this step, so the caller can log it if it wants.
export function stepShip(ship, thrust, dt) {
  let ax = 0;
  let ay = 0;
  if (thrust.up) ay -= 1;
  if (thrust.down) ay += 1;
  if (thrust.left) ax -= 1;
  if (thrust.right) ax += 1;

  let burned = 0;
  if ((ax !== 0 || ay !== 0) && ship.fuel > 0) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
    ship.vx += ax * CONFIG.thrustAccel * dt;
    ship.vy += ay * CONFIG.thrustAccel * dt;
    ship.angle = Math.atan2(ay, ax);
    burned = CONFIG.thrustFuelPerSecond * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
  }

  // Cap speed, then drift: velocity decays only a little, so the ship glides.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  const drag = Math.max(0, 1 - CONFIG.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The map has edges. Bounce softly off them instead of flying into the void.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CONFIG.worldWidth - 40) { ship.x = CONFIG.worldWidth - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CONFIG.worldHeight - 40) { ship.y = CONFIG.worldHeight - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  ship.thrusting = { up: thrust.up, down: thrust.down, left: thrust.left, right: thrust.right };
  return burned;
}

// Speed in world pixels per second, for the HUD and the dock check.
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// True while the ship is out of fuel and barely moving: stranded, game over.
export function isStranded(ship) {
  return ship.fuel <= 0 && shipSpeed(ship) < 12;
}

// Record an engine-trail point. The renderer draws the last few seconds of
// these as the visible drift line behind the ship.
export function pushTrail(ship, dt) {
  const thrusting = ship.thrusting.up || ship.thrusting.down || ship.thrusting.left || ship.thrusting.right;
  if (thrusting || shipSpeed(ship) > 40) {
    ship.trail.push({ x: ship.x, y: ship.y, life: 1 });
  }
  for (const point of ship.trail) point.life -= dt * 0.55;
  while (ship.trail.length > 0 && ship.trail[0].life <= 0) ship.trail.shift();
  if (ship.trail.length > 90) ship.trail.splice(0, ship.trail.length - 90);
}
