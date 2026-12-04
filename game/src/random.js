// HELIO DRIFT — seeded random numbers. One job: deterministic randomness.
// Every star, crater and wobble in the game comes from here, so the same seed
// always builds the same Vireo Reach. Gameplay logic never calls Math.random
// or Date.now; the clock that does advance is real time, not randomness.

// mulberry32: a small, fast, well-behaved seeded generator.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick a number in [min, max) from a generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one item from an array with a generator.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
