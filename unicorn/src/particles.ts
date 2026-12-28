import * as THREE from 'three';
import { XAX } from './loft';
import { PR, U, V3, shoreEdge } from './shared';

/* ------------------------------------------------------------------ particles */
export class Particles {
  readonly max: number;
  readonly additive: boolean;
  readonly points: THREE.Points;
  private readonly mat: THREE.ShaderMaterial;
  private i: number;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly size: Float32Array;
  private readonly alpha: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly ml: Float32Array;
  private readonly grav: Float32Array;
  private readonly drift: Float32Array;
  private readonly s0: Float32Array;
  private readonly ph: Float32Array;

  constructor(max: number, additive: boolean) {
    this.max = max; this.i = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.ml = new Float32Array(max); this.grav = new Float32Array(max); this.drift = new Float32Array(max); this.s0 = new Float32Array(max); this.ph = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uPR: { value: PR } },
      vertexShader: `attribute vec3 aCol; attribute float aSize; attribute float aAlpha; uniform float uPR; varying vec3 vC; varying float vA;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = aSize*uPR*(340./max(-mv.z,0.1)); vC=aCol; vA=aAlpha; }`,
      fragmentShader: additive
        ? `varying vec3 vC; varying float vA; void main(){ vec2 p = gl_PointCoord-.5; float d = length(p);
            float a = pow(smoothstep(.5,0.,d),2.2) + max(0.,1.-abs(p.x)*16.)*max(0.,1.-abs(p.y)*2.2)*.7 + max(0.,1.-abs(p.y)*16.)*max(0.,1.-abs(p.x)*2.2)*.7;
            gl_FragColor = vec4(vC*a*vA, 1.); }`
        : `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.2,d); if(a<.01) discard; gl_FragColor = vec4(vC, a*vA); }`
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.additive = additive;
  }
  spawn(p: V3, v: V3, c: THREE.Color, size: number, life: number, grav: number, drift: number) {
    const i = this.i; this.i = (this.i + 1) % this.max;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3); this.col.set([c.r, c.g, c.b], i * 3);
    this.s0[i] = size; this.life[i] = life; this.ml[i] = life; this.grav[i] = grav; this.drift[i] = drift; this.ph[i] = Math.random() * 50;
  }
  update(dt: number, speed: number, t: number) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      this.life[i] -= dt; const j = i * 3;
      this.vel[j + 1] -= this.grav[i] * dt;
      const dr = this.additive ? 0.6 : 0.2;
      this.vel[j] *= 1 - dr * dt; this.vel[j + 2] *= 1 - dr * dt;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += (this.vel[j + 2] - speed * this.drift[i]) * dt;
      const f = this.life[i] / this.ml[i];
      if (!this.additive && this.pos[j + 1] < 0.03) this.life[i] = 0;
      this.alpha[i] = this.additive ? Math.min(1, f * 2.5) * (0.55 + 0.45 * Math.sin(t * 14 + this.ph[i])) : Math.min(1, f * 3) * 0.9;
      this.size[i] = this.s0[i] * (this.additive ? 0.6 + 0.4 * f : 1);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.aCol.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  }
}

/* footprints + ripples: instanced quads with a per-instance age */
interface Decal {
  x: number;
  z: number;
  a: number;
  rot: number;
  s: number;
}
interface DecalData {
  age: THREE.InstancedBufferAttribute;
  items: Decal[];
  i: number;
}
function instancedDecals(max: number, frag: string, size: number) {
  const g = new THREE.PlaneGeometry(size, size); g.rotateX(-Math.PI / 2);
  const age = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1); g.setAttribute('aAge', age);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute float aAge; varying float vAge; varying vec2 vUv; void main(){ vAge=aAge; vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float vAge; varying vec2 vUv; void main(){ ${frag} }`
  });
  const im = new THREE.InstancedMesh(g, m, max); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const data: DecalData = { age, items: Array.from({ length: max }, () => ({ x: 0, z: 0, a: 1, rot: 0, s: 1 })), i: 0 };
  im.userData = data;
  return im;
}
export const prints = instancedDecals(120, `
  vec2 p = (vUv-.5)*2.; p.y *= 0.88;
  float d = length(p);
  float rim = smoothstep(.95,.78,d) * smoothstep(.40,.62,d) * step(-.55, p.y);
  float frog = smoothstep(.45,.2,length(p*vec2(1.6,1.)+vec2(0.,.2)));
  float a = (rim*.75 + frog*.35) * (1.-vAge);
  gl_FragColor = vec4(.16,.11,.08, a*.6);`, 0.26);
prints.position.y = 0.006; prints.renderOrder = 1;
export const ripples = instancedDecals(24, `
  float d = length(vUv-.5)*2.; float r = .2 + vAge*.75;
  float a = smoothstep(.07,.0,abs(d-r)) * (1.-vAge) * .7 + smoothstep(.12,.0,abs(d-r*.6))*(1.-vAge)*.3;
  gl_FragColor = vec4(1.,.97,.93, a);`, 1.6);
ripples.renderOrder = 3;
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(), _p = new V3();
export function stampDecal(im: THREE.InstancedMesh, x: number, z: number, rot: number, s: number) {
  const D = im.userData as DecalData, it = D.items[D.i]; D.i = (D.i + 1) % D.items.length;
  Object.assign(it, { x, z, a: 0, rot, s });
}
export function updateDecals(im: THREE.InstancedMesh, dt: number, dz: number, rate: number, y: number, wetFade: boolean) {
  const D = im.userData as DecalData;
  D.items.forEach((it, i) => {
    it.z -= dz;
    let r = rate; if (wetFade && it.x > shoreEdge(it.z, U.uTime.value, U.uScroll.value)) r = 1.4;
    it.a = Math.min(1, it.a + dt * r);
    _q.setFromAxisAngle(XAX.clone().set(0, 1, 0), it.rot); _s.setScalar(it.s); _p.set(it.x, y, it.z);
    im.setMatrixAt(i, _m4.compose(_p, _q, _s)); D.age.setX(i, it.a);
  });
  im.instanceMatrix.needsUpdate = true; D.age.needsUpdate = true;
}
