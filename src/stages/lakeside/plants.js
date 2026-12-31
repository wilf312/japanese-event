// 花と実、葉。花びらは petal() を曲げて並べる
import * as THREE from 'three';
import { mat } from './world.js';
import { groundH } from './land.js';
import { merge, at, cyl, rod } from '../../core/geo.js';
import { rng, clamp01, easeOutBack } from '../../core/ease.js';

export const sph = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b);
export const mesh = (g, m, to) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to?.add(o); return o; };
export const group = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
/** 花びら・葉。根元が原点で +Y に伸びる。wide: 幅が最大になる位置、curl: 先の反り、cup: 左右の丸まり */
export function petal(l, w, { wide = 0.6, curl = 0.2, cup = 0.3, notch = 0, nx = 4, ny = 7, wave = 0 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, k = Math.log(0.5) / Math.log(wide);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5, ww = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(0.985, Math.max(0.03, v)) ** k), 0.75);
    p.setXYZ(i, u * ww, l * v * (1 - notch * v ** 4 * (1 - Math.abs(u))), l * (curl * v * v) + cup * ww * u * u + wave * Math.sin(v * 9 + u * 2) * u * ww);
  }
  g.computeVertexNormals(); return g;
}
/** rings: [枚数, 長さ, 幅, 開き角(0=つぼみ, π/2=水平), 高さ, ずらし, petal の形] */
export function flower(rings, k = 1) {
  return merge(rings.flatMap(([n, l, w, open, y = 0, off = 0, o = {}]) => { const g = petal(l, w, o).rotateX(open * k); return Array.from({ length: n }, (_, i) => at(g, 0, y, 0, 0, ((i + off) / n) * Math.PI * 2, 0)); }));
}
/** 咲く花。set(k): 0=つぼみ → 1=満開 */
export function bloom(rings, m) {
  const root = new THREE.Group(), list = [];
  for (const [n, l, w, open, y = 0, off = 0, o = {}] of rings) { const g = petal(l, w, o); for (let i = 0; i < n; i++) { const h = new THREE.Group(), q = mesh(g, m, h); h.rotation.y = ((i + off) / n) * Math.PI * 2; h.position.y = y; root.add(h); list.push([q, open, i / n]); } }
  return { root, set(k) { for (const [q, open, d] of list) { const e = easeOutBack(clamp01(k * 1.3 - d * 0.3), 1.2); q.rotation.x = open * (0.06 + 0.94 * e); q.scale.set(0.35 + 0.65 * e, 0.72 + 0.28 * e, 1); } } };
}
export const petalMat = (c, o = {}) => mat({ a: c, side: THREE.DoubleSide, rough: 0.62, ...o, body: (o.body ?? '') + 'totalEmissiveRadiance+=col*(mix(uLA,uLB,wv)*.10+ambient(vec3(0.,1.,0.),wv)*.12);' });
export const leafMat = (c, o = {}) => mat({ a: c, side: THREE.DoubleSide, rough: 0.7, ...o, body: 'col*=.75+.45*n3(wp*26.);' + (o.body ?? '') + 'totalEmissiveRadiance+=col*mix(uLA,uLB,wv)*.08;' });

const SWAY = 'vec3 ip=instanceMatrix[3].xyz;float ph=ip.x*.9+ip.z*.7;transformed.x+=(sin(uTime*1.5+ph)*.035+sin(uTime*3.1+ph*2.)*.014)*position.y*position.y/max(uTall,.1);';
/**
 * 地面に植える。parts: [ジオメトリ, マテリアルの設定(leafMat / petalMat の戻り値をつくる関数)]
 * list: [x, z, 大きさ, 向き]、on: 伸びはじめる時刻(1 本ずつ少しずれて伸びる)
 */
