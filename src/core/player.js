// シーンを再生する。シーンは update(t) だけで絵が決まるので、シークも書き出しも同じ結果になる
import * as THREE from 'three';
import { makePost } from './post.js';
import { SR } from './synth.js';

export function mount(canvas, sceneModule, { quality = 1, pixelRatio = 1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // 仕上げは post.js
  const s = sceneModule.create({ quality });
  const post = makePost(renderer, s.scene, s.camera, s.overlay, s.overlayCam);
  let aspect = 16 / 9;
  return {
    renderer, ...s,
    resize(w, h, pr = pixelRatio) { aspect = w / h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); post.setSize(w, h, pr); },
    draw(t) {
      const f = s.update(t, aspect), u = post.u;
      u.uSunUV.value.set(...f.sunUV); u.uRays.value = f.rays; u.uFade.value = f.fade; u.uTime.value = t; u.uFlash.value = f.flash;
      post.render(Math.floor(t * 24) % 97);
    },
  };
}

export function toAudioBuffer(ctx, [L, R]) {
  const b = ctx.createBuffer(2, L.length, SR); b.copyToChannel(L, 0); b.copyToChannel(R, 1); return b;
}
