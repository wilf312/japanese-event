import { Mix } from '../../core/synth.js';
import { ramp } from '../../core/ease.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function score(dur, { HIT1, HIT2, flip }) {
  const m = new Mix(dur);
  // 雪の夜の風
  m.noise(0, dur, (t) => (0.5 + 0.3 * Math.sin(t * 1.1) + 0.2 * Math.sin(t * 2.7)) * ramp(t, 0, 0.8) * (1 - 0.75 * ramp(t, 7, 9)), (t) => 380 + 160 * Math.sin(t * 0.8), 0.05, { q: 2 });
  // 除夜の鐘:107 打目、108 打目
  m.bell(HIT1, 98, 0.62); m.bell(HIT2, 98, 1.0, 9.2); m.taiko(HIT2, 0.5);
  // 波が走る
  m.noise(HIT2, 4.2, (t) => ramp(t, 0, 1.3) * (1 - ramp(t, 1.5, 4.0)), (t) => 260 + 2600 * ramp(t, 0, 1.7) - 1500 * ramp(t, 1.8, 4), 0.2, { q: 1.1, seed: 8 });
  m.suzu(HIT2 + 0.05, 0.05, 4, 20, 1.5);
  // 6 が 7 に回る
  m.noise(flip - 0.1, 1.5, (t) => Math.sin(Math.PI * Math.min(1, t / 1.5)) * (0.5 + 0.5 * Math.sin(t * 26)), (t) => 900 + 700 * t, 0.16, { q: 2, seed: 12, pan: () => 0.4 });
  m.suzu(flip + 1.0, 0.09, 6, 16, 0.35); m.taiko(flip + 1.05, 0.34);
  // 夜明け:笙の和音と箏
  m.sho(7.9, 6.1, [69, 71, 74, 76, 78, 81].map(hz), 0.30);
  const gl = [50, 57, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
  gl.forEach((n, i) => m.koto(9.35 + 0.85 * (i / gl.length) ** 0.8, hz(n), 0.20 + i * 0.011, -0.5 + i / 13));
  m.taiko(10.35, 0.6); [38, 50, 57, 62, 66].forEach((n, i) => m.koto(10.35 + i * 0.018, hz(n), 0.42, i * 0.12 - 0.2, 3.6));
  // [時刻, 音, 強さ]
  [[10.95, 81, 0.2], [11.25, 78, 0.17], [11.55, 76, 0.18], [11.85, 74, 0.17], [12.15, 76, 0.2], [12.45, 71, 0.15], [12.6, 74, 0.24], [12.62, 62, 0.22], [12.64, 50, 0.24]].forEach(([t, n, g]) => m.koto(t, hz(n), g * 1.9, (n - 74) / 20, dur - t));
  m.suzu(10.4, 0.06, 2, 18, 0.9); m.suzu(12.6, 0.06, 3, 18, 0.7);
  return m.finish(0.9);
}
