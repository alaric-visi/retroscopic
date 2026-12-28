import * as THREE from 'three';
import { XAX, keys, line, loft, spline, type Profile, type Vec3Tuple } from './loft';
import { TAU, V3, rand } from './shared';

/* ------------------------------------------------------------------ the unicorn */
const coat = new THREE.MeshPhysicalMaterial({
  color: 0xf5f0fb, roughness: 0.42, metalness: 0.0,
  sheen: 1.0, sheenColor: new THREE.Color(0xffbff0), sheenRoughness: 0.45,
  iridescence: 0.6, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 620],
  clearcoat: 0.3, clearcoatRoughness: 0.35
});
const hoofMat = new THREE.MeshPhysicalMaterial({ color: 0xe8c27a, metalness: 0.85, roughness: 0.22, clearcoat: 0.6 });
const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x120a1c, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x6b5a6e, roughness: 0.5 });
const hornMat = new THREE.MeshPhysicalMaterial({
  color: 0xfff1d6, emissive: 0xffd9a8, emissiveIntensity: 0.9, roughness: 0.18, metalness: 0.35,
  iridescence: 1.0, iridescenceIOR: 1.5, clearcoat: 1
});

interface LegShape {
  root: Vec3Tuple;
  L1: number;
  L2: number;
  past: number;
  hoof: number;
  hind: boolean;
  lift: number;
  flex: number;
}
interface LegConfig extends LegShape {
  delay: number;
  name: string;
}
interface Leg extends LegConfig {
  side: number;
  rootG: THREE.Group;
  upper: THREE.Group;
  knee: THREE.Group;
  fet: THREE.Group;
  hoofG: THREE.Group;
  sole: THREE.Object3D;
  prevU: number;
  rootZ: number;
}
interface Collider {
  obj: THREE.Object3D;
  local: V3;
  r: number;
}

export const legs: Leg[] = [];
export let unicorn: THREE.Group, body: THREE.Group, neckPivot: THREE.Group, head: THREE.Group, tailDock: THREE.Group;
export let hornTip: THREE.Object3D;
let neckCurve: THREE.CatmullRomCurve3, neckProf: Profile;
const colliders: Collider[] = [];

function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; }
function ellipsoid(parent: THREE.Object3D, p: Vec3Tuple, s: Vec3Tuple, rot: Vec3Tuple = [0, 0, 0], m: THREE.Material = coat) {
  const o = mesh(new THREE.SphereGeometry(1, 28, 20), m, parent);
  o.position.set(...p); o.scale.set(...s); o.rotation.set(...rot); return o;
}

function buildLeg(side: number, cfg: LegConfig) {
  const rootG = new THREE.Group(); rootG.position.set(side * cfg.root[0], cfg.root[1], cfg.root[2]); body.add(rootG);
  const upper = new THREE.Group(); rootG.add(upper);
  mesh(loft(line([0, 0.08, 0], [0, -cfg.L1, 0]), keys(cfg.hind
    ? [[0, { w: .13, hu: .15, hd: .17 }], [.45, { w: .10, hu: .10, hd: .12 }], [1, { w: .062, hu: .06, hd: .085 }]]
    : [[0, { w: .12, hu: .13, hd: .12 }], [.5, { w: .085, hu: .09, hd: .085 }], [1, { w: .06, hu: .065, hd: .06 }]]), { radial: 20, seg: 16 }), coat, upper);
  const knee = new THREE.Group(); knee.position.y = -cfg.L1; upper.add(knee);
  ellipsoid(knee, [0, 0, cfg.hind ? -0.03 : 0.01], cfg.hind ? [.065, .085, .09] : [.07, .08, .075]);
  mesh(loft(line([0, 0, 0], [0, -cfg.L2, 0]), keys([[0, { w: .058, hu: .055, hd: .07 }], [.5, { w: .048, hu: .05, hd: .055 }], [1, { w: .06, hu: .06, hd: .07 }]]), { radial: 16, seg: 12 }), coat, knee);
  const fet = new THREE.Group(); fet.position.y = -cfg.L2; knee.add(fet);
  ellipsoid(fet, [0, 0, -0.01], [.066, .07, .075]);
  mesh(loft(line([0, 0, 0], [0, -cfg.past, 0]), keys([[0, { w: .058, hu: .06, hd: .065 }], [1, { w: .062, hu: .065, hd: .062 }]]), { radial: 16, seg: 6 }), coat, fet);
  const hoof = new THREE.Group(); hoof.position.y = -cfg.past; hoof.rotation.x = 0.55; fet.add(hoof);
  mesh(loft(line([0, 0.01, 0], [0, -cfg.hoof, 0]), keys([[0, { w: .07, hu: .072, hd: .066 }], [1, { w: .09, hu: .1, hd: .08 }]]), { radial: 18, seg: 4, exp: 0.9 }), hoofMat, hoof).position.z = 0.012;
  const sole = new THREE.Object3D(); sole.position.set(0, -cfg.hoof, 0.02); hoof.add(sole);
  legs.push({ ...cfg, side, rootG, upper, knee, fet, hoofG: hoof, sole, prevU: 0, rootZ: cfg.root[2] });
}

