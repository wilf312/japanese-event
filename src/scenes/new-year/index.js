// 年末 → 年始:除夜の鐘の 108 打目が世界を新年へ塗り替える(14 秒・ワンカット)
import * as THREE from 'three';
import { U } from '../../core/world.js';
import { glyphFlat } from '../../core/geo.js';
import { track, ramp, linear, lerp, ring, clamp01 } from '../../core/ease.js';
import { makeTower } from './tower.js';
import { makeSky, makeFuji, makeLake, makeLand, makeFlakes, makeCurtain, FUJI, LAKE } from './nature.js';
import { makeDigits, makeTorii, DIGIT_Z, XS } from './monuments.js';
import { makeFlock, makeCranes } from './animals.js';
import { score } from './audio.js';

export const meta = {
  id: 'new-year-2027', title: '年末年始 2026→2027', duration: 14, fps: 30,
  from: '2026', to: '2027', greeting: ['謹賀', '新年'], era: '令和九年元旦',
  poster: 12.6,
  blur: [4.75, 9.2], // 書き出し時にモーションブラーをかける区間(カメラが速いところ)
};
const HIT1 = 1.55, HIT2 = 4.8; // 107 打目 / 108 打目
export const audio = () => score(meta.duration, { HIT1, HIT2, flip: 6.35 });

/** 波の半径 */
const radius = (t) => { const x = t - HIT2; return x <= 0 ? 0 : 13 * x + 25 * x * x + 6.5 * x ** 5; };
const timeAt = (r) => { let a = HIT2, b = 12; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; radius(m) < r ? (a = m) : (b = m); } return a; };

