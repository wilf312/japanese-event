// 湖畔の里:空・富士・湖・岸・主役の木・枯れ草・茅葺の家
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { U, GLSL, mat } from './world.js';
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
    vec3 full(vec3 d,vec3 P[12],vec4 M){vec3 c=skyP(d,P);
      if(M.x>0.)c+=vec3(.75,.85,1.)*stars(d)*smoothstep(.05,.40,d.y)*M.x*1.4;
      float az=atan(d.x,-d.z);float cl=fbm(vec3(az*3.+uTime*.006,d.y*24.,1.7));
      cl=smoothstep(.50,.80,cl)*smoothstep(.02,.11,d.y)*(1.-smoothstep(.30,.65,d.y));float s=max(dot(d,P[11]),0.);
      c=mix(c,mix(P[6],P[7],pow(s,3.)),cl*M.z);
      return c+vec3(11.,9.,6.6)*smoothstep(.99955,.99968,dot(d,P[11]))*M.y;}
    void main(){vec3 d=normalize(vD);float w=skyMix(d);
      vec3 c=w<=0.?full(d,uPA,uMA):w>=1.?full(d,uPB,uMB):mix(full(d,uPA,uMA),full(d,uPB,uMB),w);
      gl_FragColor=vec4(c+vec3(.20,.32,.46)*w*(1.-w)*1.2,1.);}`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

export function makeFuji() {
  const o = new THREE.Mesh(fujiGeometry(), mat({ a: 0x232a48, b: 0x51698f, rough: 1,
    body: `float hh=vOP.y/${FUJI.h.toFixed(1)};float an=atan(vOP.x,vOP.z);
      float st=n3(vec3(an*26.,hh*5.,0.))*.6+n3(vec3(an*70.,hh*9.,4.))*.4;
      float sn=smoothstep(mix(.46,.34,wv),mix(.66,.56,wv),hh+(st-.5)*.44);
      col=mix(col*(.75+.5*st),mix(vec3(.50,.56,.78),vec3(.94,.95,.98),wv),sn);
      float rim=pow(1.-abs(dot(wn,normalize(cameraPosition-wp))),3.);
      totalEmissiveRadiance+=vec3(.70,.24,.09)*rim*(1.-wv)*smoothstep(.2,.9,hh)*.5;` }));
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
        float rim=uR<=0.?0.:exp(-pow((rr-uR*.985)/(.035+uR*.035),2.))*abs(uIce.x-uIce.y);
        // 水面
        vec2 e=vec2(.06+d*.002,0.);float h0=hgt(p,far);vec2 gr=vec2(hgt(p+e.xy,far)-h0,hgt(p+e.yx,far)-h0)/e.x;
        vec2 rq=p-uRip.xy;float rd=length(rq);gr+=rq/max(rd,1e-3)*sin(rd*16.-uRip.z*20.)*exp(-abs(rd-uRip.z*1.3)*2.2)*uRip.w*.5;
        vec3 n=normalize(vec3(-gr.x,1.,-gr.y));
        vec2 base=vUv.xy/vUv.w,uv=base+vec2(gr.x*.10,gr.y*.16)*(.35+.65*far);
        float cosv=max(dot(n,-dir),0.),fr=.24+.76*pow(1.-cosv,4.);
        vec3 refl=tap(uv)*.5+tap(uv+vec2(0.,.005))*.25+tap(uv-vec2(0.,.005))*.25;
        vec3 water=mix(mix(vec3(.006,.016,.040),vec3(.015,.060,.100),wv),refl*vec3(.86,.94,1.),fr);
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
          vec3 white=amb*1.9+vec3(.95,.78,.60)*.55*wv;
          vec3 body=deep+white*(clamp(c0+c1,0.,1.)*.62+c2*.6+c3*.6+min(bub,.7)*.75);
          float w2=.010+.020*n3(vec3(p*.6,1.));
          vec3 ri=(tap(base+vec2(0.,w2))+tap(base-vec2(0.,w2))+tap(base+vec2(w2*.7,0.))+tap(base-vec2(w2*.7,0.))+tap(base)*2.)/6.;
          float fi=.07+.66*pow(1.-max(-dir.y,0.),4.2);
          vec3 I=mix(body,ri,fi);
          // 風で吹き寄せられた粉雪と霜
          float du=smoothstep(.52,.74,fbm(vec3(p*vec2(.16,.42),5.))+.10*n3(vec3(p*5.,1.)));
          vec2 sg=p*46.;float sp=step(.975,h13(vec3(floor(sg),2.)))*smoothstep(.42,.1,length(fract(sg)-.5))*smoothstep(14.,3.,d);
          I=mix(I,white*.62,du*.62);I+=vec3(1.1,1.05,1.)*sp*.7*wv;
          float feather=smoothstep(.45,.9,nd)*exp(-max(uR-r,0.)*.55);
          I+=white*feather*.35;
          c=mix(water,I,ice);
        }
        c+=vec3(.62,.95,1.30)*rim*(.35+1.1*nd)*mix(.7,1.5,smoothstep(.2,8.,uR));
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
    if (!depth) { tips.push(q.clone()); return; }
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

export function makeLand({ snowA, snowB }) {
  const root = new THREE.Group();
  const add = (g, m, opt = {}) => { const o = new THREE.Mesh(g, m); o.castShadow = opt.cast ?? true; o.receiveShadow = true; (opt.to ?? root).add(o); return o; };

  // 岸:枯れ草の地面と、まだら雪 → 一面の霜と雪
  add(terrain(130, 96, 260, 190, 0, -34, groundH), mat({ a: 0x57452e, b: 0x8d8372, rough: 0.95,
    body: `float g=fbm(wp*vec3(1.6,1.,1.6));float bl=n3(wp*vec3(46.,8.,17.));col*=.62+.5*g+.35*bl;
      float cov=smoothstep(.0,.16,fbm(wp*vec3(.55,.3,.55)+3.)+.18*n3(wp*4.)-mix(${(1 - snowA).toFixed(2)},${(1 - snowB).toFixed(2)},wv));
      float wet=1.-smoothstep(.02,.22,wp.y+(n3(wp*3.)-.5)*.12);cov*=1.-wet*.9;
      col=mix(col,vec3(.84,.88,.95)*(.93+.10*n3(wp*9.)),cov);col=mix(col,vec3(.05,.045,.045),wet*.8*(1.-wv*.6));
      float sp=step(.988,h13(floor(wp*64.)))*cov;totalEmissiveRadiance+=mix(vec3(.05,.07,.13),vec3(.85,.80,.75),wv)*sp*.6;` }), { cast: false });

  const hr = rng(3), hill = mat({ a: 0x1d2440, b: 0x55657a, rough: 1, snow: 0.05, snowB: 0.62, body: 'col*=.7+.6*n3(wp*vec3(.12,.2,.12));' });
  add(ridgeGeometry(-330, 26, 3, 1, hr), hill, { cast: false }); add(ridgeGeometry(-410, 46, 6, 5, hr), hill, { cast: false });

  // 針葉樹
  const tr = rng(77), place = [];
  for (let i = 0; i < 90; i++) { const s = tr() < 0.5 ? -1 : 1, x = s * (17 + tr() * 40), z = -76 + tr() * 74, y = groundH(x, z); if (y > 0.35 && Math.hypot(x - HOUSE[0], z - HOUSE[1]) > 13) place.push([x, y - 0.1, z, 4.5 + tr() * 5]); }
  for (let i = 0; i < 6; i++) { const x = HOUSE[0] + 3 + i * 1.7, z = HOUSE[1] - 3 + tr() * 2; place.push([x, groundH(x, z) - 0.1, z, 6 + tr() * 4]); }
  for (let i = 0; i < 300; i++) { const s = tr() < 0.5 ? -1 : 1; place.push([s * (20 + Math.pow(tr(), 0.8) * 330), -0.2, -306 - tr() * 16, 7 + tr() * 10]); }
  const trees = new THREE.InstancedMesh(coniferGeometry(), mat({ a: 0x161f2c, b: 0x2c4a40, snow: 0.30, snowB: 0.66, side: THREE.DoubleSide, body: 'col*=.6+.7*n3(wp*4.);',
    vertex: 'float jag=sin(position.x*61.+position.z*47.)*.018;transformed.y-=length(position.xz)*.22+jag;' }), place.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
  place.forEach(([x, y, z, s], i) => trees.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, tr() * 6), new THREE.Vector3(s * 1.15, s, s * 1.15))));
  trees.castShadow = trees.receiveShadow = true; trees.frustumCulled = false; root.add(trees);

  // 主役の木:一枝が湖の上へ張り出す
  const { geo, curves } = treeGeometry(12, [
    { pts: [[-5.75, -0.5, -3.3], [-5.55, 0.3, -3.4], [-5.45, 1.2, -3.5], [-5.6, 2.3, -3.7], [-5.2, 3.55, -4.1]], r0: 0.56, r1: 0.2 },
    { pts: [[-5.2, 3.45, -4.1], [-5.5, 4.8, -4.6], [-5.0, 6.2, -5.2], [-5.4, 7.4, -5.6]], r0: 0.23, r1: 0.03, depth: 3 },
    { pts: [[-5.2, 3.4, -4.1], [-6.4, 4.2, -3.6], [-7.8, 5.2, -3.8], [-9.0, 5.8, -3.2]], r0: 0.2, r1: 0.03, depth: 3 },
    { pts: [[-5.3, 3.2, -4.0], [-4.1, 4.2, -4.8], [-2.8, 4.4, -5.9], [-1.7, 4.15, -6.7], [-0.7, 3.8, -7.1], [0.5, 3.75, -7.3]], r0: 0.19, r1: 0.012, depth: 3 },
  ]);
  add(geo, mat({ a: 0x2b2220, b: 0x57463c, rough: 0.9, snow: 0.25, snowB: 0.66, body: 'float k=n3(wp*vec3(22.,3.,22.))*.6+n3(wp*vec3(50.,9.,50.))*.4;col*=.40+1.05*k;col=mix(col,vec3(.42,.45,.40),.30*smoothstep(.55,.75,fbm(wp*3.))*wv);' }));

  // 枯れ草とすすき
  const gr = rng(5), blade = new THREE.PlaneGeometry(0.022, 1, 1, 5).translate(0, 0.5, 0), bp = blade.attributes.position;
  for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - 0.8 * y)); bp.setZ(i, 0.35 * y * y); }
  blade.computeVertexNormals();
  const wind = 'float ph=instanceMatrix[3].x*.9+instanceMatrix[3].z*.7;transformed.x+=(sin(uTime*1.5+ph)*.06+sin(uTime*3.7+ph*2.)*.02)*position.y*position.y;';
  const frost = 'float t=clamp(vOP.y,0.,1.);col*=.55+.6*t;col=mix(col,vec3(.90,.94,1.),wv*(.08+.34*n3(wp*7.)));';
  const straw = mat({ a: 0x9a7a48, b: 0xb88f54, side: THREE.DoubleSide, vertex: wind, body: frost });
  const spots = [];
  const tuft = (cx, cz, n, sp, h) => { for (let i = 0; i < n; i++) { const a = gr() * 6.28, q = Math.sqrt(gr()) * sp, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q * 0.6, y = groundH(x, z); if (y > -0.25) spots.push([x, y - 0.03, z, h * (0.55 + 0.6 * gr()), gr() * 6.28, (gr() - 0.5) * 0.5]); } };
  [[-3.6, -5.6, 90, 0.9, 0.95], [-6.6, -5.9, 90, 1.2, 1.1], [4.9, -3.9, 130, 1.1, 1.05], [6.8, -4.6, 120, 1.3, 1.25], [1.6, -2.9, 26, 0.6, 0.38], [-1.6, -2.6, 26, 0.7, 0.36], [3.3, 0.7, 30, 0.8, 0.34], [-2.8, 1.3, 36, 0.9, 0.36], [9.5, -6, 90, 1.6, 1.3], [16, -39.5, 60, 4, 1.2]].forEach((a) => tuft(...a));
  const inst = (g, m, list, f) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((v, i) => o.setMatrixAt(i, f(v))); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; };
  inst(blade, straw, spots, ([x, y, z, h, ry, t]) => M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(0, ry, t)), new THREE.Vector3(1, h, h)));
  const plume = []; // 穂
  for (let i = 0; i < 44; i++) { // 片側へなびく細い穂
    const u = i / 44, y0 = 0.84 + 0.24 * u, a = i * 2.4, l = 0.24 - 0.10 * u, ox = 0.05 * u * u, sx = 0.55 * Math.cos(a) + 0.5, sz = 0.55 * Math.sin(a);
    const q = [[ox, y0, 0], [ox + sx * l * 0.30, y0 + l * 0.42, sz * l * 0.3], [ox + sx * l * 0.68, y0 + l * 0.52, sz * l * 0.62], [ox + sx * l * 1.05, y0 + l * 0.30, sz * l * 0.9]];
    for (let k = 0; k < 3; k++) plume.push(rod(q[k], q[k + 1], 0.0052 - k * 0.0012, 3));
  }
  plume.push(rod([0, 0, 0], [0, 0.88, 0], 0.007, 4), rod([0, 0.86, 0], [0.05, 1.17, 0.1], 0.006, 4));
  const pl = []; [[5.4, -4.2, 13], [7.2, -4.9, 12], [-6.8, -5.7, 9], [-3.9, -5.7, 6], [9.8, -5.8, 12]].forEach(([cx, cz, n]) => { for (let i = 0; i < n; i++) { const x = cx + (gr() - 0.5) * 1.9, z = cz + (gr() - 0.5) * 0.9; pl.push([x, groundH(x, z) - 0.03, z, 1.25 + gr() * 0.55, gr() * 0.9 - 0.3, (gr() - 0.5) * 0.22]); } });
  inst(merge(plume), mat({ a: 0xb09a78, b: 0xdcc6a2, side: THREE.DoubleSide, vertex: wind, body: frost }), pl, ([x, y, z, h, ry, t]) => M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(0, ry, t)), new THREE.Vector3(h, h, h)));

  // 茅葺の家
  const [hx, hz] = HOUSE, hy = groundH(hx, hz), house = new THREE.Group(); house.position.set(hx, hy - 0.05, hz); house.rotation.y = -0.38; root.add(house);
  add(merge([at(box(6.4, 2.1, 4.2), 0, 1.05, 0)]), mat({ a: 0x4a3f38, b: 0xa89680, body: 'col*=.85+.3*n3(wp*3.);' }), { to: house });
  const wd = [at(box(7.4, 0.16, 5.2), 0, 0.2, 0)]; for (let i = 0; i <= 6; i++) wd.push(at(box(0.16, 2.1, 0.16), -3.2 + i * 1.067, 1.05, 2.14)); wd.push(at(box(6.6, 0.16, 0.18), 0, 1.95, 2.14));
  add(merge(wd), mat({ a: 0x241a16, b: 0x4e382a }), { to: house });
  add(merge([[-2.13, 1], [-1.07, 1], [1.07, 1]].map(([x]) => at(box(0.9, 1.35, 0.06), x, 1.12, 2.12))), mat({ a: 0xffa550, b: 0xf0e2c8, glowA: 2.6, glowB: 0.12, body: 'vec2 k=abs(fract(vOP.xy*vec2(3.3,2.9))-.5);col*=1.-.65*step(.44,max(k.x,k.y));' }), { to: house, cast: false });
  const rp = [], rx = [], RN = 14; // 寄棟の厚い茅屋根
  for (let i = 0; i <= RN; i++) { const u = i / RN, y = 1.75 + 3.0 * u, w = 4.35 * (1 - u) + 1.7 * u - 0.35 * Math.sin(Math.PI * u), dd = 3.2 * (1 - u) + 0.14 * u - 0.32 * Math.sin(Math.PI * u);
    for (let j = 0; j <= 32; j++) { const a = (j / 32) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.2); rp.push(c * k * w, y + (i === 0 ? 0.0 : 0), s * k * dd); } }
  for (let i = 0; i < RN; i++) for (let j = 0; j < 32; j++) { const a = i * 33 + j, b = a + 33; rx.push(a, b, a + 1, b, b + 1, a + 1); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(rx); rg.computeVertexNormals();
  const ridge = [at(cyl(0.3, 0.3, 3.7, 12), 0, 4.72, 0, 0, 0, Math.PI / 2)]; for (let i = -2; i <= 2; i++) ridge.push(at(box(0.16, 0.5, 1.0), i * 0.75, 4.78, 0));
  add(merge([rg, ...ridge]), mat({ a: 0x4b3d30, b: 0x8a7458, snow: 0.75, snowB: 1.35, side: THREE.DoubleSide, body: 'col*=.6+.5*n3(wp*vec3(3.,16.,3.))+.3*n3(wp*12.);' }), { to: house });
  const lamp = new THREE.PointLight(0xffa050, 9, 16, 1.7); lamp.position.set(hx - 1.4, hy + 1.2, hz + 4.2); root.add(lamp);

  // 小舟
  const hull = new THREE.PlaneGeometry(1, 1, 24, 10), hp = hull.attributes.position;
  for (let i = 0; i < hp.count; i++) { const u = hp.getX(i) * 2, v = hp.getY(i) * 2, w = 0.62 * Math.pow(1 - Math.abs(u) ** 2.6 * 0.92, 0.7); hp.setXYZ(i, u * 2.7, -0.30 + 0.62 * Math.abs(v) ** 3 + 0.34 * Math.abs(u) ** 2.4, v * w); }
  hull.computeVertexNormals();
  const boat = add(merge([hull, at(box(0.3, 0.05, 1.06), -0.6, 0.16, 0), at(box(0.3, 0.05, 1.06), 0.9, 0.16, 0)]), mat({ a: 0x3a2a20, b: 0x7a5a40, snow: 0.25, snowB: 0.85, side: THREE.DoubleSide, body: 'col*=.7+.5*n3(wp*vec3(2.,14.,14.));' }));
  boat.position.set(-5.2, 0.12, -25); boat.rotation.y = 0.5;
  return { root, boat, bough: curves[3] };
}

/** 空気中の粒:前の景色では小雪、後の景色では光る氷の粒。波の縁では結晶が舞う */
export function makeMotes(count) {
  const r = rng(41), a = new Float32Array(count * 4); for (let i = 0; i < count * 4; i++) a[i] = r();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('ra', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uCam: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 ra;uniform vec3 uCam;uniform vec2 uMote;varying vec2 vQ;varying vec4 vC;varying float vG;${GLSL}
    void main(){vec3 B=vec3(26.,12.,26.);
      vec3 p=ra.xyz*B+vec3(.25,-.42-.35*ra.w,.1)*uTime+vec3(sin(uTime*.8+ra.w*40.),0.,cos(uTime*.6+ra.x*40.))*.3;
      vec3 c=uCam+vec3(0.,1.5,0.);p=mod(p-c+B*.5,B)-B*.5+c;
      float w=waveW(p),dl=waveD(p),e=uR<.05?0.:exp(-pow((dl-uR)/(.5+uR*.16),2.));
      p.y+=e*.5;float seed=fract(ra.w*7.3+ra.x*3.1);
      float on=max(max(step(seed,uMote.x)*(1.-w),step(seed,uMote.y)*w),e*step(seed,.8)*smoothstep(3.,.6,p.y));
      float tw=pow(.5+.5*sin(uTime*(3.+6.*ra.w)+ra.y*50.),10.);
      float d=distance(p,cameraPosition),sz=mix(.016+.014*ra.w,.011+.012*tw,max(w,e))*on;
      vec3 q=p+(vec4(position*sz,0.)*viewMatrix).xyz;
      vC=vec4(mix(vec3(.45,.55,.80),vec3(1.,1.05,1.15)*(.35+3.6*tw),max(w,e)),smoothstep(.4,1.6,d)*(1.-smoothstep(9.,13.,d))*step(.02,p.y)*on);
      vQ=position.xy;vG=max(w,e);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `varying vec2 vQ;varying vec4 vC;varying float vG;void main(){float r=length(vQ);float s=smoothstep(1.,.2,r);
      float st=max(smoothstep(.30,.0,abs(vQ.x))*smoothstep(1.,.0,abs(vQ.y)),smoothstep(.30,.0,abs(vQ.y))*smoothstep(1.,.0,abs(vQ.x)))+smoothstep(.45,.0,r);
      float a=vC.a*mix(s*.8,min(st,1.),vG);if(a<.01)discard;gl_FragColor=vec4(vC.rgb,a);}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

