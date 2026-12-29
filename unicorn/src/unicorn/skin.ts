import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from 'three';
import { clamp, smoothstep, type Vec3 } from '../shared';
import { createBody } from './anatomy';
import { Bone, LegBone, legBone, onHead } from './bones';
import type { Body } from './field';
import { addEars, addEyes, addHooves, addHorn } from './parts';
import { MIDLINE, normalAt, polygonize, type Box, type Surface } from './polygonize';

/** What a triangle is made of. Matches the numbers in `unicorn.frag.glsl`. */
export const Part = { coat: 0, hoof: 1, horn: 2, eye: 3, earInside: 4 } as const;

export interface Vertex {
  readonly at: Vec3;
  readonly normal: Vec3;
  readonly part: number;
  readonly bones: readonly Influence[];
  /** Which way the fur lies. */
  readonly flow?: Vec3;
  /** 1 in the open, lower in folds. */
  readonly open?: number;
  /** Skin colour: 1 white, 0 dark. */
  readonly tone?: number;
  /** Two numbers whose meaning depends on the part. */
  readonly coord?: readonly [number, number];
}
export interface Influence { readonly bone: number; readonly weight: number }

/** Collects every solid part of the animal into one mesh, so it draws in one go. */
export class SkinBuilder {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly coord: number[] = [];
  private readonly bones: number[] = [];
  private readonly weights: number[] = [];
  private readonly flow: number[] = [];
  private readonly paint: number[] = [];
  private readonly index: number[] = [];

  get vertexCount(): number { return this.position.length / 3; }

  vertex({ at, normal, part, bones, flow = [0, -1, 0], open = 1, tone = 1, coord = [0, 0] }: Vertex): void {
    this.position.push(...at);
    this.normal.push(...normal, 0);
    this.coord.push(...coord);
    this.flow.push(...flow, 0);
    this.paint.push(part / 255, open, tone, 0);
    const top = [...bones].sort((a, b) => b.weight - a.weight).slice(0, 4);
    const total = top.reduce((sum, { weight }) => sum + weight, 0);
    for (let i = 0; i < 4; i++) {
      this.bones.push(top[i]?.bone ?? 0);
      this.weights.push((top[i]?.weight ?? 0) / total);
    }
  }

  triangles(indices: readonly number[], firstVertex: number): void {
    for (const i of indices) this.index.push(firstVertex + i);
  }

  build(): BufferGeometry {
    const pack = (values: number[], max: number, Type: Int16ArrayConstructor | Int8ArrayConstructor | Uint8ArrayConstructor) =>
      new BufferAttribute(new Type(values.map(v => Math.round(v * max))), 4, true);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', pack(this.normal, 32767, Int16Array));
    geometry.setAttribute('aCoord', new Float32BufferAttribute(this.coord, 2));
    geometry.setAttribute('aBones', new BufferAttribute(Uint8Array.from(this.bones), 4));
    geometry.setAttribute('aWeights', pack(this.weights, 255, Uint8Array));
    geometry.setAttribute('aFlow', pack(this.flow, 127, Int8Array));
    geometry.setAttribute('aPaint', pack(this.paint, 255, Uint8Array));
    geometry.setIndex(new BufferAttribute(Uint32Array.from(this.index), 1));
    return geometry;
  }
}

const BODY_BOX: Box = { min: [0, -0.06, -1.42], max: [0.46, 2.5, 1.5] };
const HEAD_BOX: Box = { min: [0, 1.86, 1.06], max: [0.19, 2.84, 2.32] };
const BODY_CELL = 0.0165, HEAD_CELL = 0.0085;

/** The head is modelled twice as finely, from halfway up the neck. The two overlap a little, where they are identical. */
const headward = (y: number, z: number, margin: number): boolean => (y - 2.26) * 0.72 + (z - 1.28) * 0.69 > margin;

export function buildSkin(): BufferGeometry {
  const body = createBody(), skin = new SkinBuilder();
  addSurface(skin, polygonize(body, BODY_BOX, BODY_CELL, (y, z) => !headward(y, z, 0.03)));
  addSurface(skin, polygonize(body, HEAD_BOX, HEAD_CELL, (y, z) => headward(y, z, 0)));
  addHooves(skin);
  addHorn(skin);
  addEyes(skin);
  addEars(skin);
  return skin.build();
}

