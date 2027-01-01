// 節気の舞台の空・光・霧。前後 2 つの節気の値(uPA / uPB)を波で切り替える
import * as THREE from 'three';
import { createWorld } from '../../core/world.js';

const V = () => new THREE.Vector3(), V4 = () => new THREE.Vector4();
const KEYS = ['hor', 'horSun', 'mid', 'midSun', 'zen', 'glow', 'cloud', 'cloudSun', 'ambUp', 'ambDown', 'ambSun', 'dir', 'disc'];
export const U = {
  uTime: { value: 0 }, uO: { value: V() }, uR: { value: 0 }, uR0: { value: 0 }, uR0a: { value: 0 }, uSkyW: { value: 0 }, uSun: { value: 1 },
  uSunDir: { value: V() }, uMoonDir: { value: V() },
  uPA: { value: KEYS.map(V) }, uPB: { value: KEYS.map(V) },
  uMA: { value: V4() }, uMB: { value: V4() },   // 星・日輪(月)の大きさ・雲・天の川
  uHaze: { value: V4() },                       // 遠景の霞 前/後、水辺の靄 前/後
  uIce: { value: new THREE.Vector2() },         // 湖の凍り具合 前/後
  uEdge: { value: V() },                        // 波の縁の色
  uLA: { value: V() }, uLB: { value: V() },     // 主な光(粒や花びらを照らす)
  uXA: { value: V4() }, uXB: { value: V4() },   // 入道雲・虹・雨・風
  uWatA: { value: V() }, uWatB: { value: V() }, uFlA: { value: V4() }, uFlB: { value: V4() }, // 水の色、水面に浮くもの(色・量)
  uFlash: { value: 0 },                         // 稲妻・花火で一瞬明るくなる
};
export function setTerms(a, b) {
  for (const [t, u, m] of [[a, U.uPA, U.uMA], [b, U.uPB, U.uMB]]) {
    KEYS.forEach((k, i) => u.value[i].set(...(t.sky[k] ?? [0, 0, 0]))); u.value[11].normalize();
    m.value.set(t.sky.stars ?? 0, t.sky.discSize ?? 0, t.sky.clouds ?? 0.3, t.sky.milky ?? 0);
  }
  for (const [t, l, x, w, f] of [[a, U.uLA, U.uXA, U.uWatA, U.uFlA], [b, U.uLB, U.uXB, U.uWatB, U.uFlB]]) {
    const c = new THREE.Color(t.light.color); l.value.set(c.r, c.g, c.b).multiplyScalar(t.light.power * 0.30);
    x.value.set(t.sky.cumulo ?? 0, t.sky.rainbow ?? 0, t.rain ?? 0, t.wind ?? 1); w.value.set(...(t.water ?? [0.012, 0.052, 0.085])); f.value.set(...(t.floatC ?? [0, 0, 0]), t.floatN ?? 0);
  }
  U.uSunDir.value.copy(U.uPB.value[11]); U.uMoonDir.value.copy(U.uPA.value[11]);
  U.uHaze.value.set(a.sky.haze, b.sky.haze, a.sky.mist, b.sky.mist); U.uIce.value.set(a.ice ?? 0, b.ice ?? 0);
  U.uEdge.value.set(...(b.edge ?? [0.55, 0.85, 1.25])); U.uFlash.value = 0;
}

const sky = /* glsl */`
uniform vec3 uPA[13],uPB[13];uniform vec4 uMA,uMB,uHaze;uniform vec2 uIce;uniform vec3 uEdge;uniform float uFlash;uniform vec3 uLA,uLB,uWatA,uWatB;uniform vec4 uXA,uXB,uFlA,uFlB;
vec3 skyP(vec3 d,vec3 P[13]){float e=max(d.y,0.);vec3 sd=P[11];
 float toSun=.5+.5*dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(sd.x,0.,sd.z)));toSun*=toSun;
 vec3 c=mix(mix(P[0],P[1],toSun),mix(P[2],P[3],toSun),smoothstep(0.,.24,e));
 c=mix(c,P[4],smoothstep(.16,.85,e));
 float s=max(dot(d,sd),0.);return c+P[5]*(pow(s,14.)*.45+pow(s,120.)*.8)+vec3(.55,.62,.85)*uFlash*(.35+.65*(1.-e));}
float skyMix(vec3 d){float e=clamp(d.y,0.,1.);return smoothstep(0.,.75,uSkyW*2.95-e*2.2);}
vec3 skyBase(vec3 d,float w){return mix(skyP(d,uPA),skyP(d,uPB),w);}
vec3 skySoft(vec3 d,float w,float r){d.y=mix(d.y,max(d.y,.12),.5+.5*r);vec3 g=mix(uPA[9],uPB[9],w)*.9;
 return mix(g,skyBase(normalize(d),w),smoothstep(-.35-.4*r,.10+.3*r,d.y));}
vec3 ambP(vec3 n,vec3 P[13]){vec3 sd=normalize(vec3(P[11].x,.25,P[11].z));return mix(P[9],P[8],.5+.5*n.y)+P[10]*pow(.5+.5*dot(n,sd),2.);}
vec3 ambient(vec3 n,float w){return mix(ambP(n,uPA),ambP(n,uPB),w)+vec3(.30,.34,.50)*uFlash*(.5+.5*n.y);}
`;
const edge = 'totalEmissiveRadiance+=uEdge*edge*(.5+.8*n3(vWP*vec3(9.,3.,9.)))*mix(.06,1.,smoothstep(2.5,14.,uR));';
const fog = /* glsl */`
  float sk=max(wv*uSkyW,skyMix(vec3(dir.x,0.,dir.z)));
  float f=1.-exp(-max(d-30.,0.)*mix(uHaze.x,uHaze.y,sk));
  f=max(f,(1.-exp(-max(d-60.,0.)*.0042))*exp(-max(vWP.y,0.)*.05)*mix(uHaze.z,uHaze.w,sk));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(normalize(vec3(dir.x,.02+max(dir.y,0.)*.6,dir.z)),sk),f)`;

const W = createWorld({ uniforms: U, sky, edge, fog, lampB: 1, reflA: 1 });
export const GLSL = W.GLSL, shadowMat = W.shadowMat;
let role = null;
/** f の中でつくった mat は、波の前だけ [1,0] / 後だけ [0,1] に存在する */
export function withRole(keep, f) { const old = role; role = keep; try { return f(); } finally { role = old; } }
export const mat = (o = {}) => W.mat({ keep: role, ...o });
/** 雪の量。0 のときは水平な面にも残らないようにする */
export const snowOf = (s, k) => (s < 0.05 ? -0.6 : s * k);
/** 線形 RGB の配列から色をつくる */
export const rgb = (a) => new THREE.Color().setRGB(a[0], a[1], a[2], THREE.LinearSRGBColorSpace);