export function plantAt(parts, list, { on = 7.2, tall = 0.5, spread = 0.8, y = null, lean = 0.12, seed = 1 } = {}) {
  const root = new THREE.Group(), r = rng(seed), uGrow = { value: 0 }, uTall = { value: tall }, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const mats = list.map(([x, z, s = 1, ry = r() * 6.28]) => M.clone().compose(new THREE.Vector3(x, y ?? groundH(x, z) - 0.01, z), Q.setFromEuler(E.set((r() - 0.5) * lean, ry, (r() - 0.5) * lean)), new THREE.Vector3(s, s, s)));
  for (const [g, mk, o = {}] of parts) {
    const m = mk({ head: 'uniform float uGrow,uTall;', uniforms: { uGrow, uTall }, vertex: 'float gd=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.2)))*437.5);float gk=clamp((uGrow-gd*' + spread.toFixed(2) + ')/.8,0.,1.)-1.;transformed*=max(0.,1.+2.6*gk*gk*gk+1.6*gk*gk);' + SWAY });
    const i = new THREE.InstancedMesh(g, m, list.length); mats.forEach((q, k) => i.setMatrixAt(k, q)); i.castShadow = o.cast ?? true; i.receiveShadow = true; i.frustumCulled = false; root.add(i);
  }
  root.userData.grow = uGrow;
  const at0 = [list.reduce((a, q) => a + q[0], 0) / list.length, list.reduce((a, q) => a + q[1], 0) / list.length];
  return { root, at: at0, span: 2.2, set(t) { uGrow.value = t - on; } };
}
/** (cx,cz) のまわりに n 本ばらまく */
export function patch(list, seed = 3) { const r = rng(seed); return list.flatMap(([cx, cz, n, rx, rz, s0 = 0.8, s1 = 1.2]) => Array.from({ length: n }, () => [cx + (r() - 0.5) * 2 * rx, cz + (r() - 0.5) * 2 * rz, s0 + (s1 - s0) * r()])); }

const stem = (h, r = 0.006, bend = 0.04) => merge([rod([0, 0, 0], [bend * 0.4, h * 0.5, 0], r, 6), rod([bend * 0.4, h * 0.5, 0], [bend, h, 0], r * 0.85, 6)]);
const leaves = (list) => merge(list.map(([l, w, y, a, tilt, o = {}]) => at(petal(l, w, { wide: 0.45, curl: 0.25, cup: 0.35, ...o }).rotateX(tilt), 0, y, 0, 0, a, 0)));
const face = (g, h, tilt = 0.9, bend = 0.04, ry = 0) => at(at(g, 0, 0, 0, tilt, 0, 0), bend, h, 0, 0, ry, 0);

const P = {};
/** 蕗の薹 */
P.fukinoto = (list, o) => plantAt([
  [merge([[5, 0.10, 0.075, 0.55], [5, 0.11, 0.07, 0.30], [4, 0.10, 0.06, 0.12]].flatMap(([n, l, w, a], k) => Array.from({ length: n }, (_, i) => at(petal(l, w, { curl: -0.25, cup: 0.8, wide: 0.5 }).rotateX(a), 0, 0.01 + k * 0.012, 0, 0, ((i + k * 0.5) / n) * 6.283, 0)))), (q) => leafMat(0x9db84e, { ...q, body: 'col=mix(col,vec3(.42,.20,.22),.35*smoothstep(.05,.0,vOP.y));' })],
  [merge(Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, d = 0.0068 * Math.sqrt(i); return at(sph(0.0085, 8, 6), Math.cos(a) * d, 0.092 - d * 0.5, Math.sin(a) * d); })), (q) => petalMat(0xf0eec0, q)]], list, { tall: 0.3, ...o });
/** 菜の花 */
P.nanohana = (list, o) => { const fl = flower([[4, 0.026, 0.024, 1.25]]), g = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, u = i / 26, d = 0.052 * (1 - u * 0.7), y = 0.42 + 0.11 * u; g.push(at(fl, Math.cos(a) * d, y, Math.sin(a) * d, Math.sin(a) * 0.8 * (1 - u), 0, -Math.cos(a) * 0.8 * (1 - u))); }
  return plantAt([[merge([stem(0.5, 0.006, 0), leaves([[0.16, 0.05, 0.08, 0, 1.0], [0.15, 0.05, 0.14, 2.2, 0.9], [0.13, 0.04, 0.22, 4.1, 0.8], [0.10, 0.03, 0.30, 1.2, 0.7]])]), (q) => leafMat(0x5f8f3a, q)], [merge(g), (q) => petalMat(0xffd21c, q)]], list, { tall: 0.5, ...o }); };
