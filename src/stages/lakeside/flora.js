// 節気で育つ草木:桜の木の葉と花、下草、すすきと葭、稲、麦、対岸の広葉樹
import * as THREE from 'three';
import { mat, shadowMat, snowOf, rgb } from './world.js';
import { merge, at, rod } from '../../core/geo.js';
import { rng } from '../../core/ease.js';

const v2 = (a, b) => ({ value: new THREE.Vector2(a, b) }), v3 = (a) => ({ value: new THREE.Vector3(...a) });
/** 先細りの葉身。根元は y=0、先は y=1 */
const bladeGeo = (w, bend = 0.35, seg = 4) => {
  const g = new THREE.PlaneGeometry(w, 1, 1, seg).translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - 0.85 * y ** 1.5)); p.setZ(i, bend * y * y); }
  g.computeVertexNormals(); return g;
};
const ROOT = 'vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float wr=waveW(ip);float wd=mix(uXA.w,uXB.w,wr);float gust=uR<.05?0.:exp(-pow((waveD(ip)-uR)/(.5+uR*.10),2.));';
const SWAY = 'float ph=ip.x*.9+ip.z*.7;transformed.x+=((sin(uTime*1.5+ph)*.05+sin(uTime*3.7+ph*2.)*.02+.03)*wd+gust*.35)*position.y*position.y;';

