// Deterministic random numbers and value noise, so every visitor sees the same town.
export function createRandom(seed) {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const fade = (t) => t * t * (3 - 2 * t);

export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = fade(x - ix), fy = fade(y - iy);
  const top = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * fx;
  const low = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * fx;
  return top + (low - top) * fy;
}

export function fbm(x, y, octaves = 4) {
  let sum = 0, amp = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * f + i * 17.3, y * f - i * 9.1);
    amp *= 0.5;
    f *= 2.03;
  }
  return sum;
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smoothstep = (a, b, v) => fade(clamp((v - a) / (b - a)));
