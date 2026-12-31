// 冬の小道具:つららと一滴、水冠、柚子、芹、雉
import * as THREE from 'three';
import { mat } from './world.js';
import { groundH } from './land.js';
import { merge, at, cyl, rod } from '../../core/geo.js';
import { rng, clamp01, easeOutBack, ring, ramp } from '../../core/ease.js';

const sph = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const iceMat = () => mat({ a: 0xc0d6ec, rough: 0.06, transparent: true, opacity: 0.82, side: THREE.DoubleSide,
  body: 'float fr=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.);totalEmissiveRadiance+=skySoft(reflect(-normalize(cameraPosition-wp),wn),wv,.1)*(.25+.9*fr)+vec3(.35,.5,.7)*fr*.25;diffuseColor.a=.45+.55*fr;' });

/** 枝に下がるつらら。u0 の 1 本がいちばん長い */
export function makeIcicles(bough, u0 = 0.8) {
  const root = new THREE.Group(), g = [];
  [[u0, 0.36, 0.032], [u0 - 0.028, 0.17, 0.02], [u0 + 0.022, 0.12, 0.017], [u0 - 0.075, 0.27, 0.027], [u0 - 0.10, 0.12, 0.018], [u0 - 0.155, 0.20, 0.024], [u0 + 0.06, 0.16, 0.018], [u0 - 0.21, 0.13, 0.02]].forEach(([u, h, r]) => { const q = bough.getPointAt(u); g.push(at(new THREE.ConeGeometry(r, h, 10, 4), q.x, q.y - 0.03 - h / 2, q.z, Math.PI, 0, 0)); });
  root.add(new THREE.Mesh(merge(g), iceMat())); return root;
}
/** 枝の下(u0)から落ちるしずく。len: 枝から先端までの長さ */
export function makeDrop(bough, u0 = 0.8, len = 0.36) {
  const p0 = bough.getPointAt(u0), { x, z } = p0, y0 = p0.y - 0.03 - len, dg = sph(0.03, 20, 16), p = dg.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - (y / 0.03) * 0.55; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.7); } } dg.computeVertexNormals();
  const drop = new THREE.Mesh(dg, iceMat());
  return { root: drop, x, z, tip: y0, set(t, from, hit) {
    const k = clamp01((t - from) / (hit - from)), swell = clamp01((t - from + 1.1) / 1.1);
    drop.visible = t < hit && t > from - 1.1; drop.position.set(x, y0 - 0.02 - (y0 - 0.02) * k * k, z); drop.scale.setScalar(k > 0 ? 1 : 0.35 + 0.65 * swell); if (k > 0) drop.scale.y = 1 + 0.25 * k;
  } };
}
/** 水冠。frozen なら跳ねた形のまま凍り、そうでなければ水に戻る */
export function makeCrown(x, z, { frozen = false, size = 1 } = {}) {
  const N = 90, R = 16, pos = [], ix = [];
  for (let i = 0; i <= R; i++) for (let j = 0; j <= N; j++) { const u = i / R, a = (j / N) * Math.PI * 2, spike = 0.5 + 0.5 * Math.cos(a * 11); const rr = 0.13 + 0.075 * u ** 2 + 0.022 * spike * u ** 3, y = 0.15 * u * (0.62 + 0.5 * spike ** 2 * u); pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); }
  for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setIndex(ix); cg.computeVertexNormals();
  const beads = []; for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2, s = 0.7 + 0.5 * Math.sin(k * 5.1); beads.push(at(sph(0.014 * s, 12, 8), Math.cos(a) * 0.236, 0.175 + 0.02 * s, Math.sin(a) * 0.236)); if (k % 3 === 0) beads.push(at(sph(0.010, 10, 8), Math.cos(a) * 0.275, 0.235, Math.sin(a) * 0.275)); }
  const crown = new THREE.Mesh(merge([cg, ...beads, at(new THREE.ConeGeometry(0.05, 0.13, 16, 4), 0, 0.06, 0), at(sph(0.026, 14, 10), 0, 0.15, 0)]), iceMat()); crown.position.set(x, 0, z);
  return { root: crown, set(t, hit) {
    const c = clamp01((t - hit) / 0.16), d = frozen ? 0 : clamp01((t - hit - 0.16) / 0.5); crown.visible = c > 0 && d < 1;
    crown.scale.set((0.55 + 0.45 * c + 0.5 * d) * size, Math.max(0.01, Math.sin((c * Math.PI) / 2) * (1 - d * d)) * size, (0.55 + 0.45 * c + 0.5 * d) * size);
  } };
}