/** 土筆 */
P.tsukushi = (list, o) => plantAt([
  [merge([cyl(0.007, 0.009, 0.17, 8).translate(0, 0.085, 0), ...[0.05, 0.10, 0.15].map((y) => at(new THREE.ConeGeometry(0.014, 0.02, 9, 1, true), 0, y, 0, Math.PI, 0, 0))]), (q) => leafMat(0xd8b890, { ...q, body: 'col=mix(col,vec3(.24,.13,.07),step(.55,fract(vOP.y*20.))*.45);' })],
  [at(sph(0.017, 12, 12), 0, 0.195, 0, 0, 0, 0, [1, 1.9, 1]), (q) => leafMat(0xa8895c, { ...q, body: 'vec2 hx=vec2(atan(vOP.x,vOP.z)*2.2,vOP.y*95.);hx.x+=.5*mod(floor(hx.y),2.);col*=.55+.7*smoothstep(.5,.2,length(fract(hx)-.5));' })]], list, { tall: 0.4, ...o });
/** 牡丹 */
export const PEONY = [[8, 0.135, 0.150, 1.38, 0, 0, { curl: -0.42, cup: 0.30, wide: 0.70, wave: 0.05, notch: 0.10, nx: 6, ny: 8 }], [8, 0.120, 0.132, 1.05, 0.006, 0.5, { curl: -0.50, cup: 0.38, wide: 0.70, wave: 0.06, notch: 0.12, nx: 6, ny: 8 }], [7, 0.105, 0.112, 0.74, 0.012, 0.2, { curl: -0.55, cup: 0.45, wide: 0.70, wave: 0.07, notch: 0.12, nx: 6, ny: 8 }], [6, 0.090, 0.092, 0.46, 0.015, 0.7, { curl: -0.55, cup: 0.5, wide: 0.70, wave: 0.07, nx: 6, ny: 8 }], [5, 0.072, 0.070, 0.22, 0.016, 0.3, { curl: -0.5, cup: 0.6, wide: 0.7, nx: 5, ny: 7 }]];
const bigLeaf = (h) => leaves(Array.from({ length: 11 }, (_, i) => [0.17 + 0.03 * (i % 3), 0.085, h * (0.25 + 0.05 * i), i * 2.4, 1.15 - 0.04 * i]));
P.botan = (list, o) => plantAt([[merge([stem(0.36, 0.010, 0), bigLeaf(0.36)]), (q) => leafMat(0x3f7034, q)], [face(flower(PEONY), 0.36, 0.55, 0), (q) => petalMat(0xf0628e, { ...q, body: 'col=mix(vec3(.62,.05,.18),col,smoothstep(.0,.11,length(vOP-vec3(0.,.36,0.))));' })], [at(sph(0.018, 10, 8), 0, 0.385, 0.012), (q) => petalMat(0xffc83a, q)]], list, { tall: 0.45, lean: 0.25, ...o });
/** 紫陽花 */
P.ajisai = (list, o) => { const f4 = flower([[4, 0.021, 0.024, 1.35, 0, 0, { curl: 0.05, cup: 0.1, wide: 0.6, nx: 2, ny: 3 }]]), g = [], ball = []; for (let i = 0; i < 95; i++) { const y = 1 - (i / 94) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; g.push(at(f4, Math.cos(a) * r * 0.105, y * 0.085, Math.sin(a) * r * 0.105, Math.acos(Math.max(-1, Math.min(1, y))) * Math.sin(a), a, -Math.acos(Math.max(-1, Math.min(1, y))) * Math.cos(a))); } ball.push(merge(g));
  const heads = [[0, 0.50, 0, 1.15], [0.20, 0.40, 0.10, 1], [-0.20, 0.42, 0.06, 1.05], [0.06, 0.34, 0.25, 0.95], [-0.14, 0.30, 0.24, 0.85], [0.24, 0.27, 0.24, 0.8]];
  return plantAt([[merge(Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, u = i / 34, d = 0.10 + 0.20 * Math.sqrt(1 - u); return at(petal(0.17, 0.11, { wide: 0.45, curl: -0.2, cup: 0.3 }).rotateX(1.05 - 0.3 * u), Math.cos(a) * d * 0.7, 0.06 + 0.36 * u, Math.sin(a) * d * 0.7, 0, Math.PI / 2 - a, 0); })), (q) => leafMat(0x3f7a34, q)],
    [merge(heads.map(([x, y, z, s]) => at(ball[0], x, y, z, 0.3 * (z > 0.1), x * 9, 0, s))), (q) => petalMat(0x6f86e8, { ...q, glowA: 0.07, glowB: 0.07, body: 'float hh=n3(vOP*vec3(4.5,4.,4.5)+3.);hh=smoothstep(.25,.75,hh);col=mix(mix(vec3(.13,.22,.82),vec3(.42,.18,.72),hh),vec3(.75,.30,.62),smoothstep(.6,1.,n3(wp*3.)));col*=.70+.6*n3(vOP*46.);col=mix(col,vec3(.72,.74,.88),.16);', })]].map(([g2, mk]) => [g2, (q) => { const m = mk(q); return m; }]), list, { tall: 0.8, lean: 0.05, ...o }); };
