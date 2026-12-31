// 年末年始の空と光(夜 → 初日の出)
import * as THREE from 'three';
import { createWorld } from '../../core/world.js';

export const U = {
  uTime: { value: 0 },
  uO: { value: new THREE.Vector3() },
  uR: { value: 0 },          // 切り替わりの波の半径
  uR0: { value: 0 },         // 前触れの波(色は変えない)
  uR0a: { value: 0 },
  uSkyW: { value: 0 },       // 空の切り替わり 0..1(地平線から天頂へ)
  uSun: { value: 0 },        // 太陽の強さ 0..1
  uSunDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
  uMoonDir: { value: new THREE.Vector3(-0.5, 0.55, 0.4).normalize() },
};

const sky = /* glsl */`
vec3 skyNight(vec3 d){float e=max(d.y,0.);
 vec3 c=mix(vec3(.050,.105,.185),vec3(.012,.030,.085),smoothstep(0.,.30,e));
 c=mix(c,vec3(.004,.010,.036),smoothstep(.22,.95,e));
 float m=max(dot(d,uMoonDir),0.);return c+vec3(.10,.15,.24)*pow(m,6.)*.35;}
vec3 skyDawn(vec3 d){float e=max(d.y,0.);
 float s=max(dot(d,uSunDir),0.);
 float toSun=.5+.5*dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(uSunDir.x,0.,uSunDir.z)));
 vec3 hor=mix(vec3(.50,.27,.32),vec3(.88,.36,.12),toSun);
 vec3 mid=mix(vec3(.30,.24,.40),vec3(.66,.30,.22),toSun);
 vec3 c=mix(hor,mid,smoothstep(0.,.20,e));
 c=mix(c,vec3(.25,.22,.40),smoothstep(.13,.36,e));
 c=mix(c,vec3(.045,.10,.27),smoothstep(.28,.80,e));
 c*=.62+.38*uSun;
 c+=vec3(1.,.50,.18)*(pow(s,22.)*.20+pow(s,140.)*.55)*uSun;
 return c;}
float skyMix(vec3 d){float e=clamp(d.y,0.,1.);return smoothstep(0.,.75,uSkyW*2.95-e*2.2);}
vec3 skyBase(vec3 d,float w){return mix(skyNight(d),skyDawn(d),w);}
/* 反射・環境光用のぼかした空 */
vec3 skySoft(vec3 d,float w,float r){d.y=mix(d.y,max(d.y,.12),.5+.5*r);vec3 g=mix(vec3(.018,.028,.055),vec3(.26,.19,.23),w);
 return mix(g,skyBase(normalize(d),w),smoothstep(-.35-.4*r,.10+.3*r,d.y));}
vec3 ambient(vec3 n,float w){
 vec3 a=mix(vec3(.020,.034,.070),vec3(.050,.085,.165),.5+.5*n.y);
 vec3 sd=normalize(vec3(uSunDir.x,.25,uSunDir.z));
 vec3 b=mix(vec3(.20,.13,.17),vec3(.27,.26,.42),.5+.5*n.y)+vec3(.46,.20,.08)*pow(.5+.5*dot(n,sd),2.)*(.5+.5*uSun);
 return mix(a,b*(.62+.38*uSun),w);}
`;
const edge = 'totalEmissiveRadiance+=vec3(1.9,.95,.28)*edge*(.7+.6*n3(vWP*3.))*mix(.35,1.,smoothstep(1.,9.,uR));';
const fog = /* glsl */`
          float sk=max(wv*uSkyW,skyMix(vec3(dir.x,0.,dir.z)));
          float dens=mix(.00042,.00026,sk);
          float f=1.-exp(-max(d-25.,0.)*dens);
          f=max(f,(1.-exp(-max(d-90.,0.)*.0030))*exp(-max(vWP.y,0.)*mix(.030,.035,sk))*mix(.90,.72,sk));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(normalize(vec3(dir.x,.03+max(dir.y,0.)*.6,dir.z)),sk),f)`;

export const { GLSL: GLSL_COMMON, mat } = createWorld({ uniforms: U, sky, edge, fog });