export function buildUnicorn(scene: THREE.Scene) {
  unicorn = new THREE.Group(); scene.add(unicorn);
  body = new THREE.Group(); unicorn.add(body);

  // torso
  const torso = keys([
    [0.00, { w: .04, hu: .04, hd: .04, oy: 1.62 }],
    [0.04, { w: .27, hu: .30, hd: .30, oy: 1.60 }],
    [0.14, { w: .41, hu: .40, hd: .41, oy: 1.58 }],
    [0.30, { w: .43, hu: .35, hd: .43, oy: 1.58 }],
    [0.50, { w: .45, hu: .36, hd: .47, oy: 1.55 }],
    [0.70, { w: .43, hu: .40, hd: .45, oy: 1.58 }],
    [0.84, { w: .35, hu: .47, hd: .42, oy: 1.64 }],
    [0.95, { w: .26, hu: .38, hd: .38, oy: 1.62 }],
    [1.00, { w: .05, hu: .05, hd: .05, oy: 1.60 }]]);
  mesh(loft(line([0, 0, -1.34], [0, 0, 1.28]), torso, { radial: 40, seg: 64, exp: 0.8 }), coat, body);
  // muscle masses
  [-1, 1].forEach(s => {
    ellipsoid(body, [s * 0.17, 1.46, 0.84], [.2, .34, .26], [0.3, 0, s * -0.06]);        // shoulder
    ellipsoid(body, [s * 0.18, 1.5, -0.86], [.22, .4, .36], [-0.15, 0, s * -0.04]);      // haunch
  });

  // neck (in a pivot so it can nod)
  neckPivot = new THREE.Group(); neckPivot.position.set(0, 1.78, 0.86); body.add(neckPivot);
  neckCurve = spline([[0, -0.12, -0.16], [0, 0.26, 0.24], [0, 0.6, 0.6], [0, 0.84, 0.86]]);
  neckProf = keys([[0, { w: .32, hu: .36, hd: .44 }], [.35, { w: .25, hu: .24, hd: .32 }], [.75, { w: .18, hu: .16, hd: .21 }], [1, { w: .15, hu: .14, hd: .17 }]]);
  mesh(loft(neckCurve, neckProf, { radial: 32, seg: 40, exp: 0.85 }), coat, neckPivot);
  [0.2, 0.45, 0.7, 0.95].forEach(t => { const p = neckCurve.getPointAt(t), pr = neckProf(t); colliders.push({ obj: neckPivot, local: p, r: Math.max(pr.w, pr.hu) * 1.08 }); });
  colliders.push({ obj: body, local: new V3(0, 1.62, 0.78), r: 0.47 }, { obj: body, local: new V3(0, 1.58, -0.95), r: 0.44 }, { obj: body, local: new V3(0, 1.56, -0.1), r: 0.46 });

  // head
  head = new THREE.Group(); head.position.copy(neckCurve.getPointAt(1)).add(new V3(0, 0.02, 0.02)); head.rotation.x = 1.05; neckPivot.add(head);
  mesh(loft(spline([[0, 0, -0.1], [0, -0.01, 0.2], [0, -0.03, 0.45], [0, -0.05, 0.66]]), keys([
    [0, { w: .05, hu: .05, hd: .05 }], [.08, { w: .15, hu: .15, hd: .19 }], [.25, { w: .165, hu: .16, hd: .25 }],
    [.5, { w: .135, hu: .12, hd: .15 }], [.78, { w: .10, hu: .095, hd: .105 }], [.92, { w: .115, hu: .1, hd: .115 }], [1, { w: .03, hu: .03, hd: .03 }]]),
    { radial: 32, seg: 40, exp: 0.82 }), coat, head);
  [-1, 1].forEach(s => {
    const eye = mesh(new THREE.SphereGeometry(0.046, 20, 14), eyeMat, head); eye.position.set(s * 0.138, 0.055, 0.17); eye.scale.set(0.8, 1, 1.15);
    const lid = ellipsoid(head, [s * 0.132, 0.085, 0.17], [.04, .02, .06]); lid.rotation.z = s * 0.4;
    const nos = ellipsoid(head, [s * 0.07, -0.04, 0.6], [.022, .03, .04], [0, 0, 0], darkMat); nos.rotation.y = s * 0.5;
    const ear = new THREE.Group(); ear.position.set(s * 0.085, 0.13, -0.03); ear.rotation.set(-0.35, s * -0.25, s * -0.22); head.add(ear);
    mesh(loft(line([0, 0, 0], [0, 0.2, 0]), keys([[0, { w: .045, hu: .02, hd: .045 }], [.5, { w: .04, hu: .02, hd: .04 }], [1, { w: .003, hu: .003, hd: .003 }]]), { radial: 12, seg: 8, exp: 1, side: new V3(0, 0, 1) }), coat, ear);
  });
  // horn
  const horn = new THREE.Group(); horn.position.set(0, 0.15, 0.09); horn.rotation.x = 0.55; head.add(horn);
  const HL = 0.78;
  mesh(loft(line([0, -0.04, 0], [0, HL, 0]), t => { const r = 0.072 * Math.pow(1 - t, 0.85) + 0.004; return { w: r, hu: r, hd: r }; },
    { radial: 28, seg: 70, exp: 1, side: new V3(0, 0, 1), mod: (t, a) => 1 + 0.16 * Math.max(0, Math.sin(2 * a - t * TAU * 5)) * (1 - t * 0.6) }), hornMat, horn);
  hornTip = new THREE.Object3D(); hornTip.position.y = HL; horn.add(hornTip);
  const hornLight = new THREE.PointLight(0xffd6f4, 1.6, 3.5, 2); hornTip.add(hornLight);

  // tail dock
  tailDock = new THREE.Group(); tailDock.position.set(0, 1.86, -1.24); body.add(tailDock);
  mesh(loft(spline([[0, 0, 0.05], [0, -0.05, -0.15], [0, -0.14, -0.32]]), keys([[0, { w: .1, hu: .1, hd: .1 }], [1, { w: .06, hu: .06, hd: .06 }]]), { radial: 14, seg: 10 }), coat, tailDock);

  // legs
  const FORE: LegShape = { root: [0.24, 1.28, 0.86], L1: 0.58, L2: 0.52, past: 0.16, hoof: 0.11, hind: false, lift: 0.44, flex: 1.9 };
  const HIND: LegShape = { root: [0.25, 1.38, -0.92], L1: 0.64, L2: 0.56, past: 0.17, hoof: 0.11, hind: true, lift: 0.36, flex: 1.5 };
  buildLeg(-1, { ...HIND, delay: 0.00, name: 'LH' });
  buildLeg(1, { ...HIND, delay: 0.11, name: 'RH' });
  buildLeg(-1, { ...FORE, delay: 0.32, name: 'LF' });
  buildLeg(1, { ...FORE, delay: 0.42, name: 'RF' });

  // hair: mane along crest, forelock, tail
  for (let i = 0; i < 26; i++) {
    const t = 0.06 + i / 25 * 0.94, P = neckCurve.getPointAt(t), T = neckCurve.getTangentAt(t);
    const N = new V3().crossVectors(T, XAX).normalize(), pr = neckProf(t);
    for (let k = 0; k < 4; k++) {
      const a = P.clone().addScaledVector(N, pr.hu * 0.9).add(new V3(rand(-0.03, 0.03), 0, rand(-0.02, 0.02)));
      addStrand('mane', neckPivot, a, 9, rand(0.6, 0.85) * (0.85 + 0.25 * Math.sin(t * 3)), 0.075, t, new V3(0.8, -0.6, -0.4));
    }
  }
  for (let k = 0; k < 9; k++) addStrand('fore', head, new V3(rand(-0.05, 0.05), 0.13, rand(-0.06, 0.02)), 6, rand(0.26, 0.36), 0.04, k / 9, new V3(0, -0.4, 1));
  for (let k = 0; k < 64; k++) {
    const u = Math.random(), a = rand(0, TAU), rr = Math.sqrt(Math.random()) * 0.06;
    const base = new V3(Math.cos(a) * rr, -0.05 - u * 0.09 + Math.sin(a) * rr * 0.6, -0.12 - u * 0.2);
    addStrand('tail', tailDock, base, 15, rand(1.05, 1.4), 0.05, k / 64, new V3(0, -1, -0.3));
  }
}

