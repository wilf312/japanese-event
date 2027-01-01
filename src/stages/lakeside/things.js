// 行事の道具と、光るもの
import * as THREE from 'three';
import { U, GLSL, mat } from './world.js';
import { groundH, treeGeometry } from './land.js';
import { merge, at, box, cyl, rod, glyphSolid } from '../../core/geo.js';
import { rng, clamp01, ramp, easeOutBack } from '../../core/ease.js';
import { sph, mesh, petal, petalMat, leafMat } from './plants.js';

/** 番傘。set(k): 0=すぼめた形 → 1=開いた形 */
export function wagasa() {
  const root = new THREE.Group(), top = new THREE.Group(), N = 72, R = 9, pos = [], ix = [];
  for (let i = 0; i <= R; i++) for (let j = 0; j <= N; j++) { const u = i / R, a = (j / N) * 6.28318, k = 1 - 0.035 * u * Math.abs(Math.sin(a * 12)); pos.push(Math.cos(a) * u * 0.62 * k, 0.30 - 0.26 * u - 0.05 * u * u, Math.sin(a) * u * 0.62 * k); }
  for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  mesh(g, mat({ a: 0xc41420, rough: 0.45, side: THREE.DoubleSide, body: 'float r=length(vOP.xz);float a=atan(vOP.x,vOP.z);col=mix(col,vec3(.90,.86,.78),smoothstep(.30,.305,r)*smoothstep(.43,.425,r));col*=1.-.35*smoothstep(.10,.0,abs(fract(a*3.8197)-.5)*r*1.2+.0);col=mix(col,vec3(.03,.02,.02),smoothstep(.07,.065,r));totalEmissiveRadiance+=col*mix(uLA,uLB,wv)*.12;' }), top);
  mesh(merge(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.28318; return rod([0, 0.10, 0], [Math.cos(a) * 0.36, 0.13, Math.sin(a) * 0.36], 0.003, 4); })), mat({ a: 0xc8a870 }), top);
  mesh(merge([cyl(0.010, 0.010, 1.05, 10).translate(0, -0.18, 0), cyl(0.014, 0.014, 0.2, 10).translate(0, -0.62, 0)]), mat({ a: 0x3a2418, rough: 0.4 }), root); root.add(top);
  return { root, set(k) { const e = Math.max(0.12, easeOutBack(clamp01(k), 1.3)); top.scale.set(e, 1.9 - 0.9 * Math.min(1, e), e); } };
}

/** 鯉のぼり */
export function koinobori(x, z, H = 12.5) {
  const root = new THREE.Group(), y0 = groundH(x, z); root.position.set(x, y0, z);
  mesh(merge([cyl(0.07, 0.10, H, 10).translate(0, H / 2, 0), at(sph(0.2, 16, 12), 0, H + 0.15, 0), rod([0, H - 0.4, 0], [0.5, H - 0.4, 0], 0.03, 6)]), mat({ a: 0xd8c8a8, rough: 0.5 }), root);
  const wave = 'float q=vOP.x;float s=q*.35;transformed.y+=sin(q*1.35-uTime*5.2+uPh)*.16*q-.10*q*uSag;transformed.z+=sin(q*1.1-uTime*4.1+uPh*2.)*.13*q;';
  const make = (L, y, c, belly, ph) => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 26, 34, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), r = L * 0.115 * (u < 0.84 ? 1 - 0.55 * Math.max(0, (u - 0.25) / 0.59) ** 1.3 : 0.45 + 1.1 * (u - 0.84) / 0.16), flat = u > 0.84 ? 1 - 0.85 * (u - 0.84) / 0.16 : 1; p.setXYZ(i, u * L, p.getY(i) * r * (u > 0.84 ? 1.5 : 1.05), p.getZ(i) * r * flat * 0.92); }
    g.computeVertexNormals();
    const o = mesh(g, mat({ a: c, rough: 0.6, side: THREE.DoubleSide, head: 'uniform float uPh,uSag,uLen;uniform vec3 uBl;', uniforms: { uPh: { value: ph }, uSag: { value: 0.55 }, uLen: { value: L }, uBl: { value: new THREE.Color(belly) } }, vertex: wave,
      body: `float u=vOP.x/uLen,v=vOP.y/(uLen*.115);vec2 sc=vec2(u*13.,v*3.0);sc.y+=.5*mod(floor(sc.x),2.);vec2 f=vec2(fract(sc.x),fract(sc.y)-.5);float sd=length(f*vec2(.9,1.));
        vec3 base=col;col=mix(base*.8,mix(base,uBl,.42),smoothstep(.55,.85,sd));col=mix(uBl,col,smoothstep(-.62,-.45,v));if(u>.80)col=mix(base,uBl,step(.55,fract(v*2.6)));if(u<.17)col=mix(base,uBl,.12);
        float e=length((vec2(u,v*.125)-vec2(.085,.035))*vec2(1.,1.));col=mix(vec3(.96),col,smoothstep(.034,.037,e));col=mix(vec3(.015),col,smoothstep(.018,.021,e));if(u<.018)col=vec3(.9);
        totalEmissiveRadiance+=col*mix(uLA,uLB,wv)*.16;` }), root); o.position.set(0.12, y, 0);
  };
  make(5.4, H - 1.1, 0x15171c, 0xe8e4dc, 0); make(4.5, H - 3.0, 0xd01c26, 0xf4e0d0, 1.4); make(3.6, H - 4.6, 0x1c5cc0, 0xdce8f4, 2.7);
  return { root, at: [x, z], span: 3 };
}

