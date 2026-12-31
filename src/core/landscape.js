// 複数のシーンで使う景色の形(富士・稜線・針葉樹)
import * as THREE from 'three';
import { merge, at, cyl } from './geo.js';
import { rng } from './ease.js';
const ss = THREE.MathUtils.smoothstep;

export const FUJI = { z: -1500, h: 430, r: 1240, crater: 52, y: -16 };
export function fujiGeometry() {
  const { h, r, crater } = FUJI, R = 110, S = 300, r0 = rng(7);
  const ph = Array.from({ length: 6 }, () => r0() * 6.28), pos = [], idx = [];
  const gul = (th, u) => {
    let g = 0; [7, 13, 23, 37, 61, 97].forEach((f, i) => { g += Math.abs(Math.sin(th * f * 0.5 + ph[i] + Math.sin(u * 9 + i) * 0.35)) / (1 + i * 0.75); });
    return g / 2.6;
  };
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const k = i / R, th = (j / S) * Math.PI * 2, rr = k < 0.06 ? (k / 0.06) * crater : crater + (r - crater) * Math.pow((k - 0.06) / 0.94, 1.5);
    const u = Math.max(0, (rr - crater) / (r - crater));
    let y = h * Math.pow(1 - u, 2.55);
    y -= gul(th, u) * 30 * Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.55))) * (1 - u);
    if (rr < crater) y = h - 16 * (1 - (rr / crater) ** 4) ;
    y += (Math.sin(th * 5 + 1) * 2.2 + Math.sin(th * 11) * 1.2) * Math.exp(-u * 40);
    pos.push(Math.sin(th) * rr, y, Math.cos(th) * rr);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // 一周の継ぎ目(正面)で法線を揃える
  const nm = g.attributes.normal;
  for (let i = 0; i <= R; i++) { const a = i * (S + 1), b = a + S, x = nm.getX(a) + nm.getX(b), y = nm.getY(a) + nm.getY(b), z = nm.getZ(a) + nm.getZ(b), l = Math.hypot(x, y, z) || 1; nm.setXYZ(a, x / l, y / l, z / l); nm.setXYZ(b, x / l, y / l, z / l); }
  return g;
}

/** 対岸の稜線。中央(|x|<40)は低く開けておく */
export function ridgeGeometry(z, amp, base, sd, hr) {
  const pts = [], n = 260;
  for (let i = 0; i <= n; i++) {
    const x = -640 + (1280 * i) / n, ax = Math.abs(x);
    const y = base + (Math.sin(x * 0.011 + sd) * 0.5 + Math.sin(x * 0.027 + sd * 2) * 0.3 + Math.sin(x * 0.071 + sd) * 0.12 + 0.9) * amp * ss(ax, 40, 330) + hr() * 1.6;
    pts.push([x, y]);
  }
  const p = [], ix = [];
  pts.forEach(([x, y]) => p.push(x, -4, z + 26, x, y * 0.6, z + 9, x, y, z));
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 3; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

export function coniferGeometry() {
  const tiers = []; for (let i = 0; i < 6; i++) { const y = 0.16 + i * 0.145, r = 0.25 * (1 - i / 6.6); tiers.push(at(new THREE.ConeGeometry(r, 0.26, 11, 2, true), 0, y + 0.1, 0, 0, i * 0.7, 0)); }
  tiers.push(at(cyl(0.02, 0.035, 0.3, 7), 0, 0.08, 0));
  return merge(tiers);
}
