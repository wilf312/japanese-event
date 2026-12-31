// 節気ごとの音。1 つの節気は「きっかけの音・波・調べ・鳴き声・環境音」を持ち、環境音は次の節気の波が通るまで続く。
// addTerm を時刻をずらして重ねるだけで、一年を通した一本の音になる
import { Mix } from '../../core/synth.js';
import { ramp, rng, clamp01 } from '../../core/ease.js';
import { TERMS } from './terms.js';

const HIT = 2.8, TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12);
const RITSU = [0, 2, 5, 7, 9], RYO = [0, 2, 4, 7, 9], MINYO = [0, 3, 5, 7, 10], MIYAKO = [0, 1, 5, 7, 8];

// amb: 環境音 [種類, 強さ]、trig: きっかけ、calls: 鳴き声など [種類, 時刻, 強さ, 左右]
const S = {
  shokan: { mode: RITSU, amb: [['wind', .5]], trig: 'ice', calls: [['kiji', 8.35, 1, .35]], phrase: [[7.35, 62, .34], [7.5, 69, .3], [7.65, 74, .3], [7.95, 76, .3], [9.15, 81, .30], [9.2, 74, .24], [9.24, 57, .30]] },
  daikan: { mode: RITSU, amb: [['wind', .7]], trig: 'crack', calls: [['glint', 6.6, .8, 0]] },
  risshun: { mode: RYO, amb: [['wind', .35], ['water', .5]], trig: 'bloom', calls: [['uguisu', 7.7, 1, .4]] },
  usui: { mode: RYO, amb: [['rain', .7], ['water', .4]], trig: 'drop', calls: [] },
  keichitsu: { mode: RYO, amb: [['wind', .3], ['water', .5]], trig: 'buzz', calls: [['tweet', 6.3, .5, -.5], ['tweet', 8.7, .6, .3]] },
  shunbun: { mode: RYO, amb: [['water', .5], ['wind', .25]], trig: 'bloom', calls: [['chun', 6.9, .8, .2], ['chun', 8.4, 1, .1], ['chun', 9.3, .7, .25]] },
  seimei: { mode: RYO, amb: [['wind', .5], ['water', .5]], trig: 'petal', calls: [['swallow', 7.0, .9, -.3], ['swallow', 8.8, .8, .5]] },
  kokuu: { mode: RYO, amb: [['rain', .45], ['water', .4]], trig: 'bloom', calls: [['tweet', 8.6, .5, -.4]] },
  rikka: { mode: MINYO, amb: [['wind', .8], ['water', .4]], trig: 'splash', calls: [['kero', .9, 1, 0], ['kero', 1.5, 1, .05], ['flutter', 5.2, .8, .3], ['kero', 9.1, .4, -.5]] },
  shoman: { mode: RYO, amb: [['wind', .7], ['rustle', .6]], trig: 'buzz', calls: [['lark', 6.4, .8, -.3]] },
  boshu: { mode: MINYO, amb: [['frogs', .8], ['water', .4]], trig: 'light', calls: [] },
  geshi: { mode: MINYO, amb: [['rain', .55], ['frogs', .25]], trig: 'drop', calls: [] },
  shosho: { mode: RYO, amb: [['water', .5], ['cricket', .25]], trig: 'star', calls: [['glint', 5.6, 1, 0], ['bamboo', 7.6, .7, .4]] },
  taisho: { mode: MINYO, amb: [['cicada', .8], ['wind', .3]], trig: 'furin', calls: [['furin', 8.0, .6, -.1], ['furin', 8.7, .4, -.1]] },
  risshu: { mode: MIYAKO, amb: [['water', .5], ['higurashi', .8]], trig: 'touch', calls: [] },
  'shosho-aki': { mode: MIYAKO, amb: [['cricket', .4], ['water', .4]], trig: 'spark', calls: [[4.9, 1], [5.7, 1], [6.6, .8], [7.5, 1.2], [8.2, 1], [8.7, .9], [9.2, .9], [10.1, 1.1], [10.8, .9], [11.6, 1], [12.5, .9], [13.6, .7]].map(([t, g], i) => ['boom', t, g, [-.4, .4, -.6, .1, -.5, .5][i % 6]]) },
  hakuro: { mode: MIYAKO, amb: [['cricket', .7], ['wind', .3]], trig: 'drop', calls: [['tweet', 8.5, .5, 0]] },
  shubun: { mode: MIYAKO, amb: [['cricket', .8], ['rustle', .4]], trig: 'bloom', calls: [['bell', 7.2, .9, 0]] },
  kanro: { mode: MIYAKO, amb: [['suzumushi', .8], ['cricket', .4]], trig: 'ring', calls: [['goose', 6.7, .8, -.4], ['goose', 7.9, .6, .1]] },
  soko: { mode: MIYAKO, amb: [['wind', .6], ['water', .5]], trig: 'petal', calls: [['rustle1', 7.2, .8, .2]] },
  ritto: { mode: RITSU, amb: [['wind', 1.2], ['rustle', .6]], trig: 'gust', calls: [] },
  shosetsu: { mode: RITSU, amb: [['wind', .4]], trig: 'crystal', calls: [['glint', 6.2, .4, 0]] },
  taisetsu: { mode: RITSU, amb: [['wind', .28]], trig: 'thud', calls: [['glint', 6.8, .35, 0]] },
  toji: { mode: RITSU, amb: [['wind', .45], ['water', .5]], trig: 'splash', calls: [['bell', 6.6, 1.1, 0]] },
};

