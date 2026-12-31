// 湖畔の里:空・富士・湖・岸・主役の木・枯れ草・茅葺の家
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { U, GLSL, mat, snowOf } from './world.js';
import { makeFlora } from './flora.js';
import { merge, at, box, cyl, rod, terrain } from '../../core/geo.js';
import { FUJI, fujiGeometry, ridgeGeometry, coniferGeometry } from '../../core/landscape.js';
import { rng } from '../../core/ease.js';

const ss = THREE.MathUtils.smoothstep;
export const HOUSE = [19, -44];
/** 岸の高さ。湖面は y=0 */
export function groundH(x, z) {
  const ax = Math.abs(x), shore = -4.3 - 2.6 * ss(-x, 1.5, 6) - 1.6 * ss(x, 3, 9) - 62 * ss(ax, 13, 46) + 0.5 * Math.sin(x * 0.8 + 1) + 0.25 * Math.sin(x * 2.1);
  let h = -1.5 + 1.95 * ss(z, shore - 2.4, shore + 2.6) + 3.4 * ss(ax, 14, 50) * ss(z, shore - 4, shore + 26);
  const dx = (x - HOUSE[0]) / 11, dz = (z - HOUSE[1]) / 6.5; h = Math.max(h, -1.5 + 2.7 * Math.exp(-0.55 * Math.pow(dx * dx + dz * dz, 1.6)));
  return h + (0.07 * Math.sin(x * 1.3 + z * 0.9) * Math.sin(z * 1.1 - x * 0.4) + 0.03 * Math.sin(x * 4.1) * Math.sin(z * 3.7)) * ss(h, -0.4, 0.5);
}

