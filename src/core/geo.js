import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import GLYPHS from './glyphs.json';

export const merge = (list) => mergeGeometries(list.map((g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k);
  return n;
}));

const _m = new THREE.Matrix4(), _e = new THREE.Euler();
/** 位置・回転を焼き込んだジオメトリを返す */
export function at(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  const c = g.clone();
  _m.makeRotationFromEuler(_e.set(rx, ry, rz));
  _m.scale(Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
  _m.setPosition(x, y, z);
  return c.applyMatrix4(_m);
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (r0, r1, h, n = 24) => new THREE.CylinderGeometry(r0, r1, h, n);

/** 2 点を結ぶ円柱 */
export function rod(p, q, r, n = 10) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a);
  const g = cyl(r, r, d.length(), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(...a.add(b).multiplyScalar(0.5));
}

export function glyphShapes(ch) {
  const g = GLYPHS[ch], path = new THREE.ShapePath();
  if (!g) throw new Error(`glyphs.json に無い文字です: ${ch}(npm run glyphs -- "${ch}")`);
  for (const [c, ...v] of g.p) {
    if (c === 'M') path.moveTo(...v);
    else if (c === 'L') path.lineTo(...v);
    else if (c === 'Q') path.quadraticCurveTo(...v);
    else if (c === 'C') path.bezierCurveTo(...v);
  }
  return path.toShapes();
}
/** 文字の押し出し。左右中央・下端 0 に揃える。height=字面の高さ */
export function glyphSolid(ch, height, depth, bevel = 0.02) {
  const g = new THREE.ExtrudeGeometry(glyphShapes(ch), {
    depth: depth / height, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 3, curveSegments: 14,
  });
  g.computeBoundingBox();
  const b = g.boundingBox, s = height / (b.max.y - b.min.y);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  return g.scale(s, s, height);
}
export function glyphFlat(ch) {
  const g = new THREE.ShapeGeometry(glyphShapes(ch), 14);
  return g.translate(-GLYPHS[ch].w / 2, -0.39, 0);
}

/** 高さ関数から地形をつくる */
export function terrain(w, d, nx, nz, cx, cz, h) {
  const g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
}