/** 冬至の柚子。凍るまでは水に揺れる */
export function makeYuzu(hitAt) {
  const root = new THREE.Group(), g = sph(0.115, 28, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)); if (y > 0) p.setY(i, y * 0.86 - 0.02 * Math.exp(-r * r * 900)); } g.computeVertexNormals();
  const skin = mat({ a: 0xf6c02c, rough: 0.5, glowA: 0.05, glowB: 0.05, body: 'float q=n3(vOP*95.);col*=.80+.32*q;' }), stem = mat({ a: 0x5a7a36 });
  const list = [[1.55, -5.9, 1.05], [1.95, -6.5, 0.95], [1.05, -6.7, 0.9], [2.55, -6.05, 1.0], [0.35, -5.75, 0.88], [3.0, -7.2, 1.0], [-1.9, -8.0, 0.95]].map(([x, z, s], i) => {
    const o = new THREE.Group(); o.add(new THREE.Mesh(g, skin), new THREE.Mesh(at(cyl(0.012, 0.018, 0.03, 8), 0, 0.09, 0), stem)); o.scale.setScalar(s); o.position.set(x, 0, z); o.children[0].castShadow = true; root.add(o);
    return { o, x, z, i, hit: hitAt(x, z) };
  });
  /** rise: 浮かび上がる時刻(省くと最初から浮いている) */
  return { root, list, set(clock, t, rise) {
    for (const { o, x, z, i, hit } of list) {
      const up = rise ? clamp01((t - rise(x, z)) / 0.5) : 1; o.visible = up > 0;
      const T = clock - Math.max(0, t - hit), a = T; // 凍った瞬間の姿勢で止まる
      o.position.set(x + Math.sin(a * 0.5 + i * 2) * 0.05, 0.015 + Math.sin(a * 1.4 + i * 1.7) * 0.018 - 0.25 * (1 - up) ** 2, z + Math.cos(a * 0.4 + i) * 0.05);
      o.rotation.set(Math.sin(a * 0.9 + i) * 0.22 + 0.3 * Math.sin(i * 4), i * 1.3 + a * 0.06, Math.cos(a * 1.1 + i * 2) * 0.2 + 0.35 * Math.cos(i * 3));
    }
  } };
}

/** 芹:雪の中の青い芽 */
export function makeSeri() {
  const root = new THREE.Group(), r = rng(8), leaf = new THREE.Shape(); leaf.moveTo(0, 0); [[0.035, 0.03], [0.028, 0.05], [0.05, 0.07], [0.03, 0.085], [0.03, 0.11], [0, 0.15], [-0.03, 0.11], [-0.03, 0.085], [-0.05, 0.07], [-0.028, 0.05], [-0.035, 0.03]].forEach(([x, y]) => leaf.lineTo(x, y));
  const lg = new THREE.ShapeGeometry(leaf), m = mat({ a: 0x4c8236, rough: 0.85, side: THREE.DoubleSide, body: 'col*=.7+.5*n3(wp*30.);' });
  const tufts = [];
  for (const [cx, cz, n] of [[0.9, -2.15, 7], [1.75, -1.55, 6], [-0.7, -1.7, 6], [-1.7, -0.7, 5], [2.1, 0.2, 5]]) for (let i = 0; i < n; i++) {
    const g = []; const k = 5; for (let j = 0; j < k; j++) { const a = (j / k) * 6.28 + r(), l = 0.09 + r() * 0.07, tx = Math.cos(a) * l * 0.55, tz = Math.sin(a) * l * 0.55; g.push(rod([0, 0, 0], [tx, l, tz], 0.0045, 4)); for (const [s, v] of [[-1.1, 0.55], [1.1, 0.55], [-0.9, 0.82], [0.9, 0.82], [0, 1]]) g.push(at(lg, tx * v, l * v, tz * v, -0.85, -a + Math.PI / 2 + s, 0, 0.44)); }
    const o = new THREE.Mesh(merge(g), m), x = cx + (r() - 0.5) * 0.65, z = cz + (r() - 0.5) * 0.4; o.position.set(x, groundH(x, z) - 0.01, z); o.castShadow = true; root.add(o); tufts.push({ o, d: r() * 0.7, s: 1.0 + r() * 0.5 });
  }
  return { root, set(t, on) { for (const { o, d, s } of tufts) { const k = clamp01((t - on - d) / 0.8); o.scale.setScalar(Math.max(0.001, k <= 0 ? 0 : easeOutBack(k, 1.6) * s)); } } };
}

