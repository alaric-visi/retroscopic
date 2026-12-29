import { clamp, type Vec3 } from '../shared';
import type { Body } from './field';

export interface Box { readonly min: Vec3; readonly max: Vec3 }

/** A surface point, with the few shapes that affect it. */
export interface SurfacePoint { readonly at: Vec3; readonly nearby: Body }
export interface Surface { readonly points: SurfacePoint[]; readonly triangles: number[] }

/** Points this close to the midline belong to both halves. */
export const MIDLINE = 1e-5;

const BLOCK = 8; // cells per side
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;

interface Block { readonly x: number; readonly y: number; readonly z: number; readonly nearby: Body }

/**
 * Turns the distance field into triangles ("surface nets"): one point per grid cell the surface crosses, joined
 * to its neighbours. Blocks of cells well away from the surface are skipped, which is most of them.
 * Only the half with x >= 0 is built. The first column of cells straddles the midline, so the halves join exactly.
 */
export function polygonize(body: Body, box: Box, cell: number, keep: (y: number, z: number) => boolean): Surface {
  const min: Vec3 = [-cell / 2, box.min[1], box.min[2]];
  const [nx, ny, nz] = min.map((lo, axis) => Math.ceil((box.max[axis] - lo) / cell / BLOCK) * BLOCK + 1);
  const rowStep = nx, layerStep = nx * ny;
  const position = (i: number, axis: 0 | 1 | 2): number => min[axis] + i * cell;
  const values = new Float32Array(nx * ny * nz).fill(NaN);
  const pointAt = new Int32Array(nx * ny * nz).fill(-1);
  const blocks: Block[] = [];
  const reach = (BLOCK * cell * Math.sqrt(3)) / 2;

  for (let z = 0; z < nz - 1; z += BLOCK) for (let y = 0; y < ny - 1; y += BLOCK) for (let x = 0; x < nx - 1; x += BLOCK) {
    const cx = position(x + BLOCK / 2, 0), cy = position(y + BLOCK / 2, 1), cz = position(z + BLOCK / 2, 2);
    if (Math.abs(body.distance(cx, cy, cz)) > reach * 1.7) continue;
    blocks.push({ x, y, z, nearby: body.near(cx, cy, cz, reach) });
  }
  for (const { x, y, z, nearby } of blocks) {
    for (let k = z; k <= z + BLOCK; k++) for (let j = y; j <= y + BLOCK; j++) for (let i = x; i <= x + BLOCK; i++) {
      const at = i + j * rowStep + k * layerStep;
      if (Number.isNaN(values[at])) values[at] = nearby.distance(position(i, 0), position(j, 1), position(k, 2));
    }
  }

  const points: SurfacePoint[] = [], triangles: number[] = [];
  const corners = Array.from({ length: 8 }, (_, c) => (c & 1) + ((c >> 1) & 1) * rowStep + (c >> 2) * layerStep);
  for (const { x, y, z, nearby } of blocks) {
    for (let k = z; k < z + BLOCK; k++) for (let j = y; j < y + BLOCK; j++) for (let i = x; i < x + BLOCK; i++) {
      const at = i + j * rowStep + k * layerStep;
      const crossing = cellCrossing(values, at, corners);
      if (!crossing || !keep(position(j, 1), position(k, 2))) continue;
      pointAt[at] = points.length;
      const start: Vec3 = [position(i + crossing[0], 0), position(j + crossing[1], 1), position(k + crossing[2], 2)];
      const settled = settle(nearby, start, cell);
      points.push({ at: i === 0 ? [0, settled[1], settled[2]] : settled, nearby });
    }
  }

  const steps = [1, rowStep, layerStep];
  for (const { x, y, z } of blocks) {
    for (let k = z; k < z + BLOCK; k++) for (let j = y; j < y + BLOCK; j++) for (let i = x; i < x + BLOCK; i++) {
      const at = i + j * rowStep + k * layerStep, index = [i, j, k];
      for (let axis = 0; axis < 3; axis++) {
        const u = (axis + 1) % 3, v = (axis + 2) % 3;
        if (index[u] === 0 || index[v] === 0) continue;
        const inside = values[at] < 0;
        if (inside === values[at + steps[axis]] < 0) continue;
        const a = pointAt[at], b = pointAt[at - steps[u]], c = pointAt[at - steps[u] - steps[v]], d = pointAt[at - steps[v]];
        if (a < 0 || b < 0 || c < 0 || d < 0) continue;
        triangles.push(...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
      }
    }
  }
  return { points, triangles };
}

/** The average of the places where the surface crosses a cell's edges, in cell units, or null if it does not. */
function cellCrossing(values: Float32Array, at: number, corners: readonly number[]): Vec3 | null {
  let x = 0, y = 0, z = 0, count = 0;
  for (const [a, b] of EDGES) {
    const va = values[at + corners[a]], vb = values[at + corners[b]];
    if (va < 0 === vb < 0) continue;
    const t = va / (va - vb);
    x += (a & 1) + ((b & 1) - (a & 1)) * t;
    y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
    z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
    count++;
  }
  return count ? [x / count, y / count, z / count] : null;
}

/** Moves a point onto the true surface, in small steps so that it cannot jump across a crease. */
function settle(body: Body, start: Vec3, cell: number): Vec3 {
  let p = start;
  for (let i = 0; i < 2; i++) {
    const [gx, gy, gz] = slopeAt(body, p), steepness = gx * gx + gy * gy + gz * gz + 0.05;
    const step = body.distance(...p) / steepness, limit = (cell * 0.4) / Math.sqrt(steepness);
    const move = clamp(step, -limit, limit);
    p = [p[0] - gx * move, p[1] - gy * move, p[2] - gz * move];
  }
  return p;
}

/** How fast the distance grows in each direction. Four corners of a tetrahedron are enough to find it. */
function slopeAt(body: Body, [x, y, z]: Vec3, e = 0.0015): Vec3 {
  const a = body.distance(x + e, y - e, z - e), b = body.distance(x - e, y - e, z + e);
  const c = body.distance(x - e, y + e, z - e), d = body.distance(x + e, y + e, z + e), scale = 1 / (4 * e);
  return [(a - b - c + d) * scale, (c - a - b + d) * scale, (b - a - c + d) * scale];
}

export function normalAt(body: Body, at: Vec3): Vec3 {
  const [x, y, z] = slopeAt(body, at), length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
