import * as THREE from 'three';
import { TAU, V3, sstep } from './shared';

/* loft: sweep a superellipse cross-section along a curve in the YZ plane */
export const XAX = new V3(1, 0, 0);

export type Vec3Tuple = [x: number, y: number, z: number];

/** Cross-section at one point of a loft: half-width, height up/down, and offsets. */
export interface Section {
  w: number;
  hu: number;
  hd: number;
  ox?: number;
  oy?: number;
}
export type Profile = (t: number) => Section;
type Keyframe = [t: number, section: Section];

interface LoftOptions {
  radial?: number;
  seg?: number;
  exp?: number;
  side?: V3;
  mod?: (t: number, angle: number) => number;
}

export function loft(curve: THREE.Curve<V3>, prof: Profile, o: LoftOptions = {}) {
  const R = o.radial || 28, S = o.seg || 48, ex = o.exp ?? 0.85, side = o.side || XAX;
  const pos: number[] = [], idx: number[] = [], P = new V3(), T = new V3(), N = new V3();
  for (let i = 0; i <= S; i++) {
    const t = i / S; curve.getPointAt(t, P); curve.getTangentAt(t, T);
    N.crossVectors(T, side).normalize();
    const p = prof(t);
    for (let j = 0; j < R; j++) {
      const a = j / R * TAU, c = Math.cos(a), s = Math.sin(a);
      const k = o.mod ? o.mod(t, a) : 1;
      const xc = p.w * Math.sign(c) * Math.pow(Math.abs(c), ex) * k + (p.ox || 0);
      const yc = (s > 0 ? p.hu : p.hd) * Math.sign(s) * Math.pow(Math.abs(s), ex) * k + (p.oy || 0);
      pos.push(P.x + side.x * xc + N.x * yc, P.y + side.y * xc + N.y * yc, P.z + side.z * xc + N.z * yc);
    }
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
    const a = i * R + j, b = i * R + (j + 1) % R, c = (i + 1) * R + j, d = (i + 1) * R + (j + 1) % R;
    idx.push(a, b, c, b, d, c);
  }
  const capAt = (t: number) => { curve.getPointAt(t, P); curve.getTangentAt(t, T); N.crossVectors(T, side).normalize(); const p = prof(t); P.addScaledVector(side, p.ox || 0).addScaledVector(N, p.oy || 0); };
  capAt(0); P.addScaledVector(T, -0.004);
  const s0 = pos.length / 3; pos.push(P.x, P.y, P.z);
  for (let j = 0; j < R; j++) idx.push(s0, (j + 1) % R, j);
  capAt(1); P.addScaledVector(T, 0.004);
  const s1 = pos.length / 3; pos.push(P.x, P.y, P.z);
  const L = S * R;
  for (let j = 0; j < R; j++) idx.push(s1, L + j, L + (j + 1) % R);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function keys(K: Keyframe[]): Profile {                     // K = [[t,{w,hu,hd,oy}],...] → smooth interpolator
  return t => {
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [t0, a] = K[i], [t1, b] = K[i + 1];
    const f = sstep(0, 1, (t - t0) / (t1 - t0)), r = { ...a };
    for (const k of Object.keys(a) as (keyof Section)[]) r[k] = a[k]! + (b[k]! - a[k]!) * f;
    return r;
  };
}
export const line = (a: Vec3Tuple, b: Vec3Tuple) => new THREE.LineCurve3(new V3(...a), new V3(...b));
export const spline = (pts: Vec3Tuple[]) => new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'centripetal');
export function withColor(g: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