/* ------------------------------------------------------------------ hair (verlet + follow-the-leader) */
const hairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15, side: THREE.DoubleSide, emissive: 0x2a1030 });
type StrandKind = 'mane' | 'fore' | 'tail';
interface Strand {
  kind: StrandKind;
  parent: THREE.Object3D;
  local: V3;
  n: number;
  seg: number;
  width: number;
  t: number;
  rest: V3;
  p: Float32Array;   // current point positions
  q: Float32Array;   // previous point positions
  seed: number;
  init: boolean;
  v0: number;        // first vertex in the group's mesh
}
interface HairMesh {
  m: THREE.Mesh;
  S: Strand[];
  kind: StrandKind;
}
const hair: Strand[] = [];
const hairGroups: Partial<Record<StrandKind, Strand[]>> = {};
function addStrand(kind: StrandKind, parent: THREE.Object3D, local: V3, n: number, len: number, width: number, t: number, rest: V3) {
  const s: Strand = { kind, parent, local, n, seg: len / (n - 1), width, t, rest: rest.normalize(), p: new Float32Array(n * 3), q: new Float32Array(n * 3), seed: Math.random() * 100, init: false, v0: 0 };
  hair.push(s); (hairGroups[kind] ||= []).push(s);
}
export const hairMeshes: HairMesh[] = [];
export function buildHairMeshes(scene: THREE.Scene) {
  for (const kind of Object.keys(hairGroups) as StrandKind[]) {
    const S = hairGroups[kind]!; let nv = 0, ni = 0;
    S.forEach(s => { s.v0 = nv; nv += s.n * 2; ni += (s.n - 1) * 6; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = new Uint32Array(ni); let o = 0;
    S.forEach(s => { for (let i = 0; i < s.n - 1; i++) { const a = s.v0 + i * 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], o); o += 6; } });
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, hairMat); m.frustumCulled = false; m.castShadow = true;
    scene.add(m); hairMeshes.push({ m, S, kind });
  }
}
const _a = new V3(), _b = new V3(), _c = new V3(), _w = new V3(), _cam = new V3();
const worldCol: { p: V3; r: number; skip?: boolean }[] = [];
export function simulateHair(dt: number, wind: V3, t: number) {
  worldCol.length = 0;
  for (const c of colliders) worldCol.push({ p: c.obj.localToWorld(c.local.clone()), r: c.r });
  const steps = Math.max(1, Math.ceil(dt / (1 / 110))), h = dt / steps;
  for (const s of hair) {
    s.parent.localToWorld(_a.copy(s.local));
    const P = s.p, Q = s.q, n = s.n;
    if (!s.init) {
      for (let i = 0; i < n; i++) { P[i * 3] = Q[i * 3] = _a.x + s.rest.x * s.seg * i; P[i * 3 + 1] = Q[i * 3 + 1] = _a.y + s.rest.y * s.seg * i; P[i * 3 + 2] = Q[i * 3 + 2] = _a.z + s.rest.z * s.seg * i; }
      s.init = true;
    }
    for (const c of worldCol) c.skip = _a.distanceTo(c.p) < c.r * 1.02;   // ignore spheres the root sits inside
    const drag = s.kind === 'tail' ? 2.6 : 3.2;
    const gust = 0.6 + 0.4 * Math.sin(t * 2.3 + s.seed) * Math.sin(t * 0.7 + s.seed * 2.1);
    const wx = wind.x + Math.sin(t * 3.1 + s.seed) * 0.9, wy = wind.y + Math.sin(t * 2.2 + s.seed * 1.3) * 0.6, wz = wind.z * gust;
    for (let k = 0; k < steps; k++) {
      P[0] = _a.x; P[1] = _a.y; P[2] = _a.z;
      for (let i = 1; i < n; i++) {
        const j = i * 3;
        const vx = (P[j] - Q[j]) / h, vy = (P[j + 1] - Q[j + 1]) / h, vz = (P[j + 2] - Q[j + 2]) / h;
        const ax = drag * (wx - vx) + s.rest.x * 2.2, ay = -9.8 + drag * (wy - vy), az = drag * (wz - vz);
        Q[j] = P[j]; Q[j + 1] = P[j + 1]; Q[j + 2] = P[j + 2];
        P[j] += vx * h * 0.995 + ax * h * h; P[j + 1] += vy * h * 0.995 + ay * h * h; P[j + 2] += vz * h * 0.995 + az * h * h;
      }
      for (let i = 1; i < n; i++) {            // follow the leader + collisions
        const j = i * 3, pj = j - 3;
        let dx = P[j] - P[pj], dy = P[j + 1] - P[pj + 1], dz = P[j + 2] - P[pj + 2];
        const L = Math.hypot(dx, dy, dz) || 1e-6, f = s.seg / L;
        const nx = P[pj] + dx * f, ny = P[pj + 1] + dy * f, nz = P[pj + 2] + dz * f;
        Q[j] += (nx - P[j]) * 0.9; Q[j + 1] += (ny - P[j + 1]) * 0.9; Q[j + 2] += (nz - P[j + 2]) * 0.9;
        P[j] = nx; P[j + 1] = ny; P[j + 2] = nz;
        for (const c of worldCol) {
          if (c.skip) continue;
          const ex = P[j] - c.p.x, ey = P[j + 1] - c.p.y, ez = P[j + 2] - c.p.z, d = Math.hypot(ex, ey, ez);
          if (d < c.r) { const k2 = c.r / (d || 1e-6); P[j] = c.p.x + ex * k2; P[j + 1] = c.p.y + ey * k2; P[j + 2] = c.p.z + ez * k2; }
        }
        if (P[j + 1] < 0.02) P[j + 1] = 0.02;
      }
    }
  }
}
const _col = new THREE.Color();
export function drawHair(t: number, camera: THREE.Camera) {
  camera.getWorldPosition(_cam);
  for (const H of hairMeshes) {
    const pos = H.m.geometry.attributes.position.array, nor = H.m.geometry.attributes.normal.array, col = H.m.geometry.attributes.color.array;
    for (const s of H.S) {
      const P = s.p, n = s.n;
      for (let i = 0; i < n; i++) {
        const j = i * 3, a = i === n - 1 ? j - 3 : j, b = i === n - 1 ? j : j + 3;
        _a.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]).normalize();   // tangent
        _b.set(_cam.x - P[j], _cam.y - P[j + 1], _cam.z - P[j + 2]).normalize();       // to camera
        _c.crossVectors(_a, _b).normalize();                                         // side
        const f = i / (n - 1), w = s.width * (1 - f * 0.82) * 0.5;
        const v = (s.v0 + i * 2) * 3;
        pos[v] = P[j] - _c.x * w; pos[v + 1] = P[j + 1] - _c.y * w; pos[v + 2] = P[j + 2] - _c.z * w;
        pos[v + 3] = P[j] + _c.x * w; pos[v + 4] = P[j + 1] + _c.y * w; pos[v + 5] = P[j + 2] + _c.z * w;
        _w.crossVectors(_c, _a).normalize();
        nor[v] = nor[v + 3] = _w.x; nor[v + 1] = nor[v + 4] = _w.y; nor[v + 2] = nor[v + 5] = _w.z;
        let hue = s.kind === 'tail' ? 0.62 + s.t * 0.35 + f * 0.25 : 0.78 + s.t * 0.75 + f * 0.12;
        hue = ((hue + t * 0.03) % 1 + 1) % 1;
        _col.setHSL(hue, 0.78, 0.74 - f * 0.12, THREE.SRGBColorSpace);
        col[v] = col[v + 3] = _col.r; col[v + 1] = col[v + 4] = _col.g; col[v + 2] = col[v + 5] = _col.b;
      }
    }
    H.m.geometry.attributes.position.needsUpdate = true; H.m.geometry.attributes.normal.needsUpdate = true; H.m.geometry.attributes.color.needsUpdate = true;
  }
}
