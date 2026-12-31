// 空・富士・湖・雪原・松・粒子
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { U, GLSL_COMMON, mat } from '../../core/world.js';
import { terrain, merge, at, cyl } from '../../core/geo.js';
import { rng } from '../../core/ease.js';

export const LAKE = -1.3;
const ss = THREE.MathUtils.smoothstep;

export function groundH(x, z) {
  const ze = z + ss(Math.abs(x), 7, 30) * 26 + 1.4 * Math.sin(x * 0.31 + 0.6) + 0.5 * Math.sin(x * 0.9);
  let h = -0.55 * (1 - ss(ze, -15, -6)) - 1.9 * (1 - ss(ze, -23, -17.5));
  h += ss(Math.abs(x), 9, 34) * 4.2 * ss(ze, -22, -6);
  h += 0.16 * Math.sin(x * 0.7 + z * 0.5) * Math.sin(z * 0.43 - x * 0.2) + 0.06 * Math.sin(x * 2.1) * Math.sin(z * 1.7);
  return h;
}

export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uDisc: { value: 1 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform float uDisc;${GLSL_COMMON}
    float stars(vec3 d){vec3 p=d*170.;vec3 i=floor(p);float r=h13(i);vec3 o=vec3(h13(i+3.1),h13(i+5.7),h13(i+9.2))*.6+.2;
      float b=smoothstep(.17,.0,length(fract(p)-o));return step(.984,r)*b*(.5+.5*sin(uTime*(2.+r*4.)+r*900.))*(r-.984)*62.;}
    void main(){vec3 d=normalize(vD);float w=skyMix(d);
      vec3 n=skyNight(d);
      n+=vec3(.75,.85,1.)*stars(d)*smoothstep(.02,.25,d.y)*1.5;
      float md=dot(d,uMoonDir);n+=vec3(1.5,1.55,1.5)*smoothstep(.99930,.99945,md);
      vec3 c=skyDawn(d);
      // たなびく雲(ぼかしの帯)
      float az=atan(d.x,-d.z);
      float cl=fbm(vec3(az*3.2+uTime*.006,d.y*26.,1.7));cl=smoothstep(.50,.78,cl)*smoothstep(.03,.12,d.y)*(1.-smoothstep(.30,.62,d.y));
      float s=max(dot(d,uSunDir),0.);
      vec3 cc=mix(vec3(.42,.27,.38),vec3(1.25,.50,.22),pow(s,5.))*(.45+.55*uSun);
      c=mix(c,cc,cl*.72);
      n=mix(n,vec3(.035,.055,.10),cl*.6);
      float sd=dot(d,uSunDir);
      c+=vec3(11.,6.6,3.0)*smoothstep(.99955,.99968,sd)*uDisc*(.35+.65*uSun);
      // 切り替わりの縁が空を駆け上がる
      float e=skyMix(d);float rim=e*(1.-e)*4.;
      gl_FragColor=vec4(mix(n,c,w)+vec3(.80,.38,.13)*rim*.40,1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

export const FUJI = { z: -1500, h: 430, r: 1240, crater: 52, y: -16 };
export function makeFuji() {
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
  const m = new THREE.Mesh(g, mat({ a: 0x24344f, b: 0x2e2a4c, rough: 1,
    body: `float hh=vOP.y/${h.toFixed(1)};float an=atan(vOP.x,vOP.z);
      float st=n3(vec3(an*26.,hh*5.,0.))*.6+n3(vec3(an*70.,hh*9.,4.))*.4;
      float sn=smoothstep(.40,.62,hh+(st-.5)*.42);
      col=mix(col*(.75+.5*st),mix(vec3(.62,.70,.86),vec3(.62,.55,.76),wv),sn);
      float rim=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),2.5);
      totalEmissiveRadiance+=vec3(1.4,.62,.26)*rim*wv*uSun*smoothstep(.45,1.,hh)*.9;` }));
  m.position.set(0, FUJI.y, FUJI.z);
  return m;
}

/** 湖面(鏡像+さざ波) */
export function makeLake(res) {
  const g = new THREE.PlaneGeometry(900, 460, 1, 1);
  const lake = new Reflector(g, {
    textureWidth: res[0], textureHeight: res[1], multisample: 0, clipBias: 0.002,
    shader: {
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vWP;void main(){vUv=textureMatrix*vec4(position,1.);vWP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 vWP;uniform vec4 uRip;${GLSL_COMMON}
      float hgt(vec2 p,float far){return (n3(vec3(p*vec2(.55,1.5),uTime*.35))-.5)*.10*far+(n3(vec3(p*vec2(1.7,3.8),uTime*.6))-.5)*.035*far;}
      void main(){
        vec3 v=vWP-cameraPosition;float d=length(v);vec3 dir=v/d;float wv=waveW(vWP);
        float far=1./(1.+d*.012);vec2 e=vec2(.06+d*.002,0.);
        float h0=hgt(vWP.xz,far);vec2 gr=vec2(hgt(vWP.xz+e.xy,far)-h0,hgt(vWP.xz+e.yx,far)-h0)/e.x;
        // 波の通過と「7」の回転が立てる波紋
        float wd=waveD(vWP);float rr=(wd-uR*.95)/(1.2+uR*.06);
        vec2 rdir=normalize(vWP.xz-uO.xz);
        gr+=rdir*sin(rr*7.)*exp(-rr*rr*.5)*.22*step(.05,uR)*exp(-uR*.004);
        vec2 q=vWP.xz-uRip.xy;float qd=length(q);
        gr+=normalize(q+1e-4)*sin(qd*1.6-uRip.z*9.)*exp(-abs(qd-uRip.z*6.)*.22)*uRip.w*.16;
        vec3 n=normalize(vec3(-gr.x,1.,-gr.y));
        vec2 uv=vUv.xy/vUv.w+vec2(gr.x*.10,gr.y*.16)*(.35+.65*far);
        vec3 refl=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
        refl=(refl*2.+texture2D(tDiffuse,clamp(uv+vec2(0.,.006),.002,.998)).rgb+texture2D(tDiffuse,clamp(uv-vec2(0.,.006),.002,.998)).rgb)*.25;
        float fr=.30+.70*pow(1.-max(dot(n,-dir),0.),4.);
        vec3 deep=mix(vec3(.006,.018,.040),vec3(.040,.040,.085),wv);
        vec3 c=mix(deep,refl*mix(vec3(.80,.92,1.),vec3(1.,.95,.92),wv),fr);
        vec3 r=reflect(dir,n);
        c+=vec3(1.,.55,.22)*pow(max(dot(r,uSunDir),0.),260.)*3.2*uSun*wv;
        c+=vec3(.55,.68,.85)*pow(max(dot(r,uMoonDir),0.),200.)*(1.-wv);
        c+=vec3(1.9,.95,.28)*waveEdge(vWP)*(.6+.9*n3(vWP*vec3(1.2,1.,2.4)));
        float sk=max(wv*uSkyW,skyMix(vec3(dir.x,0.,dir.z)));
        float f=(1.-exp(-max(d-70.,0.)*.0045))*mix(.8,.55,sk);
        c=mix(c,skyBase(normalize(vec3(dir.x,.02,dir.z)),sk),f);
        gl_FragColor=vec4(c,1.);}`,
    },
  });
  Object.assign(lake.material.uniforms, U, { uRip: { value: new THREE.Vector4() } });
  lake.rotation.x = -Math.PI / 2; lake.position.set(0, LAKE, -235);
  return lake;
}

export function makeLand() {
  const root = new THREE.Group();
  const snowM = mat({ a: 0xd5deec, b: 0xf2ebee, rough: 0.92,
    body: `float s=n3(wp*22.);col*=.93+.10*fbm(wp*1.7);
      float wet=1.-smoothstep(${(LAKE + 0.02).toFixed(2)},${(LAKE + 0.28).toFixed(2)},wp.y+(n3(wp*3.)-.5)*.2);col=mix(col,vec3(.16,.15,.17),wet*.85);
      float g=step(.985,h13(floor(wp*70.)));totalEmissiveRadiance+=mix(vec3(.12,.17,.26),vec3(.8,.5,.3)*uSun,wv)*g*(1.-wet);` });
  const land = new THREE.Mesh(terrain(110, 60, 220, 130, 0, 4, groundH), snowM);
  land.receiveShadow = true; root.add(land);

  // 対岸の丘
  const hr = rng(3), hillM = mat({ a: 0x22324a, b: 0x3a2e4a, rough: 1, snow: 0.55, body: 'col*=.7+.6*n3(wp*vec3(.12,.2,.12));' });
  for (const [z, amp, base, sd] of [[-330, 26, 3, 1], [-410, 46, 6, 5]]) {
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
    root.add(new THREE.Mesh(g, hillM));
  }

  // 針葉樹(手前・対岸)
  const tiers = []; for (let i = 0; i < 6; i++) { const y = 0.16 + i * 0.145, r = 0.25 * (1 - i / 6.6); tiers.push(at(new THREE.ConeGeometry(r, 0.26, 11, 2, true), 0, y + 0.1, 0, 0, i * 0.7, 0)); }
  tiers.push(at(cyl(0.02, 0.035, 0.3, 7), 0, 0.08, 0));
  const treeG = merge(tiers);
  const treeM = mat({ a: 0x1c3038, b: 0x2f4238, snow: 0.95, side: THREE.DoubleSide, body: 'col*=.6+.7*n3(wp*4.);',
    vertex: 'float jag=sin(position.x*61.+position.z*47.)*.018;transformed.y-=length(position.xz)*.22+jag;' });
  const tr = rng(21), place = [];
  for (let i = 0; i < 60; i++) {
    const s = tr() < 0.5 ? -1 : 1, x = s * (12.5 + tr() * 30), z = -30 + tr() * 34, y = groundH(x, z);
    if (y > LAKE + 0.5 && Math.abs(x) + z * 0.2 > 9.5) place.push([x, y - 0.1, z, 4.5 + tr() * 4.5]);
  }
  for (let i = 0; i < 300; i++) { const s = tr() < 0.5 ? -1 : 1; place.push([s * (26 + Math.pow(tr(), 0.8) * 330), LAKE - 0.4, -306 - tr() * 16, 7 + tr() * 10]); }
  const trees = new THREE.InstancedMesh(treeG, treeM, place.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  place.forEach(([x, y, z, s], i) => trees.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, tr() * 6), new THREE.Vector3(s * 1.15, s, s * 1.15))));
  trees.castShadow = trees.receiveShadow = true; trees.frustumCulled = false; root.add(trees);

  // 対岸の家明かり
  const lit = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.9, 0.4), mat({ a: 0xffa24a, b: 0xffc890, glowA: 4.5, glowB: 0.3 }), 34);
  for (let i = 0; i < 34; i++) { const s = tr() < 0.5 ? -1 : 1; lit.setMatrixAt(i, M.makeTranslation(s * (34 + tr() * 190), LAKE + 1.2 + tr() * 3.5, -300)); }
  lit.frustumCulled = false; root.add(lit);
  return root;
}

/** 雪 → 金箔。波が通った粒から姿を変える */
export function makeFlakes(count) {
  const r = rng(99), a = new Float32Array(count * 4), b = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { a.set([r(), r(), r(), r()], i * 4); b.set([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r()], i * 4); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('ra', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('rb', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uCam: { value: new THREE.Vector3() }, uGold: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 ra,rb;uniform vec3 uCam;uniform float uGold;varying vec2 vQ;varying vec4 vC;${GLSL_COMMON}
    vec3 rot(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
    void main(){
      vec3 B=vec3(34.,16.,34.);
      vec3 vel=vec3(.35+.3*rb.x,-.95-.5*ra.w,.15*rb.z);
      vec3 p=ra.xyz*B+vel*uTime+vec3(sin(uTime*.9+rb.w*20.),0.,cos(uTime*.7+ra.w*20.))*.35;
      vec3 c=uCam+vec3(0.,1.5,0.);p=mod(p-c+B*.5,B)-B*.5+c;
      vec3 rd=p-uO;float dl=length(rd);float w=waveW(p);
      // 衝撃で外へ押される
      float push=exp(-pow((dl-uR)/(1.+uR*.08),2.));p+=normalize(rd)*push*.8+vec3(0.,push*.5,0.);
      float x0=(dl-uR0)/(.6);p+=normalize(rd)*exp(-x0*x0)*uR0a*.25;
      float keep=mix(1.,step(rb.w,.42)*uGold,w);
      vec3 ax=normalize(rb.xyz+.01);float an=uTime*(1.5+3.*ra.w)+ra.x*30.;
      float sz=mix(.020+.028*ra.w*ra.w,.030+.045*ra.w,w)*keep;
      vec3 loc=position*sz;
      vec3 bill=(vec4(loc,0.)*viewMatrix).xyz;
      vec3 leaf=rot(vec3(loc.x,loc.y*.72,0.),ax,an);
      vec3 q=p+mix(bill,leaf,step(.5,w));
      float d=distance(p,cameraPosition);
      vec3 nn=rot(vec3(0.,0.,1.),ax,an);vec3 vv=normalize(cameraPosition-p);
      float gl=pow(abs(dot(nn,normalize(vv+uSunDir))),14.);float gl2=pow(abs(dot(nn,normalize(vec3(.2,.8,.5)))),6.);
      vec3 sn=mix(vec3(.42,.52,.72),vec3(1.,.72,.42),exp(-dot(p.xz,p.xz)*.03));
      vec3 go=vec3(.85,.47,.12)*(.30+1.0*gl2)+vec3(4.0,2.4,.9)*gl;
      float al=smoothstep(1.2,4.,d)*(1.-smoothstep(13.,17.,d));
      vC=vec4(mix(sn,go,w)+vec3(1.6,.8,.25)*push*step(.05,uR),al*mix(.85,1.,w));vQ=vec2(w,0.);
      vUvq=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`.replace('varying vec4 vC;', 'varying vec4 vC;varying vec2 vUvq;'),
    fragmentShader: `varying vec2 vQ,vUvq;varying vec4 vC;void main(){float r=length(vUvq);float sn=smoothstep(1.,.25,r);
      vec2 u=abs(vUvq);float lf=1.-smoothstep(.86,1.,max(u.x+.10*sin(vUvq.y*4.+1.),u.y+.10*cos(vUvq.x*3.)));
      float a=vC.a*mix(sn,lf,step(.5,vQ.x));if(a<.01)discard;gl_FragColor=vec4(vC.rgb,a);}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}

/** 波の先端に立つ光の幕 */
export function makeCurtain() {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vQ;varying vec3 vP;void main(){vQ=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vQ;varying vec3 vP;uniform float uA;${GLSL_COMMON}
      void main(){float an=vQ.x*6.2832;vec3 c=vec3(cos(an),sin(an),0.);
      float s=n3(vec3(c.xy*46.,uTime*1.2))*.6+n3(vec3(c.xy*130.,uTime*2.))*.4;
      float y=vQ.y;float a=pow(1.-y,2.6)*(.25+1.1*smoothstep(.35,.85,s))*smoothstep(1.,.5,y/(.35+s));
      a*=smoothstep(1.5,9.,distance(vP,cameraPosition));
      gl_FragColor=vec4(vec3(1.5,.78,.26)*a*uA,1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 160, 1, true).translate(0, 0.5, 0), m);
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}
