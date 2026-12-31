// 画面に貼り付く題字
import * as THREE from 'three';
import { glyphFlat } from './geo.js';

/** 上から墨が降りるように現れる一文字。uK: 0 → 1 で現れ、uOut: 0 → 1 で上から消える */
export function inkGlyph(overlay, ch, color) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uK: { value: 0 }, uOut: { value: 0 }, uC: { value: new THREE.Color(color).multiplyScalar(5) } },
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vP;uniform float uK,uOut;uniform vec3 uC;float h(vec2 p){return fract(sin(dot(floor(p*46.),vec2(12.99,78.23)))*43758.5);}
      void main(){float y=.5-vP.y;float a=smoothstep(0.,.16,uK*1.35-y+(h(vP)-.5)*.10);a*=1.-smoothstep(0.,.16,uOut*1.35-y+(h(vP+3.)-.5)*.10);gl_FragColor=vec4(uC,a);}` });
  const o = new THREE.Mesh(glyphFlat(ch), m); overlay.add(o); return o;
}
