import {
  AddEquation, CustomBlending, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor,
  OneMinusSrcAlphaFactor, type Vector3,
} from 'three';
import { litMaterial } from './materials';
import type { Vec3 } from './shared';
import moteFrag from './shaders/mote.frag.glsl?raw';
import moteVert from './shaders/mote.vert.glsl?raw';

export interface MoteKind {
  /** Matches the numbers in `mote.frag.glsl`. */
  readonly look: number;
  readonly gravity: number;
  readonly airDrag: number;
  /** Share of the ground's speed it is carried back at. */
  readonly drift: number;
  /** Dies on touching the ground. */
  readonly falls: boolean;
  /** How much it swells over its life. */
  readonly grows: number;
}
export const SPARKLE: MoteKind = { look: 0, gravity: -0.15, airDrag: 0.6, drift: 0.8, falls: false, grows: -0.4 };
export const DROPLET: MoteKind = { look: 1, gravity: 9.8, airDrag: 0.3, drift: 1, falls: true, grows: 0 };
export const GRIT: MoteKind = { look: 2, gravity: 9.8, airDrag: 0.8, drift: 1, falls: true, grows: 0 };
export const MIST: MoteKind = { look: 3, gravity: 0.3, airDrag: 2.2, drift: 1, falls: false, grows: 2.6 };

const CAPACITY = 2600;
/** Sent to the graphics chip for each mote: position and size, velocity and look, then strength and a random number. */
const DRAWN = [['aSpot', 4], ['aMotion', 4], ['aState', 2]] as const;

/** Everything small that flies: sparkles, water, sand and breath, in one packed list and one draw. */
export class Motes {
  readonly mesh: Mesh;
  private readonly drawn = DRAWN.map(([, numbers]) => new Float32Array(CAPACITY * numbers));
  private readonly kinds: (MoteKind | null)[] = Array(CAPACITY).fill(null);
  private readonly left = new Float32Array(CAPACITY);
  private readonly lifetime = new Float32Array(CAPACITY);
  private readonly size = new Float32Array(CAPACITY);
  private next = 0;

  constructor() {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    DRAWN.forEach(([name, numbers], i) => {
      geometry.setAttribute(name, new InstancedBufferAttribute(this.drawn[i], numbers).setUsage(DynamicDrawUsage));
    });
    geometry.instanceCount = CAPACITY;
    // Pre-multiplied: a mote can add light, cover what is behind it, or anything between.
    const blending = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
    this.mesh = new Mesh(geometry, litMaterial(moteVert, moteFrag, {}, { transparent: true, depthWrite: false, ...blending }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
  }

  spawn(kind: MoteKind, { x, y, z }: Vector3, [vx, vy, vz]: Vec3, size: number, seconds: number): void {
    const i = this.next;
    this.next = (i + 1) % CAPACITY;
    this.kinds[i] = kind;
    this.left[i] = this.lifetime[i] = seconds;
    this.size[i] = size;
    this.drawn[0].set([x, y, z, size], i * 4);
    this.drawn[1].set([vx, vy, vz, kind.look], i * 4);
    this.drawn[2].set([1, Math.random()], i * 2);
  }

  update(dt: number, groundSpeed: number): void {
    const [spot, motion, state] = this.drawn;
    for (let i = 0; i < CAPACITY; i++) {
      const kind = this.kinds[i];
      if (!kind) continue;
      const p = i * 4, slow = 1 - Math.min(1, kind.airDrag * dt);
      motion[p] *= slow;
      motion[p + 1] = motion[p + 1] * (kind.falls ? 1 : slow) - kind.gravity * dt;
      motion[p + 2] *= slow;
      spot[p] += motion[p] * dt;
      spot[p + 1] += motion[p + 1] * dt;
      spot[p + 2] += (motion[p + 2] - groundSpeed * kind.drift) * dt;
      this.left[i] -= dt;
      const life = Math.max(0, this.left[i] / this.lifetime[i]), gone = life === 0 || (kind.falls && motion[p + 1] < 0 && spot[p + 1] < 0.02);
      state[i * 2] = gone ? 0 : life;
      spot[p + 3] = gone ? 0 : this.size[i] * (1 + kind.grows * (1 - life));
      if (gone) this.kinds[i] = null;
    }
    for (const [name] of DRAWN) this.mesh.geometry.attributes[name].needsUpdate = true;
  }
}
