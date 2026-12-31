// 節気の舞台の空・光・霧。前後 2 つの節気の値(uPA / uPB)を波で切り替える
import * as THREE from 'three';
import { createWorld } from '../../core/world.js';

const V = () => new THREE.Vector3();
const KEYS = ['hor', 'horSun', 'mid', 'midSun', 'zen', 'glow', 'cloud', 'cloudSun', 'ambUp', 'ambDown', 'ambSun', 'dir'];
export const U = {
  uTime: { value: 0 }, uO: { value: V() }, uR: { value: 0 }, uR0: { value: 0 }, uR0a: { value: 0 }, uSkyW: { value: 0 }, uSun: { value: 1 },
  uSunDir: { value: V() }, uMoonDir: { value: V() },
  uPA: { value: KEYS.map(V) }, uPB: { value: KEYS.map(V) },
  uMA: { value: new THREE.Vector4() }, uMB: { value: new THREE.Vector4() }, // 星・日輪・雲・(予備)
  uHaze: { value: new THREE.Vector4() },  // 遠景の霞 前/後、水辺の靄 前/後
  uIce: { value: new THREE.Vector2() },   // 湖の凍り具合 前/後
  uMote: { value: new THREE.Vector2() },  // 空気中の粒の量 前/後
};
export function setTerms(a, b) {
  for (const [t, u, m] of [[a, U.uPA, U.uMA], [b, U.uPB, U.uMB]]) {
    KEYS.forEach((k, i) => u.value[i].set(...t[k])); u.value[11].normalize();
    m.value.set(t.stars, t.disc, t.clouds, 0);
  }
  U.uSunDir.value.copy(U.uPB.value[11]); U.uMoonDir.value.copy(U.uPA.value[11]);
  U.uHaze.value.set(a.haze, b.haze, a.mist, b.mist); U.uIce.value.set(a.ice, b.ice); U.uMote.value.set(a.motes, b.motes);
}

const sky = /* glsl */`
uniform vec3 uPA[12],uPB[12];uniform vec4 uMA,uMB,uHaze;uniform vec2 uIce;
vec3 skyP(vec3 d,vec3 P[12]){float e=max(d.y,0.);vec3 sd=P[11];
 float toSun=.5+.5*dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(sd.x,0.,sd.z)));toSun*=toSun;
 vec3 c=mix(mix(P[0],P[1],toSun),mix(P[2],P[3],toSun),smoothstep(0.,.24,e));
 c=mix(c,P[4],smoothstep(.16,.85,e));
 float s=max(dot(d,sd),0.);return c+P[5]*(pow(s,14.)*.45+pow(s,120.)*.8);}
float skyMix(vec3 d){float e=clamp(d.y,0.,1.);return smoothstep(0.,.75,uSkyW*2.95-e*2.2);}
vec3 skyBase(vec3 d,float w){return mix(skyP(d,uPA),skyP(d,uPB),w);}
vec3 skySoft(vec3 d,float w,float r){d.y=mix(d.y,max(d.y,.12),.5+.5*r);vec3 g=mix(uPA[9],uPB[9],w)*.9;
 return mix(g,skyBase(normalize(d),w),smoothstep(-.35-.4*r,.10+.3*r,d.y));}
vec3 ambP(vec3 n,vec3 P[12]){vec3 sd=normalize(vec3(P[11].x,.25,P[11].z));return mix(P[9],P[8],.5+.5*n.y)+P[10]*pow(.5+.5*dot(n,sd),2.);}
vec3 ambient(vec3 n,float w){return mix(ambP(n,uPA),ambP(n,uPB),w);}
`;
const edge = 'totalEmissiveRadiance+=vec3(.55,.85,1.25)*edge*(.5+.8*n3(vWP*vec3(9.,3.,9.)))*mix(.06,1.,smoothstep(2.5,14.,uR));';
const fog = /* glsl */`
  float sk=max(wv*uSkyW,skyMix(vec3(dir.x,0.,dir.z)));
  float f=1.-exp(-max(d-30.,0.)*mix(uHaze.x,uHaze.y,sk));
  f=max(f,(1.-exp(-max(d-60.,0.)*.0042))*exp(-max(vWP.y,0.)*.05)*mix(uHaze.z,uHaze.w,sk));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(normalize(vec3(dir.x,.02+max(dir.y,0.)*.6,dir.z)),sk),f)`;

export const { GLSL, mat } = createWorld({ uniforms: U, sky, edge, fog });
