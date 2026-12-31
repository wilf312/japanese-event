// 節気の舞台をまとめて組み立てる。どの節気も HOME の構図で始まり HOME で終わるので、続けて再生すると一本につながる
import * as THREE from 'three';
import { U, setTerms } from './world.js';
import { makeSky, makeFuji, makeLake, makeLand, makeMotes, makePuffs, HOUSE, groundH } from './land.js';
import { inkGlyph } from '../../core/title.js';
import { linear, ramp } from '../../core/ease.js';

/** [x,y,z, 注視点 x,y,z, 縦画角, 必要な横画角] */
export const HOME = [0, 2.15, 6.4, 0, 7.6, -60, 38, 40];

export function createStage(A, B, { quality }) {
  setTerms(A, B);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.08, 3500);
  const ground = makeLand(A, B, { quality }), lake = makeLake(quality > 1 ? [1920, 1080] : quality > 0.6 ? [1280, 720] : [800, 450]);
  const motes = makeMotes(quality > 0.6 ? 3600 : 1600, A, B), smoke = makePuffs(14);
  scene.add(makeSky(), makeFuji(A, B), ground.root, lake, motes, smoke);

  const sm = quality > 0.6 ? 2048 : 1024, lights = [A, B].map(({ light }) => {
    const l = new THREE.DirectionalLight(light.color, light.power); l.castShadow = true;
    l.shadow.mapSize.set(sm, sm); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.025; l.shadow.radius = 3;
    Object.assign(l.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 90 }); l.target.position.set(0, 0, -2);
    l.position.set(...light.from).normalize().multiplyScalar(40).add(l.target.position); scene.add(l, l.target); return l;
  });

  // 題字:右に大きく節気、右肩によみ、左に日付
  const overlay = new THREE.Scene(), overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10); overlayCam.position.z = 5;
  const titles = [A, B].map((T) => [[T.name, 1, 0], [T.yomi, 0.235, 0.66], [T.date, 0.27, -0.70]].flatMap(([s, k, dx]) => [...s].map((ch, i) => ({ o: inkGlyph(overlay, ch, 0xffffff), k, dx, i, n: s.length }))));

  // 明るい空でも題字が読めるように、後ろへ淡い影を敷く
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec2 vQ;void main(){vQ=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vQ;uniform float uA;void main(){float a=uA*pow(max(0.,1.-dot(vQ,vQ)),1.6);gl_FragColor=vec4(.03,.06,.12,a);}' }));
  veil.renderOrder = -1; overlay.add(veil);

  return {
    scene, camera, overlay, overlayCam, lake, lights, bough: ground.bough, tips: ground.tips, boat: ground.boat,
    /** cam: カメラ値(HOME と同じ並び)、r: 波の半径、sky: 空の切り替わり、titleOut / titleIn: 題字の開始時刻 */
    set(t, clock, aspect, { cam, r, sky, titleOut, titleIn }) {
      U.uTime.value = clock; U.uR.value = r; U.uSkyW.value = sky; ground.set(r);
      const [x, y, z, tx, ty, tz, fv, fh] = cam, tall = aspect < 1;
      camera.position.set(x, y, z); camera.lookAt(tx, ty + (tall ? (1 - aspect) * 12 * ramp(z, -2, 6) : 0), tz);
      camera.fov = Math.max(fv, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fh / 2)) / aspect))); camera.aspect = aspect;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      motes.material.uniforms.uCam.value.copy(camera.position);

      // かまどの煙
      const [hx, hz] = HOUSE, hy = groundH(hx, hz);
      smoke.userData.set(Array.from({ length: 14 }, (_, i) => { const k = ((clock * 0.09 + i / 14) % 1); return [hx + 0.6 + k * 4.5 + Math.sin(i * 3 + clock * 0.4) * 0.25, hy + 4.9 + k * 6.5, hz, 0.35 + k * 1.7, 0.30 * Math.min(1, k * 8) * (1 - k) ** 1.4]; }));

      overlayCam.left = -aspect; overlayCam.right = aspect; overlayCam.updateProjectionMatrix();
      const S = tall ? 0.21 * Math.min(1, aspect / 0.5) : 0.235, cx = tall ? aspect * 0.56 : Math.min(aspect * 0.70, 1.26), top = tall ? 0.80 : 0.86;
      veil.position.set(cx - 0.01, top - S * 1.02, 0); veil.scale.set(S * 1.75, S * 2.0, 1);
      veil.material.uniforms.uA.value = 1.5 * ((A.shade ?? 0) * (1 - ramp(t, titleOut, titleOut + 0.9)) + (B.shade ?? 0) * ramp(t, titleIn - 0.3, titleIn + 0.9));
      titles.forEach((T, q) => T.forEach(({ o, k, dx, i, n }) => {
        const s = S * k, h = 2 * S * 1.10, step = Math.min(s * 1.14, (h * 0.98) / n);
        o.scale.setScalar(s); o.position.set(cx + dx * S, k === 1 ? top - S / 2 - i * S * 1.10 : top - S * 0.06 - s / 2 - i * step, 0);
        const d = (k === 1 ? 0 : 0.7) + i * (k === 1 ? 0.3 : 0.06);
        if (q) o.material.uniforms.uK.value = ramp(t, titleIn + d, titleIn + d + 0.9);
        else { o.material.uniforms.uK.value = 1; o.material.uniforms.uOut.value = linear(t, titleOut + i * 0.05, titleOut + i * 0.05 + 0.8); }
      }));
      return { sunUV: [0.5, 0.5], rays: 0, flash: 0, fade: 1 };
    },
  };
}