export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;${GLSL}
    float stars(vec3 d){vec3 p=d*170.;vec3 i=floor(p);float r=h13(i);vec3 o=vec3(h13(i+3.1),h13(i+5.7),h13(i+9.2))*.6+.2;
      return step(.982,r)*smoothstep(.17,.0,length(fract(p)-o))*(.5+.5*sin(uTime*(2.+r*4.)+r*900.))*(r-.982)*56.;}
    vec3 full(vec3 d,vec3 P[13],vec4 M,vec4 X){vec3 c=skyP(d,P);
      if(M.x>0.)c+=vec3(.75,.85,1.)*stars(d)*smoothstep(.05,.40,d.y)*M.x*1.4;
      if(M.w>0.){ // 天の川
        vec3 ax=normalize(vec3(.80,.42,.30));float b=dot(d,ax)+.10;vec3 q=d*7.;float cl=fbm(q)+.5*(fbm(q*3.1+5.)-.5);
        float band=exp(-b*b*26.),lane=smoothstep(.10,.0,abs(b+.03*sin(d.x*6.)+(cl-.5)*.16))*.75;
        c+=(vec3(.20,.24,.44)*band*(.35+1.3*cl)+vec3(.34,.24,.30)*exp(-b*b*90.)*cl)*(1.-lane*.8)*M.w*smoothstep(.0,.25,d.y)*.85;
        c+=vec3(.8,.9,1.1)*(stars(d*1.7)+stars(d.zxy*2.3))*band*M.w*smoothstep(.02,.2,d.y);}
      float az=atan(d.x,-d.z);float cl=fbm(vec3(az*3.+uTime*.006,d.y*24.,1.7));
      cl=smoothstep(.50,.80,cl)*smoothstep(.02,.11,d.y)*(1.-smoothstep(.30,.65,d.y));float s=max(dot(d,P[11]),0.);
      c=mix(c,mix(P[6],P[7],pow(s,3.)),cl*M.z);
      if(X.x>0.){ // 入道雲
        for(int k=0;k<2;k++){float fk=float(k);float top=k==0?.10+.17*exp(-pow((az-.46)*3.4,2.))+.11*exp(-pow((az+.42)*4.2,2.)):.05+.09*exp(-pow((az-.16)*4.,2.))+.10*exp(-pow((az+.66)*4.,2.));
          vec3 q=vec3(az*13.+fk*7.,d.y*17.-uTime*.012,fk*3.);float bl=abs(n3(q)-.5)*1.1+abs(n3(q*2.1)-.5)*.6+abs(n3(q*4.3)-.5)*.32;float e=top+(.52-bl)*.12-d.y;
          float m2=smoothstep(.0,.012,e);vec3 q2=q+vec3(.55,-.75,.0);float b2=abs(n3(q2)-.5)*1.1+abs(n3(q2*2.1)-.5)*.6+abs(n3(q2*4.3)-.5)*.32;
          float li=clamp(.50+(b2-bl)*2.1+(d.y-top*.60)*2.4,0.,1.);vec3 cc=mix(vec3(.40,.52,.72),vec3(.93,.92,.90),li);cc=mix(P[0],cc,smoothstep(-.02,.09,d.y));c=mix(c,cc,m2*X.x);}}
      if(X.y>0.){ // 虹
        float a=acos(clamp(dot(d,normalize(vec3(-.16,-.36,-1.))),-1.,1.)),h=(a-.655)/.050;vec3 rb=clamp(vec3(1.-abs(h-.85)*2.6,1.-abs(h-.5)*2.6,1.-abs(h-.15)*2.6),0.,1.)+vec3(.5,0.,.4)*clamp(1.-abs(h-.0)*5.,0.,1.);
        c+=rb*vec3(.36,.32,.40)*X.y*smoothstep(.0,.06,d.y)*(.75+.25*fbm(d*5.));c+=vec3(.06)*smoothstep(.0,-.4,h)*X.y;}
      float dd=dot(d,P[11]),sz=M.y*M.y*.00045;float disc=M.y>0.?smoothstep(1.-sz,1.-sz*.72,dd):0.;
      if(M.y>2.)disc*=.72+.42*fbm(d*26.+3.);
      return c+P[12]*disc;}
    void main(){vec3 d=normalize(vD);float w=skyMix(d);
      vec3 c=w<=0.?full(d,uPA,uMA,uXA):w>=1.?full(d,uPB,uMB,uXB):mix(full(d,uPA,uMA,uXA),full(d,uPB,uMB,uXB),w);
      gl_FragColor=vec4(c+(skyP(d,uPA)+skyP(d,uPB)+.1)*w*(1.-w)*.5,1.);}`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

export function makeFuji(A, B) {
  const o = new THREE.Mesh(fujiGeometry(), mat({ a: 0x51618a, rough: 1, head: 'uniform vec2 uLine;', uniforms: { uLine: { value: new THREE.Vector2(A.fuji, B.fuji) } },
    body: `float hh=vOP.y/${FUJI.h.toFixed(1)};float an=atan(vOP.x,vOP.z);float line=mix(uLine.x,uLine.y,wv);
      float st=n3(vec3(an*26.,hh*5.,0.))*.6+n3(vec3(an*70.,hh*9.,4.))*.4;
      col=mix(col,vec3(.24,.17,.16),smoothstep(.62,1.3,line)*.55*smoothstep(.1,.6,hh));
      float sn=smoothstep(line-.10,line+.10,hh+(st-.5)*.44);
      col=mix(col*(.75+.5*st),vec3(.93,.94,.98),sn);` }));
  o.position.set(0, FUJI.y, FUJI.z); return o;
}

/** 湖。水のときは鏡、凍ると黒氷になる */
export function makeLake(res) {
  const lake = new Reflector(new THREE.PlaneGeometry(900, 460), {
    textureWidth: res[0], textureHeight: res[1], multisample: 0, clipBias: 0.002,
    shader: {
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vWP;void main(){vUv=textureMatrix*vec4(position,1.);vWP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 vWP;uniform vec4 uRip;${GLSL}
      vec2 h22(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
      float hgt(vec2 p,float far){return (n3(vec3(p*vec2(.55,1.5),uTime*.30))-.5)*.075*far+(n3(vec3(p*vec2(1.7,3.8),uTime*.5))-.5)*.026*far;}
      // x: 割れ目までの距離、yz: セルの乱数
      vec3 cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0.);
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g),r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}
        return vec3(sqrt(b)-sqrt(a),h22(id+7.7));}
      float line(vec2 p,float w){vec2 q=p+(n3(vec3(p*1.3,2.))-.5)*.5;return smoothstep(w,0.,cell(q).x);}
      vec3 tap(vec2 uv){return texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;}
      void main(){
        vec3 v=vWP-cameraPosition;float d=length(v);vec3 dir=v/d;float wv=waveW(vWP);vec2 p=vWP.xz;
        float far=1./(1.+d*.012);
        // 氷の先端:針状の結晶が放射状に伸びる
        vec2 q=p-uO.xz;float r=length(q);vec2 u=q/max(r,1e-3);
        float nd=n3(vec3(u*13.,r*.35))*.6+n3(vec3(u*34.,r*.9+4.))*.4;
        float rr=r*(1.22-.44*nd*smoothstep(0.,.6,r));
        float fz=uR<=0.?0.:1.-smoothstep(uR*.985-.03,uR+.01,rr);
        float ice=mix(uIce.x,uIce.y,fz);
        float dI=abs(uIce.x-uIce.y);
        float rim=uR<=0.?0.:exp(-pow((mix(r,rr,step(.5,uIce.y-uIce.x))-uR*.985)/(.035+uR*.035),2.))*mix(.30,1.,dI);
        if(ice>.01&&ice<.99){float m=fbm(vec3(p*vec2(.10,.17),8.))+.10*(n3(vec3(p*1.1,2.))-.5);float k=smoothstep(1.02-ice*.9,1.05-ice*.9,m+.18);rim+=smoothstep(.03,.0,abs(m+.18-1.035+ice*.9))*.10;ice=k;}
        // 水面
        vec2 e=vec2(.06+d*.002,0.);float h0=hgt(p,far);vec2 gr=vec2(hgt(p+e.xy,far)-h0,hgt(p+e.yx,far)-h0)/e.x;
        vec2 rq=p-uRip.xy;float rd=length(rq);gr+=rq/max(rd,1e-3)*sin(rd*16.-uRip.z*20.)*exp(-abs(rd-uRip.z*1.3)*2.2)*uRip.w*.5;
        if(uR>0.)gr+=u*sin((r-uR)*mix(14.,2.2,smoothstep(1.,20.,uR)))*exp(-pow((r-uR*.94)/(.10+uR*.07),2.))*.16*(1.-dI);
        float rain=mix(uXA.z,uXB.z,wv);
        if(rain>.01&&d<46.)for(int k=0;k<3;k++){float fk=float(k);vec2 b=p*(1.5+fk*.55)+fk*7.3,i=floor(b);float tt=uTime*(.85+.2*fk)+h22(i+fk).x;vec2 o=h22(i+floor(tt)*3.7);float ph=fract(tt),on=step(1.-rain,h22(i+floor(tt)*1.3+5.).x);
          vec2 q3=fract(b)-.25-.5*o;float l=length(q3);gr+=q3/max(l,.01)*sin((l-ph*.42)*58.)*smoothstep(.10,.0,abs(l-ph*.42))*(1.-ph)*on*.42*smoothstep(46.,18.,d);}
        vec3 n=normalize(vec3(-gr.x,1.,-gr.y));
        vec2 base=vUv.xy/vUv.w,uv=base+vec2(gr.x*.10,gr.y*.16)*(.35+.65*far);
        float cosv=max(dot(n,-dir),0.),fr=.24+.76*pow(1.-cosv,4.);
        vec3 refl=tap(uv)*.5+tap(uv+vec2(0.,.005))*.25+tap(uv-vec2(0.,.005))*.25;
        vec3 water=mix(mix(uWatA,uWatB,wv),refl*vec3(.86,.94,1.),fr);
        vec3 c=water;
        if(ice>.001){
          vec3 amb=ambient(vec3(0.,1.,0.),wv);float day=dot(amb,vec3(.33));
          vec2 pr=dir.xz/max(-dir.y,.10)*.75;            // 屈折を見込んだ視差
          float lod=1./(1.+d*.045);
          float c0=line(p*.42,.010+d*.0011)*.95,c1=line((p+pr*.10)*.42+vec2(.0),.05)*.35;
          float c2=line((p+pr*.22)*1.15+9.,.030+d*.004)*.42*lod,c3=line((p+pr*.55)*.75+31.,.05+d*.004)*.26*lod;
          float bub=0.;
          if(d<26.)for(int k=0;k<4;k++){float dp=.05+float(k)*.11;vec2 b=(p+pr*dp)*3.4,i=floor(b);vec2 o=h22(i+3.);float on=step(.62,o.x*.6+.4*n3(vec3(i*.12,3.)));
            float sz=(.04+.17*o.y*o.y)*(1.-.16*float(k)),bl=length(fract(b)-.3-.4*o);bub+=on*(smoothstep(sz,sz-.035,bl)*.20+smoothstep(.03,.0,abs(bl-sz+.03))*.30)*(1.-.18*float(k));}
          bub*=smoothstep(26.,10.,d);
          vec3 deep=mix(vec3(.004,.020,.038),vec3(.010,.072,.105),day*3.);
          vec3 white=amb*1.9+mix(uLA,uLB,wv)*.42;
          vec3 body=deep+white*(clamp(c0+c1,0.,1.)*.62+c2*.6+c3*.6+min(bub,.7)*.75);
          float w2=.010+.020*n3(vec3(p*.6,1.));
          vec3 ri=(tap(base+vec2(0.,w2))+tap(base-vec2(0.,w2))+tap(base+vec2(w2*.7,0.))+tap(base-vec2(w2*.7,0.))+tap(base)*2.)/6.;
          float fi=.07+.66*pow(1.-max(-dir.y,0.),4.2);
          vec3 I=mix(body,ri,fi);
          // 風で吹き寄せられた粉雪と霜
          float du=smoothstep(.52,.74,fbm(vec3(p*vec2(.16,.42),5.))+.10*n3(vec3(p*5.,1.)));
          vec2 sg=p*46.;float sp=step(.975,h13(vec3(floor(sg),2.)))*smoothstep(.42,.1,length(fract(sg)-.5))*smoothstep(14.,3.,d);
          I=mix(I,white*.62,du*.62);I+=mix(uLA,uLB,wv)*sp*.6;
          float feather=smoothstep(.45,.9,nd)*exp(-max(uR-r,0.)*.55)*dI*step(.001,uR)*step(uIce.x,uIce.y);
          I+=white*feather*.35;
          c=mix(water,I,ice);
        }
        // 水面に浮く花びら・落ち葉
        vec4 fl=mix(uFlA,uFlB,wv);
        if(fl.w>.01&&d<60.&&ice<.5){float cov=smoothstep(.62-.42*fl.w,.95-.35*fl.w,fbm(vec3(p*vec2(.22,.42)+vec2(uTime*.02,0.),2.))+.25)*smoothstep(44.,12.,d);
          vec2 pw=p+vec2(uTime*.05,sin(uTime*.3)*.03);pw+=.55*vec2(n3(vec3(p*.9,7.)),n3(vec3(p*.9,17.)))+.16*vec2(n3(vec3(p*3.1,27.)),n3(vec3(p*3.1,37.)));
          // 層ごとに向きを変え、列ごとにずらして、升目の並びが見えないようにする
          for(int k=0;k<3;k++){float ka=.55+1.13*float(k),kc=cos(ka),ks=sin(ka);vec2 b=mat2(kc,ks,-ks,kc)*pw*(5.2+1.9*float(k))+float(k)*4.1;b.x+=7.*h13(vec3(floor(b.y),float(k),3.));vec2 i=floor(b);vec2 o=h22(i);float on=step(1.-cov*.62,h22(i+9.).x);float an2=o.x*6.28+sin(uTime*.4+o.y*6.)*.3;
            vec2 q3=fract(b)-.3-.4*o;q3=vec2(cos(an2)*q3.x-sin(an2)*q3.y,sin(an2)*q3.x+cos(an2)*q3.y);float pe=smoothstep(.0,.05+d*.004,.24-length(q3*vec2(1.,1.65)));
            vec3 pc=fl.rgb*(.72+.5*o.y)*(ambient(vec3(0.,1.,0.),wv)*1.3+mix(uLA,uLB,wv)*.55);c=mix(c,pc,pe*on*smoothstep(60.,30.,d));}}
        c+=uEdge*rim*(.35+1.1*nd)*mix(.7,1.5,smoothstep(.2,8.,uR));
        c+=vec3(.5,.55,.7)*uFlash*.03;
        float sk=max(wv*uSkyW,skyMix(vec3(dir.x,0.,dir.z)));
        float f=(1.-exp(-max(d-60.,0.)*.0045))*mix(uHaze.z,uHaze.w,sk);
        gl_FragColor=vec4(mix(c,skyBase(normalize(vec3(dir.x,.02,dir.z)),sk),f),1.);}`,
    },
  });
  Object.assign(lake.material.uniforms, U, { uRip: { value: new THREE.Vector4() } });
  lake.rotation.x = -Math.PI / 2; lake.position.set(0, 0, -222); return lake;
}

