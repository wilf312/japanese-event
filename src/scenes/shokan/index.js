// 冬至 → 小寒:つららの一滴が水に触れたところから湖が凍り、寒の朝になる(10 秒)
import * as THREE from 'three';
import { createStage, HOME } from '../../stages/lakeside/stage.js';
import { TERMS } from '../../stages/lakeside/terms.js';
import { groundH, makePuffs } from '../../stages/lakeside/land.js';
import { U } from '../../stages/lakeside/world.js';
import { track, linear } from '../../core/ease.js';
import { makeDrop, makeYuzu, makeSeri, makePheasant } from './props.js';
import { score } from './audio.js';

export const meta = { id: 'shokan-2027', title: '小寒 寒の入り', duration: 10, fps: 30, poster: 9.4, blur: [4.2, 8.0] };
const START = 0;                       // 一年を通したときの開始秒(風や雲の動きをつなぐため)
const FALL = 2.05, HIT = 2.8;          // しずくが離れる / 水面に触れる
const CALLS = [8.35, 8.62], WHIRR = 8.78;
export const audio = () => score(meta.duration, { HIT, CALLS, WHIRR });

const radius = (t) => { const x = t - HIT; return x <= 0 ? 0 : 0.9 * x + 1.7 * x * x + 2.6 * x ** 3.6 + 0.5 * x ** 7; };
const timeAt = (r) => { let a = HIT, b = 12; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; radius(m) < r ? (a = m) : (b = m); } return a; };

export function create({ quality = 1 } = {}) {
  const st = createStage(TERMS.toji, TERMS.shokan, { quality, land: { snowA: 0.42, snowB: 0.86 } });
  const drop = makeDrop(st.bough, 0.80), X = drop.x, Z = drop.z, Y = drop.tip;
  U.uO.value.set(X, 0, Z);
  const yuzu = makeYuzu((x, z) => timeAt(Math.hypot(x - X, z - Z) * 1.02)), seri = makeSeri(), kiji = makePheasant(), breath = makePuffs(10);
  kiji.root.rotation.y = Math.PI - 0.42; kiji.root.scale.setScalar(1.55);
  st.scene.add(drop.root, yuzu.root, seri.root, kiji.root, breath);

  const cam = track([
    [0.0, ...HOME],
    [0.5, ...HOME],
    [1.95, X + 0.5, Y - 0.55, Z + 3.2, X, Y - 0.02, Z, 38, 26],
    [2.3, X + 0.6, 1.9, Z + 2.9, X, Y - 0.75, Z, 38, 26],
    [2.8, X + 0.65, 0.62, Z + 2.2, X, 0.16, Z, 38, 26],
    [3.7, X + 0.85, 0.55, Z + 1.9, X + 0.15, 0.12, Z - 0.5, 40, 30],
    [4.7, 1.2, 0.75, -10.5, 2.2, 1.0, -26, 44, 36],
    [5.7, 3.2, 1.3, -21, 5.0, 3.4, -60, 44, 40],
    [6.5, 2.0, 2.4, -15, 2.0, 6.0, -60, 42, 40],
    [8.0, ...HOME],
    [10.0, ...HOME],
  ]);

  return {
    scene: st.scene, camera: st.camera, overlay: st.overlay, overlayCam: st.overlayCam,
    update(t, aspect) {
      const out = st.set(t, START + t, aspect, { cam: cam(t), r: radius(t), sky: linear(t, 4.5, 7.2), titleOut: 0.35, titleIn: 7.5 });
      drop.set(t, FALL, HIT); yuzu.set(START + t, t); seri.set(t, 7.1);
      st.lake.material.uniforms.uRip.value.set(X, Z, Math.max(0, t - HIT), t > HIT ? Math.exp(-(t - HIT) * 1.6) : 0);
      const kx = aspect < 1 ? 1.25 : 2.55; kiji.root.position.set(kx, groundH(kx, -1.1), -1.1); // 縦画面では内側へ寄せる
      kiji.root.visible = t > 4.4; kiji.set(t, CALLS, WHIRR);
      const b = kiji.beak(), f = new THREE.Vector3(1, 0.25, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), kiji.root.rotation.y);
      breath.userData.set(CALLS.flatMap((c, j) => Array.from({ length: 5 }, (_, i) => { const a = t - c - i * 0.045; if (a <= 0) return [0, -50, 0, 0, 0]; const s = 0.55 * (1 - Math.exp(-a * 2.6)) + 0.05 * i; return [b.x + f.x * s, b.y + f.y * s + a * 0.05 + 0.02 * Math.sin(i * 5 + j), b.z + f.z * s, 0.07 + 0.30 * Math.min(1, a * 1.4), 0.55 * Math.exp(-a * 1.9) * Math.min(1, a * 14)]; })));
      return out;
    },
  };
}
