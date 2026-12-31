// 「切り替わりの波」でまわりの世界が A → B に変わる、共通のシェーディング。
// 原点 uO から半径 uR の波が広がり、波の内側は B(次の季節・新年)、外側は A(前の季節・大晦日)になる。
import * as THREE from 'three';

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

export const GLSL_COMMON = /* glsl */`
uniform float uTime,uR,uR0,uR0a,uSkyW,uSun;
uniform vec3 uO,uSunDir,uMoonDir;
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.1+7.)*.28+n3(p*4.3+3.)*.17;}
float waveD(vec3 p){return length((p-uO)*vec3(1.,.6,1.));}
float waveW(vec3 p){float d=waveD(p)*(1.+(n3(p*.35)-.5)*.10);return 1.-smoothstep(uR*.80-1.2,uR-.05,d);}
float waveEdge(vec3 p){if(uR<.05)return 0.;float w=.35+uR*.045,x=(waveD(p)-uR*.97)/w;return exp(-x*x);}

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

const lightsBegin = THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
     #if UNROLLED_LOOP_INDEX == 0
       directLight.color *= 1.0 - wv;
     #else
       directLight.color *= wv;
     #endif`)
  .replace('getPointLightInfo( pointLight, geometryPosition, directLight );',
    'getPointLightInfo( pointLight, geometryPosition, directLight ); directLight.color *= 1.0 - 0.75 * wv;');

/**
 * 波で色が変わる PBR マテリアル。
 * a / b: 波の前後の色、snow: 上向き面に積もる雪の量、body: 色を加工する GLSL(col, wp, wn, wv, rough が使える)
 */
export function mat({ a = 0xffffff, b = a, rough = 0.85, metal = 0, snow = 0, glowA = 0, glowB = 0, body = '', head = '', uniforms = {}, vertex = '', ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, ...rest });
  const own = {
    uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) },
    uSnow: { value: snow }, uGlow: { value: new THREE.Vector2(glowA, glowB) }, ...uniforms,
  };
  m.userData.u = own;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vOP; uniform float uTime; ${head}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvOP=position; ${vertex}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          q=instanceMatrix*q;
        #endif
        vWP=(modelMatrix*q).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMON}\nvarying vec3 vWP; varying vec3 vOP;
        uniform vec3 uA,uB; uniform float uSnow; uniform vec2 uGlow; ${head}`)
      .replace('#include <color_fragment>', `
        float wv=waveW(vWP); float edge=waveEdge(vWP);
        vec3 col=mix(uA,uB,wv);
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA) || defined(USE_INSTANCING_COLOR)
          col*=vColor.rgb;
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness; float snowK=0.;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 wp=vWP; vec3 wn=inverseTransformDirection(normal,viewMatrix); float rough=roughnessFactor;
        { ${body} }
        if(uSnow>0.){ float s=uSnow*mix(1.,.82,wv);
          snowK=smoothstep(1.-s*.75,1.-s*.75+.22,wn.y+(n3(wp*2.3)-.5)*.45/(1.+distance(wp,cameraPosition)*.02));
          col=mix(col,vec3(.86,.89,.95),snowK); rough=mix(rough,.95,snowK); }
        roughnessFactor=rough; diffuseColor.rgb=col;`)
      .replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replace(/metalnessFactor/g, '(metalnessFactor*(1.-snowK))'))
      .replace('#include <lights_fragment_begin>', lightsBegin)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        { vec3 wv3=inverseTransformDirection(geometryViewDir,viewMatrix);
          irradiance+=ambient(wn,wv)*3.14159;
          radiance+=skySoft(reflect(-wv3,wn),wv,roughnessFactor)*mix(.9,1.,wv); }`)
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance+=col*mix(uGlow.x,uGlow.y,wv);
        totalEmissiveRadiance+=vec3(1.9,.95,.28)*edge*(.7+.6*n3(vWP*3.))*mix(.35,1.,smoothstep(1.,9.,uR));
        { float x=(waveD(vWP)-uR0)/(.25+uR0*.05); totalEmissiveRadiance+=vec3(.30,.42,.62)*exp(-x*x)*uR0a; }`)
      // 空気遠近(霧)。遠くほど空の色に溶ける
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { vec3 v=vWP-cameraPosition; float d=length(v); vec3 dir=v/d;
          float sk=max(wv*uSkyW,skyMix(vec3(dir.x,0.,dir.z)));
          float dens=mix(.00042,.00026,sk);
          float f=1.-exp(-max(d-25.,0.)*dens);
          f=max(f,(1.-exp(-max(d-90.,0.)*.0030))*exp(-max(vWP.y,0.)*mix(.030,.035,sk))*mix(.90,.72,sk));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(normalize(vec3(dir.x,.03+max(dir.y,0.)*.6,dir.z)),sk),f); }`);
  };
  m.customProgramCacheKey = () => body + '|' + head + '|' + vertex;
  return m;
}
