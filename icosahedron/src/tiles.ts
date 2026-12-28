import { Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Vector3 } from 'three';
import type { Face } from './geodesic';

export type Random = () => number;

const COARSEST_SPLIT = 2;                    // every face is halved at least this often
const STOP_CHANCE = [1, 1, 0.3, 0.45, 1];    // by depth; anything left over is split again

interface Tile {
  readonly corners: Face;
  /** 0 at the rim of its face, 1 in the middle. */
  readonly centredness: number;
}

/** One bevelled triangular prism, instanced for every tile of the mosaic. */
export function mosaicGeometry(faces: readonly Face[], random: Random): InstancedBufferGeometry {
  const tiles = faces.flatMap(face => split(face, 0, random).map((corners): Tile => ({ corners, centredness: centredness(corners, face) })));
  const geometry = new InstancedBufferGeometry();
  const { position, normal } = prism();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  (['aCornerA', 'aCornerB', 'aCornerC'] as const).forEach((name, i) => {
    geometry.setAttribute(name, perTile(tiles.flatMap(({ corners }) => corners[i].toArray()), 3));
  });
  geometry.setAttribute('aTile', perTile(tiles.flatMap(tile => [random(), tile.centredness]), 2));
  geometry.instanceCount = tiles.length;
  return geometry;
}

const perTile = (values: number[], size: number): InstancedBufferAttribute =>
  new InstancedBufferAttribute(new Float32Array(values), size);

function split(face: Face, depth: number, random: Random): Face[] {
  if (depth >= COARSEST_SPLIT && random() < STOP_CHANCE[depth]) return [face];
  const [a, b, c] = face;
  const ab = a.clone().lerp(b, 0.5), bc = b.clone().lerp(c, 0.5), ca = c.clone().lerp(a, 0.5);
  const quarters: Face[] = [[a, ab, ca], [ab, b, bc], [ca, bc, c], [bc, ca, ab]];
  return quarters.flatMap(quarter => split(quarter, depth + 1, random));
}

function centredness(tile: Face, [a, b, c]: Face): number {
  const middle = tile[0].clone().add(tile[1]).add(tile[2]).divideScalar(3);
  const area = (p: Vector3, q: Vector3, r: Vector3): number => q.clone().sub(p).cross(r.clone().sub(p)).length();
  return 3 * Math.min(area(middle, a, b), area(middle, b, c), area(middle, c, a)) / area(a, b, c);
}

/**
 * The prism in a form tile.vert.glsl can stretch over any triangle:
 * position = (which corner, 1 if pulled in by the bevel, 1 if raised),
 * normal = (which corner the side faces away from, how far it leans up, which face: 1 top, -1 base).
 */
function prism(): { position: number[]; normal: number[] } {
  const position: number[] = [], normal: number[] = [];
  const triangle = (facing: number[], ...corners: number[][]): void => {
    for (const corner of corners) {
      position.push(...corner);
      normal.push(...facing);
    }
  };
  triangle([0, 0, 1], [0, 1, 1], [2, 1, 1], [1, 1, 1]);
  triangle([0, 0, -1], [0, 0, 0], [1, 0, 0], [2, 0, 0]);
  for (let away = 0; away < 3; away++) {
    const i = (away + 1) % 3, j = (away + 2) % 3;
    const band = (facing: number[], [insetTop, top]: number[], [insetBase, base]: number[]): void => {
      triangle(facing, [i, insetTop, top], [j, insetTop, top], [j, insetBase, base]);
      triangle(facing, [i, insetTop, top], [j, insetBase, base], [i, insetBase, base]);
    };
    band([away, 1, 0], [1, 1], [0, 0.5]); // 0.5: the foot of the bevel
    band([away, 0, 0], [0, 0.5], [0, 0]);
  }
  return { position, normal };
}
