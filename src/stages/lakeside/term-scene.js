// 節気 1 つ分のシーン。HOME で始まり、きっかけ(trigger)から波が広がり、新しい節気の HOME で終わる
import * as THREE from 'three';
import { createStage, HOME } from './stage.js';
import { TERMS, pair, termIndex } from './terms.js';
import { U, withRole } from './world.js';
import { track, linear } from '../../core/ease.js';
import { SEKKI } from './sekki/index.js';
import { score } from './audio.js';

export const HIT = 2.8, DUR = 10;
/** 波の半径。HIT から広がり、およそ 8 秒で遠くの山まで届く */
export const radius = (t) => { const x = t - HIT; return x <= 0 ? 0 : 0.9 * x + 1.7 * x * x + 2.6 * x ** 3.6 + 0.5 * x ** 7; };
export const timeAt = (r) => { let a = HIT, b = 12; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; radius(m) < r ? (a = m) : (b = m); } return a; };

// 波を追うカメラの道
const ROUTES = {
  low: [[4.7, 1.2, 0.75, -10.5, 2.2, 1.0, -26, 44, 36], [5.7, 3.2, 1.3, -21, 5.0, 3.4, -60, 44, 40], [6.5, 2.0, 2.4, -15, 2.0, 6.0, -60, 42, 40]],
  crack: [[4.6, 0.6, 0.55, -13, 1.0, 0.8, -40, 48, 40], [5.7, -2.0, 1.5, -30, 1.0, 5.0, -90, 46, 44], [6.6, 0.5, 2.6, -16, 1.0, 6.4, -60, 42, 40]],
  left: [[4.7, 2.6, 1.0, -11, -3.0, 1.6, -30, 44, 38], [5.8, 5.5, 2.4, -19, -7.0, 4.0, -60, 44, 42], [6.7, 3.0, 2.8, -10, -1.0, 6.4, -60, 41, 40]],
  house: [[4.7, 5.0, 1.0, -14, 15, 2.2, -40, 44, 38], [5.8, 10.5, 1.9, -25, 18.5, 3.2, -46, 42, 38], [6.8, 4.6, 2.5, -10, 5.0, 6.0, -60, 41, 40]],
  sky: [[4.7, 2.8, 1.5, -9.5, 2.0, 5.0, -30, 46, 40], [5.8, 4.2, 3.6, -14, 1.0, 13.0, -60, 48, 44], [6.8, 2.8, 3.0, -7, 0.4, 9.4, -60, 42, 40]],
};

export function termScene(id) {
  const n = termIndex(id), [A, B] = pair(n), def = SEKKI[id], START = n * DUR;
  return {
    meta: { id: id + '-2027', title: B.name, duration: DUR, fps: 30, poster: 9.4, blur: def.blur ?? [4.3, 7.4] },
    audio: () => score(n, DUR, 1),
    create({ quality = 1 } = {}) {
      const st = createStage(A, B, { quality }), ctx = { st, quality, HIT, timeAt, A, B, U };
      const props = [];
      // 前の節気の飾りは波が通ると消え、次の節気の飾りが現れる。
      // solid: 自分の節気では波を待たずに存在する。key が同じ飾りは引き継ぎなので、前の節気の分は置かない
      const keys = new Set((def.props ?? []).map((p) => p.key).filter(Boolean));
      const use = (d, back) => { for (const p of d.props ?? []) {
        if (back && p.key && keys.has(p.key)) continue;
        const make = p.make ?? p, o = withRole(back ? [1, 0] : p.solid ? null : [0, 1], () => make(ctx, back));
        if (o.root) st.scene.add(o.root); props.push({ ...o, back, from: p.from ?? o.from, sky: p.sky });
      } };
      use(SEKKI[A.id], DUR); use(def, 0);
      const tr = withRole(null, () => def.trigger(ctx)); if (tr.root) st.scene.add(tr.root);
      const O = tr.o; U.uO.value.set(...O);
      const cam = track([[0, ...HOME], [0.45, ...HOME], ...tr.cam, ...(def.path ?? ROUTES[B.route]), [8.0, ...HOME], [DUR, ...HOME]]);
      const far = (p) => (p.at ? timeAt(Math.hypot(p.at[0] - O[0], p.at[1] - O[2]) + (p.span ?? 1.6)) : 7);
      for (const p of props) p.hit = far(p);
      return {
        scene: st.scene, camera: st.camera, overlay: st.overlay, overlayCam: st.overlayCam,
        update(t, aspect) {
          U.uFlash.value = 0;
          const clock = START + t, out = st.set(t, clock, aspect, { cam: cam(t), r: radius(t), sky: linear(t, 4.5, 7.2), titleOut: 0.35, titleIn: 7.5 });
          for (const p of props) { const on = p.back ? t < (p.sky ? 6.4 : p.hit + 0.3) : t >= (p.from ?? Math.max(HIT, p.hit - 1.2)); if (p.root) p.root.visible = on; if (on) p.set?.(t + p.back, clock, aspect, t); }
          st.lake.material.uniforms.uRip.value.set(O[0], O[2], Math.max(0, t - HIT), t > HIT && O[1] < 0.05 ? Math.exp(-(t - HIT) * 1.6) : 0);
          tr.set?.(t, clock, aspect);
          return out;
        },
      };
    },
  };
}
export { TERMS };
