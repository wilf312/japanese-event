export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const lerp = (a, b, k) => a + (b - a) * k;
/** t が a→b の間に 0→1 へ滑らかに変化する */
export const ramp = (t, a, b) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const linear = (t, a, b) => clamp01((t - a) / (b - a));
export const easeOutBack = (x, s = 1.7) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
/** 減衰しながら揺れる(0 から始まり 0 に収束) */
export const ring = (t, freq, decay) => (t <= 0 ? 0 : Math.sin(t * freq * Math.PI * 2) * Math.exp(-t * decay));

/** 決定的な乱数(毎回同じ絵になる) */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 時刻つきキーフレームを C1 連続の 3 次エルミートで補間する。
 * keys: [[t, ...values], ...] → (t) => values[]
 */
export function track(keys) {
  const n = keys.length, dim = keys[0].length - 1;
  const m = keys.map((k, i) => {
    if (i === 0 || i === n - 1) return Array(dim).fill(0);
    return Array.from({ length: dim }, (_, d) => {
      const h0 = k[0] - keys[i - 1][0], h1 = keys[i + 1][0] - k[0];
      const s0 = (k[d + 1] - keys[i - 1][d + 1]) / h0, s1 = (keys[i + 1][d + 1] - k[d + 1]) / h1;
      return s0 * s1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1);
    });
  });
  return (t) => {
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], x = (t - keys[i][0]) / h, x2 = x * x, x3 = x2 * x;
    return m[i].map((_, d) =>
      (2 * x3 - 3 * x2 + 1) * keys[i][d + 1] + (x3 - 2 * x2 + x) * h * m[i][d] +
      (-2 * x3 + 3 * x2) * keys[i + 1][d + 1] + (x3 - x2) * h * m[i + 1][d]);
  };
}
