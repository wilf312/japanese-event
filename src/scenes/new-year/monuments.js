// 湖上の年号と鳥居
import * as THREE from 'three';
import { mat } from '../../core/world.js';
import { merge, at, box, cyl, rod, glyphSolid } from '../../core/geo.js';
import { LAKE } from './nature.js';
import { ramp } from '../../core/ease.js';

export const DIGIT_Z = -70, XS = [-22.4, -12.9, 12.9, 22.4], DH = 11.5;

export function makeDigits(from, to) {
  const root = new THREE.Group();
  const m = mat({ a: 0x5c7ba6, b: 0xffb44c, rough: 0.34, metal: 0.72, snow: 0.8, glowA: 0.10, glowB: 0.16,
    body: 'col*=.94+.12*n3(wp*1.4);rough=mix(.42,.24,wv)+.10*fbm(wp*3.);float yy=clamp((wp.y+1.3)/11.5,0.,1.);col*=mix(1.,mix(.55,1.2,yy),wv);float sw=(wp.x*.55+wp.y-(uTime-10.7)*34.+22.)/2.2;totalEmissiveRadiance+=vec3(1.7,.95,.34)*exp(-sw*sw)*wv+vec3(.9,.42,.12)*pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.)*wv*.5;' });
  const slots = XS.map((x, i) => {
    const pivot = new THREE.Group(); pivot.position.set(x, LAKE - 0.35, DIGIT_Z);
    const mk = (c) => { const o = new THREE.Mesh(glyphSolid(c, DH, 2.0, 0.016), m); o.castShadow = o.receiveShadow = true; pivot.add(o); return o; };
    const A = mk(from[i]), B = from[i] === to[i] ? null : mk(to[i]);
    root.add(pivot);
    return { pivot, A, B, x };
  });
  return {
    root, slots,
    /** 変わる桁だけ、波が届いた瞬間に回転して入れ替わる */
    set(t, hit) {
      for (const s of slots) {
        if (!s.B) continue;
        const k = ramp(t, hit, hit + 1.25), e = 1 - (1 - k) ** 1.5, ang = e * Math.PI * 2;
        const flipped = ang > Math.PI * 1.5; // 真横を向いた一瞬で差し替える
        s.pivot.rotation.y = ang;
        s.pivot.position.y = LAKE - 0.35 + Math.sin(Math.PI * k) * 1.1;
        s.A.visible = !flipped; s.B.visible = flipped;
      }
    },
  };
}

export function makeTorii() {
  const root = new THREE.Group();
  const red = mat({ a: 0x7d2a20, b: 0xe2401f, rough: 0.5, snow: 0.75, body: 'col*=.82+.3*n3(wp*vec3(2.,.5,2.));' });
  const black = mat({ a: 0x15161c, b: 0x241a1e, rough: 0.45, snow: 1.1 });
  const X = 5.6, H = 13.2, R = 0.62;
  const px = (y) => X - 0.42 * (y / H);
  const bar = (len, h, d, up, y, flare = 1) => { // 反りのある横木
    const g = new THREE.BoxGeometry(len, h, d, 48, 1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = Math.abs(p.getX(i)) / (len / 2); p.setY(i, p.getY(i) + y + up * k ** 3); if (p.getY(i) > y) p.setX(i, p.getX(i) * flare); }
    g.computeVertexNormals(); return g;
  };
  const g = [bar(17.6, 0.75, 1.15, 0.95, H + 0.1, 1.02), bar(14.4, 0.62, 0.75, 0, 9.9), at(box(1.1, 2.3, 0.4), 0, 11.5, 0)];
  for (const s of [-1, 1]) {
    g.push(rod([s * px(0), -1, 0], [s * px(H), H, 0], R, 28));
    for (const z of [-1, 1]) { // 両部鳥居の控え柱
      g.push(rod([s * X, -1, z * 3.2], [s * (X - 0.1), 5.6, z * 3.0], 0.34, 18));
    }
    for (const y of [1.6, 4.6]) g.push(at(box(0.34, 0.42, 7.4), s * px(y), y, 0));
  }
  root.add(new THREE.Mesh(merge(g), red));
  const k = [bar(18.6, 0.55, 1.6, 1.12, H + 0.72, 1.02)];
  for (const s of [-1, 1]) {
    k.push(rod([s * px(0), -1, 0], [s * px(1.1), 1.1, 0], R + 0.1, 28));
    for (const z of [-1, 1]) k.push(rod([s * X, -1, z * 3.2], [s * X, 0.8, z * 3.18], 0.42, 18), at(new THREE.ConeGeometry(0.62, 0.5, 4), s * (X - 0.1), 5.8, z * 3, 0, Math.PI / 4, 0));
  }
  root.add(new THREE.Mesh(merge(k), black));

  // しめ縄と紙垂
  const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40 * 2 - 1; pts.push(new THREE.Vector3(u * 4.6, 8.9 - 0.95 * (1 - u * u), 0.75)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 160, 1, 14), tp = tube.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= 160; i++) { const u = i / 160; curve.getPointAt(u, c); const r = 0.12 + 0.30 * Math.sin(Math.PI * u) ** 0.8;
    for (let j = 0; j <= 14; j++) { const q = i * 15 + j, tw = 1 + 0.13 * Math.sin(j / 14 * Math.PI * 6 + u * 90); tp.setXYZ(q, c.x + (tp.getX(q) - c.x) * r * tw, c.y + (tp.getY(q) - c.y) * r * tw, c.z + (tp.getZ(q) - c.z) * r * tw); } }
  tube.computeVertexNormals();
  root.add(new THREE.Mesh(tube, mat({ a: 0x8d7f5c, b: 0xe9c878, snow: 0.4, body: 'col*=.72+.4*n3(wp*vec3(9.,5.,9.));' })));
  const zig = new THREE.Shape([[0, 0], [0.5, 0], [0.5, -0.55], [0.85, -0.55], [0.85, -1.15], [1.2, -1.15], [1.2, -1.8], [0.7, -1.8], [0.7, -1.2], [0.35, -1.2], [0.35, -0.6], [0, -0.6]].map((p) => new THREE.Vector2(...p)));
  const shide = new THREE.Group(), sm = mat({ a: 0x9db0cc, b: 0xfff6ea, side: THREE.DoubleSide, glowB: 0.1 });
  for (const u of [0.2, 0.4, 0.6, 0.8]) { curve.getPointAt(u, c); const s = new THREE.Mesh(new THREE.ShapeGeometry(zig).translate(-0.5, 0, 0), sm); s.position.set(c.x, c.y - 0.28, c.z + 0.1); shide.add(s); }
  root.add(shide);
  root.position.set(0, LAKE, DIGIT_Z - 7);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, set(t, gust) { shide.children.forEach((s, i) => { s.rotation.x = Math.sin(t * 1.7 + i) * 0.08 - gust * 0.7; }); } };
}
