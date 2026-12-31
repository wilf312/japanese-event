// 「切り替わりの波」でまわりの世界が A → B に変わる、共通のシェーディング。
// 空・環境光・波の縁・霧はシーンごとに違うので、createWorld に GLSL で渡す。
// 原点 uO から半径 uR の波が広がり、波の内側は B(次の季節・新年)、外側は A(前の季節・大晦日)になる。
import * as THREE from 'three';

const COMMON = /* glsl */`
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
 * sky: skyMix(d) / skyBase(d,w) / skySoft(d,w,rough) / ambient(n,w) を定義する GLSL
 * edge: 波の縁の光(edge, vWP, col が使える)、fog: 空気遠近(d, dir, wv → gl_FragColor.rgb を書き換える)
 */
export function createWorld({ uniforms: U, sky, edge, fog }) {
const GLSL = COMMON + sky;
/**
 * 波で色が変わる PBR マテリアル。
 * a / b: 波の前後の色、snow / snowB: 上向き面に積もる雪の量(波の前/後)、body: 色を加工する GLSL(col, wp, wn, wv, rough が使える)
 */
function mat({ a = 0xffffff, b = a, rough = 0.85, metal = 0, snow = 0, snowB = snow * 0.82, glowA = 0, glowB = 0, body = '', head = '', uniforms = {}, vertex = '', ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, ...rest });
  const own = {
    uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) },
    uSnow: { value: new THREE.Vector2(snow, snowB) }, uGlow: { value: new THREE.Vector2(glowA, glowB) }, ...uniforms,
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
      .replace('#include <common>', `#include <common>\n${GLSL}\nvarying vec3 vWP; varying vec3 vOP;
        uniform vec3 uA,uB; uniform vec2 uSnow,uGlow; ${head}`)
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
        if(uSnow.x+uSnow.y>0.){ float s=mix(uSnow.x,uSnow.y,wv);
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
        ${edge}
        { float x=(waveD(vWP)-uR0)/(.25+uR0*.05); totalEmissiveRadiance+=vec3(.30,.42,.62)*exp(-x*x)*uR0a; }`)
      // 空気遠近(霧)。遠くほど空の色に溶ける
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { vec3 v=vWP-cameraPosition; float d=length(v); vec3 dir=v/d;
          ${fog}; }`);
  };
  m.customProgramCacheKey = () => body + '|' + head + '|' + vertex;
  return m;
}
return { U, GLSL, mat };
}
