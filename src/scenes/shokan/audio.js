import { Mix } from '../../core/synth.js';
import { ramp, rng } from '../../core/ease.js';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function score(dur, { HIT, CALLS, WHIRR }) {
  const m = new Mix(dur), r = rng(17);
  // 宵の水辺:風とさざ波
  m.noise(0, dur, (t) => (0.55 + 0.3 * Math.sin(t * 0.9)) * (1 - 0.55 * ramp(t, 3, 6)), (t) => 420 + 140 * Math.sin(t * 0.7), 0.05, { q: 1.8 });
  m.noise(0, 4, (t) => (0.5 + 0.5 * Math.sin(t * 3.1)) ** 3 * (1 - ramp(t, 2.6, 3.4)), () => 900, 0.035, { q: 1.4, seed: 21 });
  m.koto(0.25, hz(57), 0.22, -0.2, 3); m.koto(1.15, hz(64), 0.16, 0.2, 2.4);
  // しずくが落ちる:一瞬の静けさのあと、ぽちゃん
  m.add(HIT, 0.35, (t) => Math.sin(2 * Math.PI * (620 * t + 1500 * t * t)) * Math.exp(-t * 15), { gain: 0.6, wet: 0.7 });
  // 氷が張る:細かな結晶音が駆け上がる
  for (let i = 0; i < 150; i++) { const u = r(), at = HIT + 0.12 + 4.0 * u ** 0.75, f = 1900 + 5200 * r(), g = 0.055 * (0.3 + r()) * (1 - 0.6 * u); m.add(at, 0.09, (t) => Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (70 + 60 * u)), { gain: g, pan: r() * 1.6 - 0.8, wet: 0.45 }); }
  [74, 76, 81, 83, 86, 88, 93, 95].forEach((n, i) => m.add(HIT + 0.05 + i * 0.13, 2.4, (t) => (Math.sin(2 * Math.PI * hz(n) * t) + 0.35 * Math.sin(2 * Math.PI * hz(n) * 2.76 * t) * Math.exp(-t * 6)) * Math.exp(-t * 2.4) * Math.min(1, t * 300), { gain: 0.085, pan: i / 5 - 0.7, wet: 0.6 }));
  // 湖が鳴く:広い氷を割れ目が走ると、高い音が先に届いて「ピューン」と下がって聞こえる
  [[4.15, 0.34, -0.6], [4.75, 0.42, 0.5], [5.25, 0.36, -0.2], [5.95, 0.24, 0.7]].forEach(([at, g, pan], k) => { let ph = 0; m.add(at, 0.9, (t) => { ph += (2 * Math.PI * (150 + (3800 - k * 300) * Math.exp(-t * 13))) / 44100; return Math.sin(ph) * Math.exp(-t * 5.5) * Math.min(1, t * 900); }, { gain: g * 0.65, pan, wet: 0.75 }); });
  m.noise(HIT + 0.4, 3.8, (t) => ramp(t, 0, 2) * (1 - ramp(t, 2.3, 3.8)), (t) => 500 + 1900 * ramp(t, 0, 2.2), 0.13, { q: 1.1, seed: 8 });
  // 寒の朝
  m.sho(5.9, 4.1, [69, 74, 76, 81, 83].map(hz), 0.20);
  [[7.35, 62, 0.34], [7.5, 69, 0.3], [7.65, 74, 0.3], [7.95, 76, 0.3], [9.15, 81, 0.30], [9.2, 74, 0.24], [9.24, 57, 0.30]].forEach(([t, n, g]) => m.koto(t, hz(n), g, (n - 70) / 22, dur - t));
  // 雉「ケーン、ケン」とほろ打ち
  CALLS.forEach((at, i) => { let p = 0; m.add(at, i ? 0.2 : 0.3, (t) => { const f = 1050 + 420 * Math.sin(Math.min(1, t * 9) * Math.PI * 0.62) - 420 * t; p += (2 * Math.PI * f) / 44100; const e = Math.min(1, t * 90) * Math.min(1, ((i ? 0.2 : 0.3) - t) * 16); return (Math.sin(p) + 0.7 * Math.sin(2 * p + 0.4) + 0.5 * Math.sin(3 * p) + 0.25 * Math.sin(4 * p)) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 92 * t)) * e; }, { gain: i ? 0.13 : 0.17, pan: 0.35, wet: 0.5 }); });
  m.noise(WHIRR, 0.7, (t) => Math.max(0, Math.sin(2 * Math.PI * 23.5 * t)) ** 2 * ramp(t, 0, 0.08) * (1 - ramp(t, 0.5, 0.7)), () => 300, 0.55, { q: 1, seed: 30, pan: () => 0.35 });
  return m.finish(0.6);
}
