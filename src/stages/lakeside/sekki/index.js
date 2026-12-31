// 二十四節気それぞれの「変わり目のきっかけ」と飾り。
//   trigger(ctx) → { o: 波の中心, root, cam: カメラのキー, set(t, clock) }
//   props: 飾り。関数、または { key, solid, from, make }。set の t は自分の節気が始まってからの秒数(次の節気では 10 秒を超えて続く)
import * as THREE from 'three';
import { mat } from '../world.js';
import { groundH, makePuffs } from '../land.js';
import { merge, at, cyl, rod } from '../../../core/geo.js';
import { rng, clamp01, ramp, lerp, easeOutBack } from '../../../core/ease.js';
import { makeIcicles, makeDrop, makeCrown, makeYuzu, makeSeri, makePheasant } from '../winter.js';
import { PLANTS as P, PEONY, patch, bloom, flower, petal, petalMat, leafMat, mesh, sph, SAZANKA, stem } from '../plants.js';
import { smallBird, flyingBird, follow, butterfly, dragonfly, ladybug, frog, bellCricket, snail } from '../creatures.js';
import { wagasa, koinobori, tanabata, furin, tsukimi, kamakura, yukiusagi, kabocha, sapling, deck, glow, fireworks, snowflake } from '../things.js';

const FALL = 2.05, HIT = 2.8, UB = 0.80;
export const CALLS = [8.35, 8.62], WHIRR = 8.78;
const boughAt = ({ st }, u = UB) => st.bough.getPointAt(u);

// ── カメラ:枝から水面へ落ちるものを追う / 岸辺の小さなものに寄る / 水面の一点に寄る
const camFall = (X, Y, Z) => [[1.95, X + 0.5, Y - 0.55, Z + 3.2, X, Y - 0.02, Z, 38, 26], [2.3, X + 0.6, 1.9, Z + 2.9, X, Y - 0.75, Z, 38, 26], [2.8, X + 0.65, 0.62, Z + 2.2, X, 0.16, Z, 38, 26], [3.7, X + 0.85, 0.55, Z + 1.9, X + 0.15, 0.12, Z - 0.5, 40, 30]];
const camNear = (x, y, z, d = 1.25, h = 0.28) => [[1.75, x + 0.30 * d, y + h, z + 1.05 * d, x, y, z, 34, 22], [2.8, x + 0.22 * d, y + h * 0.75, z + 0.92 * d, x, y, z, 34, 22], [3.6, x + 0.55, y + h + 0.45, z + 1.35 * d, x, y + 0.05, z - 0.8, 40, 28]];
const camWater = (x, z, d = 2.3, h = 0.75, up = 0.3) => [[1.85, x + 0.7, h + 0.35, z + d * 1.25, x, up, z, 38, 26], [2.8, x + 0.6, h, z + d, x, up * 0.6, z, 38, 26], [3.7, x + 0.85, h * 0.8, z + d * 0.85, x + 0.15, 0.12, z - 0.5, 40, 30]];

const splash = (x, z, size = 1) => { const c = makeCrown(x, z, { size }); return { root: c.root, set: (t) => c.set(t, HIT) }; };
const all = (...list) => { const root = new THREE.Group(); list.forEach((l) => l.root && root.add(l.root)); return { root, set: (...a) => list.forEach((l) => l.set?.(...a)) }; };
/** 枝から落ちて水面に触れるもの */
const fallFrom = (ctx, make, { len = 0.10, size = 1 } = {}) => { const p = boughAt(ctx), body = make(p), sp = splash(p.x, p.z, size); return { ...all(body, sp), o: [p.x, 0, p.z], cam: camFall(p.x, p.y - len, p.z) }; };
const rainDrop = (ctx) => fallFrom(ctx, () => { const d = makeDrop(ctx.st.bough, UB, 0.06); return { root: d.root, set: (t) => d.set(t, FALL, HIT) }; });

/** ひらひら飛ぶ蝶。中心(cx,cy,cz)のまわり */
const butterflies = (color, list) => () => { const L = list.map(([x, y, z, ph]) => ({ b: butterfly(color), x, y, z, ph })), root = new THREE.Group(); L.forEach(({ b }) => { b.root.scale.setScalar(2.1); root.add(b.root); });
  return { root, at: [list[0][0], list[0][2]], span: 2, from: 5.2, set(t, clock) { L.forEach(({ b, x, y, z, ph }) => { const f = (s) => [x + 0.75 * Math.sin(s * 0.7 + ph) + 0.18 * Math.sin(s * 2.9 + ph * 3), y + 0.20 * Math.sin(s * 1.9 + ph * 2) + 0.05 * Math.sin(s * 7), z + 0.45 * Math.cos(s * 0.8 + ph * 1.7)]; follow(b.root, f, clock); b.flap(clock * 26 + ph); }); } }; };
/** 群れて飛ぶ鳥 */
const flock = (spec, n, path, { size = 1, beat = 14, amp = 0.7, from = 5.6 } = {}) => ({ sky: true, from, make: () => { const L = Array.from({ length: n }, (_, i) => ({ b: flyingBird(spec), i })), root = new THREE.Group(); L.forEach(({ b }) => { b.root.scale.setScalar(size); root.add(b.root); });
  return { root, set(t) { L.forEach(({ b, i }) => { follow(b.root, (s) => path(s, i), t, 0.25 * Math.sin(t * 0.8 + i)); const g = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.1 + i * 2)); b.flap(t * beat + i * 1.3, amp * g); }); } }; } });
const perch = (spec, x, z, { y = 0, ry = 0, scale = 1.5, on = null } = {}) => () => { const b = smallBird(spec); b.root.scale.setScalar(scale); b.root.rotation.y = ry; const py = (on ?? groundH(x, z)) + y; return { root: b.root, at: [x, z], set(t) { b.root.position.set(x, py, z); b.set(t + x * 3); } }; };

// 梅の若木。大寒ではまだ枝だけ
const UME = [3.15, -1.75];
const ume = (blossoms) => (ctx) => { const T = sapling(...UME, 31, 2.5, { trunk: 0x3c302c, snow: blossoms ? 0.25 : 0.7 }); if (!blossoms) return T;
  const fl = merge([flower([[5, 0.036, 0.040, 1.25, 0, 0, { cup: 0.7, curl: -0.15, wide: 0.62, nx: 3, ny: 4 }]]), at(cyl(0.004, 0.002, 0.012, 6), 0, 0.006, 0)]), bud = sph(0.014, 8, 6);
  const a = deck(T, fl, petalMat(0xf7809c, { body: 'col=mix(vec3(1.,.80,.35),col,smoothstep(.006,.014,length(vOP)));' }), 230, { s: [1.1, 1.7] }), b = deck(T, bud, petalMat(0xd83a62), 70, { seed: 9 });
  return { ...T, set(t) { a.set(ramp(t, 3.0, 8.6)); b.set(clamp01((t - 0.6) / 1.4)); } }; };
const umeTip = [UME[0] + 0.32, 0, UME[1] + 0.02];

const kakiTree = () => { const T = sapling(3.7, -2.2, 47, 2.9, { trunk: 0x4a3e36, lean: -0.25 }), f = deck(T, merge([at(sph(0.055, 20, 14), 0, -0.07, 0, 0, 0, 0, [1.05, 0.88, 1.05])]), petalMat(0xf27a18, { rough: 0.28 }), 26, { hang: true, s: [0.85, 1.15] }), c = deck(T, flower([[4, 0.036, 0.034, 1.5]]).translate(0, -0.028, 0), leafMat(0x5a6a34), 26, { hang: true, s: [0.85, 1.15] }), l = deck(T, petal(0.13, 0.075, { curl: -0.2, cup: 0.4 }), leafMat(0xc2561c), 34, { seed: 12 });
  return { ...T, set(t) { const k = clamp01((t - 6.8) / 1.6); f.set(k); c.set(k); l.set(k); } }; };

