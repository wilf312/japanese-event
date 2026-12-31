// 未(ひつじ)と鶴
import * as THREE from 'three';
import { U, mat, GLSL_COMMON } from '../../core/world.js';
import { merge, at, cyl } from '../../core/geo.js';
import { rng, clamp01, easeOutBack, ramp } from '../../core/ease.js';
import { groundH } from './nature.js';

const sph = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
/** もこもこの毛:球面上に散らした小球で膨らませる */
function wool(rx, ry, rz, n, amp, seed) {
  const g = new THREE.IcosahedronGeometry(1, 24), p = g.attributes.position, r = rng(seed), c = [], v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + r() * 0.35, q = Math.sqrt(1 - y * y); c.push(new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)); }
  const k = Math.sqrt(4 / n) * 1.15;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let d = 9; for (const q of c) d = Math.min(d, v.distanceTo(q));
    const b = 1 + amp * Math.sqrt(Math.max(0, 1 - (d / k) ** 2)); p.setXYZ(i, v.x * b * rx, v.y * b * ry, v.z * b * rz);
  }
  // 頂点を共有させて滑らかな法線にする
  const N = new Map(), nrm = new Float32Array(p.count * 3), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C);
    for (let j = 0; j < 3; j++) { const s = key(i + j); (N.get(s) ?? N.set(s, new THREE.Vector3()).get(s)).add(B); }
  }
  for (let i = 0; i < p.count; i++) { const q = N.get(key(i)); const l = q.length() || 1; nrm.set([q.x / l, q.y / l, q.z / l], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}

let M;
function mats() {
  return M ??= {
    wool: mat({ a: 0xc9d4e6, b: 0xfff4e6, rough: 1, body: 'col*=.90+.14*n3(vOP*16.);float fr=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),3.);totalEmissiveRadiance+=vec3(1.,.55,.28)*fr*wv*.45*(.4+.6*uSun);' }),
    face: mat({ a: 0x3a3440, b: 0x4a3a3c, rough: 0.8 }),
    pink: mat({ a: 0x5a4650, b: 0xd98f8a, rough: 0.8 }),
    eye: mat({ a: 0xffffff, b: 0xffffff, rough: 0.2, glowB: 0.25 }),
    dark: mat({ a: 0x08080c, b: 0x0c080a, rough: 0.15 }),
    mikan: mat({ a: 0xc05a14, b: 0xff8412, rough: 0.45, glowB: 0.12, body: 'col*=.9+.2*n3(vOP*60.);' }),
    leaf: mat({ a: 0x23492c, b: 0x3f8a3a, rough: 0.5, side: THREE.DoubleSide }),
    red: mat({ a: 0x7a1c18, b: 0xe0301e, rough: 0.6 }),
  };
}

/** 原点=足元、+X が顔の向き */
function sheep(scale, seed) {
  const m = mats(), root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  body.add(new THREE.Mesh(wool(0.60, 0.47, 0.46, 46, 0.13, seed), m.wool));
  body.position.y = 0.72;
  const legs = new THREE.Mesh(merge([[-0.3, 0.2], [-0.3, -0.2], [0.3, 0.2], [0.3, -0.2]].map(([x, z]) => at(cyl(0.065, 0.055, 0.5, 12), x, 0.25, z))), m.face);
  head.add(new THREE.Mesh(merge([at(sph(0.2, 24, 18), 0.06, 0, 0, 0, 0, -0.25, [1.22, 0.98, 0.9]),
    ...[-1, 1].map((s) => at(sph(0.1, 14, 10), -0.06, 0.05, s * 0.25, s * 0.35, s * 0.5, 0, [0.62, 0.42, 1.35]))]), m.face));
  head.add(new THREE.Mesh(at(wool(0.2, 0.15, 0.2, 14, 0.2, seed + 5), -0.05, 0.17, 0), m.wool));
  for (const s of [-1, 1]) {
    head.add(new THREE.Mesh(at(sph(0.044, 14, 10), 0.185, 0.055, s * 0.125), m.eye), new THREE.Mesh(at(sph(0.028, 12, 8), 0.215, 0.055, s * 0.135), m.dark));
  }
  head.add(new THREE.Mesh(at(sph(0.05, 12, 8), 0.285, -0.045, 0, 0, 0, 0, [0.6, 0.6, 1]), m.pink));
  head.position.set(0.56, 0.3, 0); body.add(head);
  const tail = new THREE.Mesh(at(wool(0.13, 0.12, 0.12, 10, 0.2, seed + 9), -0.64, 0.12, 0), m.wool); body.add(tail);
  root.add(legs, body); root.scale.setScalar(scale);
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return { root, body, head, legs, tail };
}

function mikan() {
  const m = mats(), g = new THREE.Group();
  g.add(new THREE.Mesh(at(sph(0.17, 24, 18), 0, 0.13, 0, 0, 0, 0, [1, 0.8, 1]), m.mikan));
  const lf = new THREE.Shape(); lf.moveTo(0, 0); lf.quadraticCurveTo(0.09, 0.08, 0.2, 0); lf.quadraticCurveTo(0.09, -0.08, 0, 0);
  g.add(new THREE.Mesh(merge([at(new THREE.ShapeGeometry(lf), 0, 0.27, 0, -1.2, 0.5, 0.25), at(cyl(0.012, 0.016, 0.06, 6), 0, 0.28, 0)]), m.leaf));
  return g;
}

export function makeFlock() {
  const root = new THREE.Group();
  // [x, z, 大きさ, 向き(y), 起き上がる時刻, 頭の向き]
  const list = [
    [-5.3, -16.0, 1.0, 0.3, 8.75, -0.75], [-3.2, -16.7, 0.72, 0.75, 9.1, -0.6], [-1.75, -17.2, 0.52, 0.2, 9.35, -0.9],
    [3.5, -16.4, 0.92, Math.PI - 0.3, 8.8, 0.8], [5.3, -15.6, 0.6, Math.PI - 0.75, 9.25, 0.55], [2.2, -17.4, 0.5, Math.PI + 0.35, 9.5, 0.9],
  ].map(([x, z, s, ry, on, hy], i) => {
    const o = sheep(s, 10 + i * 3); o.root.position.set(x, groundH(x, z) - 0.03, z); o.root.rotation.y = ry; root.add(o.root);
    return { ...o, x, z, s, on, hy, y: groundH(x, z) - 0.03, i };
  });
  // 鏡餅:羊の上に子羊、その上に橙
  const lamb = sheep(0.6, 71); lamb.legs.visible = false; lamb.root.position.set(-0.06, 0.05, 0); lamb.root.rotation.y = 0.15; list[0].body.add(lamb.root);
  const mk = mikan(); mk.position.set(-0.05, 0.44, 0); lamb.body.add(mk);
  return {
    root,
    /** spread: 縦長画面で左右の幅を詰める係数 */
    set(t, spread = 1) {
      for (const o of list) {
        if (o.spread !== spread) { o.spread = spread; o.root.position.x = o.x * spread; o.y = groundH(o.x * spread, o.z) - 0.03; }
        const k = clamp01((t - o.on) / 0.7), up = k <= 0 ? 0 : easeOutBack(k, 2.2), since = t - o.on;
        const shake = since > 0.55 ? Math.sin((since - 0.55) * 34) * Math.exp(-(since - 0.55) * 4.5) * 0.16 : 0;
        const hopT = t - (11.4 + o.i * 0.13), hop = hopT > 0 && hopT < 0.42 ? Math.sin((hopT / 0.42) * Math.PI) : 0;
        o.legs.scale.y = Math.max(0.01, up); o.root.position.y = o.y + hop * 0.28;
        o.body.position.y = 0.17 + 0.55 * up + Math.sin(t * 2.2 + o.i) * 0.008;
        o.body.scale.set(1 + 0.06 * (1 - up) - hop * 0.04, 0.92 + 0.08 * up + hop * 0.06, 1 + 0.06 * (1 - up));
        o.body.rotation.x = shake;
        o.head.scale.setScalar(Math.max(0.001, clamp01((k - 0.15) / 0.6)));
        const look = ramp(t, 11.1, 11.5) * (1 - ramp(t, 13.2, 13.8) * 0);
        o.head.rotation.set(shake * 1.5, o.hy * (0.55 + 0.45 * look), -0.05 + 0.14 * look + Math.sin(t * 1.6 + o.i * 2) * 0.03);
        o.head.position.x = 0.36 + 0.2 * clamp01(k * 1.4);
      }
      const o = list[0], k = clamp01((t - o.on - 0.5) / 0.55), up = k <= 0 ? 0 : easeOutBack(k, 2.4);
      lamb.root.scale.setScalar(Math.max(0.001, 0.6 * up)); lamb.root.position.y = 0.17 + 0.05 * up;
      lamb.body.position.y = 0.6; lamb.head.rotation.set(0, -0.8, Math.sin(t * 2.1) * 0.05);
      const mt = clamp01((t - o.on - 1.15) / 0.4); mk.visible = mt > 0; mk.position.y = 0.44 + (1 - mt) ** 2 * 1.6; mk.scale.setScalar(1.25);
      mk.scale.y = 1.25 * (1 - 0.25 * Math.max(0, Math.sin((t - o.on - 1.55) * 16)) * (t > o.on + 1.55 ? Math.exp(-(t - o.on - 1.55) * 7) : 0));
    },
  };
}

/** 初日の出の前を渡る鶴 */
export function makeCranes() {
  const white = [], blk = [], redG = [];
  white.push(at(sph(0.32, 16, 10), 0, 0, 0, 0, 0, 0, [2.5, 0.8, 0.8]));
  white.push(rod2([0.6, 0.05, 0], [1.9, 0.22, 0], 0.09, 0.05), at(sph(0.1, 10, 8), 1.95, 0.24, 0, 0, 0, 0, [1.4, 1, 1]));
  blk.push(rod2([1.1, 0.13, 0], [1.75, 0.2, 0], 0.085, 0.07), at(new THREE.ConeGeometry(0.04, 0.45, 6), 2.25, 0.24, 0, 0, 0, -Math.PI / 2), rod2([-0.7, 0, 0.07], [-2.1, -0.04, 0.07], 0.028, 0.02), rod2([-0.7, 0, -0.07], [-2.1, -0.04, -0.07], 0.028, 0.02));
  redG.push(at(sph(0.07, 8, 6), 1.97, 0.32, 0));
  // 翼(z 方向に伸びる板)。先端と後縁は黒
  const wing = (s) => {
    const p = [], ix = [], nx = 5, nz = 14;
    for (let i = 0; i <= nz; i++) { const u = i / nz, ch = 0.95 * (1 - 0.45 * u ** 3) * (0.8 + 0.2 * Math.sin(Math.PI * u)), le = 0.5 - 0.25 * u * u;
      for (let j = 0; j <= nx; j++) { const v = j / nx; p.push(le - v * ch - (j === nx && u > 0.55 ? (i % 2) * 0.22 : 0), 0.05 * Math.sin(v * 3.14), s * (0.12 + u * 2.7)); } }
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + nx + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const wings = [wing(1), wing(-1)];
  const flap = `float zz=abs(position.z);float ph=uTime*6.2+float(gl_InstanceID)*1.7;
    float fl=sin(ph)*.52+.12;float tip=sin(ph-.9)*.55;float k=smoothstep(.12,.3,zz);
    transformed.y+=(fl*zz+tip*max(zz-1.2,0.)*.7)*k;transformed.z*=1.-.12*abs(fl);transformed.y-=sin(ph)*.12;`;
  const N = 7, root = new THREE.Group();
  const parts = [
    [merge([...white]), mat({ a: 0xaab8d0, b: 0xfffaf2, glowB: 0.16, vertex: 'transformed.y-=sin(uTime*6.2+float(gl_InstanceID)*1.7)*.12;' })],
    [merge(blk), mat({ a: 0x101018, b: 0x1c1618, vertex: 'transformed.y-=sin(uTime*6.2+float(gl_InstanceID)*1.7)*.12;' })],
    [merge(redG), mat({ a: 0x801010, b: 0xe02a18, vertex: 'transformed.y-=sin(uTime*6.2+float(gl_InstanceID)*1.7)*.12;' })],
    [merge(wings), mat({ a: 0xaab8d0, b: 0xfffaf2, glowB: 0.16, side: THREE.DoubleSide, vertex: flap, body: 'float z2=abs(vOP.z);float bk=max(smoothstep(2.15,2.35,z2),smoothstep(.30,.36,-vOP.x)*(1.-smoothstep(1.1,1.5,z2)));col=mix(col,vec3(.03,.025,.035),bk);' })],
  ].map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, N); o.frustumCulled = false; root.add(o); return o; });
  const off = [[0, 0, 0], [-6, 1.6, 4], [-6.6, -1.7, -4], [-12, 3.0, 8.5], [-13, -3.2, -8], [-18.6, 0.6, 2], [-20, 4.8, 12]];
  const mx = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  return {
    root,
    set(t) {
      const k = t - 9.1; root.visible = k > 0;
      off.forEach(([x, y, z], i) => {
        const p = new THREE.Vector3(-64 + k * 17 + x * 1.15, 20 + k * 1.5 + y * 1.3 + Math.sin(t * 0.8 + i) * 0.4, -92 + z);
        q.setFromEuler(e.set(0.1, 0.12, 0.08));
        mx.compose(p, q, new THREE.Vector3(1.75, 1.75, 1.75)); parts.forEach((o) => o.setMatrixAt(i, mx));
      });
      parts.forEach((o) => { o.instanceMatrix.needsUpdate = true; });
    },
  };
}
function rod2(p, q, r0, r1) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a), g = cyl(r1, r0, d.length(), 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(...a.add(b).multiplyScalar(0.5));
}
