// 鐘楼・梵鐘・撞木
import * as THREE from 'three';
import { mat } from '../../core/world.js';
import { merge, at, box, cyl, rod } from '../../core/geo.js';

const WOOD = /* glsl */`float g=n3(wp*vec3(3.,1.2,3.)+n3(wp*9.)*.4);col*=.72+.5*g;col*=.86+.28*n3(wp*vec3(38.,5.,38.));rough=.82;`;

export function makeTower() {
  const root = new THREE.Group();
  const wood = mat({ a: 0x4a3324, b: 0x6b4630, body: WOOD, snow: 0.55 });
  const stone = mat({ a: 0x6d7077, b: 0x8a8582, snow: 1.05, body: 'col*=.7+.6*fbm(wp*5.);col*=.9+.2*n3(wp*40.);' });

  // 石の基壇
  root.add(new THREE.Mesh(merge([
    at(box(8.4, 0.5, 8.4), 0, 0.05, 0), at(box(7.4, 0.5, 7.4), 0, 0.45, 0),
    ...[0, 1, 2].map((i) => at(box(2.6, 0.24, 0.5), 0, 0.02 + i * 0.22, -4.75 + i * 0.36)),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => at(cyl(0.36, 0.44, 0.24, 20), x * 2.72, 0.8, z * 2.72))),
  ]), stone));

  // 柱(内側へわずかに転ばせる)・貫・桁
  const g = [], TOP = 5.0;
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.push(rod([x * 2.72, 0.9, z * 2.72], [x * 2.4, TOP, z * 2.4], 0.2, 20));
  for (const s of [-1, 1]) {
    for (const [y, r, h, w] of [[4.35, 2.45, 0.3, 0.15], [1.65, 2.66, 0.2, 0.11]]) {
      if (y > 2) g.push(at(box(r * 2 + 1.1, h, w), 0, y, s * r));
      g.push(at(box(w, h, r * 2 + 1.1), s * r, y, 0));
    }
    g.push(at(box(6.6, 0.32, 0.3), 0, TOP + 0.1, s * 2.4), at(box(0.3, 0.32, 6.6), s * 2.4, TOP + 0.34, 0));
    for (const x of [-2.4, 0, 2.4]) g.push(at(box(0.62, 0.2, 0.42), x, TOP - 0.13, s * 2.4)); // 斗
  }
  g.push(at(box(5.6, 0.42, 0.4), 0, TOP + 0.05, 0)); // 鐘を吊る梁
  // 垂木
  for (let i = -15; i <= 15; i++) {
    const x = i * 0.27;
    for (const s of [-1, 1]) {
      g.push(rod([x, 5.92, s * 1.6], [x, 5.18, s * 4.15], 0.05, 4));
      g.push(rod([s * 1.6, 5.92, x], [s * 4.15, 5.18, x], 0.05, 4));
    }
  }
  root.add(new THREE.Mesh(merge(g), wood));

  // 屋根(宝形・軒反り)
  const H = 4.3, roofY = (x, z) => {
    const m = Math.max(Math.abs(x), Math.abs(z)) / H, k = Math.min(Math.abs(x), Math.abs(z)) / H;
    return 5.2 + 2.7 * Math.pow(Math.max(0, 1 - m), 1.45) + 0.5 * k ** 3 * m ** 4;
  };
  const N = 48, skin = (o, flip) => {
    const p = new THREE.PlaneGeometry(H * 2, H * 2, N, N).rotateX(flip ? Math.PI / 2 : -Math.PI / 2), a = p.attributes.position;
    for (let i = 0; i < a.count; i++) a.setY(i, roofY(a.getX(i), a.getZ(i)) + o);
    p.computeVertexNormals();
    return p.toNonIndexed();
  };
  const top = skin(0.22, false), bottom = skin(0, true), edge = [];
  for (let i = 0; i < N; i++) for (const [ax, az, bx, bz] of [[1, 0, 0, 1], [-1, 0, 0, -1], [0, 1, -1, 0], [0, -1, 1, 0]]) {
    const f = (j) => { const t = (j / N) * 2 - 1; return [(ax + bx * t) * H, (az + bz * t) * H]; };
    const [x0, z0] = f(i), [x1, z1] = f(i + 1), y0 = roofY(x0, z0), y1 = roofY(x1, z1);
    edge.push(x0, y0, z0, x0, y0 + 0.22, z0, x1, y1, z1, x1, y1, z1, x0, y0 + 0.22, z0, x1, y1 + 0.22, z1);
  }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(edge, 3)); eg.computeVertexNormals();
  root.add(new THREE.Mesh(merge([top, bottom, eg, at(cyl(0.05, 0.3, 0.7, 12), 0, 8.2, 0), at(new THREE.SphereGeometry(0.24, 16, 12), 0, 8.6, 0)]),
    mat({ a: 0x2c2b31, b: 0x4a4348, snow: 1.15, body: 'col*=.8+.4*n3(wp*6.);', side: THREE.DoubleSide })));

  // 梵鐘
  const prof = [[0.60, 0], [0.63, 0.0], [0.64, 0.05], [0.615, 0.11], [0.60, 0.13], [0.592, 0.2], [0.575, 0.45], [0.57, 0.47], [0.583, 0.49], [0.583, 0.56], [0.568, 0.58],
    [0.548, 0.9], [0.543, 0.92], [0.553, 0.94], [0.553, 0.97], [0.538, 0.99], [0.515, 1.32], [0.522, 1.34], [0.52, 1.38], [0.48, 1.45], [0.38, 1.53], [0.2, 1.58], [0.001, 1.59]];
  const inner = [[0.001, 1.5], [0.35, 1.44], [0.46, 1.3], [0.5, 0.6], [0.54, 0.1], [0.56, 0], [0.60, 0]];
  const V = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));
  const b = [new THREE.LatheGeometry(V(prof), 72), new THREE.LatheGeometry(V(inner), 48)];
  for (let q = 0; q < 4; q++) for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { // 乳
    const th = q * Math.PI / 2 + Math.PI / 4 + (c - 1.5) * 0.24, y = 1.04 + r * 0.075, rr = 0.535 - r * 0.004;
    b.push(at(new THREE.SphereGeometry(0.022, 8, 6), Math.cos(th) * rr, y, Math.sin(th) * rr));
  }
  for (let q = 0; q < 4; q++) { // 縦帯
    const th = q * Math.PI / 2;
    for (const o of [-0.09, 0.09]) b.push(rod([Math.cos(th + o) * 0.6, 0.14, Math.sin(th + o) * 0.6], [Math.cos(th + o) * 0.52, 1.32, Math.sin(th + o) * 0.52], 0.011, 6));
  }
  for (const s of [-1, 1]) b.push(at(cyl(0.13, 0.13, 0.05, 24), s * 0.59, 0.34, 0, 0, 0, Math.PI / 2), at(new THREE.SphereGeometry(0.05, 12, 8), s * 0.615, 0.34, 0)); // 撞座
  b.push(at(new THREE.TorusGeometry(0.13, 0.045, 10, 24), 0, 1.68, 0), at(new THREE.TorusGeometry(0.1, 0.04, 10, 24), 0, 1.66, 0, 0, Math.PI / 2, 0)); // 竜頭
  const bell = new THREE.Group();
  const bm = mat({ a: 0x5e7566, b: 0x8a7a4e, rough: 0.42, metal: 0.85,
    body: 'float v=fbm(vOP*vec3(7.,3.,7.));col=mix(col,col*vec3(.55,.95,.85),smoothstep(.45,.7,v));rough=.34+.34*v;col*=.75+.4*n3(vOP*22.);' });
  const bmesh = new THREE.Mesh(merge(b), bm); bmesh.position.y = -1.98;
  bell.add(bmesh, new THREE.Mesh(merge([at(cyl(0.03, 0.03, 0.4, 8), 0, -0.1, 0)]), bm));
  bell.position.set(0, 4.88, 0); bell.scale.setScalar(1.22);
  root.add(bell);

  // 撞木
  const log = new THREE.Group();
  const lw = mat({ a: 0x8a6a48, b: 0xa67e52, body: WOOD });
  log.add(new THREE.Mesh(at(cyl(0.13, 0.13, 2.3, 24), 1.15, 0, 0, 0, 0, Math.PI / 2), lw));
  const rope = mat({ a: 0xb8a684, b: 0xd8c08c, body: 'col*=.65+.5*step(.5,fract((wp.x+wp.y*3.)*9.));' });
  log.add(new THREE.Mesh(merge([0.03, 0.45, 1.85].map((x) => at(cyl(0.145, 0.145, 0.09, 24), x + 0.1, 0, 0, 0, 0, Math.PI / 2))), rope));
  root.add(log);
  const ropes = [0.45, 1.85].map((x) => {
    const m = new THREE.Mesh(cyl(0.02, 0.02, 1, 6).translate(0, 0.5, 0), rope); m.userData.x = x + 0.1; root.add(m); return m;
  });

  // 提灯
  const lant = [];
  const lp = []; for (let i = 0; i <= 40; i++) { const y = i / 40; lp.push(new THREE.Vector2(0.27 * Math.pow(Math.sin(Math.PI * (0.13 + 0.74 * y)), 0.55) + 0.008 * Math.cos(y * Math.PI * 24), y * 0.78)); }
  const paper = mat({ a: 0xff9a48, b: 0xf5dcc0, glowA: 0.62, glowB: 0.10, body: 'float yy=abs(vOP.y+.61)/.39;col*=1.2-.75*yy*yy;col*=.86+.14*cos((vOP.y+1.)*96.);' });
  const black = mat({ a: 0x14110f, b: 0x241c18, rough: 0.5 });
  for (const s of [-1, 1]) {
    const L = new THREE.Group();
    L.add(new THREE.Mesh(new THREE.LatheGeometry(lp, 32).translate(0, -1.0, 0), paper));
    L.add(new THREE.Mesh(merge([at(cyl(0.15, 0.15, 0.07, 24), 0, -0.2, 0), at(cyl(0.15, 0.15, 0.07, 24), 0, -1.02, 0), at(cyl(0.012, 0.012, 0.22, 6), 0, -0.08, 0)]), black));
    L.position.set(s * 1.72, 4.22, 2.45); root.add(L);
    const p = new THREE.PointLight(0xffa04a, 7, 14, 1.8); p.position.set(s * 1.72, 3.5, 2.1); root.add(p);
    lant.push({ L, p });
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });

  const hang = 2.02, logY = 4.88 - 1.98 * 1.22 + 0.34 * 1.22; // 撞座の高さ
  return {
    root, strikeY: logY,
    /** swing: 撞木の引き量(0=鐘に接触)、sway: 鐘の揺れ角 */
    set(t, swing, sway) {
      bell.rotation.z = sway;
      const x0 = 0.8, y = logY + swing * swing * 0.16;
      log.position.set(x0 + swing, y, 0);
      for (const r of ropes) {
        const from = new THREE.Vector3(x0 + swing + r.userData.x, y + 0.13, 0), to = new THREE.Vector3(x0 + 0.25 + r.userData.x, 5.0, 0);
        r.position.copy(from); const d = to.sub(from); r.scale.y = d.length();
        r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      }
      lant.forEach(({ L, p }, i) => { L.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.03 + sway * 0.6; p.intensity = 7 * (1 + 0.06 * Math.sin(t * 9 + i * 4) + 0.04 * Math.sin(t * 23)); });
    },
  };
}
