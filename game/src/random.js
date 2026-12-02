// A small seeded random source (mulberry32) so the same seed always plays the same game:
// screenshots stage identically, and headless tests can replay a world exactly.

export function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    /** A float in [0, 1). */
    next,
    /** A float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** An integer in [min, max]. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** True with the given probability (0 to 1). */
    chance: (p) => next() < p,
    /** One element of `items`, uniformly. */
    pick: (items) => items[Math.floor(next() * items.length)],
    /** A random angle in radians. */
    angle: () => next() * Math.PI * 2,
  };
}