/** 花菖蒲 */
P.shobu = (list, o) => plantAt([[merge([stem(0.62, 0.007, 0), ...Array.from({ length: 8 }, (_, i) => at(petal(0.44 + 0.03 * i, 0.028, { wide: 0.35, curl: 0.18, cup: 0.2 }).rotateX(0.10 + 0.02 * i), 0, 0, 0, 0, i * 2.4, 0))]), (q) => leafMat(0x4f8a3c, q)],
  [at(flower([[3, 0.12, 0.095, 1.95, 0, 0, { curl: -0.35, cup: 0.25, wave: 0.12 }], [3, 0.075, 0.035, 0.45, 0, 0.5, { curl: -0.1, cup: 0.6 }]]), 0, 0.63, 0), (q) => petalMat(0x6a3cc8, { ...q, body: 'float cr=length(vOP-vec3(0.,.63,0.));col=mix(vec3(1.,.72,.08),col,smoothstep(.018,.045,cr));col*=.72+.5*n3(vec3(atan(vOP.x,vOP.z)*22.,cr*8.,0.));' })]], list, { tall: 0.8, ...o });
/** 向日葵 */
P.himawari = (list, o) => { const H = 1.0; return plantAt([[merge([stem(H, 0.016, 0), ...Array.from({ length: 9 }, (_, i) => at(petal(0.24, 0.18, { wide: 0.4, curl: -0.3, cup: 0.25 }).rotateX(1.15), 0, 0.22 + i * 0.078, 0, 0, i * 2.4, 0)), at(sph(0.085, 14, 8), 0, H, -0.02, 1.2, 0, 0, [1, 0.35, 1])]), (q) => leafMat(0x4d8434, q)],
  [at(flower([[21, 0.115, 0.042, 1.45, 0, 0, { curl: -0.12, cup: 0.35 }], [21, 0.10, 0.038, 1.25, 0.008, 0.5, { curl: -0.12, cup: 0.35 }]]), 0, H, 0.02, 1.2, 0, 0), (q) => petalMat(0xffc010, q)],
  [at(new THREE.SphereGeometry(0.088, 26, 12, 0, 6.2832, 0, 1.4), 0, H - 0.005, 0.012, 1.2, 0, 0, [1, 0.42, 1]), (q) => leafMat(0x5a3214, { ...q, body: 'float cr=length(vOP-vec3(0.,1.,.02));col*=.5+1.1*n3(vOP*180.);col=mix(col,vec3(.62,.36,.06),smoothstep(.055,.085,cr)*.8);' })]], list, { tall: 1.2, lean: 0.10, ...o }); };