export const SEKKI = {
  // 小寒:つららの一滴から湖が凍る。芹乃栄・雉始雊
  shokan: {
    blur: [4.3, 7.8],
    trigger(ctx) { const d = makeDrop(ctx.st.bough); return { root: d.root, o: [d.x, 0, d.z], cam: camFall(d.x, d.tip, d.z), set: (t) => d.set(t, FALL, HIT) }; },
    props: [
      { key: 'icicle', solid: true, from: 0, make: (ctx) => ({ root: makeIcicles(ctx.st.bough), at: [-1, -7] }) },
      { solid: true, from: HIT, make: (ctx) => { const p = boughAt(ctx), c = makeCrown(p.x, p.z, { frozen: true }); return { root: c.root, at: [p.x, p.z], set: (t) => c.set(t, HIT) }; } },
      { key: 'yuzu', solid: true, from: 0, make: (ctx, back) => { const p = boughAt(ctx), y = makeYuzu((x, z) => ctx.timeAt(Math.hypot(x - p.x, z - p.z) * 1.02)); return { root: y.root, at: [1.5, -6.2], set: (t, clock) => y.set(clock, t) }; } },
      () => { const s = makeSeri(); return { root: s.root, at: [1, -1.5], set: (t) => s.set(t, 7.1) }; },
      () => { const k = makePheasant(), breath = makePuffs(10), root = new THREE.Group(); root.add(k.root, breath); k.root.rotation.y = Math.PI - 0.42; k.root.scale.setScalar(1.55);
        return { root, at: [2.55, -1.1], set(t, clock, aspect) {
          const kx = aspect < 1 ? 1.25 : 2.55; k.root.position.set(kx, groundH(kx, -1.1), -1.1); k.set(t, CALLS, WHIRR);
          const b = k.beak(), f = new THREE.Vector3(1, 0.25, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), k.root.rotation.y);
          breath.userData.set(CALLS.flatMap((c, j) => Array.from({ length: 5 }, (_, i) => { const a = t - c - i * 0.045; if (a <= 0) return [0, -50, 0, 0, 0]; const s = 0.55 * (1 - Math.exp(-a * 2.6)) + 0.05 * i; return [b.x + f.x * s, b.y + f.y * s + a * 0.05 + 0.02 * Math.sin(i * 5 + j), b.z + f.z * s, 0.07 + 0.30 * Math.min(1, a * 1.4), 0.55 * Math.exp(-a * 1.9) * Math.min(1, a * 14)]; })));
        } }; },
    ],
  },
  // 大寒:氷が裂けてせり上がる御神渡り。款冬華
  daikan: {
    trigger() { const o = [0.5, 0, -8.2]; return { o, cam: camWater(o[0], o[2], 2.6, 0.7, 0.05) }; },
    props: [
      { key: 'icicle', solid: true, from: 0, make: (ctx) => ({ root: makeIcicles(ctx.st.bough), at: [-1, -7] }) },
      { solid: true, from: HIT, make: (ctx) => {
        const r = rng(19), pts = []; let a = 0; for (let d = 0; d < 74; d += 0.13 + d * 0.012) { a += (r() - 0.5) * 0.5; const x = 0.5 - 0.10 * d + 0.9 * Math.sin(d * 0.21) * Math.min(1, d * 0.2) + 0.25 * Math.sin(d * 1.3 + a), z = -8.2 - d; for (let k = 0; k < 2; k++) pts.push([x + (r() - 0.5) * (0.16 + d * 0.02), z + (r() - 0.5) * 0.1, d, (0.12 + 0.26 * r()) * (0.75 + d * 0.035), r() * 6.28, (r() - 0.5) * 1.5, 0.05 + 0.03 * r()]); }
        for (let d = 0; d < 9; d += 0.14) for (let k = 0; k < 2; k++) pts.push([0.5 + 0.42 * d + 0.25 * Math.sin(d * 1.7) + (r() - 0.5) * 0.14, -8.2 + 0.30 * d + (r() - 0.5) * 0.1, d, 0.08 + 0.17 * r(), r() * 6.28, (r() - 0.5) * 1.5, 0.05]);
        const g = new THREE.BoxGeometry(1, 1, 0.22, 2, 3, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5; p.setXYZ(i, p.getX(i) * (1 - 0.65 * y) + 0.16 * Math.sin(y * 5), y, p.getZ(i)); } g.computeVertexNormals();
        const o = new THREE.InstancedMesh(g, mat({ a: 0xb8d8ee, rough: 0.12, body: 'float fr=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.);col*=.7+.5*n3(wp*9.);col=mix(col,vec3(.92,.95,1.),smoothstep(.6,.95,wn.y)*.7);totalEmissiveRadiance+=skySoft(reflect(-normalize(cameraPosition-wp),wn),wv,.2)*(.12+.6*fr)+col*mix(uLA,uLB,wv)*.10;' }), pts.length); o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
        const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
        return { root: o, at: [0.5, -9], span: 3, set(t) { pts.forEach(([x, z, d, h, ry, rz, w], i) => { const k = clamp01((t - ctx.timeAt(d * 0.86)) / 0.28), e = k <= 0 ? 0.0001 : easeOutBack(k, 2.2); o.setMatrixAt(i, M.compose(V.set(x, -0.04, z), Q.setFromEuler(E.set(0.35 * Math.sin(i), ry, rz)), S.set(h * 0.85, h * e, h * (0.35 + w)))); }); o.instanceMatrix.needsUpdate = true; } };
      } },
      () => P.fukinoto(patch([[1.0, -1.35, 5, 0.42, 0.25, 1.5, 2.1], [-1.35, -0.6, 4, 0.35, 0.2, 1.4, 2.0], [2.1, 0.25, 3, 0.3, 0.15, 1.3, 1.8]], 4), { on: 7.0 }),
      { key: 'ume', make: ume(false) },
    ],
  },
  // 立春:梅が一輪ひらき、氷がゆるむ。東風解凍・黄鶯睍睆
  risshun: {
    trigger() { const y = groundH(...UME) + 1.42, o = [umeTip[0] - 0.95, y + 0.30, umeTip[2] + 0.30], h = bloom([[5, 0.066, 0.062, 1.30, 0, 0, { cup: 0.95, curl: -0.30, wide: 0.66, notch: 0.05, nx: 6, ny: 9 }]], petalMat(0xf8799a, { body: 'col*=.80+.30*smoothstep(.0,.06,length(vOP))+.10*n3(vOP*vec3(160.,20.,160.));' })), root = new THREE.Group();
      const st = mesh(merge([...Array.from({ length: 18 }, (_, i) => { const a = i * 2.4, l = 0.030 + 0.006 * (i % 3); return rod([0, 0, 0], [Math.cos(a) * 0.020, l, Math.sin(a) * 0.020], 0.0008, 3); })]), petalMat(0xfff0e0)), an = mesh(merge(Array.from({ length: 18 }, (_, i) => { const a = i * 2.4, l = 0.030 + 0.006 * (i % 3); return at(sph(0.0032, 6, 5), Math.cos(a) * 0.020, l, Math.sin(a) * 0.020); })), petalMat(0xffc428));
      root.add(h.root, st, an, mesh(at(sph(0.013, 10, 8), 0, -0.004, 0), mat({ a: 0x7a2432 }))); root.position.set(...o); root.rotation.set(1.05, 0, -0.18);
      const tw = new THREE.Group(), bark = mat({ a: 0x4a3a34, rough: 0.9, body: 'col*=.6+.8*n3(wp*vec3(60.,20.,60.));' }), rd = petalMat(0xe04a6e); mesh(merge([rod([0.42, -0.30, -0.10], [0.16, -0.10, -0.05], 0.014, 9), rod([0.16, -0.10, -0.05], [0, -0.012, -0.012], 0.010, 9), rod([0, -0.012, -0.012], [-0.22, 0.11, -0.03], 0.007, 8), rod([-0.10, 0.044, -0.02], [-0.14, 0.17, 0.02], 0.004, 7), rod([0.16, -0.10, -0.05], [0.13, 0.10, -0.08], 0.006, 7), rod([0.13, 0.10, -0.08], [0.17, 0.24, -0.07], 0.004, 7)]), bark, tw);
      mesh(merge([[-0.22, 0.12, -0.03, 1.2], [-0.14, 0.18, 0.02, 1], [0.13, 0.11, -0.065, 1.1], [0.17, 0.25, -0.07, 0.9], [-0.165, 0.09, -0.01, 0.9], [0.075, -0.035, -0.02, 1.15]].map(([x2, y2, z2, k]) => at(sph(0.017 * k, 12, 10), x2, y2, z2, 0, 0, 0, [1, 1.12, 1]))), rd, tw); tw.position.set(...o); const wrap = new THREE.Group(); wrap.add(root, tw);
      return { root: wrap, o, cam: camNear(o[0], o[1], o[2], 0.80, 0.10), set(t) { const k = ramp(t, 1.5, 2.9); wrap.visible = t > 0.4 && t < 6; wrap.scale.setScalar(1); tw.scale.setScalar(Math.max(0.001, ramp(t, 0.4, 1.0))); h.set(k); st.scale.setScalar(0.2 + 0.8 * k); an.scale.setScalar(0.2 + 0.8 * k); } }; },
    props: [{ key: 'ume', solid: true, from: 0, make: ume(true) }, () => { const T = [UME[0] - 0.62, UME[1] - 0.02], b = smallBird({ top: 0x7a7a3c, belly: 0xd4cba8, tail: 0.10 }); b.root.scale.setScalar(1.55); b.root.rotation.y = Math.PI - 0.35; return { root: b.root, at: T, set(t) { b.root.position.set(T[0] + 0.0, groundH(...UME) + 1.60, T[1]); b.set(t); } }; }],
  },
  // 雨水:雪が雨に変わる。土脉潤起
  usui: {
    trigger: rainDrop,
    props: [() => { const w = wagasa(), x = 2.55, z = -1.35; w.root.rotation.set(0.95, 0.5, -0.55); return { root: w.root, at: [x, z], set(t) { w.root.position.set(x, groundH(x, z) + 0.42, z); w.root.scale.setScalar(1.5); w.set(ramp(t, 7.0, 8.0)); } }; }],
  },
  // 啓蟄:土筆が土を押し上げ、天道虫が飛び立つ。蟄虫啓戸・菜虫化蝶
  keichitsu: {
    trigger() { const x = 1.05, z = -1.75, y = groundH(x, z) + 0.40, b = ladybug(); b.root.scale.setScalar(1.6);
      return { root: b.root, o: [x, y, z], cam: camNear(x, y - 0.12, z, 0.95, 0.16), set(t) { const k = ramp(t, 1.7, 2.6), f = Math.max(0, t - HIT); b.root.visible = t > 1.55 && t < 5; b.root.position.set(x + 0.004 + f * f * 0.5, y - 0.20 * (1 - k) + 0.035 + f * 0.35 + f * f * 0.4, z + 0.05 + f * 0.15); b.root.rotation.set(0.5 * (1 - ramp(t, 2.5, 2.8)), 0.3, 1.35 * (1 - ramp(t, 2.4, 2.8)) + 0.5 * Math.min(1, f * 3)); b.set(ramp(t, 2.55, 2.8), t * 160); } }; },
    props: [
      { solid: true, from: 0.9, make: () => { const q = P.tsukushi([[1.05, -1.75, 2.0, 0], [1.22, -1.88, 1.5, 1], [0.86, -1.84, 1.7, 2], [1.36, -1.70, 1.2, 0]], { on: 0.9, spread: 0.3, lean: 0.03 }); return q; } },
      () => P.tsukushi(patch([[0.2, -1.4, 7, 0.5, 0.3, 1.2, 1.9], [2.3, -1.6, 8, 0.6, 0.35, 1.3, 2.0], [-1.5, -0.6, 7, 0.6, 0.3, 1.2, 1.8]], 6), { on: 7.0 }),
      butterflies(0xfaf6e6, [[1.5, 0.95, -1.7, 0.4], [2.5, 1.15, -2.2, 2.6], [0.1, 0.85, -1.2, 4.4]]),
    ],
  },
  // 春分:桜がひらく。桜始開・雀始巣
  shunbun: {
    trigger(ctx) { const p = boughAt(ctx, 0.86), o = [p.x, p.y + 0.03, p.z + 0.03], root = new THREE.Group(), hs = [[0, 0, 0, 0.75, 0], [-0.10, 0.035, 0.02, 0.62, 0.3], [0.09, 0.05, -0.01, 0.62, 0.5]].map(([x, y, z, s, d]) => { const h = bloom([[5, 0.10, 0.095, 1.28, 0, 0, { cup: 0.45, curl: -0.12, notch: 0.22, wide: 0.66 }]], petalMat(0xfbd3df, { body: 'col=mix(vec3(.93,.38,.52),col,smoothstep(.012,.055,length(vOP)));' })), g = new THREE.Group(); g.add(h.root, mesh(merge([...Array.from({ length: 16 }, (_, i) => { const a = i * 2.4; return rod([0, 0, 0], [Math.cos(a) * 0.026, 0.040 + 0.006 * (i % 3), Math.sin(a) * 0.026], 0.0009, 3); }), rod([0, 0, 0], [0, -0.06, 0], 0.003, 5)]), petalMat(0xf4c0c8))); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.set(0.85 + d * 0.4, 0, -x * 5); root.add(g); return [h, d]; }); root.position.set(...o);
      return { root, o, cam: camNear(o[0], o[1], o[2], 0.95, -0.10), set(t) { hs.forEach(([h, d]) => h.set(ramp(t, 1.4 + d, 2.7 + d))); root.visible = t > 0.6 && t < 6; root.scale.setScalar(Math.max(0.001, easeOutBack(clamp01((t - 0.7) / 0.6)) * (1 - ramp(t, 4.6, 5.8)))); } }; },
    props: [() => P.nanohana(patch([[2.5, -1.6, 34, 0.95, 0.5, 0.9, 1.4], [3.9, -0.7, 26, 0.9, 0.6, 0.9, 1.4], [-2.2, -0.6, 20, 0.8, 0.4, 0.8, 1.2]], 8), { on: 6.9 }), perch({ top: 0x9a6236, belly: 0xe6dccb, tail: 0.055 }, 0.65, -1.0, { ry: 0.4 }), perch({ top: 0x9a6236, belly: 0xe6dccb, tail: 0.055 }, 0.98, -0.82, { ry: 2.7 })],
  },
  // 清明:ひとひらが水に落ち、花が満ちる。玄鳥至
  seimei: {
    trigger(ctx) { const p = boughAt(ctx), m = petalMat(0xfbcbd8), o = mesh(petal(0.085, 0.070, { cup: 0.7, curl: -0.3, notch: 0.2 }).translate(0, -0.04, 0), m), sp = splash(p.x, p.z, 0.35);
      return { ...all({ root: o, set(t) { const k = clamp01((t - 1.35) / (HIT - 1.35)), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65; o.visible = t > 0.6 && t < 6; o.scale.setScalar(ramp(t, 0.7, 1.2)); o.position.set(p.x + 0.30 * Math.sin(k * 8) * (1 - k), lerp(p.y - 0.08, 0.014, e), p.z + 0.12 * Math.sin(k * 11) * (1 - k)); const q = 1 - ramp(k, 0.85, 1); o.rotation.set(-1.5 + 1.3 * Math.sin(k * 11) * q, k * 5, 0.8 * Math.cos(k * 9) * q); } }, sp), o: [p.x, 0, p.z], cam: camFall(p.x, p.y - 0.15, p.z) }; },
    props: [flock({ top: 0x12182c, belly: 0xf4efe6, span: 0.34, len: 0.18, fork: 0.35, width: 0.05 }, 3, (s, i) => [1.6 + 5.2 * Math.cos(s * (0.62 + 0.05 * i) + i * 2.1), 2.0 + 0.9 * Math.sin(s * 0.9 + i * 1.7), -8.5 + 3.6 * Math.sin(s * (0.62 + 0.05 * i) + i * 2.1)], { size: 2.3, beat: 26, from: 6.4 })],
  },
  // 穀雨:牡丹がひらき、天気雨に虹。牡丹華
  kokuu: {
    trigger() { const x = 1.75, z = -1.35, y = groundH(x, z) + 0.44, pm = petalMat(0xf0628e, { body: 'col=mix(vec3(.62,.05,.18),col,smoothstep(.0,.11,length(vOP)));' }), h = bloom(PEONY, pm), g = new THREE.Group(), root = new THREE.Group();
      const lv = mesh(merge(Array.from({ length: 11 }, (_, i) => at(petal(0.19, 0.09, { wide: 0.45, curl: 0.25, cup: 0.35 }).rotateX(1.15 - 0.04 * i), 0, -0.36 + 0.022 * i, 0, 0, i * 2.4, 0))), leafMat(0x3f7034)), sm = mesh(at(stem(0.46, 0.010, 0), 0, -0.46, 0), leafMat(0x5a8a3c)); h.root.rotation.x = 0.55; g.add(h.root, lv, sm); root.add(g); g.position.set(x, y, z);
      return { root, o: [x, y, z], cam: camNear(x, y + 0.03, z, 1.15, 0.24), set(t) { const k = easeOutBack(clamp01((t - 0.6) / 0.9)); g.scale.setScalar(Math.max(0.001, k * 1.05)); g.position.y = y - 0.46 * (1 - Math.min(1, k)); h.set(ramp(t, 1.5, 3.0)); root.visible = t > 0.6 && t < 6.6; } }; },
    props: [() => P.botan([[1.75, -1.35, 1.15, 0.2], [2.30, -1.05, 1.25, 1.1], [2.75, -1.55, 1.05, 5.8], [1.25, -0.95, 1.05, 6.1], [2.15, -1.75, 0.95, 0.9], [3.2, -1.0, 1.15, 5.5], [-1.9, -0.5, 1.0, 0.4], [-1.45, -0.75, 0.9, 1.2]], { on: 6.6 })],
  },
  // 立夏:蛙が水に跳びこむ。蛙始鳴
  rikka: {
    trigger() { const x = 1.5, z = -4.95, o = [x, 0, z], sx = 0.95, sz = -3.75, sy = 0.255, st = mesh(at(sph(0.24, 26, 18), 0, 0, 0, 0, 0.5, 0, [1.3, 0.62, 0.95]), mat({ a: 0x7a7a72, rough: 0.8, body: 'col*=.55+.8*fbm(wp*8.);col=mix(col,vec3(.16,.26,.07),smoothstep(.55,.75,n3(wp*7.))*smoothstep(.0,.6,wn.y)*.8);' })), f = frog(), sp = splash(x, z, 1.7); f.root.scale.setScalar(1.7); f.root.rotation.order = 'YXZ'; f.root.rotation.y = Math.atan2(-(z - sz), x - sx);
      st.position.set(sx, 0.03, sz); return { ...all({ root: st, set(t) { st.visible = t > 0.5 && t < 5.6; st.scale.setScalar(Math.max(0.001, easeOutBack(clamp01((t - 0.5) / 0.4)))); } }, { root: f.root, set(t) { const k = clamp01((t - 2.15) / (HIT - 2.15)), e = easeOutBack(clamp01((t - 0.7) / 0.4)); f.root.visible = t > 0.7 && t < HIT + 0.05; f.root.position.set(lerp(sx, x, k), sy + (0.75 * 4 * k * (1 - k)) - (sy + 0.02) * k * k, lerp(sz, z, k)); f.root.rotation.z = k > 0 ? 0.65 - 1.5 * k : 0.05 - 0.12 * ramp(t, 1.9, 2.15); f.leap(k > 0 ? Math.min(1, k * 5) * (1 - 0.3 * k) : 0); f.root.scale.set(1.7 * e, 1.7 * e * (1 + 0.05 * Math.sin(t * 11) * (k > 0 ? 0 : 1)), 1.7 * e); } }, sp), o, cam: [[1.7, sx + 0.75, 0.72, sz + 1.15, sx, sy + 0.02, sz, 36, 24], [2.2, sx + 0.95, 0.75, sz + 1.1, sx + 0.1, sy + 0.08, sz - 0.25, 38, 26], [2.8, x + 1.5, 0.8, z + 1.9, x, 0.2, z, 40, 28], [3.7, x + 1.0, 0.7, z + 1.7, x + 0.2, 0.12, z - 0.8, 42, 32]] }; },
    props: [() => koinobori(10.6, -41)],
  },
  // 小満:麦の穂先から天道虫が飛び、黄金色が広がる。麦秋至
  shoman: {
    trigger() { const x = 1.55, z = -1.0, h = 0.86, y = groundH(x, z) + h, b = ladybug(), root = new THREE.Group(), g = [], N = 11; b.root.scale.setScalar(1.5);
      for (let k = 0; k < N; k++) { const u = k / (N - 1); for (let j = 0; j < 4; j++) { const a = j * 1.571 + (k % 2) * 0.785; g.push(at(sph(0.010, 9, 7), Math.cos(a) * 0.012 * (1 - u * 0.4), u * 0.13, Math.sin(a) * 0.012 * (1 - u * 0.4), 0, 0, 0, [0.75, 1.5, 0.75]), rod([Math.cos(a) * 0.014, u * 0.13 + 0.01, Math.sin(a) * 0.014], [Math.cos(a) * 0.045, u * 0.13 + 0.16, Math.sin(a) * 0.045], 0.0009, 3)); } }
      const e = mesh(merge(g), petalMat(0xe8b24a, { a: 0x86a848, b: 0xecb44a })), s = mesh(rod([0, 0, 0], [0, -h, 0], 0.005, 6), leafMat(0xb8a850)), ear = new THREE.Group(); ear.add(e, s); ear.position.set(x, y, z); root.add(ear, b.root);
      return { root, o: [x, y, z], cam: camNear(x, y + 0.07, z, 0.95, 0.10), set(t) { const f = Math.max(0, t - HIT), k = ramp(t, 1.0, 2.5); root.visible = t > 0.5 && t < 6; ear.scale.setScalar(Math.max(0.001, ramp(t, 0.5, 1.2))); ear.rotation.z = -0.10 * k * (1 - ramp(t, 2.8, 2.9)) + (f > 0 ? 0.16 * Math.sin(f * 14) * Math.exp(-f * 3) : 0); b.root.position.set(x + 0.018 + f * f * 0.6, y - 0.30 + 0.44 * k + f * 0.42 + f * f * 0.3, z + 0.018); b.root.rotation.set(0.1, 0.5, 1.45 * (1 - ramp(t, 2.45, 2.8)) + 0.5 * Math.min(1, f * 3)); b.set(ramp(t, 2.5, 2.8), t * 160); b.root.visible = t > 0.9; } }; },
    props: [],
  },
  // 芒種:苗に止まった蛍がともる。腐草為螢
  boshu: {
    trigger() { const o = [0.55, 0.42, -6.3], g = glow(0xc8ff50, 1.2), root = new THREE.Group(), blade = mesh(petal(0.50, 0.018, { wide: 0.35, curl: 0.25, cup: 0.3 }), leafMat(0x86b84a)), body = mesh(merge([at(sph(0.006, 10, 8), 0, 0, 0, 0, 0, 0, [2.4, 1, 1.1])]), mat({ a: 0x1c1410, rough: 0.4 })); blade.position.set(o[0], -0.04, o[2] - 0.11); g.root.scale.setScalar(0.16); root.add(blade, body, g.root);
      return { root, o, cam: camNear(o[0], o[1], o[2], 1.15, 0.20), set(t) { const k = ramp(t, 0.5, 2.2), a = 1 - k, x = o[0] + a * (1.6 + 0.4 * Math.sin(t * 3)), y = o[1] + 0.02 + a * (0.7 + 0.3 * Math.sin(t * 4.3)), z = o[2] + a * 1.2 * Math.sin(t * 2.1); g.root.position.set(x, y - 0.004, z); body.position.set(x, y, z); const f = Math.exp(-Math.max(0, t - HIT) * 1.2); g.set(t < HIT ? (0.35 + 0.65 * (1 - k)) * (t > 0.4 ? 1 : 0) * (0.5 + 0.5 * Math.sin(t * 4)) + 0.2 * ramp(t, 0.4, 0.8) : 1.1 + 1.6 * f); g.root.scale.setScalar(t < HIT ? 0.16 : 0.17 + 0.17 * f); blade.scale.setScalar(ramp(t, 0.4, 1.2)); root.visible = t > 0.4 && t < 6.2; } }; },
    props: [],
  },
  // 夏至:紫陽花の葉をつたう雫。菖蒲華
  geshi: {
    trigger() { const x = 1.65, z = -1.45, y = groundH(x, z) + 0.46, S = snail(), o = [x, y, z]; S.root.scale.setScalar(1.7); S.root.rotation.set(0, -0.5, 0.05); const lf = mesh(petal(0.30, 0.20, { wide: 0.45, curl: -0.18, cup: 0.25 }).rotateX(1.45), leafMat(0x3f7a34)), d = mesh(sph(0.016, 14, 10), mat({ a: 0xbcd4e8, rough: 0.04, transparent: true, opacity: 0.8 })), root = new THREE.Group(); root.add(S.root, lf, d);
      const lx = x + 0.30, ly = y - 0.12, lz = z + 0.26; lf.position.set(lx - 0.12, ly - 0.02, lz - 0.06); lf.rotation.y = 0.9;
      return { root, o, cam: camNear(x + 0.08, y, z, 1.20, 0.20), set(t) { const k = clamp01((t - 2.25) / (HIT - 2.25)); root.visible = t > 0.9 && t < 6.4; root.children.forEach((c) => c !== d && c.scale.setScalar((c === lf ? 1 : 1.7) * Math.max(0.001, ramp(t, 0.9, 1.5)))); S.root.position.set(lx - 0.02 + 0.012 * t, ly + 0.0, lz + 0.02); d.visible = t < HIT; d.position.set(x + 0.02, y + 0.16 + 0.75 * (1 - k * k), z + 0.09); } }; },
    props: [
      { solid: true, from: 0.7, make: () => P.ajisai([[1.65, -1.45, 1.0, 0.0]], { on: 0.7 }) },
      () => P.ajisai([[2.55, -1.15, 1.15, 1.0], [3.45, -1.55, 1.2, 2.0], [-1.9, -0.7, 0.95, 0.5]], { on: 6.7 }),
      () => P.shobu(patch([[0.35, -2.9, 9, 0.55, 0.3, 0.95, 1.25], [-1.6, -2.6, 8, 0.5, 0.3, 0.9, 1.2]], 9), { on: 6.8 }),
    ],
  },
  // 小暑:流れ星が湖に落ち、天の川がかかる。七夕・蓮始開
  shosho: {
    trigger() { const o = [0.9, 0, -9.5], h = glow(0xd8e4ff, 1.6), n = 16, tr = Array.from({ length: n }, () => glow(0x9ab8ff, 0.4)), root = new THREE.Group(); root.add(h.root, ...tr.map((q) => q.root)); const path = (k) => [o[0] - 9 * (1 - k), 0.05 + 8.2 * (1 - k), o[2] - 9 * (1 - k)], sp = splash(o[0], o[2], 1.2);
      return { ...all({ root, set(t) { const k = clamp01((t - 1.55) / (HIT - 1.55)), e = k * k * 0.5 + k * 0.5; root.visible = t > 1.5 && t < 4.4; h.root.position.set(...path(e)); const f = t > HIT ? Math.exp(-(t - HIT) * 3) : 1; h.set(k <= 0 ? 0 : f * 2); h.root.scale.setScalar(0.34 + (t > HIT ? 0.9 * (1 - f) : 0)); tr.forEach((q, i) => { const u = Math.max(0, e - (i + 1) * 0.022); q.root.position.set(...path(u)); q.root.scale.setScalar(0.26 * (1 - i / n)); q.set(k > 0 && u > 0 ? f * (1 - i / n) * 0.9 : 0); }); } }, sp), o, cam: [[1.3, 0.8, 1.6, -3.4, -2.6, 4.4, -14, 42, 34], [2.0, 1.2, 1.3, -5.2, -0.8, 2.2, -11, 42, 32], [2.8, 1.6, 0.8, -6.6, 0.9, 0.2, -9.5, 40, 30], [3.7, 1.7, 0.8, -7.2, 1.0, 0.3, -11, 42, 32]] }; },
    props: [() => tanabata(3.75, -1.9), () => P.hasu([[1.5, -4.35, 1.0, 0.3], [2.6, -4.75, 0.9, 2.0], [0.5, -4.15, 0.85, 4.0]], { on: 6.8 })],
  },
  // 大暑:風鈴が鳴り、入道雲が立つ
  taisho: {
    trigger(ctx) { const p = boughAt(ctx), o = [p.x, 0, p.z]; return { o: [p.x, p.y - 0.25, p.z], cam: [[1.75, p.x + 0.45, p.y - 0.45, p.z + 1.75, p.x, p.y - 0.28, p.z, 36, 24], [2.8, p.x + 0.35, p.y - 0.42, p.z + 1.45, p.x, p.y - 0.28, p.z, 36, 24], [3.7, p.x + 1.3, p.y - 0.6, p.z + 1.9, p.x + 0.3, p.y - 0.6, p.z - 1.5, 42, 32]] }; },
    props: [
      { key: 'furin', solid: true, from: 0.6, make: (ctx) => { const p = boughAt(ctx), f = furin(); f.root.position.set(p.x, p.y - 0.17, p.z); return { root: f.root, at: [p.x, p.z], set(t, clock) { f.root.scale.setScalar(Math.max(0.001, easeOutBack(clamp01((t - 0.6) / 0.5)))); f.set(clock, ramp(t, 2.45, 2.7) * Math.exp(-Math.max(0, t - 2.8) * 0.9) + 0.6 * ramp(t, 7.9, 8.1) * Math.exp(-Math.max(0, t - 8.1) * 1.1)); } }; } },
      () => P.himawari([[2.25, -1.75, 1.15, -0.3], [2.85, -1.95, 1.35, -0.1], [3.45, -1.6, 1.2, -0.45], [3.95, -2.2, 1.45, -0.2], [4.6, -1.7, 1.25, -0.5], [2.55, -1.15, 0.9, -0.2], [-1.75, -1.0, 1.0, 0.4], [-2.2, -1.35, 1.2, 0.5]], { on: 6.7 }),
    ],
  },
  // 立秋:赤とんぼが水面を打つ。涼風至・寒蝉鳴
  risshu: {
    trigger() { const o = [1.1, 0, -3.95], d = dragonfly(), sp = splash(o[0], o[2], 0.55); d.root.scale.setScalar(2.4);
      const path = (t) => { const s = t - HIT, a = Math.abs(s); return [o[0] - 0.02 + 0.95 * s + (s > 0 ? 0.5 * s * s : 0), 0.10 + 0.62 * Math.min(1, a / 0.55) ** 2 * (0.75 + 0.25 * Math.sin(t * 2)) + (s > 0.5 ? (s - 0.5) * 0.6 : 0), o[2] + 0.35 * Math.sin(s * 1.6)]; };
      return { ...all({ root: d.root, set(t) { d.root.visible = t > 0.6 && t < 5.2; follow(d.root, path, t); d.root.rotation.z = 0.10 + 0.5 * Math.exp(-(((t - HIT) / 0.16) ** 2)); d.flap(t * 150); } }, sp), o, cam: [[1.7, o[0] - 0.2, 0.85, o[2] + 1.9, o[0] - 0.75, 0.55, o[2], 38, 26], [2.8, o[0] + 0.45, 0.62, o[2] + 1.6, o[0], 0.14, o[2], 36, 24], [3.7, o[0] + 0.7, 0.8, o[2] + 1.5, o[0] + 0.3, 0.3, o[2] - 0.8, 42, 32]] }; },
    props: [{ key: 'tombo', make: () => { const L = Array.from({ length: 6 }, (_, i) => ({ d: dragonfly(undefined, true), i })), root = new THREE.Group(); L.forEach(({ d }) => { d.root.scale.setScalar(3.8); root.add(d.root); });
      return { root, at: [1, -2.5], span: 3, set(t, clock) { L.forEach(({ d, i }) => { const f = (s) => { const u = s * 0.55 + i * 1.9; return [0.6 + 2.6 * Math.sin(u) + i * 0.35 - 0.6, 1.35 + 0.22 * i + 0.16 * Math.sin(u * 2.3 + i), -2.3 - 0.45 * i + 1.0 * Math.cos(u * 0.9)]; }; follow(d.root, f, clock); d.flap(clock * 150 + i); }); } }; } }],
  },
  // 処暑:線香花火の火玉が落ち、花火が上がる
  'shosho-aki': {
    trigger(ctx) { const p = boughAt(ctx), x = p.x, z = p.z, y0 = p.y - 0.5, root = new THREE.Group(), g = glow(0xff7a28, 1.5), s = mesh(merge([rod([x, p.y, z], [x, y0, z], 0.0028, 5), at(cyl(0.006, 0.003, 0.10, 8), x, y0 + 0.05, z)]), mat({ a: 0xd84a5a })), n = 46, r = rng(77), sp2 = [], N = [];
      for (let i = 0; i < n; i++) { const a = r() * 6.28, b = (r() - 0.35) * 1.9, l = 0.12 + 0.20 * r(), d = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; const e = d.map((v) => v * l), sub = [0, 1, 2, 3].map((k) => [e[0] + Math.cos(k * 1.9 + i) * 0.045, e[1] + Math.sin(k * 2.3 + i) * 0.045, e[2] + Math.sin(k * 1.9 + i) * 0.045]); const o = new THREE.Mesh(merge([rod(d.map((v) => v * 0.02), e, 0.0011, 3), ...sub.map((q) => rod(e, q, 0.0009, 3))]), mat({ a: 0xffb050, glowA: 7, glowB: 7 })); root.add(o); sp2.push(o); N.push(r()); }
      root.add(g.root, s); const c = splash(x, z, 0.7);
      return { ...all({ root, set(t) { const k = clamp01((t - FALL) / (HIT - FALL)), y = lerp(y0, 0.02, k * k), on = ramp(t, 0.6, 1.0); root.visible = t > 0.55 && t < 5; g.root.position.set(x, y, z); g.root.scale.setScalar(0.16 + 0.02 * Math.sin(t * 40)); g.set(t > HIT ? Math.exp(-(t - HIT) * 5) * 3 : on * 1.5); s.visible = t < 4; sp2.forEach((o, i) => { const q = Math.floor(t * 15 + N[i] * 7), h = Math.abs(Math.sin(q * 91.7 + i * 13.3)); o.visible = t > 0.95 && t < FALL && h > 0.62; o.position.set(x, y, z); o.rotation.y = q; o.scale.setScalar(0.5 + 0.6 * h); }); } }, c), o: [x, 0, z], cam: camFall(x, y0 + 0.02, z) }; },
    props: [{ sky: true, from: HIT, make: () => { const f = fireworks([[4.9, -26, 62, 0xff5a30, 0xffd060, 24], [5.7, 24, 74, 0x4a90ff, 0xc8f0ff, 26, 1], [6.6, -52, 58, 0x50e080, 0xffffff, 20], [7.5, 6, 88, 0xffb040, 0xffd890, 36, 2], [8.2, -40, 76, 0xe050d0, 0x80c0ff, 26, 1], [8.7, 34, 62, 0xff4040, 0xfff0a0, 23], [9.2, -12, 66, 0x60b0ff, 0xffffff, 22, 1], [10.1, 26, 78, 0xffc050, 0xffe0a0, 30, 2], [10.8, -36, 70, 0xff5050, 0x80ffb0, 25, 1], [11.6, 8, 80, 0x60a0ff, 0xffd0ff, 28], [12.5, -20, 74, 0xffb040, 0xffe0a0, 30, 2], [13.6, 20, 70, 0xe060c0, 0xffffff, 24]]); return { root: f.root, set: (t) => f.set(t) }; } }],
  },
  // 白露:草の先の露が落ちる。草露白
  hakuro: {
    trigger() { const x = 1.0, z = -3.75, o = [x, 0, z], tip = 0.92, root = new THREE.Group(), bl = mesh(merge([at(petal(1.05, 0.032, { wide: 0.3, curl: 0.42, cup: 0.4, ny: 14 }), 0, 0, 0)]), leafMat(0x9aa850, { glowA: 0.16 })), dm = mat({ a: 0xd8e6ee, rough: 0.02, transparent: true, opacity: 0.85, body: 'float fr=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.);totalEmissiveRadiance+=skySoft(refract(-normalize(cameraPosition-wp),wn,.75)*vec3(1.,-1.,1.),wv,.05)*.5+skySoft(reflect(-normalize(cameraPosition-wp),wn),wv,.05)*(.2+.8*fr);diffuseColor.a=.55+.4*fr;' }), d = mesh(sph(0.030, 24, 18), dm), bd = mesh(merge([0.25, 0.42, 0.55, 0.68, 0.80].map((v, i) => at(sph(0.007 + 0.005 * ((i * 7) % 3), 12, 9), 0.004 * (i % 2 ? 1 : -1), 1.05 * v + 0.008, 0.42 * 1.05 * v * v + 0.006))), dm), g = new THREE.Group(); g.add(bl, bd); g.position.set(x, 0, z - 0.42); root.add(g, d); const sp = splash(x, z, 0.9);
      return { ...all({ root, set(t) { const k = clamp01((t - 2.35) / (HIT - 2.35)), v = lerp(0.62, 0.985, ramp(t, 1.2, 2.35)), grow = ramp(t, 0.4, 1.1), sag = 0.10 * v * (k > 0 ? Math.exp(-k * 6) : 1); root.visible = t > 0.4 && t < 6.2; g.scale.setScalar(Math.max(0.001, grow)); g.rotation.x = sag + (k > 0 ? 0.08 * Math.sin(k * 20) * Math.exp(-k * 3) : 0); const y = 1.05 * v, q = 0.42 * 1.05 * v * v, c = Math.cos(g.rotation.x), s = Math.sin(g.rotation.x); d.visible = t < HIT && t > 0.9; d.scale.setScalar(ramp(t, 0.9, 1.4)); const py = y * c - q * s, pz = z - 0.42 + y * s + q * c; d.position.set(x, k > 0 ? lerp(1.0, 0.03, k * k) : py + 0.012, k > 0 ? lerp(pz, z, k) : pz); } }, sp), o, cam: [[1.75, x + 0.55, 0.95, z + 1.35, x, 0.86, z - 0.1, 36, 24], [2.35, x + 0.55, 0.90, z + 1.35, x, 0.80, z, 36, 24], [2.8, x + 0.6, 0.62, z + 1.5, x, 0.14, z, 38, 26], [3.7, x + 0.8, 0.65, z + 1.6, x + 0.1, 0.12, z - 0.6, 42, 32]] }; },
    props: [
      () => { const r = rng(63), g = [], G = 160; for (let i = 0; i < G; i++) { const x = (r() - 0.4) * 9, z = -2.9 + r() * 4.4, y = groundH(x, z); g.push(at(sph(0.006 + 0.006 * r(), 8, 6), x, y + 0.10 + 0.28 * r(), z)); } return { root: mesh(merge(g), mat({ a: 0xdce8f0, rough: 0.03, body: 'float fr=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.);totalEmissiveRadiance+=skySoft(reflect(-normalize(cameraPosition-wp),wn),wv,.05)*(.5+.8*fr)+uLB*.25;' })), at: [0.5, -1], span: 4 }; },
      perch({ top: 0x23262c, belly: 0xf2f0ea, face: 0xeceae4, tail: 0.13 }, 0.15, -1.55, { ry: 2.7, scale: 1.7 }),
    ],
  },
  // 秋分:彼岸花がひらく
  shubun: {
    trigger() { const x = 1.7, z = -1.55, H = 0.52, y = groundH(x, z) + H, pm = petalMat(0xe8141c, { rough: 0.5 }), hs = [], root = new THREE.Group(), g = new THREE.Group();
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, h = bloom([[6, 0.115, 0.016, 1.55, 0, 0, { curl: -0.75, cup: 0.4, wave: 0.5, ny: 9 }]], pm), q = new THREE.Group(); q.add(h.root); q.position.set(Math.cos(a) * 0.035, 0.02, Math.sin(a) * 0.035); q.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05); g.add(q); hs.push(h); }
      const w = [], W = new THREE.Group(); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; for (let j = 0; j < 6; j++) { const b = a + (j - 2.5) * 0.16, e = 0.17 + 0.02 * (j % 2), p1 = [Math.cos(b) * e * 0.72, 0.005 + 0.012 * j, Math.sin(b) * e * 0.72], p2 = [Math.cos(b) * e, 0.075 + 0.014 * j, Math.sin(b) * e]; w.push(rod([Math.cos(a) * 0.035, 0.02, Math.sin(a) * 0.035], p1, 0.0013, 3), rod(p1, p2, 0.0011, 3), at(sph(0.0035, 5, 4), ...p2)); } } mesh(merge(w), pm, W); g.add(W);
      const s = mesh(at(stem(H, 0.0065, 0), 0, -H, 0), leafMat(0x6a9048)); g.add(s); g.position.set(x, y, z); root.add(g);
      return { root, o: [x, y, z], cam: camNear(x, y, z, 1.05, 0.16), set(t) { const k = ramp(t, 1.4, 2.9), u = ramp(t, 0.5, 1.4); hs.forEach((h) => h.set(k)); W.scale.setScalar(0.25 + 0.75 * k); g.position.y = y - H * (1 - u); g.scale.setScalar(0.5 + 0.5 * u); root.visible = t > 0.5 && t < 6.6; } }; },
    props: [() => P.higanbana(patch([[2.0, -1.5, 20, 0.85, 0.35, 0.95, 1.3], [3.7, -1.3, 22, 0.95, 0.5, 0.95, 1.35], [-1.9, -0.7, 26, 0.85, 0.35, 0.9, 1.2], [0.3, -0.9, 10, 0.5, 0.2, 0.85, 1.1]], 11), { on: 6.6 })],
  },
  // 寒露:鈴虫の声が月夜に響く。鴻雁来・菊花開
  kanro: {
    trigger() { const x = 0.95, z = -3.75, y0 = 0.05, b = bellCricket(), st = mesh(at(sph(0.20, 26, 18), 0, 0, 0, 0, 0.4, 0, [1.25, 0.62, 0.9]), mat({ a: 0x6a6a68, rough: 0.85, body: 'col*=.55+.8*fbm(wp*9.);' })), root = new THREE.Group(); st.position.set(x, y0 + 0.02, z); b.root.position.set(x - 0.02, y0 + 0.140, z + 0.06); b.root.scale.setScalar(2.1); b.root.rotation.y = 0.45; root.add(st, b.root);
      return { root, o: [x, y0 + 0.2, z], cam: camNear(x, y0 + 0.17, z, 1.0, 0.20), set(t) { const k = ramp(t, 1.7, 2.1) * (1 - ramp(t, 4.4, 4.8)); const e = easeOutBack(clamp01((t - 0.6) / 0.5)); root.visible = t > 0.6 && t < 6.6; st.scale.setScalar(e); b.root.scale.setScalar(2.1 * e); b.sing(t * 190, k); } }; },
    props: [
      () => tsukimi(2.35, -1.15, 1.45),
      () => P.kiku(patch([[3.6, -1.1, 16, 0.55, 0.35, 1.0, 1.4], [-1.7, -0.7, 12, 0.55, 0.3, 0.9, 1.3]], 13), { on: 6.8 }),
      flock({ top: 0x4a3e34, belly: 0x8a7a68, span: 1.5, len: 0.8, neck: 0.32, width: 0.26 }, 7, (s, i) => { const r = Math.ceil(i / 2), q = i % 2 ? 1 : -1; return [-6 + 2.6 * (s - 5) - r * 1.6, 13.4 + 0.75 * (s - 5) - r * 0.25 * q + 0.12 * Math.sin(s * 1.5 + i), -46 + r * 1.3 * q]; }, { size: 1.5, beat: 6.5, amp: 0.55, from: 5.8 }),
    ],
  },
  // 霜降:紅葉が一枚、水に落ちる。楓蔦黄
  soko: {
    trigger(ctx) { const p = boughAt(ctx), s = new THREE.Shape(); const pts = []; for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + (i - 3) * 0.72, l = [0.40, 0.72, 0.92, 1, 0.92, 0.72, 0.40][i]; pts.push([a - 0.30, 0.34], [a - 0.10, l * 0.66], [a, l], [a + 0.10, l * 0.66]); } pts.push([Math.PI / 2 + 3 * 0.72 + 0.3, 0.34]); pts.forEach(([a, r], i) => s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 0.105, Math.sin(a) * r * 0.105)); const g = new THREE.ShapeGeometry(s, 4), o = mesh(merge([g, rod([0, 0, 0], [0.01, -0.10, 0.01], 0.0022, 4)]), petalMat(0xd4220e, { body: 'float a=atan(vOP.x,vOP.y);col=mix(col,vec3(.95,.45,.08),smoothstep(.09,.0,length(vOP.xy))*.6);col*=1.-.35*smoothstep(.10,.0,abs(fract(a/.72+.5)-.5));' })), sp = splash(p.x, p.z, 0.4);
      return { ...all({ root: o, set(t) { const k = clamp01((t - 1.35) / (HIT - 1.35)), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65, q = 1 - ramp(k, 0.86, 1); o.visible = t > 0.6 && t < 6; o.scale.setScalar(Math.max(0.001, 1.3 * ramp(t, 0.6, 1.1))); o.position.set(p.x + 0.34 * Math.sin(k * 8.5) * (1 - k), lerp(p.y - 0.12, 0.016, e), p.z + 0.12 * Math.sin(k * 10) * (1 - k)); o.rotation.set(-1.52 + 1.45 * q * Math.cos(k * 10), 0, k * 4.5 + 0.7 * q * Math.sin(k * 9), 'YXZ'); } }, sp), o: [p.x, 0, p.z], cam: camFall(p.x, p.y - 0.18, p.z) }; },
    props: [kakiTree],
  },
  // 立冬:木枯らしが葉を巻き上げる。山茶始開・金盞香
  ritto: {
    trigger() { const o = [0.7, 0, -6.4], n = 130, r = rng(29), L = Array.from({ length: n }, () => [r(), r(), r(), r()]), m = petalMat(0xffffff, { body: 'col=mix(vec3(.62,.12,.03),vec3(.80,.38,.06),n3(floor(wp*3.)));' }), i = new THREE.InstancedMesh(petal(0.105, 0.060, { cup: 0.5, curl: -0.25, nx: 2, ny: 4 }), m, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(); i.frustumCulled = false; i.castShadow = true;
      return { root: i, o, cam: [[1.75, o[0] + 1.0, 1.15, o[2] + 3.9, o[0], 0.75, o[2], 40, 28], [2.8, o[0] + 0.8, 0.95, o[2] + 3.2, o[0], 0.70, o[2], 40, 28], [3.7, o[0] + 0.9, 0.9, o[2] + 2.6, o[0] + 0.2, 0.5, o[2] - 1.2, 44, 34]], set(t) { const g = ramp(t, 0.6, 2.2), x = Math.max(0, t - HIT); i.visible = t > 0.6 && t < 5.6; L.forEach(([a, b, c, d], k) => { const h = (0.06 + 1.55 * b) * g, w = 4.6 + 2.2 * (1 - b), an = a * 6.28 + t * w, R = (0.14 + 0.48 * b + 0.10 * c) * (1.7 - 0.7 * g) + x * x * (1.6 + 2.5 * c) ; V.set(o[0] + Math.cos(an) * R, Math.max(0.03, h + x * 0.35 * c - x * x * 0.15), o[2] + Math.sin(an) * R); M.compose(V, Q.setFromEuler(E.set(t * (3 + 5 * c) + d * 6, an, t * (2 + 4 * a))), S.setScalar(ramp(t, 0.6 + 0.8 * d, 1.0 + 0.8 * d) * (0.8 + 0.6 * c))); i.setMatrixAt(k, M); }); i.instanceMatrix.needsUpdate = true; } }; },
    props: [() => P.bush([[2.75, -1.35, 1.25, 0.3], [3.75, -1.75, 1.45, 2.0]], { leaf: 0x24502c, fruit: { geo: SAZANKA, color: 0xee3a72, n: 26, s: 1.15 }, core: { geo: merge(Array.from({ length: 12 }, (_, i) => at(cyl(0.0025, 0.002, 0.028, 4), Math.cos(i * 2.4) * 0.010, 0.016, Math.sin(i * 2.4) * 0.010))), color: 0xffc62c } }, { on: 6.6 }), () => P.suisen(patch([[1.2, -1.1, 14, 0.5, 0.3, 1.0, 1.35], [-1.6, -0.6, 14, 0.55, 0.3, 1.0, 1.3]], 14), { on: 6.9 })],
  },
  // 小雪:はじめの雪のひとひら。橘始黄
  shosetsu: {
    trigger() { const o = [0.9, 0, -6.6], f = snowflake(0.16), sp = splash(o[0], o[2], 0.35), root = new THREE.Group(); root.add(f);
      return { ...all({ root, set(t) { const k = clamp01((t - 0.8) / (HIT - 0.8)); root.visible = t > 0.6 && t < HIT + 0.25; f.position.set(o[0] + 0.22 * Math.sin(k * 6) * (1 - k), lerp(2.5, 0.02, k), o[2]); f.rotation.set(0.35 * Math.sin(k * 7) - 0.9 * ramp(k, 0.8, 1), 0.7 * Math.sin(k * 5), k * 2.2); f.scale.setScalar(ramp(t, 0.6, 1.1) * (1 - ramp(t, HIT, HIT + 0.22))); } }, sp), o, cam: [[1.5, o[0] + 0.4, 1.75, o[2] + 2.0, o[0], 1.65, o[2], 36, 24], [2.2, o[0] + 0.5, 1.05, o[2] + 1.9, o[0], 0.80, o[2], 36, 24], [2.8, o[0] + 0.6, 0.62, o[2] + 2.0, o[0], 0.12, o[2], 38, 26], [3.7, o[0] + 0.8, 0.6, o[2] + 1.9, o[0] + 0.15, 0.12, o[2] - 0.6, 42, 32]] }; },
    props: [() => P.bush([[2.75, -1.35, 1.1, 0.3], [3.65, -1.8, 1.35, 2.0]], { leaf: 0x2a5a2c, w: 0.055, l: 0.12, n: 170, snow: 0.42, fruit: { geo: at(sph(0.042, 16, 12), 0, 0.01, 0, 0, 0, 0, [1.06, 0.88, 1.06]), color: 0xff8a10, n: 30 } }, { on: 6.6 })],
  },
  // 大雪:枝の雪が落ち、しんしんと積もる。閉塞成冬
  taisetsu: {
    trigger(ctx) { const p = boughAt(ctx), r = rng(37), lumps = Array.from({ length: 26 }, (_, i) => ({ dx: (r() - 0.5) * 0.55, dy: 0.05 + r() * 0.08, dz: (r() - 0.5) * 0.14, s: 0.035 + 0.065 * r(), d: r() * 0.16, v: (r() - 0.5) * 0.4 })), m = mat({ a: 0xeaf0fa, rough: 0.95, vertex: 'vec3 sw=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;transformed*=1.+.22*sin(position.x*5.+sw.x*40.)*sin(position.y*4.+1.)+.14*sin(position.z*9.+position.y*7.);' }), root = new THREE.Group(), puff = makePuffs(14); lumps.forEach((l) => { l.o = mesh(sph(1, 14, 10), m, root); }); root.add(puff); const sp = splash(p.x, p.z, 2.0);
      return { ...all({ root, set(t) { const g = ramp(t, 0.5, 1.6); root.visible = t > 0.5 && t < 5; lumps.forEach(({ o, dx, dy, dz, s, d, v }) => { const k = clamp01((t - FALL - d) / (HIT - FALL)); o.visible = k < 1; o.position.set(p.x + dx + v * k * 0.5, lerp(p.y + dy - dx * 0.12, -0.05, k * k), p.z + dz); o.scale.set(s * g * 1.25, s * g * (0.75 + 0.3 * k), s * g); }); const a = t - HIT; puff.userData.set(Array.from({ length: 14 }, (_, i) => { if (a < 0) return [0, -50, 0, 0, 0]; const an = i * 2.4, R = 0.25 + (0.5 + 0.35 * Math.sin(i * 7)) * (1 - Math.exp(-a * 2.4)) * 1.6; return [p.x + Math.cos(an) * R, 0.12 + 0.35 * (1 - Math.exp(-a * 3)) * (0.5 + 0.5 * Math.sin(i * 5) ** 2), p.z + Math.sin(an) * R, 0.16 + 0.55 * (1 - Math.exp(-a * 2)), 0.42 * Math.exp(-a * 1.6)]; })); } }, sp), o: [p.x, 0, p.z], cam: camFall(p.x, p.y + 0.02, p.z) }; },
    props: [(ctx, back) => { const k = kamakura(3.75, -2.0, 0.92); return { ...k, set(t, c, a, now) { k.root.userData.light.intensity = 1.6 * (back ? 1 - ramp(now, 3.4, 4.2) : ramp(t, 4, 6)); } }; }, () => yukiusagi(1.45, -0.75, 1.5, 2.8), () => yukiusagi(1.95, -0.45, 1.15, 2.5), () => yukiusagi(-1.55, -0.35, 1.3, 0.4)],
  },
  // 冬至:柚子がひとつ水に落ちる
  toji: {
    trigger(ctx) { const p = boughAt(ctx), y = makeYuzu(() => 99), o = y.list[0].o; const root = new THREE.Group(); root.add(o); const sp = splash(p.x, p.z, 1.6);
      return { ...all({ root, set(t) { const k = clamp01((t - 2.05) / (HIT - 2.05)), a = Math.max(0, t - HIT); root.visible = t > 0.6 && t < 6.4; const e = easeOutBack(clamp01((t - 0.6) / 0.6)); o.scale.setScalar(Math.max(0.001, e * 1.05)); o.position.set(p.x, k < 1 ? lerp(p.y - 0.17, 0.0, k * k) : 0.02 - 0.16 * Math.exp(-a * 2.6) * Math.cos(a * 9), p.z); o.rotation.set(k * 1.2 + 0.2 * Math.sin(a * 5) * Math.exp(-a), 0.4, 0.2 * k); } }, sp), o: [p.x, 0, p.z], cam: camFall(p.x, p.y - 0.17, p.z) }; },
    props: [
      { key: 'icicle', make: (ctx) => ({ root: makeIcicles(ctx.st.bough), at: [-1, -7] }) },
      { key: 'yuzu', solid: true, from: HIT, make: (ctx) => { const p = boughAt(ctx), y = makeYuzu(() => 99); return { root: y.root, at: [1.5, -6.2], set: (t, clock) => y.set(clock, t, (x, z) => ctx.timeAt(Math.hypot(x - p.x, z - p.z) * 0.9) + 0.2) }; } },
      () => kabocha(2.35, -1.25, 1.5), () => kabocha(2.95, -1.0, 1.15),
    ],
  },
};