/** 煙・白い息(ふわっと広がる粒)。list: [x,y,z,大きさ,濃さ] を毎コマ渡す */
export function makePuffs(count) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  g.setAttribute('pa', A); g.setAttribute('pb', B); g.instanceCount = count;
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 pa;attribute float pb;varying vec2 vQ;varying float vA;varying vec3 vC;varying float vS;${GLSL}
      void main(){vQ=position.xy;vA=pb;vS=pa.x*3.+pa.y*2.;vec3 q=pa.xyz+(vec4(position*pa.w,0.)*viewMatrix).xyz;float w=waveW(pa.xyz);
      vC=ambient(vec3(0.,1.,0.),w)*2.+vec3(.8,.7,.6)*w*.5;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `varying vec2 vQ;varying float vA,vS;varying vec3 vC;${GLSL}void main(){float r=length(vQ);float n=fbm(vec3(vQ*1.6,vS));float a=vA*smoothstep(1.,.1,r+(n-.5)*.9);if(a<.004)discard;gl_FragColor=vec4(vC,a);}` }));
  o.frustumCulled = false; o.renderOrder = 6;
  o.userData.set = (list) => { for (let i = 0; i < count; i++) { const v = list[i]; A.setXYZW(i, v?.[0] ?? 0, v?.[1] ?? -50, v?.[2] ?? 0, v?.[3] ?? 0); B.setX(i, v?.[4] ?? 0); } A.needsUpdate = B.needsUpdate = true; };
  return o;
}
