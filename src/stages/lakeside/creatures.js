// 鳥・虫・蛙など
import * as THREE from 'three';
import { mat } from './world.js';
import { merge, at, cyl, rod } from '../../core/geo.js';
import { clamp01, ramp } from '../../core/ease.js';
import { sph, mesh, petal, petalMat } from './plants.js';

const wing = (l, w, o) => petal(l, w, { wide: 0.35, curl: 0.05, cup: 0.1, ...o }).rotateX(Math.PI / 2);
/** とまっている小鳥。+X を向く。原点=足元 */
export function smallBird({ top, belly, face = top, tail = 0.09, size = 1, bill = 0x3a342c }) {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.position.y = 0.075; body.rotation.z = 0.35;
  const feather = (c) => mat({ a: c, rough: 0.85, body: 'col*=.78+.42*n3(vOP*vec3(60.,150.,110.));' });
  mesh(at(sph(0.05, 22, 16), 0, 0, 0, 0, 0, 0, [1.35, 1, 0.95]), mat({ a: top, b: top, rough: 0.85, head: 'uniform vec3 uBel;', uniforms: { uBel: { value: new THREE.Color(belly) } }, body: 'col=mix(uBel,col,smoothstep(-.012,.010,vOP.y+vOP.x*-.25));col*=.80+.4*n3(vOP*vec3(60.,150.,110.));' }), body);
  mesh(merge([-1, 1].map((s) => at(sph(0.04, 16, 10), -0.012, 0.010, s * 0.036, 0, s * 0.10, -0.12, [1.45, 0.62, 0.32]))), feather(new THREE.Color(top).multiplyScalar(0.72)), body);
  mesh(merge([-0.12, 0.12].map((a) => at(petal(tail, 0.022, { wide: 0.7, curl: 0, cup: 0.1 }), -0.055, 0.004, 0, 0, Math.PI / 2 * 0 + a, Math.PI / 2 + 0.15))), mat({ a: new THREE.Color(top).multiplyScalar(0.6), side: THREE.DoubleSide }), body);
  head.position.set(0.052, 0.040, 0); body.add(head); mesh(sph(0.034, 20, 14), feather(face), head);
  mesh(at(new THREE.ConeGeometry(0.007, 0.026, 8), 0.042, -0.002, 0, 0, 0, -Math.PI / 2), mat({ a: bill, rough: 0.4 }), head);
  mesh(merge([-1, 1].map((s) => at(sph(0.0055, 10, 8), 0.020, 0.008, s * 0.0275))), mat({ a: 0x070708, rough: 0.1 }), head);
  mesh(merge([-1, 1].map((s) => rod([0, 0.045, s * 0.016], [0.006, 0, s * 0.018], 0.0025, 5))), mat({ a: 0x6a5040 }), root);
  root.scale.setScalar(size);
  return { root, body, head, set(t) { const h = Math.floor(t * 1.3), k = ramp(t * 1.3 - h, 0, 0.12), a = (n) => Math.sin(n * 12.9898) * 0.6; head.rotation.y = a(h - 1) + (a(h) - a(h - 1)) * k; head.rotation.x = 0.4 * a(h * 3 + 1) * k; body.position.y = 0.075 + 0.003 * Math.sin(t * 9); } };
}
/** 飛ぶ鳥。+X へ飛ぶ */
export function flyingBird({ top, belly, span = 0.3, len = 0.17, neck = 0, fork = 0, width = 0.07 }) {
  const root = new THREE.Group(), M = mat({ a: top, rough: 0.8, side: THREE.DoubleSide }), b = [at(sph(len * 0.18, 14, 10), 0, 0, 0, 0, 0, 0, [2.6, 0.9, 0.9]), at(sph(len * 0.13, 12, 8), len * (0.42 + neck), 0.004, 0), at(new THREE.ConeGeometry(len * 0.05, len * 0.16, 6), len * (0.57 + neck), 0, 0, 0, 0, -Math.PI / 2)];
  if (neck) b.push(rod([len * 0.3, 0, 0], [len * (0.42 + neck), 0.004, 0], len * 0.075, 8));
  for (const s of [-1, 1]) b.push(at(petal(len * (0.35 + fork), len * (fork ? 0.07 : 0.16), { wide: 0.4 }), -len * 0.38, 0, 0, Math.PI / 2, 0, Math.PI / 2 + s * (fork ? 0.22 : 0.12)));
  mesh(merge(b), M, root); mesh(at(sph(len * 0.16, 12, 8), len * 0.08, -len * 0.04, 0, 0, 0, 0, [2.4, 0.8, 0.85]), mat({ a: belly }), root);
  const wings = [-1, 1].map((s) => { const g = new THREE.Group(), o = new THREE.Group(), w = span * 0.5; g.position.set(len * 0.10, len * 0.05, s * len * 0.08);
    mesh(at(petal(w * 0.55, width * 1.1, { wide: 0.5 }).rotateX(Math.PI / 2 * s), 0, 0, 0), M, g); o.position.set(0, 0, s * w * 0.46); mesh(at(petal(w * 0.68, width, { wide: 0.25, curl: 0 }).rotateX(Math.PI / 2 * s), 0, 0, 0, 0, s * 0.35, 0), M, o); g.add(o); root.add(g); return [g, o, s]; });
  return { root, flap(p, amp = 0.7) { const a = Math.sin(p) * amp, b2 = Math.sin(p - 0.9) * amp * 0.7; for (const [g, o, s] of wings) { g.rotation.x = -s * (a + 0.08); o.rotation.x = -s * (b2 - 0.12); } } };
}
/** 進行方向を向けて置く */
export function follow(o, path, t, bank = 0) { const p = path(t), q = path(t + 0.02), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], h = Math.hypot(d[0], d[2]); o.position.set(...p); o.rotation.set(0, Math.atan2(-d[2], d[0]), Math.atan2(d[1], h), 'YXZ'); if (bank) o.rotateX(bank); }