/** 蓮(水面) */
P.hasu = (list, o) => { const pad = new THREE.CircleGeometry(0.30, 30, 0.12, 6.04).rotateX(-Math.PI / 2), pp = pad.attributes.position; for (let i = 0; i < pp.count; i++) { const r = Math.hypot(pp.getX(i), pp.getZ(i)); pp.setY(i, 0.06 * r * r * 6 * (0.6 + 0.4 * Math.sin(Math.atan2(pp.getZ(i), pp.getX(i)) * 5)) * 0.35); } pad.computeVertexNormals();
  return plantAt([[merge([at(pad, 0.12, 0.05, 0.1), at(pad, -0.32, 0.02, -0.12, 0, 2, 0, 0.8), at(pad, 0.30, 0.16, -0.30, 0.12, 4, 0.1, 0.85), rod([0, -0.1, 0], [0, 0.34, 0], 0.010, 6), rod([0.3, -0.1, -0.3], [0.3, 0.16, -0.3], 0.008, 6)]), (q) => leafMat(0x4a8a4a, { ...q, body: 'col*=.8+.35*smoothstep(.4,.5,abs(fract(atan(vOP.x,vOP.z)*3.)-.5));' })],
    [at(flower([[8, 0.17, 0.085, 1.12, 0, 0, { cup: 0.9, curl: -0.38 }], [8, 0.155, 0.08, 0.74, 0.006, 0.5, { cup: 1.0, curl: -0.38 }], [6, 0.13, 0.07, 0.40, 0.01, 0.2, { cup: 1.1, curl: -0.36 }]]), 0, 0.34, 0), (q) => petalMat(0xf7a3bf, { ...q, body: 'col=mix(vec3(1.,.93,.92),col,smoothstep(.36,.50,vOP.y));' })], [at(cyl(0.032, 0.02, 0.04, 14), 0, 0.37, 0), (q) => petalMat(0xf2cc4a, q)]], list, { tall: 1.5, y: 0, lean: 0.03, ...o }); };
/** 彼岸花 */
export const HIGAN = [[6, 0.115, 0.016, 1.55, 0, 0, { curl: -0.75, cup: 0.4, wave: 0.5, ny: 9 }]];
export const higanHead = (k = 1) => { const f = flower(HIGAN, k), g = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, d = 0.035; g.push(at(f, Math.cos(a) * d, 0.02, Math.sin(a) * d, Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05)); for (let j = 0; j < 6; j++) { const b = a + (j - 2.5) * 0.16, e = 0.17 + 0.02 * (j % 2); const p0 = [Math.cos(a) * d, 0.02, Math.sin(a) * d], p1 = [Math.cos(b) * e * 0.72, 0.005 + 0.012 * j, Math.sin(b) * e * 0.72], p2 = [Math.cos(b) * e, 0.075 + 0.014 * j, Math.sin(b) * e]; g.push(rod(p0, p1, 0.0013, 3), rod(p1, p2, 0.0011, 3), at(sph(0.0035, 5, 4), ...p2)); } } return merge(g); };
P.higanbana = (list, o) => plantAt([[stem(0.46, 0.0065, 0), (q) => leafMat(0x6a9048, q)], [at(higanHead(), 0, 0.46, 0), (q) => petalMat(0xe8141c, { ...q, rough: 0.5 })]], list, { tall: 0.6, ...o });
/** 菊 */
export const KIKU = [[24, 0.075, 0.017, 1.45, 0, 0, { curl: -0.30, cup: 1.2, ny: 5, nx: 2 }], [22, 0.068, 0.016, 1.15, 0.006, 0.5, { curl: -0.45, cup: 1.2, ny: 5, nx: 2 }], [18, 0.058, 0.015, 0.82, 0.010, 0.2, { curl: -0.55, cup: 1.2, ny: 5, nx: 2 }], [14, 0.046, 0.013, 0.50, 0.012, 0.6, { curl: -0.6, cup: 1.2, ny: 5, nx: 2 }], [9, 0.034, 0.011, 0.22, 0.013, 0.1, { curl: -0.5, cup: 1.2, ny: 5, nx: 2 }]];
P.kiku = (list, o, color = 0xffc62e) => plantAt([[merge([stem(0.32, 0.006, 0), leaves(Array.from({ length: 9 }, (_, i) => [0.10, 0.055, 0.05 + i * 0.026, i * 2.4, 1.05, { wave: 0.5 }]))]), (q) => leafMat(0x4c7038, q)], [face(flower(KIKU), 0.32, 0.55, 0), (q) => petalMat(color, { ...q, body: 'col*=.72+.5*smoothstep(.0,.07,length(vOP-vec3(0.,.32,0.)));' })]], list, { tall: 0.4, lean: 0.25, ...o });
/** 水仙 */
P.suisen = (list, o) => plantAt([[merge([stem(0.30, 0.005, 0), ...Array.from({ length: 6 }, (_, i) => at(petal(0.25 + 0.02 * i, 0.018, { wide: 0.4, curl: 0.12, cup: 0.3 }).rotateX(0.12 + 0.03 * i), 0, 0, 0, 0, i * 2.2, 0))]), (q) => leafMat(0x5f8f50, q)],
  [merge([[0, 0], [1.4, 0.03], [-1.2, 0.02]].map(([a, d]) => at(at(flower([[6, 0.042, 0.030, 1.45, 0, 0, { curl: -0.05, cup: 0.3 }]]), 0, 0, 0, 1.15, 0, 0), Math.sin(a) * 0.03, 0.30 - d, 0.02 + 0.02 * Math.cos(a), 0, a, 0))), (q) => petalMat(0xfffaf0, q)],
  [merge([[0, 0], [1.4, 0.03], [-1.2, 0.02]].map(([a, d]) => at(at(cyl(0.015, 0.009, 0.018, 12), 0, 0.008, 0, 0, 0, 0), Math.sin(a) * 0.04, 0.30 - d + 0.005, 0.03 + 0.02 * Math.cos(a), 1.15 * Math.cos(a), 0, -1.15 * Math.sin(a)))), (q) => petalMat(0xffb81c, q)]], list, { tall: 0.4, ...o });
