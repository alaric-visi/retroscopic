import { Vector3 } from 'three';

const UNIT = 0.6; // the corners below are in odd multiples of this

/**
 * A truncated tetrahedron, wrong on purpose. Corners 8 and 11 are out of place and
 * most faces join corners that should not meet. This table is the piece: do not fix it.
 */
export const CORNERS: readonly Vector3[] = [
  [1, 1, 3], [1, 3, 1], [3, 1, 1],
  [-1, -1, 3], [-1, 3, -1], [3, -1, -1],
  [1, -1, -3], [1, -3, -1], [-3, -1, -1],
  [-1, 1, -3], [-1, -3, 1], [-3, 1, 1],
].map(([x, y, z]) => new Vector3(x, y, z).multiplyScalar(UNIT));

export const FACES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11],
  [0, 3, 5], [0, 5, 2], [0, 2, 4], [0, 4, 3],
  [1, 0, 4], [1, 4, 7], [1, 7, 10], [1, 10, 0],
  [2, 1, 7], [2, 7, 6], [2, 6, 5], [2, 5, 1],
  [3, 8, 11], [3, 11, 9], [3, 9, 4], [3, 4, 8],
];

export interface Edge {
  readonly a: Vector3;
  readonly b: Vector3;
}

/** Every side of every face, once. */
export function brokenEdges(): Edge[] {
  const pairs = new Set(FACES.flatMap(([a, b, c]) =>
    [[a, b], [b, c], [c, a]].map(([p, q]) => `${Math.min(p, q)},${Math.max(p, q)}`)));
  return [...pairs].map(pair => {
    const [a, b] = pair.split(',').map(Number);
    return { a: CORNERS[a], b: CORNERS[b] };
  });
}

/** The shape this should have been: corners (±3, ±1, ±1) in any order, with an even number of minus signs. */
export function intactSolid(): { corners: Vector3[]; edges: Edge[] } {
  const signs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  const corners = signs.flatMap(([x, y, z]) =>
    [[3, 1, 1], [1, 3, 1], [1, 1, 3]].map(([p, q, r]) => new Vector3(p * x, q * y, r * z).multiplyScalar(UNIT)));
  const edgeLength = Math.sqrt(8) * UNIT;
  const edges = corners.flatMap((a, i) => corners.slice(i + 1)
    .filter(b => Math.abs(a.distanceTo(b) - edgeLength) < 1e-4)
    .map(b => ({ a, b })));
  return { corners, edges };
}
