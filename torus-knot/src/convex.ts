import { add, cross, dot, minus, normalized, scaled, type Vec3 } from './vector';

/** The side of a solid: all of it lies where dot(p, normal) <= reach. */
export interface Plane {
  readonly normal: Vec3;
  readonly reach: number;
}

export interface Face {
  readonly normal: Vec3;
  readonly corners: readonly Vec3[];
}

const HUGE = 100;

/** The faces of the solid that is left when space is cut by every plane. */
export function carve(planes: readonly Plane[]): Face[] {
  return planes
    .map(plane => ({
      normal: plane.normal,
      corners: planes.reduce((corners, cut) => (cut === plane ? corners : clipped(corners, cut)), sheet(plane)),
    }))
    .filter(({ corners }) => corners.length >= 3);
}

/** A square on the plane, much bigger than any solid here. */
function sheet({ normal, reach }: Plane): readonly Vec3[] {
  const a = normalized(cross(normal, Math.abs(normal[0]) < 0.7 ? [1, 0, 0] : [0, 1, 0]));
  const b = cross(normal, a);
  const middle = scaled(normal, reach);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => add(middle, add(scaled(a, x * HUGE), scaled(b, y * HUGE))));
}

function clipped(corners: readonly Vec3[], { normal, reach }: Plane): readonly Vec3[] {
  return corners.flatMap((corner, i) => {
    const next = corners[(i + 1) % corners.length];
    const [here, there] = [dot(corner, normal) - reach, dot(next, normal) - reach];
    const kept = here <= 0 ? [corner] : [];
    if (here < 0 === there < 0) return kept;
    return [...kept, add(corner, scaled(minus(next, corner), here / (here - there)))];
  });
}

/** A block with its top edges cut away. Sizes are from the middle; x is across, y up, z along. */
export const block = ([x, y, z]: Vec3, bevel: number): Face[] => {
  const slope = Math.SQRT1_2;
  return carve([
    { normal: [1, 0, 0], reach: x }, { normal: [-1, 0, 0], reach: x },
    { normal: [0, 1, 0], reach: y },
    { normal: [0, 0, 1], reach: z }, { normal: [0, 0, -1], reach: z },
    { normal: [0, -1, 0], reach: y },
    { normal: [slope, slope, 0], reach: (x + y - bevel) * slope }, { normal: [-slope, slope, 0], reach: (x + y - bevel) * slope },
    { normal: [0, slope, slope], reach: (z + y - bevel) * slope }, { normal: [0, slope, -slope], reach: (z + y - bevel) * slope },
  ]);
};