/** 七夕の笹飾り */
export function tanabata(x, z) {
  const root = new THREE.Group(), r = rng(88), stalk = [], lv = [], P = []; root.position.set(x, groundH(x, z) - 0.05, z); let p = new THREE.Vector3(), d = new THREE.Vector3(-0.05, 1, 0);
  for (let i = 0; i < 12; i++) { const q = p.clone().addScaledVector(d.normalize(), 0.27); stalk.push(rod(p.toArray(), q.toArray(), 0.020 * (1 - i * 0.065), 8), at(sph(0.022 * (1 - i * 0.06), 8, 6), q.x, q.y, q.z, 0, 0, 0, [1, 0.35, 1])); p = q; d.x -= 0.035 + 0.012 * i; if (i > 2) for (let k = 0; k < 4; k++) { const a = r() * 6.28, l = 0.34 + 0.25 * r(), e = p.clone().add(new THREE.Vector3(Math.cos(a) * l, 0.10 + 0.10 * r(), Math.sin(a) * l)); stalk.push(rod(p.toArray(), e.toArray(), 0.0035, 4)); P.push(e, p.clone().lerp(e, 0.6)); } }
  P.forEach((e) => { for (let k = 0; k < 7; k++) lv.push(at(petal(0.19 + 0.06 * r(), 0.024, { wide: 0.3, curl: -0.15, cup: 0.3, nx: 2, ny: 4 }).rotateX(1.5 + 0.6 * r()), e.x, e.y, e.z, 0, r() * 6.28, 0)); });
  mesh(merge(stalk), mat({ a: 0x6a9a48, rough: 0.4 }), root); mesh(merge(lv), leafMat(0x4c9040), root);
  const cols = [0xe83a4a, 0xffc83a, 0x3a8af0, 0xf4f0e4, 0x9a50d0, 0x40b070], tags = P.filter((_, i) => i % 2 === 0).map((e, i) => { const h = new THREE.Group(); h.position.copy(e); mesh(merge([box(0.052, 0.19, 0.0015).translate(0, -0.15, 0), rod([0, 0, 0], [0, -0.06, 0], 0.0008, 3)]), petalMat(cols[i % 6], { glowA: 0.10, glowB: 0.10 }), h); root.add(h); return h; });
  return { root, at: [x, z], set(t, clock) { tags.forEach((h, i) => h.rotation.set(0.22 * Math.sin(clock * 1.7 + i), 0.9 * Math.sin(clock * 1.1 + i * 2), 0.28 * Math.sin(clock * 2.0 + i * 1.7))); root.rotation.z = 0.012 * Math.sin(clock * 1.3); } };
}

