/**
 * Integer hashing for deterministic, order-independent procedural generation.
 * hash(seed, x, y) always gives the same 32-bit value for the same inputs,
 * no matter which chunks were generated first.
 */
export function hash3(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ b, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16) ^ c, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x165667b1);
  h ^= h >>> 13;
  return h >>> 0;
}

/** Float in [0, 1) from three integers. */
export function hashFloat(a: number, b: number, c: number): number {
  return hash3(a, b, c) / 4294967296;
}

/** Smooth value noise in [0, 1), sampled at (x, y) with the given cell size. */
export function valueNoise(seed: number, x: number, y: number, cell: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = gx - x0;
  const ty = gy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const v00 = hashFloat(seed, x0, y0);
  const v10 = hashFloat(seed, x0 + 1, y0);
  const v01 = hashFloat(seed, x0, y0 + 1);
  const v11 = hashFloat(seed, x0 + 1, y0 + 1);
  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}
