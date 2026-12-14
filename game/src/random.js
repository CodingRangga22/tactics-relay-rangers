// Seeded dice for battles: a mulberry32 stream whose whole state is one integer kept on the battle, so undo and replays roll the same numbers.

/** Advance `holder.rng` one step and return a float in [0, 1). */
export function nextRandom(holder) {
  let a = (holder.rng = (holder.rng + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Roll 1..100 on the battle's stream. */
export function rollPercent(holder) {
  return Math.floor(nextRandom(holder) * 100) + 1;
}

/** Mix a mission index into a campaign seed so every mission gets its own stream. */
export function mixSeed(seed, salt) {
  let h = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) | 0;
}
