// 音源ファイルを使わない小さなシンセ。ブラウザと書き出しで同じ波形になる
import { rng } from './ease.js';
export const SR = 44100;

export class Mix {
  constructor(sec) { this.n = Math.ceil(sec * SR); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); this.wl = new Float32Array(this.n); this.wr = new Float32Array(this.n); }
  /** fn(経過秒, サンプル番号) を at 秒から dur 秒間、加算する */
  add(at, dur, fn, { gain = 1, pan = 0, wet = 0.2 } = {}) {
    const s = Math.round(at * SR), m = Math.min(this.n - s, Math.round(dur * SR)), l = Math.cos((pan + 1) * Math.PI / 4) * gain, r = Math.sin((pan + 1) * Math.PI / 4) * gain;
    for (let i = 0; i < m; i++) { const v = fn(i / SR, i); if (s + i < 0) continue; // 0 秒より前から鳴っている音は、途中の状態から聞こえる
      this.L[s + i] += v * l; this.R[s + i] += v * r; this.wl[s + i] += v * l * wet; this.wr[s + i] += v * r * wet; }
  }
  /** 梵鐘。うなり(わずかにずれた 2 音)つきの倍音で鳴らす */
  bell(at, f, gain, dur = 9) {
    const P = [[1, 1, 0.34, 0.7], [2.01, 0.62, 0.55, 1.1], [2.87, 0.34, 0.9, 0.5], [3.93, 0.26, 1.3, 1.7], [5.2, 0.17, 2.2, 2.3], [6.61, 0.12, 3.4, 1.2], [8.3, 0.08, 5, 3], [11.4, 0.05, 8, 2]];
    this.add(at, dur, (t) => { let v = 0; for (const [r, a, d, b] of P) { const w = 2 * Math.PI * f * r * t; v += a * Math.exp(-t * d) * (Math.sin(w) + 0.55 * Math.sin(w + 2 * Math.PI * b * t + 0.4)); }
      return v * (1 - Math.exp(-t * 900)) * 0.42; }, { gain, wet: 0.32 });
    const r = rng(5); let y = 0;
    this.add(at, 0.16, (t) => { y += ((r() * 2 - 1) - y) * 0.09; return y * Math.exp(-t * 34) * 2.6; }, { gain, wet: 0.3 });
  }
  /** 箏(Karplus–Strong) */
  koto(at, f, gain, pan = 0, dur = 3.2) {
    const N = SR / f, len = Math.ceil(N) + 2, b = new Float32Array(len), r = rng(Math.round(f * 7)); let p = 0, last = 0;
    for (let i = 0; i < len; i++) b[i] = (r() * 2 - 1) * (i / len < 0.5 ? 1 : 0.6);
    for (let i = 1; i < len; i++) b[i] = b[i] * 0.6 + b[i - 1] * 0.4;
    this.add(at, dur, (t) => { const q = p - N; let rd = ((q % len) + len) % len; const i0 = Math.floor(rd), fr = rd - i0, v = b[i0] * (1 - fr) + b[(i0 + 1) % len] * fr;
      const o = (v * 0.62 + last * 0.38) * 0.9975; last = v; b[p % len] = o; p++; return v * Math.min(1, t * 700) * Math.min(1, (dur - t) * 5); }, { gain, pan, wet: 0.35 });
  }
  /** 笙:息で膨らむ持続和音 */
  sho(at, dur, freqs, gain) {
    freqs.forEach((f, k) => this.add(at + k * 0.09, dur - k * 0.09, (t) => {
      const e = Math.sin(Math.PI * Math.min(1, Math.max(0, t / dur)) ** 0.75) ** 1.3, w = 2 * Math.PI * f * t + 0.12 * Math.sin(t * 4.1 + k);
      return e * (Math.sin(w) + 0.38 * Math.sin(2 * w) + 0.24 * Math.sin(3 * w) + 0.12 * Math.sin(5 * w)) * 0.12; }, { gain, pan: (k / (freqs.length - 1) - 0.5) * 0.9, wet: 0.4 }));
  }
  taiko(at, gain) {
    const r = rng(9); let y = 0;
    this.add(at, 1.4, (t) => { y += ((r() * 2 - 1) - y) * 0.2; return Math.sin(2 * Math.PI * (62 * t + 3.2 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 4.2) + y * Math.exp(-t * 60) * 0.9; }, { gain, wet: 0.3 });
  }
  suzu(at, gain, seed = 1, n = 14, spread = 0.5) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) { const f = 3200 + r() * 4200, o = r() ** 1.5 * spread; this.add(at + o, 0.5, (t) => Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 13), { gain: gain * (0.3 + r() * 0.7), pan: r() * 1.6 - 0.8, wet: 0.5 }); }
  }
  /** 帯域ノイズ。env(t) 音量、cut(t) 中心周波数 */
  noise(at, dur, env, cut, gain, { q = 1.2, seed = 3, pan = () => 0 } = {}) {
    for (const side of [0, 1]) {
      const r = rng(seed + side * 100); let lo = 0, bd = 0;
      this.add(at, dur, (t) => { const f = 2 * Math.sin(Math.PI * Math.min(0.22, cut(t) / SR)); lo += f * bd; const hi = (r() * 2 - 1) - lo - bd / q; bd += f * hi; return bd * env(t) * (side ? 1 + pan(t) : 1 - pan(t)); }, { gain, pan: side ? 0.8 : -0.8, wet: 0.15 });
    }
  }
  /** 残響を足して音量を整える */
  finish(fadeOut = 0.5) {
    for (const [dry, wet, k] of [[this.L, this.wl, 0], [this.R, this.wr, 23]]) {
      let s = new Float32Array(this.n);
      for (const [d, g] of [[1557, 0.84], [1617, 0.835], [1991, 0.82], [2377, 0.80], [2731, 0.785], [3203, 0.77]]) {
        const D = Math.round((d + k) * 1.35), b = new Float32Array(D); let lp = 0;
        for (let i = 0, p = 0; i < this.n; i++, p = (p + 1) % D) { const o = b[p]; lp += (o - lp) * 0.55; b[p] = wet[i] + lp * g; s[i] += o * 0.22; }
      }
      for (const d of [225, 556]) { const D = d + k, b = new Float32Array(D); for (let i = 0, p = 0; i < this.n; i++, p = (p + 1) % D) { const o = b[p], v = s[i] + o * 0.5; b[p] = v; s[i] = o - v * 0.5; } }
      for (let i = 0; i < this.n; i++) dry[i] += s[i];
    }
    let pk = 0; for (let i = 0; i < this.n; i++) pk = Math.max(pk, Math.abs(this.L[i]), Math.abs(this.R[i]));
    const g = 1.5 / pk, F = fadeOut * SR;
    for (const c of [this.L, this.R]) for (let i = 0; i < this.n; i++) c[i] = Math.tanh(c[i] * g) * 0.94 * Math.min(1, (this.n - i) / F);
    return [this.L, this.R];
  }
}