// ── 声と物音
const chirp = (m, at, dur, f, g, pan, wet = 0.5) => { let p = 0; m.add(at, dur, (t) => { p += (TAU * f(t)) / 44100; return (Math.sin(p) + 0.22 * Math.sin(2 * p)) * Math.min(1, t * 160) * Math.min(1, (dur - t) * 60); }, { gain: g, pan, wet }); };
const glass = (m, at, f, g, pan, dur = 2.4) => m.add(at, dur, (t) => (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 6)) * Math.exp(-t * 2.4) * Math.min(1, t * 300), { gain: g, pan, wet: 0.6 });
const CALL = {
  kiji(m, at, g, pan) { [0, 0.27].forEach((d, i) => { const D = i ? 0.2 : 0.3; let p = 0; m.add(at + d, D, (t) => { const f = 1050 + 420 * Math.sin(Math.min(1, t * 9) * Math.PI * 0.62) - 420 * t; p += (TAU * f) / 44100; return (Math.sin(p) + 0.7 * Math.sin(2 * p + 0.4) + 0.5 * Math.sin(3 * p) + 0.25 * Math.sin(4 * p)) * (0.75 + 0.25 * Math.sin(TAU * 92 * t)) * Math.min(1, t * 90) * Math.min(1, (D - t) * 16); }, { gain: (i ? 0.13 : 0.17) * g, pan, wet: 0.5 }); });
    m.noise(at + 0.43, 0.7, (t) => Math.max(0, Math.sin(TAU * 23.5 * t)) ** 2 * ramp(t, 0, 0.08) * (1 - ramp(t, 0.5, 0.7)), () => 300, 0.55 * g, { q: 1, seed: 30, pan: () => pan }); },
  uguisu(m, at, g, pan) { chirp(m, at, 0.95, (t) => 1720 + 14 * Math.sin(t * 34), 0.07 * g, pan, 0.8); chirp(m, at + 1.0, 0.09, (t) => 2300 + 9000 * t, 0.10 * g, pan, 0.8); chirp(m, at + 1.11, 0.11, (t) => 3600 - 6000 * t, 0.10 * g, pan, 0.8); chirp(m, at + 1.24, 0.20, (t) => 2000 + 1500 * Math.sin(t * 16), 0.11 * g, pan, 0.8); },
  tweet(m, at, g, pan) { [0, 0.12, 0.26, 0.36].forEach((d, i) => chirp(m, at + d, 0.08, (t) => 4200 + 700 * Math.sin(i * 2) - 9000 * t * (i % 2 ? 1 : -1), 0.05 * g, pan)); },
  chun(m, at, g, pan) { [0, 0.17].forEach((d, i) => chirp(m, at + d, 0.075, (t) => 3500 + 14000 * t * (1 - t * 13) + 300 * i, 0.075 * g, pan)); },
  swallow(m, at, g, pan) { const r = rng(Math.round(at * 10)); for (let i = 0; i < 9; i++) { const f = 3400 + 2400 * r(), s = (r() - 0.5) * 24000; chirp(m, at + i * 0.075 + r() * 0.02, 0.05, (t) => f + s * t, 0.045 * g, pan); } },
  lark(m, at, g, pan) { const r = rng(9); for (let i = 0; i < 26; i++) { const f = 3000 + 2200 * r(), s = (r() - 0.4) * 20000; chirp(m, at + i * 0.105 + r() * 0.03, 0.06, (t) => f + s * t, 0.028 * g * (0.5 + 0.5 * r()), pan); } },
  kero(m, at, g, pan) { [0, 0.15, 0.30].forEach((d) => { let p = 0; m.add(at + d, 0.11, (t) => { p += (TAU * (620 + 260 * Math.sin(t * 28))) / 44100; return (Math.sin(p) + 0.6 * Math.sin(2 * p) + 0.4 * Math.sin(3 * p)) * (0.4 + 0.6 * Math.max(0, Math.sin(TAU * 78 * t))) * Math.sin((Math.PI * t) / 0.11); }, { gain: 0.13 * g, pan, wet: 0.35 }); }); },
  goose(m, at, g, pan) { [0, 0.34, 0.86].forEach((d, i) => { let p = 0; m.add(at + d, 0.24, (t) => { p += (TAU * (560 + 150 * Math.sin(t * 13) + 40 * i)) / 44100; return (Math.sin(p) + 0.8 * Math.sin(2 * p) + 0.6 * Math.sin(3 * p) + 0.3 * Math.sin(5 * p)) * Math.sin((Math.PI * t) / 0.24) ** 0.7; }, { gain: 0.05 * g, pan: pan + i * 0.1, wet: 0.95 }); }); },
  flutter(m, at, g, pan) { m.noise(at, 4.6, (t) => ramp(t, 0, 0.8) * (1 - ramp(t, 3.4, 4.6)) * (0.35 + 0.65 * Math.max(0, Math.sin(t * 17 + 2 * Math.sin(t * 3.1))) ** 2), () => 420, 0.16 * g, { q: 1.1, seed: 44, pan: () => pan }); },
  rustle1(m, at, g, pan) { m.noise(at, 1.6, (t) => ramp(t, 0, 0.3) * (1 - ramp(t, 0.8, 1.6)) * (0.5 + 0.5 * Math.sin(t * 31)), () => 3800, 0.05 * g, { q: 0.8, seed: 46, pan: () => pan }); },
  bamboo(m, at, g, pan) { m.noise(at, 2.2, (t) => ramp(t, 0, 0.6) * (1 - ramp(t, 1.1, 2.2)) * (0.6 + 0.4 * Math.sin(t * 23)), () => 4600, 0.045 * g, { q: 0.9, seed: 47, pan: () => pan }); },
  glint(m, at, g) { const r = rng(Math.round(at * 100)); for (let i = 0; i < 26; i++) glass(m, at + 2.8 * r(), 2400 + 3800 * r(), 0.014 * g * (0.4 + r()), r() * 1.6 - 0.8, 0.9); },
  furin(m, at, g, pan) { [[2637, 1], [2637 * 2.32, 0.45], [2637 * 4.25, 0.2]].forEach(([f, a]) => m.add(at, 2.6, (t) => Math.sin(TAU * f * t + 0.3 * Math.sin(TAU * 5 * t)) * Math.exp(-t * (1.5 + f / 4200)) * Math.min(1, t * 900), { gain: 0.10 * g * a, pan, wet: 0.7 })); },
  bell(m, at, g) { m.bell(at, 131, 0.20 * g, 8); },
  boom(m, at, g, pan) { const D = at + 0.42; m.add(D, 1.6, (t) => Math.sin(TAU * (46 * t + 2.6 * (1 - Math.exp(-t * 20)))) * Math.exp(-t * 3.6) * Math.min(1, t * 400), { gain: 0.42 * g, pan: pan * 0.6, wet: 0.8 }); m.noise(D, 0.9, (t) => Math.exp(-t * 7), () => 260, 0.45 * g, { q: 0.8, seed: Math.round(at * 10), pan: () => pan }); m.noise(D + 0.55, 1.2, (t) => (Math.sin(t * 610) > 0.86 ? 1 : 0.05) * Math.exp(-t * 2.6), () => 5200, 0.05 * g, { q: 0.8, seed: Math.round(at * 11), pan: () => pan });
    chirp(m, at - 1.25, 1.05, (t) => 1100 + 700 * t, 0.010 * g, pan, 0.8); },
};
const drop = (m, at, g = 0.6) => m.add(at, 0.35, (t) => Math.sin(TAU * (620 * t + 1500 * t * t)) * Math.exp(-t * 15), { gain: g, wet: 0.7 });
const TRIG = {
  drop(m, a) { drop(m, a + HIT); },
  petal(m, a) { m.noise(a + 1.3, 1.6, (t) => Math.sin((Math.PI * t) / 1.6) ** 2, (t) => 1500 + 700 * Math.sin(t * 7), 0.03, { q: 1.4, seed: 60 }); drop(m, a + HIT, 0.22); },
  touch(m, a) { TRIG.buzz(m, a, null, 0.4); drop(m, a + HIT, 0.4); drop(m, a + HIT + 0.09, 0.16); },
  ice(m, a) { drop(m, a + HIT); const r = rng(17);
    for (let i = 0; i < 150; i++) { const u = r(), t0 = a + HIT + 0.12 + 4.0 * u ** 0.75, f = 1900 + 5200 * r(), g = 0.055 * (0.3 + r()) * (1 - 0.6 * u); m.add(t0, 0.09, (t) => Math.sin(TAU * f * t) * Math.exp(-t * (70 + 60 * u)), { gain: g, pan: r() * 1.6 - 0.8, wet: 0.45 }); }
    TRIG.sing(m, a, 1); },
  // 湖が鳴く:広い氷を割れ目が走ると、高い音が先に届いて「ピューン」と下がって聞こえる
  sing(m, a, k, list = [[4.15, 0.34, -0.6], [4.75, 0.42, 0.5], [5.25, 0.36, -0.2], [5.95, 0.24, 0.7]]) { list.forEach(([at, g, pan], i) => { let ph = 0; m.add(a + at, 0.9, (t) => { ph += (TAU * (150 + (3800 - i * 300) * Math.exp(-t * 13))) / 44100; return Math.sin(ph) * Math.exp(-t * 5.5) * Math.min(1, t * 900); }, { gain: g * 0.65 * k, pan, wet: 0.75 }); }); },
  crack(m, a) { TRIG.sing(m, a, 1, [[1.5, 0.12, 0.3], [2.35, 0.2, -0.2], [HIT, 0.5, 0], [3.25, 0.45, -0.3], [3.7, 0.42, 0.3], [4.3, 0.36, -0.5], [5.0, 0.28, 0.4]]); m.add(a + HIT, 1.2, (t) => Math.sin(TAU * (54 * t + 2 * (1 - Math.exp(-t * 18)))) * Math.exp(-t * 4), { gain: 0.5, wet: 0.5 }); m.noise(a + HIT, 2.6, (t) => (Math.sin(t * 143 + 5 * Math.sin(t * 31)) > 0.7 ? 1 : 0.12) * Math.exp(-t * 1.3), (t) => 1700 - 300 * t, 0.17, { q: 1.2, seed: 61 }); },
  bloom(m, a, s) { [0, 2, 4, 5, 7].forEach((d, i) => glass(m, a + 1.6 + i * 0.24, hz(74 + s.mode[d % 5] + 12 * Math.floor(d / 5)), 0.045 + 0.012 * i, i / 3 - 0.6)); },
  buzz(m, a, s, k = 1) { let p = 0; m.add(a + HIT - 0.25, 1.1, (t) => { p += (TAU * (150 + 60 * t + 6 * Math.sin(t * 40))) / 44100; return (Math.sin(p) + 0.7 * Math.sin(2 * p) + 0.5 * Math.sin(3 * p) + 0.3 * Math.sin(4 * p)) * ramp(t, 0, 0.15) * (1 - ramp(t, 0.45, 1.1)); }, { gain: 0.05 * k, pan: 0.15, wet: 0.2 }); },
  splash(m, a) { drop(m, a + HIT, 0.5); drop(m, a + HIT + 0.11, 0.3); drop(m, a + HIT + 0.25, 0.18); m.noise(a + HIT, 0.7, (t) => Math.exp(-t * 7) * Math.min(1, t * 80), (t) => 1500 + 1700 * Math.exp(-t * 6), 0.42, { q: 0.8, seed: 62 }); },
  light(m, a, s) { [4, 2, 7, 9].forEach((d, i) => glass(m, a + HIT + i * 0.11, hz(86 + s.mode[d % 5] + 12 * Math.floor(d / 5) - 12), 0.06, 0.3 - i * 0.2)); },
  star(m, a) { m.noise(a + 1.5, 1.35, (t) => clamp01(t / 1.3) ** 2, (t) => 5200 - 3000 * (t / 1.35), 0.20, { q: 2.4, seed: 63, pan: (t) => -0.7 + 0.5 * t }); const r = rng(64); for (let i = 0; i < 30; i++) glass(m, a + 1.6 + 1.3 * r(), 3000 + 4000 * r(), 0.016 * r(), r() - 0.7, 0.6); TRIG.splash(m, a); },
  furin(m, a) { CALL.furin(m, a + 2.45, 0.5, 0); CALL.furin(m, a + HIT, 1.2, 0.05); CALL.furin(m, a + 3.35, 0.8, -0.05); CALL.furin(m, a + 4.1, 0.5, 0); },
  spark(m, a) { m.noise(a + 0.7, 1.4, (t) => (Math.sin(t * 471 + 9 * Math.sin(t * 57)) > 0.88 ? 1 : 0.06) * ramp(t, 0, 0.3), () => 5600, 0.16, { q: 0.7, seed: 65 }); m.noise(a + HIT, 0.5, (t) => Math.exp(-t * 9) * Math.min(1, t * 60), () => 4200, 0.30, { q: 0.7, seed: 66 }); drop(m, a + HIT, 0.25); },
  ring(m, a) { for (let k = 0; k < 2; k++) m.add(a + 1.75 + k * 1.45, 1.25, (t) => Math.sin(TAU * 4180 * t) * (0.5 + 0.5 * Math.sin(TAU * 27 * t)) * Math.sin((Math.PI * t) / 1.25) ** 0.8, { gain: 0.075, pan: 0.05, wet: 0.7 }); },
  gust(m, a) { m.noise(a + 0.6, 4.6, (t) => ramp(t, 0, 2.2) * (1 - ramp(t, 2.6, 4.6)), (t) => 380 + 900 * ramp(t, 0.3, 2.3) + 160 * Math.sin(t * 5), 0.42, { q: 2.6, seed: 67, pan: (t) => 0.6 * Math.sin(t * 2.2) }); m.noise(a + 0.9, 3.4, (t) => ramp(t, 0, 1) * (1 - ramp(t, 2.2, 3.4)) * (0.5 + 0.5 * Math.sin(t * 27)), () => 4200, 0.07, { q: 0.8, seed: 68 }); },
  crystal(m, a) { [98, 105, 110].forEach((n, i) => glass(m, a + HIT + i * 0.07, hz(n), 0.055, i * 0.3 - 0.3)); },
  thud(m, a) { m.noise(a + 2.0, 0.5, (t) => Math.sin((Math.PI * t) / 0.5), () => 2600, 0.05, { q: 0.8, seed: 69 }); m.add(a + HIT, 0.7, (t) => Math.sin(TAU * 58 * t) * Math.exp(-t * 9) * Math.min(1, t * 200), { gain: 0.42, wet: 0.25 }); m.noise(a + HIT, 0.9, (t) => Math.exp(-t * 6) * Math.min(1, t * 60), () => 900, 0.32, { q: 0.8, seed: 70 }); },
};
// ── 環境音。a から D 秒のあいだ、両端でなめらかに出入りする
const AMB = {
  wind(m, a, D, e, g, k) { m.noise(a, D, (t) => e(t) * (0.55 + 0.3 * Math.sin(t * 0.9 + k) + 0.15 * Math.sin(t * 2.3)), (t) => 420 + 150 * Math.sin(t * 0.7 + k), 0.085 * g, { q: 1.8, seed: 11 + k }); },
  water(m, a, D, e, g, k) { m.noise(a, D, (t) => e(t) * (0.5 + 0.5 * Math.sin(t * 3.1 + k)) ** 3, () => 900, 0.05 * g, { q: 1.4, seed: 21 + k }); },
  rain(m, a, D, e, g, k) { m.noise(a, D, (t) => e(t), () => 5200, 0.050 * g, { q: 0.6, seed: 31 + k }); m.noise(a, D, (t) => e(t), () => 1300, 0.035 * g, { q: 0.7, seed: 41 + k }); const r = rng(51 + k); for (let i = 0; i < 70; i++) { const at = r() * (D - 0.2), f = 900 + 1700 * r(), v = e(at); m.add(a + at, 0.09, (t) => Math.sin(TAU * (f * t + f * 4 * t * t)) * Math.exp(-t * 42), { gain: 0.045 * g * v * (0.3 + r()), pan: r() * 1.8 - 0.9, wet: 0.5 }); } },
  rustle(m, a, D, e, g, k) { m.noise(a, D, (t) => e(t) * (0.35 + 0.65 * Math.max(0, Math.sin(t * 1.3 + k)) ** 2) * (0.75 + 0.25 * Math.sin(t * 29)), () => 3900, 0.030 * g, { q: 0.8, seed: 81 + k }); },
  frogs(m, a, D, e, g, k) { const r = rng(91 + k); for (let i = 0; i < 46; i++) { const at = r() * (D - 0.5); CALL.kero(m, a + at, 0.30 * g * e(at) * (0.3 + 0.7 * r()), r() * 1.8 - 0.9); } },
  cricket(m, a, D, e, g, k) { for (const [f, w, pan, ph] of [[4350, 1.7, -0.6, 0], [4720, 1.35, 0.6, 1.4]]) m.add(a, D, (t) => Math.sin(TAU * f * t) * Math.max(0, Math.sin(TAU * 31 * t)) * Math.max(0, Math.sin(t * TAU / w + ph + k)) ** 0.7 * e(t), { gain: 0.016 * g, pan, wet: 0.35 }); },
  suzumushi(m, a, D, e, g, k) { for (const [f, w, pan, ph] of [[4180, 1.5, 0.2, 0], [4390, 1.9, -0.7, 2]]) m.add(a, D, (t) => { const u = ((t + ph) % w) / w; return Math.sin(TAU * f * t) * (0.5 + 0.5 * Math.sin(TAU * 27 * t)) * Math.sin(Math.PI * Math.min(1, u * 1.25)) * e(t); }, { gain: 0.030 * g, pan, wet: 0.6 }); void k; },
  cicada(m, a, D, e, g) { m.noise(a, D, (t) => e(t) * (0.7 + 0.3 * Math.sin(TAU * 46 * t)), () => 5400, 0.050 * g, { q: 5, seed: 95 }); m.add(a, D, (t) => { const u = (t % 2.6) / 2.6; return (Math.sin(TAU * 4050 * t) + 0.5 * Math.sin(TAU * 4170 * t)) * (0.35 + 0.65 * Math.abs(Math.sin(TAU * 58 * t))) * (0.35 + 0.65 * Math.max(0, Math.sin(TAU * 1.55 * t)) ** 0.6) * Math.sin(Math.PI * u) ** 0.4 * e(t); }, { gain: 0.026 * g, pan: -0.4, wet: 0.3 }); },
  higurashi(m, a, D, e, g) { for (const [t0, pan, f0] of [[0.4, -0.6, 3650], [3.6, 0.6, 3820], [6.6, -0.2, 3700]]) for (let i = 0; i < 19; i++) { const at = t0 + i * 0.155 * (1 - i * 0.012); if (at < D - 0.2) chirp(m, a + at, 0.12, (t) => f0 - 500 * t - i * 14, 0.034 * g * e(at) * Math.sin((Math.PI * (i + 1)) / 20) ** 0.6, pan, 0.7); } },
};