/** 風鈴。原点=つるし元 */
export function furin() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pr = [[0.012, 0], [0.045, -0.012], [0.072, -0.045], [0.076, -0.080], [0.064, -0.112], [0.060, -0.120]].map(([a, b]) => new THREE.Vector2(a, b));
  mesh(merge([rod([0, 0.16, 0], [0, 0, 0], 0.0016, 4), rod([0, 0, 0], [0, -0.20, 0], 0.0010, 4)]), mat({ a: 0xc02030 }), body);
  const gl = mesh(new THREE.LatheGeometry(pr, 40).translate(0, -0.005, 0), mat({ a: 0xbfe4f4, rough: 0.05, transparent: true, side: THREE.DoubleSide, body: 'float fr=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.);float an=atan(vOP.x,vOP.z);vec2 q=vec2(an*.075,vOP.y+.068);float k=1.;float hit=0.;for(int i=0;i<3;i++){vec2 c=vec2((float(i)-1.)*.155+.03,.012*sin(float(i)*3.));vec2 e=q-c;hit=max(hit,smoothstep(.026,.022,length(e*vec2(.8,1.45))));hit=max(hit,smoothstep(.0,.004,.020-abs(e.y)*1.2-abs(e.x+.034)*1.2)*step(e.x,-.022));}col=mix(col,vec3(.90,.08,.07),hit);totalEmissiveRadiance+=skySoft(reflect(-normalize(cameraPosition-wp),wn),wv,.1)*(.15+.8*fr);diffuseColor.a=max(.20+.6*fr,hit*.92);' }), body); gl.castShadow = false;
  const tag = new THREE.Group(); tag.position.y = -0.20; mesh(box(0.045, 0.19, 0.0015).translate(0, -0.095, 0), petalMat(0xf4f0e4, { body: 'col=mix(col,vec3(.25,.55,.85),smoothstep(-.11,-.19,vOP.y));' }), tag); body.add(tag);
  return { root, set(clock, k) { body.rotation.z = 0.05 * Math.sin(clock * 1.9) + 0.22 * k * Math.sin(clock * 5.6); body.rotation.x = 0.04 * Math.sin(clock * 1.5); tag.rotation.z = 0.12 * Math.sin(clock * 2.6) + 0.5 * k * Math.sin(clock * 6.1 - 0.8); tag.rotation.y = 0.9 * Math.sin(clock * 1.2); } };
}