export function create({ quality = 1 } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 3500);
  const tower = makeTower(), digits = makeDigits(meta.from, meta.to), torii = makeTorii(), flock = makeFlock(), cranes = makeCranes();
  const sky = makeSky(), fuji = makeFuji(), land = makeLand(), flakes = makeFlakes(Math.round(2600 * (quality > 0.6 ? 1 : 0.6))), curtain = makeCurtain();
  const lake = makeLake(quality > 1 ? [1920, 1080] : quality > 0.6 ? [1280, 720] : [800, 450]);
  scene.add(sky, fuji, land, lake, tower.root, digits.root, torii.root, flock.root, cranes.root, flakes, curtain);

  U.uO.value.set(0.75, tower.strikeY, 0);
  const flipAt = timeAt(Math.hypot(XS[3], DIGIT_Z) * 0.93);

  // 灯り:0 = 月(大晦日)、1 = 初日(元日)。順番は world.js が参照する
  const sm = quality > 0.6 ? 2048 : 1024;
  const shadow = (l, r, x, z) => {
    l.castShadow = true; l.shadow.mapSize.set(sm, sm); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.radius = 3;
    Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 140 }); l.target.position.set(x, 0, z); scene.add(l, l.target);
  };
  const moon = new THREE.DirectionalLight(0x8fb4ff, 1.5), sun = new THREE.DirectionalLight(0xffa25a, 0);
  shadow(moon, 16, 0, -3); shadow(sun, 14, 0, -12);
  moon.position.copy(U.uMoonDir.value).multiplyScalar(50).add(moon.target.position);

  // カメラ [t, x,y,z, 注視点 x,y,z, 縦画角, 必要な横画角]
  const cam = track([
    [0.0, -1.25, 1.75, 9.6, 0.05, 3.05, 0, 40, 40],
    [3.6, -0.55, 2.0, 8.2, 0.05, 2.95, -1, 40, 42],
    [4.8, -0.45, 2.1, 7.7, 0.05, 2.9, -2, 40, 42],
    [5.45, -1.45, 2.3, 1.2, 0.6, 2.6, -30, 46, 46],
    [6.15, 1.5, 2.2, -24, 14.5, 4.0, -70, 48, 44],
    [6.9, 6.5, 2.4, -36, 18.5, 4.6, -70, 46, 40],
    [7.7, 4.4, 3.2, -30, 9.0, 6.0, -74, 46, 46],
    [9.7, 0.5, 2.3, -8.6, 0.3, 5.4, -74, 42, 50],
    [11.4, 0, 1.75, -6.4, 0, 5.2, -74, 41.5, 52],
    [14.0, 0, 1.6, -5.5, 0, 5.3, -74, 41, 52],
  ]);

  // 太陽は最終カメラから見て富士の山頂に昇る
  const eye = new THREE.Vector3(0, 2.1, -6.2), peak = new THREE.Vector3(0, FUJI.y + FUJI.h, FUJI.z).sub(eye);
  const peakEl = Math.atan2(peak.y, -peak.z);

  // 賀詞(画面に貼り付く縦書き)
  const overlay = new THREE.Scene(), overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10); overlayCam.position.z = 5;
  const glyph = (ch, color) => {
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color(color).multiplyScalar(5) } },
      vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // 上から墨が降りるように現れる
      fragmentShader: `varying vec2 vP;uniform float uK;uniform vec3 uC;float h(vec2 p){return fract(sin(dot(floor(p*46.),vec2(12.99,78.23)))*43758.5);}
        void main(){float y=.5-vP.y;float a=smoothstep(0.,.16,uK*1.35-y+(h(vP)-.5)*.10);gl_FragColor=vec4(uC,a);}` });
    const o = new THREE.Mesh(glyphFlat(ch), m); overlay.add(o); return o;
  };
  // 縦書きは右の行から読む
  const cols = meta.greeting.map((w, c) => [...w].map((ch, i) => ({ o: glyph(ch, 0xffffff), c, i })));
  const era = [...meta.era].map((ch, i) => ({ o: glyph(ch, 0xffffff), i }));

  const strike = (t, hit) => { // 撞木:引いて、打って、余韻で戻る
    const d = t - hit;
    if (d < -1.5) return 0.32;
    if (d < -0.42) return lerp(0.32, 1.35, ramp(d, -1.5, -0.45));
    if (d < 0) return 1.35 * Math.cos((linear(d, -0.42, 0) * Math.PI) / 2);
    return 0.62 * Math.sin(clamp01(d / 0.8) * Math.PI / 2) * Math.exp(-Math.max(0, d - 0.8) * 1.1) + 0.32 * ramp(d, 0.8, 1.6) * (1 - Math.exp(-Math.max(0, d - 0.8) * 1.1));
  };

  return {
    scene, camera, overlay, overlayCam,
    update(t, aspect) {
      const R = radius(t);
      U.uTime.value = t; U.uR.value = R;
      U.uR0.value = Math.max(0, t - HIT1) * 11; U.uR0a.value = t > HIT1 ? Math.exp(-(t - HIT1) * 1.5) : 0;
      U.uSkyW.value = linear(t, 6.9, 9.9) ** 1.15;
      const up = ramp(t, 8.7, 12.2); U.uSun.value = lerp(0.12, 1, ramp(t, 8.9, 11.0));

      // カメラ
      const [x, y, z, tx, ty, tz, fv, fh] = cam(t);
      const kick = ring(t - HIT2, 7, 7) * 0.05 + ring(t - HIT1, 7, 8) * 0.018;
      camera.position.set(x + kick, y + kick * 0.7, z); camera.up.set(0, 1, 0); camera.lookAt(tx, ty + (aspect < 1 ? (1 - aspect) * 18 * ramp(t, 8.6, 11) : 0), tz);
      const need = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fh / 2)) / aspect);
      camera.fov = Math.max(fv, THREE.MathUtils.radToDeg(need)); camera.aspect = aspect;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();

      // 太陽
      const el = peakEl + lerp(-0.075, 0.0125, up);
      U.uSunDir.value.set(0, Math.sin(el), -Math.cos(el));
      sun.position.copy(U.uSunDir.value).multiplyScalar(60).add(sun.target.position); sun.intensity = 3.4 * ramp(t, 9.6, 11.6);

      const swing = t < (HIT1 + HIT2) / 2 + 0.05 ? strike(t, HIT1) : strike(t, HIT2);
      tower.set(t, swing, -(ring(t - HIT1, 0.75, 0.7) * 0.035 + ring(t - HIT2, 0.75, 0.7) * 0.05));
      digits.set(t, flipAt); torii.set(t, Math.exp(-(((t - flipAt - 0.1) / 0.3) ** 2)));
      flock.set(t, Math.min(1, Math.max(0.7, 0.7 + (aspect - 0.7) * 0.3))); cranes.set(t);
      lake.material.uniforms.uRip.value.set(XS[3], DIGIT_Z, Math.max(0, t - flipAt), t > flipAt ? Math.exp(-(t - flipAt) * 0.7) : 0);
      flakes.material.uniforms.uCam.value.copy(camera.position);
      curtain.visible = R > 0.2 && t < 8.6; curtain.position.set(U.uO.value.x, LAKE - 0.1, U.uO.value.z);
      curtain.scale.set(R, 2.5 + R * 0.085, R); curtain.material.uniforms.uA.value = (1 - ramp(t, 7.2, 8.4)) * ramp(t, HIT2, HIT2 + 0.25) * 0.8;
      tower.root.visible = z > -9.5 || t < 7;

      // 賀詞の配置(横長:左右に 2 行 / 縦長:空に寄せて 2 行)
      overlayCam.left = -aspect; overlayCam.right = aspect; overlayCam.updateProjectionMatrix();
      const tall = aspect < 1, S = tall ? 0.21 * Math.min(1, aspect / 0.5) : 0.2, cx = tall ? aspect * 0.58 : Math.min(aspect * 0.6, 1.06), top = tall ? 0.72 : 0.84;
      cols.forEach((col, c) => col.forEach(({ o, i }) => {
        o.scale.setScalar(S); o.position.set((c ? -1 : 1) * cx, top - S / 2 - i * S * 1.12, 0);
        o.material.uniforms.uK.value = ramp(t, 10.5 + c * 0.55 + i * 0.25, 11.5 + c * 0.55 + i * 0.25);
      }));
      const e = S * 0.27;
      era.forEach(({ o, i }) => {
        o.scale.setScalar(e); o.position.set(-cx - S * 0.72, top - S * 1.12 * 2 + S * 0.12 + e * 0.5 + (era.length - 1 - i) * e * 1.12, 0);
        o.material.uniforms.uK.value = ramp(t, 11.9 + i * 0.06, 12.5 + i * 0.06);
      });

      const sp = U.uSunDir.value.clone().multiplyScalar(1000).add(camera.position).project(camera);
      return {
        sunUV: [sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5], rays: ramp(t, 10.2, 12) * (sp.z < 1 ? 1 : 0),
        flash: t > HIT2 ? 0.12 * Math.exp(-(t - HIT2) * 7) : 0,
        fade: ramp(t, 0, 0.7),
      };
    },
  };
}
