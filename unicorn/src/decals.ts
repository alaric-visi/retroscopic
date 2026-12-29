import {
  AddEquation, CustomBlending, DstColorFactor, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry,
  ZeroFactor,
} from 'three';
import { material } from './materials';
import decalFrag from './shaders/decal.frag.glsl?raw';
import decalVert from './shaders/decal.vert.glsl?raw';

export type DecalKind = 'HOOFPRINT' | 'RING';

/**
 * Marks on the ground. Each is written once, with the times it appears and is gone; the shader does the rest,
 * so marks cost nothing while they last.
 */
export class Decals {
  readonly mesh: Mesh;
  private readonly marks: InstancedBufferAttribute;
  private readonly spans: InstancedBufferAttribute;
  private next = 0;

  constructor(kind: DecalKind, private readonly capacity: number) {
    const geometry = new InstancedBufferGeometry(), square = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geometry.index = square.index;
    geometry.setAttribute('position', square.attributes.position);
    this.marks = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.spans = new InstancedBufferAttribute(new Float32Array(capacity * 2).fill(-1), 2);
    geometry.setAttribute('aMark', this.marks);
    geometry.setAttribute('aSpan', this.spans);
    geometry.instanceCount = capacity;
    // Hoofprints brighten or darken the sand already there, so its grain shows through.
    const blending = kind === 'HOOFPRINT'
      ? { blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: ZeroFactor } as const
      : { blending: NormalBlending } as const;
    this.mesh = new Mesh(geometry, material(decalVert, decalFrag, {}, { transparent: true, depthWrite: false, defines: { [kind]: '' }, ...blending }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = kind === 'HOOFPRINT' ? 15 : 25;
  }

  /** `along` is measured along the beach, so the mark scrolls away with the sand. */
  stamp(x: number, along: number, size: number, turn: number, from: number, until: number): void {
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    this.marks.setXYZW(i, x, along, size, turn);
    this.spans.setXY(i, from, until);
    this.marks.needsUpdate = this.spans.needsUpdate = true;
  }
}
