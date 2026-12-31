import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** ブルーム → 光芒 → トーンマップ → 粒子感・周辺減光 */
export function makePost(renderer, scene, camera, overlay, overlayCam) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new EffectComposer(renderer, rt);
  comp.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.30, 0.7, 1.05);
  comp.addPass(bloom);
  const over = new RenderPass(overlay, overlayCam);
  over.clear = false; over.clearDepth = true;
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uSunUV: { value: new THREE.Vector2() }, uRays: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, uFlash: { value: 0 }, uSeed: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */`
      varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 uSunUV;uniform float uTime,uRays,uFade,uFlash,uSeed,uAspect;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 aces(vec3 x){x*=.82;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){
        vec3 c=texture2D(tDiffuse,vUv).rgb;
        if(uRays>.001){vec2 q=(vUv-uSunUV)*vec2(uAspect,1.);float r=length(q),an=atan(q.y,q.x);
          float s=pow(.5+.5*sin(an*13.+sin(an*4.+uTime*.12)*1.7+uTime*.10),3.)+.6*pow(.5+.5*sin(an*29.-uTime*.16+sin(an*7.)),4.);
          c+=vec3(1.,.62,.30)*s*uRays*.25*exp(-r*3.4)*smoothstep(.02,.10,r);}
        c+=vec3(1.,.72,.36)*uFlash;
        c=aces(c);
        c=pow(c,vec3(1./2.2));
        c=mix(c,c*c*(3.-2.*c),.18);
        vec2 q=(vUv-.5)*vec2(min(uAspect,1.5)/1.5,1.);
        c*=1.-dot(q,q)*.55;
        c+=(h(gl_FragCoord.xy+uSeed*61.)-.5)*.022;
        gl_FragColor=vec4(c*uFade,1.);}`,
  });
  comp.addPass(over);
  comp.addPass(grade);
  return {
    u: grade.uniforms,
    bloom,
    setSize(w, h, pr) { comp.setPixelRatio(pr); comp.setSize(w, h); grade.uniforms.uAspect.value = w / h; },
    render(seed) { grade.uniforms.uSeed.value = seed; comp.render(0); },
  };
}
