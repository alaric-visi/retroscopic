import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, spline, withColor } from './loft';
import { TAU, V3, rand } from './shared';

function makePalmGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const lean = rand(0.6, 1.6);
  const trunk = spline([[0, -0.3, 0], [lean * 0.25, 2.4, 0], [lean * 0.75, 4.6, 0], [lean * 1.4, 6.3, 0]]);
  parts.push(withColor(loft(trunk, t => ({ w: 0.2 - t * 0.08, hu: 0.2 - t * 0.08, hd: 0.2 - t * 0.08 }), { radial: 8, seg: 14, exp: 1, side: new V3(0, 0, 1) }), 0x3a2a22));
  const top = trunk.getPoint(1);
  for (let f = 0; f < 10; f++) {
    const az = f / 10 * TAU + rand(-.2, .2), len = rand(2.2, 3.2), droop = rand(1.4, 2.2);
    const pos: number[] = [], idx: number[] = [], NL = 10;
    for (let i = 0; i <= NL; i++) {
      const t = i / NL, r = t * len, y = Math.sin(t * 1.2) * 0.7 - t * t * droop;
      const cx = top.x + Math.cos(az) * r, cz = top.z + Math.sin(az) * r, cy = top.y + y;
      const w = Math.sin(t * Math.PI) * 0.42 + 0.02;
      const sx = -Math.sin(az) * w, sz = Math.cos(az) * w;
      pos.push(cx - sx, cy - 0.06 * t, cz - sz, cx, cy + 0.05, cz, cx + sx, cy - 0.06 * t, cz + sz);
      if (i < NL) { const b = i * 3; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals(); parts.push(withColor(g, f % 2 ? 0x1d3a1f : 0x26472a));
  }
  return mergeGeometries(parts);
}
interface SceneryItem {
  obj: THREE.Mesh;
  x: number;
  z: number;
  kind: 'palm' | 'rock' | 'wood';
  span: number;   // distance the item jumps forward once it scrolls out of view
  y?: number;     // palms sit on the dunes instead
}
export const scenery: SceneryItem[] = [];
export function makeScenery(root: THREE.Object3D) {
  const palmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const palmGeos = [makePalmGeo(), makePalmGeo(), makePalmGeo()];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(palmGeos[i % 3], palmMat);
    const x = rand(-30, -16), z = -150 + i * 13 + rand(-4, 4);
    m.scale.setScalar(rand(0.85, 1.3)); m.rotation.y = rand(0, TAU) ;
    root.add(m); scenery.push({ obj: m, x, z, kind: 'palm', span: 208 });
  }
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  { const p = rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.random() - .5) * 0.35; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rockGeo.computeVertexNormals(); }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5b4a44, roughness: 0.75, metalness: 0.05 });
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(rockGeo, rockMat);
    const s = Math.pow(Math.random(), 2.2) * 0.35 + 0.05;
    m.scale.set(s * rand(1, 1.8), s * rand(0.5, 0.9), s * rand(1, 1.6)); m.rotation.set(rand(0, 1), rand(0, TAU), rand(0, 1));
    m.castShadow = s > 0.15; m.receiveShadow = true;
    const x = Math.random() < 0.6 ? rand(-4.2, -2.2) : Math.random() < 0.5 ? rand(-34, -15) : rand(2.8, 9);
    root.add(m); scenery.push({ obj: m, x, z: rand(-110, 50), kind: 'rock', span: 160, y: -s * 0.25 });
  }
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a7462, roughness: 0.9 });
  for (let i = 0; i < 5; i++) {
    const g = loft(spline([[0, 0, -1], [0.1, 0.05, 0], [-0.05, 0, 1.1]]), t => ({ w: 0.09, hu: 0.09, hd: 0.09 }), { radial: 8, seg: 10, side: new V3(0, 1, 0) });
    const m = new THREE.Mesh(g, wood); m.castShadow = true; m.receiveShadow = true;
    m.rotation.y = rand(0, TAU); m.scale.setScalar(rand(0.7, 1.4));
    root.add(m); scenery.push({ obj: m, x: rand(-4.5, -3), z: rand(-110, 50), kind: 'wood', span: 160, y: 0.04 });
  }
}
interface Gull {
  g: THREE.Group;
  L: THREE.Group;
  R: THREE.Group;
  cx: number;
  cz: number;
  y: number;
  r: number;
  sp: number;
  ph: number;
  fl: number;
}
export const gulls: Gull[] = [];
export function makeGulls(root: THREE.Object3D) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x2b1d2c, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.1, 0.9, 0.05, -0.12, 0.9, 0.05, -0.12, 0, 0, 0.12, 1.3, -0.1, -0.05], 3));
  wingGeo.computeVertexNormals();
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat); body.scale.set(0.8, 0.7, 2.6); g.add(body);
    const L = new THREE.Group(), R = new THREE.Group();
    L.add(new THREE.Mesh(wingGeo, mat)); R.add(new THREE.Mesh(wingGeo, mat)); R.scale.x = -1;
    g.add(L, R); g.scale.setScalar(rand(0.9, 1.3));
    root.add(g);
    gulls.push({ g, L, R, cx: rand(-10, 40), cz: rand(-70, -20), y: rand(9, 18), r: rand(8, 22), sp: rand(0.12, 0.22) * (Math.random() < .5 ? -1 : 1), ph: rand(0, TAU), fl: rand(5, 7) });
  }
}