/** 低木:葉の茂みに花や実をつける。fruit: { geo, color, n, s } */
P.bush = (list, { leaf = 0x2f5a30, w = 0.07, l = 0.13, n = 150, R = [0.46, 0.42], gloss = 0.35, fruit, core, snow = 0 }, o) => {
  const g = [], f = [], c = []; for (let i = 0; i < n; i++) { const y = 1 - (i / (n - 1)) * 1.45, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, d = 0.82 + 0.2 * Math.sin(i * 7.3); g.push(at(petal(l, w, { wide: 0.45, curl: -0.15, cup: 0.3, nx: 2, ny: 4 }).rotateX(0.9), Math.cos(a) * r * R[0] * d * 0.9, R[1] + y * R[1] * d - 0.03, Math.sin(a) * r * R[0] * d * 0.9, 0.3 * Math.sin(i), Math.PI / 2 - a, 0.3 * Math.cos(i * 3))); }
  for (let i = 0; i < fruit.n; i++) { const u = (i + 0.6) / fruit.n, y = 0.92 - u * 1.25, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + 0.7, X = Math.cos(a) * r * R[0] * 1.02, Y = R[1] + y * R[1] * 1.0, Z = Math.sin(a) * r * R[0] * 1.02, el = Math.acos(Math.max(-1, Math.min(1, y))); f.push(at(fruit.geo, X, Y, Z, el * Math.sin(a), 0, -el * Math.cos(a), fruit.s ?? 1)); if (core) c.push(at(core.geo, X, Y, Z, el * Math.sin(a), 0, -el * Math.cos(a))); }
  return plantAt([[merge(g), (q) => leafMat(leaf, { ...q, rough: gloss, snow, snowB: snow })], [merge(f), (q) => petalMat(fruit.color, { ...q, rough: 0.45 })], ...(core ? [[merge(c), (q) => petalMat(core.color, q)]] : [])], list, { tall: 1.5, lean: 0.03, ...o });
};
export const SAZANKA = flower([[6, 0.062, 0.056, 1.25, 0, 0, { curl: -0.12, cup: 0.4, notch: 0.12, wave: 0.15, nx: 3, ny: 4 }], [4, 0.048, 0.044, 0.95, 0.004, 0.4, { curl: -0.2, cup: 0.5, nx: 3, ny: 4 }]]);
/** 朝顔・牡丹などに使う単独の茎 */
export { P as PLANTS, stem, leaves };