export function butterfly(color, edge = 0x4a4038) {
  const root = new THREE.Group(), M = petalMat(color, { head: 'uniform vec3 uEd;', uniforms: { uEd: { value: new THREE.Color(edge) } }, body: 'col=mix(col,uEd,smoothstep(.040,.052,length(vOP.xz-vec2(.0,0.)))*.8);' });
  mesh(merge([rod([-0.018, 0, 0], [0.016, 0, 0], 0.0028, 6), rod([0.016, 0, 0], [0.034, 0.012, 0.008], 0.0006, 3), rod([0.016, 0, 0], [0.034, 0.012, -0.008], 0.0006, 3)]), mat({ a: 0x2a2420 }), root);
  const w = [-1, 1].map((s) => { const g = new THREE.Group(); mesh(merge([at(petal(0.050, 0.044, { wide: 0.7, cup: 0 }).rotateX((Math.PI / 2) * s), 0.004, 0, 0, 0, -s * 0.45, 0), at(petal(0.038, 0.038, { wide: 0.6, cup: 0 }).rotateX((Math.PI / 2) * s), -0.006, -0.0006, 0, 0, s * 0.55, 0)]), M, g); root.add(g); return [g, s]; });
  return { root, flap(p) { for (const [g, s] of w) g.rotation.x = -s * (0.55 + 0.75 * Math.sin(p)); } };
}
export function dragonfly(color = 0xd0261a, near = false) {
  const nf = near ? 'if(n3(vWP*60.)*.9+.05>smoothstep(1.6,2.6,distance(vWP,cameraPosition)))discard;' : ''; // カメラの目の前では消す
  const root = new THREE.Group(), g = [at(sph(0.011, 14, 10), 0.012, 0, 0, 0, 0, 0, [1.5, 1.1, 1])]; for (let i = 0; i < 8; i++) g.push(at(cyl(0.0042 - i * 0.0002, 0.0045 - i * 0.0002, 0.011, 8), -0.008 - i * 0.0108, 0, 0, 0, 0, Math.PI / 2));
  mesh(merge(g), mat({ a: color, rough: 0.35, body: nf + 'col*=.7+.5*step(.25,fract(vOP.x*92.));' }), root); mesh(merge([-1, 1].map((s) => at(sph(0.0078, 12, 10), 0.033, 0.003, s * 0.006))), mat({ a: 0x5a1410, rough: 0.12, body: nf }), root);
  const M = mat({ a: 0xdfe8ee, rough: 0.12, transparent: true, opacity: 0.6, side: THREE.DoubleSide, glowA: 0.15, glowB: 0.15, body: nf + 'diffuseColor.a=.42+.40*smoothstep(.42,.5,abs(fract(vOP.z*160.+vOP.x*60.)-.5));' });
  const w = [-1, 1].flatMap((s) => [[0.012, -0.16], [0.0, 0.18]].map(([x, a], i) => { const q = new THREE.Group(); q.position.set(x, 0.007, 0); const o = mesh(at(petal(0.070, 0.019, { wide: 0.65, cup: 0, curl: 0 }).rotateX((Math.PI / 2) * s), 0, 0, 0, 0, s * a, 0), M, q); o.castShadow = false; root.add(q); return [q, s, i]; }));
  return { root, flap(p) { for (const [q, s, i] of w) q.rotation.x = -s * 0.32 * Math.sin(p + i * 1.4); } };
}
export function ladybug() {
  const root = new THREE.Group(), sh = [-1, 1].map((s) => { const g = new THREE.Group(); mesh(at(new THREE.SphereGeometry(0.018, 18, 10, s > 0 ? Math.PI : 0, Math.PI, 0, Math.PI / 2), 0, 0, 0, 0, 0, 0, [1.12, 0.85, 1]), mat({ a: 0xe01e12, rough: 0.18, side: THREE.DoubleSide, body: 'vec2 q=abs(vOP.xz);float dt=min(min(length(vec2(vOP.x-.008,q.y-.009)),length(vec2(vOP.x+.006,q.y-.010))),length(vec2(vOP.x-.015,q.y)));col=mix(vec3(.01),col,smoothstep(.0032,.0040,dt));' }), g); g.position.set(0.012, 0, 0); g.children[0].position.x = -0.012; root.add(g); return [g, s]; });
  mesh(merge([at(sph(0.0165, 14, 10), 0, 0, 0, 0, 0, 0, [1.05, 0.35, 0.95]), at(sph(0.009, 12, 8), 0.019, 0.003, 0), ...[-1, 1].flatMap((s) => [-0.008, 0.002, 0.011].map((x) => rod([x, 0, s * 0.012], [x * 1.4, -0.008, s * 0.024], 0.0011, 4)))]), mat({ a: 0x0c0a0a, rough: 0.3 }), root);
  const wm = mat({ a: 0xd8d0c0, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), ws = [-1, 1].map((s) => { const g = new THREE.Group(); mesh(at(petal(0.045, 0.018, { cup: 0, curl: 0 }).rotateX((Math.PI / 2) * s), 0, 0.008, 0, 0, s * 0.6, 0), wm, g); root.add(g); return [g, s]; });
  return { root, set(open, p) { for (const [g, s] of sh) { g.rotation.set(-s * 0.7 * open, -s * 1.0 * open, 0); } for (const [g, s] of ws) { g.visible = open > 0.2; g.rotation.x = -s * (0.2 + 0.6 * Math.sin(p)); } } };
}
/** 蛙。+X を向く */
export function frog() {
  const root = new THREE.Group(), skin = mat({ a: 0x6fae2e, rough: 0.32, body: 'col=mix(vec3(.80,.80,.55),col,smoothstep(-.012,.012,vOP.y));col*=.85+.3*n3(vOP*90.);' }), legM = mat({ a: 0x5c9a28, rough: 0.35 });
  mesh(merge([at(sph(0.05, 22, 16), 0, 0, 0, 0, 0, 0.30, [1.3, 0.78, 1]), at(sph(0.040, 20, 14), 0.045, 0.022, 0, 0, 0, 0.1, [1.1, 0.72, 1.1]), ...[-1, 1].map((s) => at(sph(0.014, 14, 10), 0.052, 0.046, s * 0.026))]), skin, root);
  mesh(merge([-1, 1].flatMap((s) => [at(sph(0.0095, 12, 10), 0.057, 0.049, s * 0.032)])), mat({ a: 0xd8a820, rough: 0.12, body: 'col=mix(vec3(.01),col,smoothstep(.0035,.005,length(vOP.xy-vec2(.059,.049))));' }), root);
  const L = [-1, 1].map((s) => { const g = new THREE.Group(), k = new THREE.Group(); g.position.set(-0.035, -0.005, s * 0.034); mesh(rod([0, 0, 0], [0.055, 0.006, s * 0.022], 0.013, 8), legM, g); k.position.set(0.055, 0.006, s * 0.022); mesh(merge([rod([0, 0, 0], [-0.062, -0.022, s * 0.006], 0.008, 8), rod([-0.062, -0.022, s * 0.006], [-0.022, -0.034, s * 0.022], 0.006, 6)]), legM, k); g.add(k); root.add(g); return [g, k, s]; });
  mesh(merge([-1, 1].map((s) => rod([0.030, -0.005, s * 0.030], [0.046, -0.040, s * 0.046], 0.008, 8))), legM, root);
  return { root, leap(k) { for (const [g, q, s] of L) { g.rotation.y = s * 2.5 * k; q.rotation.y = -s * 2.6 * k; } } };
}
/** 鈴虫 */
export function bellCricket() {
  const root = new THREE.Group(), M = mat({ a: 0x2a1a12, rough: 0.3 });
  mesh(merge([at(sph(0.013, 14, 10), 0, 0.016, 0, 0, 0, 0, [1.9, 0.9, 1]), at(sph(0.009, 12, 8), 0.028, 0.016, 0), ...[-1, 1].flatMap((s) => [rod([0, 0.014, s * 0.01], [-0.022, 0.036, s * 0.026], 0.0022, 5), rod([-0.022, 0.036, s * 0.026], [-0.045, 0, s * 0.032], 0.0014, 5), rod([0.012, 0.012, s * 0.009], [0.020, 0, s * 0.026], 0.0012, 4), rod([0.032, 0.02, s * 0.004], [0.070, 0.060, s * 0.030], 0.0006, 3), rod([0.070, 0.060, s * 0.030], [0.10, 0.075, s * 0.062], 0.0005, 3)])]), M, root);
  const wm = mat({ a: 0x7a5a34, rough: 0.2, transparent: true, opacity: 0.7, side: THREE.DoubleSide, body: 'col*=.6+.8*step(.3,fract(length(vOP.xy)*220.));diffuseColor.a=.62;' });
  const w = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(0.012, 0.026, 0); mesh(at(petal(0.050, 0.040, { wide: 0.65, curl: 0, cup: 0.3 }), 0, 0, 0, s * 0.35, 0, 0.75), wm, g); root.add(g); return [g, s]; });
  return { root, sing(p, k) { for (const [g, s] of w) g.rotation.set(s * (0.16 * Math.sin(p) * k), 0, 0.55 * (1 - k)); } };
}
/** 紫陽花の葉をゆく蝸牛 */
export function snail() {
  const root = new THREE.Group(), g = []; for (let i = 0; i < 60; i++) { const u = i / 59, a = u * 15, r = 0.026 * Math.pow(u, 1.1) + 0.001; g.push(at(sph(0.004 + 0.014 * u, 9, 7), Math.cos(a) * r - 0.006, 0.040 + Math.sin(a) * r, 0.006 * (1 - u))); }
  mesh(merge(g), mat({ a: 0xb07a3c, rough: 0.35, body: 'col*=.65+.6*n3(vOP*vec3(120.,120.,20.));' }), root);
  mesh(merge([at(sph(0.012, 14, 8), 0.004, 0.006, 0, 0, 0, 0, [4.0, 0.55, 1]), at(sph(0.010, 12, 8), 0.046, 0.014, 0), ...[-1, 1].flatMap((s) => [rod([0.050, 0.018, s * 0.004], [0.064, 0.044, s * 0.012], 0.0014, 5), at(sph(0.0024, 6, 5), 0.064, 0.045, s * 0.012)])]), mat({ a: 0xd8c4a4, rough: 0.25 }), root);
  return { root };
}
export { clamp01 };