/** n 番目の節気の音を、時刻 a から m に重ねる */
function addTerm(m, n, a) {
  const T = TERMS[n], s = S[T.id], r = rng(500 + n), D = 11.9, e = (t) => ramp(t, 0, 2.0) * (1 - ramp(t, 10, 11.9));
  s.amb.forEach(([k, g], i) => AMB[k](m, a + 3.4, D, e, g, n * 3 + i));
  // 静かな始まり → きっかけ → 波
  m.koto(a + 0.25, hz(57), 0.20, -0.2, 3); m.koto(a + 1.15, hz(62 + s.mode[n % 2 ? 3 : 2]), 0.15, 0.2, 2.4);
  TRIG[s.trig](m, a, s);
  if (!['furin', 'crack'].includes(s.trig)) [2, 3, 5, 6, 7, 8, 10, 11].forEach((d, i) => glass(m, a + HIT + 0.05 + i * 0.13, hz(62 + s.mode[d % 5] + 12 * Math.floor(d / 5)), 0.075, i / 5 - 0.7));
  m.noise(a + HIT + 0.4, 3.8, (t) => ramp(t, 0, 2) * (1 - ramp(t, 2.3, 3.8)), (t) => 500 + 1900 * ramp(t, 0, 2.2), 0.12, { q: 1.1, seed: 8 });
  // 新しい節気の調べ
  const c = s.mode; m.sho(a + 5.9, 4.8, [69, 62 + 12, 62 + 12 + c[1], 62 + c[3] + 12, 62 + c[4] + 12].map(hz), 0.19);
  const ph = s.phrase ?? (() => { let d = 3 + Math.floor(r() * 2); const L = [7.35, 7.5 + 0.05 * r(), 7.72, 8.0 + 0.12 * r(), 8.55 + 0.2 * r()].map((t, i) => { d += i ? [1, 1, 2, -1, 1, -2][Math.floor(r() * 6)] : 0; d = Math.max(1, Math.min(9, d)); return [t, 62 + c[d % 5] + 12 * Math.floor(d / 5), 0.33 - 0.015 * i]; }); return [[7.35, 62, 0.26], ...L, [9.15, 74 + (r() < 0.5 ? 7 : 0), 0.30], [9.2, 74, 0.22], [9.24, 57, 0.28]]; })();
  ph.forEach(([t, k, g]) => m.koto(a + t, hz(k), g, (k - 70) / 22, 3.0));
  for (const [k, t, g, pan] of s.calls) CALL[k](m, a + t, g, pan);
}
/** 1 つの節気(10 秒)。前の節気の余韻も含む */
export function score(n, dur) { const m = new Mix(dur); addTerm(m, (n + 23) % 24, -10); addTerm(m, n, 0); return m.finish(0.5); }
/** 小寒から冬至まで続けた一年 */
export function yearScore(per = 10) { const m = new Mix(24 * per); addTerm(m, 23, -per); for (let n = 0; n < 24; n++) addTerm(m, n, n * per); return m.finish(1.6); }
