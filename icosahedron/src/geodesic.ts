import { IcosahedronGeometry, Vector3 } from 'three';

/** `original` marks what belongs to the plain icosahedron the sphere was subdivided from. */
export interface Node {
  readonly position: Vector3;
  readonly original: boolean;
}

export interface Edge {
  readonly a: Vector3;
  readonly b: Vector3;
  readonly original: boolean;
}

export type Face = readonly [Vector3, Vector3, Vector3]; // anticlockwise from outside

export interface Geodesic {
  readonly nodes: readonly Node[];
  readonly edges: readonly Edge[];
  readonly faces: readonly Face[];
}

const EPSILON = 1e-4;
const ICOSAHEDRON_EDGE_ANGLE = Math.atan(2);

/** An icosahedron whose edges are each cut into `detail + 1` pieces, pushed out to a sphere. */
export function geodesic(radius: number, detail: number): Geodesic {
  const { corners, triangles } = weld(new IcosahedronGeometry(radius, detail));
  const originals = weld(new IcosahedronGeometry(radius, 0)).corners;
  const originalEdges = pairsOf(originals).filter(([p, q]) => Math.abs(p.angleTo(q) - ICOSAHEDRON_EDGE_ANGLE) < EPSILON);
  const isBetween = (v: Vector3, [p, q]: readonly [Vector3, Vector3]): boolean =>
    p.angleTo(v) + v.angleTo(q) - p.angleTo(q) < EPSILON;

  const sides = new Map<string, readonly [number, number]>();
  for (const [i, j, k] of triangles) {
    for (const [p, q] of [[i, j], [j, k], [k, i]]) sides.set(`${Math.min(p, q)},${Math.max(p, q)}`, [p, q]);
  }
  return {
    nodes: corners.map(position => ({ position, original: originals.some(o => o.distanceTo(position) < EPSILON) })),
    edges: [...sides.values()].map(([i, j]) => {
      const a = corners[i], b = corners[j];
      return { a, b, original: originalEdges.some(edge => isBetween(a, edge) && isBetween(b, edge)) };
    }),
    faces: triangles.map(([i, j, k]): Face => [corners[i], corners[j], corners[k]]),
  };
}

/** three repeats a corner for every triangle that touches it; this shares them again. */
function weld(geometry: IcosahedronGeometry): { corners: Vector3[]; triangles: [number, number, number][] } {
  const position = geometry.getAttribute('position');
  const corners: Vector3[] = [], indices: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const point = new Vector3().fromBufferAttribute(position, i);
    const known = corners.findIndex(corner => corner.distanceTo(point) < EPSILON);
    indices.push(known >= 0 ? known : corners.push(point) - 1);
  }
  geometry.dispose();
  const triangles = Array.from({ length: indices.length / 3 }, (_, i): [number, number, number] =>
    [indices[3 * i], indices[3 * i + 1], indices[3 * i + 2]]);
  return { corners, triangles };
}

function pairsOf<T>(items: readonly T[]): (readonly [T, T])[] {
  return items.flatMap((a, i) => items.slice(i + 1).map(b => [a, b] as const));
}
