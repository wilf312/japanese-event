// 書き出し用(scripts/render.mjs から操作される)
import * as scene from '#scene';
import { mount } from './core/player.js';
window.meta = scene.meta;
window.init = (w, h, quality) => { window.P = mount(document.getElementById('c'), scene, { quality, pixelRatio: 1 }); window.P.resize(w, h, 1); };
// 1 コマを sub 回に分けて描き、平均してモーションブラーにする
let acc, out, x, W, H;
window.frame = (t, sub, shutter, type) => {
  const c = document.getElementById('c');
  if (sub <= 1) { P.draw(t); return c.toDataURL(type, 0.95); }
  if (!acc) { W = c.width; H = c.height; acc = new Float32Array(W * H * 4); out = document.createElement('canvas'); out.width = W; out.height = H; x = out.getContext('2d', { willReadFrequently: true }); }
  acc.fill(0);
  for (let s = 0; s < sub; s++) { P.draw(t + (s / sub) * shutter); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, W, H).data; for (let i = 0; i < acc.length; i++) acc[i] += d[i] * d[i]; }
  const im = x.createImageData(W, H); for (let i = 0; i < acc.length; i++) im.data[i] = Math.sqrt(acc[i] / sub); x.putImageData(im, 0, 0);
  return out.toDataURL(type, 0.95);
};
// 音声を 16bit PCM(ステレオ)で返す
window.pcm = () => {
  const [L, R] = scene.audio(), d = new Int16Array(L.length * 2);
  for (let i = 0; i < L.length; i++) { d[i * 2] = L[i] * 32767; d[i * 2 + 1] = R[i] * 32767; }
  const b = new Uint8Array(d.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};
