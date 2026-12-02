// A tiny seeded random source (mulberry32): the same seed always plays the same game, which is
// what makes the screenshot scenes reproducible frame for frame.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** The stream's current position, and a way back to it (screenshot staging replays a run). */
  random.snapshot = () => state;
  random.restore = (snapshot) => { state = snapshot >>> 0; };
  return random;
}

/** A float in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** An integer in [min, max] inclusive. */
export function intRange(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `list`, picked by the seeded source. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