/** 節気で装いを変える木。先細りの枝を再帰的に伸ばす */
export function treeGeometry(seed, limbs) {
  const r = rng(seed), parts = [], tips = [], curves = [], up = new THREE.Vector3(0, 1, 0);
  const tube = (pts, r0, r1, sides) => {
    const c = new THREE.CatmullRomCurve3(pts), n = Math.max(3, pts.length * (sides > 9 ? 9 : 3)), g = new THREE.TubeGeometry(c, n, 1, sides), p = g.attributes.position, q = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const k = (r0 + (r1 - r0) * Math.pow(i / n, 0.8)) * (1 + 0.05 * Math.sin(q.y * 5 + q.x * 4) + 0.03 * Math.sin(q.y * 13 + q.z * 9));
      for (let j = 0; j <= sides; j++) { const a = i * (sides + 1) + j; p.setXYZ(a, q.x + (p.getX(a) - q.x) * k, q.y + (p.getY(a) - q.y) * k, q.z + (p.getZ(a) - q.z) * k); } }
    g.computeVertexNormals(); parts.push(g); return c;
  };
  const grow = (p, d, len, rad, depth) => {
    const pts = [p.clone()], dir = d.clone(), q = p.clone(), seg = 4;
    for (let i = 0; i < seg; i++) { dir.x += (r() - 0.5) * 0.62; dir.y += (r() - 0.5) * 0.45 + 0.05; dir.z += (r() - 0.5) * 0.62; dir.normalize(); q.addScaledVector(dir, len / seg); pts.push(q.clone()); }
    const end = rad * (depth ? 0.3 : 0.18), c = tube(pts, rad, end, depth > 2 ? 9 : depth > 0 ? 6 : 4);
    if (depth < 2) tips.push(c);
    if (!depth) return;
    children(c, len, rad, end, depth);
  };
  const children = (c, len, rad, end, depth) => {
    const n = depth > 2 ? 8 : depth > 1 ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const u = 0.24 + 0.76 * ((i + r() * 0.6) / n), here = rad + (end - rad) * Math.pow(Math.min(1, u), 0.8), p = c.getPointAt(Math.min(1, u)), t = c.getTangentAt(Math.min(1, u));
      const side = new THREE.Vector3(r() - 0.5, r() * 0.35, r() - 0.5).cross(t).normalize().multiplyScalar(r() < 0.5 ? -1 : 1);
      grow(p, t.clone().multiplyScalar(0.75).add(side.multiplyScalar(0.75)).addScaledVector(up, 0.14).normalize(), len * (0.40 + r() * 0.24) * (1.1 - 0.35 * u), Math.max(0.0045, here * 0.62), depth - 1);
    }
  };
  for (const { pts, r0, r1, depth } of limbs) {
    const v = pts.map((p) => new THREE.Vector3(...p)), c = tube(v, r0, r1, 14);
    curves.push(c); if (depth) children(c, c.getLength() * 0.62, r0, r1, depth);
  }
  return { geo: merge(parts), tips, curves };
}