/** 雉(日本の国鳥)。+X を向く。原点=足元 */
export function makePheasant() {
  const root = new THREE.Group(), body = new THREE.Group(), neck = new THREE.Group(), head = new THREE.Group(), M = (a, b, o = {}) => mat({ a, b, ...o });
  const green = M(0x145038, 0x145038, { rough: 0.34, metal: 0.45, body: 'vec3 v=normalize(cameraPosition-wp);float f=dot(wn,v);col=mix(col,vec3(.05,.12,.42),smoothstep(.85,.2,f)*.8);vec2 sc=vec2(vOP.x*30.,(vOP.y+abs(vOP.z)*.35)*30.);sc.y+=.5*mod(floor(sc.x),2.);vec2 sf=vec2(fract(sc.x)-.0,fract(sc.y)-.5);float sd=length(sf*vec2(.85,1.));col*=.60+.75*smoothstep(.85,.25,sd);' });
  const back = M(0x76848a, 0x76848a, { rough: 0.7, body: 'vec2 sc=vec2(vOP.x*24.,(vOP.y+abs(vOP.z)*.35)*24.);sc.y+=.5*mod(floor(sc.x),2.);vec2 sf=vec2(fract(sc.x)-.0,fract(sc.y)-.5);float sd=length(sf*vec2(.85,1.));col=mix(vec3(.36,.17,.07),col,smoothstep(.10,.34,sd));col=mix(col,vec3(.62,.47,.28),smoothstep(.52,.60,sd)*(1.-smoothstep(.66,.74,sd))*.9);col*=mix(1.,.30,smoothstep(.72,.84,sd));col*=(.85+.3*n3(vOP*60.));' });
  const tailM = M(0xa8946a, 0xa8946a, { side: THREE.DoubleSide, body: 'col*=mix(1.,.28,step(.70,fract(vOP.x*9.)));' });
  const purple = M(0x1a1c50, 0x1a1c50, { rough: 0.46, metal: 0.3, body: 'col*=.72+.55*n3(vOP*vec3(120.,40.,120.));vec3 v=normalize(cameraPosition-wp);col=mix(col,vec3(.04,.30,.26),smoothstep(.8,.2,dot(wn,v)));' });
  const red = M(0xe0182a, 0xe0182a, { rough: 0.55, glowA: 0.08, glowB: 0.08, body: 'col*=.8+.35*n3(vOP*160.);' }), horn = M(0xd8cfa8, 0xd8cfa8, { rough: 0.45 }), dark = M(0x0a0a0c, 0x0a0a0c, { rough: 0.12 }), leg = M(0x9a8a78, 0x9a8a78);
  const add = (g, m, to) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  add(merge([at(sph(0.17, 28, 20), 0.02, 0, 0, 0, 0, 0.28, [1.45, 1.0, 0.92]), at(sph(0.115, 22, 16), 0.19, 0.075, 0, 0, 0, 0.75, [1.25, 0.95, 0.9])]), green, body);
  add(merge([at(sph(0.155, 28, 20), -0.045, 0.048, 0, 0, 0, 0.20, [1.45, 0.82, 0.86]), at(sph(0.075, 16, 12), -0.25, 0.015, 0, 0, 0, 0.1, [1.7, 0.7, 0.85])]), back, body);
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(0.09, 0.075, s * 0.12); add(merge([at(sph(0.13, 22, 14), -0.12, -0.045, s * 0.022, 0, 0, 0.16, [1.55, 0.78, 0.22]), at(sph(0.08, 14, 10), -0.29, -0.055, s * 0.012, 0, 0, 0.10, [1.7, 0.5, 0.2])]), back, w); body.add(w); return w; });
  const tail = new THREE.Group(); tail.position.set(-0.3, 0.02, 0);
  const tg = []; for (let i = 0; i < 9; i++) { const o = i - 4, len = 1.02 - Math.abs(o) * 0.17, s = new THREE.Shape(); s.moveTo(0, -0.022); s.lineTo(-len * 0.7, -0.017); s.lineTo(-len, 0); s.lineTo(-len * 0.7, 0.017); s.lineTo(0, 0.022); tg.push(at(new THREE.ShapeGeometry(s, 6), 0, 0.01 - Math.abs(o) * 0.007, o * 0.010, -Math.PI / 2 + o * 0.16, o * 0.030, 0)); }
  add(merge(tg), tailM, tail); body.add(tail);
  neck.position.set(0.245, 0.12, 0); add(merge([at(cyl(0.045, 0.088, 0.17, 26), 0.022, 0.045, 0, 0, 0, -0.28), at(sph(0.088, 22, 16), -0.004, -0.035, 0)]), purple, neck); body.add(neck);
  head.position.set(0.052, 0.150, 0); add(merge([at(sph(0.056, 22, 16), 0.01, 0.005, 0, 0, 0, 0, [1.18, 0.95, 0.88]), at(new THREE.ConeGeometry(0.010, 0.05, 8), -0.05, 0.052, 0.026, 0.15, 0, 0.75), at(new THREE.ConeGeometry(0.010, 0.05, 8), -0.05, 0.052, -0.026, -0.15, 0, 0.75)]), purple, head);
  add(merge([-1, 1].flatMap((s) => [at(sph(0.036, 18, 14), 0.024, 0.006, s * 0.026, 0, 0, 0, [1.15, 1.12, 0.75]), at(sph(0.021, 12, 10), 0.028, -0.032, s * 0.028, 0, 0, 0, [0.9, 1.3, 0.6])])), red, head);
  add(merge([-1, 1].map((s) => at(sph(0.0115, 12, 10), 0.030, 0.014, s * 0.051))), horn, head); add(merge([-1, 1].map((s) => at(sph(0.0072, 10, 8), 0.032, 0.014, s * 0.0565))), dark, head);
  add(at(new THREE.ConeGeometry(0.017, 0.062, 10), 0.095, 0.004, 0, 0, 0, -Math.PI / 2 - 0.16), horn, head);
  const jaw = add(at(new THREE.ConeGeometry(0.012, 0.045, 8), 0.022, 0, 0, 0, 0, -Math.PI / 2), horn, head); jaw.position.set(0.062, -0.010, 0);
  neck.add(head); body.position.y = 0.36; root.add(body);
  add(merge([-1, 1].flatMap((s) => [rod([0.02, 0.24, s * 0.06], [-0.02, 0.12, s * 0.06], 0.013, 8), rod([-0.02, 0.12, s * 0.06], [0.015, 0.008, s * 0.06], 0.010, 8), ...[-0.4, 0, 0.4].map((a) => rod([0.015, 0.008, s * 0.06], [0.015 + 0.065 * Math.cos(a), 0.005, s * 0.06 + 0.065 * Math.sin(a)], 0.006, 5)), rod([0.015, 0.008, s * 0.06], [-0.025, 0.006, s * 0.06], 0.006, 5)])), leg, root);
  const beak = new THREE.Vector3();
  return { root, beak: () => { head.updateWorldMatrix(true, false); return beak.set(0.14, 0, 0).applyMatrix4(head.matrixWorld); },
    /** calls: 鳴く時刻、whirr: ほろ打ち(羽ばたき)の開始時刻 */
    set(t, calls, whirr) {
      let c = 0; for (const h of calls) c = Math.max(c, ramp(t, h - 0.22, h - 0.02) * (1 - ramp(t, h + 0.22, h + 0.5)));
      const w = ramp(t, whirr, whirr + 0.08) * (1 - ramp(t, whirr + 0.55, whirr + 0.72)), look = Math.sin(t * 1.1) * 0.35 * (1 - c);
      body.rotation.z = 0.10 + 0.20 * c + 0.16 * w; body.position.y = 0.36 + 0.012 * c + 0.02 * w;
      neck.rotation.z = -0.12 + 0.10 * c; neck.scale.y = 1 + 0.28 * c + 0.1 * w; head.scale.y = 1 / neck.scale.y; head.rotation.set(0, look, -0.08 + 0.18 * c);
      jaw.rotation.z = -0.62 * c; tail.rotation.z = -0.12 - 0.10 * c - 0.12 * w + 0.03 * Math.sin(t * 2);
      wings.forEach((g, i) => { const s = i ? 1 : -1, f = Math.sin(t * 74); g.rotation.x = -s * w * (1.15 + 0.75 * f); g.scale.z = 1 + w * 1.5; });
    } };
}
