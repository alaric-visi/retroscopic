import {
  DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Scene, type ShaderMaterialParameters,
} from 'three';
import { litMaterial } from '../materials';
import { sunMatrix, type Scenes } from '../pipeline';
import { TAU, rand } from '../shared';
import shadowFrag from '../shaders/shadow.frag.glsl?raw';
import strandFrag from '../shaders/strand.frag.glsl?raw';
import strandVert from '../shaders/strand.vert.glsl?raw';
import { GUIDE_POINTS, type Guide, type Guides } from './guides';

const SEGMENTS = 18, ROUGH_SEGMENTS = 8;
const ROUGH_SHARE = 1 / 3; // of the strands, in shadows and reflections, drawn wider to make up for it

/** Every visible strand of hair, drawn in one go. */
export function addStrands({ scene, shadows, mirror }: Scenes, guides: Guides): void {
  const { list, texture } = guides, fine = strandGeometry(list, SEGMENTS, 1), rough = strandGeometry(list, ROUGH_SEGMENTS, ROUGH_SHARE);
  const add = (to: Scene, geometry: InstancedBufferGeometry, defines: Record<string, unknown>, fragment = strandFrag, options: ShaderMaterialParameters = {}): void => {
    const uniforms = { uGuides: { value: texture }, uSunView: { value: sunMatrix.toClip } };
    const strands = new Mesh(geometry, litMaterial(strandVert, fragment, uniforms, { side: DoubleSide, defines: { GUIDE_POINTS, ...defines }, ...options }));
    strands.frustumCulled = false;
    to.add(strands);
  };
  add(scene, fine, { THICKER: '1.0' }, strandFrag, { alphaToCoverage: true });
  add(shadows, rough, { THICKER: '2.2', SHADOW: '' }, shadowFrag);
  add(mirror, rough, { THICKER: '2.5', MIRROR: '' });
}

function strandGeometry(guides: readonly Guide[], segments: number, share: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry(), ribbon: number[] = [], index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    ribbon.push(i / segments, -1, 0, i / segments, 1, 0);
    if (i < segments) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setAttribute('position', new Float32BufferAttribute(ribbon, 3));
  geometry.setIndex(index);

  const follow: number[] = [], shape: number[] = [];
  guides.forEach((guide, g) => {
    const { strands, spread } = guide.style;
    for (let i = 0; i < Math.round(strands * share); i++) {
      const angle = rand(0, TAU), lift = rand(-1, 1), radius = spread * Math.cbrt(Math.random()), flat = Math.sqrt(1 - lift * lift);
      follow.push(g, guide.neighbour, Math.random() * 0.6, Math.random());
      shape.push(Math.cos(angle) * flat * radius, lift * radius, Math.sin(angle) * flat * radius, rand(0.72, 1));
    }
  });
  geometry.setAttribute('aFollow', new InstancedBufferAttribute(new Float32Array(follow), 4));
  geometry.setAttribute('aShape', new InstancedBufferAttribute(new Float32Array(shape), 4));
  geometry.instanceCount = follow.length / 4;
  return geometry;
}