export function makeLand(A, B, { quality }) {
  const root = new THREE.Group(), V2 = THREE.Vector2, sn = (k) => ({ snow: snowOf(A.snow, k), snowB: snowOf(B.snow, k) });
  const add = (g, m, opt = {}) => { const o = new THREE.Mesh(g, m); o.castShadow = opt.cast ?? true; o.receiveShadow = true; (opt.to ?? root).add(o); return o; };

  // 岸:土と草、雪
  const soil = (T) => new THREE.Color(0x7a6a54).lerp(new THREE.Color(T.grass.color), Math.min(0.85, T.grass.h * 2.6)).multiplyScalar(0.92);
  add(terrain(130, 96, 260, 190, 0, -34, groundH), mat({ a: soil(A), b: soil(B), rough: 0.95, head: 'uniform vec2 uCov;', uniforms: { uCov: { value: new V2(1.16 - 1.16 * A.snow, 1.16 - 1.16 * B.snow) } },
    body: `float g=fbm(wp*vec3(1.6,1.,1.6));float bl=n3(wp*vec3(46.,8.,17.));col*=.55+.5*g+.35*bl;
      float cov=smoothstep(.0,.16,fbm(wp*vec3(.55,.3,.55)+3.)+.18*n3(wp*4.)-mix(uCov.x,uCov.y,wv));
      float wet=1.-smoothstep(.02,.22,wp.y+(n3(wp*3.)-.5)*.12);cov*=1.-wet*.9;
      col=mix(col,vec3(.84,.88,.95)*(.93+.10*n3(wp*9.)),cov);col=mix(col,col*.35+vec3(.012,.010,.010),wet*.75);
      float sp=step(.988,h13(floor(wp*64.)))*cov;totalEmissiveRadiance+=mix(uLA,uLB,wv)*sp*.45;` }), { cast: false });

  const hr = rng(3), hill = mat({ a: A.hill, b: B.hill, rough: 1, ...sn(0.70), body: 'col*=.62+.7*n3(wp*vec3(.12,.2,.12))*(.6+.8*n3(wp*vec3(.6,.9,.6)));' });
  add(ridgeGeometry(-330, 26, 3, 1, hr), hill, { cast: false }); add(ridgeGeometry(-410, 46, 6, 5, hr), hill, { cast: false });

  // 針葉樹
  const tr = rng(77), place = [];
  for (let i = 0; i < 90; i++) { const s = tr() < 0.5 ? -1 : 1, x = s * (17 + tr() * 40), z = -76 + tr() * 74, y = groundH(x, z); if (y > 0.35 && Math.hypot(x - HOUSE[0], z - HOUSE[1]) > 13) place.push([x, y - 0.1, z, 4.5 + tr() * 5]); }
  for (let i = 0; i < 6; i++) { const x = HOUSE[0] + 3 + i * 1.7, z = HOUSE[1] - 3 + tr() * 2; place.push([x, groundH(x, z) - 0.1, z, 6 + tr() * 4]); }
  for (let i = 0; i < 300; i++) { const s = tr() < 0.5 ? -1 : 1; place.push([s * (20 + Math.pow(tr(), 0.8) * 330), -0.2, -306 - tr() * 16, 7 + tr() * 10]); }
  const trees = new THREE.InstancedMesh(coniferGeometry(), mat({ a: 0x2f4d3c, ...sn(0.76), side: THREE.DoubleSide, body: 'col*=.6+.7*n3(wp*4.);',
    vertex: 'float jag=sin(position.x*61.+position.z*47.)*.018;transformed.y-=length(position.xz)*.22+jag;' }), place.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
  place.forEach(([x, y, z, s], i) => trees.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, tr() * 6), new THREE.Vector3(s * 1.15, s, s * 1.15))));
  trees.castShadow = trees.receiveShadow = true; trees.frustumCulled = false; root.add(trees);

  // 主役の木:一枝が湖の上へ張り出す
  const { geo, curves, tips } = treeGeometry(12, [
    { pts: [[-5.75, -0.5, -3.3], [-5.55, 0.3, -3.4], [-5.45, 1.2, -3.5], [-5.6, 2.3, -3.7], [-5.2, 3.55, -4.1]], r0: 0.56, r1: 0.2 },
    { pts: [[-5.2, 3.45, -4.1], [-5.5, 4.8, -4.6], [-5.0, 6.2, -5.2], [-5.4, 7.4, -5.6]], r0: 0.23, r1: 0.03, depth: 3 },
    { pts: [[-5.2, 3.4, -4.1], [-6.4, 4.2, -3.6], [-7.8, 5.2, -3.8], [-9.0, 5.8, -3.2]], r0: 0.2, r1: 0.03, depth: 3 },
    { pts: [[-5.3, 3.2, -4.0], [-4.1, 4.2, -4.8], [-2.8, 4.4, -5.9], [-1.7, 4.15, -6.7], [-0.7, 3.8, -7.1], [0.5, 3.75, -7.3]], r0: 0.19, r1: 0.012, depth: 3 },
  ]);
  add(geo, mat({ a: 0x57463c, rough: 0.9, ...sn(0.76), body: 'float k=n3(wp*vec3(22.,3.,22.))*.6+n3(wp*vec3(50.,9.,50.))*.4;col*=.40+1.05*k;col=mix(col,vec3(.42,.45,.40),.30*smoothstep(.55,.75,fbm(wp*3.)));' }));

  const flora = makeFlora(A, B, { quality, tips, groundH }); root.add(flora.root);

  // 茅葺の家
  const [hx, hz] = HOUSE, hy = groundH(hx, hz), house = new THREE.Group(); house.position.set(hx, hy - 0.05, hz); house.rotation.y = -0.38; root.add(house);
  add(merge([at(box(6.4, 2.1, 4.2), 0, 1.05, 0)]), mat({ a: 0xa89680, body: 'col*=.85+.3*n3(wp*3.);' }), { to: house });
  const shoji = (T) => new THREE.Color(0xf0e2c8).lerp(new THREE.Color(0xffa550), T.lamp ?? 0);
  const wd = [at(box(7.4, 0.16, 5.2), 0, 0.2, 0)]; for (let i = 0; i <= 6; i++) wd.push(at(box(0.16, 2.1, 0.16), -3.2 + i * 1.067, 1.05, 2.14)); wd.push(at(box(6.6, 0.16, 0.18), 0, 1.95, 2.14));
  add(merge(wd), mat({ a: 0x4e382a }), { to: house });
  add(merge([[-2.13, 1], [-1.07, 1], [1.07, 1]].map(([x]) => at(box(0.9, 1.35, 0.06), x, 1.12, 2.12))), mat({ a: shoji(A), b: shoji(B), glowA: 0.12 + 2.5 * (A.lamp ?? 0), glowB: 0.12 + 2.5 * (B.lamp ?? 0), body: 'vec2 k=abs(fract(vOP.xy*vec2(3.3,2.9))-.5);col*=1.-.65*step(.44,max(k.x,k.y));' }), { to: house, cast: false });
  const rp = [], rx = [], RN = 14; // 寄棟の厚い茅屋根
  for (let i = 0; i <= RN; i++) { const u = i / RN, y = 1.75 + 3.0 * u, w = 4.35 * (1 - u) + 1.7 * u - 0.35 * Math.sin(Math.PI * u), dd = 3.2 * (1 - u) + 0.14 * u - 0.32 * Math.sin(Math.PI * u);
    for (let j = 0; j <= 32; j++) { const a = (j / 32) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.2); rp.push(c * k * w, y + (i === 0 ? 0.0 : 0), s * k * dd); } }
  for (let i = 0; i < RN; i++) for (let j = 0; j < 32; j++) { const a = i * 33 + j, b = a + 33; rx.push(a, b, a + 1, b, b + 1, a + 1); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(rx); rg.computeVertexNormals();
  const ridge = [at(cyl(0.3, 0.3, 3.7, 12), 0, 4.72, 0, 0, 0, Math.PI / 2)]; for (let i = -2; i <= 2; i++) ridge.push(at(box(0.16, 0.5, 1.0), i * 0.75, 4.78, 0));
  add(merge([rg, ...ridge]), mat({ a: 0x8a7458, ...sn(1.6), side: THREE.DoubleSide, body: 'col*=.6+.5*n3(wp*vec3(3.,16.,3.))+.3*n3(wp*12.);' }), { to: house });
  const lamp = new THREE.PointLight(0xffa050, 0, 16, 1.7); lamp.position.set(hx - 1.4, hy + 1.2, hz + 4.2); root.add(lamp);

  // 小舟
  const hull = new THREE.PlaneGeometry(1, 1, 24, 10), hp = hull.attributes.position;
  for (let i = 0; i < hp.count; i++) { const u = hp.getX(i) * 2, v = hp.getY(i) * 2, w = 0.62 * Math.pow(1 - Math.abs(u) ** 2.6 * 0.92, 0.7); hp.setXYZ(i, u * 2.7, -0.30 + 0.62 * Math.abs(v) ** 3 + 0.34 * Math.abs(u) ** 2.4, v * w); }
  hull.computeVertexNormals();
  const boat = add(merge([hull, at(box(0.3, 0.05, 1.06), -0.6, 0.16, 0), at(box(0.3, 0.05, 1.06), 0.9, 0.16, 0)]), mat({ a: 0x7a5a40, ...sn(0.98), side: THREE.DoubleSide, body: 'col*=.7+.5*n3(wp*vec3(2.,14.,14.));' }));
  boat.position.set(-5.2, 0.12, -25); boat.rotation.y = 0.5;
  return { root, boat, bough: curves[3], tips, flora, set(r) {
    const k = ss(r, 34, 60); lamp.intensity = 9 * ((A.lamp ?? 0) * (1 - k) + (B.lamp ?? 0) * k);
  } };
}