export function makeFlora(A, B, { quality, tips, groundH }) {
  const root = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const lod = quality > 0.6 ? 1 : 0.5;
  const inst = (g, m, list, f, opt = {}) => {
    const n = list.length, o = new THREE.InstancedMesh(g, m, n); list.forEach((v, i) => o.setMatrixAt(i, f(v)));
    o.castShadow = !!opt.cast; o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o;
  };
  const seeds = (g, n, seed) => { const r = rng(seed), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); const c = g.clone(); c.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); return c; };
  const plant = ([x, y, z, h, ry, t]) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, t)), S.set(1, h, h));
  const either = (k) => (A[k].h ?? 0) + (B[k].h ?? 0) > 0;

  // ── 桜の木の葉と花。小枝に沿って散らし、節気の量だけ現れる
  const lr = rng(61), spots = [];
  for (const c of tips) { const len = c.getLength(), n = Math.max(3, Math.round(len * 17 * lod)); for (let i = 0; i < n; i++) { const p = c.getPointAt(0.12 + 0.88 * lr()); const k = 0.09 + 0.10 * lr(); spots.push([p.x + (lr() - 0.5) * k * 2.2, p.y + (lr() - 0.55) * k * 2, p.z + (lr() - 0.5) * k * 2.2, 0.85 + 0.4 * lr(), lr() * 6.28, (lr() - 0.5) * 1.1, (lr() - 0.5) * 1.1]); } }
  const put = ([x, y, z, s, ry, rx, rz]) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, s, s));
  const canopy = (geo, sd, body, uniforms, head) => {
    const spec = { wave: true, vhead: 'attribute vec4 aS;', head: 'varying vec4 vS;varying vec3 vUpN;uniform vec2 uN,uSz;' + head,
      vertex: ROOT + 'vS=aS;float n=mix(uN.x,uN.y,wr);float on=n<=0.?0.:smoothstep(aS.x*.92,aS.x*.92+.08,n*1.02);transformed*=on*mix(uSz.x,uSz.y,wr)*(1.+gust*.6);transformed+=vec3(sin(uTime*2.1+aS.y*30.),sin(uTime*2.7+aS.z*30.),cos(uTime*1.9+aS.w*30.))*(.008*wd+.05*gust);vUpN=normalize(vec3(aS.y-.5,.55+.3*aS.z,aS.w-.35));',
      side: THREE.DoubleSide, rough: 0.75, uniforms, body: 'wn=normalize(mix(vUpN,wn,.35));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);' + body };
    const m = mat(spec), o = inst(seeds(geo, spots.length, sd), m, spots, put, { cast: true }); o.customDepthMaterial = shadowMat(m, spec); return o;
  };
  if (A.leaf.n + B.leaf.n > 0) {
    const g = []; for (let k = 0; k < 4; k++) { const l = new THREE.PlaneGeometry(0.075, 0.15, 2, 3).translate(0, 0.075, 0), p = l.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.15; p.setX(i, p.getX(i) * Math.sin(Math.PI * (0.06 + 0.92 * y) ** 0.8) * 1.05); p.setZ(i, -0.05 * y * y + Math.abs(p.getX(i)) * 0.4); } l.computeVertexNormals(); g.push(at(l, 0, 0, 0, 0.9 + 0.3 * (k % 2), k * 1.6, 0)); }
    canopy(merge(g), 71, 'vec3 cA=mix(uC1A,uC2A,vS.y),cB=mix(uC1B,uC2B,vS.y);col=mix(cA,cB,wv)*(.72+.5*vS.z);totalEmissiveRadiance+=col*mix(uLA,uLB,wv)*.22;',
      { uN: v2(A.leaf.n, B.leaf.n), uSz: v2(A.leaf.size, B.leaf.size), uC1A: v3(A.leaf.c1), uC2A: v3(A.leaf.c2), uC1B: v3(B.leaf.c1), uC2B: v3(B.leaf.c2) }, 'uniform vec3 uC1A,uC2A,uC1B,uC2B;');
  }
  if (A.bloom.n + B.bloom.n > 0) {
    const g = []; for (let f = 0; f < 3; f++) { const c = []; for (let k = 0; k < 5; k++) { const p = new THREE.CircleGeometry(0.032, 6).scale(0.8, 1.1, 1).translate(0, 0.036, 0).rotateX(-1.15); c.push(at(p, 0, 0, 0, 0, k * 1.2566, 0)); } const fl = merge(c), a = f * 2.09; g.push(at(fl, Math.cos(a) * 0.055, 0.02 + 0.03 * (f % 2), Math.sin(a) * 0.055, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7)); }
    canopy(merge(g), 72, 'col=mix(col,vec3(1.,.93,.95),.10+.55*vS.y*vS.y)*(.86+.18*vS.z);totalEmissiveRadiance+=col*(mix(uLA,uLB,wv)*.13+ambient(vec3(0.,1.,0.),wv)*.18);',
      { uN: v2(A.bloom.n, B.bloom.n), uSz: v2(1.15, 1.15), uA: { value: new THREE.Color(A.bloom.color) }, uB: { value: new THREE.Color(B.bloom.color) } }, '');
  }

  // ── 下草・葭とすすき・稲・麦:根元で波を受けて、高さと色が変わる
  const crop = (geo, kA, kB, list, { col = [0, 0], light = 0.10, width = 1, ear = false, base = 0.5 } = {}) => {
    const m = mat({ a: col[0], b: col[1], side: THREE.DoubleSide, rough: 0.8, wave: true, head: 'uniform vec2 uH;varying float vH;', uniforms: { uH: v2(kA, kB) }, ...(ear ? {} : { snow: snowOf(A.snow, 0.35), snowB: snowOf(B.snow, 0.35) }),
      vertex: ROOT + 'float hh=mix(uH.x,uH.y,wr);vH=hh;' + SWAY + 'transformed*=vec3(' + (width === 1 ? 'smoothstep(0.,.08,hh)' : 'hh') + ',hh,hh);',
      body: `if(vH<.012||n3(vWP*40.)*.9+.05>smoothstep(.7,1.7,distance(vWP,cameraPosition)))discard;float t=clamp(vOP.y,0.,1.);wn=normalize(mix(wn,vec3(0.,1.,0.),.55));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);col*=${base.toFixed(2)}+${(1.12 - base).toFixed(2)}*t;col*=.82+.36*n3(vWP*vec3(5.,1.,5.));totalEmissiveRadiance+=col*mix(uLA,uLB,wv)*${light.toFixed(2)}*t;` });
    return inst(geo, m, list, plant);
  };
  const gr = rng(5), blades = [], reeds = [];
  const tuft = (cx, cz, n, sp, h) => { for (let i = 0; i < n; i++) { const a = gr() * 6.28, q = Math.sqrt(gr()) * sp, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q * 0.6, y = groundH(x, z); if (y > -0.25) reeds.push([x, y - 0.03, z, h * (0.55 + 0.6 * gr()), gr() * 6.28, (gr() - 0.5) * 0.5]); } };
  [[-3.6, -5.6, 90, 0.9, 0.95], [-6.6, -5.9, 90, 1.2, 1.1], [4.9, -3.9, 130, 1.1, 1.05], [6.8, -4.6, 120, 1.3, 1.25], [1.6, -2.9, 26, 0.6, 0.38], [-1.6, -2.6, 26, 0.7, 0.36], [3.3, 0.7, 30, 0.8, 0.34], [-2.8, 1.3, 36, 0.9, 0.36], [9.5, -6, 90, 1.6, 1.3], [16, -39.5, 60, 4, 1.2]].forEach((a) => tuft(...a));
  crop(bladeGeo(0.024), A.reed.h, B.reed.h, reeds, { col: [A.reed.color, B.reed.color] });
  const fr = rng(15); for (let i = 0; i < 15000 * lod; i++) { const x = (fr() - 0.5) * 21, z = -4.6 + fr() * 9.6, y = groundH(x, z); if (y < 0.10 || fr() > 0.35 + 0.75 * Math.sin(x * 1.7 + z) ** 2) continue; blades.push([x, y - 0.015, z, 0.55 + 0.75 * fr() ** 2, fr() * 6.28, (fr() - 0.5) * 0.7]); }
  for (let i = 0; i < 1800 * lod; i++) { const x = 19 + (fr() - 0.5) * 20, z = -44 + (fr() - 0.35) * 12, y = groundH(x, z); if (y > 0.15) blades.push([x, y - 0.02, z, 1.2 + fr() * 0.8, fr() * 6.28, (fr() - 0.5) * 0.6]); }
  crop(bladeGeo(0.017, 0.4, 3), A.grass.h, B.grass.h, blades, { col: [A.grass.color, B.grass.color] });

  if ((A.reed.plume ?? 0) + (B.reed.plume ?? 0) > 0) {
    const g = [];
    for (let i = 0; i < 44; i++) { // 片側へなびく細い穂
      const u = i / 44, y0 = 0.84 + 0.24 * u, a = i * 2.4, l = 0.24 - 0.10 * u, ox = 0.05 * u * u, sx = 0.55 * Math.cos(a) + 0.5, sz = 0.55 * Math.sin(a);
      const q = [[ox, y0, 0], [ox + sx * l * 0.30, y0 + l * 0.42, sz * l * 0.3], [ox + sx * l * 0.68, y0 + l * 0.52, sz * l * 0.62], [ox + sx * l * 1.05, y0 + l * 0.30, sz * l * 0.9]];
      for (let k = 0; k < 3; k++) g.push(rod(q[k], q[k + 1], 0.0052 - k * 0.0012, 3));
    }
    g.push(rod([0, 0, 0], [0, 0.88, 0], 0.007, 4), rod([0, 0.86, 0], [0.05, 1.17, 0.1], 0.006, 4));
    const pl = [], pr = rng(25); [[5.4, -4.2, 13], [7.2, -4.9, 12], [-6.8, -5.7, 9], [-3.9, -5.7, 6], [9.8, -5.8, 12]].forEach(([cx, cz, n]) => { for (let i = 0; i < n; i++) { const x = cx + (pr() - 0.5) * 1.9, z = cz + (pr() - 0.5) * 0.9; pl.push([x, groundH(x, z) - 0.03, z, 1.25 + pr() * 0.55, pr() * 0.9 - 0.3, (pr() - 0.5) * 0.22]); } });
    const o = crop(merge(g), A.reed.plume ?? 0, B.reed.plume ?? 0, pl, { col: [A.reed.pc ?? B.reed.pc, B.reed.pc ?? A.reed.pc], light: 0.16, width: 2 });
    pl.forEach(([x, y, z, h, ry, t], i) => o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, t)), S.set(h, h, h))));
  }
  const clump = (n, sp, w, bend, seed) => { const r = rng(seed), g = [], b = bladeGeo(w, bend, 4); for (let i = 0; i < n; i++) { const a = r() * 6.28, q = r() * sp; g.push(at(b, Math.cos(a) * q, 0, Math.sin(a) * q, 0, r() * 6.28, (r() - 0.5) * 0.35, [1, 0.75 + 0.35 * r(), 0.75 + 0.35 * r()])); } return merge(g); };
  const ears = (n, sp, droop, seed) => { const r = rng(seed), g = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, q = r() * sp, ry = r() * 6.28, dx = Math.cos(ry), dz = Math.sin(ry), h = 0.86 + 0.16 * r(); let px = Math.cos(a) * q, pz = Math.sin(a) * q, py = h; g.push(rod([px, 0, pz], [px, h, pz], 0.006, 3));
    for (let k = 0; k < 9; k++) { const u = k / 8, nx = px + dx * 0.034 * droop * (0.3 + u), ny = py + 0.032 * (1 - droop * 1.7 * u), nz = pz + dz * 0.034 * droop * (0.3 + u); for (const s of [-1, 1]) g.push(at(new THREE.OctahedronGeometry(0.017), nx - dz * 0.010 * s, ny, nz + dx * 0.010 * s, 0, 0, 0, [0.8, 1.5, 0.8])); if (droop < 0.5) g.push(rod([nx, ny, nz], [nx + (r() - 0.5) * 0.06, ny + 0.15, nz + (r() - 0.5) * 0.06], 0.0015, 3)); px = nx; py = ny; pz = nz; } } return merge(g); };
  if (either('rice')) {
    const rr = rng(35), list = []; for (let z = -9.6; z < -4.4; z += 0.40) for (let x = -5.4; x < 10; x += 0.36) { const px = x + (rr() - 0.5) * 0.07, pz = z + (rr() - 0.5) * 0.07, gy = groundH(px, pz); if (gy < -0.05 && !(px > -1.7 && px < 1.25 && pz > -8.6)) list.push([px, -0.05, pz, 0.92 + 0.16 * rr(), rr() * 6.28, 0]); }
    crop(clump(15, 0.05, 0.020, 0.30, 81), A.rice.h, B.rice.h, list, { col: [A.rice.color, B.rice.color], width: 2, light: 0.14 });
    if ((A.rice.ear ?? 0) + (B.rice.ear ?? 0) > 0) crop(ears(4, 0.05, 1.0, 82), (A.rice.ear ?? 0) * A.rice.h, (B.rice.ear ?? 0) * B.rice.h, list, { col: [A.rice.ec ?? B.rice.ec, B.rice.ec ?? A.rice.ec], width: 2, light: 0.16, ear: true });
  }
  if (either('wheat')) {
    const wr = rng(45), list = []; for (let i = 0; i < 1500 * lod; i++) { const x = -7 + wr() * 16, z = -3.4 + wr() * 4.4, y = groundH(x, z); if (y < 0.16 || (Math.abs(x + 5.5) < 0.9 && Math.abs(z + 3.4) < 0.9)) continue; list.push([x, y - 0.02, z, 0.85 + 0.3 * wr(), wr() * 6.28, (wr() - 0.5) * 0.12]); }
    crop(clump(6, 0.06, 0.016, 0.22, 83), A.wheat.h, B.wheat.h, list, { col: [A.wheat.color, B.wheat.color], width: 2, light: 0.16 });
    crop(ears(3, 0.06, 0.22, 84), (A.wheat.ear ?? 0) * A.wheat.h, (B.wheat.ear ?? 0) * B.wheat.h, list, { col: [A.wheat.ec ?? B.wheat.ec, B.wheat.ec ?? A.wheat.ec], width: 2, light: 0.2, ear: true });
  }

  // ── 対岸と両岸の広葉樹。冬は枝だけの灰茶、春は山桜、秋は紅葉
  const br = rng(65), bs = [rod([0, -0.2, 0], [0.05, 0.8, 0], 0.07, 6)];
  for (let i = 0; i < 11; i++) { const a = i * 2.4, u = i / 10, d = i ? 0.58 * Math.sin(Math.PI * (0.18 + 0.72 * u)) : 0; bs.push(at(new THREE.SphereGeometry(0.40 + 0.14 * br(), 14, 10), Math.cos(a) * d, 0.62 + 0.95 * u, Math.sin(a) * d, 0, br() * 6, 0, [1.1, 0.86, 1.1])); }
  const bg = merge(bs);
  const tr = rng(55), trees = []; for (let i = 0; i < 46; i++) { const s = tr() < 0.5 ? -1 : 1, x = s * (17 + tr() * 36), z = -74 + tr() * 62, y = groundH(x, z); if (y > 0.35 && Math.hypot(x - 19, z + 44) > 9) trees.push([x, y - 0.1, z, 1.7 + tr() * 1.9]); }
  for (let i = 0; i < 150; i++) { const s = tr() < 0.5 ? -1 : 1; trees.push([s * (tr() ** 0.8 * 330), -0.4, -300 - tr() * 14, 4 + tr() * 5]); }
  [[13.6, -47.5, 2.6], [25.5, -43.5, 2.9]].forEach(([x, z, s]) => trees.push([x, groundH(x, z) - 0.1, z, s]));
  const tint = (T, k) => { const bare = [0.115, 0.090, 0.078]; if (T.bloom.n > 0.3) return k ? [0.80, 0.46, 0.54] : [0.70, 0.36, 0.44]; const n = Math.min(1, T.leaf.n * 1.15), c = T.id === 'daikan' ? bare : k ? T.leaf.c2 : T.leaf.c1; return c.map((v, i) => bare[i] * (1 - n) + v * 0.72 * n); };
  const dense = (T) => 0.38 + 0.34 * Math.min(1, Math.max(T.id === 'daikan' ? 0 : T.leaf.n, T.bloom.n) * 1.3);
  const green = (T) => (T.i >= 6 && T.i <= 18 ? 1 : 0);
  inst(seeds(bg, trees.length, 91), mat({ rough: 0.95, wave: true, vhead: 'attribute vec4 aS;', head: 'varying vec4 vS;uniform vec3 uC1A,uC2A,uC1B,uC2B;uniform vec2 uG,uD;', uniforms: { uD: v2(dense(A), dense(B)), uC1A: v3(tint(A, 0)), uC2A: v3(tint(A, 1)), uC1B: v3(tint(B, 0)), uC2B: v3(tint(B, 1)), uG: v2(green(A), green(B)) }, snow: snowOf(A.snow, 0.7), snowB: snowOf(B.snow, 0.7),
    side: THREE.DoubleSide, vertex: 'vS=aS;transformed+=normal*(n3(position*5.+aS.xyz*9.)-.5)*.42;',
    body: 'float tk=step(length(vOP.xz-vec2(.03,0.)),.085)*step(vOP.y,.8);vec3 lq=vOP*vec3(13.,17.,13.);float lf=n3(lq)*.65+n3(lq*2.3+4.)*.35;float dn=mix(uD.x,uD.y,wv)-.42*pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.2);if(tk<.5&&lf>dn)discard;col=mix(mix(uC1A,uC2A,vS.y),mix(uC1B,uC2B,vS.y),wv);float gg=mix(uG.x,uG.y,wv);col=mix(col,vec3(.10,.17,.055),gg*step(.5,vS.x)*.6);col*=(.55+1.1*lf)*(.62+.5*smoothstep(.2,1.7,vOP.y));col=mix(col,vec3(.075,.055,.045),tk);wn=normalize(mix(wn,normalize(vOP-vec3(0.,.8,0.)),.6));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);' }), trees,
    ([x, y, z, s]) => M.compose(P.set(x, y, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), x * 3.7), S.set(s * (1 + 0.3 * Math.sin(x)), s, s)), { cast: true });
  return { root };
}
