// WILDHOLLOW — a small seeded random source. The world is generated from one seed
// (from ?seed=N, or 7 when the page is opened plain), so a screenshot can be taken
// again from the same seed and show the same clearing, the same trees, the same rocks.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A number in [min, max), from the given source.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// A whole number in [min, max], from the given source.
export function int(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

// One element of an array, picked by the given source.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// The array shuffled in place, by the given source (Fisher-Yates).
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// A hash of a short string into a 32-bit seed, so a word can seed a world too.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