/** 空気中の粒:光る氷・塵・雨・花びら・落ち葉・雪・蛍。波の縁では光の粒が舞う */
const KIND = { none: 0, glint: 1, dust: 2, rain: 3, petal: 4, leaf: 5, snow: 6, firefly: 7 };
export function makeMotes(count, A, B) {
  const r = rng(41), a = new Float32Array(count * 4); for (let i = 0; i < count * 4; i++) a[i] = r();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('ra', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const K = (T) => new THREE.Vector2(KIND[T.air?.kind ?? 'none'], T.air?.n ?? 0), C = (T) => new THREE.Color(T.air?.color ?? 0xffffff);
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uCam: { value: new THREE.Vector3() }, uKA: { value: K(A) }, uKB: { value: K(B) }, uCA: { value: C(A) }, uCB: { value: C(B) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 ra;uniform vec3 uCam,uCA,uCB;uniform vec2 uKA,uKB;varying vec2 vQ;varying vec4 vC;varying float vG,vE;${GLSL}
    vec3 pos(float k,vec3 B,vec3 c,float wind){
      vec3 v=k<1.5?vec3(.18,-.30-.2*ra.w,.1):k<2.5?vec3(.16,.05-.10*ra.w,.05):k<3.5?vec3(.5*wind,-10.5-2.*ra.w,0.):k<4.5?vec3(.75*wind,-.62-.35*ra.w,.22):k<5.5?vec3(.95*wind,-.85-.5*ra.w,.25):k<6.5?vec3(.35*wind,-.72-.5*ra.w,.12):vec3(.04,0.,.03);
      float sw=k<2.5?.3:k<3.5?0.:k<5.5?.55:k<6.5?.32:1.0;
      vec3 p=ra.xyz*B+v*uTime+vec3(sin(uTime*.8+ra.w*40.),k>6.5?.35*sin(uTime*.7+ra.z*50.):0.,cos(uTime*.6+ra.x*40.))*sw;
      p=mod(p-c+B*.5,B)-B*.5+c;if(k>6.5)p.y=.25+2.3*ra.y*ra.y+.35*sin(uTime*.7+ra.z*50.);return p;}
    void main(){vec3 B=vec3(26.,12.,26.),c=uCam+vec3(0.,1.5,0.);
      vec3 p=pos(uKA.x,B,c,uXA.w);float w=waveW(p);float k=uKA.x,n=uKA.y;vec3 tint=uCA;
      if(uR>.01){vec3 p2=pos(uKB.x,B,c,uXB.w);float w2=waveW(p2);if(w2>.5){p=p2;w=w2;k=uKB.x;n=uKB.y;tint=uCB;}else if(w>.5)n=0.;}
      float dl=waveD(p),e=uR<.05?0.:exp(-pow((dl-uR)/(.4+uR*.13),2.))*step(ra.w,.45)*smoothstep(3.,.6,p.y);
      float seed=fract(ra.w*7.3+ra.x*3.1),on=step(seed,n)*step(.5,k);vE=0.;
      if(on<.5&&e>.02){on=e;k=1.;vE=1.;}
      float tw=pow(.5+.5*sin(uTime*(3.+6.*ra.w)+ra.y*50.),10.);float d=distance(p,cameraPosition);
      vec3 li=ambient(vec3(0.,1.,0.),w)*1.5+mix(uLA,uLB,w)*.55;vec3 X,Y;vec3 q;
      vec3 camX=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),camY=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float al=1.;vec3 col;
      if(k<1.5){float sz=.011+.012*tw;X=camX*sz;Y=camY*sz;col=mix(vec3(1.,1.05,1.15),uEdge*1.1,vE)*(.35+3.6*tw);}
      else if(k<2.5){float sz=.010+.012*ra.y;X=camX*sz;Y=camY*sz;col=li*1.5;al=.55;}
      else if(k<3.5){X=camX*(.0030+d*.0006);Y=vec3(-.045,1.,0.)*(.16+.12*ra.x);col=li*1.1+.05;al=.30;}
      else if(k<5.5){float sz=k<4.5?.026+.014*ra.x:.045+.03*ra.x;float a1=uTime*(1.6+2.4*ra.y)+ra.x*40.,a2=ra.z*6.28+uTime*.7;
        vec3 ax=normalize(vec3(cos(a2),.35,sin(a2)));X=normalize(cross(ax,vec3(0.,1.,.01)))*sz;Y=(cos(a1)*normalize(cross(X,ax))+sin(a1)*ax)*sz;col=tint*(k<4.5?1.:(.6+.8*ra.y))*li*1.15;}
      else if(k<6.5){float sz=.012+.022*ra.y*ra.y+d*.0008;X=camX*sz;Y=camY*sz;col=li*1.5+.03;al=.92;}
      else{float bk=smoothstep(.15,.9,sin(uTime*(1.1+.5*ra.x)+ra.w*50.)*.5+.5);float sz=.075+.03*ra.x;X=camX*sz;Y=camY*sz;col=vec3(1.5,2.6,.42)*bk*1.6;al=bk;}
      q=p+X*position.x+Y*position.y;float ff=k>6.5?smoothstep(22.,14.,d)*step(-1.,p.y):(1.-smoothstep(9.,13.,d))*step(.02,p.y);
      vC=vec4(col,al*smoothstep(.35,1.3,d)*ff*step(.5,on+vE));if(vE>.5)vC.a*=e;
      vQ=position.xy;vG=k;gl_Position=on>.01?projectionMatrix*viewMatrix*vec4(q,1.):vec4(9.,9.,9.,1.);}`,
    fragmentShader: `varying vec2 vQ;varying vec4 vC;varying float vG,vE;void main(){float r=length(vQ),a;vec3 c=vC.rgb;
      if(vG<1.5){a=min(max(smoothstep(.30,.0,abs(vQ.x))*smoothstep(1.,.0,abs(vQ.y)),smoothstep(.30,.0,abs(vQ.y))*smoothstep(1.,.0,abs(vQ.x)))+smoothstep(.45,.0,r),1.);}
      else if(vG<2.5||(vG>5.5&&vG<6.5))a=smoothstep(1.,.25,r);
      else if(vG<3.5)a=smoothstep(1.,.2,abs(vQ.y))*smoothstep(1.,.3,abs(vQ.x));
      else if(vG<4.5){float w=.62*sqrt(max(0.,1.-pow(abs(vQ.y*.95+.12),2.2)));a=smoothstep(.02,.10,w-abs(vQ.x))*(1.-smoothstep(.0,.10,vQ.y-.78+.3*(1.-min(1.,abs(vQ.x)*6.))));c*=1.+.12*vQ.y;}
      else if(vG<5.5){float w=.52*sin(3.1416*pow(clamp(vQ.y*.5+.5,0.,1.),.8));a=smoothstep(.0,.08,w-abs(vQ.x))*step(abs(vQ.y),.98);c*=1.-.35*smoothstep(.07,.0,abs(vQ.x));}
      else{a=exp(-r*r*5.)*smoothstep(1.,.7,r)*.40+smoothstep(.20,.06,r);}
      a*=vC.a;if(a<.01)discard;gl_FragColor=vec4(c,a);}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

/** 煙・白い息(ふわっと広がる粒)。list: [x,y,z,大きさ,濃さ] を毎コマ渡す */
export function makePuffs(count) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  g.setAttribute('pa', A); g.setAttribute('pb', B); g.instanceCount = count;
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 pa;attribute float pb;varying vec2 vQ;varying float vA,vY;varying vec3 vC;varying float vS;${GLSL}
      void main(){vQ=position.xy;vA=pb;vS=pa.x*3.+pa.y*2.;vec3 q=pa.xyz+(vec4(position*pa.w,0.)*viewMatrix).xyz;float w=waveW(pa.xyz);vY=q.y;
      vC=ambient(vec3(0.,1.,0.),w)*2.+mix(uLA,uLB,w)*.35;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `varying vec2 vQ;varying float vA,vS,vY;varying vec3 vC;${GLSL}void main(){float r=length(vQ);float n=fbm(vec3(vQ*1.6,vS));float a=vA*smoothstep(1.,.1,r+(n-.5)*.9)*smoothstep(1.,.7,r)*smoothstep(-.02,.42,vY);if(a<.004)discard;gl_FragColor=vec4(vC,a);}` }));
  o.frustumCulled = false; o.renderOrder = 6;
  o.userData.set = (list) => { for (let i = 0; i < count; i++) { const v = list[i]; A.setXYZW(i, v?.[0] ?? 0, v?.[1] ?? -50, v?.[2] ?? 0, v?.[3] ?? 0); B.setX(i, v?.[4] ?? 0); } A.needsUpdate = B.needsUpdate = true; };
  return o;
}
