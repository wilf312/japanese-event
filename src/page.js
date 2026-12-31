// 鑑賞用ページ
import * as scene from '#scene';
import { mount, toAudioBuffer } from './core/player.js';

const $ = (id) => document.getElementById(id), D = scene.meta.duration, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(screen.width, screen.height) < 600;
let q = small ? 0.6 : 1, P, t = 0, playing = false, last = 0, slow = 0, pr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.25);
let ctx, buf, src, sound = false, t0 = 0;

const fit = () => { const r = $('stage').getBoundingClientRect(); if (r.width && r.height) P.resize(r.width, r.height, pr); };
const ui = () => {
  $('play').textContent = playing ? '一時停止' : t >= D ? 'もう一度' : '再生';
  $('sound').textContent = sound ? '音を消す' : '音を出す'; $('sound').setAttribute('aria-pressed', sound);
};
const stopSrc = () => { try { src?.stop(); } catch { /* 停止済み */ } src = null; };
function startSrc() {
  stopSrc(); if (!sound || !playing || t >= D) return;
  src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start(0, t); t0 = ctx.currentTime - t;
}
function seek(v) { t = Math.max(0, Math.min(D, v)); startSrc(); draw(); }
function setPlay(on) { if (on && t >= D) t = 0; playing = on; last = 0; on ? startSrc() : stopSrc(); ui(); }
function draw() { P.draw(Math.min(t, D - 0.001)); $('seek').value = t; }

function loop(now) {
  requestAnimationFrame(loop);
  if (!playing) return;
  const dt = last ? (now - last) / 1000 : 0; last = now;
  t = src ? ctx.currentTime - t0 : t + Math.min(dt, 0.1);
  // 重い端末では解像度を下げて滑らかさを優先
  slow = dt > 0.045 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 14 && pr > 0.55) { pr *= 0.78; slow = 0; fit(); }
  if (t >= D) { t = D; setPlay(false); }
  draw();
}

try {
  P = mount($('c'), scene, { quality: q });
  $('seek').max = D;
  new ResizeObserver(() => { fit(); draw(); }).observe($('stage'));
  fit(); t = still ? scene.meta.poster : 0; draw();
  $('wait').remove();
  $('play').onclick = () => setPlay(!playing); $('c').onclick = () => setPlay(!playing);
  $('seek').oninput = (e) => seek(+e.target.value);
  $('sound').onclick = async () => {
    try {
      ctx ??= new AudioContext(); await ctx.resume(); buf ??= toAudioBuffer(ctx, scene.audio());
      sound = !sound; if (sound && !playing) { if (t >= D) t = 0; playing = true; last = 0; } startSrc(); ui();
    } catch { $('sound').textContent = '音を出せません'; }
  };
  $('full').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {}); };
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === ' ') { e.preventDefault(); setPlay(!playing); }
    if (e.target.id !== 'seek' && e.key === 'ArrowRight') seek(t + 0.5);
    if (e.target.id !== 'seek' && e.key === 'ArrowLeft') seek(t - 0.5);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) setPlay(false); });
  if (!still) setPlay(true); ui();
  requestAnimationFrame(loop);
} catch (e) {
  console.error(e);
  $('wait').textContent = 'この端末では 3D を表示できませんでした(WebGL2 が必要です)。';
}