function addSurface(skin: SkinBuilder, { points, triangles }: Surface): void {
  const half: Vertex[] = points.map(({ at, nearby }) => {
    const normal = normalAt(nearby, at);
    return { at, normal, part: Part.coat, ...influences(nearby, at), open: openness(nearby, at, normal), tone: skinTone(at) };
  });
  const first = skin.vertexCount;
  half.forEach(vertex => skin.vertex(vertex));
  skin.triangles(triangles, first);

  const other = half.map((vertex, i) => {
    if (vertex.at[0] < MIDLINE) return first + i;
    skin.vertex(mirrored(vertex));
    return skin.vertexCount - 1;
  });
  for (let i = 0; i < triangles.length; i += 3) skin.triangles([other[triangles[i]], other[triangles[i + 2]], other[triangles[i + 1]]], 0);
}

const flipped = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
const LEFT_TO_RIGHT = legBone(1, 0) - legBone(0, 0);

function mirrored(vertex: Vertex): Vertex {
  return {
    ...vertex, at: flipped(vertex.at), normal: flipped(vertex.normal), flow: vertex.flow && flipped(vertex.flow),
    bones: vertex.bones.map(({ bone, weight }) => ({ bone: bone >= Bone.legs ? bone + LEFT_TO_RIGHT : bone, weight })),
  };
}

const BONE_SOFTNESS = 0.045; // metres over which one bone hands over to the next

/** Each shape pulls the skin along with its bone, the more so the closer it is. */
function influences(body: Body, [x, y, z]: Vec3): { bones: Influence[]; flow: Vec3 } {
  const nearest = new Map<number, number>();
  const distances = body.solids.map(shape => shape.distance(x, y, z));
  const closest = Math.min(...distances);
  let fx = 0, fy = 0, fz = 0;
  body.solids.forEach(({ bone, flow }, i) => {
    const pull = Math.exp((closest - distances[i]) / BONE_SOFTNESS);
    nearest.set(bone, Math.max(nearest.get(bone) ?? 0, pull));
    fx += flow[0] * pull; fy += flow[1] * pull; fz += flow[2] * pull;
  });
  const sided = smoothstep(0, 0.1, x); // legs let go of the midline, or the two sides would tear apart
  let onBody = nearest.get(Bone.body) ?? 0;
  const bones: Influence[] = [];
  for (const [bone, weight] of nearest) {
    if (bone === Bone.body) continue;
    const kept = bone >= Bone.legs ? weight * sided : weight;
    onBody += weight - kept;
    bones.push({ bone, weight: kept });
  }
  bones.push({ bone: Bone.body, weight: onBody + 1e-6 });
  const length = Math.hypot(fx, fy, fz) || 1;
  return { bones, flow: [fx / length, fy / length, fz / length] };
}

/** How much open air the surface sees. Folds and the insides of legs come out darker. */
function openness(body: Body, [x, y, z]: Vec3, [nx, ny, nz]: Vec3): number {
  let hidden = 0;
  for (const [step, weight] of [[0.012, 0.3], [0.035, 0.35], [0.08, 0.35], [0.13, 0.3]] as const) {
    hidden += weight * (1 - body.distance(x + nx * step, y + ny * step, z + nz * step) / step);
  }
  return clamp(1 - hidden * 0.85, 0.06, 1);
}

/** Dark muzzle and eyelids, and a little grey at the knees and hocks. */
function skinTone(at: Vec3): number {
  const [, y, z] = at, near = ([, cy, cz]: Vec3, r: number): number => smoothstep(r, r * 0.35, Math.hypot(y - cy, z - cz));
  if (y > 1.9 && z > 1.4) return 1 - 0.62 * near(onHead(0, 0.8, -0.02), 0.27) - 0.4 * near(onHead(0, 0.205, 0.022), 0.07);
  return 1 - 0.22 * smoothstep(0.75, 0.3, y);
}

export const singleBone = (bone: number): Influence[] => [{ bone, weight: 1 }];
export const hoofBone = (leg: number): number => legBone(leg, LegBone.hoof);