/** 月見団子と三方 */
export function tsukimi(x, z, s = 1) {
  const root = new THREE.Group(), g = []; root.position.set(x, groundH(x, z) - 0.01, z); root.scale.setScalar(s); root.rotation.y = -0.35;
  const wood = mat({ a: 0xd8b888, rough: 0.6, body: 'col*=.82+.3*n3(vOP*vec3(8.,60.,8.));' });
  mesh(merge([box(0.52, 0.02, 0.52).translate(0, 0.26, 0), ...[[0, 1], [0, -1], [1, 0], [-1, 0]].map(([a, b]) => at(box(a ? 0.014 : 0.52, 0.055, b ? 0.014 : 0.52), a * 0.255, 0.285, b * 0.255)), at(box(0.34, 0.25, 0.34), 0, 0.125, 0)]), wood, root);
  mesh(merge([[0, 1, 0.172], [0, -1, 0.172], [1, 0, 0.172], [-1, 0, 0.172]].map(([a, b, d]) => at(cyl(0.055, 0.055, 0.006, 24), a * d, 0.14, b * d, b ? Math.PI / 2 : 0, 0, a ? Math.PI / 2 : 0))), mat({ a: 0x2a1c12 }), root);
  for (const [n, y, o] of [[3, 0.335, 0.115], [2, 0.42, 0.058], [1, 0.505, 0]]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.push(at(sph(0.058, 20, 14), (i - (n - 1) / 2) * 0.115, y, (j - (n - 1) / 2) * 0.115, 0, 0, 0, [1, 0.92, 1]));
  mesh(merge(g), mat({ a: 0xf6f2e8, rough: 0.55 }), root);
  return { root, at: [x, z] };
}

/** かまくら。中に灯り */
export function kamakura(x, z, s = 1) {
  const root = new THREE.Group(), N = 48, R = 26, pos = [], ix = []; root.position.set(x, groundH(x, z) - 0.1, z); root.scale.setScalar(s); root.rotation.y = -0.45;
  const g = new THREE.SphereGeometry(1.15, 56, 34, 0, 6.2832, 0, Math.PI / 2), snow = 'col*=.90+.12*n3(wp*7.);';
  const door = 'float dr=length(vec2(vOP.x,max(vOP.y-.42,0.)))-.40;if(vOP.z>0.&&dr<0.)discard;';
  mesh(at(g, 0, 0, 0, 0, 0, 0, [1.12, 1.05, 1.05]), mat({ a: 0xe4ebf5, rough: 0.95, body: door + snow, vertex: 'transformed*=1.+.05*sin(position.x*5.+1.)*sin(position.y*6.+position.z*4.);' }), root);
  mesh(at(new THREE.SphereGeometry(0.92, 40, 24, 0, 6.2832, 0, Math.PI / 2), 0, 0, 0, 0, 0, 0, [1.12, 1.05, 1.02]), mat({ a: 0xffd9a8, rough: 1, side: THREE.BackSide, body: door + 'float gl=1./(.35+4.*dot(vOP-vec3(0.,.3,-.1),vOP-vec3(0.,.3,-.1)));totalEmissiveRadiance+=vec3(1.,.46,.14)*gl*.26;' }), root);
  const arch = []; for (let i = 0; i <= 22; i++) { const u = i / 22, a = Math.PI * u, X = Math.cos(a) * 0.44, Y = 0.42 + Math.sin(a) * 0.44; arch.push(at(sph(0.13, 12, 8), X, Y, 1.05 - 0.45 * Y * Y * 0.8)); } for (const s2 of [-1, 1]) for (let i = 0; i < 4; i++) arch.push(at(sph(0.13, 12, 8), s2 * 0.44, i * 0.11, 1.06)); mesh(merge(arch), mat({ a: 0xe4ebf5, rough: 0.95, body: snow + 'totalEmissiveRadiance+=vec3(1.,.5,.2)*.10*smoothstep(.62,.36,length(vec2(vOP.x,vOP.y-.42)));' }), root);
  mesh(merge([cyl(0.035, 0.035, 0.14, 12).translate(0, 0.30, 0.15), box(0.34, 0.22, 0.24).translate(0, 0.11, 0.12)]), mat({ a: 0xf4e8d4, glowA: 0.5, glowB: 0.5 }), root); mesh(at(sph(0.03, 12, 10), 0, 0.41, 0.15, 0, 0, 0, [0.7, 1.6, 0.7]), mat({ a: 0xffc060, glowA: 5, glowB: 5 }), root);
  const l = new THREE.PointLight(0xff9a48, 1.6, 5, 1.8); l.position.set(0, 0.45, 1.3); root.add(l); root.userData.light = l; l.userData.power = 1.6;
  return { root, at: [x, z] };
}
/** 雪うさぎ */
export function yukiusagi(x, z, s = 1, ry = 0) {
  const root = new THREE.Group(); root.position.set(x, groundH(x, z) - 0.015, z); root.scale.setScalar(s); root.rotation.y = ry;
  mesh(at(new THREE.SphereGeometry(0.13, 30, 18, 0, 6.2832, 0, Math.PI / 2), 0, 0, 0, 0, 0, 0, [1.35, 0.95, 0.95]), mat({ a: 0xeef3fa, rough: 0.95, body: 'col*=.92+.10*n3(wp*30.);' }), root);
  mesh(merge([-1, 1].map((q) => at(petal(0.13, 0.045, { wide: 0.45, curl: 0.1 }), 0.055, 0.108, q * 0.035, 0, q * 0.25, 1.05))), leafMat(0x3c7a34), root); mesh(merge([-1, 1].map((q) => at(sph(0.013, 12, 10), 0.145, 0.052, q * 0.050))), mat({ a: 0xd81a1c, rough: 0.2 }), root);
  return { root, at: [x, z] };
}
/** 南瓜 */
export function kabocha(x, z, s = 1) {
  const root = new THREE.Group(), g = sph(0.17, 60, 26), p = g.attributes.position; root.position.set(x, groundH(x, z) + 0.10 * s, z); root.scale.setScalar(s);
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), k = 1 - 0.10 * Math.abs(Math.cos(a * 5)) ** 6 , d = Math.exp(-(X * X + Z * Z) * 260) * 0.05; p.setXYZ(i, X * k, Y * 0.70 - Math.sign(Y) * d, Z * k); } g.computeVertexNormals();
  mesh(g, mat({ a: 0x2f5a34, rough: 0.55, body: 'float a=atan(vOP.z,vOP.x);col*=.7+.6*n3(vOP*42.);col=mix(col,vec3(.42,.50,.26),smoothstep(.72,.9,n3(vOP*vec3(60.,14.,60.)))*.6);' }), root); mesh(at(cyl(0.016, 0.028, 0.07, 9), 0.006, 0.115, 0, 0, 0, -0.25), mat({ a: 0xa08a5c }), root);
  return { root, at: [x, z] };
}
/** 岸に立つ若木。deco(tips) で花や実をつける */
export function sapling(x, z, seed, h, { trunk = 0x4a3a34, snow = 0, lean = 0.25 } = {}) {
  const root = new THREE.Group(); root.position.set(x, groundH(x, z) - 0.05, z);
  const T = treeGeometry(seed, [
    { pts: [[0, 0, 0], [0.05 * h, 0.22 * h, 0], [-0.03 * h, 0.42 * h, 0.02 * h], [lean * 0.3 * h, 0.60 * h, 0]], r0: 0.036 * h, r1: 0.020 * h },
    { pts: [[lean * 0.28 * h, 0.58 * h, 0], [lean * 0.8 * h, 0.72 * h, 0.04 * h], [lean * 1.6 * h, 0.80 * h, 0.02 * h], [lean * 2.4 * h, 0.95 * h, 0]], r0: 0.018 * h, r1: 0.004 * h, depth: 2 },
    { pts: [[-0.02 * h, 0.42 * h, 0.02 * h], [-0.16 * h, 0.56 * h, 0.02 * h], [-0.26 * h, 0.74 * h, 0], [-0.30 * h, 0.96 * h, -0.02 * h]], r0: 0.016 * h, r1: 0.004 * h, depth: 2 },
  ]);
  mesh(T.geo, mat({ a: trunk, rough: 0.9, snow, snowB: snow, body: 'float k=n3(wp*vec3(30.,6.,30.))*.6+n3(wp*vec3(70.,14.,70.))*.4;col*=.45+1.0*k;' }), root);
  return { root, tips: T.tips, at: [x, z], span: 2 };
}
/** 小枝の先に geo を散らす。grow(t) で 1 つずつ現れる */
export function deck(tree, geo, m, n, { seed = 7, s = [0.8, 1.2], hang = false, up = 0 } = {}) {
  const r = rng(seed), list = Array.from({ length: n }, () => { const c = tree.tips[Math.floor(r() * tree.tips.length)], p = c.getPointAt(0.25 + 0.75 * r()); return { p, k: s[0] + (s[1] - s[0]) * r(), d: r(), e: hang ? new THREE.Euler(0, r() * 6.28, 0) : new THREE.Euler((r() - 0.5) * 2.2 + up, r() * 6.28, (r() - 0.5) * 2.2) }; });
  const o = new THREE.InstancedMesh(geo, m, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; tree.root.add(o);
  return { list, set(k) { list.forEach(({ p, k: s0, d, e }, i) => { const g = clamp01((k * 1.6 - d * 0.6)); S.setScalar(Math.max(0.0001, g <= 0 ? 0 : easeOutBack(g) * s0)); o.setMatrixAt(i, M.compose(p, Q.setFromEuler(e), S)); }); o.instanceMatrix.needsUpdate = true; } };
}

const GLOW_V = 'varying vec2 vQ;void main(){vQ=position.xy;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);gl_Position=projectionMatrix*(c+vec4(position.xy*s,0.,0.));}';
/** 光の玉(いつもカメラを向く) */
export function glow(color, core = 1) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(color) }, uP: { value: 1 }, uK: { value: core } }, vertexShader: GLOW_V,
    fragmentShader: 'varying vec2 vQ;uniform vec3 uC;uniform float uP,uK;void main(){float r=length(vQ);if(r>1.)discard;float a=exp(-r*r*7.)*.5*(1.-r)+smoothstep(.14,.04,r)*2.5*uK;gl_FragColor=vec4(uC*a*uP,1.);}' });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.renderOrder = 7; o.frustumCulled = false; return { root: o, set(p) { m.uniforms.uP.value = p; o.visible = p > 0.002; } };
}
/** 打ち上げ花火。list: [上がる時刻, x, 開く高さ, 色 1, 色 2, 大きさ, 種類] */
export function fireworks(list, z = -170) {
  const root = new THREE.Group(), N = 230, TR = 9;
  const bursts = list.map(([t0, x, y, c1, c2, s, kind = 0], q) => {
    const r = rng(200 + q), dir = new Float32Array(N * TR * 3), a = new Float32Array(N * TR * 3); let k = 0;
    for (let i = 0; i < N; i++) { const u = 1 - (2 * (i + 0.5)) / N, ph = i * 2.39996, sq = Math.sqrt(1 - u * u), sp = (kind === 1 && i % 3 === 0 ? 0.5 : 1) * (0.96 + 0.08 * r()), rd = r(); for (let j = 0; j < TR; j++) { dir.set([Math.cos(ph) * sq * sp, u * sp, Math.sin(ph) * sq * sp], k * 3); a.set([j / TR, kind === 1 && i % 3 === 0 ? 1 : 0, rd], k * 3); k++; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: s }, uKind: { value: kind }, uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) }, uH: { value: 1080 } },
      vertexShader: `attribute vec3 aA;uniform float uT,uS,uKind,uH;varying float vA;varying vec2 vK;void main(){float t=max(0.,uT-aA.x*(uKind>1.5?.55:.26));float e=1.-exp(-t*2.6);vec3 p=position*uS*e;p.y-=t*t*uS*(uKind>1.5?.10:.055);
        float life=uKind>1.5?3.2:2.1;vA=(1.-aA.x)*(1.-smoothstep(life*.45,life,uT+aA.z*.35))*step(0.,uT);if(uKind<1.5&&uT>1.1)vA*=.45+.75*step(.35,fract(sin(aA.z*91.+floor(uT*18.)*3.1)*437.));vK=vec2(aA.y,smoothstep(.1,1.3,uT));
        vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=uH*(1.-.55*aA.x)*.62/-v.z;}`,
      fragmentShader: `uniform vec3 uC1,uC2;varying float vA;varying vec2 vK;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,r)*vA;if(a<.004)discard;vec3 c=mix(mix(vec3(1.,.85,.6),uC1,vK.y),uC2,vK.x);gl_FragColor=vec4(c*a*3.4,1.);}` });
    const o = new THREE.Points(g, m); o.position.set(x, y, z); o.frustumCulled = false; o.renderOrder = 7; root.add(o);
    const rise = glow(0xffc070, 1); root.add(rise.root); return { o, m, t0, x, y, rise, s };
  });
  return { root, set(t) { let f = 0; for (const { o, m, t0, x, y, rise } of bursts) { const b = t - t0; o.visible = b > 0 && b < 3.7; m.uniforms.uT.value = b; const k = clamp01((b + 1.3) / 1.3); rise.set(b > -1.3 && b < 0 ? 0.9 * (1 - k * 0.6) : 0); rise.root.position.set(x + Math.sin(k * 14) * 0.4, y * (1 - (1 - k) ** 2), z); rise.root.scale.setScalar(2.2); if (b > 0) f = Math.max(f, Math.exp(-b * 2.6)); } U.uFlash.value = Math.max(U.uFlash.value, f * 0.16); } };
}
/** 雪の結晶 */
export function snowflake(R = 0.14) {
  const g = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28318, p = [[0, 0, 0], [0, R, 0]], b = [rod(...p, 0.0045, 6)]; for (const [u, l] of [[0.34, 0.20], [0.56, 0.34], [0.78, 0.22]]) for (const s of [-1, 1]) b.push(rod([0, R * u, 0], [s * R * l * 0.87, R * (u + l * 0.5), 0], 0.0033, 5)); g.push(at(merge(b), 0, 0, 0, 0, 0, a)); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28318, b = a + 1.0472; g.push(rod([Math.sin(a) * R * 0.22, Math.cos(a) * R * 0.22, 0], [Math.sin(b) * R * 0.22, Math.cos(b) * R * 0.22, 0], 0.004, 5)); }
  return mesh(merge(g), mat({ a: 0xdcebfa, rough: 0.1, glowA: 0.35, glowB: 0.35, body: 'float fr=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.);totalEmissiveRadiance+=skySoft(reflect(-normalize(cameraPosition-wp),wn),wv,.1)*(.4+.8*fr);' }));
}
export { U, GLSL, glyphSolid, ramp };
